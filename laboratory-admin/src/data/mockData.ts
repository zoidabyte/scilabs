import type { EquipmentItem, Reservation, HistoryRecord } from '../types';

export const initialEquipment: EquipmentItem[] = [
  // --- ORIGINAL ITEMS ---
  { id: 'EQ-LP01', name: 'Laptop', category: 'Equipment', level: 'SHS', available: 46, total: 46, condition: 'Good', maintenanceDate: '2026-07-15' },
  { id: 'EQ-TB02', name: 'Tablet', category: 'Equipment', level: 'SHS', available: 20, total: 25, condition: 'Good', maintenanceDate: '2026-06-20' },
  { id: 'EQ-MN03', name: 'Monitor', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 18, total: 20, condition: 'Fair', maintenanceDate: '2026-05-10' },
  { id: 'EQ-RK04', name: 'Robotics Kit', category: 'Equipment', level: 'SHS', available: 12, total: 15, condition: 'Good', maintenanceDate: '2026-08-01' },
  { id: 'EQ-MS05', name: 'Microscope', category: 'Equipment', level: 'JHS', jhsSubject: 'Biology', available: 28, total: 30, condition: 'Good', maintenanceDate: '2026-07-02' },
  { id: 'EQ-BK06', name: 'Beaker 500ml', category: 'Tools', level: 'JHS', jhsSubject: 'Chemistry', available: 50, total: 50, condition: 'Good', maintenanceDate: '2026-04-12' },
  { id: 'EQ-BB07', name: 'Bunsen Burner', category: 'Tools', level: 'JHS', jhsSubject: 'Chemistry', available: 14, total: 15, condition: 'Needs Maintenance', maintenanceDate: '2026-08-05' },
  { id: 'EQ-DB08', name: 'Digital Balance', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 8, total: 10, condition: 'Good', maintenanceDate: '2026-07-22' },
  { id: 'EQ-AC09', name: 'HDMI Cable Adapter', category: 'Accessories', level: 'SHS', available: 30, total: 35, condition: 'Good', maintenanceDate: '2026-01-10' },
  { id: 'EQ-SV10', name: '3D Printing Service', category: 'Services', level: 'SHS', available: 2, total: 2, condition: 'Good', maintenanceDate: '2026-08-02' },

  // --- BIOLOGY JHS ---
  { id: 'B001', name: 'Anatomical Model of Frog', category: 'Equipment', level: 'JHS', jhsSubject: 'Biology', available: 1, total: 1, condition: 'Good', maintenanceDate: '2026-10-12' },
  { id: 'B002', name: 'Anatomical Model of Heart', category: 'Equipment', level: 'JHS', jhsSubject: 'Biology', available: 1, total: 1, condition: 'Good', maintenanceDate: '2026-10-12' },
  { id: 'B003-004', name: 'Anatomical Model of Human Skeleton', category: 'Equipment', level: 'JHS', jhsSubject: 'Biology', available: 2, total: 2, condition: 'Good', maintenanceDate: '2026-11-01' },
  { id: 'B005-026', name: 'Compound Microscope', category: 'Equipment', level: 'JHS', jhsSubject: 'Biology', available: 20, total: 22, condition: 'Good', maintenanceDate: '2026-09-15' },
  { id: 'B026-052', name: 'Dissecting Kit', category: 'Tools', level: 'JHS', jhsSubject: 'Biology', available: 25, total: 27, condition: 'Good', maintenanceDate: '2026-12-05' },
  { id: 'B053-057', name: 'Dissecting Microscope', category: 'Equipment', level: 'JHS', jhsSubject: 'Biology', available: 10, total: 11, condition: 'Fair', maintenanceDate: '2026-08-20' },
  { id: 'B058-077', name: 'Dissecting Pan', category: 'Tools', level: 'JHS', jhsSubject: 'Biology', available: 20, total: 20, condition: 'Good', maintenanceDate: '2026-10-15' },
  { id: 'B083-882', name: 'Glass Slide', category: 'Tools', level: 'JHS', jhsSubject: 'Biology', available: 750, total: 800, condition: 'Good', maintenanceDate: '2026-12-30' },
  { id: 'B919', name: 'Model, Chloroplast', category: 'Equipment', level: 'JHS', jhsSubject: 'Biology', available: 1, total: 1, condition: 'Good', maintenanceDate: '2026-09-10' },
  { id: 'B924-925', name: 'Model, Human Torso', category: 'Equipment', level: 'JHS', jhsSubject: 'Biology', available: 2, total: 2, condition: 'Good', maintenanceDate: '2026-11-11' },
  { id: 'B930-990', name: 'Prepared Slide Set (61 pcs)', category: 'Tools', level: 'JHS', jhsSubject: 'Biology', available: 60, total: 61, condition: 'Good', maintenanceDate: '2026-10-25' },
  { id: 'B1713-1714', name: 'Sphygmomanometer', category: 'Equipment', level: 'JHS', jhsSubject: 'Biology', available: 2, total: 2, condition: 'Good', maintenanceDate: '2026-12-01' },

  // --- CHEMISTRY JHS ---
  { id: 'C001', name: 'Beaker - 2000 mL', category: 'Tools', level: 'JHS', jhsSubject: 'Chemistry', available: 1, total: 1, condition: 'Good', maintenanceDate: '2026-11-20' },
  { id: 'C005-020', name: 'Beaker - 500 mL', category: 'Tools', level: 'JHS', jhsSubject: 'Chemistry', available: 18, total: 20, condition: 'Good', maintenanceDate: '2026-09-05' },
  { id: 'C022-051', name: 'Beaker - 250 mL', category: 'Tools', level: 'JHS', jhsSubject: 'Chemistry', available: 28, total: 30, condition: 'Good', maintenanceDate: '2026-09-05' },
  { id: 'C069-083', name: 'Erlenmeyer Flask - 500 mL', category: 'Tools', level: 'JHS', jhsSubject: 'Chemistry', available: 15, total: 15, condition: 'Good', maintenanceDate: '2026-10-18' },
  { id: 'C132-183', name: 'Test Tube Holder', category: 'Tools', level: 'JHS', jhsSubject: 'Chemistry', available: 50, total: 52, condition: 'Good', maintenanceDate: '2026-12-10' },
  { id: 'C190-193', name: 'Graduated Cylinder - 250 mL', category: 'Tools', level: 'JHS', jhsSubject: 'Chemistry', available: 4, total: 4, condition: 'Good', maintenanceDate: '2026-11-08' },
  { id: 'C332-347', name: 'Petri Dish - Plastic', category: 'Tools', level: 'JHS', jhsSubject: 'Chemistry', available: 16, total: 16, condition: 'Good', maintenanceDate: '2026-12-12' },
  { id: 'C-MISC1', name: 'pH Meter', category: 'Equipment', level: 'JHS', jhsSubject: 'Chemistry', available: 6, total: 8, condition: 'Needs Maintenance', maintenanceDate: '2026-08-30' },
  { id: 'C-MISC2', name: 'Triple Beam Balance', category: 'Equipment', level: 'JHS', jhsSubject: 'Chemistry', available: 10, total: 11, condition: 'Good', maintenanceDate: '2026-10-01' },
  { id: 'C-MISC3', name: 'Laboratory Hot Plate', category: 'Equipment', level: 'JHS', jhsSubject: 'Chemistry', available: 1, total: 1, condition: 'Good', maintenanceDate: '2026-09-22' },
  { id: 'C-MISC4', name: 'Safety Goggles', category: 'Equipment', level: 'JHS', jhsSubject: 'Chemistry', available: 15, total: 18, condition: 'Good', maintenanceDate: '2026-11-15' },

  // --- PHYSICS JHS ---
  { id: 'P001-003', name: 'Achromatic Lens Astronomical Telescope', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 3, total: 3, condition: 'Good', maintenanceDate: '2026-12-10' },
  { id: 'P001-005', name: 'Ammeter', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 9, total: 10, condition: 'Good', maintenanceDate: '2026-09-14' },
  { id: 'P001-004', name: 'Balance Balls', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 4, total: 4, condition: 'Good', maintenanceDate: '2026-10-30' },
  { id: 'P001-MAG', name: 'Bar Magnet', category: 'Tools', level: 'JHS', jhsSubject: 'Physics', available: 20, total: 23, condition: 'Good', maintenanceDate: '2026-11-02' },
  { id: 'P001-015', name: 'Connector, Black (Alligator/Banana)', category: 'Tools', level: 'JHS', jhsSubject: 'Physics', available: 15, total: 15, condition: 'Good', maintenanceDate: '2026-12-05' },
  { id: 'P001-CART', name: 'Dynamics Cart - Spring Loaded', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 10, total: 10, condition: 'Good', maintenanceDate: '2026-09-25' },
  { id: 'P001-FF', name: 'Free Fall Apparatus (Mechanics 001)', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 5, total: 5, condition: 'Good', maintenanceDate: '2026-10-05' },
  { id: 'P001-010', name: 'Laser Light', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 8, total: 10, condition: 'Good', maintenanceDate: '2026-08-28' },
  { id: 'P001-016', name: 'Multiple Pulleys', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 16, total: 16, condition: 'Good', maintenanceDate: '2026-11-11' },
  { id: 'P-MISC1', name: 'Vernier Caliper (Metal)', category: 'Tools', level: 'JHS', jhsSubject: 'Physics', available: 9, total: 9, condition: 'Good', maintenanceDate: '2026-12-01' },
  { id: 'P-MISC2', name: 'Voltmeter', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 10, total: 12, condition: 'Good', maintenanceDate: '2026-09-15' },
  { id: 'P-MISC3', name: 'Tuning Fork Set', category: 'Equipment', level: 'JHS', jhsSubject: 'Physics', available: 1, total: 1, condition: 'Good', maintenanceDate: '2026-10-10' },

  // --- SHS LABORATORY ---
  { id: 'SHS-004-022', name: 'Erlenmeyer Flask 250 ml', category: 'Tools', level: 'SHS', available: 19, total: 19, condition: 'Good', maintenanceDate: '2026-10-05' },
  { id: 'SHS-073-211', name: 'Test Tube 16 x 150 mm', category: 'Tools', level: 'SHS', available: 130, total: 139, condition: 'Good', maintenanceDate: '2026-12-01' },
  { id: 'SHS-259-289', name: '250 ml Beaker', category: 'Tools', level: 'SHS', available: 30, total: 31, condition: 'Good', maintenanceDate: '2026-11-15' },
  { id: 'SHS-320-321', name: 'Hot Plate', category: 'Equipment', level: 'SHS', available: 2, total: 2, condition: 'Good', maintenanceDate: '2026-09-10' },
  { id: 'SHS-369-370', name: 'Magnetic Stirrer', category: 'Equipment', level: 'SHS', available: 2, total: 2, condition: 'Good', maintenanceDate: '2026-08-25' },
  { id: 'SHS-371-372', name: 'Centrifuge Machine', category: 'Equipment', level: 'SHS', available: 2, total: 2, condition: 'Good', maintenanceDate: '2026-10-18' },
  { id: 'SHS-399-423', name: 'Buret 25 ml Pyrex', category: 'Tools', level: 'SHS', available: 22, total: 25, condition: 'Good', maintenanceDate: '2026-11-20' },
  { id: 'SHS-440-449', name: 'Triple Beam Balance', category: 'Equipment', level: 'SHS', available: 9, total: 9, condition: 'Good', maintenanceDate: '2026-09-30' },
  { id: 'SHS-514', name: 'Incubator', category: 'Equipment', level: 'SHS', available: 1, total: 1, condition: 'Good', maintenanceDate: '2026-12-05' },
  { id: 'SHS-545-549', name: 'Traditional Microscope', category: 'Equipment', level: 'SHS', available: 5, total: 5, condition: 'Good', maintenanceDate: '2026-10-10' },
  { id: 'SHS-771-786', name: 'Dry Cell (9V)', category: 'Tools', level: 'SHS', available: 16, total: 16, condition: 'Good', maintenanceDate: '2026-12-30' },
  { id: 'SHS-827-834', name: 'Electromagnetism Kit', category: 'Equipment', level: 'SHS', available: 8, total: 8, condition: 'Good', maintenanceDate: '2026-11-11' },
  { id: 'SHS-941-948', name: 'Electrolysis Apparatus', category: 'Equipment', level: 'SHS', available: 7, total: 8, condition: 'Good', maintenanceDate: '2026-09-05' },
  { id: 'SHS-959-961', name: 'Electronic Balance', category: 'Equipment', level: 'SHS', available: 3, total: 3, condition: 'Good', maintenanceDate: '2026-10-22' },
  { id: 'SHS-1121-1132', name: 'Multimeter', category: 'Equipment', level: 'SHS', available: 10, total: 12, condition: 'Good', maintenanceDate: '2026-09-18' },
  { id: 'SHS-1210-1217', name: 'Basic Electronic Kit', category: 'Equipment', level: 'SHS', available: 8, total: 8, condition: 'Good', maintenanceDate: '2026-10-01' }
];

