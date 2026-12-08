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
    // Links a doctor-role login to this profile, so a doctor can only access their own data.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// One login per profile. Partial (not sparse) so profiles with a missing OR null userId never collide:
// a sparse unique index still indexes an explicit null, so a second null would be rejected.
doctorSchema.index({ userId: 1 }, { unique: true, partialFilterExpression: { userId: { $type: 'objectId' } } });

module.exports = mongoose.model('Doctor', doctorSchema);
