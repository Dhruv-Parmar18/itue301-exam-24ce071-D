import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import NavBar from './components/NavBar';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import BookAppointmentPage from './pages/BookAppointmentPage';
import MyAppointmentsPage from './pages/MyAppointmentsPage';

// Loaded only when /doctor is opened -> separate JS chunk
const DoctorPanel = lazy(() => import('./pages/DoctorPanel'));

export default function App() {
  return (
    <>
      <NavBar />
      <main className="container">
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/book" element={<ProtectedRoute roles={['patient', 'admin']} redirectTo="/doctor"><BookAppointmentPage /></ProtectedRoute>} />
          <Route path="/my-appointments" element={<ProtectedRoute roles={['patient', 'admin']} redirectTo="/doctor"><MyAppointmentsPage /></ProtectedRoute>} />
          <Route path="/doctor" element={(
              <ProtectedRoute roles={['doctor']}>
                <Suspense fallback={<p className="center">Loading doctor tools…</p>}>
                  <DoctorPanel />
                </Suspense>
              </ProtectedRoute>
            )} />
        </Routes>
      </main>
    </>
  );
}
