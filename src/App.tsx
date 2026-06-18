import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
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

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/callback" element={<SpotifyCallback />} />
          <Route path="/dashboard" element={<ProtectedRoute><MusicDashboard /></ProtectedRoute>}>
            <Route index element={<MainDisplay />} />
            <Route path="explorer" element={<OrbitExplorer />} />
            <Route path="search" element={<Search />} />
            <Route path="profile" element={<Profile />} />
            <Route path="liked" element={<Library />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
