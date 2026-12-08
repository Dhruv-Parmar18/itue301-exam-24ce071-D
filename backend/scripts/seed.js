require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');

const DOCTOR_EMAIL = process.env.SEED_DOCTOR_EMAIL || 'doctor@medislot.dev';
const DOCTOR_PASSWORD = process.env.SEED_DOCTOR_PASSWORD || 'Doctor@123'; // development only

const doctors = [
  { name: 'Anita Sharma', specialization: 'Cardiology', consultationFee: 800, isAvailable: true },
  { name: 'Rahul Mehta', specialization: 'Dermatology', consultationFee: 500, isAvailable: true },
  { name: 'Priya Patel', specialization: 'Pediatrics', consultationFee: 400, isAvailable: true },
  { name: 'Vikram Desai', specialization: 'Orthopedics', consultationFee: 1000, isAvailable: false },
];

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Appointment.init(); // build indexes

  // upsert by name so re-running never duplicates
  for (const d of doctors) {
    await Doctor.updateOne({ name: d.name }, { $setOnInsert: d }, { upsert: true });
  }

  // doctor login: created once, with role 'doctor' set directly (register endpoint cannot do this)
  let user = await User.findOne({ email: DOCTOR_EMAIL });
  if (!user) {
    user = await User.create({
      name: 'Dr. Anita Sharma',
      email: DOCTOR_EMAIL,
      password: await bcrypt.hash(DOCTOR_PASSWORD, 10),
      phone: '9999999999',
      role: 'doctor',
    });
  }
  await Doctor.updateOne({ name: 'Anita Sharma' }, { userId: user._id });

  console.log(`Seeded ${await Doctor.countDocuments()} doctors. Doctor login: ${DOCTOR_EMAIL} / ${DOCTOR_PASSWORD}`);
  await mongoose.disconnect();
})().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
