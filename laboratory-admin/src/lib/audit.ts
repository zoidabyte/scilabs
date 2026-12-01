import { push, ref, set } from 'firebase/database';
import { auth, db } from './firebase';

export interface AuditInput {
  /** Like "request.approved". The part before the dot is the group shown in the filter. */
  action: string;
  /** One plain sentence, for example "Approved borrow request REQ-AB12-CD34 from Maria Cruz". */
  summary: string;
  /** The request, closure or user the action was about. */
  targetId?: string;
}

/**
 * Adds a line to the audit log (/audit) with the signed-in admin's name and the time.
 * Never throws: a failed log line must not undo or block the action it describes.
 * The database rules only let admins add lines, and nobody can edit or delete them afterwards.
 */
export async function logAudit(input: AuditInput): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  try {
    const entry: Record<string, unknown> = {
      at: new Date().toISOString(),
      uid: user.uid,
      action: input.action.slice(0, 40),
      summary: input.summary.slice(0, 400),
    };
    if (user.email) entry.email = user.email.slice(0, 254);
    if (input.targetId) entry.targetId = input.targetId.slice(0, 64);

    await set(push(ref(db, 'audit')), entry);
  } catch (err) {
    console.warn('Could not write the audit log:', err);
  }
}