export const initialReservations: Reservation[] = [
  { id: 'RES-101', studentName: 'Juan Dela Cruz', grade: 'Grade 11', section: 'STEM A', lab: 'Computer Laboratory', date: '2026-08-10', timeSlot: '08:00 AM - 10:00 AM', purpose: 'Python Automation Activity', requestedApparatus: 'Laptop (15 units)', status: 'Approved' },
  { id: 'RES-102', studentName: 'Maria Santos', grade: 'Grade 10', section: 'Rizal', lab: 'Biology Laboratory', date: '2026-08-10', timeSlot: '10:30 AM - 12:00 PM', purpose: 'Cellular Structure Observation', requestedApparatus: 'Compound Microscope (10 units)', status: 'Pending' },
  { id: 'RES-103', studentName: 'Mark Reyes', grade: 'Grade 12', section: 'STEM B', lab: 'Chemistry Laboratory', date: '2026-08-11', timeSlot: '01:00 PM - 03:00 PM', purpose: 'Acid-Base Titration Lab', requestedApparatus: 'Buret 25 ml Pyrex (5 units), 250 ml Beaker', status: 'Approved' },
  { id: 'RES-104', studentName: 'Ana Gomez', grade: 'Grade 9', section: 'Bonifacio', lab: 'Physics Laboratory', date: '2026-08-12', timeSlot: '09:00 AM - 11:00 AM', purpose: 'Mass Measurement Experiment', requestedApparatus: 'Triple Beam Balance (5 units)', status: 'Rejected' },
  { id: 'RES-105', studentName: 'Elias Torres', grade: 'Grade 12', section: 'STEM C', lab: 'Biology Laboratory', date: '2026-08-14', timeSlot: '02:00 PM - 04:00 PM', purpose: 'Human Anatomy Study', requestedApparatus: 'Human Torso Model, Anatomical Model of Heart', status: 'Pending' },
  { id: 'RES-106', studentName: 'Sofia Lim', grade: 'Grade 11', section: 'STEM A', lab: 'Physics Laboratory', date: '2026-08-15', timeSlot: '10:00 AM - 12:00 PM', purpose: 'Circuitry Basics', requestedApparatus: 'Multimeter (6 units), Basic Electronic Kit', status: 'Approved' }
];

