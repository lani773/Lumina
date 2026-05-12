"use client";
// ── UserDashboard.tsx ─────────────────────────────────────────────────────────
// ChromaCore-redesigned smart home dashboard.
//
// Layout (desktop):
//   [Sidebar 260px] [Main area → Topbar + Page content]
//
// Layout (mobile ≤1024px):
//   [Full-width] + [Bottom nav] + [Sidebar as overlay drawer]
//
// Pages:
//   dashboard   — Favorites quick-grid + stats
//   lamps       — Full lamp grid with search + room + filter pills
//   automations — AutomationsPage
//   analytics   — AnalyticsPage
//   history     — Inline history feed
//   settings    — SettingsPage
//
// Real-time:
//   WebSocket updates lamp state in-place (no full reload).
//   Optimistic UI: req-on/req-off state shown immediately.
//
// All logic from the original file is preserved exactly.
// Only structure, class names, and visual presentation have changed.
// ─────────────────────────────────────────────────────────────────────────────

import React, {
  useState, useEffect, useCallback, useMemo, useRef
} from 'react';
import { motion, AnimatePresence } from 'motion/react';

import { User, Lamp } from '../types';
import { mockApi } from '../services/mockData';
import { useWebSocket } from '../hooks/useWebSocket';

import LampCard       from './LampCard';
import TimerModal     from './TimerModal';
import ScheduleModal  from './ScheduleModal';
import HistoryPanel   from './HistoryPanel';
import NotifPanel     from './NotifPanel';
import AutomationsPage from './AutomationsPage';
import AnalyticsPage   from './AnalyticsPage';
import SettingsPage    from './SettingsPage';
import BillingPage     from './BillingPage';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────
interface UserDashboardProps {
  user:     User;
  onLogout: () => void;
}

type PageId = 'dashboard' | 'lamps' | 'automations' | 'analytics' | 'history' | 'settings' | 'billing';
type FilterId = 'all' | 'on' | 'off' | 'favorites' | 'sensors' | 'timers' | 'scheduled';

interface Toast {
  id:      string;
  type:    'success' | 'error' | 'info' | 'warning';
  icon:    string;
  title:   string;
  message: string;
}

interface HistoryEntry {
  id:        number;
  lampId:    number;
  lampName:  string;
  action:    string;
  result:    string;
  message:   string;
  timestamp: string;
  source:    string;
}

interface Notification {
  id:    number;
  icon:  string;
  title: string;
  time:  string;
  read:  boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// Sidebar navigation items — icon (FontAwesome), label, page id
const NAV_ITEMS: { icon: string; label: string; page: PageId; adminOnly?: boolean }[] = [
  { icon: 'fas fa-house',         label: 'Dashboard',   page: 'dashboard'   },
  { icon: 'fas fa-lightbulb',     label: 'Lamps',       page: 'lamps'       },
  { icon: 'fas fa-robot',         label: 'Automations', page: 'automations' },
  { icon: 'fas fa-chart-line',    label: 'Analytics',   page: 'analytics'   },
  { icon: 'fas fa-clock-rotate-left', label: 'History', page: 'history'     },
  { icon: 'fas fa-gear',          label: 'Settings',    page: 'settings'    },
  { icon: 'fas fa-credit-card',    label: 'Billing',     page: 'billing'     },
];

// Bottom nav (mobile) — 5 most important items
const BOTTOM_NAV: typeof NAV_ITEMS = [
  { icon: 'fas fa-house',      label: 'Home',    page: 'dashboard'   },
  { icon: 'fas fa-lightbulb',  label: 'Lamps',   page: 'lamps'       },
  { icon: 'fas fa-robot',      label: 'Auto',    page: 'automations' },
  { icon: 'fas fa-chart-line', label: 'Stats',   page: 'analytics'   },
  { icon: 'fas fa-gear',       label: 'Settings',page: 'settings'    },
];

// Filter pill options for the lamps page
const FILTER_PILLS: { id: FilterId; label: string; icon: string }[] = [
  { id: 'all',       label: 'All',       icon: 'fas fa-layer-group'   },
  { id: 'favorites', label: 'Favorites', icon: 'fas fa-star'           },
  { id: 'on',        label: 'On',        icon: 'fas fa-circle'         },
  { id: 'off',       label: 'Off',       icon: 'far fa-circle'         },
  { id: 'sensors',   label: 'Sensors',   icon: 'fas fa-microchip'     },
  { id: 'timers',    label: 'Timers',    icon: 'fas fa-stopwatch'      },
  { id: 'scheduled', label: 'Scheduled', icon: 'fas fa-calendar-check' },
];

// Framer Motion stagger for card grid
const gridVariants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.04 } },
};

// ─────────────────────────────────────────────────────────────────────────────
// SMALL PURE HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/** Return the user's initials for the avatar */
const getInitials = (username: string) =>
  username.slice(0, 2).toUpperCase();

/** Role label pill color */
const roleColor = (role: string) => ({
  admin: 'var(--cc-amber)',
  user:  'var(--cc-green)',
  guest: 'var(--text-muted)',
}[role] ?? 'var(--text-muted)');

// ─────────────────────────────────────────────────────────────────────────────
// SUB-COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────

