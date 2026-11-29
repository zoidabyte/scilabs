import { auth } from './firebase.ts';

/**
 * After the admin approves or rejects a request, ask the server to email the student.
 * The server checks the admin's login, reads the request from the database, and skips students with no email.
 * Never throws: a failed email must not undo or block the decision.
 */
export async function notifyDecision(id: string) {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return;
    const res = await fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ type: 'decision', id }),
    });
    if (!res.ok) console.warn('Email notification was not sent:', res.status);
  } catch (error) {
    console.warn('Email notification was not sent:', error);
  }
}