import type { EquipmentItem, Reservation, HistoryRecord } from '../types';

export const initialEquipment: EquipmentItem[] = [
  { id: 'EQ-LP01', name: 'Laptop', category: 'Equipment', level: 'SHS', available: 46, total: 46, condition: 'Good', maintenanceDate: '2026-07-15' },
  { id: 'EQ-TB02', name: 'Tablet', category: 'Equipment', level: 'SHS', available: 20, total: 25, condition: 'Good', maintenanceDate: '2026-06-20' },
  { id: 'EQ-MN03', name: 'Monitor', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 18, total: 20, condition: 'Fair', maintenanceDate: '2026-05-10' },
  { id: 'EQ-RK04', name: 'Robotics Kit', category: 'Equipment', level: 'SHS', available: 12, total: 15, condition: 'Good', maintenanceDate: '2026-08-01' },
  { id: 'EQ-MS05', name: 'Microscope', category: 'Equipment', level: 'JHS', jhsSubject: 'Biology', available: 28, total: 30, condition: 'Good', maintenanceDate: '2026-07-02' },
  { id: 'EQ-BK06', name: 'Beaker 500ml', category: 'Tools', level: 'JHS', jhsSubject: 'Chemistry', available: 50, total: 50, condition: 'Good', maintenanceDate: '2026-04-12' },
  { id: 'EQ-BB07', name: 'Bunsen Burner', category: 'Tools', level: 'JHS', jhsSubject: 'Chemistry', available: 14, total: 15, condition: 'Needs Maintenance', maintenanceDate: '2026-08-05' },
  { id: 'EQ-DB08', name: 'Digital Balance', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 8, total: 10, condition: 'Good', maintenanceDate: '2026-07-22' },
  { id: 'EQ-AC09', name: 'HDMI Cable Adapter', category: 'Accessories', level: 'SHS', available: 30, total: 35, condition: 'Good', maintenanceDate: '2026-01-10' },
  { id: 'EQ-SV10', name: '3D Printing Service', category: 'Services', level: 'SHS', available: 2, total: 2, condition: 'Good', maintenanceDate: '2026-08-02' }
];

export const initialReservations: Reservation[] = [
  { id: 'RES-101', studentName: 'Juan Dela Cruz', grade: 'Grade 11', section: 'STEM A', lab: 'Computer Laboratory', date: '2026-08-10', timeSlot: '08:00 AM - 10:00 AM', purpose: 'Python Automation Activity', requestedApparatus: 'Laptop (15 units)', status: 'Approved' },
  { id: 'RES-102', studentName: 'Maria Santos', grade: 'Grade 10', section: 'Rizal', lab: 'Biology Laboratory', date: '2026-08-10', timeSlot: '10:30 AM - 12:00 PM', purpose: 'Cellular Structure Observation', requestedApparatus: 'Microscope (10 units)', status: 'Pending' },
  { id: 'RES-103', studentName: 'Mark Reyes', grade: 'Grade 12', section: 'STEM B', lab: 'Chemistry Laboratory', date: '2026-08-11', timeSlot: '01:00 PM - 03:00 PM', purpose: 'Acid-Base Titration Lab', requestedApparatus: 'Beaker 500ml, Bunsen Burner', status: 'Approved' },
  { id: 'RES-104', studentName: 'Ana Gomez', grade: 'Grade 9', section: 'Bonifacio', lab: 'Physics Laboratory', date: '2026-08-12', timeSlot: '09:00 AM - 11:00 AM', purpose: 'Mass Measurement Experiment', requestedApparatus: 'Digital Balance (5 units)', status: 'Rejected' },
];

export const initialHistory: HistoryRecord[] = [
  { id: 'HIS-501', dateTime: '2026-08-07 08:30 AM', studentName: 'Juan Dela Cruz', studentInfo: 'Grade 11 - STEM A', requestedItems: 'Laptop (15 units)', status: 'Ongoing' },
  { id: 'HIS-502', dateTime: '2026-08-07 10:15 AM', studentName: 'Maria Santos', studentInfo: 'Grade 10 - Rizal', requestedItems: 'Microscope (10 units)', status: 'Pending' },
  { id: 'HIS-503', dateTime: '2026-08-06 02:00 PM', studentName: 'Mark Reyes', studentInfo: 'Grade 12 - STEM B', requestedItems: '3D Printer Module', status: 'Already Done' },
  { id: 'HIS-504', dateTime: '2026-08-05 09:00 AM', studentName: 'Carlos Garcia', studentInfo: 'Grade 8 - Luna', requestedItems: 'Beaker 500ml (20 units)', status: 'Already Done' },
];