// ── Stats Bar ────────────────────────────────────────────────────────────────
const StatsBar: React.FC<{ lamps: Lamp[] }> = ({ lamps }) => {
  const activeCount  = lamps.filter(l => l.state === 'on' || l.state === 'req-off').length;
  const onlineCount  = lamps.filter(l => l.deviceOnline).length;
  const totalEnergy  = lamps.reduce((sum, l) => sum + (l.energyWatts || 0), 0);
  const scheduledCt  = lamps.filter(l => l.activeSchedules.length > 0).length;

  const stats = [
    { icon: '💡', label: 'Active',    value: activeCount,         unit: `/ ${lamps.length}`,  glow: 'rgba(0,255,127,0.12)' },
    { icon: '📶', label: 'Online',    value: onlineCount,         unit: 'devices',             glow: 'rgba(99,102,241,0.12)' },
    { icon: '⚡', label: 'Energy',    value: `${totalEnergy}`,   unit: 'W live',              glow: 'rgba(255,176,32,0.12)' },
    { icon: '📅', label: 'Scheduled', value: scheduledCt,         unit: 'lamps',               glow: 'rgba(16,185,129,0.12)' },
  ];

  return (
    <div className="stats-bar">
      {stats.map(s => (
        <div
          key={s.label}
          className="stat-card"
          style={{ '--stat-glow': `radial-gradient(ellipse at 30% 50%, ${s.glow}, transparent 70%)` } as React.CSSProperties}
        >
          <div className="stat-icon">{s.icon}</div>
          <div className="stat-info">
            <span className="stat-val">
              {s.value}
              {s.unit && (
                <span
                  className="label-caps"
                  style={{ fontSize: '0.65rem', marginLeft: '0.3rem', opacity: 0.6 }}
                >
                  {s.unit}
                </span>
              )}
            </span>
            <span className="stat-label">{s.label}</span>
          </div>
        </div>
      ))}
    </div>
  );
};

