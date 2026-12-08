import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function DoctorPanel() {
  const { user, token } = useAuth();
  const [doctor, setDoctor] = useState(null);
  const [apptNo, setApptNo] = useState('');
  const [message, setMessage] = useState(null);

  useEffect(() => {
    api('/doctors')
      .then((data) => setDoctor(data.doctors.find((d) => d._id === user.doctorId) || null))
      .catch(() => setMessage({ type: 'error', text: 'Unable to load your profile.' }));
  }, [user.doctorId]);

  const toggleAvailability = async () => {
    try {
      const data = await api(`/doctors/${doctor._id}`, { method: 'PATCH', token, body: { isAvailable: !doctor.isAvailable } });
      setDoctor(data.doctor);
      setMessage(null);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const advanceStatus = async (e) => {
    e.preventDefault();
    try {
      const data = await api(`/appointments/${apptNo.trim()}/status`, { method: 'PATCH', token });
      setMessage({ type: 'success', text: `${data.appointment.appointmentNo} is now ${data.appointment.status}` });
      setApptNo('');
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="card form-card">
      <h2>Doctor Panel</h2>
      {doctor && (
        <p>
          Dr. {doctor.name} ({doctor.specialization}) — currently{' '}
          <strong>{doctor.isAvailable ? 'available' : 'unavailable'}</strong>
          <button className="btn btn-outline btn-sm" style={{ marginLeft: 12 }} onClick={toggleAvailability}>
            Mark {doctor.isAvailable ? 'unavailable' : 'available'}
          </button>
        </p>
      )}
      <h3>Appointment status updates</h3>
      <p className="muted">Enter an appointment number to move it forward: booked → checked-in → in-consultation → completed.</p>
      <form onSubmit={advanceStatus}>
        <input placeholder="Appointment number, e.g. MS17967…" value={apptNo} onChange={(e) => setApptNo(e.target.value)} required />
        <button className="btn">Advance status</button>
      </form>
      {message && <p className={`alert alert-${message.type}`}>{message.text}</p>}
    </div>
  );
}
