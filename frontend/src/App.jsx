import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import CitizenPortal from './pages/CitizenPortal';
import TrackTicket from './pages/TrackTicket';
import AdminDashboard from './pages/AdminDashboard';

function AppShell() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <div className="w-full min-h-screen bg-slate-50 flex flex-col">
      {!isAdminRoute && <Navbar />}
      <div className="flex-1 w-full">
        <Routes>
          <Route path="/" element={<CitizenPortal />} />
          <Route path="/track" element={<TrackTicket />} />
          <Route path="/admin/*" element={<AdminDashboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
