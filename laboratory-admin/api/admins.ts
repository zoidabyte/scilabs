import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';

/**
 * Manages who can use the admin panel. Only a signed-in admin can call it.
 *
 *   POST { action: 'list' }                 -> the current admins (email, name, last sign-in)
 *   POST { action: 'add', email }           -> makes an existing account an admin (they must have signed in once)
 *   POST { action: 'remove', uid }          -> removes admin access (you can't remove yourself or the last admin)
 *
 * Admins are the user IDs saved under /admins in the database. The database rules don't let browsers write
 * there, so this endpoint (using the Admin SDK) is the only way to change them.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UID = /^[A-Za-z0-9_-]{1,128}$/;

function initAdmin() {
  if (getApps().length > 0) return;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  const databaseURL = process.env.FIREBASE_DATABASE_URL;
  if (!raw || !databaseURL) throw new Error('Missing FIREBASE_SERVICE_ACCOUNT or FIREBASE_DATABASE_URL.');
  initializeApp({ credential: cert(JSON.parse(raw)), databaseURL });
}

/** Adds a line to the audit log. Never throws: logging must not break the action itself. */
async function writeAudit(entry: { uid: string; email: string | null; action: string; summary: string; targetId?: string }) {
  try {
    const record: Record<string, unknown> = {
      at: new Date().toISOString(),
      uid: entry.uid,
      action: entry.action,
      summary: entry.summary.slice(0, 400),
    };
    if (entry.email) record.email = entry.email.slice(0, 254);
    if (entry.targetId) record.targetId = entry.targetId.slice(0, 64);
    await getDatabase().ref('audit').push(record);
  } catch (err) {
    console.warn('Could not write the audit log:', err);
  }
}

async function adminUids(): Promise<string[]> {
  const snap = await getDatabase().ref('admins').get();
  const value = (snap.val() ?? {}) as Record<string, unknown>;
  return Object.entries(value)
    .filter(([, isAdmin]) => isAdmin === true)
    .map(([uid]) => uid);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Sign in first.' });

  try {
    initAdmin();

    let callerUid: string;
    let callerEmail: string | null = null;
    try {
      const decoded = await getAuth().verifyIdToken(token);
      callerUid = decoded.uid;
      callerEmail = decoded.email ?? null;
    } catch {
      return res.status(401).json({ error: 'Invalid sign-in.' });
    }

    const db = getDatabase();
    if ((await db.ref(`admins/${callerUid}`).get()).val() !== true) {
      return res.status(403).json({ error: 'Admins only.' });
    }

    const body = (typeof req.body === 'object' && req.body ? req.body : {}) as {
      action?: unknown;
      email?: unknown;
      uid?: unknown;
    };

    if (body.action === 'list') {
      const uids = await adminUids();
      const found = new Map<string, { email: string | null; name: string | null; lastSignIn: string | null }>();
      if (uids.length > 0) {
        const result = await getAuth().getUsers(uids.slice(0, 100).map((uid) => ({ uid })));
        for (const user of result.users) {
          found.set(user.uid, {
            email: user.email ?? null,
            name: user.displayName ?? null,
            lastSignIn: user.metadata.lastSignInTime ?? null,
          });
        }
      }
      const admins = uids.map((uid) => ({
        uid,
        email: found.get(uid)?.email ?? null,
        name: found.get(uid)?.name ?? null,
        lastSignIn: found.get(uid)?.lastSignIn ?? null,
        isYou: uid === callerUid,
      }));
      return res.status(200).json({ admins });
    }

    if (body.action === 'add') {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (!EMAIL.test(email) || email.length > 254) return res.status(400).json({ error: 'Enter a valid email address.' });

      let uid: string;
      try {
        uid = (await getAuth().getUserByEmail(email)).uid;
      } catch (err) {
        if ((err as { code?: string }).code === 'auth/user-not-found') {
          return res.status(404).json({
            error: 'No account with that email yet. Ask them to sign in to the app once, then add them again.',
          });
        }
        throw err;
      }

      await db.ref(`admins/${uid}`).set(true);
      await writeAudit({
        uid: callerUid,
        email: callerEmail,
        action: 'admin.added',
        targetId: uid,
        summary: `Gave admin access to ${email}`,
      });
      return res.status(200).json({ added: true });
    }

    if (body.action === 'remove') {
      const uid = typeof body.uid === 'string' ? body.uid : '';
      if (!UID.test(uid)) return res.status(400).json({ error: 'Bad user id.' });
      if (uid === callerUid) return res.status(400).json({ error: 'You can’t remove your own admin access.' });

      const uids = await adminUids();
      if (!uids.includes(uid)) return res.status(404).json({ error: 'That person is not an admin.' });
      if (uids.length <= 1) return res.status(400).json({ error: 'There must be at least one admin.' });

      let removedEmail = uid;
      try {
        removedEmail = (await getAuth().getUser(uid)).email ?? uid;
      } catch {
        // The account may no longer exist; the user id is enough for the log.
      }

      await db.ref(`admins/${uid}`).remove();
      await writeAudit({
        uid: callerUid,
        email: callerEmail,
        action: 'admin.removed',
        targetId: uid,
        summary: `Removed admin access from ${removedEmail}`,
      });
      return res.status(200).json({ removed: true });
    }

    return res.status(400).json({ error: 'Unknown action.' });
  } catch (err) {
    console.error('admins failed:', err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}