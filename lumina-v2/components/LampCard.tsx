"use client";
// ── LampCard.tsx ──────────────────────────────────────────────────────────────
// ChromaCore-redesigned smart accessory control card.
//
// Design highlights:
//   • ON state — card border + ambient shadow glow in lamp's current color
//   • Toggle button — shimmer gradient (ON) / ghost outline (OFF) / amber pending
//   • Sensor variant — large value display with animated unit badge
//   • RGB color swatches — 6 presets + hex input
//   • Brightness slider — custom .cc-slider with live gradient fill track
//   • Timer countdown pill — live mm:ss with amber pulse
//   • Admin actions — pencil + key icons fade in on card hover
//   • Framer Motion — enter/exit animations + layout transitions
//   • React.memo — prevents unnecessary re-renders on parent state changes
//
// Props: identical to previous LampCard — fully backwards compatible.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect, useCallback, useRef, memo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lamp } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────
interface LampCardProps {
  lamp:                  Lamp;
  isAdmin:               boolean;
  onToggle:              (id: number, newState: boolean) => void;
  onUpdate:              (lamp: Lamp) => void;
  onFavoriteToggle:      (id: number) => void;
  onOpenTimer:           (id: number) => void;
  onOpenSchedule:        (id: number) => void;
  onOpenHistory:         (id: number) => void;
  onOpenInfo:            (id: number) => void;
  onQuickTimer:          (id: number, minutes: number) => void;
  onEditAdmin?:          (lamp: Lamp) => void;
  onManageAccessAdmin?:  (lamp: Lamp) => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// Preset color swatches for RGB lamps
const COLOR_PRESETS = [
  { hex: '#f8f8ff', label: 'Cool White'  },
  { hex: '#ffe9b0', label: 'Warm White'  },
  { hex: '#00ff7f', label: 'Lime Green'  },
  { hex: '#818cf8', label: 'Indigo'      },
  { hex: '#ff4560', label: 'Coral Red'   },
  { hex: '#ffb020', label: 'Amber'       },
] as const;

// Quick timer buttons (minutes)
const QUICK_TIMERS = [5, 15, 30, 60] as const;

// ─────────────────────────────────────────────────────────────────────────────
// PURE HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/** Human-readable state label with icon */
const STATE_LABELS: Record<string, string> = {
  'on':      '✦ Glowing',
  'off':     '◌ Standby',
  'req-on':  '⟳ Turning On…',
  'req-off': '⟳ Turning Off…',
};

/** Main toggle button label — keeps spinner for pending states */
const getToggleLabel = (state: string): React.ReactNode => {
  const isPending = state.startsWith('req-');
  const spinner = isPending
    ? <span className="btn-spinner" aria-hidden="true" />
    : null;
  switch (state) {
    case 'on':      return <>{spinner}ON — Tap to turn OFF</>;
    case 'off':     return <>{spinner}Tap to turn ON</>;
    case 'req-on':  return <>{spinner}Turning on…</>;
    case 'req-off': return <>{spinner}Turning off…</>;
    default:        return <>{state}</>;
  }
};

/** Emoji icon per accessory type */
const getTypeIcon = (type: Lamp['type']): string => {
  const map: Record<string, string> = {
    fan:              '❄️',
    sensor_motion:    '🏃',
    sensor_temp:      '🌡️',
    sensor_ldr:       '☀️',
    sensor_sound:     '👂',
    sensor_proximity: '📏',
  };
  return map[type ?? ''] ?? '💡';
};

/** e.g. "2m ago", "1h ago" */
const timeAgo = (isoStr: string): string => {
  const s = Math.floor((Date.now() - new Date(isoStr).getTime()) / 1000);
  if (s < 60)  return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60)  return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
};

