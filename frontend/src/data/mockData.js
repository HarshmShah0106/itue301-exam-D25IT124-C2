// Temporary mock data for Task 1 (will be replaced by backend API calls in Task 2)

export const MOCK_USERS = [
  {
    id: "PAT-101",
    name: "Aanya Sharma",
    email: "patient@medislot.in",
    password: "patient123",
    role: "patient",
  },
  {
    id: "DOC-201",
    name: "Dr. Aarav Mehta",
    email: "doctor@medislot.in",
    password: "doctor123",
    role: "doctor",
    specialization: "Cardiology",
  },
];

export const MOCK_DOCTORS = [
  {
    id: "DOC-201",
    name: "Dr. Aarav Mehta",
    specialization: "Cardiology",
    availability: ["Mon", "Wed", "Fri", "Sat"],
    consultationFee: 800,
    experience: "14 yrs",
  },
  {
    id: "DOC-202",
    name: "Dr. Priya Shah",
    specialization: "Dermatology",
    availability: ["Tue", "Thu", "Sat"],
    consultationFee: 500,
    experience: "9 yrs",
  },
  {
    id: "DOC-203",
    name: "Dr. Rohan Patel",
    specialization: "Orthopaedics",
    availability: ["Mon", "Tue", "Thu", "Fri"],
    consultationFee: 1000,
    experience: "12 yrs",
  },
];

export const TIME_SLOTS = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30",
];

// Initial mock appointments covering all 5 statuses and both visit types
export const INITIAL_APPOINTMENTS = [
  {
    appointmentNo: "MS-1001",
    doctorName: "Dr. Aarav Mehta",
    specialization: "Cardiology",
    date: "2026-12-10",
    timeSlot: "09:30",
    visitType: "in-person",
    status: "booked",
    fee: 800,
  },
  {
    appointmentNo: "MS-1002",
    doctorName: "Dr. Priya Shah",
    specialization: "Dermatology",
    date: "2026-12-11",
    timeSlot: "10:30",
    visitType: "video",
    status: "booked",
    fee: 400,
  },
  {
    appointmentNo: "MS-1003",
    doctorName: "Dr. Rohan Patel",
    specialization: "Orthopaedics",
    date: "2026-12-08",
    timeSlot: "11:00",
    visitType: "in-person",
    status: "checked-in",
    fee: 1000,
  },
  {
    appointmentNo: "MS-1004",
    doctorName: "Dr. Aarav Mehta",
    specialization: "Cardiology",
    date: "2026-12-08",
    timeSlot: "10:00",
    visitType: "video",
    status: "in-consultation",
    fee: 640,
  },
  {
    appointmentNo: "MS-1005",
    doctorName: "Dr. Priya Shah",
    specialization: "Dermatology",
    date: "2026-12-04",
    timeSlot: "12:00",
    visitType: "in-person",
    status: "completed",
    fee: 500,
  },
  {
    appointmentNo: "MS-1006",
    doctorName: "Dr. Rohan Patel",
    specialization: "Orthopaedics",
    date: "2026-12-02",
    timeSlot: "09:00",
    visitType: "video",
    status: "cancelled",
    fee: 800,
  },
];

const APPOINTMENTS_STORAGE_KEY = "medislot_mock_appointments";

// Read mock appointments from localStorage so bookings and cancellations stay consistent across pages
export function getStoredAppointments() {
  try {
    const raw = localStorage.getItem(APPOINTMENTS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(
        APPOINTMENTS_STORAGE_KEY,
        JSON.stringify(INITIAL_APPOINTMENTS)
      );
      return INITIAL_APPOINTMENTS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_APPOINTMENTS;
  } catch {
    return INITIAL_APPOINTMENTS;
  }
}

export function saveStoredAppointments(appointments) {
  try {
    localStorage.setItem(
      APPOINTMENTS_STORAGE_KEY,
      JSON.stringify(appointments)
    );
  } catch {
    // Ignore storage quota errors in mock mode
  }
}
