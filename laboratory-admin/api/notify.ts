import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import nodemailer from 'nodemailer';

/**
 * Sends the Gmail notifications for the Science Laboratories app.
 *
 *   POST { type: 'submitted', id, email? }   called by the student page right after a request is saved.
 *                                             Emails the admin. Remembers the student's email (privately) for later.
 *   POST { type: 'decision', id }            called by the admin app after Approve / Reject (needs the admin's login token).
 *                                             Emails the student, if they gave an email.
 *
 * The email text is always built from what is saved in the database, never from what the browser sends,
 * so this endpoint can't be used to send arbitrary messages. Each request emails the admin once, and the
 * student once per decision.
 *
 * Settings (Vercel > Project > Settings > Environment Variables):
 *   GMAIL_USER, GMAIL_APP_PASSWORD, ADMIN_NOTIFY_EMAIL (optional, defaults to GMAIL_USER),
 *   FIREBASE_SERVICE_ACCOUNT (the whole service account JSON), FIREBASE_DATABASE_URL, APP_URL (optional)
 */

interface StoredRequest {
  kind?: 'borrow' | 'lab';
  status?: 'Pending' | 'Approved' | 'Rejected';
  student?: { name?: string; grade?: string; section?: string };
  purpose?: string;
  items?: Array<{ name?: string; qty?: number }>;
  rejectReason?: string;
  neededOn?: string;
  returnBy?: string;
  lab?: string;
  date?: string;
  start?: number;
  end?: number;
  researchCodename?: string;
  additionalStudents?: Array<{ name?: string; grade?: string; section?: string }>;
}

const CANCEL_REASON = 'Cancelled by student';
const REQUEST_ID = /^[A-Za-z0-9_-]{4,64}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const isEmail = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 254 && EMAIL.test(value.trim());

function initAdmin() {
  if (getApps().length > 0) return;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  const databaseURL = process.env.FIREBASE_DATABASE_URL;
  if (!raw || !databaseURL) throw new Error('Missing FIREBASE_SERVICE_ACCOUNT or FIREBASE_DATABASE_URL.');
  initializeApp({ credential: cert(JSON.parse(raw)), databaseURL });
}

/* ---------- Email text ---------- */

const esc = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const clock = (minutes: number) => {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
};

const prettyDate = (key?: string) => {
  if (!key) return '';
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return key;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
};

const kindName = (request: StoredRequest) => (request.kind === 'lab' ? 'laboratory reservation' : 'borrow request');

/** The facts about a request, as label/value pairs, used by both the text and the HTML version. */
function detailRows(id: string, request: StoredRequest): Array<[string, string]> {
  const student = request.student ?? {};
  const rows: Array<[string, string]> = [
    ['Student', `${student.name ?? 'Unknown'} (${student.grade ?? '?'} - ${student.section ?? '?'})`],
  ];

  if (request.kind === 'lab') {
    rows.push(['Laboratory', request.lab ?? '']);
    rows.push(['Date', prettyDate(request.date)]);
    if (typeof request.start === 'number' && typeof request.end === 'number') {
      rows.push(['Time', `${clock(request.start)} - ${clock(request.end)}`]);
    }
    if (request.researchCodename) rows.push(['Research', request.researchCodename]);
    const others = (request.additionalStudents ?? []).filter((s) => s?.name);
    if (others.length > 0) {
      rows.push(['Also using', others.map((s) => `${s.name} (${s.grade ?? '?'} - ${s.section ?? '?'})`).join(', ')]);
    }
  } else {
    rows.push(['Needed on', prettyDate(request.neededOn)]);
    if (request.returnBy) rows.push(['Return by', prettyDate(request.returnBy)]);
  }

  const items = (request.items ?? []).filter((i) => i?.name);
  if (items.length > 0) rows.push(['Apparatus', items.map((i) => `${i.name} x ${i.qty ?? 1}`).join(', ')]);
  if (request.purpose) rows.push(['Purpose', request.purpose]);
  rows.push(['Reference', id]);
  return rows;
}

const asText = (rows: Array<[string, string]>) => rows.map(([label, value]) => `${label}: ${value}`).join('\n');

const asHtmlTable = (rows: Array<[string, string]>) =>
  `<table style="border-collapse:collapse;font-size:14px">${rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 16px 4px 0;color:#64748b;vertical-align:top">${esc(label)}</td><td style="padding:4px 0;color:#0f172a">${esc(value)}</td></tr>`
    )
    .join('')}</table>`;

const wrapHtml = (inner: string) =>
  `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;color:#0f172a;line-height:1.5">${inner}</div>`;

const SPAM_NOTE =
  'If this message was delivered to your Spam folder, please mark it as "Not spam" so that future notices reach your inbox.';
const SIGN_OFF = 'Science Laboratories';
const AUTO_NOTE = 'This is an automated notice. Please do not reply to this message.';

