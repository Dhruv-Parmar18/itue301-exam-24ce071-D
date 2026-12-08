const mongoose = require('mongoose');
const { TIME_SLOTS, VISIT_TYPES, STATUS_FLOW } = require('../utils/constants');

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNo: { type: String, required: true, unique: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    date: { type: Date, required: true },
    timeSlot: { type: String, enum: TIME_SLOTS, required: true },
    visitType: { type: String, enum: VISIT_TYPES, default: 'in-person' },
    fee: { type: Number, min: 0 },
    status: { type: String, enum: [...STATUS_FLOW, 'cancelled'], default: 'booked' },
  },
  { timestamps: true }
);

// Required index #1 doubles as the double-booking guard. It is UNIQUE, but only over
// non-cancelled appointments, so a cancelled slot can be booked again. The database
// enforces this atomically, even across several server instances.
// (partialFilterExpression cannot use $ne, so the active statuses are listed with $in; needs MongoDB 6.0+.)
appointmentSchema.index(
  { doctorId: 1, date: 1, timeSlot: 1 },
  { unique: true, partialFilterExpression: { status: { $in: STATUS_FLOW } } }
);
// Doctor dashboard: the partial index above cannot serve a query on doctorId alone
// (it excludes cancelled), so this plain index covers "all appointments of a doctor".
appointmentSchema.index({ doctorId: 1, date: 1 });
// Required index #2: fast "my appointments" listing
appointmentSchema.index({ patientId: 1, date: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
