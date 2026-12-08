const { EventEmitter } = require('events');

class AppointmentEvents extends EventEmitter {}

// One shared instance for the whole app
module.exports = new AppointmentEvents();
