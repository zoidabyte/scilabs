const EMAIL_KEY = 'lab-student-email-v1';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isValidEmail = (value: string) => value.trim().length <= 254 && EMAIL_PATTERN.test(value.trim());

/** The student's email is remembered on this phone only. It is optional. */
export function loadEmail(): string {
  try {
    return localStorage.getItem(EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveEmail(value: string) {
  try {
    localStorage.setItem(EMAIL_KEY, value.trim());
  } catch {
    // Storage blocked or full: not critical.
  }
}

/**
 * Tells the server a request was just saved, so it can email the admin.
 * Sends the student's email (if they gave one) so they can be emailed when the admin decides.
 * Never throws: a failed email must not affect the request itself.
 */
export async function notifySubmitted(id: string) {
  const email = loadEmail();
  try {
    const res = await fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'submitted', id, email: isValidEmail(email) ? email.trim() : undefined }),
    });
    if (!res.ok) console.warn('Email notification was not sent:', res.status);
  } catch (error) {
    console.warn('Email notification was not sent:', error);
  }
}

/** Tells the server a pending request was cancelled or edited, so the admin gets an email. Never throws. */
export async function notifyStudentUpdate(id: string, action: 'cancelled' | 'edited') {
  try {
    const res = await fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'student-update', id, action }),
    });
    if (!res.ok) console.warn('Email notification was not sent:', res.status);
  } catch (error) {
    console.warn('Email notification was not sent:', error);
  }
}