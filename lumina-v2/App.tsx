// ── App.tsx ───────────────────────────────────────────────────────────────────
// Root application shell.
//
// Responsibilities:
//   1. Render BackgroundCanvas ONCE at the very bottom of the DOM stack (z-0)
//   2. Manage authentication state + session persistence
//   3. Route between Login ↔ UserDashboard ↔ AdminDashboard
//   4. Handle admin ↔ user view switching for admin-role users
//   5. Show a full-page skeleton loader on initial hydration
//
// Architecture notes:
//   - AdminDashboard and UserDashboard are lazy-loaded (code-split bundles)
//   - BackgroundCanvas is eagerly imported — it renders immediately on
//     the first paint so there is no "flash of white background"
//   - Session is persisted to localStorage (TODO: migrate to httpOnly cookie)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { AuthState, User } from './types';

// ── Eager imports (render on first frame) ─────────────────────────────────────
import Login           from './components/Login';
import BackgroundCanvas from './components/BackgroundCanvas';

// ── Lazy imports (separate JS chunks, loaded only when needed) ────────────────
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const UserDashboard  = lazy(() => import('./components/UserDashboard'));

// ── Storage keys ──────────────────────────────────────────────────────────────
// Centralised here so any future migration to httpOnly cookies touches one spot
const SESSION_USER_KEY  = 'lumina_session_user';
const SESSION_TOKEN_KEY = 'lumina_session_token';

// ── Loading fallback ──────────────────────────────────────────────────────────
// Shown while the lazy chunk (AdminDashboard / UserDashboard) is downloading.
// Uses only CSS classes from index.css — no inline style needed.
const DashboardLoader: React.FC = () => (
  <div
    className="loading-spinner"
    style={{ minHeight: '100vh', position: 'relative', zIndex: 20 }}
  >
    {/* Animated gem icon */}
    <span className="cc-gem" style={{ fontSize: '2rem' }}>
      <i className="fas fa-gem" />
    </span>
    <span className="label-caps" style={{ letterSpacing: '0.18em' }}>
      Loading Lumina…
    </span>
  </div>
);

// ── Initial skeleton (before session check completes) ────────────────────────
// Renders for a single tick — prevents layout shift on hydration
const InitSkeleton: React.FC = () => (
  <div style={{ minHeight: '100vh', position: 'relative', zIndex: 20 }} />
);

// ─────────────────────────────────────────────────────────────────────────────
const App: React.FC = () => {

  // ── Auth state ──────────────────────────────────────────────────────────
  const [auth, setAuth] = useState<AuthState>({
    isAuthenticated: false,
    user:  null,
    token: null,
  });

  // ── UI state ─────────────────────────────────────────────────────────────
  const [hydrating, setHydrating]   = useState(true);  // session check in progress
  const [isAdminView, setIsAdminView] = useState(false); // toggle admin ↔ home

  // ── Session restore on mount ─────────────────────────────────────────────
  useEffect(() => {
    try {
      const storedUser  = localStorage.getItem(SESSION_USER_KEY);
      const storedToken = localStorage.getItem(SESSION_TOKEN_KEY);

      if (storedUser && storedToken) {
        const user: User = JSON.parse(storedUser);
        setAuth({ isAuthenticated: true, user, token: storedToken });
        // Admins always land in admin view on restore
        if (user.role === 'admin') setIsAdminView(true);
      }
    } catch {
      // Corrupted session data — clear it and start fresh
      localStorage.removeItem(SESSION_USER_KEY);
      localStorage.removeItem(SESSION_TOKEN_KEY);
    } finally {
      setHydrating(false);
    }
  }, []);

  // ── Login handler ────────────────────────────────────────────────────────
  const handleLogin = (user: User, token: string) => {
    localStorage.setItem(SESSION_USER_KEY,  JSON.stringify(user));
    localStorage.setItem(SESSION_TOKEN_KEY, token);
    setAuth({ isAuthenticated: true, user, token });
    setIsAdminView(user.role === 'admin');
  };

  // ── Logout handler ───────────────────────────────────────────────────────
  const handleLogout = () => {
    localStorage.removeItem(SESSION_USER_KEY);
    localStorage.removeItem(SESSION_TOKEN_KEY);
    setAuth({ isAuthenticated: false, user: null, token: null });
    setIsAdminView(false);
  };

  // ── Switch to admin console ──────────────────────────────────────────────
  const goToAdmin = () => setIsAdminView(true);

  // ── Switch back to home app ──────────────────────────────────────────────
  const goToHome = () => setIsAdminView(false);

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      {/*
        ── BackgroundCanvas ────────────────────────────────────────────────
        Renders at position: fixed, z-index: 0.
        Sits BEHIND everything — is never unmounted even during route changes.
        interactive=true enables the mouse-parallax orb depth effect.
        Pauses all animations when the browser tab is hidden (saves CPU/GPU).
      */}
      <BackgroundCanvas
        interactive={true}
        intensity="normal"
        pauseOnBlur={true}
      />

      {/*
        ── App content ─────────────────────────────────────────────────────
        z-index: 20 (set by .app-shell or each page's root element)
        This wrapper is transparent — background shows through.
      */}
      {hydrating ? (
        // Render nothing visible until session check is done (1 tick)
        <InitSkeleton />

      ) : !auth.isAuthenticated || !auth.user ? (
        // ── Unauthenticated — show login page ─────────────────────────
        <Login onLogin={handleLogin} />

      ) : isAdminView && auth.user.role === 'admin' ? (
        // ── Admin console view ─────────────────────────────────────────
        <>
          <Suspense fallback={<DashboardLoader />}>
            <AdminDashboard
              user={auth.user}
              onLogout={handleLogout}
            />
          </Suspense>

          {/* ── Switch to home app button (bottom-right FAB) ── */}
          <button
            onClick={goToHome}
            className="btn-ghost"
            style={{
              position: 'fixed',
              bottom: '1.5rem',
              right:  '1.5rem',
              zIndex: 9000,
              gap:    '0.5rem',
              display: 'flex',
              alignItems: 'center',
              padding: '0.75rem 1.2rem',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
            }}
            title="Go to Home App"
          >
            <span>🏠</span>
            <span
              className="label-caps"
              style={{ letterSpacing: '0.1em', fontSize: '0.72rem' }}
            >
              Home App
            </span>
          </button>
        </>

      ) : (
        // ── User / home dashboard ──────────────────────────────────────
        <>
          <Suspense fallback={<DashboardLoader />}>
            <UserDashboard
              user={auth.user}
              onLogout={handleLogout}
            />
          </Suspense>

          {/* ── Admin console button — only visible to admin role ── */}
          {auth.user.role === 'admin' && (
            <button
              onClick={goToAdmin}
              className="btn-cta"
              style={{
                position: 'fixed',
                bottom: '1.5rem',
                right:  '1.5rem',
                zIndex: 9000,
                gap:    '0.5rem',
                display: 'flex',
                alignItems: 'center',
                padding: '0.75rem 1.2rem',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
              }}
              title="Open Admin Console"
            >
              <span>🛡️</span>
              <span
                className="label-caps"
                style={{ letterSpacing: '0.1em', fontSize: '0.72rem' }}
              >
                Admin Console
              </span>
            </button>
          )}
        </>
      )}
    </>
  );
};

export default App;
