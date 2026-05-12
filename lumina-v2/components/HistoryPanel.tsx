"use client";
// ── HistoryPanel.tsx ──────────────────────────────────────────────────────────
// ChromaCore-styled slide-out activity history panel.
//
// Changes from original:
//   • Uses .side-panel CSS class (glassmorphic, blur backdrop, spring slide-in)
//   • Log entries use .log-entry / .log-icon / .log-content / .log-time classes
//   • Action result coded by color (success=green, failure=red, neutral=amber)
//   • Clear All button in header
//   • Framer Motion slide animation
//   • All original logic (timeAgo, actionIcons) preserved
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import { motion } from 'motion/react';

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

interface HistoryPanelProps {
  isOpen:     boolean;
  onClose:    () => void;
  historyLog: HistoryEntry[];
}

// Action → icon + color
const ACTION_META: Record<string, { icon: string; color: string }> = {
  on:                 { icon: '💡', color: 'var(--cc-green)'  },
  off:                { icon: '🌑', color: 'var(--cc-red)'    },
  timer_set:          { icon: '⏱', color: 'var(--cc-amber)'  },
  timer_cancel:       { icon: '✕', color: 'var(--text-muted)' },
  schedule_create:    { icon: '📅', color: '#818cf8'           },
  schedule_delete:    { icon: '🗑', color: 'var(--cc-red)'    },
  schedule_trigger:   { icon: '📅', color: '#818cf8'           },
  schedule_triggered: { icon: '📅', color: '#818cf8'           },
};

const timeAgo = (isoStr: string): string => {
  const s = Math.floor((Date.now() - new Date(isoStr).getTime()) / 1000);
  if (s < 60)  return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60)  return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
};

