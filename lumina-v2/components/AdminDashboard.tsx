"use client";
// ── AdminDashboard.tsx ────────────────────────────────────────────────────────
// ChromaCore-redesigned admin control console.
//
// Tabs:  Devices · Accessories · Users · Analytics · Requests · Audit · Scenes
//
// All business logic is preserved exactly from the original file.
// Changes are purely visual: class names, layout, and component structure.
//
// Sub-components (co-located):
//   AdminHeader      — sticky header with logo, user pill, refresh, add button
//   AdminTabBar      — horizontal scrollable tab row with gradient active state
//   DevicesPanel     — ESP32 device cards with firmware generator
//   LampsPanel       — Full lamp card grid (uses new LampCard)
//   UsersPanel       — User table with role selector, lock, permissions
//   AnalyticsPanel   — Recharts energy + active devices + system load
//   RequestsPanel    — Pending user requests (approve / deny / reply)
//   AuditPanel       — Color-coded audit log table
//   ScenesPanel      — ScenesPage wrapper
//   FirmwareModal    — Generated Arduino code viewer
//   FormModal        — Reusable ChromaCore form wrapper
//   UserPermsModal   — Full permissions editor (devices / lamps / pages / short-term)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';

import { User, Lamp, Device, LampPermissions, AuditLog } from '../types';
import { mockApi }            from '../services/mockData';
import { generateArduinoCode } from '../services/codeGenerator';
import { useWebSocket }       from '../hooks/useWebSocket';
import LampCard               from './LampCard';
import ScenesPage             from './ScenesPage';
import AnalyticsPage          from './AnalyticsPage';
import DeviceDetails          from './DeviceDetails';

