import type { StudentProfile, StudentRequest } from './types';

const PROFILE_KEY = 'lab-student-profile-v1';
const REQUESTS_KEY = 'lab-student-requests-v1';

export const emptyProfile = (): StudentProfile => ({ name: '', grade: '', section: '' });

/** Remembered on this phone so students don't retype their name every time. */
export function loadProfile(): StudentProfile {
  try {
    const raw = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as Partial<StudentProfile> | null;
    if (raw && typeof raw.name === 'string' && typeof raw.grade === 'string' && typeof raw.section === 'string') {
      return { name: raw.name, grade: raw.grade, section: raw.section };
    }
  } catch {
    // Private browsing or corrupted data: start fresh.
  }
  return emptyProfile();
}

export function saveProfile(profile: StudentProfile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Storage full or blocked: not critical.
  }
}

export function loadRequests(): StudentRequest[] {
  try {
    const raw = JSON.parse(localStorage.getItem(REQUESTS_KEY) ?? '[]') as unknown;
    if (Array.isArray(raw)) {
      return raw.filter(
        (r): r is StudentRequest =>
          !!r && typeof r === 'object' && typeof (r as StudentRequest).id === 'string' &&
          ((r as StudentRequest).kind === 'borrow' || (r as StudentRequest).kind === 'lab')
      );
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveRequests(requests: StudentRequest[]) {
  try {
    localStorage.setItem(REQUESTS_KEY, JSON.stringify(requests));
  } catch {
    // ignore
  }
}