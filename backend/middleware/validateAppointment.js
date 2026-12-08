const mongoose = require('mongoose');
const { TIME_SLOTS, VISIT_TYPES } = require('../utils/constants');
const { toUtcMidnight, todayUtc } = require('../utils/date');

// Pure input validation: runs before any database call
module.exports = (req, res, next) => {
  const { doctorId, date, timeSlot, visitType = 'in-person' } = req.body || {};
  const fail = (message) => res.status(400).json({ success: false, message });

  if (!mongoose.isValidObjectId(doctorId)) return fail('doctorId must be a valid id');
  const day = toUtcMidnight(date);
  if (!day) return fail('date must be a valid date');
  if (day < todayUtc()) return fail('date cannot be in the past');
  if (!TIME_SLOTS.includes(timeSlot)) return fail(`timeSlot must be one of: ${TIME_SLOTS.join(', ')}`);
  if (!VISIT_TYPES.includes(visitType)) return fail(`visitType must be one of: ${VISIT_TYPES.join(', ')}`);

  req.body.date = day; // normalised to midnight UTC
  req.body.visitType = visitType;
  next();
};
