import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { PublicLayout } from './components/PublicLayout';
import { GuestOnly, RequireAuth, RequireRole } from './components/guards';
import AnalyticsPage from './pages/AnalyticsPage';
import ComplaintPage from './pages/ComplaintPage';
import DashboardPage from './pages/DashboardPage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import NewComplaintPage from './pages/NewComplaintPage';
import NotFoundPage from './pages/NotFoundPage';
import ProfilePage from './pages/ProfilePage';
import RegisterPage from './pages/RegisterPage';
import TrackPage from './pages/TrackPage';
import UsersPage from './pages/UsersPage';

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="track" element={<TrackPage />} />
        <Route element={<GuestOnly />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="complaints/:id" element={<ComplaintPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route element={<RequireRole role="student" />}>
            <Route path="complaints/new" element={<NewComplaintPage />} />
          </Route>
          <Route element={<RequireRole role="admin" />}>
            <Route path="admin/analytics" element={<AnalyticsPage />} />
            <Route path="admin/users" element={<UsersPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
