import { createBrowserRouter, Navigate, RouteObject } from 'react-router-dom';
import LoginPage from './pages/Auth/LoginPage';
import RegisterPage from './pages/Auth/RegisterPage';
import LandingPage from './pages/LandingPage';
import Dashboard from './pages/Dashboard';
import RecordingDetail from './pages/RecordingDetail';
import RecordingInterface from './pages/RecordingInterface';
import AIProcessingResults from './pages/AIProcessingResults';
import TaskManager from './pages/TaskManager';
import NotFound from './pages/NotFound';
import ProtectedShell from './components/ProtectedShell';

const routes: RouteObject[] = [
  { path: '/', element: <LandingPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    element: <ProtectedShell />,
    children: [
      { path: '/dashboard', element: <Dashboard /> },
      { path: '/record', element: <RecordingInterface /> },
      { path: '/recordings/:id', element: <RecordingDetail /> },
      { path: '/results', element: <AIProcessingResults /> },
      { path: '/tasks', element: <TaskManager /> },
      { path: '/ideas', element: <Navigate to="/dashboard" replace /> },
      { path: '/knowledge', element: <Navigate to="/dashboard" replace /> },
      { path: '/ai-assistant', element: <Navigate to="/dashboard" replace /> },
    ],
  },
  { path: '*', element: <NotFound /> },
];

const router = createBrowserRouter(routes);

export default router;
