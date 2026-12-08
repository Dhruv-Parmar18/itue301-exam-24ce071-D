import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// No token -> "/". If roles are given and the user's role is not listed -> redirectTo.
export default function ProtectedRoute({ roles, redirectTo = '/my-appointments', children }) {
  const { token, role } = useAuth();
  if (!token) return <Navigate to="/" replace />;
  if (roles && !roles.includes(role)) return <Navigate to={redirectTo} replace />;
  return children;
}