// ── Sidebar ───────────────────────────────────────────────────────────────────
interface SidebarProps {
  isOpen:        boolean;
  onClose:       () => void;
  activePage:    PageId;
  onPageChange:  (p: PageId) => void;
  activeRoom:    string | null;
  onRoomChange:  (r: string | null) => void;
  user:          User;
  rooms:         string[];
  onLogout:      () => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  isOpen, onClose, activePage, onPageChange,
  activeRoom, onRoomChange, user, rooms, onLogout,
}) => {
  const navigate = (page: PageId) => {
    onPageChange(page);
    onClose(); // close drawer on mobile
  };

  return (
    <>
      {/* Mobile overlay */}
      <div
        className={`sidebar-overlay${isOpen ? ' visible' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sidebar drawer */}
      <aside className={`sidebar${isOpen ? ' open' : ''}`} aria-label="Navigation">

        {/* Header */}
        <div className="sidebar-header">
          <span className="sidebar-logo-icon">💡</span>
          <span className="sidebar-logo-text">LUMINA</span>
          {/* Close button (mobile) */}
          <button
            className="btn-icon"
            style={{ marginLeft: 'auto', width: 32, height: 32, fontSize: '0.85rem', display: 'none' }}
            onClick={onClose}
            aria-label="Close sidebar"
            id="sidebar-close-btn"
          >
            <i className="fas fa-xmark" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav">

          {/* Main pages */}
          <span className="nav-section-label">Navigation</span>
          {NAV_ITEMS.filter(item => {
            // Respect allowedPages for non-admin users
            if (user.role === 'admin') return true;
            if (!user.allowedPages || user.allowedPages.length === 0) return item.page === 'dashboard';
            return user.allowedPages.includes(item.page);
          }).map(item => (
            <button
              key={item.page}
              className={`nav-item${activePage === item.page ? ' active' : ''}`}
              onClick={() => navigate(item.page)}
              aria-current={activePage === item.page ? 'page' : undefined}
            >
              <span className="nav-icon"><i className={item.icon} /></span>
              {item.label}
            </button>
          ))}

          {/* Room filter — only on lamps page */}
          {activePage === 'lamps' && rooms.length > 0 && (
            <>
              <span className="nav-section-label" style={{ marginTop: '1rem' }}>
                Rooms
              </span>
              <button
                className={`nav-item${!activeRoom ? ' active' : ''}`}
                onClick={() => onRoomChange(null)}
              >
                <span className="nav-icon"><i className="fas fa-layer-group" /></span>
                All Rooms
              </button>
              {rooms.map(room => (
                <button
                  key={room}
                  className={`nav-item${activeRoom === room ? ' active' : ''}`}
                  onClick={() => onRoomChange(room)}
                >
                  <span className="nav-icon"><i className="fas fa-door-open" /></span>
                  {room}
                </button>
              ))}
            </>
          )}
        </nav>

        {/* Footer — user info + logout */}
        <div className="sidebar-footer">
          <div className="user-profile">
            <div className="user-avatar">{getInitials(user.username)}</div>
            <div className="user-info">
              <span className="user-name">{user.username}</span>
              <span
                className="user-role"
                style={{ color: roleColor(user.role) }}
              >
                {user.role}
              </span>
            </div>
          </div>
          <button
            className="btn-danger"
            style={{ width: '100%', justifyContent: 'center', padding: '0.6rem' }}
            onClick={onLogout}
          >
            <i className="fas fa-arrow-right-from-bracket" />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
};

// ── Topbar ────────────────────────────────────────────────────────────────────
interface TopbarProps {
  onMenuToggle:   () => void;
  user:           User;
  connected:      boolean;
  unreadCount:    number;
  searchQuery:    string;
  onSearchChange: (v: string) => void;
  onNotifOpen:    () => void;
  onHistoryOpen:  () => void;
  onLogout:       () => void;
  activePage:     PageId;
}

const PAGE_TITLES: Record<PageId, string> = {
  dashboard:   'Home',
  lamps:       'Lamp Controls',
  automations: 'Automations',
  analytics:   'Analytics',
  history:     'Activity History',
  settings:    'Settings',
  billing:     'Billing & Subscription',
};

const Topbar: React.FC<TopbarProps> = ({
  onMenuToggle, user, connected, unreadCount,
  searchQuery, onSearchChange, onNotifOpen, onHistoryOpen,
  onLogout, activePage,
}) => (
  <header className="topbar">

    {/* Hamburger — visible on mobile */}
    <button
      className="menu-toggle"
      onClick={onMenuToggle}
      aria-label="Toggle navigation"
    >
      <i className="fas fa-bars" />
    </button>

    {/* Page title */}
    <span
      className="card-title"
      style={{ fontFamily: 'var(--font-display)', fontSize: '1.05rem', whiteSpace: 'nowrap' }}
    >
      {PAGE_TITLES[activePage]}
    </span>

    {/* Search input — expands on lamps page */}
    <div
      className="topbar-search"
      style={{ opacity: activePage === 'lamps' ? 1 : 0.4, pointerEvents: activePage === 'lamps' ? 'auto' : 'none' }}
    >
      <span className="topbar-search-icon">
        <i className="fas fa-magnifying-glass" />
      </span>
      <input
        type="search"
        className="topbar-search-input"
        placeholder="Search lamps…"
        value={searchQuery}
        onChange={e => onSearchChange(e.target.value)}
        aria-label="Search lamps"
      />
    </div>

    {/* Right actions */}
    <div className="topbar-actions">

      {/* Connection status pill */}
      <div className={`conn-status${connected ? ' online' : ' offline'}`}>
        <span
          className="status-dot"
          style={{ background: connected ? 'var(--cc-green)' : 'var(--cc-red)' }}
        />
        <span className="label-caps" style={{ fontSize: '0.68rem', letterSpacing: '0.06em' }}>
          {connected ? 'Live' : 'Offline'}
        </span>
      </div>

      {/* History button */}
      <button
        className="notif-btn"
        onClick={onHistoryOpen}
        aria-label="Open activity history"
        title="Activity history"
      >
        <i className="fas fa-clock-rotate-left" style={{ fontSize: '0.95rem' }} />
      </button>

      {/* Notification bell */}
      <button
        className="notif-btn"
        onClick={onNotifOpen}
        aria-label={`Notifications${unreadCount > 0 ? ` — ${unreadCount} unread` : ''}`}
        title="Notifications"
      >
        <i className="fas fa-bell" style={{ fontSize: '0.95rem' }} />
        {unreadCount > 0 && (
          <span className="notif-badge" aria-hidden="true">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* User avatar */}
      <div
        className="user-avatar"
        style={{ width: 36, height: 36, fontSize: '0.85rem', cursor: 'default', flexShrink: 0 }}
        title={`${user.username} (${user.role})`}
        aria-label={`Logged in as ${user.username}`}
      >
        {getInitials(user.username)}
      </div>
    </div>
  </header>
);

// ── Toast Container ───────────────────────────────────────────────────────────
const ToastContainer: React.FC<{
  toasts:   Toast[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => (
  <div className="toast-container" role="region" aria-label="Notifications" aria-live="polite">
    <AnimatePresence>
      {toasts.map(t => (
        <motion.div
          key={t.id}
          className={`cc-toast ${t.type}`}
          initial={{ x: '110%', opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '110%', opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          role="status"
        >
          <div
            className="cc-toast-dot"
            style={{
              background: {
                success: 'var(--cc-green)',
                error:   'var(--cc-red)',
                warning: 'var(--cc-amber)',
                info:    '#818cf8',
              }[t.type],
            }}
          />
          <div className="cc-toast-body">
            {t.title   && <div className="cc-toast-title">{t.icon} {t.title}</div>}
            {t.message && <div className="cc-toast-msg">{t.message}</div>}
          </div>
          <button
            className="cc-toast-close"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
          >
            <i className="fas fa-xmark" />
          </button>
        </motion.div>
      ))}
    </AnimatePresence>
  </div>
);

// ── Empty State ───────────────────────────────────────────────────────────────
const EmptyState: React.FC<{
  icon:    string;
  title:   string;
  body:    string;
  action?: { label: string; onClick: () => void };
}> = ({ icon, title, body, action }) => (
  <div className="empty-state">
    <div className="empty-state-icon">{icon}</div>
    <div className="empty-state-title">{title}</div>
    <div className="empty-state-body">{body}</div>
    {action && (
      <button
        className="btn-cta"
        style={{ marginTop: '1.2rem' }}
        onClick={action.onClick}
      >
        {action.label}
      </button>
    )}
  </div>
);

// ── Bottom Navigation (mobile) ────────────────────────────────────────────────
const BottomNav: React.FC<{
  activePage:   PageId;
  onPageChange: (p: PageId) => void;
  user:         User;
}> = ({ activePage, onPageChange, user }) => {
  const allowed = BOTTOM_NAV.filter(item => {
    if (user.role === 'admin') return true;
    if (!user.allowedPages || user.allowedPages.length === 0)
      return item.page === 'dashboard';
    return user.allowedPages.includes(item.page);
  });

  return (
    <nav
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: 60,
        background: 'rgba(4,5,9,0.92)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderTop: '1px solid var(--cc-border)',
        display: 'flex',
        zIndex: 80,
      }}
      aria-label="Mobile navigation"
    >
      {allowed.map(item => (
        <button
          key={item.page}
          onClick={() => onPageChange(item.page)}
          aria-current={activePage === item.page ? 'page' : undefined}
          aria-label={item.label}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.2rem',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: activePage === item.page ? 'var(--cc-green)' : 'var(--text-muted)',
            transition: 'color 0.2s',
            padding: '0.25rem 0',
          }}
        >
          <i
            className={item.icon}
            style={{ fontSize: '1.1rem' }}
          />
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '0.58rem',
              fontWeight: 700,
              letterSpacing: '0.04em',
            }}
          >
            {item.label}
          </span>
          {/* Active dot */}
          {activePage === item.page && (
            <div
              style={{
                position: 'absolute',
                bottom: 4,
                width: 4,
                height: 4,
                borderRadius: '50%',
                background: 'var(--cc-green)',
              }}
              aria-hidden="true"
            />
          )}
        </button>
      ))}
    </nav>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN QUICK-EDIT MODAL
// ─────────────────────────────────────────────────────────────────────────────
const AdminEditLampModal: React.FC<{
  lamp:     Lamp;
  onSave:   (lamp: Lamp) => void;
  onClose:  () => void;
}> = ({ lamp, onSave, onClose }) => {
  const [name, setName] = useState(lamp.name);
  const [room, setRoom] = useState(lamp.room);

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div
        className="modal-box narrow"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="modal-header">
          <span className="modal-title">
            <i className="fas fa-pen" style={{ color: 'var(--cc-amber)', marginRight: '0.5rem' }} />
            Edit Lamp
          </span>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <i className="fas fa-xmark" />
          </button>
        </div>

        <div className="modal-form-row">
          <label className="modal-label">Lamp Name</label>
          <div className="cc-field" style={{ marginBottom: 0 }}>
            <span className="cc-field-icon"><i className="fas fa-lightbulb" /></span>
            <input
              className="cc-input"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Living Room Main"
            />
          </div>
        </div>

        <div className="modal-form-row">
          <label className="modal-label">Room</label>
          <div className="cc-field" style={{ marginBottom: 0 }}>
            <span className="cc-field-icon"><i className="fas fa-door-open" /></span>
            <input
              className="cc-input"
              value={room}
              onChange={e => setRoom(e.target.value)}
              placeholder="e.g. Living Room"
            />
          </div>
        </div>

        <div className="modal-actions">
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button
            className="btn-cta"
            onClick={() => onSave({ ...lamp, name, room })}
          >
            <i className="fas fa-check" /> Save Changes
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN MANAGE ACCESS MODAL
// ─────────────────────────────────────────────────────────────────────────────
const AdminAccessModal: React.FC<{
  lamp:     Lamp;
  users:    User[];
  onUpdate: (userId: number, newAllowed: number[]) => void;
  onClose:  () => void;
}> = ({ lamp, users, onUpdate, onClose }) => {
  const nonAdmins = users.filter(u => u.role !== 'admin');

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div
        className="modal-box"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="modal-header">
          <span className="modal-title">
            <i className="fas fa-users" style={{ color: 'var(--cc-green)', marginRight: '0.5rem' }} />
            Manage Access — {lamp.name}
          </span>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <i className="fas fa-xmark" />
          </button>
        </div>

        <p className="body-text" style={{ marginBottom: '1rem' }}>
          Grant or revoke access to this lamp for individual users.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: 280, overflowY: 'auto' }}>
          {nonAdmins.length === 0 ? (
            <EmptyState
              icon="👤"
              title="No users found"
              body="Create users in the Admin Console to manage access here."
            />
          ) : nonAdmins.map(u => {
            const hasDevice = (u.allowedDevices || []).includes(lamp.deviceId);
            const hasLamp   = (u.allowedLamps || []).includes(lamp.id);
            const hasAccess = hasDevice || hasLamp;

            return (
              <div
                key={u.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--cc-border)',
                  borderRadius: '0.85rem',
                  padding: '0.75rem 1rem',
                }}
              >
                {/* Avatar */}
                <div
                  className="user-avatar"
                  style={{ width: 34, height: 34, fontSize: '0.78rem', flexShrink: 0 }}
                >
                  {getInitials(u.username)}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="card-title" style={{ fontSize: '0.88rem' }}>{u.username}</div>
                  <div className="body-text" style={{ fontSize: '0.72rem' }}>{u.email}</div>
                </div>

                {hasDevice ? (
                  <span className="badge badge-info" title="Has full device access">
                    Full Device
                  </span>
                ) : (
                  <label className="toggle-switch" title={hasAccess ? 'Revoke access' : 'Grant access'}>
                    <input
                      type="checkbox"
                      checked={hasAccess}
                      onChange={e => {
                        const checked = e.target.checked;
                        const newAllowed = checked
                          ? [...(u.allowedLamps || []), lamp.id]
                          : (u.allowedLamps || []).filter(id => id !== lamp.id);
                        onUpdate(u.id, newAllowed);
                      }}
                    />
                    <span className="toggle-track" />
                  </label>
                )}
              </div>
            );
          })}
        </div>

        <div className="modal-actions">
          <button className="btn-cta" onClick={onClose}>Done</button>
        </div>
      </motion.div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN DASHBOARD COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const UserDashboard: React.FC<UserDashboardProps> = ({ user, onLogout }) => {

  // ── Data state ─────────────────────────────────────────────────────────
  const [lamps,     setLamps]     = useState<Lamp[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [connected, setConnected] = useState(true);

  // ── UI state ───────────────────────────────────────────────────────────
  const [isSidebarOpen,  setIsSidebarOpen]  = useState(false);
  const [activePage,     setActivePage]     = useState<PageId>(() => {
    if (user.role === 'admin') return 'dashboard';
    if (!user.allowedPages || user.allowedPages.length === 0) return 'dashboard';
    return (user.allowedPages.includes('dashboard')
      ? 'dashboard'
      : user.allowedPages[0]) as PageId;
  });
  const [activeRoom,     setActiveRoom]     = useState<string | null>(null);
  const [activeFilter,   setActiveFilter]   = useState<FilterId>('all');
  const [searchQuery,    setSearchQuery]    = useState('');

  // ── Panels ─────────────────────────────────────────────────────────────
  const [timerLampId,    setTimerLampId]    = useState<number | null>(null);
  const [scheduleLampId, setScheduleLampId] = useState<number | null>(null);
  const [isHistoryOpen,  setIsHistoryOpen]  = useState(false);
  const [isNotifOpen,    setIsNotifOpen]    = useState(false);

  // ── History + notifications ────────────────────────────────────────────
  const [historyLog,     setHistoryLog]     = useState<HistoryEntry[]>([]);
  const [notifications,  setNotifications]  = useState<Notification[]>([]);

  // ── Toasts ─────────────────────────────────────────────────────────────
  const [toasts, setToasts] = useState<Toast[]>([]);

  // ── Admin quick-modals ─────────────────────────────────────────────────
  const [editingLamp,      setEditingLamp]      = useState<Lamp | null>(null);
  const [accessLamp,       setAccessLamp]       = useState<Lamp | null>(null);
  const [allUsers,         setAllUsers]         = useState<User[]>([]);

  // Fetch users when access modal opens
  useEffect(() => {
    if (user.role === 'admin' && accessLamp) {
      mockApi.getUsers().then(setAllUsers);
    }
  }, [accessLamp, user.role]);

  // ── Toast helpers ──────────────────────────────────────────────────────
  const addToast = useCallback((
    type: Toast['type'], icon: string, title: string, message: string
  ) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts(prev => [{ id, type, icon, title, message }, ...prev].slice(0, 5));
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // ── History helper ─────────────────────────────────────────────────────
  const addHistory = useCallback((
    lampId: number, lampName: string,
    action: string, result: string, message: string
  ) => {
    setHistoryLog(prev => [{
      id: Date.now(), lampId, lampName, action, result, message,
      timestamp: new Date().toISOString(), source: 'user',
    }, ...prev].slice(0, 100));
  }, []);

  // ── Notification helper ────────────────────────────────────────────────
  const addNotification = useCallback((icon: string, title: string) => {
    setNotifications(prev => [{
      id: Date.now(), icon, title, time: 'just now', read: false,
    }, ...prev].slice(0, 50));
  }, []);

  // ── Fetch lamps on mount ───────────────────────────────────────────────
  useEffect(() => {
    const fetchLamps = async () => {
      setLoading(true);
      try {
        const all = await mockApi.getLamps();

        if (user.role === 'admin') {
          setLamps(all);
        } else {
          const now = new Date();
          const visible = all
            .filter(l => {
              if ((user.allowedDevices || []).includes(l.deviceId)) return true;
              if ((user.allowedLamps   || []).includes(l.id))       return true;
              const st = (user.shortTermAccess || []).find(a => a.lampId === l.id);
              return st && new Date(st.expiresAt) > now;
            })
            .map(l => {
              const perms = (user.lampPermissions || []).find(p => p.lampId === l.id);
              if (perms) return { ...l, permissions: perms.permissions };
              if ((user.allowedDevices || []).includes(l.deviceId)) return l;
              return {
                ...l,
                permissions: {
                  canToggle: true, canTimer: false, canSchedule: false,
                  canRename: false, canFavorite: false, canViewStats: false,
                },
              };
            });
          setLamps(visible);
        }
        setConnected(true);
      } catch {
        addToast('error', '❌', 'Connection Error', 'Unable to retrieve devices.');
        setConnected(false);
      } finally {
        setLoading(false);
      }
    };
    fetchLamps();
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── WebSocket real-time updates ────────────────────────────────────────
  const handleWsMessage = useCallback((data: any) => {
    if (data.type === 'lamp_state_update') {
      setLamps(cur => cur.map(l =>
        l.id === data.lampId
          ? { ...l, state: data.state, status: data.state === 'on',
              color: data.color, brightness: data.brightness }
          : l
      ));
    }
  }, []);

  const token = localStorage.getItem('lumina_session_token');
  const { sendMessage } = useWebSocket(token, handleWsMessage);

  // ── Lamp control handlers ──────────────────────────────────────────────

  /** Toggle on/off — optimistic update then confirm */
  const handleToggle = useCallback(async (id: number, newState: boolean) => {
    const lamp = lamps.find(l => l.id === id);
    if (!lamp) return;

    const desired = newState ? 'on' : 'off';

    // 1. Optimistic: show req-on/req-off immediately
    setLamps(cur => cur.map(l =>
      l.id === id
        ? { ...l, state: `req-${desired}` as Lamp['state'], lastUpdate: new Date().toISOString() }
        : l
    ));

    // 2. Simulate device round-trip (replace with real API call)
    setTimeout(async () => {
      try {
        const confirmed: Lamp = {
          ...lamp,
          state: desired as Lamp['state'],
          status: newState,
          lastUpdate:  new Date().toISOString(),
          lastCommand: desired,
        };
        await mockApi.updateLamp(confirmed);
        setLamps(cur => cur.map(l => l.id === id ? confirmed : l));

        addToast('success', '✅', `${lamp.name} turned ${desired.toUpperCase()}`, '');
        addHistory(id, lamp.name, desired, 'success', `Turned ${desired.toUpperCase()}`);
        addNotification('✅', `${lamp.name} → ${desired.toUpperCase()}`);

        sendMessage({ type: 'lamp_state_update', lampId: id, state: desired, color: lamp.color, brightness: lamp.brightness });
      } catch {
        // Revert on failure
        setLamps(cur => cur.map(l => l.id === id ? lamp : l));
        addToast('error', '❌', 'Command failed', 'Device did not respond.');
        addHistory(id, lamp.name, desired, 'failure', 'Command failed');
      }
    }, 800);
  }, [lamps, addToast, addHistory, addNotification, sendMessage]);

  /** Update lamp properties (brightness, color, etc.) */
  const handleUpdate = useCallback(async (updated: Lamp) => {
    try {
      await mockApi.updateLamp(updated);
      setLamps(cur => cur.map(l => l.id === updated.id ? updated : l));
    } catch {
      addToast('error', '❌', 'Update failed', 'Could not save device settings.');
    }
  }, [addToast]);

  /** Toggle favourite */
  const handleFavorite = useCallback(async (id: number) => {
    const lamp = lamps.find(l => l.id === id);
    if (!lamp) return;
    const updated = { ...lamp, isFavorite: !lamp.isFavorite };
    await handleUpdate(updated);
    addToast('info', updated.isFavorite ? '⭐' : '☆', lamp.name,
      updated.isFavorite ? 'Added to favourites' : 'Removed from favourites');
  }, [lamps, handleUpdate, addToast]);

  /** Quick timer via footer buttons */
  const handleQuickTimer = useCallback((id: number, minutes: number) => {
    const lamp = lamps.find(l => l.id === id);
    if (!lamp) return;
    if (lamp.state.startsWith('req-')) {
      addToast('warning', '⚠️', 'Cannot set timer', 'Lamp is in a pending state.');
      return;
    }
    const action   = lamp.state === 'on' ? 'off' : 'on';
    const expiresAt = new Date(Date.now() + minutes * 60000).toISOString();
    handleUpdate({
      ...lamp,
      activeTimer: {
        id: Date.now(), lampId: id, action,
        delayMinutes: minutes, expiresAt,
        status: 'active', createdAt: new Date().toISOString(),
      },
    });
    addToast('success', '⏱', `Timer set — ${lamp.name}`, `Will turn ${action.toUpperCase()} in ${minutes}min`);
    addHistory(id, lamp.name, 'timer_set', 'success', `${minutes}min → ${action}`);
    addNotification('⏱', `Timer set — ${lamp.name} (${minutes}min)`);
  }, [lamps, handleUpdate, addToast, addHistory, addNotification]);

  /** Timer modal save */
  const handleSaveTimer = useCallback((lampId: number, action: 'on' | 'off', minutes: number) => {
    const lamp = lamps.find(l => l.id === lampId);
    if (!lamp) return;
    handleUpdate({
      ...lamp,
      activeTimer: {
        id: Date.now(), lampId, action,
        delayMinutes: minutes,
        expiresAt: new Date(Date.now() + minutes * 60000).toISOString(),
        status: 'active', createdAt: new Date().toISOString(),
      },
    });
    setTimerLampId(null);
    addToast('success', '⏱', `Timer saved — ${lamp.name}`, `Will turn ${action.toUpperCase()} in ${minutes}min`);
  }, [lamps, handleUpdate, addToast]);

  /** Timer cancel */
  const handleCancelTimer = useCallback((lampId: number) => {
    const lamp = lamps.find(l => l.id === lampId);
    if (!lamp) return;
    handleUpdate({ ...lamp, activeTimer: null });
    setTimerLampId(null);
    addToast('info', '✕', 'Timer cancelled', lamp.name);
  }, [lamps, handleUpdate, addToast]);

  /** Schedule modal save */
  const handleSaveSchedule = useCallback((lampId: number, schedule: any) => {
    const lamp = lamps.find(l => l.id === lampId);
    if (!lamp) return;
    handleUpdate({
      ...lamp,
      activeSchedules: [
        ...lamp.activeSchedules,
        { ...schedule, id: Date.now(), lampId },
      ],
    });
    setScheduleLampId(null);
    addToast('success', '📅', `Schedule saved — ${lamp.name}`,
      `Will turn ${schedule.action.toUpperCase()} at ${schedule.startTime}`);
  }, [lamps, handleUpdate, addToast]);

  /** Admin: save lamp edit */
  const handleSaveEditLamp = useCallback(async (lamp: Lamp) => {
    await handleUpdate(lamp);
    setEditingLamp(null);
    addToast('success', '✓', 'Lamp updated', 'Details saved successfully.');
  }, [handleUpdate, addToast]);

  /** Admin: update user lamp access */
  const handleUpdateAccess = useCallback(async (userId: number, newAllowed: number[]) => {
    await mockApi.updateUserAccess(userId, newAllowed);
    const updated = await mockApi.getUsers();
    setAllUsers(updated);
    addToast('success', '✓', 'Access updated', '');
  }, [addToast]);

  // ── Filtered + derived lamp lists ──────────────────────────────────────
  const rooms = useMemo(
    () => Array.from(new Set(lamps.map(l => l.room))).sort(),
    [lamps]
  );

  const filteredLamps = useMemo(() => lamps.filter(l => {
    if (searchQuery && !l.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !l.room.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (activeRoom && l.room !== activeRoom) return false;
    switch (activeFilter) {
      case 'on':        return l.state === 'on' || l.state === 'req-off';
      case 'off':       return l.state === 'off' || l.state === 'req-on';
      case 'favorites': return l.isFavorite;
      case 'sensors':   return l.type?.startsWith('sensor_') ?? false;
      case 'timers':    return !!l.activeTimer;
      case 'scheduled': return l.activeSchedules.length > 0;
      default:          return true;
    }
  }), [lamps, searchQuery, activeRoom, activeFilter]);

  const favorites = useMemo(() => lamps.filter(l => l.isFavorite), [lamps]);
  const unreadCount = useMemo(() => notifications.filter(n => !n.read).length, [notifications]);

  // ── LampCard shared props (avoid object recreation) ────────────────────
  const lampCardShared = {
    isAdmin:             user.role === 'admin',
    onToggle:            handleToggle,
    onUpdate:            handleUpdate,
    onFavoriteToggle:    handleFavorite,
    onQuickTimer:        handleQuickTimer,
    onEditAdmin:         setEditingLamp,
    onManageAccessAdmin: setAccessLamp,
    onOpenTimer:         (id: number) => setTimerLampId(id),
    onOpenSchedule:      (id: number) => setScheduleLampId(id),
    onOpenHistory:       () => { setIsHistoryOpen(true); setIsNotifOpen(false); },
    onOpenInfo:          (id: number) => {
      const l = lamps.find(x => x.id === id);
      if (l) addToast('info', 'ℹ', l.name, `Room: ${l.room} · ${l.energyWatts ?? 0}W · Pin ${l.pin}`);
    },
  };

  // ─────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────
  return (
    // pb-16 on mobile for bottom nav clearance
    <div className="app-shell" style={{ paddingBottom: 'var(--bottom-nav-h, 0)' }}>

      {/* ── SIDEBAR ──────────────────────────────────────────────────── */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activePage={activePage}
        onPageChange={p => { setActivePage(p); setActiveFilter('all'); setSearchQuery(''); }}
        activeRoom={activeRoom}
        onRoomChange={setActiveRoom}
        user={user}
        rooms={rooms}
        onLogout={onLogout}
      />

      {/* ── BOTTOM NAV (mobile) ───────────────────────────────────────── */}
      <BottomNav
        activePage={activePage}
        onPageChange={p => { setActivePage(p); setActiveFilter('all'); setSearchQuery(''); }}
        user={user}
      />

      {/* ── MAIN AREA ─────────────────────────────────────────────────── */}
      <div className="main-area">

        {/* ── TOPBAR ────────────────────────────────────────────────── */}
        <Topbar
          onMenuToggle={() => setIsSidebarOpen(s => !s)}
          user={user}
          connected={connected}
          unreadCount={unreadCount}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onNotifOpen={() => { setIsNotifOpen(s => !s); setIsHistoryOpen(false); }}
          onHistoryOpen={() => { setIsHistoryOpen(s => !s); setIsNotifOpen(false); }}
          onLogout={onLogout}
          activePage={activePage}
        />

        {/* ── PAGE CONTENT ──────────────────────────────────────────── */}
        <main className="page-content" style={{ paddingBottom: '5rem' }}>

          {/* Offline banner */}
          <AnimatePresence>
            {!connected && (
              <motion.div
                initial={{ opacity: 0, y: -16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                className="badge badge-off"
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  padding: '0.7rem',
                  borderRadius: '0.75rem',
                  marginBottom: '1.5rem',
                  fontSize: '0.82rem',
                }}
                role="alert"
              >
                <i className="fas fa-wifi-slash" />
                Backend unreachable — showing last known state
              </motion.div>
            )}
          </AnimatePresence>

          {/* Access denied guard for non-admin users */}
          {user.role !== 'admin' &&
           user.allowedPages &&
           !user.allowedPages.includes(activePage) ? (
            <EmptyState
              icon="🔒"
              title="Access Denied"
              body="You don't have permission to view this page."
              action={{ label: 'Go Home', onClick: () => setActivePage('dashboard') }}
            />
          ) : (

            <AnimatePresence mode="wait">

              {/* ── DASHBOARD PAGE ─────────────────────────────────── */}
              {activePage === 'dashboard' && (
                <motion.div
                  key="dashboard"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35 }}
                >
                  {/* Stats bar */}
                  <StatsBar lamps={lamps} />

                  {/* Loading skeleton */}
                  {loading && (
                    <div className="lamp-grid">
                      {[1,2,3,4].map(i => (
                        <div
                          key={i}
                          className="skeleton"
                          style={{ height: 220, borderRadius: 'var(--radius-card)' }}
                        />
                      ))}
                    </div>
                  )}

                  {/* Favorites quick grid */}
                  {!loading && favorites.length > 0 && (
                    <>
                      <div className="section-header">
                        <span className="section-title">⭐ Quick Access</span>
                        <button
                          className="btn-ghost"
                          style={{ padding: '0.4rem 0.9rem', fontSize: '0.8rem' }}
                          onClick={() => setActivePage('lamps')}
                        >
                          All Lamps <i className="fas fa-arrow-right" style={{ marginLeft: 4 }} />
                        </button>
                      </div>
                      <motion.div
                        className="lamp-grid"
                        variants={gridVariants}
                        initial="hidden"
                        animate="visible"
                      >
                        {favorites.map(lamp => (
                          <LampCard key={lamp.id} lamp={lamp} {...lampCardShared} />
                        ))}
                      </motion.div>
                    </>
                  )}

                  {/* Empty favourites */}
                  {!loading && favorites.length === 0 && (
                    <EmptyState
                      icon="⭐"
                      title="No favourites yet"
                      body="Star any lamp in Lamp Controls to see it here for quick access."
                      action={{ label: 'Browse Lamps', onClick: () => setActivePage('lamps') }}
                    />
                  )}
                </motion.div>
              )}

              {/* ── LAMPS PAGE ─────────────────────────────────────── */}
              {activePage === 'lamps' && (
                <motion.div
                  key="lamps"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35 }}
                >
                  {/* Filter pills */}
                  <div className="section-header" style={{ marginBottom: '1rem' }}>
                    <span className="section-title">
                      {activeRoom ?? 'All Rooms'}
                      {activeRoom && (
                        <button
                          onClick={() => setActiveRoom(null)}
                          style={{ marginLeft: '0.5rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}
                          aria-label="Clear room filter"
                        >
                          <i className="fas fa-xmark" />
                        </button>
                      )}
                    </span>
                    <span className="label-caps">
                      {filteredLamps.length} device{filteredLamps.length !== 1 ? 's' : ''}
                    </span>
                  </div>

                  {/* Filter pills row */}
                  <div className="filter-pills" style={{ marginBottom: '1.5rem' }}>
                    {FILTER_PILLS.map(f => (
                      <button
                        key={f.id}
                        className={`filter-pill${activeFilter === f.id ? ' active' : ''}`}
                        onClick={() => setActiveFilter(f.id)}
                        aria-pressed={activeFilter === f.id}
                      >
                        <i className={f.icon} style={{ fontSize: '0.75rem' }} />
                        {' '}{f.label}
                      </button>
                    ))}
                  </div>

                  {/* Room pills (mobile — sidebar hidden) */}
                  {rooms.length > 1 && (
                    <div
                      style={{
                        display: 'flex',
                        gap: '0.5rem',
                        overflowX: 'auto',
                        paddingBottom: '0.5rem',
                        marginBottom: '1.25rem',
                        scrollbarWidth: 'none',
                      }}
                    >
                      <button
                        className={`filter-pill${!activeRoom ? ' active' : ''}`}
                        onClick={() => setActiveRoom(null)}
                      >
                        All
                      </button>
                      {rooms.map(room => (
                        <button
                          key={room}
                          className={`filter-pill${activeRoom === room ? ' active' : ''}`}
                          onClick={() => setActiveRoom(room)}
                          style={{ whiteSpace: 'nowrap' }}
                        >
                          {room}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Loading skeletons */}
                  {loading && (
                    <div className="lamp-grid">
                      {[1,2,3,4,5,6].map(i => (
                        <div
                          key={i}
                          className="skeleton"
                          style={{ height: 260, borderRadius: 'var(--radius-card)' }}
                        />
                      ))}
                    </div>
                  )}

                  {/* Lamp grid */}
                  {!loading && filteredLamps.length > 0 && (
                    <motion.div
                      className="lamp-grid"
                      variants={gridVariants}
                      initial="hidden"
                      animate="visible"
                    >
                      {filteredLamps.map(lamp => (
                        <LampCard key={lamp.id} lamp={lamp} {...lampCardShared} />
                      ))}
                    </motion.div>
                  )}

                  {/* Empty state */}
                  {!loading && filteredLamps.length === 0 && (
                    <EmptyState
                      icon="🔍"
                      title="No lamps found"
                      body="Try adjusting the filter or search query, or clear your room selection."
                      action={
                        activeFilter !== 'all' || activeRoom || searchQuery
                          ? {
                              label: 'Clear Filters',
                              onClick: () => {
                                setActiveFilter('all');
                                setActiveRoom(null);
                                setSearchQuery('');
                              },
                            }
                          : undefined
                      }
                    />
                  )}
                </motion.div>
              )}

              {/* ── AUTOMATIONS ────────────────────────────────────── */}
              {activePage === 'automations' && (
                <motion.div key="auto" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <AutomationsPage lamps={lamps} isAdmin={user.role === 'admin'} />
                </motion.div>
              )}

              {/* ── ANALYTICS ──────────────────────────────────────── */}
              {activePage === 'analytics' && (
                <motion.div key="analytics" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <AnalyticsPage lamps={lamps} />
                </motion.div>
              )}

              {/* ── HISTORY ────────────────────────────────────────── */}
              {activePage === 'history' && (
                <motion.div key="history" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <EmptyState
                    icon="◷"
                    title="Activity History"
                    body="Open the history panel to view your full action log."
                    action={{ label: 'Open History', onClick: () => setIsHistoryOpen(true) }}
                  />
                </motion.div>
              )}


              {/* ── SETTINGS ───────────────────────────────────────── */}
              {activePage === 'settings' && (
                <motion.div key="settings" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <SettingsPage user={user} onLogout={onLogout} />
                </motion.div>
              )}

              {/* ── BILLING ────────────────────────────────────────── */}
              {activePage === 'billing' && (
                <motion.div key="billing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <BillingPage user={user} />
                </motion.div>
              )}

            </AnimatePresence>
          )}
        </main>
      </div>

      {/* ── SIDE PANELS ───────────────────────────────────────────────── */}
      {isHistoryOpen && (
        <HistoryPanel
          isOpen={isHistoryOpen}
          onClose={() => setIsHistoryOpen(false)}
          historyLog={historyLog}
        />
      )}
      {isNotifOpen && (
        <NotifPanel
          isOpen={isNotifOpen}
          onClose={() => setIsNotifOpen(false)}
          notifications={notifications}
          onClearAll={() => setNotifications([])}
          onMarkRead={id => setNotifications(prev =>
            prev.map(n => n.id === id ? { ...n, read: true } : n)
          )}
        />
      )}

      {/* ── MODALS ────────────────────────────────────────────────────── */}
      <TimerModal
        lamp={lamps.find(l => l.id === timerLampId) ?? null}
        isOpen={timerLampId !== null}
        onClose={() => setTimerLampId(null)}
        onSave={handleSaveTimer}
        onCancelTimer={handleCancelTimer}
      />
      <ScheduleModal
        lamp={lamps.find(l => l.id === scheduleLampId) ?? null}
        isOpen={scheduleLampId !== null}
        onClose={() => setScheduleLampId(null)}
        onSave={handleSaveSchedule}
      />

      {/* Admin quick-edit */}
      <AnimatePresence>
        {editingLamp && (
          <AdminEditLampModal
            key="edit-modal"
            lamp={editingLamp}
            onSave={handleSaveEditLamp}
            onClose={() => setEditingLamp(null)}
          />
        )}
        {accessLamp && (
          <AdminAccessModal
            key="access-modal"
            lamp={accessLamp}
            users={allUsers}
            onUpdate={handleUpdateAccess}
            onClose={() => setAccessLamp(null)}
          />
        )}
      </AnimatePresence>

      {/* ── TOAST STACK ───────────────────────────────────────────────── */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

    </div>
  );
};

export default UserDashboard;
