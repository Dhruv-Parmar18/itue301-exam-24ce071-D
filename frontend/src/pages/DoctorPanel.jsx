import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { STATUS_COLORS, STATUS_FLOW } from '../utils/constants';
import { formatDate } from '../utils/format';

const ACTION_LABELS = { booked: 'Check in', 'checked-in': 'Start consultation', 'in-consultation': 'Complete' };

export default function DoctorPanel() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const [doctor, setDoctor] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState(null);

  const handleUnauthorized = (err) => {
    if (err.status !== 401) return false;
    logout();
    navigate('/');
    return true;
  };

  const loadAppointments = async () => {
    try {
      const data = await api('/appointments/doctor', { token });
      setAppointments(data.appointments);
      setError('');
    } catch (err) {
      if (handleUnauthorized(err)) return;
      setError('Unable to load your appointments. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAppointments();
    api('/doctors')
      .then((data) => setDoctor(data.doctors.find((d) => d._id === user.doctorId) || null))
      .catch(() => setMessage({ type: 'error', text: 'Unable to load your profile.' }));
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleAvailability = async () => {
    try {
      const data = await api(`/doctors/${doctor._id}`, { method: 'PATCH', token, body: { isAvailable: !doctor.isAvailable } });
      setDoctor(data.doctor);
      setMessage(null);
    } catch (err) {
      if (!handleUnauthorized(err)) setMessage({ type: 'error', text: err.message });
    }
  };

  const advanceStatus = async (appt) => {
    const next = STATUS_FLOW[STATUS_FLOW.indexOf(appt.status) + 1];
    setBusyId(appt._id);
    setMessage(null);
    try {
      await api(`/appointments/${appt._id}/status`, { method: 'PATCH', token, body: { status: next } });
      await loadAppointments(); // refresh the list after a successful update
      setMessage({ type: 'success', text: `${appt.appointmentNo} is now ${next}` });
    } catch (err) {
      if (!handleUnauthorized(err)) setMessage({ type: 'error', text: err.message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <h2>Doctor Panel</h2>
      {doctor && (
        <div className="card panel-head">
          <p>
            <strong>Dr. {doctor.name}</strong> · {doctor.specialization} — currently{' '}
            <strong>{doctor.isAvailable ? 'available' : 'unavailable'}</strong>
          </p>
          <button className="btn btn-outline btn-sm" onClick={toggleAvailability}>
            Mark {doctor.isAvailable ? 'unavailable' : 'available'}
          </button>
        </div>
      )}

      <h3 className="section-title">My appointments</h3>
      {message && <p className={`alert alert-${message.type}`} style={{ marginBottom: 12 }}>{message.text}</p>}
      {loading ? (
        <p className="center">Loading your appointments…</p>
      ) : error ? (
        <p className="alert alert-error">{error}</p>
      ) : appointments.length === 0 ? (
        <p className="card muted">No appointments have been booked with you yet.</p>
      ) : (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr><th>Appointment</th><th>Patient</th><th>Date &amp; time</th><th>Visit</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {appointments.map((a) => (
                <tr key={a._id}>
                  <td className="mono">{a.appointmentNo}</td>
                  <td>
                    {a.patientId?.name || 'Unknown patient'}
                    <small>{[a.patientId?.phone, a.patientId?.email].filter(Boolean).join(' · ')}</small>
                  </td>
                  <td>{formatDate(a.date)}<small>{a.timeSlot}</small></td>
                  <td>{a.visitType === 'video' && <span className="tag-video">VIDEO</span>}{a.visitType}</td>
                  <td><span className={`badge badge-${STATUS_COLORS[a.status] || 'grey'}`}>{a.status}</span></td>
                  <td>
                    {ACTION_LABELS[a.status] ? (
                      <button className="btn btn-sm" disabled={busyId === a._id} onClick={() => advanceStatus(a)}>
                        {busyId === a._id ? 'Updating…' : ACTION_LABELS[a.status]}
                      </button>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
