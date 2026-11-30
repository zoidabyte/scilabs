import type { LabName } from '../types';

export interface StudentProfile {
  name: string;
  grade: string;
  section: string;
}

export interface RequestedItem {
  id: string;
  name: string;
  qty: number;
}

export type RequestStatus = 'Pending' | 'Approved' | 'Rejected';

export type ReplacementKind = 'Lost' | 'Damaged' | 'Not returned';
export type ReplacementStatus = 'Pending' | 'Replaced' | 'Waived';

/** Set by the admin when something was lost, broken or never returned, and tracked until it is replaced. */
export interface Replacement {
  kind: ReplacementKind;
  status: ReplacementStatus;
  /** What was lost or damaged, and how many. */
  note: string;
  /** ISO timestamp of when the admin recorded it. */
  reportedAt: string;
  /** ISO timestamp of when it was replaced or waived. */
  resolvedAt?: string;
}

interface BaseRequest {
  id: string;
  /** ISO timestamp of when the student sent it. */
  createdAt: string;
  student: StudentProfile;
  purpose: string;
  items: RequestedItem[];
  status: RequestStatus;
  /** Set by the admin when a request is rejected. Optional. */
  rejectReason?: string;
  /** ISO timestamp of when the admin approved or rejected it. */
  decidedAt?: string;
  /** Which version of the borrowing / laboratory use policy the student agreed to, and when. Older requests don't have it. */
  policyAccepted?: { version: string; at: string };
  /** Lost / damaged / unreturned apparatus that has to be replaced. Set by the admin only. */
  replacement?: Replacement;
}

/** "I need these apparatus on this day." */
export interface BorrowRequest extends BaseRequest {
  kind: 'borrow';
  /** YYYY-MM-DD */
  neededOn: string;
  /** YYYY-MM-DD. The apparatus is due back on this day. Older requests don't have it, so neededOn is used. */
  returnBy?: string;
  /** ISO timestamp of when the apparatus was handed back. Set by the admin. */
  returnedAt?: string;
}

/** "I want this laboratory at this time" (apparatus optional). */
export interface LabRequest extends BaseRequest {
  kind: 'lab';
  lab: LabName;
  /** YYYY-MM-DD */
  date: string;
  /** Minutes from midnight. */
  start: number;
  end: number;
  /** Optional research project codename, if the reservation is for research. */
  researchCodename?: string;
  additionalStudents?: StudentProfile[];
}
export type StudentRequest = BorrowRequest | LabRequest;