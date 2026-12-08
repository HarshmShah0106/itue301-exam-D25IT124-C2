require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const Doctor = require("../models/Doctor");
const { hashPassword } = require("../utils/passwordHash");

const SAMPLE_DOCTORS = [
  {
    name: "Dr. Aarav Mehta",
    specialization: "Cardiology",
    consultationFee: 800,
    isAvailable: true,
    availability: ["Mon", "Wed", "Fri", "Sat"],
    experience: "14 yrs",
  },
  {
    name: "Dr. Priya Shah",
    specialization: "Dermatology",
    consultationFee: 500,
    isAvailable: true,
    availability: ["Tue", "Thu", "Sat"],
    experience: "9 yrs",
  },
  {
    name: "Dr. Rohan Patel",
    specialization: "Orthopaedics",
    consultationFee: 1000,
    isAvailable: true,
    availability: ["Mon", "Tue", "Thu", "Fri"],
    experience: "12 yrs",
  },
  {
    name: "Dr. Kavita Rao",
    specialization: "Pediatrics",
    consultationFee: 600,
    isAvailable: false,
    availability: ["On Leave"],
    experience: "11 yrs",
  },
];

async function seed() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required in .env to run the seed script.");
  }

  await connectDB();

  // Seed doctor login account idempotently without deleting existing patient data
  const doctorEmail = process.env.SEED_DOCTOR_EMAIL || "doctor@medislot.in";
  const doctorPassword = process.env.SEED_DOCTOR_PASSWORD || "doctor123";
  const existingDoctorUser = await User.findOne({ email: doctorEmail });

  if (!existingDoctorUser) {
    const hashedPassword = await hashPassword(doctorPassword);
    await User.create({
      name: "Dr. Aarav Mehta",
      email: doctorEmail,
      password: hashedPassword,
      phone: "9876500001",
      role: "doctor",
    });
    console.log(`Seeded doctor account: ${doctorEmail}`);
  } else {
    console.log(`Doctor account already exists: ${doctorEmail}`);
  }

  // Seed sample patient login account idempotently for development testing
  const patientEmail = process.env.SEED_PATIENT_EMAIL || "patient@medislot.in";
  const patientPassword = process.env.SEED_PATIENT_PASSWORD || "patient123";
  const existingPatientUser = await User.findOne({ email: patientEmail });

  if (!existingPatientUser) {
    const hashedPassword = await hashPassword(patientPassword);
    await User.create({
      name: "Aanya Sharma",
      email: patientEmail,
      password: hashedPassword,
      phone: "9876543210",
      role: "patient",
    });
    console.log(`Seeded patient account: ${patientEmail}`);
  } else {
    console.log(`Patient account already exists: ${patientEmail}`);
  }

  // Seed doctors idempotently by name
  for (const doc of SAMPLE_DOCTORS) {
    const exists = await Doctor.findOne({ name: doc.name });
    if (!exists) {
      await Doctor.create(doc);
      console.log(`Seeded doctor record: ${doc.name}`);
    } else {
      console.log(`Doctor record already exists: ${doc.name}`);
    }
  }

  console.log("Seed completed successfully.");
  await mongoose.connection.close();
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
