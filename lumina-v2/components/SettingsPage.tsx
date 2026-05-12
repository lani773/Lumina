"use client";
// ── SettingsPage.tsx ──────────────────────────────────────────────────────────
// ChromaCore-styled settings page.
//
// Sections:
//   1. Profile card  — avatar, username, email, role badge, tenant info
//   2. Security      — update password form with strength bar
//   3. Preferences   — theme / notification toggles (UI-only, persisted to localStorage)
//   4. Danger zone   — sign out button
//
// All original business logic (handleUpdatePassword, mockApi.updateUser) is
// preserved exactly. Only presentation has changed.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { User } from '../types';
import { mockApi } from '../services/mockData';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────
interface SettingsPageProps {
  user:     User;
  onLogout: () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────
const getInitials = (name: string) => name.slice(0, 2).toUpperCase();

const roleColor = (role: string): string =>
  ({ admin: 'var(--cc-amber)', user: 'var(--cc-green)', guest: 'var(--text-muted)' }[role] ?? 'var(--text-muted)');

/** Password strength (0-5) */
const getStrength = (pw: string) => {
  let s = 0;
  if (pw.length >= 8)           s++;
  if (pw.length >= 12)          s++;
  if (/[A-Z]/.test(pw))        s++;
  if (/[0-9]/.test(pw))        s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  const labels = ['', 'Very weak', 'Weak', 'Fair', 'Strong', 'Excellent'];
  const colors = ['', '#ff4560', '#ffb020', '#ffe566', '#00cc66', '#00ff7f'];
  return { score: s, label: labels[s] ?? '', color: colors[s] ?? '' };
};

// ─────────────────────────────────────────────────────────────────────────────
// SECTION WRAPPER — consistent glass card
// ─────────────────────────────────────────────────────────────────────────────
const Section: React.FC<{
  title:    string;
  icon:     string;
  color?:   string;
  children: React.ReactNode;
}> = ({ title, icon, color = 'var(--cc-amber)', children }) => (
  <div className="settings-section">
    <div className="settings-section-title">
      <i className={icon} style={{ color, marginRight: '0.5rem' }} />
      {title}
    </div>
    {children}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// INLINE FEEDBACK BANNER
// ─────────────────────────────────────────────────────────────────────────────
const Feedback: React.FC<{ text: string; type: 'success' | 'error' }> = ({ text, type }) => (
  <motion.div
    initial={{ opacity: 0, y: -8 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0 }}
    className={type === 'success' ? 'badge badge-on' : 'badge badge-off'}
    style={{
      padding: '0.6rem 1rem',
      borderRadius: '0.75rem',
      fontSize: '0.82rem',
      marginBottom: '1rem',
      display: 'flex',
      alignItems: 'center',
      gap: '0.5rem',
    }}
    role="alert"
  >
    <i className={type === 'success' ? 'fas fa-check-circle' : 'fas fa-exclamation-circle'} />
    {text}
  </motion.div>
);

// ─────────────────────────────────────────────────────────────────────────────
// SETTINGS ROW — label + control
// ─────────────────────────────────────────────────────────────────────────────
const SettingsRow: React.FC<{
  label:    string;
  desc?:    string;
  children: React.ReactNode;
}> = ({ label, desc, children }) => (
  <div className="settings-row">
    <div>
      <div className="settings-row-label">{label}</div>
      {desc && <div className="settings-row-desc">{desc}</div>}
    </div>
    {children}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const SettingsPage: React.FC<SettingsPageProps> = ({ user, onLogout }) => {

  // ── Password form ──────────────────────────────────────────────────────
  const [newPassword,  setNewPassword]  = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [feedback,     setFeedback]     = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const strength = getStrength(newPassword);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setFeedback({ text: 'Password must be at least 6 characters', type: 'error' });
      return;
    }
    try {
      await mockApi.updateUser({ ...user, password: newPassword });
      setFeedback({ text: 'Password updated successfully ✦', type: 'success' });
      setNewPassword('');
      setTimeout(() => setFeedback(null), 4000);
    } catch {
      setFeedback({ text: 'Failed to update password. Please try again.', type: 'error' });
    }
  };

  // ── UI preferences (localStorage) ─────────────────────────────────────
  const [notifEnabled,   setNotifEnabled]   = useState(
    () => localStorage.getItem('lumina_notif') !== 'false'
  );
  const [soundEnabled,   setSoundEnabled]   = useState(
    () => localStorage.getItem('lumina_sound') !== 'false'
  );
  const [compactMode,    setCompactMode]    = useState(
    () => localStorage.getItem('lumina_compact') === 'true'
  );

  const togglePref = (key: string, val: boolean, setter: (v: boolean) => void) => {
    setter(val);
    localStorage.setItem(`lumina_${key}`, String(val));
  };

  // ─────────────────────────────────────────────────────────────────────
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      style={{ maxWidth: 680, margin: '0 auto' }}
    >

      {/* ── 1. PROFILE CARD ──────────────────────────────────────────── */}
      <div
        className="glass-card"
        style={{
          padding: '1.5rem',
          marginBottom: '1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1.25rem',
          flexWrap: 'wrap',
        }}
      >
        {/* Large avatar */}
        <div
          className="user-avatar"
          style={{
            width: 64, height: 64, fontSize: '1.5rem', flexShrink: 0,
            boxShadow: '0 0 24px rgba(0,255,127,0.25)',
          }}
        >
          {getInitials(user.username)}
        </div>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            className="display-title"
            style={{ fontSize: '1.4rem', marginBottom: '0.2rem' }}
          >
            {user.username}
          </div>
          <div className="body-text" style={{ fontSize: '0.82rem' }}>{user.email}</div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
            <span
              className="badge"
              style={{
                background: `${roleColor(user.role)}18`,
                border: `1px solid ${roleColor(user.role)}40`,
                color: roleColor(user.role),
              }}
            >
              <i className="fas fa-shield-halved" style={{ fontSize: '0.65rem' }} />
              {user.role.toUpperCase()}
            </span>
            {user.tenantId && (
              <span className="badge badge-info">
                <i className="fas fa-building" style={{ fontSize: '0.65rem' }} />
                Tenant #{user.tenantId}
              </span>
            )}
            {user.isGuest && (
              <span className="badge badge-guest">
                <i className="fas fa-user-clock" style={{ fontSize: '0.65rem' }} />
                Guest Session
              </span>
            )}
          </div>
        </div>

        {/* Edit avatar placeholder */}
        <button
          className="btn-ghost"
          style={{ padding: '0.4rem 0.85rem', fontSize: '0.78rem' }}
          title="Edit profile photo (coming soon)"
          disabled
        >
          <i className="fas fa-camera" /> Edit Photo
        </button>
      </div>

      {/* ── 2. PROFILE INFO ──────────────────────────────────────────── */}
      <Section title="Profile Information" icon="fas fa-user">

        <SettingsRow label="Username">
          <div
            className="device-key-label"
            style={{ color: 'var(--cc-white)', fontFamily: 'var(--font-display)', fontSize: '0.9rem' }}
          >
            {user.username}
          </div>
        </SettingsRow>

        <SettingsRow label="Email Address">
          <div className="device-key-label" style={{ color: 'var(--cc-white)', fontFamily: 'var(--font-display)', fontSize: '0.9rem' }}>
            {user.email}
          </div>
        </SettingsRow>

        <SettingsRow label="Account Role">
          <span
            className="badge"
            style={{
              background: `${roleColor(user.role)}18`,
              border: `1px solid ${roleColor(user.role)}40`,
              color: roleColor(user.role),
            }}
          >
            {user.role}
          </span>
        </SettingsRow>

        {user.allowedPages && user.allowedPages.length > 0 && (
          <SettingsRow label="Page Access">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', justifyContent: 'flex-end' }}>
              {user.allowedPages.map(p => (
                <span key={p} className="badge badge-info" style={{ fontSize: '0.65rem' }}>{p}</span>
              ))}
            </div>
          </SettingsRow>
        )}
      </Section>

      {/* ── 3. SECURITY ──────────────────────────────────────────────── */}
      <Section title="Security" icon="fas fa-lock">

        {feedback && <Feedback text={feedback.text} type={feedback.type} />}

        <form onSubmit={handleUpdatePassword}>
          <div className="modal-form-row">
            <label className="modal-label">New Password</label>
            <div className="cc-field" style={{ marginBottom: 0 }}>
              <span className="cc-field-icon">
                <i className="fas fa-lock" />
              </span>
              <input
                className="cc-input"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter new password (min. 6 characters)"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
              />
              <button
                type="button"
                className="cc-eye"
                onClick={() => setShowPassword(s => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <i className={showPassword ? 'fas fa-eye-slash' : 'fas fa-eye'} />
              </button>
            </div>

            {/* Strength bar */}
            {newPassword && (
              <div className="cc-strength" style={{ marginTop: '0.5rem' }}>
                {[1,2,3,4,5].map(i => (
                  <div
                    key={i}
                    className="cc-strength-seg"
                    style={{ background: i <= strength.score ? strength.color : undefined, transition: 'background 0.3s' }}
                  />
                ))}
                <span className="cc-strength-label" style={{ color: strength.color }}>
                  {strength.label}
                </span>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
            <button
              type="submit"
              className="btn-cta"
              style={{ padding: '0.55rem 1.2rem', fontSize: '0.85rem' }}
              disabled={newPassword.length < 6}
            >
              <i className="fas fa-check" /> Update Password
            </button>
          </div>
        </form>

        <div className="divider" />

        <SettingsRow
          label="Two-Factor Authentication"
          desc="Add an extra layer of security to your account (TOTP)"
        >
          <span className="badge badge-off" style={{ fontSize: '0.7rem' }}>
            Coming Soon
          </span>
        </SettingsRow>

        <SettingsRow
          label="Active Sessions"
          desc="View and revoke sessions on other devices"
        >
          <button
            className="btn-ghost"
            style={{ padding: '0.3rem 0.75rem', fontSize: '0.75rem' }}
            disabled
            title="Session management coming soon"
          >
            <i className="fas fa-devices" /> Manage
          </button>
        </SettingsRow>

      </Section>

      {/* ── 4. PREFERENCES ───────────────────────────────────────────── */}
      <Section title="Preferences" icon="fas fa-sliders">

        <SettingsRow
          label="Push Notifications"
          desc="Receive alerts when devices go offline or automations trigger"
        >
          <label className="toggle-switch" title="Toggle notifications">
            <input
              type="checkbox"
              checked={notifEnabled}
              onChange={e => togglePref('notif', e.target.checked, setNotifEnabled)}
            />
            <span className="toggle-track" />
          </label>
        </SettingsRow>

        <SettingsRow
          label="Sound Effects"
          desc="Play subtle sounds on toggle and timer completion"
        >
          <label className="toggle-switch" title="Toggle sound">
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={e => togglePref('sound', e.target.checked, setSoundEnabled)}
            />
            <span className="toggle-track" />
          </label>
        </SettingsRow>

        <SettingsRow
          label="Compact Card Layout"
          desc="Show smaller lamp cards to fit more on screen"
        >
          <label className="toggle-switch" title="Toggle compact mode">
            <input
              type="checkbox"
              checked={compactMode}
              onChange={e => togglePref('compact', e.target.checked, setCompactMode)}
            />
            <span className="toggle-track" />
          </label>
        </SettingsRow>

      </Section>

      {/* ── 5. ABOUT ─────────────────────────────────────────────────── */}
      <Section title="About" icon="fas fa-info-circle" color="var(--cc-green)">
        <SettingsRow label="Platform">
          <span className="body-text" style={{ fontSize: '0.82rem' }}>Lumina Smart Control</span>
        </SettingsRow>
        <SettingsRow label="Version">
          <span className="badge badge-info">v0.1.0 — Alpha</span>
        </SettingsRow>
        <SettingsRow label="Stack">
          <span className="body-text" style={{ fontSize: '0.78rem', textAlign: 'right' }}>
            React 19 · Vite 6 · TypeScript 5.8 · Tailwind CSS 4
          </span>
        </SettingsRow>
      </Section>

      {/* ── 6. DANGER ZONE ───────────────────────────────────────────── */}
      <Section title="Danger Zone" icon="fas fa-triangle-exclamation" color="var(--cc-red)">

        <SettingsRow
          label="Sign Out"
          desc="End your current session on this device"
        >
          <button
            className="btn-danger"
            style={{ padding: '0.5rem 1.1rem', fontSize: '0.82rem' }}
            onClick={onLogout}
          >
            <i className="fas fa-arrow-right-from-bracket" /> Sign Out
          </button>
        </SettingsRow>

        <SettingsRow
          label="Delete Account"
          desc="Permanently remove your account and all data (irreversible)"
        >
          <button
            className="btn-danger"
            style={{ padding: '0.5rem 1.1rem', fontSize: '0.82rem', opacity: 0.4 }}
            disabled
            title="Account deletion not yet available"
          >
            <i className="fas fa-trash" /> Delete Account
          </button>
        </SettingsRow>

      </Section>

    </motion.div>
  );
};

export default SettingsPage;
