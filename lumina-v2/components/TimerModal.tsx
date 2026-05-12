"use client";
// ── TimerModal.tsx ────────────────────────────────────────────────────────────
// ChromaCore-styled timer modal.
//
// Changes from original:
//   • Uses modal-backdrop + modal-box pattern from index.css
//   • ON/OFF action cards styled as ChromaCore glass cards
//   • Duration presets as filter-pill style buttons
//   • Active timer shown as timer-countdown badge in header
//   • Confirmation preview pill below presets
//   • Framer Motion scale-in entrance
//   • All original logic preserved (handleSave, formatCountdown, useEffect reset)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lamp } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────
interface TimerModalProps {
  lamp:          Lamp | null;
  isOpen:        boolean;
  onClose:       () => void;
  onSave:        (lampId: number, action: 'on' | 'off', minutes: number) => void;
  onCancelTimer: (lampId: number) => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────
const formatCountdown = (expiresAt: string): string => {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return '0:00';
  const total = Math.floor(diff / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  return `${m}:${String(s).padStart(2,'0')}`;
};

// Preset durations (minutes)
const PRESETS = [
  { label: '5 min',  value: 5   },
  { label: '15 min', value: 15  },
  { label: '30 min', value: 30  },
  { label: '1 hr',   value: 60  },
  { label: '2 hrs',  value: 120 },
] as const;

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const TimerModal: React.FC<TimerModalProps> = ({
  lamp, isOpen, onClose, onSave, onCancelTimer,
}) => {
  const [action,    setAction]    = useState<'on' | 'off' | null>(null);
  const [minutes,   setMinutes]   = useState<number | null>(null);
  const [isCustom,  setIsCustom]  = useState(false);
  const [customVal, setCustomVal] = useState('');

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen && lamp) {
      setAction(lamp.state === 'on' ? 'off' : 'on');
      setMinutes(null);
      setIsCustom(false);
      setCustomVal('');
    }
  }, [isOpen, lamp]);

  if (!isOpen || !lamp) return null;

  const handleSave = () => {
    if (action && minutes && minutes > 0) onSave(lamp.id, action, minutes);
  };

  const canSave = !!(action && minutes && minutes > 0);

  // Compute activation time string
  const activationTime = minutes
    ? new Date(Date.now() + minutes * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div
      className="modal-backdrop"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        className="modal-box narrow"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* ── Header ──────────────────────────────────────────────── */}
        <div className="modal-header">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <span className="modal-title">
              <i className="fas fa-stopwatch" style={{ color: 'var(--cc-amber)', marginRight: '0.5rem' }} />
              Timer
            </span>
            <span className="body-text" style={{ fontSize: '0.75rem' }}>
              {lamp.name}
              <span className="room-badge" style={{ marginLeft: '0.5rem' }}>{lamp.room}</span>
            </span>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <i className="fas fa-xmark" />
          </button>
        </div>

        {/* ── Active timer banner ───────────────────────────────── */}
        {lamp.activeTimer && (
          <div
            className="timer-countdown"
            style={{
              margin: '0 0 1.25rem',
              padding: '0.65rem 1rem',
              borderRadius: '0.85rem',
              justifyContent: 'space-between',
              width: '100%',
            }}
          >
            <span>
              <i className="fas fa-stopwatch" style={{ marginRight: '0.35rem' }} />
              Active timer — will turn{' '}
              <strong style={{ color: lamp.activeTimer.action === 'on' ? 'var(--cc-green)' : 'var(--cc-red)' }}>
                {lamp.activeTimer.action.toUpperCase()}
              </strong>
            </span>
            <strong>{formatCountdown(lamp.activeTimer.expiresAt)}</strong>
          </div>
        )}

        {/* ── Action cards ──────────────────────────────────────── */}
        <div className="modal-form-row">
          <label className="modal-label">Action</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
            {(['on', 'off'] as const).map(act => (
              <button
                key={act}
                onClick={() => setAction(act)}
                style={{
                  padding: '0.85rem',
                  borderRadius: 'var(--radius-card)',
                  border: `1px solid ${action === act
                    ? (act === 'on' ? 'rgba(0,255,127,0.5)' : 'rgba(255,69,96,0.5)')
                    : 'var(--cc-border)'}`,
                  background: action === act
                    ? (act === 'on' ? 'rgba(0,255,127,0.1)' : 'rgba(255,69,96,0.1)')
                    : 'rgba(255,255,255,0.03)',
                  color: action === act
                    ? (act === 'on' ? 'var(--cc-green)' : 'var(--cc-red)')
                    : 'var(--text-secondary)',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
                aria-pressed={action === act}
              >
                <span style={{ fontSize: '1.4rem' }}>{act === 'on' ? '💡' : '🌑'}</span>
                Turn {act.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* ── Duration presets ──────────────────────────────────── */}
        <div className="modal-form-row">
          <label className="modal-label">Duration</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {PRESETS.map(p => (
              <button
                key={p.value}
                className={`filter-pill${minutes === p.value && !isCustom ? ' active' : ''}`}
                onClick={() => { setMinutes(p.value); setIsCustom(false); setCustomVal(''); }}
                aria-pressed={minutes === p.value && !isCustom}
              >
                {p.label}
              </button>
            ))}
            <button
              className={`filter-pill${isCustom ? ' active' : ''}`}
              onClick={() => { setIsCustom(true); setMinutes(null); }}
              aria-pressed={isCustom}
            >
              Custom
            </button>
          </div>
        </div>

        {/* ── Custom input ───────────────────────────────────────── */}
        <AnimatePresence>
          {isCustom && (
            <motion.div
              className="modal-form-row"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              style={{ overflow: 'hidden' }}
            >
              <label className="modal-label">Custom Duration (minutes)</label>
              <div className="cc-field" style={{ marginBottom: 0 }}>
                <span className="cc-field-icon"><i className="fas fa-clock" /></span>
                <input
                  className="cc-input"
                  type="number"
                  min="1"
                  max="1440"
                  placeholder="e.g. 45"
                  value={customVal}
                  onChange={e => {
                    setCustomVal(e.target.value);
                    setMinutes(parseInt(e.target.value) || null);
                  }}
                  autoFocus
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Confirmation preview ──────────────────────────────── */}
        <AnimatePresence>
          {canSave && activationTime && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              style={{
                background: 'rgba(0,255,127,0.06)',
                border: '1px solid rgba(0,255,127,0.2)',
                borderRadius: '0.75rem',
                padding: '0.75rem 1rem',
                marginBottom: '1rem',
                textAlign: 'center',
                fontFamily: 'var(--font-display)',
                fontSize: '0.82rem',
                color: 'var(--text-secondary)',
              }}
            >
              Lamp will turn{' '}
              <strong style={{ color: action === 'on' ? 'var(--cc-green)' : 'var(--cc-red)' }}>
                {action?.toUpperCase()}
              </strong>
              {' '}at{' '}
              <strong style={{ color: 'var(--cc-white)' }}>{activationTime}</strong>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Footer actions ────────────────────────────────────── */}
        <div className="modal-actions">
          {lamp.activeTimer && (
            <button
              className="btn-danger"
              style={{ padding: '0.5rem 0.9rem', fontSize: '0.8rem' }}
              onClick={() => onCancelTimer(lamp.id)}
            >
              <i className="fas fa-xmark" /> Cancel Timer
            </button>
          )}
          <button className="btn-ghost" onClick={onClose}>Close</button>
          <button
            className="btn-cta"
            disabled={!canSave}
            onClick={handleSave}
          >
            <i className="fas fa-check" /> Set Timer
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default TimerModal;
