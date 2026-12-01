export type NavPage = 'apparatus' | 'schedule' | 'history' | 'settings';

export type EquipmentCategory = 'Equipment' | 'Tools' | 'Accessories' | 'Services';
export type EducationLevel = 'JHS' | 'SHS';
export type JHSSubject = 'Physics' | 'Biology' | 'Chemistry';

export interface EquipmentItem {
  id: string;
  name: string;
  category: EquipmentCategory;
  level: EducationLevel;
  jhsSubject?: JHSSubject;
  available: number;
  total: number;
  condition: 'Good' | 'Fair' | 'Needs Maintenance' | 'Out of Order';
  maintenanceDate: string;
}

export type LabName = 'Biology Laboratory' | 'Chemistry Laboratory' | 'Physics Laboratory';

export type ReservationStatus = 'Approved' | 'Pending' | 'Rejected';
export type ScheduleStatusFilter = 'All' | ReservationStatus;

export interface Reservation {
  id: string;
  studentName: string;
  grade: string;
  section: string;
  lab: LabName;
  date: string;
  timeSlot: string;
  purpose: string;
  requestedApparatus: string;
  status: ReservationStatus;
  /** The fields below are filled in for requests sent from the student page. */
  createdAt?: string;
  researchCodename?: string;
  additionalStudents?: Array<{ name: string; grade: string; section: string }>;
  items?: Array<{ name: string; qty: number }>;
  /** Why the request was rejected (the admin can leave this blank). Students see it. */
  rejectReason?: string;
}

/** A date or time the admin closed a laboratory, so students can't book it. */
export interface LabBlock {
  id: string;
  lab: LabName;
  /** YYYY-MM-DD */
  date: string;
  fullDay: boolean;
  /** Minutes after midnight. A full day is stored as 0 to 1440. */
  start: number;
  end: number;
  reason?: string;
  /** When true, students see the reason next to the closed day or time. Off by default. */
  showReason?: boolean;
  createdAt: string;
}

/** Lost, broken or never-returned items that the student has to replace. */
export type ReplacementKind = 'Lost' | 'Damaged' | 'Not returned';
export type ReplacementStatus = 'Pending' | 'Replaced' | 'Waived';

export interface ReplacementInfo {
  kind: ReplacementKind;
  status: ReplacementStatus;
  /** What was lost or damaged, and how many. */
  note: string;
}

/** A school term (semester). Used to group overdue apparatus in the admin emails. */
export interface SchoolTerm {
  id: string;
  label: string;
  /** YYYY-MM-DD, first day of the term */
  start: string;
  /** YYYY-MM-DD, last day of the term */
  end: string;
}

/** One line of the audit log: who did what, and when. Entries are only ever added, never edited. */
export interface AuditEntry {
  id: string;
  /** ISO timestamp */
  at: string;
  uid: string;
  email: string | null;
  /** Like "request.approved" or "block.added". The part before the dot is the group. */
  action: string;
  summary: string;
  /** The request, closure or user the action was about. */
  targetId?: string;
}

export interface HistoryRecord {
  id: string;
  dateTime: string;
  studentName: string;
  studentInfo: string;
  requestedItems: string;
  status: 'Scheduled' | 'Ongoing' | 'Overdue' | 'Pending' | 'Already Done';
  /** The fields below are filled in for requests sent from the student page. */
  source?: 'borrow' | 'lab';
  requestStatus?: ReservationStatus;
  /** Borrow requests only: the apparatus has been handed back. */
  returned?: boolean;
  /** Small line under the items, like "Returned Nov 30, 2:10 PM" or "Rejected: broken glassware". */
  note?: string;
  /** Set when something was lost or damaged and has to be replaced. */
  replacement?: ReplacementInfo;
}