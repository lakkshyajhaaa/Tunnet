import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MusicDashboard } from './components/dashboard/MusicDashboard';
import { ThemeProvider } from './context/ThemeContext';
import { MainDisplay } from './components/dashboard/MainDisplay';
import { OrbitExplorer } from './pages/OrbitExplorer';
import { Library } from './pages/Library';
import { Search } from './pages/Search';
import { Profile } from './pages/Profile';
import { SpotifyCallback } from './pages/SpotifyCallback';
import { LandingPage } from './pages/LandingPage';
import { getSpotifyToken } from './services/SpotifyAuth';
import './index.css';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const token = getSpotifyToken();
  const isDemo = localStorage.getItem('tunnet_demo') === 'true';
  
  if (!token && !isDemo) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
};

const PageFade: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    style={{ width: '100%', minHeight: '100vh' }}
  >
    {children}
  </motion.div>
);

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Tunnet — Parametric Music Discovery Engine',
  '/dashboard': 'Discover · Tunnet',
  '/dashboard/search': 'Search 114K Tracks · Tunnet',
  '/dashboard/liked': 'Your Library · Tunnet',
  '/dashboard/profile': 'Connect Spotify · Tunnet',
  '/callback': 'Signing in · Tunnet',
};

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();
  const topKey = location.pathname.startsWith('/dashboard') ? '/dashboard' : location.pathname;

  useEffect(() => {
    document.title = ROUTE_TITLES[location.pathname] || 'Tunnet — Parametric Music Discovery Engine';
  }, [location.pathname]);

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={topKey}>
        <Route path="/" element={<PageFade><LandingPage /></PageFade>} />
        <Route path="/callback" element={<PageFade><SpotifyCallback /></PageFade>} />
        <Route path="/dashboard" element={<ProtectedRoute><PageFade><MusicDashboard /></PageFade></ProtectedRoute>}>
          <Route index element={<MainDisplay />} />
          <Route path="explorer" element={<OrbitExplorer />} />
          <Route path="search" element={<Search />} />
          <Route path="profile" element={<Profile />} />
          <Route path="liked" element={<Library />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
};

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AnimatedRoutes />
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
