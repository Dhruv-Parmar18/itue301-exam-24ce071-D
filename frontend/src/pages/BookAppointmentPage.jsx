import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { TIME_SLOTS, VISIT_TYPES } from '../utils/constants';
import { calcFee, todayString } from '../utils/format';

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState({ doctorId: '', date: '', timeSlot: TIME_SLOTS[0], visitType: 'in-person' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [booked, setBooked] = useState(null);

  useEffect(() => {
    api('/doctors')
      .then((data) => setDoctors(data.doctors))
      .catch(() => setLoadError('Unable to load doctors. Please try again.'))
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Derived during render from the selected doctor + visit type (no separate state)
  const selected = doctors.find((d) => d._id === form.doctorId);
  const fee = selected ? calcFee(selected.consultationFee, form.visitType) : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBooked(null);
    setSubmitting(true);
    try {
      const data = await api('/appointments', { method: 'POST', token, body: form });
      setBooked(data.appointment);
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(err.message); // e.g. "This time slot is already booked"
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p className="center">Loading doctors…</p>;
  if (loadError) return <p className="alert alert-error">{loadError}</p>;

  return (
    <div className="card form-card">
      <h2>Book an appointment</h2>
      <form onSubmit={handleSubmit}>
        <label>Doctor
          <select name="doctorId" value={form.doctorId} onChange={handleChange} required>
            <option value="">Select a doctor</option>
            {doctors.map((d) => (
              <option key={d._id} value={d._id} disabled={!d.isAvailable}>
                Dr. {d.name} — {d.specialization} (₹{d.consultationFee}){d.isAvailable ? '' : ' — unavailable'}
              </option>
            ))}
          </select>
        </label>
        <label>Date
          <input type="date" name="date" value={form.date} min={todayString()} onChange={handleChange} required />
        </label>
        <label>Time slot
          <select name="timeSlot" value={form.timeSlot} onChange={handleChange}>
            {TIME_SLOTS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Visit type
          <select name="visitType" value={form.visitType} onChange={handleChange}>
            {VISIT_TYPES.map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
        <p className="fee">Payable fee: ₹{fee ?? '___'}</p>
        {error && <p className="alert alert-error">{error}</p>}
        {booked && (
          <p className="alert alert-success">
            Booking confirmed! Your appointment number is <strong>{booked.appointmentNo}</strong>.
          </p>
        )}
        <button className="btn" disabled={submitting}>{submitting ? 'Booking…' : 'Book appointment'}</button>
      </form>
    </div>
  );
}
