import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { LocationProvider } from './context/LocationContext.jsx';
import { RealtimeProvider } from './context/RealtimeContext.jsx';
import AppShell from './components/AppShell.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { PageLoader } from './components/ui.jsx';
import { safeNext } from './lib/nav.js';
import Landing from './pages/Landing.jsx';
import Auth from './pages/Auth.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Explore from './pages/Explore.jsx';
import GameDetail from './pages/GameDetail.jsx';
import HostGame from './pages/HostGame.jsx';
import Clubs from './pages/Clubs.jsx';
import ClubDetail from './pages/ClubDetail.jsx';
import Community from './pages/Community.jsx';
import Profile from './pages/Profile.jsx';
import Plans from './pages/Plans.jsx';
import NotFound from './pages/NotFound.jsx';

function RequireAuth({ children, allowUnboarded = false }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <PageLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (!allowUnboarded && !user.onboarded) return <Navigate to="/onboarding" replace />;
  return children;
}

function PublicOnly({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <PageLoader />;
  // After logging in, go back to the page that asked for it (e.g. a shared game link).
  if (user) return <Navigate to={user.onboarded ? safeNext(location.search) || '/explore' : '/onboarding'} replace />;
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <LocationProvider>
          <RealtimeProvider>
            <BrowserRouter>
              <ErrorBoundary>
                <Routes>
                  <Route path="/" element={<PublicOnly><Landing /></PublicOnly>} />
                  <Route path="/login" element={<PublicOnly><Auth mode="login" /></PublicOnly>} />
                  <Route path="/signup" element={<PublicOnly><Auth mode="signup" /></PublicOnly>} />
                  <Route path="/onboarding" element={<RequireAuth allowUnboarded><Onboarding /></RequireAuth>} />
                  <Route element={<RequireAuth><AppShell /></RequireAuth>}>
                    <Route path="/explore" element={<Explore />} />
                    <Route path="/games/:id" element={<GameDetail />} />
                    <Route path="/host" element={<HostGame />} />
                    <Route path="/clubs" element={<Clubs />} />
                    <Route path="/clubs/:id" element={<ClubDetail />} />
                    <Route path="/community" element={<Community />} />
                    <Route path="/me" element={<Profile self />} />
                    <Route path="/u/:id" element={<Profile />} />
                    <Route path="/plans" element={<Plans />} />
                  </Route>
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </ErrorBoundary>
            </BrowserRouter>
          </RealtimeProvider>
        </LocationProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