import {
  AreaChart, Area, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────
type TabId = 'devices' | 'lamps' | 'users' | 'analytics' | 'requests' | 'audit' | 'scenes';

interface AdminDashboardProps {
  user:     User;
  onLogout: () => void;
}

interface Toast {
  id:      number;
  message: string;
  type:    'success' | 'error';
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB CONFIG
// ─────────────────────────────────────────────────────────────────────────────
const TABS: { id: TabId; icon: string; label: string }[] = [
  { id: 'devices',   icon: 'fas fa-microchip',       label: 'Devices'      },
  { id: 'lamps',     icon: 'fas fa-lightbulb',        label: 'Accessories'  },
  { id: 'users',     icon: 'fas fa-users',            label: 'Users'        },
  { id: 'analytics', icon: 'fas fa-chart-area',       label: 'Analytics'    },
  { id: 'requests',  icon: 'fas fa-inbox',            label: 'Requests'     },
  { id: 'audit',     icon: 'fas fa-shield-halved',    label: 'Audit Logs'   },
  { id: 'scenes',    icon: 'fas fa-sliders',          label: 'Scenes'       },
];

// Audit action color mapping
const auditActionClass = (action: string) => {
  if (['toggle', 'on', 'off'].includes(action)) return 'audit-action toggle';
  if (['update', 'edit', 'rename'].includes(action))  return 'audit-action update';
  if (['create', 'add', 'register'].includes(action)) return 'audit-action create';
  if (['delete', 'remove'].includes(action))          return 'audit-action delete';
  return 'audit-action system';
};

// ─────────────────────────────────────────────────────────────────────────────
// SHARED SMALL HELPERS
// ─────────────────────────────────────────────────────────────────────────────
const getInitials = (name: string) => name.slice(0, 2).toUpperCase();

// ── ChromaCore modal wrapper ──────────────────────────────────────────────────
const Modal: React.FC<{
  title:    string;
  icon?:    string;
  onClose:  () => void;
  children: React.ReactNode;
  wide?:    boolean;
}> = ({ title, icon, onClose, children, wide }) => (
  <div
    className="modal-backdrop"
    onClick={e => e.target === e.currentTarget && onClose()}
  >
    <motion.div
      className={`modal-box${wide ? ' wide' : ''}`}
      initial={{ opacity: 0, scale: 0.95, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="modal-header">
        <span className="modal-title">
          {icon && (
            <i
              className={icon}
              style={{ color: 'var(--cc-amber)', marginRight: '0.5rem' }}
            />
          )}
          {title}
        </span>
        <button className="modal-close" onClick={onClose} aria-label="Close">
          <i className="fas fa-xmark" />
        </button>
      </div>
      {children}
    </motion.div>
  </div>
);

// ── Reusable form input wrapper ───────────────────────────────────────────────
const FormField: React.FC<{
  label:    string;
  children: React.ReactNode;
}> = ({ label, children }) => (
  <div className="modal-form-row">
    <label className="modal-label">{label}</label>
    {children}
  </div>
);

// ── cc-input shorthand ────────────────────────────────────────────────────────
const TextInput: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { icon?: string }> = ({
  icon, ...props
}) => (
  <div className="cc-field" style={{ marginBottom: 0 }}>
    {icon && <span className="cc-field-icon"><i className={icon} /></span>}
    <input
      className={`cc-input${!icon ? ' no-icon' : ''}`}
      {...props}
    />
  </div>
);

const SelectInput: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({ children, ...props }) => (
  <select className="modal-select" {...props}>
    {children}
  </select>
);

// ── Confirm modal (replaces window.confirm) ───────────────────────────────────
const ConfirmModal: React.FC<{
  message: string;
  onConfirm: () => void;
  onCancel:  () => void;
}> = ({ message, onConfirm, onCancel }) => (
  <Modal title="Confirm Action" icon="fas fa-triangle-exclamation" onClose={onCancel}>
    <p className="body-text" style={{ margin: '0.5rem 0 1.5rem' }}>{message}</p>
    <div className="modal-actions">
      <button className="btn-ghost" onClick={onCancel}>Cancel</button>
      <button className="btn-danger" onClick={onConfirm}>
        <i className="fas fa-trash" /> Confirm Delete
      </button>
    </div>
  </Modal>
);

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN STATS BAR
// ─────────────────────────────────────────────────────────────────────────────
const AdminStats: React.FC<{
  devices: Device[];
  lamps:   Lamp[];
  users:   User[];
}> = ({ devices, lamps, users }) => {
  const stats = [
    { icon: '📡', label: 'Devices',      value: devices.length,                       glow: 'rgba(0,255,127,0.12)'  },
    { icon: '💡', label: 'Accessories',  value: lamps.length,                         glow: 'rgba(99,102,241,0.12)' },
    { icon: '👤', label: 'Users',        value: users.length,                          glow: 'rgba(255,176,32,0.12)' },
    { icon: '⚡', label: 'Active Now',   value: lamps.filter(l => l.status).length,   glow: 'rgba(16,185,129,0.12)' },
  ];

  return (
    <div className="stats-bar" style={{ marginBottom: '1.5rem' }}>
      {stats.map(s => (
        <div
          key={s.label}
          className="stat-card"
          style={{ '--stat-glow': `radial-gradient(ellipse at 30% 50%, ${s.glow}, transparent 70%)` } as React.CSSProperties}
        >
          <div className="stat-icon">{s.icon}</div>
          <div className="stat-info">
            <span className="stat-val">{s.value}</span>
            <span className="stat-label">{s.label}</span>
          </div>
        </div>
      ))}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// DEVICES PANEL
// ─────────────────────────────────────────────────────────────────────────────
const DevicesPanel: React.FC<{
  devices:      Device[];
  lamps:        Lamp[];
  onEdit:       (d: Device) => void;
  onDelete:     (id: number) => void;
  onFirmware:   (d: Device) => void;
  onDeepDive:   (d: Device) => void;
}> = ({ devices, lamps, onEdit, onDelete, onFirmware, onDeepDive }) => (
  <div className="lamp-grid">
    {devices.map(device => {
      const deviceLamps = lamps.filter(l => l.deviceId === device.id);
      return (
        <motion.div
          key={device.id}
          className="glass-card"
          style={{ padding: '1.4rem' }}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
        >
          {/* Header row */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '1rem', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              {/* Status indicator */}
              <div
                style={{
                  width: 44, height: 44, borderRadius: '12px', flexShrink: 0,
                  background: device.online ? 'rgba(0,255,127,0.12)' : 'rgba(255,69,96,0.12)',
                  border: `1px solid ${device.online ? 'rgba(0,255,127,0.3)' : 'rgba(255,69,96,0.3)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.2rem',
                }}
              >
                <i
                  className="fas fa-microchip"
                  style={{ color: device.online ? 'var(--cc-green)' : 'var(--cc-red)' }}
                />
              </div>
              <div>
                <div className="card-title">{device.name}</div>
                <div className="body-text" style={{ fontSize: '0.75rem', marginTop: 2 }}>
                  <span className="status-dot" style={{
                    background: device.online ? 'var(--cc-green)' : 'var(--cc-red)',
                    animation: device.online ? 'cc-pulse-dot 2s ease infinite' : 'none',
                    marginRight: '0.35rem',
                  }} />
                  {device.online ? 'Online' : 'Offline'}
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
              <button
                className="btn-icon" style={{ width: 30, height: 30, fontSize: '0.72rem' }}
                onClick={() => onEdit(device)}
                title="Edit device"
              >
                <i className="fas fa-pen" />
              </button>
              <button
                className="btn-icon" style={{ width: 30, height: 30, fontSize: '0.72rem', color: 'var(--cc-green)' }}
                onClick={() => onFirmware(device)}
                title="Generate firmware"
              >
                <i className="fas fa-code" />
              </button>
              <button
                className="btn-icon" style={{ width: 30, height: 30, fontSize: '0.72rem', color: 'var(--cc-red)' }}
                onClick={() => onDelete(device.id)}
                title="Delete device"
              >
                <i className="fas fa-trash" />
              </button>
            </div>
          </div>

          {/* IP + Key */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.85rem' }}>
            <div className="device-key-row">
              <i className="fas fa-network-wired" style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }} />
              <span className="device-key-label">{device.ip}</span>
            </div>
            <div className="device-key-row">
              <i className="fas fa-key" style={{ color: 'var(--cc-amber)', fontSize: '0.78rem' }} />
              <span className="device-key-label">{device.secretKey}</span>
            </div>
          </div>

          {/* Footer: module count + deep dive */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginTop: '0.25rem' }}>
            <div className="badge badge-info" style={{ fontSize: '0.72rem' }}>
              <i className="fas fa-lightbulb" />
              {deviceLamps.length} module{deviceLamps.length !== 1 ? 's' : ''}
            </div>
            <button
              className="btn-cta"
              style={{ padding: '0.35rem 0.8rem', fontSize: '0.75rem' }}
              onClick={() => onDeepDive(device)}
              title="Open hardware management"
            >
              <i className="fas fa-magnifying-glass" /> Deep Dive
            </button>
          </div>
        </motion.div>
      );
    })}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// USERS PANEL
// ─────────────────────────────────────────────────────────────────────────────
const UsersPanel: React.FC<{
  users:          User[];
  onRoleChange:   (id: number, role: string) => void;
  onLock:         (id: number) => void;
  onUnlock:       (id: number) => void;
  onDelete:       (id: number) => void;
  onPermissions:  (u: User) => void;
}> = ({ users, onRoleChange, onLock, onUnlock, onDelete, onPermissions }) => (
  <div style={{ overflowX: 'auto' }}>
    <table className="admin-table">
      <thead>
        <tr>
          <th>User</th>
          <th>Email</th>
          <th>Role</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {users.map(u => {
          const isLocked = u.lockedUntil && new Date(u.lockedUntil) > new Date();
          return (
            <tr key={u.id}>
              {/* Avatar + username */}
              <td>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <div
                    className="user-avatar"
                    style={{ width: 32, height: 32, fontSize: '0.72rem', flexShrink: 0 }}
                  >
                    {getInitials(u.username)}
                  </div>
                  <span style={{ fontWeight: 600, color: 'var(--cc-white)', fontSize: '0.9rem' }}>
                    {u.username}
                  </span>
                </div>
              </td>

              {/* Email */}
              <td style={{ fontSize: '0.8rem' }}>{u.email}</td>

              {/* Role selector */}
              <td>
                <select
                  className="modal-select"
                  style={{ padding: '0.3rem 0.7rem', fontSize: '0.78rem', borderRadius: '99px', width: 'auto' }}
                  value={u.role}
                  onChange={e => onRoleChange(u.id, e.target.value)}
                  disabled={u.role === 'admin' && u.id === 1} // prevent changing root admin
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                  <option value="guest">Guest</option>
                </select>
              </td>

              {/* Lock status badge */}
              <td>
                {isLocked ? (
                  <span className="badge badge-off">
                    <i className="fas fa-lock" /> Locked
                  </span>
                ) : (
                  <span className="badge badge-on">
                    <i className="fas fa-circle" /> Active
                  </span>
                )}
              </td>

              {/* Action buttons */}
              <td>
                <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                  {u.role !== 'admin' && (
                    <button
                      className="btn-ghost"
                      style={{ padding: '0.3rem 0.7rem', fontSize: '0.75rem' }}
                      onClick={() => onPermissions(u)}
                      title="Manage permissions"
                    >
                      <i className="fas fa-shield" /> Perms
                    </button>
                  )}
                  {isLocked ? (
                    <button
                      className="btn-icon"
                      style={{ width: 28, height: 28, fontSize: '0.72rem', color: 'var(--cc-green)' }}
                      onClick={() => onUnlock(u.id)}
                      title="Unlock user"
                    >
                      <i className="fas fa-unlock" />
                    </button>
                  ) : (
                    <button
                      className="btn-icon"
                      style={{ width: 28, height: 28, fontSize: '0.72rem', color: 'var(--cc-amber)' }}
                      onClick={() => onLock(u.id)}
                      title="Lock user (1 hour)"
                    >
                      <i className="fas fa-lock" />
                    </button>
                  )}
                  <button
                    className="btn-icon"
                    style={{ width: 28, height: 28, fontSize: '0.72rem', color: 'var(--cc-red)' }}
                    onClick={() => onDelete(u.id)}
                    title="Delete user"
                    disabled={u.id === 1}
                  >
                    <i className="fas fa-trash" />
                  </button>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// AUDIT PANEL
// ─────────────────────────────────────────────────────────────────────────────
const AuditPanel: React.FC<{ logs: AuditLog[] }> = ({ logs }) => (
  <div style={{ overflowX: 'auto' }}>
    <table className="admin-table">
      <thead>
        <tr>
          <th>Timestamp</th>
          <th>User</th>
          <th>Action</th>
          <th>Target</th>
          <th>Details</th>
        </tr>
      </thead>
      <tbody>
        {logs.map(log => (
          <tr key={log.id}>
            <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
              {new Date(log.timestamp).toLocaleString()}
            </td>
            <td>
              <span style={{ fontWeight: 600, color: 'var(--cc-white)', fontSize: '0.85rem' }}>
                {log.username}
              </span>
            </td>
            <td>
              <span className={auditActionClass(log.action)}>
                {log.action.toUpperCase()}
              </span>
            </td>
            <td>
              <span className="badge badge-info" style={{ fontSize: '0.68rem' }}>
                {log.targetType}
                {log.targetId !== null && ` #${log.targetId}`}
              </span>
            </td>
            <td style={{ fontSize: '0.82rem', maxWidth: 280 }}>{log.details}</td>
          </tr>
        ))}
        {logs.length === 0 && (
          <tr>
            <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
              No audit logs yet.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// REQUESTS PANEL
// ─────────────────────────────────────────────────────────────────────────────
const MOCK_REQUESTS = [
  { id: 1, user: 'guest_user',    type: 'Permission Request', message: 'Can I get access to the Kitchen LED Strip?', status: 'pending',  time: '2 hours ago' },
  { id: 2, user: 'family_member', type: 'Device Issue',       message: 'The Bedroom Fan is making a weird noise.',   status: 'resolved', time: '1 day ago'   },
  { id: 3, user: 'guest_user',    type: 'Automation Request', message: 'Could you add an automation for the porch light at sunset?', status: 'pending', time: '3 days ago' },
];

const RequestsPanel: React.FC = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
    {MOCK_REQUESTS.map(req => (
      <div
        key={req.id}
        className="glass-card"
        style={{
          padding: '1.2rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
            <span className="card-title" style={{ fontSize: '0.9rem' }}>{req.user}</span>
            <span className={`badge ${req.status === 'pending' ? 'badge-req' : 'badge-on'}`}>
              {req.status.toUpperCase()}
            </span>
            <span className="body-text" style={{ fontSize: '0.72rem' }}>{req.time}</span>
          </div>
          <div className="label-caps" style={{ color: 'var(--cc-amber)', marginBottom: '0.3rem' }}>
            {req.type}
          </div>
          <p className="body-text" style={{ fontSize: '0.85rem' }}>{req.message}</p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0, alignItems: 'center' }}>
          {req.status === 'pending' && (
            <>
              <button className="btn-cta" style={{ padding: '0.4rem 0.9rem', fontSize: '0.78rem' }}>
                <i className="fas fa-check" /> Approve
              </button>
              <button className="btn-danger" style={{ padding: '0.4rem 0.9rem', fontSize: '0.78rem' }}>
                <i className="fas fa-xmark" /> Deny
              </button>
            </>
          )}
          <button className="btn-ghost" style={{ padding: '0.4rem 0.9rem', fontSize: '0.78rem' }}>
            <i className="fas fa-reply" /> Reply
          </button>
        </div>
      </div>
    ))}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN ANALYTICS PANEL
// ─────────────────────────────────────────────────────────────────────────────
const CHART_ENERGY = [
  { name: 'Mon', energy: 4000 }, { name: 'Tue', energy: 3000 },
  { name: 'Wed', energy: 2000 }, { name: 'Thu', energy: 2780 },
  { name: 'Fri', energy: 1890 }, { name: 'Sat', energy: 2390 },
  { name: 'Sun', energy: 3490 },
];
const CHART_ACTIVE = [
  { time: '00:00', active: 2 }, { time: '04:00', active: 1 },
  { time: '08:00', active: 5 }, { time: '12:00', active: 4 },
  { time: '16:00', active: 6 }, { time: '20:00', active: 8 },
  { time: '24:00', active: 3 },
];
const CHART_LOAD = [
  { time: '00:00', load: 20 }, { time: '04:00', load: 15 },
  { time: '08:00', load: 45 }, { time: '12:00', load: 60 },
  { time: '16:00', load: 55 }, { time: '20:00', load: 80 },
  { time: '24:00', load: 30 },
];

const TOOLTIP_STYLE = {
  contentStyle: { background: 'var(--cc-card-bg)', borderColor: 'var(--cc-border)', color: 'var(--cc-white)', borderRadius: '0.75rem', backdropFilter: 'blur(20px)', fontSize: '0.82rem' },
  itemStyle: { color: 'var(--cc-green)' },
};
const GRID_PROPS = { strokeDasharray: '3 3', stroke: 'rgba(255,255,255,0.05)', vertical: false };
const AXIS_PROPS = { stroke: 'rgba(255,255,255,0.2)', tick: { fill: 'rgba(255,255,255,0.4)', fontSize: 11 } };

const AdminAnalyticsPanel: React.FC = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
    {/* Energy consumption */}
    <div className="glass-card" style={{ padding: '1.5rem' }}>
      <div className="section-title" style={{ marginBottom: '1.25rem' }}>
        ⚡ Energy Consumption (Last 7 Days)
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={CHART_ENERGY}>
          <defs>
            <linearGradient id="gEnergy" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor="var(--cc-green)" stopOpacity={0.5} />
              <stop offset="95%" stopColor="var(--cc-green)" stopOpacity={0}   />
            </linearGradient>
          </defs>
          <CartesianGrid {...GRID_PROPS} />
          <XAxis dataKey="name" {...AXIS_PROPS} />
          <YAxis {...AXIS_PROPS} />
          <Tooltip {...TOOLTIP_STYLE} />
          <Area type="monotone" dataKey="energy" stroke="var(--cc-green)" fill="url(#gEnergy)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>

    {/* Active devices + system load */}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
      <div className="glass-card" style={{ padding: '1.5rem' }}>
        <div className="section-title" style={{ marginBottom: '1.25rem' }}>📡 Active Devices</div>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={CHART_ACTIVE}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="time" {...AXIS_PROPS} />
            <YAxis {...AXIS_PROPS} />
            <Tooltip {...{ ...TOOLTIP_STYLE, itemStyle: { color: 'var(--cc-amber)' } }} />
            <Line type="monotone" dataKey="active" stroke="var(--cc-amber)" strokeWidth={3} dot={{ r: 4, fill: 'var(--cc-amber)' }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="glass-card" style={{ padding: '1.5rem' }}>
        <div className="section-title" style={{ marginBottom: '1.25rem' }}>🔥 System Load</div>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={CHART_LOAD}>
            <defs>
              <linearGradient id="gLoad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="var(--cc-red)" stopOpacity={0.5} />
                <stop offset="95%" stopColor="var(--cc-red)" stopOpacity={0}   />
              </linearGradient>
            </defs>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="time" {...AXIS_PROPS} />
            <YAxis {...AXIS_PROPS} />
            <Tooltip {...{ ...TOOLTIP_STYLE, itemStyle: { color: 'var(--cc-red)' } }} />
            <Area type="monotone" dataKey="load" stroke="var(--cc-red)" fill="url(#gLoad)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// USER PERMISSIONS MODAL (full editor — preserved from original)
// ─────────────────────────────────────────────────────────────────────────────
const UserPermsModal: React.FC<{
  user:    User;
  lamps:   Lamp[];
  devices: Device[];
  onClose: () => void;
  onSave:  (u: User) => void;
}> = ({ user, lamps, devices, onClose, onSave }) => {
  const [edited, setEdited] = useState<User>(JSON.parse(JSON.stringify(user)));
  const [newStLamp,     setNewStLamp]     = useState<number | ''>('');
  const [newStDuration, setNewStDuration] = useState<number>(60);

  if (!edited.allowedLamps)      edited.allowedLamps      = [];
  if (!edited.lampPermissions)   edited.lampPermissions   = [];
  if (!edited.shortTermAccess)   edited.shortTermAccess   = [];
  if (!edited.allowedDevices)    edited.allowedDevices    = [];
  if (!edited.allowedPages)      edited.allowedPages      = [];

  const toggleDeviceAccess = (id: number) => {
    const arr = [...(edited.allowedDevices || [])];
    setEdited({ ...edited, allowedDevices: arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id] });
  };

  const toggleLampAccess = (id: number) => {
    const arr  = [...(edited.allowedLamps || [])];
    let perms  = [...(edited.lampPermissions || [])];
    if (arr.includes(id)) {
      setEdited({ ...edited, allowedLamps: arr.filter(x => x !== id), lampPermissions: perms.filter(p => p.lampId !== id) });
    } else {
      perms.push({ lampId: id, permissions: { canToggle: true, canTimer: false, canSchedule: false, canRename: false, canFavorite: true, canViewStats: false } });
      setEdited({ ...edited, allowedLamps: [...arr, id], lampPermissions: perms });
    }
  };

  const updatePerm = (lampId: number, key: keyof LampPermissions, val: boolean) => {
    const perms = [...(edited.lampPermissions || [])];
    const idx = perms.findIndex(p => p.lampId === lampId);
    if (idx >= 0) { perms[idx].permissions[key] = val; setEdited({ ...edited, lampPermissions: perms }); }
  };

  const togglePage = (page: string) => {
    const arr = [...(edited.allowedPages || [])];
    setEdited({ ...edited, allowedPages: arr.includes(page) ? arr.filter(p => p !== page) : [...arr, page] });
  };

  const addShortTerm = () => {
    if (!newStLamp) return;
    const expiresAt = new Date(Date.now() + newStDuration * 60000).toISOString();
    setEdited({ ...edited, shortTermAccess: [...(edited.shortTermAccess || []), { lampId: Number(newStLamp), expiresAt }] });
    setNewStLamp('');
  };

  const sectionLabel = (text: string) => (
    <div className="settings-section-title" style={{ marginTop: '1.25rem' }}>{text}</div>
  );

  const chipBtn = (label: string, active: boolean, onClick: () => void) => (
    <button
      key={label}
      className={`perm-chip ${active ? 'enabled' : 'disabled'}`}
      onClick={onClick}
    >
      {active && <i className="fas fa-check" />}
      {label}
    </button>
  );

  const PAGES = ['dashboard', 'lamps', 'automations', 'scenes', 'history', 'analytics', 'settings'];

  return (
    <Modal title={`Permissions — ${user.username}`} icon="fas fa-shield" onClose={onClose} wide>
      <div style={{ maxHeight: '65vh', overflowY: 'auto', padding: '0.25rem 0' }}>

        {/* Device access */}
        {sectionLabel('Full Device Access')}
        <p className="body-text" style={{ fontSize: '0.78rem', marginBottom: '0.75rem' }}>
          Grants full control over all lamps on a device, including future ones.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
          {devices.map(d => chipBtn(d.name, (edited.allowedDevices || []).includes(d.id), () => toggleDeviceAccess(d.id)))}
        </div>

        {/* Lamp access */}
        {sectionLabel('Specific Lamp Access')}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
          {lamps
            .filter(l => !(edited.allowedDevices || []).includes(l.deviceId))
            .map(l => chipBtn(l.name, (edited.allowedLamps || []).includes(l.id), () => toggleLampAccess(l.id)))}
        </div>

        {/* Granular permissions per lamp */}
        {(edited.allowedLamps || []).length > 0 && (
          <>
            <div className="label-caps" style={{ marginBottom: '0.5rem' }}>Granular Permissions</div>
            {(edited.lampPermissions || []).map(lp => {
              const lamp = lamps.find(l => l.id === lp.lampId);
              if (!lamp) return null;
              const PERM_KEYS: (keyof LampPermissions)[] = ['canToggle', 'canTimer', 'canSchedule', 'canRename', 'canFavorite', 'canViewStats'];
              return (
                <div
                  key={lp.lampId}
                  className="glass-surface"
                  style={{ padding: '0.75rem', marginBottom: '0.5rem' }}
                >
                  <div className="body-text" style={{ color: 'var(--cc-amber)', fontWeight: 600, marginBottom: '0.5rem', fontSize: '0.82rem' }}>
                    💡 {lamp.name}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {PERM_KEYS.map(key => chipBtn(
                      key.replace('can', ''),
                      lp.permissions[key],
                      () => updatePerm(lp.lampId, key, !lp.permissions[key])
                    ))}
                  </div>
                </div>
              );
            })}
          </>
        )}

        {/* Page access */}
        {sectionLabel('Page Access')}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
          {PAGES.map(p => chipBtn(p, (edited.allowedPages || []).includes(p), () => togglePage(p)))}
        </div>

        {/* Short-term access */}
        {sectionLabel('Short-Term Access')}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
          <select
            className="modal-select"
            style={{ flex: 1, minWidth: 140 }}
            value={newStLamp}
            onChange={e => setNewStLamp(Number(e.target.value))}
          >
            <option value="" disabled>Select Lamp</option>
            {lamps.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <select
            className="modal-select"
            style={{ width: 110 }}
            value={newStDuration}
            onChange={e => setNewStDuration(Number(e.target.value))}
          >
            <option value={15}>15 min</option>
            <option value={60}>1 hour</option>
            <option value={240}>4 hours</option>
            <option value={1440}>24 hours</option>
          </select>
          <button className="btn-cta" style={{ padding: '0.55rem 1rem', fontSize: '0.82rem' }} onClick={addShortTerm}>
            <i className="fas fa-plus" /> Grant
          </button>
        </div>

        {(edited.shortTermAccess || []).map(a => {
          const lamp = lamps.find(l => l.id === a.lampId);
          const expired = new Date(a.expiresAt) < new Date();
          return (
            <div
              key={`${a.lampId}-${a.expiresAt}`}
              className="glass-surface"
              style={{ padding: '0.65rem 0.9rem', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}
            >
              <div>
                <span className="body-text" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--cc-white)' }}>
                  {lamp?.name ?? 'Unknown'}
                </span>
                <span
                  className="label-caps"
                  style={{ marginLeft: '0.5rem', fontSize: '0.65rem', color: expired ? 'var(--cc-red)' : 'var(--cc-green)' }}
                >
                  {expired ? 'Expired' : new Date(a.expiresAt).toLocaleString()}
                </span>
              </div>
              <button
                className="btn-icon"
                style={{ width: 26, height: 26, fontSize: '0.7rem', color: 'var(--cc-red)' }}
                onClick={() => setEdited({ ...edited, shortTermAccess: (edited.shortTermAccess || []).filter(x => x.lampId !== a.lampId) })}
              >
                <i className="fas fa-xmark" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="modal-actions">
        <button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-cta" onClick={() => onSave(edited)}>
          <i className="fas fa-check" /> Save Permissions
        </button>
      </div>
    </Modal>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const AdminDashboard: React.FC<AdminDashboardProps> = ({ user, onLogout }) => {

  // ── Data state ─────────────────────────────────────────────────────────
  const [activeTab,  setActiveTab]  = useState<TabId>('devices');
  const [lamps,      setLamps]      = useState<Lamp[]>([]);
  const [users,      setUsers]      = useState<User[]>([]);
  const [devices,    setDevices]    = useState<Device[]>([]);
  const [auditLogs,  setAuditLogs]  = useState<AuditLog[]>([]);
  const [loading,    setLoading]    = useState(true);

  // ── Toast ──────────────────────────────────────────────────────────────
  const [toasts, setToasts] = useState<Toast[]>([]);
  const addToast = useCallback((message: string, type: 'success' | 'error') => {
    const id = Date.now();
    setToasts(p => [...p, { id, message, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 5000);
  }, []);

  // ── Confirm modal state ────────────────────────────────────────────────
  const [confirm, setConfirm] = useState<{ message: string; action: () => void } | null>(null);
  const askConfirm = (message: string, action: () => void) => setConfirm({ message, action });

  // ── Device modals ──────────────────────────────────────────────────────
  const [showAddDevice,  setShowAddDevice]  = useState(false);
  const [editingDevice,  setEditingDevice]  = useState<Device | null>(null);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null); // DeviceDetails drill-down
  const [newDeviceName,  setNewDeviceName]  = useState('');
  const [newDeviceIp,    setNewDeviceIp]    = useState('');
  const [newDeviceSecret,setNewDeviceSecret]= useState('');

  // ── Lamp modals ────────────────────────────────────────────────────────
  const [showAddLamp,    setShowAddLamp]    = useState(false);
  const [editingLamp,    setEditingLamp]    = useState<Lamp | null>(null);
  const [newLampName,    setNewLampName]    = useState('');
  const [newLampRoom,    setNewLampRoom]    = useState('');
  const [newLampPin,     setNewLampPin]     = useState<number | ''>('');
  const [newLampDeviceId,setNewLampDeviceId]= useState<number | ''>('');
  const [newLampType,    setNewLampType]    = useState('lamp');

  // ── User modals ────────────────────────────────────────────────────────
  const [showAddUser,    setShowAddUser]    = useState(false);
  const [editingUser,    setEditingUser]    = useState<User | null>(null);
  const [newUsername,    setNewUsername]    = useState('');
  const [newUserEmail,   setNewUserEmail]   = useState('');
  const [newUserPassword,setNewUserPassword]= useState('');
  const [showPw,         setShowPw]         = useState(false);
  const [newUserRole,    setNewUserRole]    = useState<'admin' | 'user' | 'guest'>('user');

  // ── Firmware modal ─────────────────────────────────────────────────────
  const [firmwareCode,   setFirmwareCode]   = useState('');
  const [copied, setCopied] = useState(false);
  const [showFirmware,   setShowFirmware]   = useState(false);

  // ── Data refresh ───────────────────────────────────────────────────────
  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const [l, u, d, a] = await Promise.all([
        mockApi.getLamps(),
        mockApi.getUsers(),
        mockApi.getDevices(),
        mockApi.getAuditLogs(user.tenantId || 1),
      ]);
      const tid = user.tenantId || 1;
      setLamps(l.filter(x => x.tenantId === tid || user.id === 1));
      setUsers(u.filter(x => x.tenantId === tid || user.id === 1));
      setDevices(d);
      setAuditLogs(a);
    } catch (err: any) {
      addToast(err.message || 'Failed to load system data', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, addToast]);

  // ── WebSocket ──────────────────────────────────────────────────────────
  const handleWsMessage = useCallback((data: any) => {
    if (data.type === 'lamp_state_update') {
      setLamps(cur => cur.map(l =>
        l.id === data.lampId
          ? { ...l, status: data.state, color: data.color, brightness: data.brightness }
          : l
      ));
    } else if (data.type === 'refresh_request') {
      refreshData();
    }
  }, [refreshData]);

  const token = localStorage.getItem('lumina_session_token');
  const { sendMessage } = useWebSocket(token, handleWsMessage);

  useEffect(() => {
    refreshData();
    addToast(`Welcome back, ${user.username}! ✦`, 'success');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Lamp handlers ──────────────────────────────────────────────────────
  const handleToggleLamp = async (id: number, state: boolean) => {
    const lamp = lamps.find(l => l.id === id);
    if (!lamp) return;
    try {
      const updated = { ...lamp, status: state };
      await mockApi.updateLamp(updated);
      setLamps(cur => cur.map(l => l.id === id ? updated : l));
      sendMessage({ type: 'lamp_state_update', lampId: id, state, color: lamp.color, brightness: lamp.brightness });
    } catch { addToast('Failed to toggle lamp', 'error'); }
  };

  const handleUpdateLamp = async (updatedLamp: Lamp) => {
    try {
      await mockApi.updateLamp(updatedLamp);
      setLamps(cur => cur.map(l => l.id === updatedLamp.id ? updatedLamp : l));
      addToast('Lamp updated', 'success');
      sendMessage({ type: 'lamp_state_update', lampId: updatedLamp.id, state: updatedLamp.status, color: updatedLamp.color, brightness: updatedLamp.brightness });
    } catch { addToast('Failed to update lamp', 'error'); }
  };

  const handleDeleteLamp = (id: number) =>
    askConfirm('Delete this accessory? This cannot be undone.', async () => {
      try {
        await mockApi.deleteLamp(id);
        setLamps(cur => cur.filter(l => l.id !== id));
        addToast('Accessory deleted', 'success');
      } catch { addToast('Failed to delete accessory', 'error'); }
    });

  const handleLockToggle = async (lamp: Lamp) => {
    try {
      const updated = { ...lamp, isLocked: !lamp.isLocked };
      await mockApi.updateLamp(updated);
      setLamps(cur => cur.map(l => l.id === lamp.id ? updated : l));
    } catch { addToast('Failed to update lock status', 'error'); }
  };

  const handleUpdateLampSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLamp) return;
    try {
      await mockApi.updateLamp(editingLamp);
      setEditingLamp(null);
      refreshData();
      addToast('Accessory updated', 'success');
    } catch { addToast('Failed to update accessory', 'error'); }
  };

  const handleAddLamp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLampDeviceId || !newLampPin) { addToast('Please select a device and pin', 'error'); return; }
    try {
      await mockApi.addLamp({ deviceId: Number(newLampDeviceId), pin: Number(newLampPin), name: newLampName, room: newLampRoom || 'Default Room', type: newLampType as any, status: false, isLocked: false, brightness: 100, color: '#ffffff', energyWatts: 0 }, user.tenantId);
      setShowAddLamp(false);
      setNewLampName(''); setNewLampRoom(''); setNewLampPin(''); setNewLampDeviceId(''); setNewLampType('lamp');
      refreshData();
      addToast('Accessory added', 'success');
    } catch { addToast('Failed to add accessory', 'error'); }
  };

  // ── Device handlers ────────────────────────────────────────────────────
  const handleAddDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await mockApi.addDevice({ name: newDeviceName, ip: newDeviceIp, secretKey: newDeviceSecret }, user.tenantId);
      setShowAddDevice(false);
      setNewDeviceName(''); setNewDeviceIp(''); setNewDeviceSecret('');
      refreshData();
      addToast('Device added', 'success');
    } catch { addToast('Failed to add device', 'error'); }
  };

  const handleUpdateDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDevice) return;
    try {
      await mockApi.updateDevice(editingDevice);
      setEditingDevice(null);
      refreshData();
      addToast('Device updated', 'success');
    } catch { addToast('Failed to update device', 'error'); }
  };

  const handleDeleteDevice = (id: number) =>
    askConfirm('Delete this device and all its accessories? This cannot be undone.', async () => {
      try {
        await mockApi.deleteDevice(id);
        setDevices(cur => cur.filter(d => d.id !== id));
        setLamps(cur => cur.filter(l => l.deviceId !== id));
        addToast('Device deleted', 'success');
      } catch { addToast('Failed to delete device', 'error'); }
    });

  // ── User handlers ──────────────────────────────────────────────────────
  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const newUser = await mockApi.addUser(newUsername, newUserEmail, newUserRole, newUserPassword, user.id);
      setShowAddUser(false);
      setNewUsername(''); setNewUserEmail(''); setNewUserPassword(''); setNewUserRole('user');
      refreshData();
      addToast(`User created! Password: ${newUser.password}`, 'success');
    } catch { addToast('Failed to create user', 'error'); }
  };

  const handleRoleChange = async (id: number, role: string) => {
    try {
      await mockApi.updateUserRole(id, role as any);
      setUsers(cur => cur.map(u => u.id === id ? { ...u, role: role as any } : u));
      addToast(`Role updated to ${role.toUpperCase()}`, 'success');
    } catch { addToast('Failed to update role', 'error'); }
  };

  const handleLockUser = async (id: number) => {
    await mockApi.lockUser(id, 60);
    refreshData();
    addToast('User locked for 1 hour', 'success');
  };

  const handleUnlockUser = async (id: number) => {
    await mockApi.unlockUser(id);
    refreshData();
    addToast('User unlocked', 'success');
  };

  const handleDeleteUser = (id: number) =>
    askConfirm('Delete this user? This cannot be undone.', async () => {
      try {
        await mockApi.deleteUser(id);
        setUsers(cur => cur.filter(u => u.id !== id));
        addToast('User deleted', 'success');
      } catch { addToast('Failed to delete user', 'error'); }
    });

  const handleSavePerms = async (updated: User) => {
    try {
      await mockApi.updateUser(updated);
      setUsers(cur => cur.map(u => u.id === updated.id ? updated : u));
      setEditingUser(null);
      addToast('Permissions updated', 'success');
    } catch { addToast('Failed to update permissions', 'error'); }
  };

  // ── Add button label ───────────────────────────────────────────────────
  const addLabel = { devices: 'Device', lamps: 'Accessory', users: 'User' };

  // ── Shared LampCard props (admin view) ────────────────────────────────
  const lampCardProps = {
    isAdmin: true,
    onToggle: handleToggleLamp,
    onUpdate: handleUpdateLamp,
    onFavoriteToggle: async (id: number) => {
      const l = lamps.find(x => x.id === id);
      if (l) handleUpdateLamp({ ...l, isFavorite: !l.isFavorite });
    },
    onOpenTimer: () => {},
    onOpenSchedule: () => {},
    onOpenHistory: () => {},
    onOpenInfo: () => {},
    onQuickTimer: () => {},
    onEditAdmin: setEditingLamp,
    onManageAccessAdmin: () => {},
  };

  // ─────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────
  return (
    <div className="admin-shell">

      {/* ── HEADER ──────────────────────────────────────────────────── */}
      <header className="admin-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '1.4rem' }}>🛡️</span>
          <span className="admin-title">Admin Console</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginLeft: 'auto' }}>
          {/* User pill */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div className="user-avatar" style={{ width: 30, height: 30, fontSize: '0.72rem' }}>
              {getInitials(user.username)}
            </div>
            <span className="label-caps" style={{ color: 'var(--cc-amber)', fontSize: '0.68rem' }}>
              {user.username}
            </span>
          </div>

          {/* Refresh */}
          <button
            className="btn-icon"
            onClick={refreshData}
            title="Refresh data"
            aria-label="Refresh data"
            style={{ width: 34, height: 34 }}
          >
            <i className={`fas fa-rotate-right${loading ? ' fa-spin' : ''}`} />
          </button>

          {/* Add button — context-aware */}
          {(['devices', 'lamps', 'users'] as TabId[]).includes(activeTab) && (
            <button
              className="btn-cta"
              style={{ padding: '0.45rem 1rem', fontSize: '0.82rem' }}
              onClick={() => {
                if (activeTab === 'devices') setShowAddDevice(true);
                if (activeTab === 'lamps')   setShowAddLamp(true);
                if (activeTab === 'users')   setShowAddUser(true);
              }}
            >
              <i className="fas fa-plus" />
              Add {addLabel[activeTab as keyof typeof addLabel]}
            </button>
          )}

          {/* Logout */}
          <button
            className="btn-danger"
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.78rem' }}
            onClick={onLogout}
          >
            <i className="fas fa-arrow-right-from-bracket" />
          </button>
        </div>
      </header>

      {/* ── STATS BAR ───────────────────────────────────────────────── */}
      <div style={{ padding: '1.25rem 1.5rem 0' }}>
        <AdminStats devices={devices} lamps={lamps} users={users} />
      </div>

      {/* ── TAB BAR ─────────────────────────────────────────────────── */}
      <div className="admin-tab-bar" role="tablist">
        {TABS.map(tab => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`admin-tab${activeTab === tab.id ? ' active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <i className={tab.icon} />
            <span className="admin-tab-label">{tab.label}</span>
            {tab.id === 'devices' && (
              <span className="admin-tab-count">{devices.length}</span>
            )}
            {tab.id === 'lamps' && (
              <span className="admin-tab-count">{lamps.length}</span>
            )}
            {tab.id === 'users' && (
              <span className="admin-tab-count">{users.length}</span>
            )}
            {tab.id === 'audit' && (
              <span className="admin-tab-count">{auditLogs.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* ── TAB CONTENT ─────────────────────────────────────────────── */}
      <div className="admin-content">
        {loading ? (
          <div className="loading-spinner" style={{ minHeight: 300 }}>
            <span className="cc-gem" style={{ fontSize: '1.6rem' }}>
              <i className="fas fa-gem" />
            </span>
            <span className="label-caps">Loading system data…</span>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              {activeTab === 'devices' && (
                selectedDevice ? (
                  <DeviceDetails
                    device={selectedDevice}
                    modules={lamps.filter(l => l.deviceId === selectedDevice.id)}
                    onBack={() => setSelectedDevice(null)}
                    onUpdateModule={async (mod) => {
                      await handleUpdateLamp(mod);
                      addToast('Module updated', 'success');
                    }}
                    onAddModule={async (mod) => {
                      await mockApi.addLamp(mod as any, user.tenantId);
                      refreshData();
                      addToast('Module added', 'success');
                    }}
                    onDeleteModule={(id) => handleDeleteLamp(id)}
                  />
                ) : (
                  <DevicesPanel
                    devices={devices}
                    lamps={lamps}
                    onEdit={setEditingDevice}
                    onDelete={handleDeleteDevice}
                    onFirmware={d => { setFirmwareCode(generateArduinoCode(d, lamps)); setShowFirmware(true); }}
                    onDeepDive={setSelectedDevice}
                  />
                )
              )}

              {activeTab === 'lamps' && (
                <div className="lamp-grid">
                  {lamps.map(lamp => (
                    <LampCard key={lamp.id} lamp={lamp} {...lampCardProps} />
                  ))}
                </div>
              )}

              {activeTab === 'users' && (
                <UsersPanel
                  users={users}
                  onRoleChange={handleRoleChange}
                  onLock={handleLockUser}
                  onUnlock={handleUnlockUser}
                  onDelete={handleDeleteUser}
                  onPermissions={setEditingUser}
                />
              )}

              {activeTab === 'analytics' && <AdminAnalyticsPanel />}
              {activeTab === 'requests'  && <RequestsPanel />}
              {activeTab === 'audit'     && <AuditPanel logs={auditLogs} />}
              {activeTab === 'scenes'    && (
                <ScenesPage tenantId={user.tenantId || 1} lamps={lamps} onRefresh={refreshData} />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {/* ── MODALS ────────────────────────────────────────────────────── */}
      <AnimatePresence>

        {/* Confirm */}
        {confirm && (
          <ConfirmModal
            key="confirm"
            message={confirm.message}
            onConfirm={() => { confirm.action(); setConfirm(null); }}
            onCancel={() => setConfirm(null)}
          />
        )}

        {/* Firmware viewer */}
        {showFirmware && (
          <Modal key="firmware" title="ESP32 Firmware Code" icon="fas fa-code" onClose={() => setShowFirmware(false)} wide>
            <pre className="firmware-code-block">{firmwareCode}</pre>
            <div className="modal-actions">
              <button className="btn-ghost" onClick={() => setShowFirmware(false)}>Close</button>
              <button
                className="btn-cta"
                onClick={() => {
                  navigator.clipboard.writeText(firmwareCode);
                  addToast('Code copied to clipboard ✦', 'success');
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                <i className={copied ? 'fas fa-check' : 'fas fa-copy'} /> {copied ? 'Copied!' : 'Copy to Clipboard'}
              </button>
            </div>
          </Modal>
        )}

        {/* Add device */}
        {showAddDevice && (
          <Modal key="add-device" title="Add New ESP32 Device" icon="fas fa-microchip" onClose={() => setShowAddDevice(false)}>
            <form onSubmit={handleAddDevice}>
              <FormField label="Device Name">
                <TextInput icon="fas fa-tag" placeholder="e.g. Living Room ESP" value={newDeviceName} onChange={e => setNewDeviceName(e.target.value)} required />
              </FormField>
              <FormField label="IP Address">
                <TextInput icon="fas fa-network-wired" placeholder="e.g. 192.168.1.100" value={newDeviceIp} onChange={e => setNewDeviceIp(e.target.value)} required />
              </FormField>
              <FormField label="Secret Key">
                <TextInput icon="fas fa-key" placeholder="Device secret key" value={newDeviceSecret} onChange={e => setNewDeviceSecret(e.target.value)} required />
              </FormField>
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setShowAddDevice(false)}>Cancel</button>
                <button type="submit" className="btn-cta"><i className="fas fa-plus" /> Create Device</button>
              </div>
            </form>
          </Modal>
        )}

        {/* Edit device */}
        {editingDevice && (
          <Modal key="edit-device" title="Edit Device" icon="fas fa-pen" onClose={() => setEditingDevice(null)}>
            <form onSubmit={handleUpdateDevice}>
              <FormField label="Device Name">
                <TextInput icon="fas fa-tag" value={editingDevice.name} onChange={e => setEditingDevice({ ...editingDevice, name: e.target.value })} required />
              </FormField>
              <FormField label="IP Address">
                <TextInput icon="fas fa-network-wired" value={editingDevice.ip} onChange={e => setEditingDevice({ ...editingDevice, ip: e.target.value })} required />
              </FormField>
              <FormField label="Secret Key">
                <TextInput icon="fas fa-key" value={editingDevice.secretKey} onChange={e => setEditingDevice({ ...editingDevice, secretKey: e.target.value })} required />
              </FormField>
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setEditingDevice(null)}>Cancel</button>
                <button type="submit" className="btn-cta"><i className="fas fa-check" /> Save Changes</button>
              </div>
            </form>
          </Modal>
        )}

        {/* Add lamp */}
        {showAddLamp && (
          <Modal key="add-lamp" title="Add New Accessory" icon="fas fa-lightbulb" onClose={() => setShowAddLamp(false)}>
            <form onSubmit={handleAddLamp}>
              <FormField label="Device">
                <SelectInput value={newLampDeviceId} onChange={e => setNewLampDeviceId(Number(e.target.value))} required>
                  <option value="" disabled>Select Device</option>
                  {devices.map(d => <option key={d.id} value={d.id}>{d.name} ({d.ip})</option>)}
                </SelectInput>
              </FormField>
              <FormField label="Type">
                <SelectInput value={newLampType} onChange={e => setNewLampType(e.target.value)}>
                  <option value="lamp">Lamp / Light</option>
                  <option value="fan">Fan</option>
                  <option value="sensor_motion">Motion Sensor</option>
                  <option value="sensor_temp">Temperature Sensor</option>
                  <option value="sensor_ldr">Light Sensor (LDR)</option>
                  <option value="sensor_sound">Sound Sensor</option>
                  <option value="sensor_proximity">Proximity Sensor</option>
                </SelectInput>
              </FormField>
              <FormField label="Name">
                <TextInput icon="fas fa-tag" placeholder="e.g. Kitchen Main" value={newLampName} onChange={e => setNewLampName(e.target.value)} required />
              </FormField>
              <FormField label="Room">
                <TextInput icon="fas fa-door-open" placeholder="e.g. Kitchen" value={newLampRoom} onChange={e => setNewLampRoom(e.target.value)} />
              </FormField>
              <FormField label="GPIO Pin">
                <TextInput icon="fas fa-plug" type="number" placeholder="e.g. 13" value={newLampPin} onChange={e => setNewLampPin(Number(e.target.value))} required />
              </FormField>
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setShowAddLamp(false)}>Cancel</button>
                <button type="submit" className="btn-cta"><i className="fas fa-plus" /> Create Accessory</button>
              </div>
            </form>
          </Modal>
        )}

        {/* Edit lamp */}
        {editingLamp && (
          <Modal key="edit-lamp" title="Edit Accessory" icon="fas fa-pen" onClose={() => setEditingLamp(null)}>
            <form onSubmit={handleUpdateLampSubmit}>
              <FormField label="Name">
                <TextInput icon="fas fa-tag" value={editingLamp.name} onChange={e => setEditingLamp({ ...editingLamp, name: e.target.value })} required />
              </FormField>
              <FormField label="Room">
                <TextInput icon="fas fa-door-open" value={editingLamp.room} onChange={e => setEditingLamp({ ...editingLamp, room: e.target.value })} required />
              </FormField>
              <FormField label="Type">
                <SelectInput value={editingLamp.type ?? 'lamp'} onChange={e => setEditingLamp({ ...editingLamp, type: e.target.value as any })}>
                  <option value="lamp">Lamp / Light</option>
                  <option value="fan">Fan</option>
                  <option value="sensor_motion">Motion Sensor</option>
                  <option value="sensor_temp">Temperature Sensor</option>
                  <option value="sensor_ldr">Light Sensor (LDR)</option>
                  <option value="sensor_sound">Sound Sensor</option>
                  <option value="sensor_proximity">Proximity Sensor</option>
                </SelectInput>
              </FormField>
              <FormField label="GPIO Pin">
                <TextInput icon="fas fa-plug" type="number" value={editingLamp.pin} onChange={e => setEditingLamp({ ...editingLamp, pin: parseInt(e.target.value) })} required />
              </FormField>
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setEditingLamp(null)}>Cancel</button>
                <button type="submit" className="btn-cta"><i className="fas fa-check" /> Save Changes</button>
              </div>
            </form>
          </Modal>
        )}

        {/* Add user */}
        {showAddUser && (
          <Modal key="add-user" title="Add New User" icon="fas fa-user-plus" onClose={() => setShowAddUser(false)}>
            <form onSubmit={handleAddUser}>
              <FormField label="Username">
                <TextInput icon="fas fa-user" placeholder="Username" value={newUsername} onChange={e => setNewUsername(e.target.value)} required />
              </FormField>
              <FormField label="Email">
                <TextInput icon="fas fa-envelope" type="email" placeholder="Email address" value={newUserEmail} onChange={e => setNewUserEmail(e.target.value)} required />
              </FormField>
              <FormField label="Password">
                <div className="cc-field" style={{ marginBottom: 0 }}>
                  <span className="cc-field-icon"><i className="fas fa-lock" /></span>
                  <input
                    className="cc-input"
                    type={showPw ? 'text' : 'password'}
                    placeholder="Leave blank for random"
                    value={newUserPassword}
                    onChange={e => setNewUserPassword(e.target.value)}
                  />
                  <button type="button" className="cc-eye" onClick={() => setShowPw(s => !s)}>
                    <i className={showPw ? 'fas fa-eye-slash' : 'fas fa-eye'} />
                  </button>
                </div>
              </FormField>
              <FormField label="Role">
                <SelectInput value={newUserRole} onChange={e => setNewUserRole(e.target.value as any)}>
                  <option value="user">Regular User</option>
                  <option value="admin">Administrator</option>
                  <option value="guest">Guest</option>
                </SelectInput>
              </FormField>
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setShowAddUser(false)}>Cancel</button>
                <button type="submit" className="btn-cta"><i className="fas fa-user-check" /> Create User</button>
              </div>
            </form>
          </Modal>
        )}

        {/* User permissions */}
        {editingUser && (
          <UserPermsModal
            key="user-perms"
            user={editingUser}
            lamps={lamps}
            devices={devices}
            onClose={() => setEditingUser(null)}
            onSave={handleSavePerms}
          />
        )}
      </AnimatePresence>

      {/* ── TOAST STACK ───────────────────────────────────────────────── */}
      <div className="toast-container" style={{ top: '1.5rem' }}>
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div
              key={t.id}
              className={`cc-toast ${t.type === 'success' ? 'success' : 'error'}`}
              initial={{ x: '110%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '110%', opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            >
              <div
                className="cc-toast-dot"
                style={{ background: t.type === 'success' ? 'var(--cc-green)' : 'var(--cc-red)' }}
              />
              <div className="cc-toast-body">
                <span className="cc-toast-msg">{t.message}</span>
              </div>
              <button
                className="cc-toast-close"
                onClick={() => setToasts(p => p.filter(x => x.id !== t.id))}
              >
                <i className="fas fa-xmark" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

    </div>
  );
};

export default AdminDashboard;
