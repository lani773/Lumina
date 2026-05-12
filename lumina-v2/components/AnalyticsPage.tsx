"use client";
// ── AnalyticsPage.tsx ─────────────────────────────────────────────────────────
// ChromaCore-styled analytics dashboard.
//
// Features:
//   • 4 stat cards with per-card glow variant
//   • Time range selector (Daily/Weekly/Monthly/Yearly)
//   • Dual-line area chart (energy kWh + usage hours) — Recharts
//   • Recent activity table with user avatar + action color coding
//   • Per-room energy breakdown bar list
//   • All original logic preserved, random data seeded by timeRange memo
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import { Lamp } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────
interface AnalyticsPageProps {
  lamps: Lamp[];
}

// ─────────────────────────────────────────────────────────────────────────────
// MOCK DATA GENERATOR (preserved from original, expanded)
// ─────────────────────────────────────────────────────────────────────────────
const generateChartData = (range: string) => {
  const labels: Record<string, string[]> = {
    Daily:   ['00:00','04:00','08:00','12:00','16:00','20:00','24:00'],
    Weekly:  ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
    Monthly: ['W1','W2','W3','W4'],
    Yearly:  ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
  };
  return (labels[range] ?? labels.Yearly).map(name => ({
    name,
    energy:     Math.floor(Math.random() * 55) + 18,
    usageHours: Math.floor(Math.random() * 90) + 40,
  }));
};

// Mock activity log entries
const RECENT_ACTIVITY = [
  { user: 'Admin',        initial: 'A', color: '#6366f1', action: 'Turned On',       target: 'Living Room Lamp',  time: '2 min ago',  actionType: 'on'     },
  { user: 'System (Auto)',initial: 'S', color: '#10b981', action: 'Set Brightness 50%',target: 'Bedroom Lamp',    time: '1 hr ago',   actionType: 'update' },
  { user: 'John Doe',     initial: 'J', color: '#f59e0b', action: 'Turned Off',       target: 'Kitchen Lights',  time: '3 hrs ago',  actionType: 'off'    },
  { user: 'Automation',   initial: '⚡',color: '#00ff7f', action: 'Toggle (Motion)',  target: 'Hallway Light',   time: '5 hrs ago',  actionType: 'auto'   },
];

const ACTION_COLORS: Record<string, string> = {
  on:     'var(--cc-green)',
  off:    'var(--cc-red)',
  update: 'var(--cc-amber)',
  auto:   '#818cf8',
};

// ─────────────────────────────────────────────────────────────────────────────
// CHART THEME CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────
const TOOLTIP_STYLE = {
  contentStyle: {
    background: 'var(--cc-card-bg)',
    borderColor: 'var(--cc-border)',
    color: 'var(--cc-white)',
    borderRadius: '0.75rem',
    backdropFilter: 'blur(20px)',
    fontSize: '0.82rem',
  },
};
const GRID_PROPS = { strokeDasharray: '3 3', stroke: 'rgba(255,255,255,0.05)', vertical: false as const };
const AXIS_PROPS = {
  stroke: 'transparent',
  tick: { fill: 'rgba(255,255,255,0.35)', fontSize: 11, fontFamily: 'var(--font-display)' },
  axisLine: false as const,
  tickLine: false as const,
};