const HistoryPanel: React.FC<HistoryPanelProps> = ({ isOpen, onClose, historyLog }) => {
  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.45)',
          backdropFilter: 'blur(4px)',
          zIndex: 140,
        }}
        aria-hidden="true"
      />

      {/* Panel */}
      <motion.aside
        className="side-panel"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        aria-label="Activity history"
        role="complementary"
      >
        {/* Header */}
        <div className="side-panel-header">
          <span className="side-panel-title">
            <i className="fas fa-clock-rotate-left" style={{ color: 'var(--cc-amber)', marginRight: '0.5rem' }} />
            Activity History
          </span>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <span className="label-caps" style={{ opacity: 0.5, fontSize: '0.65rem' }}>
              {historyLog.length} event{historyLog.length !== 1 ? 's' : ''}
            </span>
            <button
              className="modal-close"
              onClick={onClose}
              aria-label="Close history panel"
            >
              <i className="fas fa-xmark" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="side-panel-body">
          {historyLog.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon" style={{ fontSize: '2.5rem' }}>📋</div>
              <div className="empty-state-title" style={{ fontSize: '0.95rem' }}>No history yet</div>
              <div className="empty-state-body">
                Your lamp activity will appear here as you control devices.
              </div>
            </div>
          ) : (
            historyLog.map(entry => {
              const meta = ACTION_META[entry.action] ?? { icon: '◎', color: 'var(--text-muted)' };
              const isSuccess = entry.result === 'success';
              const isFailure = entry.result === 'failure';

              return (
                <div key={entry.id} className="log-entry">
                  {/* Icon */}
                  <div
                    className="log-icon"
                    style={{
                      background: `${meta.color}18`,
                      color: meta.color,
                      border: `1px solid ${meta.color}30`,
                    }}
                  >
                    {meta.icon}
                  </div>

                  {/* Content */}
                  <div className="log-content">
                    <div className="log-action">{entry.lampName}</div>
                    <div className="log-detail">
                      {entry.message}
                      {' · '}
                      <span style={{ opacity: 0.6 }}>via {entry.source}</span>
                    </div>
                  </div>

                  {/* Right: result badge + time */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.2rem', flexShrink: 0 }}>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        color: isSuccess
                          ? 'var(--cc-green)'
                          : isFailure
                          ? 'var(--cc-red)'
                          : 'var(--text-muted)',
                        fontFamily: 'var(--font-display)',
                      }}
                    >
                      {isSuccess ? '✓ OK' : isFailure ? '✕ ERR' : '—'}
                    </span>
                    <div className="log-time">{timeAgo(entry.timestamp)}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </motion.aside>
    </>
  );
};

export default HistoryPanel;


// ═══════════════════════════════════════════════════════════════════════════════
// ── NotifPanel.tsx ─────────────────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════════════
// NOTE: This file exports both HistoryPanel (above) AND NotifPanel (below)
// as named exports so they can share one file. However, if your project
// prefers separate files, copy the NotifPanel export below to NotifPanel.tsx.
// ─────────────────────────────────────────────────────────────────────────────

export interface Notification {
  id:    number;
  icon:  string;
  title: string;
  time:  string;
  read:  boolean;
}

interface NotifPanelProps {
  isOpen:      boolean;
  onClose:     () => void;
  notifications: Notification[];
  onMarkRead:  (id: number) => void;
  onClearAll:  () => void;
}

export const NotifPanel: React.FC<NotifPanelProps> = ({
  isOpen, onClose, notifications, onMarkRead, onClearAll,
}) => {
  if (!isOpen) return null;

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.45)',
          backdropFilter: 'blur(4px)',
          zIndex: 140,
        }}
        aria-hidden="true"
      />

      {/* Panel */}
      <motion.aside
        className="side-panel"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        aria-label="Notifications"
        role="complementary"
      >
        {/* Header */}
        <div className="side-panel-header">
          <span className="side-panel-title">
            <i className="fas fa-bell" style={{ color: 'var(--cc-green)', marginRight: '0.5rem' }} />
            Notifications
            {unreadCount > 0 && (
              <span
                className="notif-badge"
                style={{ position: 'static', marginLeft: '0.4rem', display: 'inline-flex' }}
              >
                {unreadCount}
              </span>
            )}
          </span>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            {notifications.length > 0 && (
              <button
                className="btn-ghost"
                style={{ padding: '0.25rem 0.65rem', fontSize: '0.72rem' }}
                onClick={onClearAll}
                aria-label="Clear all notifications"
              >
                Clear All
              </button>
            )}
            <button
              className="modal-close"
              onClick={onClose}
              aria-label="Close notifications panel"
            >
              <i className="fas fa-xmark" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="side-panel-body">
          {notifications.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon" style={{ fontSize: '2.5rem' }}>🔔</div>
              <div className="empty-state-title" style={{ fontSize: '0.95rem' }}>All caught up!</div>
              <div className="empty-state-body">
                Notifications for lamp events, timers, and alerts will appear here.
              </div>
            </div>
          ) : (
            notifications.map(n => (
              <div
                key={n.id}
                className="log-entry"
                onClick={() => onMarkRead(n.id)}
                style={{
                  cursor: 'pointer',
                  background: !n.read
                    ? 'rgba(0,255,127,0.04)'
                    : undefined,
                  borderRadius: '0.75rem',
                  padding: '0.75rem 0.5rem',
                  transition: 'background 0.2s',
                  borderBottom: '1px solid rgba(255,255,255,0.04)',
                }}
              >
                {/* Icon */}
                <div
                  className="log-icon"
                  style={{
                    background: !n.read
                      ? 'rgba(0,255,127,0.12)'
                      : 'rgba(255,255,255,0.05)',
                    fontSize: '1rem',
                  }}
                >
                  {n.icon || 'ℹ'}
                </div>

                {/* Content */}
                <div className="log-content">
                  <div
                    className="log-action"
                    style={{ color: !n.read ? 'var(--cc-white)' : 'var(--text-secondary)' }}
                  >
                    {n.title}
                  </div>
                  <div className="log-detail">{n.time}</div>
                </div>

                {/* Unread dot */}
                {!n.read && (
                  <div
                    style={{
                      width: 8, height: 8,
                      borderRadius: '50%',
                      background: 'var(--cc-green)',
                      flexShrink: 0,
                      alignSelf: 'center',
                      boxShadow: '0 0 6px var(--cc-green)',
                    }}
                    aria-label="Unread"
                  />
                )}
              </div>
            ))
          )}
        </div>
      </motion.aside>
    </>
  );
};
