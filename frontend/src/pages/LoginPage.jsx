import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function LoginPage() {
  const { token, role, login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (token) return <Navigate to={role === 'doctor' ? '/doctor' : '/book'} replace />;

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        await api('/auth/register', { method: 'POST', body: form });
      }
      const data = await api('/auth/login', { method: 'POST', body: { email: form.email, password: form.password } });
      login(data.user, data.token);
      navigate(data.user.role === 'doctor' ? '/doctor' : '/book');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card form-card">
      <h2>{mode === 'login' ? 'Login to MediSlot' : 'Create patient account'}</h2>
      <form onSubmit={handleSubmit}>
        {mode === 'register' && (
          <>
            <label>Name<input name="name" value={form.name} onChange={handleChange} required /></label>
            <label>Phone (10 digits)<input name="phone" value={form.phone} onChange={handleChange} pattern="\d{10}" required /></label>
          </>
        )}
        <label>Email<input type="email" name="email" value={form.email} onChange={handleChange} required /></label>
        <label>Password<input type="password" name="password" value={form.password} onChange={handleChange} minLength={6} required /></label>
        {error && <p className="alert alert-error">{error}</p>}
        <button className="btn" disabled={submitting}>
          {submitting ? 'Please wait…' : mode === 'login' ? 'Login' : 'Register & Login'}
        </button>
      </form>
      <p className="muted switch">
        {mode === 'login' ? 'New patient? ' : 'Already registered? '}
        <button type="button" className="link-btn" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
          {mode === 'login' ? 'Create an account' : 'Login'}
        </button>
      </p>
    </div>
  );
}
