export const TIME_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];
export const STATUSES = ['booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'];
export const VISIT_TYPES = ['in-person', 'video'];
// Forward-only order; the next status is the one after the current index
export const STATUS_FLOW = ['booked', 'checked-in', 'in-consultation', 'completed'];
export const STATUS_COLORS = {
  booked: 'blue',
  'checked-in': 'teal',
  'in-consultation': 'orange',
  completed: 'green',
  cancelled: 'grey',
};
