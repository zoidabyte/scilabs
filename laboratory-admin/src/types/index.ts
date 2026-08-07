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

export type LabName = 'Biology Laboratory' | 'Chemistry Laboratory' | 'Physics Laboratory' | 'Computer Laboratory' | 'Research Laboratory';

export type ScheduleStatusFilter = 'All' | 'Available' | 'Reserved' | 'Pending';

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
  status: 'Approved' | 'Pending' | 'Rejected';
}

export interface HistoryRecord {
  id: string;
  dateTime: string;
  studentName: string;
  studentInfo: string;
  requestedItems: string;
  status: 'Ongoing' | 'Pending' | 'Already Done';
}