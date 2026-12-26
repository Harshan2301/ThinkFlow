import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AppShell from './AppShell';
import { LogoMark } from './Logo';

const BootScreen = () => (
  <div className="boot" role="status" aria-live="polite">
    <span className="boot-mark">
      <LogoMark size={40} />
    </span>
    Setting the table
  </div>
);

const ProtectedShell = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <BootScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <AppShell />;
};

export default ProtectedShell;
