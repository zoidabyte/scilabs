import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import nodemailer from 'nodemailer';

/**
 * Runs once a day (see vercel.json). Sends:
 *   - each student with overdue apparatus one reminder (only if they gave an email)
 *   - the admin ONE escalation per overdue request, once it is ESCALATE_AFTER_DAYS late (default 3),
 *     grouped by term/semester. Never sent twice for the same request.
 *   - the admin a daily summary of pending requests and overdue apparatus (only when there is something to report)
 * Vercel calls it with "Authorization: Bearer <CRON_SECRET>", so nobody else can trigger it.
 *
 * Optional setting: ESCALATE_AFTER_DAYS (number of days late before the admin is escalated to).
 */

interface StoredRequest {
  kind?: string;
  status?: string;
  student?: { name?: string; grade?: string; section?: string };
  items?: Array<{ name?: string; qty?: number }>;
  neededOn?: string;
  returnedAt?: string;
  lab?: string;
  date?: string;
  start?: number;
  end?: number;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_LINES = 40;
const ESCALATE_AFTER_DAYS = Math.max(1, Number(process.env.ESCALATE_AFTER_DAYS) || 3);

const SPAM_NOTE =
  'If this message was delivered to your Spam folder, please mark it as "Not spam" so that future notices reach your inbox.';
const SIGN_OFF = 'Science Laboratories\nThis is an automated notice. Please do not reply to this message.';
const POLICY_NOTE =
  'Under the Laboratory Borrowing Policy you agreed to when borrowing, apparatus that is lost, damaged or not returned may have to be replaced or repaired, and repeated late returns may lead to restricted borrowing privileges.';

const esc = (value: unknown) =>
  String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const clock = (minutes: number) => {
  const h24 = Math.floor(minutes / 60) % 24;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(minutes % 60).padStart(2, '0')} ${h24 >= 12 ? 'PM' : 'AM'}`;
};

/** Philippine school calendar. Change the month ranges here if your school's terms differ. */
function termOf(dateKey: string) {
  const [y, m] = dateKey.split('-').map(Number);
  if (m >= 8) return { id: `${y}-1`, label: `1st Semester, SY ${y}-${y + 1}` };
  if (m <= 5) return { id: `${y - 1}-2`, label: `2nd Semester, SY ${y - 1}-${y}` };
  return { id: `${y - 1}-S`, label: `Summer, SY ${y - 1}-${y}` };
}

const daysLate = (today: string, due: string) => Math.round((Date.parse(today) - Date.parse(due)) / 86_400_000);

function initAdmin() {
  if (getApps().length > 0) return;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  const databaseURL = process.env.FIREBASE_DATABASE_URL;
  if (!raw || !databaseURL) throw new Error('Missing FIREBASE_SERVICE_ACCOUNT or FIREBASE_DATABASE_URL.');
  initializeApp({ credential: cert(JSON.parse(raw)), databaseURL });
}

async function sendMail(message: { to: string; subject: string; text: string; html: string }) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error('Missing GMAIL_USER or GMAIL_APP_PASSWORD.');
  const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
  await transporter.sendMail({ from: `"Science Laboratories" <${user}>`, ...message });
}

const who = (r: StoredRequest) =>
  `${r.student?.name ?? 'Unknown'} (${r.student?.grade ?? '?'} - ${r.student?.section ?? '?'})`;

const itemsText = (r: StoredRequest) =>
  (r.items ?? [])
    .filter((i) => i?.name)
    .map((i) => `${i.name} x ${i.qty ?? 1}`)
    .join(', ');

const describe = (r: StoredRequest) =>
  r.kind === 'lab'
    ? `${r.lab ?? 'Laboratory'}, ${r.date ?? ''}${
        typeof r.start === 'number' && typeof r.end === 'number' ? ` ${clock(r.start)} - ${clock(r.end)}` : ''
      }`
    : `Borrow, needed ${r.neededOn ?? ''}${itemsText(r) ? `: ${itemsText(r)}` : ''}`;

const sortKey = (r: StoredRequest) => (r.kind === 'lab' ? r.date : r.neededOn) ?? '';

function sectionLines(title: string, rows: Array<[string, StoredRequest]>) {
  const shown = rows.slice(0, MAX_LINES);
  const lines = shown.map(([id, r]) => `- ${who(r)}: ${describe(r)} [${id}]`);
  if (rows.length > shown.length) lines.push(`...and ${rows.length - shown.length} more`);
  return { title: `${title} (${rows.length})`, lines };
}

const footerHtml = () =>
  `<p style="margin-top:24px;color:#64748b;font-size:12px">${esc(SPAM_NOTE)}</p><p style="color:#64748b;font-size:12px">${esc(SIGN_OFF).replace(/\n/g, '<br>')}</p>`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized.' });
  }

  try {
    initAdmin();
    const db = getDatabase();

    // "Today" in the Philippines, as YYYY-MM-DD
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
    const currentTerm = termOf(today);

    const snap = await db.ref('requests').get();
    const all = Object.entries((snap.val() ?? {}) as Record<string, StoredRequest>).filter(([, r]) => r && typeof r === 'object');

    const pending = all.filter(([, r]) => r.status === 'Pending').sort((a, b) => sortKey(a[1]).localeCompare(sortKey(b[1])));
    const overdue = all
      .filter(
        ([, r]) =>
          r.kind === 'borrow' && r.status === 'Approved' && !r.returnedAt && typeof r.neededOn === 'string' && r.neededOn < today
      )
      .sort((a, b) => sortKey(a[1]).localeCompare(sortKey(b[1])));

    const to = process.env.ADMIN_NOTIFY_EMAIL || process.env.GMAIL_USER;
    const appUrl = process.env.APP_URL;

    // 1) One reminder per overdue request, to the student if they gave an email
    let reminded = 0;
    for (const [id, r] of overdue) {
      const flag = db.ref(`notifyState/${id}/overdue`);
      const claim = await flag.transaction((current) => (current ? undefined : true));
      if (!claim.committed) continue;

      const contact = (await db.ref(`notifyContacts/${id}/email`).get()).val();
      if (typeof contact !== 'string' || !EMAIL.test(contact)) continue;

      const name = r.student?.name ?? 'Student';
      const text = [
        `Good day, ${name},`,
        '',
        `Our records show that the apparatus you borrowed has not been returned yet. It was needed on ${r.neededOn}.`,
        '',
        `Apparatus: ${itemsText(r) || 'See your request'}`,
        `Reference: ${id}`,
        '',
        'Please return it to the laboratory as soon as possible.',
        '',
        POLICY_NOTE,
        '',
        SPAM_NOTE,
        '',
        SIGN_OFF,
      ].join('\n');
      const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;color:#0f172a;line-height:1.5"><p>Good day, ${esc(name)},</p><p>Our records show that the apparatus you borrowed has not been returned yet. It was needed on ${esc(r.neededOn)}.</p><p>Apparatus: ${esc(itemsText(r) || 'See your request')}<br>Reference: ${esc(id)}</p><p>Please return it to the laboratory as soon as possible.</p><p>${esc(POLICY_NOTE)}</p>${footerHtml()}</div>`;

