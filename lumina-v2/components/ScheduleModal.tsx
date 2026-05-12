"use client";
// ScheduleModal.tsx — 5-step schedule wizard
// ChromaCore redesign: Action > Type > Time > Days > Review
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lamp } from '../types';

// ═══════════════════════════════════════════════════════════════════════════════
// ── ScheduleModal.tsx ──────────────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════════════
// ChromaCore-styled multi-step schedule wizard.
//
// Steps:
//   1. Action (Turn ON / Turn OFF)
//   2. Type   (Daily / Weekly / One-Time / Custom)
//   3. Time   (start time, optional end time)
//   4. Days   (weekly / custom only — day-of-week grid)
//   5. Review + Save
//
// All original step logic, validation, and onSave payload preserved exactly.
// ─────────────────────────────────────────────────────────────────────────────

interface ScheduleModalProps {
  lamp:    Lamp | null;
  isOpen:  boolean;
  onClose: () => void;
  onSave:  (lampId: number, schedule: any) => void;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const SCHEDULE_TYPES = [
  { id: 'daily',    icon: '🌅', label: 'Daily',    desc: 'Every day at the same time' },
  { id: 'weekly',   icon: '📆', label: 'Weekly',   desc: 'Specific days every week'    },
  { id: 'one-time', icon: '📌', label: 'One-Time', desc: 'A single specific time'       },
  { id: 'custom',   icon: '⚙️', label: 'Custom',   desc: 'Choose specific weekdays'     },
] as const;

const STEP_LABELS = ['Action', 'Type', 'Time', 'Days', 'Review'];

const ScheduleModal: React.FC<ScheduleModalProps> = ({
  lamp, isOpen, onClose, onSave,
}) => {
  const [step,      setStep]      = useState(1);
  const [action,    setAction]    = useState<'on' | 'off' | null>(null);
  const [type,      setType]      = useState<'daily' | 'weekly' | 'one-time' | 'custom' | null>(null);
  const [startTime, setStartTime] = useState('');
  const [endTime,   setEndTime]   = useState('');
  const [days,      setDays]      = useState<number[]>([]);
  const [name,      setName]      = useState('');

  // Reset on open
  useEffect(() => {
    if (isOpen && lamp) {
      setStep(1); setAction(null); setType(null);
      setStartTime(''); setEndTime(''); setDays([]); setName('');
    }
  }, [isOpen, lamp]);

  if (!isOpen || !lamp) return null;

  const toggleDay = (d: number) =>
    setDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);

  const handleNext = () => {
    if (step === 1 && !action) return;
    if (step === 2 && !type)   return;
    if (step === 3 && !startTime) return;
    if (step === 4 && days.length === 0 && (type === 'weekly' || type === 'custom')) return;

    if (step === 5) {
      onSave(lamp.id, {
        name: name || `Schedule for ${lamp.name}`,
        type, days, startTime, endTime, action,
        timezone: 'Africa/Kigali',
        enabled: true,
        nextRun: new Date().toISOString(),
      });
      return;
    }

    // Skip Days step for daily/one-time
    if (step === 3 && (type === 'daily' || type === 'one-time')) {
      setStep(5);
    } else {
      setStep(s => s + 1);
    }
  };

  const handleBack = () => {
    if (step === 5 && (type === 'daily' || type === 'one-time')) setStep(3);
    else setStep(s => Math.max(1, s - 1));
  };

  const canNext = (): boolean => {
    if (step === 1) return !!action;
    if (step === 2) return !!type;
    if (step === 3) return !!startTime;
    if (step === 4) return days.length > 0;
    return true;
  };

