import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import nodemailer from 'nodemailer';

/**
 * Runs once a day (see vercel.json). Sends:
 *   - each student a heads-up when borrowed apparatus is due back today or tomorrow (only if they gave an email)
 *   - each student one reminder when it is overdue (only if they gave an email)
 *   - the admin ONE escalation per overdue request, once it is ESCALATE_AFTER_DAYS late, grouped by term
 *   - the admin a daily summary: pending requests, overdue apparatus, and replacements still owed
 * Vercel calls it with "Authorization: Bearer <CRON_SECRET>", so nobody else can trigger it.
 *
 * Optional settings (Vercel > Environment Variables):
 *   ESCALATE_AFTER_DAYS  days late before the admin is escalated to (default 3)
 *   REMIND_BEFORE_DAYS   how many days before the return date the student is reminded (default 1)
 *
 * Terms come from /settings/terms in the database (editable in the admin Settings page).
 * If none are set, the usual Philippine school calendar is used.
 */

interface Replacement {
  kind?: string;
  status?: string;
  note?: string;
}

interface StoredRequest {
  kind?: string;
  status?: string;
  student?: { name?: string; grade?: string; section?: string };
  items?: Array<{ name?: string; qty?: number }>;
  neededOn?: string;
  returnBy?: string;
  returnedAt?: string;
  lab?: string;
  date?: string;
  start?: number;
  end?: number;
  replacement?: Replacement;
}