// ─────────────────────────────────────────────────────────────────────────────
// CUSTOM TOOLTIP
// ─────────────────────────────────────────────────────────────────────────────
const CustomTooltip: React.FC<any> = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="recharts-custom-tooltip">
      <div className="label-caps" style={{ color: 'var(--text-muted)', marginBottom: '0.3rem' }}>{label}</div>
      {payload.map((p: any, i: number) => (
        <div key={i} style={{ color: p.color, fontSize: '0.85rem', fontFamily: 'var(--font-display)', fontWeight: 600 }}>
          {p.name}: {p.value}{p.name === 'energy' ? ' kWh' : ' hrs'}
        </div>
      ))}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const AnalyticsPage: React.FC<AnalyticsPageProps> = ({ lamps }) => {
  const [timeRange, setTimeRange] = useState('Yearly');

  // Regenerate chart data when range changes (memo = stable per range value)
  const chartData = useMemo(() => generateChartData(timeRange), [timeRange]);

  // Derived stats from real lamp data
  const totalEnergy  = lamps.reduce((sum, l) => sum + (l.energyWatts || 0), 0);
  const activeLamps  = lamps.filter(l => l.state === 'on').length;
  const onlineCount  = lamps.filter(l => l.deviceOnline).length;

  // Per-room energy breakdown
  const roomEnergy = useMemo(() => {
    const map: Record<string, number> = {};
    lamps.forEach(l => {
      if (!map[l.room]) map[l.room] = 0;
      map[l.room] += l.energyWatts || 0;
    });
    return Object.entries(map)
      .map(([room, watts]) => ({ room, watts }))
      .sort((a, b) => b.watts - a.watts)
      .slice(0, 6);
  }, [lamps]);

  const maxRoomEnergy = roomEnergy[0]?.watts || 1;

  // Stat cards config
  const stats = [
    {
      icon:  '⚡',
      label: 'Total Energy',
      value: `${totalEnergy}`,
      unit:  'W',
      glow:  'rgba(255,176,32,0.14)',
      color: 'var(--cc-amber)',
    },
    {
      icon:  '💡',
      label: 'Active Lamps',
      value: `${activeLamps}`,
      unit:  `/ ${lamps.length}`,
      glow:  'rgba(0,255,127,0.12)',
      color: 'var(--cc-green)',
    },
    {
      icon:  '⏱',
      label: 'Avg Usage',
      value: '4.2',
      unit:  'hrs/day',
      glow:  'rgba(99,102,241,0.12)',
      color: '#818cf8',
    },
    {
      icon:  '📶',
      label: 'Efficiency',
      value: onlineCount > 0
        ? `${Math.round((onlineCount / Math.max(lamps.length, 1)) * 100)}`
        : '—',
      unit:  '%',
      glow:  'rgba(16,185,129,0.12)',
      color: 'var(--accent-emerald)',
    },
  ];

  return (
    <div className="analytics-container">

      {/* ── Header row ─────────────────────────────────────────────── */}
      <div className="section-header" style={{ marginBottom: '1.5rem' }}>
        <span className="section-title">📊 Analytics</span>

        {/* Time range selector */}
        <select
          className="modal-select"
          style={{ width: 'auto', padding: '0.45rem 1rem', fontSize: '0.82rem', borderRadius: '99px' }}
          value={timeRange}
          onChange={e => setTimeRange(e.target.value)}
          aria-label="Select time range"
        >
          {['Daily','Weekly','Monthly','Yearly'].map(r => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>

      {/* ── Stat cards ─────────────────────────────────────────────── */}
      <div className="analytics-grid" style={{ marginBottom: '1.75rem' }}>
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            className="analytics-card"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.4 }}
          >
            {/* Hover glow */}
            <div
              className="analytics-card-glow"
              style={{ background: `radial-gradient(ellipse at 30% 50%, ${s.glow}, transparent 70%)` }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.5rem' }}>
              <div
                style={{
                  width: 34, height: 34, borderRadius: '10px',
                  background: s.glow,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.1rem',
                  border: `1px solid ${s.color}30`,
                }}
              >
                {s.icon}
              </div>
              <span className="label-caps">{s.label}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
              <span
                className="metric-value"
                style={{ color: s.color, fontSize: '1.8rem' }}
              >
                {s.value}
              </span>
              <span className="label-caps" style={{ color: 'var(--text-muted)', fontSize: '0.65rem' }}>
                {s.unit}
              </span>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── Energy + Usage chart ────────────────────────────────────── */}
      <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
        {/* Top bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <span className="section-title" style={{ fontSize: '1rem' }}>
            Energy Consumption & Usage
          </span>
          <div style={{ display: 'flex', gap: '1rem', fontSize: '0.78rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--cc-green)', boxShadow: '0 0 6px var(--cc-green)' }} />
              <span className="body-text" style={{ fontSize: '0.75rem' }}>Energy (kWh)</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#818cf8', boxShadow: '0 0 6px #818cf8' }} />
              <span className="body-text" style={{ fontSize: '0.75rem' }}>Usage (hrs)</span>
            </div>
          </div>
        </div>

        {/* Gradient defs + chart */}
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="gEnergy" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="var(--cc-green)" stopOpacity={0.45} />
                <stop offset="95%" stopColor="var(--cc-green)" stopOpacity={0}    />
              </linearGradient>
              <linearGradient id="gUsage" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#818cf8" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#818cf8" stopOpacity={0}   />
              </linearGradient>
            </defs>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="name" {...AXIS_PROPS} />
            <YAxis {...AXIS_PROPS} />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="energy"
              name="energy"
              stroke="var(--cc-green)"
              strokeWidth={2.5}
              fill="url(#gEnergy)"
            />
            <Area
              type="monotone"
              dataKey="usageHours"
              name="usageHours"
              stroke="#818cf8"
              strokeWidth={2.5}
              fill="url(#gUsage)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* ── Bottom row: Room breakdown + Recent activity ─────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>

        {/* Room energy breakdown */}
        {roomEnergy.length > 0 && (
          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <span className="section-title" style={{ fontSize: '0.95rem', display: 'block', marginBottom: '1.25rem' }}>
              🏠 Energy by Room
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {roomEnergy.map(({ room, watts }) => (
                <div key={room}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                    <span className="body-text" style={{ fontSize: '0.82rem', color: 'var(--cc-white)' }}>{room}</span>
                    <span className="label-caps" style={{ color: 'var(--cc-amber)', fontSize: '0.68rem' }}>{watts}W</span>
                  </div>
                  <div style={{ height: 5, borderRadius: 99, background: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
                    <motion.div
                      style={{ height: '100%', borderRadius: 99, background: 'linear-gradient(90deg, var(--cc-amber), var(--cc-green))' }}
                      initial={{ width: 0 }}
                      animate={{ width: `${(watts / maxRoomEnergy) * 100}%` }}
                      transition={{ duration: 0.8, delay: 0.1, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent activity table */}
        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <span className="section-title" style={{ fontSize: '0.95rem' }}>📋 Recent Activity</span>
            <button className="btn-ghost" style={{ padding: '0.3rem 0.7rem', fontSize: '0.72rem' }}>
              View All
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
            {RECENT_ACTIVITY.map((entry, i) => (
              <div
                key={i}
                className="log-entry"
                style={{ padding: '0.7rem 0' }}
              >
                {/* User avatar */}
                <div
                  className="log-icon"
                  style={{ background: `${entry.color}20`, color: entry.color, flexShrink: 0 }}
                >
                  {entry.initial}
                </div>
                <div className="log-content">
                  <div className="log-action">
                    <span
                      style={{ color: ACTION_COLORS[entry.actionType] ?? 'var(--text-secondary)', marginRight: '0.3rem', fontSize: '0.8rem' }}
                    >
                      {entry.action}
                    </span>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                      {entry.target}
                    </span>
                  </div>
                  <div className="log-detail">{entry.user}</div>
                </div>
                <div className="log-time">{entry.time}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
};

export default AnalyticsPage;
