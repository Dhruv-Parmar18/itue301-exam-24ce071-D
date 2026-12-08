const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const appointmentEvents = require('../events/appointmentEvents');
const HttpError = require('../utils/HttpError');
const { STATUS_FLOW } = require('../utils/constants');
const { todayUtc } = require('../utils/date');

const calcFee = (base, visitType) => (visitType === 'video' ? Math.round(base * 0.8) : base);
const newAppointmentNo = () => `MS${Date.now()}${Math.floor(100 + Math.random() * 900)}`;
const POPULATE = ['doctorId', 'name specialization'];

exports.bookAppointment = async (req, res) => {
  const { doctorId, date, timeSlot, visitType } = req.body; // already validated; any client "fee" is ignored

  const doctor = await Doctor.findById(doctorId).lean();
  if (!doctor) throw new HttpError(400, 'Doctor does not exist');
  if (!doctor.isAvailable) throw new HttpError(400, 'Doctor is not available');

  const taken = await Appointment.findOne({ doctorId, date, timeSlot, status: { $ne: 'cancelled' } }).lean();
  if (taken) throw new HttpError(409, 'This time slot is already booked');

  let appointment;
  try {
    appointment = await Appointment.create({
      appointmentNo: newAppointmentNo(),
      patientId: req.user.id,
      doctorId,
      date,
      timeSlot,
      visitType,
      fee: calcFee(doctor.consultationFee, visitType),
    });
  } catch (err) {
    // Two simultaneous requests can both pass the check above; the unique partial index rejects the loser.
    if (err.code === 11000 && err.keyPattern && err.keyPattern.timeSlot) {
      throw new HttpError(409, 'This time slot is already booked');
    }
    throw err;
  }

  // Fire-and-forget: the listener runs asynchronously, the response is not delayed
  appointmentEvents.emit('appointment-booked', {
    appointmentNo: appointment.appointmentNo,
    doctorName: doctor.name,
    date: appointment.date.toISOString().slice(0, 10),
    timeSlot: appointment.timeSlot,
  });

  res.status(201).json({
    success: true,
    appointment: { ...appointment.toObject(), doctorId: { _id: doctor._id, name: doctor.name, specialization: doctor.specialization } },
  });
};

exports.myAppointments = async (req, res) => {
  const appointments = await Appointment.find({ patientId: req.user.id })
    .sort({ date: -1 })
    .populate(...POPULATE)
    .lean();
  res.status(200).json({ success: true, appointments });
};

// :id may be the Mongo _id or the human-readable appointmentNo
const findByRef = (ref) =>
  mongoose.isValidObjectId(ref) ? Appointment.findById(ref) : Appointment.findOne({ appointmentNo: ref });

exports.cancelAppointment = async (req, res) => {
  const appointment = await findByRef(req.params.id);
  if (!appointment) throw new HttpError(404, 'Appointment not found');
  if (String(appointment.patientId) !== req.user.id) throw new HttpError(403, 'You can only cancel your own appointment');
  if (appointment.status !== 'booked') throw new HttpError(400, `Cannot cancel an appointment that is ${appointment.status}`);

  appointment.status = 'cancelled';
  await appointment.save();
  await appointment.populate(...POPULATE);
  res.status(200).json({ success: true, appointment });
};

exports.updateStatus = async (req, res) => {
  const appointment = await findByRef(req.params.id);
  if (!appointment) throw new HttpError(404, 'Appointment not found');

  const mine = await Doctor.findOne({ userId: req.user.id }).select('_id').lean();
  if (!mine || String(mine._id) !== String(appointment.doctorId)) {
    throw new HttpError(403, 'This appointment is not assigned to you');
  }

  const current = STATUS_FLOW.indexOf(appointment.status);
  if (current === -1 || current === STATUS_FLOW.length - 1) {
    throw new HttpError(400, `Appointment is ${appointment.status}; no further status change allowed`);
  }
  const next = STATUS_FLOW[current + 1];
  const requested = req.body && req.body.status !== undefined ? req.body.status : next;
  if (requested !== next) {
    throw new HttpError(400, `Invalid transition ${appointment.status} -> ${requested}. Next allowed status is ${next}`);
  }

  appointment.status = next;
  await appointment.save();
  await appointment.populate(...POPULATE);
  res.status(200).json({ success: true, appointment });
};

// Appointments of the logged-in doctor only: the doctor profile is found through User.userId
exports.doctorAppointments = async (req, res) => {
  const doctor = await Doctor.findOne({ userId: req.user.id }).select('_id').lean();
  if (!doctor) throw new HttpError(403, 'No doctor profile is linked to this account');

  const appointments = await Appointment.find({ doctorId: doctor._id })
    .populate('patientId', 'name email phone')
    .lean();

  // Upcoming open appointments first (soonest first), then everything else (most recent first)
  const today = todayUtc();
  const key = (a) => `${a.date.toISOString().slice(0, 10)} ${a.timeSlot}`;
  const isUpcoming = (a) => a.date >= today && !['completed', 'cancelled'].includes(a.status);
  const upcoming = appointments.filter(isUpcoming).sort((a, b) => key(a).localeCompare(key(b)));
  const rest = appointments.filter((a) => !isUpcoming(a)).sort((a, b) => key(b).localeCompare(key(a)));

  res.status(200).json({ success: true, appointments: [...upcoming, ...rest] });
};
