import { formatDate } from '../utils/format';

const STATUS_COLORS = {
  booked: 'blue',
  'checked-in': 'teal',
  'in-consultation': 'orange',
  completed: 'green',
  cancelled: 'grey',
};

// Presentational only: receives data + onCancel, never calls the API
export default function AppointmentCard({ appointmentNo, doctorName, date, timeSlot, visitType, status, fee, onCancel }) {
  return (
    <div className="card appt-card">
      <div className="appt-head">
        <span className="appt-no">{appointmentNo}</span>
        <span>
          {visitType === 'video' && <span className="tag-video">VIDEO</span>}
          <span className={`badge badge-${STATUS_COLORS[status] || 'grey'}`}>{status}</span>
        </span>
      </div>
      <h3>Dr. {doctorName}</h3>
      <p className="muted">
        {formatDate(date)} · {timeSlot} · {visitType}
      </p>
      <div className="appt-foot">
        <strong>₹{fee}</strong>
        {status === 'booked' && (
          <button className="btn btn-danger btn-sm" onClick={() => onCancel(appointmentNo)}>Cancel</button>
        )}
      </div>
    </div>
  );
}
