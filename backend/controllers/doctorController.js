const mongoose = require('mongoose');
const Doctor = require('../models/Doctor');
const cache = require('../config/cache');
const HttpError = require('../utils/HttpError');
const { DOCTORS_CACHE_KEY } = require('../utils/constants');

exports.listDoctors = async (req, res) => {
  const cached = cache.get(DOCTORS_CACHE_KEY);
  if (cached) {
    res.set('X-Cache', 'HIT');
    return res.status(200).json({ success: true, doctors: cached });
  }
  const doctors = await Doctor.find().select('name specialization consultationFee isAvailable').sort('name').lean();
  cache.set(DOCTORS_CACHE_KEY, doctors); // only successful results are cached
  res.set('X-Cache', 'MISS');
  res.status(200).json({ success: true, doctors });
};

exports.updateDoctor = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'Invalid doctor id');
  if (typeof req.body.isAvailable !== 'boolean') throw new HttpError(400, 'isAvailable must be true or false');

  const mine = await Doctor.findOne({ userId: req.user.id }).select('_id').lean();
  if (!mine || String(mine._id) !== id) throw new HttpError(403, 'You can only update your own doctor profile');

  const doctor = await Doctor.findByIdAndUpdate(id, { isAvailable: req.body.isAvailable }, { new: true })
    .select('name specialization consultationFee isAvailable');
  if (!doctor) throw new HttpError(404, 'Doctor not found');

  cache.del(DOCTORS_CACHE_KEY); // next GET /doctors is a MISS with fresh data
  res.status(200).json({ success: true, doctor });
};