const footerHtml = () =>
  `<p style="margin-top:24px;color:#64748b;font-size:12px">${esc(SPAM_NOTE)}</p>` +
  `<p style="color:#64748b;font-size:12px">${esc(SIGN_OFF)}<br>${esc(AUTO_NOTE)}</p>`;

function adminEmail(id: string, request: StoredRequest) {
  const rows = detailRows(id, request);
  const name = request.student?.name ?? 'A student';
  const appUrl = process.env.APP_URL;
  const intro = `${name} has submitted a ${kindName(request)} that is waiting for your review. The details are listed below.`;
  const action = 'Please open the admin panel to approve or reject this request.';

  const text = [
    'Good day,',
    '',
    intro,
    '',
    asText(rows),
    '',
    action,
    ...(appUrl ? [appUrl] : []),
    '',
    SPAM_NOTE,
    '',
    SIGN_OFF,
    AUTO_NOTE,
  ].join('\n');

  const link = appUrl ? ` <a href="${esc(appUrl)}">Open the admin panel</a>` : '';
  const html = wrapHtml(
    `<p>Good day,</p><p>${esc(intro)}</p>${asHtmlTable(rows)}<p>${esc(action)}${link}</p>${footerHtml()}`
  );

  return { subject: `New ${kindName(request)} from ${name}`, text, html };
}

function studentEmail(id: string, request: StoredRequest) {
  const rows = detailRows(id, request);
  const approved = request.status === 'Approved';
  const name = request.student?.name ?? 'Student';
  const intro = approved
    ? `Your ${kindName(request)} has been approved. The details are listed below.`
    : `We regret to inform you that your ${kindName(request)} was not approved. The details are listed below.`;
  const reason = !approved && request.rejectReason ? `Reason: ${request.rejectReason}` : '';
  const closing = approved
    ? request.kind === 'borrow' && request.returnBy
      ? `Please return the apparatus to the laboratory on or before ${prettyDate(request.returnBy)}, and keep the reference number for your records.`
      : 'Please keep the reference number for your records.'
    : 'You are welcome to submit a new request through the student page if you still need the laboratory or apparatus.';

  const text = [
    `Good day, ${name},`,
    '',
    intro,
    ...(reason ? ['', reason] : []),
    '',
    asText(rows),
    '',
    closing,
    '',
    SPAM_NOTE,
    '',
    SIGN_OFF,
    AUTO_NOTE,
  ].join('\n');

  const html = wrapHtml(
    `<p>Good day, ${esc(name)},</p><p>${esc(intro)}</p>${
      reason ? `<p><strong>${esc(reason)}</strong></p>` : ''
    }${asHtmlTable(rows)}<p>${esc(closing)}</p>${footerHtml()}`
  );

  return {
    subject: approved ? `Your ${kindName(request)} has been approved` : `Your ${kindName(request)} was not approved`,
    text,
    html,
  };
}

function updateEmail(id: string, request: StoredRequest, action: 'cancelled' | 'edited') {
  const rows = detailRows(id, request);
  const name = request.student?.name ?? 'A student';
  const appUrl = process.env.APP_URL;
  const intro =
    action === 'cancelled'
      ? `${name} has cancelled a ${kindName(request)}. No action is needed.`
      : `${name} has changed a ${kindName(request)} that is still waiting for your review. The updated details are listed below.`;
  const closing = action === 'cancelled' ? '' : 'Please review the updated request in the admin panel.';

  const text = [
    'Good day,',
    '',
    intro,
    '',
    asText(rows),
    ...(closing ? ['', closing] : []),
    ...(closing && appUrl ? [appUrl] : []),
    '',
    SPAM_NOTE,
    '',
    SIGN_OFF,
    AUTO_NOTE,
  ].join('\n');

  const link = closing && appUrl ? ` <a href="${esc(appUrl)}">Open the admin panel</a>` : '';
  const html = wrapHtml(
    `<p>Good day,</p><p>${esc(intro)}</p>${asHtmlTable(rows)}${closing ? `<p>${esc(closing)}${link}</p>` : ''}${footerHtml()}`
  );

  return {
    subject: action === 'cancelled' ? `Request cancelled by ${name}` : `Request changed by ${name}`,
    text,
    html,
  };
}

async function sendMail(message: { to: string; subject: string; text: string; html: string }) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error('Missing GMAIL_USER or GMAIL_APP_PASSWORD.');
  const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
  await transporter.sendMail({ from: `"Science Laboratories" <${user}>`, ...message });
}

/* ---------- Handlers ---------- */