interface Term {
  id: string;
  label: string;
  start: string;
  end: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_LINES = 40;
const ESCALATE_AFTER_DAYS = Math.max(1, Number(process.env.ESCALATE_AFTER_DAYS) || 3);
const REMIND_BEFORE_DAYS = Math.max(0, Number.isFinite(Number(process.env.REMIND_BEFORE_DAYS)) ? Number(process.env.REMIND_BEFORE_DAYS) : 1);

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

const prettyDate = (key?: string) => {
  if (!key || !DATE_KEY.test(key)) return key ?? '';
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
};

/** The day a borrowed item is due back: the student's return date, or the needed date for older requests. */
const dueOf = (r: StoredRequest): string => {
  const needed = r.neededOn ?? '';
  return r.returnBy && DATE_KEY.test(r.returnBy) && r.returnBy >= needed ? r.returnBy : needed;
};

/** Whole days between two YYYY-MM-DD keys (b minus a). */
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** Usual Philippine school calendar, used when no terms are set in Settings. */
function defaultTermOf(dateKey: string) {
  const [y, m] = dateKey.split('-').map(Number);
  if (m >= 8) return { id: `${y}-1`, label: `1st Semester, SY ${y}-${y + 1}` };
  if (m <= 5) return { id: `${y - 1}-2`, label: `2nd Semester, SY ${y - 1}-${y}` };
  return { id: `${y - 1}-S`, label: `Summer, SY ${y - 1}-${y}` };
}

function termOf(dateKey: string, terms: Term[]) {
  const hit = terms.find((t) => dateKey >= t.start && dateKey <= t.end);
  return hit ? { id: hit.id, label: hit.label } : defaultTermOf(dateKey);
}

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
    : `Borrow, due ${dueOf(r)}${itemsText(r) ? `: ${itemsText(r)}` : ''}`;

const sortKey = (r: StoredRequest) => (r.kind === 'lab' ? r.date : dueOf(r)) ?? '';

function sectionLines(title: string, rows: Array<[string, StoredRequest]>, line: (id: string, r: StoredRequest) => string) {
  const shown = rows.slice(0, MAX_LINES);
  const lines = shown.map(([id, r]) => line(id, r));
  if (rows.length > shown.length) lines.push(`...and ${rows.length - shown.length} more`);
  return { title: `${title} (${rows.length})`, lines };
}

const footerHtml = () =>
  `<p style="margin-top:24px;color:#64748b;font-size:12px">${esc(SPAM_NOTE)}</p><p style="color:#64748b;font-size:12px">${esc(SIGN_OFF).replace(/\n/g, '<br>')}</p>`;

/** A plain email to a student: a greeting, some paragraphs, then the usual footer. */
function studentMail(name: string, paragraphs: string[]) {
  const text = [`Good day, ${name},`, '', ...paragraphs.flatMap((p) => [p, '']), SPAM_NOTE, '', SIGN_OFF].join('\n');
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;color:#0f172a;line-height:1.5"><p>Good day, ${esc(name)},</p>${paragraphs
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('')}${footerHtml()}</div>`;
  return { text, html };
}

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

    // Terms the admin set in Settings (if any)
    const termValue = ((await db.ref('settings/terms').get()).val() ?? {}) as Record<
      string,
      { label?: unknown; start?: unknown; end?: unknown }
    >;
    const terms: Term[] = Object.entries(termValue)
      .filter(
        ([, t]) =>
          t &&
          typeof t.label === 'string' &&
          typeof t.start === 'string' &&
          typeof t.end === 'string' &&
          DATE_KEY.test(t.start) &&
          DATE_KEY.test(t.end)
      )
      .map(([id, t]) => ({ id, label: t.label as string, start: t.start as string, end: t.end as string }));
    const currentTerm = termOf(today, terms);

    const snap = await db.ref('requests').get();
    const all = Object.entries((snap.val() ?? {}) as Record<string, StoredRequest>).filter(([, r]) => r && typeof r === 'object');

    const pending = all.filter(([, r]) => r.status === 'Pending').sort((a, b) => sortKey(a[1]).localeCompare(sortKey(b[1])));

    // Approved borrows still out. Anything the admin already marked lost/damaged is handled as a replacement instead.
    const out = all.filter(
      ([, r]) =>
        r.kind === 'borrow' &&
        r.status === 'Approved' &&
        !r.returnedAt &&
        !r.replacement &&
        typeof r.neededOn === 'string'
    );
    const overdue = out.filter(([, r]) => dueOf(r) < today).sort((a, b) => sortKey(a[1]).localeCompare(sortKey(b[1])));
    const dueSoon = out.filter(([, r]) => {
      const left = daysBetween(today, dueOf(r));
      return (r.neededOn as string) <= today && left >= 0 && left <= REMIND_BEFORE_DAYS;
    });

    const awaitingReplacement = all
      .filter(([, r]) => r.replacement?.status === 'Pending')
      .sort((a, b) => sortKey(a[1]).localeCompare(sortKey(b[1])));

    const to = process.env.ADMIN_NOTIFY_EMAIL || process.env.GMAIL_USER;
    const appUrl = process.env.APP_URL;

    // 1) Heads-up before it is due, once per request
    let dueReminded = 0;
    for (const [id, r] of dueSoon) {
      const flag = db.ref(`notifyState/${id}/dueSoon`);
      const claim = await flag.transaction((current) => (current ? undefined : true));
      if (!claim.committed) continue;

      const contact = (await db.ref(`notifyContacts/${id}/email`).get()).val();
      if (typeof contact !== 'string' || !EMAIL.test(contact)) continue;

      const due = dueOf(r);
      const when = due === today ? 'today' : 'tomorrow';
      const mail = studentMail(r.student?.name ?? 'Student', [
        `This is a friendly reminder that the apparatus you borrowed is due back ${when}, ${prettyDate(due)}.`,
        `Apparatus: ${itemsText(r) || 'See your request'}\nReference: ${id}`,
        'Please return it to the laboratory on time and in the condition it was received.',
      ]);

      try {
        await sendMail({ to: contact.trim(), subject: `Reminder: apparatus due back ${when}`, ...mail });
        dueReminded += 1;
      } catch (err) {
        console.error('Due reminder failed:', err);
        await flag.remove();
      }
    }

    // 2) One reminder per overdue request, to the student if they gave an email
    let reminded = 0;
    for (const [id, r] of overdue) {
      const flag = db.ref(`notifyState/${id}/overdue`);
      const claim = await flag.transaction((current) => (current ? undefined : true));
      if (!claim.committed) continue;

      const contact = (await db.ref(`notifyContacts/${id}/email`).get()).val();
      if (typeof contact !== 'string' || !EMAIL.test(contact)) continue;

      const mail = studentMail(r.student?.name ?? 'Student', [
        `Our records show that the apparatus you borrowed has not been returned yet. It was due back on ${prettyDate(dueOf(r))}.`,
        `Apparatus: ${itemsText(r) || 'See your request'}\nReference: ${id}`,
        'Please return it to the laboratory as soon as possible.',
        POLICY_NOTE,
      ]);

      try {
        await sendMail({ to: contact.trim(), subject: 'Reminder: borrowed apparatus not yet returned', ...mail });
        reminded += 1;
      } catch (err) {
        console.error('Overdue reminder failed:', err);
        await flag.remove();
      }
    }

    // 3) Admin escalation: once per request, after ESCALATE_AFTER_DAYS, grouped by term
    let escalated = 0;
    if (to) {
      const claimedFlags: Array<ReturnType<typeof db.ref>> = [];
      const toEscalate: Array<[string, StoredRequest]> = [];
      for (const [id, r] of overdue) {
        if (daysBetween(dueOf(r), today) < ESCALATE_AFTER_DAYS) continue;
        const flag = db.ref(`notifyState/${id}/escalated`);
        const claim = await flag.transaction((current) => (current ? undefined : true));
        if (!claim.committed) continue;
        claimedFlags.push(flag);
        toEscalate.push([id, r]);
      }

      if (toEscalate.length > 0) {
        const byTerm = new Map<string, { label: string; carried: boolean; lines: string[] }>();
        for (const [id, r] of toEscalate) {
          const term = termOf(dueOf(r), terms);
          const group = byTerm.get(term.id) ?? { label: term.label, carried: term.id !== currentTerm.id, lines: [] };
          group.lines.push(
            `- ${who(r)}: ${itemsText(r) || 'apparatus'}, due ${dueOf(r)}, ${daysBetween(dueOf(r), today)} day(s) overdue [${id}]`
          );
          byTerm.set(term.id, group);
        }
        const sections = [...byTerm.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([, g]) => ({
            title: `${g.label}${g.carried ? ' (carried over from a previous term)' : ' (current term)'}`,
            lines: g.lines,
          }));

        const intro = `The following apparatus has remained unreturned for ${ESCALATE_AFTER_DAYS} or more days after its return date and has not been escalated before.`;
        const action =
          'Please follow up with the students concerned. If an item is lost or damaged, mark it in the admin panel so that its replacement is tracked.';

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

    // 4) Daily summary for the admin
    let digestSent = false;
    if (to && (pending.length > 0 || overdue.length > 0 || awaitingReplacement.length > 0)) {
      const sections = [
        ...(pending.length > 0
          ? [sectionLines('Pending requests', pending, (id, r) => `- ${who(r)}: ${describe(r)} [${id}]`)]
          : []),
        ...(overdue.length > 0
          ? [sectionLines('Overdue apparatus', overdue, (id, r) => `- ${who(r)}: ${describe(r)} [${id}]`)]
          : []),
        ...(awaitingReplacement.length > 0
          ? [
              sectionLines(
                'Awaiting replacement',
                awaitingReplacement,
                (id, r) => `- ${who(r)}: ${r.replacement?.kind ?? 'Item'}, ${r.replacement?.note ?? ''} [${id}]`
              ),
            ]
          : []),
      ];
      const intro = `Daily summary for ${today} (${currentTerm.label}).`;
      const action =
        'Please open the admin panel to answer pending requests, follow up on overdue apparatus, and record replacements.';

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

      await sendMail({
        to,
        subject: `Daily summary: ${pending.length} pending, ${overdue.length} overdue, ${awaitingReplacement.length} to replace`,
        text,
        html,
      });
      digestSent = true;
    }

    return res.status(200).json({
      term: currentTerm.label,
      pending: pending.length,
      overdue: overdue.length,
      awaitingReplacement: awaitingReplacement.length,
      dueReminded,
      reminded,
      escalated,
      digestSent,
    });
  } catch (err) {
    console.error('daily failed:', err);
    return res.status(500).json({ error: 'Daily job failed.' });
  }
}