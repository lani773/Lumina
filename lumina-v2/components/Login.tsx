"use client";
// ── Login.tsx ─────────────────────────────────────────────────────────────────
// ChromaCore-styled authentication page.
//
// Features:
//   • Login / Register tab switcher (cc-tabs pattern)
//   • Email + password inputs (cc-input + cc-field-icon)
//   • Password visibility toggle (cc-eye)
//   • Password strength bar (register tab)
//   • Confirm password matching validation
//   • Remember me + Forgot password
//   • Social sign-in placeholder buttons
//   • Shake animation on failed validation
//   • Guest access (one-click login as guest role)
//   • Full form validation with per-field error states
//   • Animated gem brand icon + Syne typography
//
// Props:
//   onLogin(user, token) — called on successful authentication
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { User } from '../types';
import { mockApi } from '../services/mockData';

// ── Types ──────────────────────────────────────────────────────────────────────
interface LoginProps {
  onLogin: (user: User, token: string) => void;
}

type TabType = 'login' | 'register';

interface LoginErrors {
  email?: string;
  password?: string;
}

interface RegisterErrors {
  name?:     string;
  email?:    string;
  password?: string;
  confirm?:  string;
}

// ── Password strength calculation ─────────────────────────────────────────────
interface StrengthResult {
  score:  number;   // 0-5
  label:  string;
  color:  string;
}

const getPasswordStrength = (pw: string): StrengthResult => {
  if (!pw) return { score: 0, label: '', color: '' };
  let score = 0;
  if (pw.length >= 8)                    score++;
  if (pw.length >= 12)                   score++;
  if (/[A-Z]/.test(pw))                  score++;
  if (/[0-9]/.test(pw))                  score++;
  if (/[^A-Za-z0-9]/.test(pw))          score++;

  const levels: StrengthResult[] = [
    { score: 0, label: '',          color: '' },
    { score: 1, label: 'Very weak', color: '#ff4560' },
    { score: 2, label: 'Weak',      color: '#ffb020' },
    { score: 3, label: 'Fair',      color: '#ffe566' },
    { score: 4, label: 'Strong',    color: '#00cc66' },
    { score: 5, label: 'Excellent', color: '#00ff7f' },
  ];
  return levels[score] || levels[0];
};

// Segment colors for strength bar
const STRENGTH_COLORS = ['#ff4560', '#ff4560', '#ffb020', '#ffe566', '#00cc66', '#00ff7f'];

// ── Email validator ────────────────────────────────────────────────────────────
const isValidEmail = (v: string) =>
  /^[^\s@]+@([^\s@.,]+\.)+[^\s@.,]{2,}$/.test(v);

// ── InputField sub-component ──────────────────────────────────────────────────
interface InputFieldProps {
  icon:         string;       // FontAwesome class e.g. "fas fa-envelope"
  type?:        string;
  placeholder:  string;
  value:        string;
  onChange:     (e: React.ChangeEvent<HTMLInputElement>) => void;
  error?:       string;       // error message — triggers red state + shake
  hasToggle?:   boolean;      // show password eye toggle
  autoComplete?:string;
  autoFocus?:   boolean;
}

const InputField: React.FC<InputFieldProps> = ({
  icon, type = 'text', placeholder, value, onChange,
  error, hasToggle, autoComplete, autoFocus,
}) => {
  const [showPw, setShowPw] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Re-trigger shake animation by removing + re-adding the error class
  useEffect(() => {
    if (error && inputRef.current) {
      inputRef.current.classList.remove('error');
      void inputRef.current.offsetWidth; // force reflow to restart animation
      inputRef.current.classList.add('error');
    } else {
      inputRef.current?.classList.remove('error');
    }
  }, [error]);

  const resolvedType = hasToggle
    ? (showPw ? 'text' : 'password')
    : type;

  return (
    <div className="cc-field">
      {/* Left icon */}
      <span className="cc-field-icon">
        <i className={icon} />
      </span>

      {/* Input */}
      <input
        ref={inputRef}
        type={resolvedType}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        className="cc-input"
        aria-invalid={!!error}
        aria-describedby={error ? `${placeholder}-error` : undefined}
      />

      {/* Password eye toggle */}
      {hasToggle && (
        <button
          type="button"
          className="cc-eye"
          onClick={() => setShowPw(s => !s)}
          tabIndex={0}
          aria-label={showPw ? 'Hide password' : 'Show password'}
        >
          <i className={showPw ? 'fas fa-eye-slash' : 'fas fa-eye'} />
        </button>
      )}

      {/* Inline error message */}
      {error && (
        <span
          id={`${placeholder}-error`}
          style={{
            display: 'block',
            fontSize: '0.72rem',
            color: 'var(--cc-red)',
            marginTop: '0.3rem',
            marginLeft: '1rem',
            fontFamily: 'var(--font-display)',
            fontWeight: 600,
          }}
        >
          {error}
        </span>
      )}
    </div>
  );
};