async function handleSubmitted(id: string, email: unknown, res: VercelResponse) {
  const db = getDatabase();
  const snap = await db.ref(`requests/${id}`).get();
  if (!snap.exists()) return res.status(404).json({ error: 'Request not found.' });

  const request = snap.val() as StoredRequest;
  if (request.status !== 'Pending') return res.status(200).json({ skipped: 'not-pending' });

  // Only the first call per request gets to send the admin email
  const claim = await db.ref(`notifyState/${id}/admin`).transaction((current) => (current ? undefined : true));
  if (!claim.committed) return res.status(200).json({ skipped: 'already-sent' });

  // Kept in a node the app's database rules never expose to browsers (only this function can read it)
  if (isEmail(email)) await db.ref(`notifyContacts/${id}`).set({ email: email.trim() });

  const to = process.env.ADMIN_NOTIFY_EMAIL || process.env.GMAIL_USER;
  try {
    if (!to) throw new Error('No admin email address is set.');
    await sendMail({ to, ...adminEmail(id, request) });
  } catch (err) {
    await db.ref(`notifyState/${id}/admin`).remove(); // let a later call try again
    throw err;
  }
  return res.status(200).json({ sent: true });
}

async function handleStudentUpdate(id: string, action: unknown, res: VercelResponse) {
  if (action !== 'cancelled' && action !== 'edited') return res.status(400).json({ error: 'Unknown action.' });

  const db = getDatabase();
  const snap = await db.ref(`requests/${id}`).get();
  if (!snap.exists()) return res.status(404).json({ error: 'Request not found.' });

  const request = snap.val() as StoredRequest;
  if (action === 'cancelled' && !(request.status === 'Rejected' && request.rejectReason === CANCEL_REASON)) {
    return res.status(200).json({ skipped: 'not-cancelled' });
  }
  if (action === 'edited' && request.status !== 'Pending') return res.status(200).json({ skipped: 'not-pending' });

  // A cancellation is emailed once; edits at most once every two minutes
  const flag = db.ref(`notifyState/${id}/${action}`);
  const now = Date.now();
  const claim = await flag.transaction((current) => {
    if (action === 'cancelled') return current ? undefined : now;
    return typeof current === 'number' && now - current < 120_000 ? undefined : now;
  });
  if (!claim.committed) return res.status(200).json({ skipped: 'already-sent' });

  const to = process.env.ADMIN_NOTIFY_EMAIL || process.env.GMAIL_USER;
  try {
    if (!to) throw new Error('No admin email address is set.');
    await sendMail({ to, ...updateEmail(id, request, action) });
  } catch (err) {
    await flag.remove();
    throw err;
  }
  return res.status(200).json({ sent: true });
}

async function handleDecision(id: string, req: VercelRequest, res: VercelResponse) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Sign in first.' });

  let uid: string;
  try {
    uid = (await getAuth().verifyIdToken(token)).uid;
  } catch {
    return res.status(401).json({ error: 'Invalid sign-in.' });
  }

  const db = getDatabase();
  const isAdmin = (await db.ref(`admins/${uid}`).get()).val() === true;
  if (!isAdmin) return res.status(403).json({ error: 'Admins only.' });

  const snap = await db.ref(`requests/${id}`).get();
  if (!snap.exists()) return res.status(404).json({ error: 'Request not found.' });

  const request = snap.val() as StoredRequest;
  if (request.status !== 'Approved' && request.status !== 'Rejected') {
    return res.status(200).json({ skipped: 'not-decided' });
  }

  // One email per decision: skip if this exact status was already emailed
  const stateRef = db.ref(`notifyState/${id}/lastStatus`);
  const before = (await stateRef.get()).val() as string | null;
  const claim = await stateRef.transaction((current) => (current === request.status ? undefined : request.status));
  if (!claim.committed) return res.status(200).json({ skipped: 'already-sent' });

  const contact = (await db.ref(`notifyContacts/${id}/email`).get()).val();
  if (!isEmail(contact)) return res.status(200).json({ skipped: 'no-email' });

  try {
    await sendMail({ to: contact.trim(), ...studentEmail(id, request) });
  } catch (err) {
    if (before === null) await stateRef.remove();
    else await stateRef.set(before);
    throw err;
  }
  return res.status(200).json({ sent: true });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const body = (typeof req.body === 'object' && req.body ? req.body : {}) as {
    type?: unknown;
    id?: unknown;
    email?: unknown;
    action?: unknown;
  };
  if (typeof body.id !== 'string' || !REQUEST_ID.test(body.id)) {
    return res.status(400).json({ error: 'Bad request id.' });
  }

  try {
    initAdmin();
    if (body.type === 'submitted') return await handleSubmitted(body.id, body.email, res);
    if (body.type === 'student-update') return await handleStudentUpdate(body.id, body.action, res);
    if (body.type === 'decision') return await handleDecision(body.id, req, res);
    return res.status(400).json({ error: 'Unknown type.' });
  } catch (err) {
    console.error('notify failed:', err);
    return res.status(500).json({ error: 'Could not send the email.' });
  }
}