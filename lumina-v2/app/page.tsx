"use client";

import dynamic from 'next/dynamic';
import React, { useState, useEffect, Suspense } from 'react';
import { AuthState, User } from '../types';

// Client-side only components
const BackgroundCanvas = dynamic(() => import('../components/BackgroundCanvas'), { ssr: false });
const Login = dynamic(() => import('../components/Login'), { ssr: false });
const AdminDashboard = dynamic(() => import('../components/AdminDashboard'), { ssr: false });
const UserDashboard = dynamic(() => import('../components/UserDashboard'), { ssr: false });

const SESSION_USER_KEY = 'lumina_session_user';
const SESSION_TOKEN_KEY = 'lumina_session_token';

const DashboardLoader: React.FC = () => (
  <div
    className="loading-spinner"
    style={{ minHeight: '100vh', position: 'relative', zIndex: 20 }}
  >
    <span className="cc-gem" style={{ fontSize: '2rem' }}>
      <i className="fas fa-gem" />
    </span>
    <span className="label-caps" style={{ letterSpacing: '0.18em' }}>
      Loading Lumina…
    </span>
  </div>
);

const InitSkeleton: React.FC = () => (
  <div style={{ minHeight: '100vh', position: 'relative', zIndex: 20 }} />
);

export default function Home() {
  const [auth, setAuth] = useState<AuthState>({
    isAuthenticated: false,
    user: null,
    token: null,
  });

  const [hydrating, setHydrating] = useState(true);
  const [isAdminView, setIsAdminView] = useState(false);

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem(SESSION_USER_KEY);
      const storedToken = localStorage.getItem(SESSION_TOKEN_KEY);

      if (storedUser && storedToken) {
        const user: User = JSON.parse(storedUser);
        setAuth({ isAuthenticated: true, user, token: storedToken });
        if (user.role === 'admin') setIsAdminView(true);
      }
    } catch {
      localStorage.removeItem(SESSION_USER_KEY);
      localStorage.removeItem(SESSION_TOKEN_KEY);
    } finally {
      setHydrating(false);
    }
  }, []);

  const handleLogin = (user: User, token: string) => {
    localStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    localStorage.setItem(SESSION_TOKEN_KEY, token);
    setAuth({ isAuthenticated: true, user, token });
    setIsAdminView(user.role === 'admin');
  };

  const handleLogout = () => {
    localStorage.removeItem(SESSION_USER_KEY);
    localStorage.removeItem(SESSION_TOKEN_KEY);
    setAuth({ isAuthenticated: false, user: null, token: null });
    setIsAdminView(false);
  };

  if (hydrating) return <InitSkeleton />;

  return (
    <>
      <BackgroundCanvas
        interactive={true}
        intensity="normal"
        pauseOnBlur={true}
      />

      {!auth.isAuthenticated || !auth.user ? (
        <Login onLogin={handleLogin} />
      ) : isAdminView && auth.user.role === 'admin' ? (
        <>
          <Suspense fallback={<DashboardLoader />}>
            <AdminDashboard
              user={auth.user}
              onLogout={handleLogout}
            />
          </Suspense>

          <button
            onClick={() => setIsAdminView(false)}
            className="btn-ghost"
            style={{
              position: 'fixed',
              bottom: '1.5rem',
              right: '1.5rem',
              zIndex: 9000,
              gap: '0.5rem',
              display: 'flex',
              alignItems: 'center',
              padding: '0.75rem 1.2rem',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
            }}
            title="Go to Home App"
          >
            <span>🏠</span>
            <span className="label-caps" style={{ letterSpacing: '0.1em', fontSize: '0.72rem' }}>
              Home App
            </span>
          </button>
        </>
      ) : (
        <>
          <Suspense fallback={<DashboardLoader />}>
            <UserDashboard
              user={auth.user}
              onLogout={handleLogout}
            />
          </Suspense>

          {auth.user.role === 'admin' && (
            <button
              onClick={() => setIsAdminView(true)}
              className="btn-cta"
              style={{
                position: 'fixed',
                bottom: '1.5rem',
                right: '1.5rem',
                zIndex: 9000,
                gap: '0.5rem',
                display: 'flex',
                alignItems: 'center',
                padding: '0.75rem 1.2rem',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
              }}
              title="Open Admin Console"
            >
              <span>🛡️</span>
              <span className="label-caps" style={{ letterSpacing: '0.1em', fontSize: '0.72rem' }}>
                Admin Console
              </span>
            </button>
          )}
        </>
      )}
    </>
  );
}