// ── StrengthBar sub-component ─────────────────────────────────────────────────
const StrengthBar: React.FC<{ password: string }> = ({ password }) => {
  const { score, label, color } = getPasswordStrength(password);
  if (!password) return null;
  return (
    <div className="cc-strength">
      {[1, 2, 3, 4, 5].map(i => (
        <div
          key={i}
          className="cc-strength-seg"
          style={{
            background: i <= score
              ? (STRENGTH_COLORS[score] || 'var(--cc-green)')
              : undefined,
            transition: 'background 0.35s ease',
          }}
        />
      ))}
      <span className="cc-strength-label" style={{ color: color || undefined }}>
        {label}
      </span>
    </div>
  );
};

// ── SocialButtons sub-component ───────────────────────────────────────────────
const SOCIAL_PROVIDERS = [
  { icon: 'fab fa-google',  label: 'Google'  },
  { icon: 'fab fa-github',  label: 'GitHub'  },
  { icon: 'fab fa-discord', label: 'Discord' },
] as const;

const SocialButtons: React.FC = () => (
  <>
    <div className="cc-divider">or continue with</div>
    <div className="cc-socials">
      {SOCIAL_PROVIDERS.map(({ icon, label }) => (
        <button
          key={label}
          type="button"
          className="cc-social-btn"
          onClick={() => {/* TODO: OAuth integration */}}
          aria-label={`Sign in with ${label}`}
        >
          <i className={icon} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  </>
);

// ─────────────────────────────────────────────────────────────────────────────
// MAIN LOGIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const Login: React.FC<LoginProps> = ({ onLogin }) => {

  // ── Tab state ──────────────────────────────────────────────────────────
  const [tab, setTab] = useState<TabType>('login');

  // ── Loading state ──────────────────────────────────────────────────────
  const [loading, setLoading] = useState(false);

  // ── Toast ──────────────────────────────────────────────────────────────
  const [toast, setToast] = useState<{
    msg: string;
    type: 'success' | 'error';
    out: boolean;
  } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string, type: 'success' | 'error') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ msg, type, out: false });
    toastTimer.current = setTimeout(() => {
      setToast(t => t ? { ...t, out: true } : null);
      setTimeout(() => setToast(null), 350);
    }, 3500);
  }, []);

  // ── Login form state ───────────────────────────────────────────────────
  const [lEmail,    setLEmail]    = useState('');
  const [lPassword, setLPassword] = useState('');
  const [remember,  setRemember]  = useState(false);
  const [lErrors,   setLErrors]   = useState<LoginErrors>({});

  // ── Register form state ────────────────────────────────────────────────
  const [rName,     setRName]     = useState('');
  const [rEmail,    setREmail]    = useState('');
  const [rPassword, setRPassword] = useState('');
  const [rConfirm,  setRConfirm]  = useState('');
  const [rErrors,   setRErrors]   = useState<RegisterErrors>({});

  // ── Restore remembered email ───────────────────────────────────────────
  useEffect(() => {
    const saved = localStorage.getItem('lumina_remember_email');
    if (saved) { setLEmail(saved); setRemember(true); }
  }, []);

  // ── Tab switch — clears all errors ────────────────────────────────────
  const switchTab = (t: TabType) => {
    setTab(t);
    setLErrors({});
    setRErrors({});
  };

  // ── LOGIN handler ──────────────────────────────────────────────────────
  const handleLogin = async () => {
    const errs: LoginErrors = {};
    if (!lEmail || !isValidEmail(lEmail))     errs.email    = 'Enter a valid email address';
    if (!lPassword || lPassword.length < 4)  errs.password = 'Password must be at least 4 characters';
    setLErrors(errs);
    if (Object.keys(errs).length > 0) {
      showToast('Please fix the highlighted fields', 'error');
      return;
    }

    setLoading(true);
    try {
      // Call mock API (replace with real REST call in production)
      const result = await mockApi.login(lEmail, lPassword);

      if (remember) {
        localStorage.setItem('lumina_remember_email', lEmail);
      } else {
        localStorage.removeItem('lumina_remember_email');
      }

      showToast(`Welcome back, ${result.user.username}! ✦`, 'success');

      // Small delay so user sees success toast before redirect
      setTimeout(() => onLogin(result.user, result.token), 600);

    } catch (err: any) {
      showToast(err.message || 'Login failed. Please check your credentials.', 'error');
      setLErrors({ password: 'Incorrect email or password' });
    } finally {
      setLoading(false);
    }
  };

  // ── FORGOT PASSWORD handler ────────────────────────────────────────────
  const handleForgot = () => {
    if (!lEmail || !isValidEmail(lEmail)) {
      setLErrors({ email: 'Enter your email first' });
      showToast('Enter a valid email to reset your password', 'error');
      return;
    }
    showToast(`Reset link sent to ${lEmail} ✦`, 'success');
  };

  // ── REGISTER handler ───────────────────────────────────────────────────
  const handleRegister = async () => {
    const errs: RegisterErrors = {};
    if (!rName.trim())                          errs.name     = 'Name is required';
    if (!rEmail || !isValidEmail(rEmail))       errs.email    = 'Enter a valid email address';
    if (!rPassword || rPassword.length < 6)    errs.password = 'Password must be at least 6 characters';
    if (rPassword !== rConfirm)                 errs.confirm  = 'Passwords do not match';
    setRErrors(errs);
    if (Object.keys(errs).length > 0) {
      showToast('Please fix the highlighted fields', 'error');
      return;
    }

    setLoading(true);
    try {
      const result = await mockApi.register(rName, rEmail, rPassword);
      showToast(`Account created! Welcome, ${rName.split(' ')[0]}! ✦`, 'success');
      setTimeout(() => onLogin(result.user, result.token), 600);
    } catch (err: any) {
      showToast(err.message || 'Registration failed. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // ── GUEST ACCESS ───────────────────────────────────────────────────────
  const handleGuestLogin = async () => {
    setLoading(true);
    try {
      const result = await mockApi.login('guest@example.com', 'guest123');
      showToast('Signed in as Guest. Limited access enabled.', 'success');
      setTimeout(() => onLogin(result.user, result.token), 600);
    } catch {
      showToast('Guest login unavailable. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // ── Key handler — Enter submits form ──────────────────────────────────
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !loading) {
      tab === 'login' ? handleLogin() : handleRegister();
    }
  };

  // ─────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────
  return (
    <div className="cc-layout" onKeyDown={handleKeyDown}>

      {/* ── Auth card ──────────────────────────────────────────────────── */}
      <div className="cc-card" style={{ width: '100%', maxWidth: 480 }}>
        <div className="cc-card-body">

          {/* ── Brand ────────────────────────────────────────────────── */}
          <div className="cc-brand">
            <div className="cc-gem">
              <i className="fas fa-gem" />
            </div>
            <div className="cc-brand-title">LUMINA</div>
            <div className="cc-brand-sub">Smart Control · Enterprise Platform</div>
          </div>

          {/* ── Tab switcher ──────────────────────────────────────────── */}
          <div className="cc-tabs" role="tablist" aria-label="Authentication mode">
            {(['login', 'register'] as TabType[]).map(t => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                className={`cc-tab${tab === t ? ' active' : ''}`}
                onClick={() => switchTab(t)}
              >
                <i className={t === 'login' ? 'fas fa-key' : 'fas fa-user-plus'} />
                {t === 'login' ? 'Sign In' : 'Register'}
              </button>
            ))}
          </div>

          {/* ── LOGIN FORM ────────────────────────────────────────────── */}
          {tab === 'login' && (
            <div
              className="slide-in"
              key="login-form"
              role="tabpanel"
              aria-label="Sign in form"
            >
              <InputField
                icon="fas fa-envelope"
                type="email"
                placeholder="Email address"
                value={lEmail}
                onChange={e => {
                  setLEmail(e.target.value);
                  setLErrors(x => ({ ...x, email: undefined }));
                }}
                error={lErrors.email}
                autoComplete="email"
                autoFocus
              />

              <InputField
                icon="fas fa-lock"
                placeholder="Password"
                value={lPassword}
                onChange={e => {
                  setLPassword(e.target.value);
                  setLErrors(x => ({ ...x, password: undefined }));
                }}
                error={lErrors.password}
                hasToggle
                autoComplete="current-password"
              />

              {/* Remember me + Forgot password */}
              <div className="cc-row">
                <label className="cc-remember">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={e => setRemember(e.target.checked)}
                  />
                  <span className="cc-remember-label">Remember me</span>
                </label>
                <button
                  type="button"
                  className="cc-forgot"
                  onClick={handleForgot}
                >
                  <i className="fas fa-unlock-alt" /> Forgot password?
                </button>
              </div>

              {/* Primary CTA */}
              <button
                className={`cc-btn${loading ? ' loading' : ''}`}
                onClick={handleLogin}
                disabled={loading}
                type="button"
              >
                {loading
                  ? <><div className="cc-spinner" /> Authenticating…</>
                  : <><i className="fas fa-arrow-right-to-bracket" /> Secure Sign In</>
                }
              </button>

              {/* Social sign-in */}
              <SocialButtons />

              {/* Guest access link */}
              <div className="cc-alt" style={{ marginTop: '1.2rem' }}>
                Just exploring?{' '}
                <span
                  className="cc-alt-link"
                  onClick={handleGuestLogin}
                  style={{ cursor: 'pointer' }}
                >
                  Continue as Guest →
                </span>
              </div>

              {/* Switch to register */}
              <div className="cc-alt">
                No account?{' '}
                <span
                  className="cc-alt-link"
                  onClick={() => switchTab('register')}
                >
                  Create one →
                </span>
              </div>
            </div>
          )}

          {/* ── REGISTER FORM ─────────────────────────────────────────── */}
          {tab === 'register' && (
            <div
              className="slide-in"
              key="register-form"
              role="tabpanel"
              aria-label="Register form"
            >
              <InputField
                icon="fas fa-user-astronaut"
                type="text"
                placeholder="Full name"
                value={rName}
                onChange={e => {
                  setRName(e.target.value);
                  setRErrors(x => ({ ...x, name: undefined }));
                }}
                error={rErrors.name}
                autoComplete="name"
                autoFocus
              />

              <InputField
                icon="fas fa-envelope"
                type="email"
                placeholder="Email address"
                value={rEmail}
                onChange={e => {
                  setREmail(e.target.value);
                  setRErrors(x => ({ ...x, email: undefined }));
                }}
                error={rErrors.email}
                autoComplete="email"
              />

              <InputField
                icon="fas fa-lock"
                placeholder="Create password"
                value={rPassword}
                onChange={e => {
                  setRPassword(e.target.value);
                  setRErrors(x => ({ ...x, password: undefined }));
                }}
                error={rErrors.password}
                hasToggle
                autoComplete="new-password"
              />

              {/* Live password strength bar */}
              <StrengthBar password={rPassword} />

              {/* Spacing */}
              <div style={{ marginBottom: '0.5rem' }} />

              <InputField
                icon="fas fa-check-double"
                placeholder="Confirm password"
                value={rConfirm}
                onChange={e => {
                  setRConfirm(e.target.value);
                  setRErrors(x => ({ ...x, confirm: undefined }));
                }}
                error={rErrors.confirm}
                hasToggle
                autoComplete="new-password"
              />

              {/* Primary CTA */}
              <button
                className={`cc-btn${loading ? ' loading' : ''}`}
                onClick={handleRegister}
                disabled={loading}
                type="button"
              >
                {loading
                  ? <><div className="cc-spinner" /> Creating account…</>
                  : <><i className="fas fa-user-check" /> Create Account</>
                }
              </button>

              <SocialButtons />

              {/* Switch to login */}
              <div className="cc-alt">
                Already have an account?{' '}
                <span
                  className="cc-alt-link"
                  onClick={() => switchTab('login')}
                >
                  Sign in →
                </span>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* ── Toast notification ─────────────────────────────────────────── */}
      {toast && (
        <div
          className={`cc-toast ${toast.type}${toast.out ? ' out' : ''}`}
          style={{
            position: 'fixed',
            bottom:   '1.5rem',
            left:     '50%',
            transform: 'translateX(-50%)',
            zIndex:   9999,
            width:    'min(380px, calc(100vw - 2rem))',
          }}
          role="status"
          aria-live="polite"
        >
          <div
            className="cc-toast-dot"
            style={{
              background: toast.type === 'success'
                ? 'var(--cc-green)'
                : 'var(--cc-red)',
            }}
          />
          <div className="cc-toast-body">
            <span className="cc-toast-msg">{toast.msg}</span>
          </div>
        </div>
      )}

    </div>
  );
};

export default Login;
