const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Doctor name is required'], trim: true },
    specialization: { type: String, required: [true, 'Specialization is required'], trim: true },
    consultationFee: {
      type: Number,
      required: [true, 'Consultation fee is required'],
      min: [100, 'Fee must be at least 100'],
      max: [5000, 'Fee must be at most 5000'],
    },
    isAvailable: { type: Boolean, default: true },
    // Links a doctor-role login to this profile, so a doctor can only change their own data.
    // sparse unique: one login per profile; profiles without a login are allowed.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: true, sparse: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Doctor', doctorSchema);