/** mm:ss or h:mm:ss countdown */
const formatCountdown = (expiresAt: string): string => {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return '0:00';
  const total = Math.floor(diff / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
};

/**
 * Build the ambient glow box-shadow from a hex color.
 * Used for the ON-state card glow effect.
 */
const buildColorGlow = (hex: string): string => {
  // Parse hex → rgb for the shadow rgba values
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return [
    `0 40px 70px -15px rgba(0,0,0,0.7)`,               // base card shadow
    `0 0 0 1px rgba(255,255,240,0.07) inset`,           // inner border shimmer
    `0 0 24px rgba(${r},${g},${b},0.45)`,               // color glow near
    `0 0 60px rgba(${r},${g},${b},0.20)`,               // color glow far
  ].join(', ');
};

// ─────────────────────────────────────────────────────────────────────────────
// FRAMER MOTION VARIANTS
// ─────────────────────────────────────────────────────────────────────────────
const cardVariants = {
  hidden: { opacity: 0, y: 24, scale: 0.97 },
  visible: {
    opacity: 1, y: 0, scale: 1,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
  },
  exit: {
    opacity: 0, scale: 0.94, y: 10,
    transition: { duration: 0.25, ease: 'easeIn' },
  },
};

const overlayVariants = {
  hidden:  { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.3 } },
  exit:    { opacity: 0, transition: { duration: 0.2 } },
};

// ─────────────────────────────────────────────────────────────────────────────
// BRIGHTNESS SLIDER with gradient fill
// ─────────────────────────────────────────────────────────────────────────────
interface BrightnessSliderProps {
  value:    number;
  onChange: (v: number) => void;
  color?:   string;
}

