const router = require('express').Router();
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');
const ctrl = require('../controllers/appointmentController');

router.post('/', authGuard, authorize('patient'), validateAppointment, ctrl.bookAppointment);
router.get('/my', authGuard, authorize('patient'), ctrl.myAppointments);
router.get('/doctor', authGuard, authorize('doctor'), ctrl.doctorAppointments);
// Any logged-in user passes the guard; the controller enforces ownership (403 otherwise)
router.patch('/:id/cancel', authGuard, ctrl.cancelAppointment);
router.patch('/:id/status', authGuard, authorize('doctor'), ctrl.updateStatus);

module.exports = router;
