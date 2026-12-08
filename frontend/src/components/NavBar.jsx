import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <Link to="/" className="brand">MediSlot</Link>
      <div className="nav-links">
        {user && role !== 'doctor' && (
          <>
            <Link to="/book">Book Appointment</Link>
            <Link to="/my-appointments">My Appointments</Link>
          </>
        )}
        {role === 'doctor' && <Link to="/doctor">Doctor Panel</Link>}
        {user ? (
          <>
            <span className="nav-user">{user.name}</span>
            <button className="btn btn-outline btn-sm" onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <Link to="/">Login</Link>
        )}
      </div>
    </nav>
  );
}
