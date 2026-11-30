import { ref, update } from 'firebase/database';
import { db } from './firebase';
import { notifyStudentUpdate } from './notify';

/** Saved as the reject reason, so the admin app and the database rules can tell a cancellation from a rejection. */
export const CANCEL_REASON = 'Cancelled by student';

/**
 * Cancels a request that is still Pending. The live status listener in useStudentData then updates the list.
 * Resolves false when it can't be done (for example, the admin answered it a moment ago).
 */
export async function cancelRequest(id: string): Promise<boolean> {
  try {
    await update(ref(db), {
      [`requests/${id}/status`]: 'Rejected',
      [`requests/${id}/rejectReason`]: CANCEL_REASON,
    });
    void notifyStudentUpdate(id, 'cancelled');
    return true;
  } catch (error) {
    console.error('Could not cancel the request:', error);
    return false;
  }
}