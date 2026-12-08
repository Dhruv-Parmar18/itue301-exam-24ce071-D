const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const HttpError = require('../utils/HttpError');

const publicUser = (u, doctorId) => ({
  id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role,
  ...(doctorId ? { doctorId } : {}),
});

exports.register = async (req, res) => {
  const { name, email, password, phone } = req.body || {};
  if (!name || !email || !password) throw new HttpError(400, 'name, email and password are required');
  if (typeof password !== 'string' || password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');

  const hash = await bcrypt.hash(password, 10);
  // role is never read from the body: always 'patient'
  const user = await User.create({ name, email, phone, password: hash, role: 'patient' });
  res.status(201).json({ success: true, user: publicUser(user) });
};

exports.login = async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) throw new HttpError(400, 'email and password are required');

  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
  const ok = user && (await bcrypt.compare(String(password), user.password));
  if (!ok) throw new HttpError(401, 'Invalid email or password');

  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
  let doctorId;
  if (user.role === 'doctor') {
    const doc = await Doctor.findOne({ userId: user._id }).select('_id').lean();
    doctorId = doc && doc._id;
  }
  res.status(200).json({ success: true, token, user: publicUser(user, doctorId) });
};
