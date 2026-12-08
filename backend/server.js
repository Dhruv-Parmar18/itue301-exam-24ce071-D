require('dotenv').config();
const connectDB = require('./config/db');
const Appointment = require('./models/Appointment');
require('./listeners/reminderListener'); // registers the event listener exactly once
const app = require('./app');

const PORT = process.env.PORT || 5000;

(async () => {
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set in .env');
    await connectDB();
    await Appointment.init(); // make sure the unique partial index exists before accepting bookings
    app.listen(PORT, () => console.log(`MediSlot API running on port ${PORT}`));
  } catch (err) {
    console.error('Startup failed:', err.message);
    process.exit(1);
  }
})();
