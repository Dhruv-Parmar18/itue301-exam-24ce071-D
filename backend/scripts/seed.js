require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');

// Development-only password shared by the seeded doctor accounts (each doctor still has their own login)
const DOCTOR_PASSWORD = process.env.SEED_DOCTOR_PASSWORD || 'Doctor@123';

// Doctor accounts exist only because this script (an admin-run operation) creates them:
// the public register endpoint always assigns role "patient".
// Anita keeps her original login (doctor@medislot.dev) so existing databases get no duplicate user.
const doctors = [
  { name: 'Anita Sharma', specialization: 'Cardiology', consultationFee: 800, isAvailable: true, email: 'doctor@medislot.dev', phone: '9999999999' },
  { name: 'Rahul Mehta', specialization: 'Dermatology', consultationFee: 500, isAvailable: true, email: 'rahul.mehta@medislot.dev', phone: '9999999992' },
  { name: 'Priya Patel', specialization: 'Pediatrics', consultationFee: 400, isAvailable: true, email: 'priya.patel@medislot.dev', phone: '9999999993' },
  { name: 'Vikram Desai', specialization: 'Orthopedics', consultationFee: 1000, isAvailable: false, email: 'vikram.desai@medislot.dev', phone: '9999999994' },
];

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Database: ${mongoose.connection.name}`);
  await Promise.all([User.init(), Appointment.init()]);
  await Doctor.syncIndexes(); // replaces an older sparse userId index with the current partial one

  for (const { email, phone, ...profile } of doctors) {
    // upsert by name so re-running never duplicates; existing specialization/fee/availability are kept
    const doctor = await Doctor.findOneAndUpdate({ name: profile.name }, { $setOnInsert: profile }, { upsert: true, returnDocument: 'after' });

    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        name: `Dr. ${profile.name}`, email, phone, role: 'doctor',
        password: await bcrypt.hash(DOCTOR_PASSWORD, 10),
      });
    } else if (user.role !== 'doctor') {
      throw new Error(`${email} already exists with role "${user.role}"; refusing to turn it into a doctor account`);
    }
    await Doctor.updateOne({ _id: doctor._id }, { userId: user._id });
  }

  const all = await Doctor.find().populate('userId', 'email').sort('name').lean();
  console.log(`Doctors in database: ${all.length}`);
  all.forEach((d) => console.log(`  ${d.name.padEnd(14)} ${d.specialization.padEnd(12)} ₹${d.consultationFee}  ${d.isAvailable ? 'available  ' : 'unavailable'}  login: ${d.userId ? d.userId.email : 'NONE'}`));
  const dupes = doctors.filter((d) => all.filter((x) => x.name === d.name).length > 1);
  if (dupes.length) console.warn(`WARNING: duplicate doctor profiles found for: ${dupes.map((d) => d.name).join(', ')}`);
  console.log(`Doctor password (development only): ${DOCTOR_PASSWORD}`);
  await mongoose.disconnect();
})().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