const BrightnessSlider: React.FC<BrightnessSliderProps> = ({ value, onChange, color }) => {
  // Gradient fill shows progress — matches the lamp's current color
  const fillColor = color && color !== '#000000' ? color : 'var(--cc-amber)';
  const trackStyle: React.CSSProperties = {
    background: `linear-gradient(to right, ${fillColor} 0%, ${fillColor} ${value}%, rgba(255,255,255,0.1) ${value}%, rgba(255,255,255,0.1) 100%)`,
  };

  return (
    <div className="lamp-brightness-row">
      {/* Sun icon */}
      <span style={{ fontSize: '0.85rem', flexShrink: 0 }}>☀</span>

      {/* Styled range input */}
      <input
        type="range"
        className="cc-slider"
        style={trackStyle}
        min="0"
        max="100"
        value={value}
        onChange={e => onChange(parseInt(e.target.value))}
        aria-label={`Brightness ${value}%`}
      />

      {/* Percentage label */}
      <span
        className="lamp-brightness-label"
        style={{ color: fillColor, minWidth: 34, textAlign: 'right' }}
      >
        {value}%
      </span>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// COLOR ROW component
// ─────────────────────────────────────────────────────────────────────────────
interface ColorRowProps {
  color:    string;
  onChange: (hex: string) => void;
}

const ColorRow: React.FC<ColorRowProps> = ({ color, onChange }) => {
  const [inputVal, setInputVal] = useState(color);

  // Sync input with prop when parent updates it
  useEffect(() => { setInputVal(color); }, [color]);

  const handleHexInput = (raw: string) => {
    setInputVal(raw);
    // Only commit valid hex colors
    if (/^#[0-9A-Fa-f]{6}$/.test(raw)) onChange(raw);
  };

  return (
    <div className="lamp-color-row">
      {COLOR_PRESETS.map(({ hex, label }) => (
        <div
          key={hex}
          className={`color-swatch${color === hex ? ' active' : ''}`}
          style={{
            background: hex,
            boxShadow: color === hex ? `0 0 8px ${hex}80` : undefined,
          }}
          title={label}
          role="button"
          aria-label={`Set color to ${label}`}
          onClick={() => onChange(hex)}
        />
      ))}

      {/* Hex input */}
      <input
        type="text"
        className="color-hex-input"
        value={inputVal}
        maxLength={7}
        placeholder="#rrggbb"
        onChange={e => handleHexInput(e.target.value)}
        aria-label="Custom hex color"
        spellCheck={false}
      />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// SENSOR DISPLAY variant
// ─────────────────────────────────────────────────────────────────────────────
const SensorDisplay: React.FC<{ lamp: Lamp }> = ({ lamp }) => (
  <div className="sensor-value-display">
    <div className="sensor-value-big">
      {lamp.sensorValue !== undefined && lamp.sensorValue !== null
        ? lamp.sensorValue
        : '—'}
    </div>
    {lamp.sensorUnit && (
      <div className="sensor-unit-badge">{lamp.sensorUnit}</div>
    )}
    <div
      className="label-caps"
      style={{ marginTop: '0.5rem', fontSize: '0.65rem' }}
    >
      Current Reading
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT (wrapped with React.memo)
// ─────────────────────────────────────────────────────────────────────────────
const LampCard: React.FC<LampCardProps> = memo(({
  lamp,
  isAdmin,
  onToggle,
  onUpdate,
  onFavoriteToggle,
  onOpenTimer,
  onOpenSchedule,
  onOpenHistory,
  onOpenInfo,
  onQuickTimer,
  onEditAdmin,
  onManageAccessAdmin,
}) => {

  // ── Derived state ────────────────────────────────────────────────────────
  const st        = lamp.state;
  const isPending = st.startsWith('req-');
  const isSensor  = lamp.type?.startsWith('sensor_') ?? false;
  const isOn      = st === 'on';

  // ── Live-updating strings (1s interval) ──────────────────────────────────
  const [countdown,  setCountdown]  = useState(() =>
    lamp.activeTimer ? formatCountdown(lamp.activeTimer.expiresAt) : '');
  const [timeAgoStr, setTimeAgoStr] = useState(() => timeAgo(lamp.lastUpdate));

  useEffect(() => {
    const tick = () => {
      if (lamp.activeTimer) setCountdown(formatCountdown(lamp.activeTimer.expiresAt));
      setTimeAgoStr(timeAgo(lamp.lastUpdate));
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lamp.activeTimer, lamp.lastUpdate]);

  // ── Handlers (useCallback — stable refs for React.memo) ──────────────────
  const handleToggle = useCallback(() => {
    if (!lamp.permissions.canToggle || isPending) return;
    onToggle(lamp.id, !lamp.status);
  }, [lamp.permissions.canToggle, isPending, lamp.id, lamp.status, onToggle]);

  const handleBrightness = useCallback((v: number) => {
    onUpdate({ ...lamp, brightness: v });
  }, [lamp, onUpdate]);

  const handleColor = useCallback((hex: string) => {
    onUpdate({ ...lamp, color: hex });
  }, [lamp, onUpdate]);

  const handleFavorite = useCallback(() => {
    if (lamp.permissions.canFavorite) onFavoriteToggle(lamp.id);
  }, [lamp.permissions.canFavorite, lamp.id, onFavoriteToggle]);

  // ── Card box-shadow: normal or colored glow ───────────────────────────────
  const cardShadow = isOn && lamp.color && lamp.color !== '#000000'
    ? buildColorGlow(lamp.color)
    : undefined;

  // ── Card border color (state-aware) ───────────────────────────────────────
  const cardBorderColor = isOn
    ? (lamp.color && lamp.color !== '#000000'
       ? `${lamp.color}55`          // semi-transparent lamp color
       : 'rgba(0,255,127,0.35)')    // default green if no color set
    : isPending
    ? 'rgba(255,176,32,0.35)'
    : undefined;

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <motion.div
      layout
      variants={cardVariants as any}
      initial="hidden"
      animate="visible"
      exit="exit"
      className={[
        'lamp-card',
        `state-${st}`,
        lamp.isLocked ? 'locked' : '',
        !lamp.deviceOnline ? 'device-offline' : '',
      ].filter(Boolean).join(' ')}
      style={{
        // Override border color and shadow dynamically based on state + color
        borderColor: cardBorderColor,
        boxShadow:   cardShadow,
        position:    'relative',
      }}
      aria-label={`${lamp.name} — ${STATE_LABELS[st] ?? st}`}
    >

      {/* ── Offline overlay ─────────────────────────────────────────────── */}
      <AnimatePresence>
        {!lamp.deviceOnline && (
          <motion.div
            key="offline-overlay"
            variants={overlayVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{
              position: 'absolute',
              inset:    0,
              borderRadius: 'inherit',
              background: 'rgba(4,5,9,0.82)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              zIndex: 10,
              pointerEvents: 'none',
            }}
          >
            <span style={{ fontSize: '2rem', opacity: 0.6 }}>📡</span>
            <span
              className="label-caps"
              style={{ color: 'var(--cc-red)', letterSpacing: '0.12em' }}
            >
              Device Offline
            </span>
            <span
              className="body-text"
              style={{ fontSize: '0.72rem', textAlign: 'center', opacity: 0.5 }}
            >
              Commands unavailable
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── HEADER ──────────────────────────────────────────────────────── */}
      <div className="lamp-card-header">

        {/* Left: type icon */}
        <div className="lamp-card-icon" aria-hidden="true">
          {getTypeIcon(lamp.type)}
        </div>

        {/* Center: name + room */}
        <div className="lamp-card-meta">
          <div className="lamp-card-name">
            {/* Lock indicator */}
            {lamp.isLocked && (
              <span
                title="Admin locked — only admin can control"
                style={{
                  fontSize: '0.75rem',
                  marginRight: '0.3rem',
                  color: 'var(--cc-amber)',
                }}
                aria-label="Locked by admin"
              >🔒</span>
            )}
            {lamp.name}
          </div>
          <div className="lamp-card-room">
            <span className="status-dot" style={{
              background: lamp.deviceOnline ? 'var(--cc-green)' : 'var(--cc-red)',
              animation: lamp.deviceOnline ? 'cc-pulse-dot 2s ease infinite' : 'none',
            }} />
            {' '}{lamp.room}
          </div>
        </div>

        {/* Right: favorite star + state badge */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.35rem', flexShrink: 0 }}>

          {/* Favorite star */}
          {lamp.permissions.canFavorite && (
            <button
              onClick={handleFavorite}
              aria-label={lamp.isFavorite ? 'Remove favourite' : 'Add to favourites'}
              title={lamp.isFavorite ? 'Remove favourite' : 'Add to favourites'}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.9rem',
                lineHeight: 1,
                color: lamp.isFavorite ? 'var(--cc-amber)' : 'var(--text-muted)',
                transition: 'color 0.2s, transform 0.2s',
                padding: '2px',
              }}
              onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.25)')}
              onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
            >
              {lamp.isFavorite ? '⭐' : '☆'}
            </button>
          )}

          {/* State badge */}
          <div
            className={`lamp-state-badge state-${st}`}
            aria-label={`State: ${STATE_LABELS[st] ?? st}`}
          >
            {isOn && <span className="lamp-state-gem">✦</span>}
            {isPending
              ? <span className="btn-spinner" style={{ width: 8, height: 8 }} />
              : null}
            <span style={{ fontSize: '0.68rem' }}>
              {isOn ? 'Glowing' : isPending ? st.replace('req-','').replace('-',' ') + '…' : 'Standby'}
            </span>
          </div>
        </div>

        {/* Admin hover actions — absolute, top-right */}
        {isAdmin && (
          <div className="admin-card-actions">
            <button
              className="btn-icon"
              style={{ width: 28, height: 28, fontSize: '0.7rem' }}
              onClick={() => onEditAdmin?.(lamp)}
              title="Edit lamp details"
              aria-label="Edit lamp"
            >
              <i className="fas fa-pen" />
            </button>
            <button
              className="btn-icon"
              style={{ width: 28, height: 28, fontSize: '0.7rem' }}
              onClick={() => onManageAccessAdmin?.(lamp)}
              title="Manage user access"
              aria-label="Manage access"
            >
              <i className="fas fa-users" />
            </button>
          </div>
        )}
      </div>

      {/* ── BODY ────────────────────────────────────────────────────────── */}
      <div className="lamp-card-body">

        {/* ── SENSOR variant ──────────────────────────────────────────── */}
        {isSensor ? (
          <SensorDisplay lamp={lamp} />
        ) : (
          <>
            {/* ── Brightness slider ──────────────────────────────────── */}
            {lamp.brightness !== null && lamp.brightness !== undefined && (
              <BrightnessSlider
                value={lamp.brightness}
                onChange={handleBrightness}
                color={lamp.color}
              />
            )}

            {/* ── Color row ──────────────────────────────────────────── */}
            {lamp.color !== undefined && (
              <ColorRow
                color={lamp.color}
                onChange={handleColor}
              />
            )}

            {/* ── Main toggle button ─────────────────────────────────── */}
            <button
              className={[
                'lamp-toggle-btn',
                isOn      ? 'is-on'      : '',
                isPending ? 'is-pending' : 'is-off',
              ].filter(Boolean).join(' ')}
              onClick={handleToggle}
              disabled={isPending || !lamp.permissions.canToggle}
              aria-pressed={isOn}
              aria-label={isOn
                ? `Turn ${lamp.name} off`
                : `Turn ${lamp.name} on`}
            >
              {getToggleLabel(st)}
            </button>
          </>
        )}

        {/* ── Energy + timer + schedule chips ─────────────────────────── */}
        {(lamp.activeTimer || lamp.activeSchedules.length > 0 || lamp.energyWatts) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>

            {/* Active countdown timer */}
            {lamp.activeTimer && (
              <div
                className="timer-countdown"
                role="button"
                title="Active timer — click to edit"
                onClick={() => onOpenTimer(lamp.id)}
                style={{ cursor: 'pointer' }}
              >
                <i className="fas fa-stopwatch" style={{ fontSize: '0.72rem' }} />
                {countdown}
              </div>
            )}

            {/* Active schedules count */}
            {lamp.activeSchedules.length > 0 && (
              <div
                className="badge badge-info"
                role="button"
                title={`${lamp.activeSchedules.length} active schedule(s) — click to manage`}
                onClick={() => onOpenSchedule(lamp.id)}
                style={{ cursor: 'pointer' }}
              >
                <i className="fas fa-calendar" style={{ fontSize: '0.65rem' }} />
                {lamp.activeSchedules.length} schedule{lamp.activeSchedules.length > 1 ? 's' : ''}
              </div>
            )}

            {/* Energy wattage */}
            {lamp.energyWatts !== null && lamp.energyWatts !== undefined && (
              <div className="badge badge-on">
                <i className="fas fa-bolt" style={{ fontSize: '0.65rem' }} />
                {lamp.energyWatts}W
              </div>
            )}
          </div>
        )}

      </div>

      {/* ── FOOTER ──────────────────────────────────────────────────────── */}
      <div className="lamp-card-footer">

        {/* Quick timer pills (only if permission granted + not a sensor) */}
        {!isSensor && lamp.permissions.canTimer && (
          <>
            {QUICK_TIMERS.map(min => (
              <button
                key={min}
                className="quick-timer-btn"
                onClick={() => onQuickTimer(lamp.id, min)}
                aria-label={`Set ${min === 60 ? '1 hour' : `${min} minute`} timer`}
              >
                {min === 60 ? '1h' : `${min}m`}
              </button>
            ))}
          </>
        )}

        {/* Schedule button */}
        {!isSensor && lamp.permissions.canSchedule && (
          <button
            className="btn-icon"
            style={{ width: 28, height: 28, fontSize: '0.75rem' }}
            onClick={() => onOpenSchedule(lamp.id)}
            aria-label={`Schedule ${lamp.name}`}
            title="Set a schedule"
          >
            <i className="fas fa-calendar-alt" />
          </button>
        )}

        {/* History button */}
        <button
          className="btn-icon"
          style={{ width: 28, height: 28, fontSize: '0.75rem' }}
          onClick={() => onOpenHistory(lamp.id)}
          aria-label={`View history for ${lamp.name}`}
          title="View history"
        >
          <i className="fas fa-history" />
        </button>

        {/* Info button */}
        <button
          className="btn-icon"
          style={{ width: 28, height: 28, fontSize: '0.75rem' }}
          onClick={() => onOpenInfo(lamp.id)}
          aria-label={`Lamp info for ${lamp.name}`}
          title="Device info"
        >
          <i className="fas fa-info" />
        </button>

        {/* Time-ago — pushed to right */}
        <span className="time-ago" aria-label={`Last updated ${timeAgoStr}`}>
          {timeAgoStr}
        </span>

      </div>

    </motion.div>
  );
});

// Display name for React DevTools
LampCard.displayName = 'LampCard';

export default LampCard;
