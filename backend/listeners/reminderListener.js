const appointmentEvents = require('../events/appointmentEvents');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stamp = () => new Date().toISOString();

appointmentEvents.on('appointment-booked', async ({ appointmentNo, doctorName, date, timeSlot }) => {
  try {
    console.log(`[REMINDER] start ${appointmentNo} | Dr. ${doctorName} | ${date} ${timeSlot} | ${stamp()}`);
    await delay(2000); // simulated SMS gateway
    console.log(`[REMINDER] done ${appointmentNo} | ${stamp()}`);
  } catch (err) {
    console.error(`[REMINDER] failed ${appointmentNo}: ${err.message}`); // never crash the server
  }
});
