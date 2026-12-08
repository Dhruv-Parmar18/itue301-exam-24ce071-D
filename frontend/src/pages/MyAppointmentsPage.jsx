import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { STATUSES, VISIT_TYPES } from '../utils/constants';

export default function MyAppointmentsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('All');
  const [type, setType] = useState('All');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api('/appointments/my', { token });
        setAppointments(data.appointments);
      } catch (err) {
        if (err.status === 401) {
          logout();
          navigate('/');
          return;
        }
        setError('Unable to load your appointments. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  // The card only knows appointmentNo, so find the matching record for its id
  const handleCancel = async (appointmentNo) => {
    const target = appointments.find((a) => a.appointmentNo === appointmentNo);
    setNotice('');
    try {
      const data = await api(`/appointments/${target._id}/cancel`, { method: 'PATCH', token });
      // update just this appointment from the response (no re-fetch)
      setAppointments((prev) => prev.map((a) => (a._id === target._id ? data.appointment : a)));
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setNotice(err.message);
    }
  };

  const visible = appointments.filter(
    (a) => (status === 'All' || a.status === status) && (type === 'All' || a.visitType === type)
  );

  if (loading) return <p className="center">Loading your appointments…</p>;
  if (error) return <p className="alert alert-error">{error}</p>;

  return (
    <div>
      <h2>My appointments</h2>
      <div className="filters">
        <label>Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {['All', ...STATUSES].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Visit type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {['All', ...VISIT_TYPES].map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
      </div>
      {notice && <p className="alert alert-error">{notice}</p>}
      {visible.length === 0 ? (
        <p className="muted">No appointments match.</p>
      ) : (
        <div className="grid">
          {visible.map((a) => (
            <AppointmentCard
              key={a._id}
              appointmentNo={a.appointmentNo}
              doctorName={a.doctorId?.name}
              date={a.date}
              timeSlot={a.timeSlot}
              visitType={a.visitType}
              status={a.status}
              fee={a.fee}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </div>
  );
}
