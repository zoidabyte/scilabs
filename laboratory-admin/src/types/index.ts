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
}

export interface HistoryRecord {
  id: string;
  dateTime: string;
  studentName: string;
  studentInfo: string;
  requestedItems: string;
  status: 'Scheduled' | 'Ongoing' | 'Pending' | 'Already Done';
}