  // ── Step content ───────────────────────────────────────────────────────
  const renderStep = () => {
    if (step === 1) return (
      <div>
        <div className="modal-label" style={{ marginBottom: '0.75rem' }}>
          What should happen at the scheduled time?
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          {(['on', 'off'] as const).map(act => (
            <button
              key={act}
              onClick={() => setAction(act)}
              style={{
                padding: '1rem',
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
                cursor: 'pointer', transition: 'all 0.2s',
                fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.88rem',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem',
              }}
              aria-pressed={action === act}
            >
              <span style={{ fontSize: '1.5rem' }}>{act === 'on' ? '💡' : '🌑'}</span>
              Turn {act.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    );

    if (step === 2) return (
      <div>
        <div className="modal-label" style={{ marginBottom: '0.75rem' }}>
          How often should this schedule run?
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
          {SCHEDULE_TYPES.map(t => (
            <button
              key={t.id}
              onClick={() => setType(t.id as any)}
              style={{
                padding: '0.85rem',
                borderRadius: 'var(--radius-card)',
                border: `1px solid ${type === t.id ? 'rgba(99,102,241,0.5)' : 'var(--cc-border)'}`,
                background: type === t.id ? 'rgba(99,102,241,0.12)' : 'rgba(255,255,255,0.03)',
                color: type === t.id ? '#818cf8' : 'var(--text-secondary)',
                cursor: 'pointer', transition: 'all 0.2s',
                textAlign: 'left',
              }}
              aria-pressed={type === t.id}
            >
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.85rem', marginBottom: '0.2rem' }}>
                {t.icon} {t.label}
              </div>
              <div style={{ fontSize: '0.72rem', opacity: 0.6 }}>{t.desc}</div>
            </button>
          ))}
        </div>
      </div>
    );

    if (step === 3) return (
      <div>
        <div className="modal-form-row">
          <label className="modal-label">Start Time</label>
          <div className="cc-field" style={{ marginBottom: 0 }}>
            <span className="cc-field-icon"><i className="fas fa-clock" /></span>
            <input
              className="cc-input"
              type="time"
              value={startTime}
              onChange={e => setStartTime(e.target.value)}
              required
              autoFocus
            />
          </div>
        </div>
        <div className="modal-form-row">
          <label className="modal-label">
            End Time <span style={{ opacity: 0.5, fontSize: '0.75rem' }}>(optional — auto-turn off)</span>
          </label>
          <div className="cc-field" style={{ marginBottom: 0 }}>
            <span className="cc-field-icon"><i className="fas fa-clock" /></span>
            <input
              className="cc-input"
              type="time"
              value={endTime}
              onChange={e => setEndTime(e.target.value)}
            />
          </div>
        </div>
      </div>
    );

    if (step === 4) return (
      <div>
        <div className="modal-label" style={{ marginBottom: '0.75rem' }}>
          Select days of the week
        </div>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {DAY_NAMES.map((d, i) => (
            <button
              key={i}
              onClick={() => toggleDay(i)}
              className={`filter-pill${days.includes(i) ? ' active' : ''}`}
              style={{ minWidth: 48, justifyContent: 'center' }}
              aria-pressed={days.includes(i)}
            >
              {d}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
          <button
            className="btn-ghost"
            style={{ padding: '0.3rem 0.7rem', fontSize: '0.75rem' }}
            onClick={() => setDays([1,2,3,4,5])}
          >
            Weekdays
          </button>
          <button
            className="btn-ghost"
            style={{ padding: '0.3rem 0.7rem', fontSize: '0.75rem' }}
            onClick={() => setDays([0,6])}
          >
            Weekends
          </button>
          <button
            className="btn-ghost"
            style={{ padding: '0.3rem 0.7rem', fontSize: '0.75rem' }}
            onClick={() => setDays([0,1,2,3,4,5,6])}
          >
            Every Day
          </button>
        </div>
      </div>
    );

    if (step === 5) {
      const typeLabel = SCHEDULE_TYPES.find(t => t.id === type);
      return (
        <div>
          <div className="modal-label" style={{ marginBottom: '0.75rem' }}>Review & Name</div>

          {/* Name input */}
          <div className="modal-form-row">
            <label className="modal-label">Schedule Name (optional)</label>
            <div className="cc-field" style={{ marginBottom: 0 }}>
              <span className="cc-field-icon"><i className="fas fa-tag" /></span>
              <input
                className="cc-input"
                placeholder={`Schedule for ${lamp.name}`}
                value={name}
                onChange={e => setName(e.target.value)}
              />
            </div>
          </div>

          {/* Summary card */}
          <div
            className="glass-surface"
            style={{ padding: '1rem', marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}
          >
            {[
              { label: 'Accessory',   value: lamp.name                                    },
              { label: 'Action',      value: `Turn ${action?.toUpperCase()}`,             color: action === 'on' ? 'var(--cc-green)' : 'var(--cc-red)' },
              { label: 'Type',        value: typeLabel?.label ?? type ?? '—'              },
              { label: 'Start Time',  value: startTime                                    },
              endTime ? { label: 'End Time', value: endTime }                              : null,
              days.length > 0 ? { label: 'Days', value: days.map(d => DAY_NAMES[d]).join(', ') } : null,
              { label: 'Timezone',    value: 'Africa/Kigali'                              },
            ].filter(Boolean).map((row: any) => (
              <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <span className="label-caps" style={{ fontSize: '0.68rem' }}>{row.label}</span>
                <span
                  className="body-text"
                  style={{ fontSize: '0.82rem', fontWeight: 600, color: row.color ?? 'var(--cc-white)' }}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div
      className="modal-backdrop"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        className="modal-box"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* ── Header ──────────────────────────────────────────────── */}
        <div className="modal-header">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <span className="modal-title">
              <i className="fas fa-calendar-alt" style={{ color: '#818cf8', marginRight: '0.5rem' }} />
              Schedule — {lamp.name}
            </span>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <i className="fas fa-xmark" />
          </button>
        </div>

        {/* ── Step indicator ────────────────────────────────────── */}
        <div
          style={{
            display: 'flex',
            gap: '0',
            marginBottom: '1.5rem',
            background: 'rgba(255,255,255,0.04)',
            borderRadius: '99px',
            padding: '0.25rem',
            border: '1px solid var(--cc-border)',
          }}
        >
          {STEP_LABELS.map((label, i) => {
            const s = i + 1;
            const isActive    = step === s;
            const isCompleted = step > s;
            // Skip step 4 for daily/one-time
            const isSkipped = s === 4 && (type === 'daily' || type === 'one-time') && step === 5;

            return (
              <div
                key={s}
                style={{
                  flex: 1,
                  padding: '0.35rem',
                  borderRadius: '99px',
                  textAlign: 'center',
                  background: isActive
                    ? 'linear-gradient(110deg, #00cc66, #ffaa33, #ff4d4d)'
                    : isCompleted
                    ? 'rgba(0,255,127,0.12)'
                    : 'transparent',
                  transition: 'all 0.25s',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 0,
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: isActive ? '0.68rem' : '0.62rem',
                    fontWeight: 700,
                    color: isActive ? '#000' : isCompleted ? 'var(--cc-green)' : 'var(--text-muted)',
                    display: 'block',
                  }}
                >
                  {isCompleted && !isSkipped ? '✓' : s}
                </span>
                <span
                  style={{
                    fontSize: '0.58rem',
                    fontFamily: 'var(--font-display)',
                    color: isActive ? '#000' : isCompleted ? 'var(--cc-green)' : 'var(--text-muted)',
                    opacity: isActive ? 1 : 0.7,
                  }}
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>

        {/* ── Step content ──────────────────────────────────────── */}
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.22 }}
          >
            {renderStep()}
          </motion.div>
        </AnimatePresence>

        {/* ── Navigation ────────────────────────────────────────── */}
        <div className="modal-actions" style={{ marginTop: '1.5rem' }}>
          {step > 1 ? (
            <button className="btn-ghost" onClick={handleBack}>
              <i className="fas fa-arrow-left" /> Back
            </button>
          ) : (
            <button className="btn-ghost" onClick={onClose}>Cancel</button>
          )}

          <button
            className="btn-cta"
            onClick={handleNext}
            disabled={!canNext()}
          >
            {step === 5 ? (
              <><i className="fas fa-check" /> Save Schedule</>
            ) : (
              <>Next <i className="fas fa-arrow-right" /></>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default ScheduleModal;