      try {
        await sendMail({ to: contact.trim(), subject: 'Reminder: borrowed apparatus not yet returned', text, html });
        reminded += 1;
      } catch (err) {
        console.error('Overdue reminder failed:', err);
        await flag.remove();
      }
    }

    // 2) Admin escalation: once per request, after ESCALATE_AFTER_DAYS, grouped by term
    let escalated = 0;
    const claimedFlags: Array<ReturnType<typeof db.ref>> = [];
    const toEscalate: Array<[string, StoredRequest]> = [];
    if (to) {
      for (const [id, r] of overdue) {
        if (daysLate(today, r.neededOn as string) < ESCALATE_AFTER_DAYS) continue;
        const flag = db.ref(`notifyState/${id}/escalated`);
        const claim = await flag.transaction((current) => (current ? undefined : true));
        if (!claim.committed) continue;
        claimedFlags.push(flag);
        toEscalate.push([id, r]);
      }

      if (toEscalate.length > 0) {
        const byTerm = new Map<string, { label: string; carried: boolean; lines: string[] }>();
        for (const [id, r] of toEscalate) {
          const term = termOf(r.neededOn as string);
          const group = byTerm.get(term.id) ?? { label: term.label, carried: term.id !== currentTerm.id, lines: [] };
          group.lines.push(
            `- ${who(r)}: ${itemsText(r) || 'apparatus'}, needed ${r.neededOn}, ${daysLate(today, r.neededOn as string)} day(s) overdue [${id}]`
          );
          byTerm.set(term.id, group);
        }
        const sections = [...byTerm.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([, g]) => ({
            title: `${g.label}${g.carried ? ' (carried over from a previous term)' : ' (current term)'}`,
            lines: g.lines,
          }));

        const intro = `The following apparatus has remained unreturned for ${ESCALATE_AFTER_DAYS} or more days after its due date and has not been escalated before.`;
        const action =
          'Please follow up with the students concerned. Per the Laboratory Borrowing Policy, unreturned or damaged apparatus may need to be replaced.';

        const text = [
          'Good day,',
          '',
          intro,
          '',
          ...sections.flatMap((s) => [s.title, ...s.lines, '']),
          action,
          ...(appUrl ? [appUrl] : []),
          '',
          SPAM_NOTE,
          '',
          SIGN_OFF,
        ].join('\n');
        const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;color:#0f172a;line-height:1.5"><p>Good day,</p><p>${esc(intro)}</p>${sections
          .map((s) => `<p><strong>${esc(s.title)}</strong></p><ul>${s.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`)
          .join('')}<p>${esc(action)}${appUrl ? ` <a href="${esc(appUrl)}">Open the admin panel</a>` : ''}</p>${footerHtml()}</div>`;

        try {
          await sendMail({ to, subject: `Overdue escalation: ${toEscalate.length} apparatus not returned`, text, html });
          escalated = toEscalate.length;
        } catch (err) {
          console.error('Escalation failed:', err);
          await Promise.all(claimedFlags.map((f) => f.remove())); // let tomorrow's run try again
        }
      }
    }

    // 3) Daily summary for the admin
    let digestSent = false;
    if (to && (pending.length > 0 || overdue.length > 0)) {
      const sections = [
        ...(pending.length > 0 ? [sectionLines('Pending requests', pending)] : []),
        ...(overdue.length > 0 ? [sectionLines('Overdue apparatus', overdue)] : []),
      ];
      const intro = `Daily summary for ${today} (${currentTerm.label}).`;
      const action = 'Please open the admin panel to answer pending requests and follow up on overdue apparatus.';

      const text = [
        'Good day,',
        '',
        intro,
        '',
        ...sections.flatMap((s) => [s.title, ...s.lines, '']),
        action,
        ...(appUrl ? [appUrl] : []),
        '',
        SPAM_NOTE,
        '',
        SIGN_OFF,
      ].join('\n');
      const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;color:#0f172a;line-height:1.5"><p>Good day,</p><p>${esc(intro)}</p>${sections
        .map((s) => `<p><strong>${esc(s.title)}</strong></p><ul>${s.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`)
        .join('')}<p>${esc(action)}${appUrl ? ` <a href="${esc(appUrl)}">Open the admin panel</a>` : ''}</p>${footerHtml()}</div>`;

      await sendMail({ to, subject: `Daily summary: ${pending.length} pending, ${overdue.length} overdue`, text, html });
      digestSent = true;
    }

    return res
      .status(200)
      .json({ term: currentTerm.label, pending: pending.length, overdue: overdue.length, reminded, escalated, digestSent });
  } catch (err) {
    console.error('daily failed:', err);
    return res.status(500).json({ error: 'Daily job failed.' });
  }
}