export const initialHistory: HistoryRecord[] = [
  { id: 'HIS-501', dateTime: '2026-08-07 08:30 AM', studentName: 'Juan Dela Cruz', studentInfo: 'Grade 11 - STEM A', requestedItems: 'Laptop (15 units)', status: 'Ongoing' },
  { id: 'HIS-502', dateTime: '2026-08-07 10:15 AM', studentName: 'Maria Santos', studentInfo: 'Grade 10 - Rizal', requestedItems: 'Compound Microscope (10 units)', status: 'Pending' },
  { id: 'HIS-503', dateTime: '2026-08-06 02:00 PM', studentName: 'Mark Reyes', studentInfo: 'Grade 12 - STEM B', requestedItems: '3D Printer Module', status: 'Already Done' },
  { id: 'HIS-504', dateTime: '2026-08-05 09:00 AM', studentName: 'Carlos Garcia', studentInfo: 'Grade 8 - Luna', requestedItems: 'Beaker 500ml (20 units)', status: 'Already Done' },
  { id: 'HIS-505', dateTime: '2026-08-04 11:00 AM', studentName: 'Leonida Reyes', studentInfo: 'Grade 9 - Bonifacio', requestedItems: 'Dynamics Cart (4 units)', status: 'Already Done' },
  { id: 'HIS-506', dateTime: '2026-08-04 01:30 PM', studentName: 'Paolo Dantes', studentInfo: 'Grade 12 - STEM C', requestedItems: 'Centrifuge Machine', status: 'Already Done' }
];