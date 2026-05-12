"use client";
// ── DeviceDetails.tsx ─────────────────────────────────────────────────────────
// ChromaCore-styled hardware management interface for a single ESP32 device.
//
// Tabs:
//   1. Hardware Modules — visual GPIO grid, calibration, edge automations
//   2. Live Telemetry   — health metrics + remote serial monitor (1s polling)
//   3. OTA Updates      — drag-and-drop .bin firmware flash with progress bar
//
// Props:
//   device         — the Device object being managed
//   modules        — Lamp[] attached to this device (its GPIO modules)
//   onBack         — navigate back to devices list
//   onUpdateModule — persist module changes
//   onAddModule    — create new module
//   onDeleteModule — remove a module
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Device, Lamp, AccessoryType, UsageType,
  LocalAutomation, Calibration, DeviceHealth
} from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────
interface DeviceDetailsProps {
  device:         Device;
  modules:        Lamp[];
  onBack:         () => void;
  onUpdateModule: (module: Lamp) => void;
  onAddModule:    (module: Partial<Lamp>) => void;
  onDeleteModule: (moduleId: number) => void;
}

type ActiveTab = 'modules' | 'telemetry' | 'ota';

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// Valid ESP32 GPIO pins (excludes strapping pins and reserved pins)
const VALID_PINS = [2,4,5,12,13,14,15,16,17,18,19,21,22,23,25,26,27,32,33];

// Quick module templates
const MODULE_TEMPLATES: {
  id: string; name: string; icon: string;
  type: AccessoryType; unit: string;
  filterType: Calibration['filterType'];
  filterWindow: number; offset: number; multiplier: number;
}[] = [
  { id:'dht22',   name:'DHT22 Temp/Humidity', icon:'🌡️', type:'sensor_temp',       unit:'°C', filterType:'moving_average', filterWindow:10, offset:0,  multiplier:1      },
  { id:'hcsr04',  name:'HC-SR04 Distance',    icon:'📏', type:'sensor_ultrasonic',  unit:'cm', filterType:'kalman',         filterWindow:5,  offset:0,  multiplier:0.0343 },
  { id:'pir',     name:'PIR Motion Sensor',   icon:'🏃', type:'sensor_motion',      unit:'',   filterType:'none',           filterWindow:0,  offset:0,  multiplier:1      },
  { id:'relay',   name:'Standard Relay',      icon:'⚡', type:'relay',              unit:'',   filterType:'none',           filterWindow:0,  offset:0,  multiplier:1      },
  { id:'ldr',     name:'LDR Light Sensor',    icon:'☀️', type:'sensor_ldr',         unit:'%',  filterType:'low_pass',       filterWindow:8,  offset:0,  multiplier:1      },
];

// Type icon map
const TYPE_ICONS: Record<string, string> = {
  lamp:'💡', fan:'❄️', relay:'⚡', servo:'🔧', lcd:'🖥️',
  sensor_temp:'🌡️', sensor_motion:'🏃', sensor_ldr:'☀️',
  sensor_sound:'👂', sensor_proximity:'📏', sensor_ultrasonic:'📡',
};

const TYPE_LABELS: Record<string, string> = {
  relay:'Relay', lamp:'Lamp', fan:'Fan', servo:'Servo', lcd:'LCD Display',
  sensor_temp:'Temp Sensor', sensor_motion:'Motion Sensor',
  sensor_ldr:'Light Sensor', sensor_sound:'Sound Sensor',
  sensor_proximity:'Proximity Sensor', sensor_ultrasonic:'Ultrasonic Sensor',
};

// RSSI signal strength label
const rssiLabel = (r: number) =>
  r >= -50 ? '🟢 Excellent' : r >= -65 ? '🟡 Good' : r >= -80 ? '🟠 Fair' : '🔴 Poor';

// Uptime formatter
const formatUptime = (s: number) => {
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
};

// ─────────────────────────────────────────────────────────────────────────────
// SUB-COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────

// ── Health Metric Card ────────────────────────────────────────────────────────
const MetricCard: React.FC<{
  icon:    string;
  label:   string;
  value:   string;
  sub?:    string;
  color:   string;
  warn?:   boolean;
}> = ({ icon, label, value, sub, color, warn }) => (
  <div
    className="glass-card"
    style={{
      padding: '1.1rem 1.2rem',
      display: 'flex',
      alignItems: 'center',
      gap: '0.85rem',
      borderColor: warn ? 'rgba(255,69,96,0.35)' : undefined,
    }}
  >
    <div
      style={{
        width: 42, height: 42, borderRadius: 12, flexShrink: 0,
        background: `${color}18`,
        border: `1px solid ${color}40`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '1.2rem',
      }}
    >
      {icon}
    </div>
    <div>
      <div
        className="label-caps"
        style={{ fontSize: '0.65rem', marginBottom: '0.15rem' }}
      >
        {label}
      </div>
      <div
        className="metric-value"
        style={{
          fontSize: '1.35rem',
          color: warn ? 'var(--cc-red)' : color,
        }}
      >
        {value}
      </div>
      {sub && (
        <div className="body-text" style={{ fontSize: '0.7rem', marginTop: '0.1rem' }}>
          {sub}
        </div>
      )}
    </div>
  </div>
);

// ── Automation Rule Row ───────────────────────────────────────────────────────
const AutomationRow: React.FC<{
  auto:      LocalAutomation;
  index:     number;
  modules:   Lamp[];
  onChange:  (i: number, k: keyof LocalAutomation, v: any) => void;
  onRemove:  (i: number) => void;
}> = ({ auto, index, modules, onChange, onRemove }) => {
  const relays = modules.filter(m => !m.type?.startsWith('sensor_'));
  const condOpts = [
    { value:'greater_than', label:'> Greater Than' },
    { value:'less_than',    label:'< Less Than'    },
    { value:'equals',       label:'== Equals'       },
    { value:'not_equals',   label:'!= Not Equals'   },
  ];

  return (
    <div
      className="glass-surface"
      style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
    >
      {/* Rule header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="label-caps" style={{ color: 'var(--cc-amber)', fontSize: '0.65rem' }}>
          Rule #{index + 1}
        </span>
        <button
          className="btn-icon"
          style={{ width: 26, height: 26, fontSize: '0.7rem', color: 'var(--cc-red)' }}
          onClick={() => onRemove(index)}
          aria-label={`Remove rule ${index + 1}`}
        >
          <i className="fas fa-xmark" />
        </button>
      </div>

      {/* Primary condition */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
        <div>
          <label className="modal-label">If sensor value is</label>
          <select
            className="modal-select"
            style={{ padding: '0.5rem 0.75rem', fontSize: '0.82rem' }}
            value={auto.condition}
            onChange={e => onChange(index, 'condition', e.target.value)}
          >
            {condOpts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="modal-label">Threshold</label>
          <input
            className="cc-input no-icon"
            style={{ padding: '0.5rem 0.75rem', fontSize: '0.82rem' }}
            type="number"
            value={auto.threshold}
            onChange={e => onChange(index, 'threshold', Number(e.target.value))}
          />
        </div>
      </div>

      {/* Logic operator */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ flex: 1, height: 1, background: 'var(--cc-border)' }} />
        <select
          className="modal-select"
          style={{
            padding: '0.3rem 0.75rem', fontSize: '0.75rem',
            borderRadius: '99px', width: 'auto',
            color: auto.logicOperator === 'AND' ? 'var(--cc-green)'
                 : auto.logicOperator === 'OR' ? '#818cf8'
                 : 'var(--text-muted)',
          }}
          value={auto.logicOperator || 'NONE'}
          onChange={e => onChange(index, 'logicOperator', e.target.value)}
        >
          <option value="NONE">THEN (no chain)</option>
          <option value="AND">AND</option>
          <option value="OR">OR</option>
        </select>
        <div style={{ flex: 1, height: 1, background: 'var(--cc-border)' }} />
      </div>

      {/* Secondary condition */}
      <AnimatePresence>
        {(auto.logicOperator === 'AND' || auto.logicOperator === 'OR') && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              <div>
                <label className="modal-label">Secondary condition</label>
                <select
                  className="modal-select"
                  style={{ padding: '0.5rem 0.75rem', fontSize: '0.82rem' }}
                  value={auto.secondaryCondition || 'greater_than'}
                  onChange={e => onChange(index, 'secondaryCondition', e.target.value)}
                >
                  {condOpts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div>
                <label className="modal-label">Secondary Threshold</label>
                <input
                  className="cc-input no-icon"
                  style={{ padding: '0.5rem 0.75rem', fontSize: '0.82rem' }}
                  type="number"
                  value={auto.secondaryThreshold ?? 0}
                  onChange={e => onChange(index, 'secondaryThreshold', Number(e.target.value))}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Action */}
      <div
        style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem',
          background: 'rgba(0,255,127,0.05)',
          border: '1px solid rgba(0,255,127,0.2)',
          borderRadius: '0.75rem', padding: '0.75rem',
        }}
      >
        <div>
          <label className="modal-label" style={{ color: 'var(--cc-green)' }}>
            Set Module
          </label>
          <select
            className="modal-select"
            style={{ padding: '0.5rem 0.75rem', fontSize: '0.82rem' }}
            value={auto.actionModuleId}
            onChange={e => onChange(index, 'actionModuleId', Number(e.target.value))}
          >
            {relays.length === 0 && (
              <option value={0} disabled>No actuators on this device</option>
            )}
            {relays.map(m => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="modal-label" style={{ color: 'var(--cc-green)' }}>
            To Value
          </label>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            {[{v:'1',l:'ON (HIGH)'},{v:'0',l:'OFF (LOW)'}].map(({v,l}) => (
              <button
                key={v}
                onClick={() => onChange(index, 'actionValue', v)}
                style={{
                  flex: 1, padding: '0.5rem', borderRadius: '0.6rem',
                  border: `1px solid ${String(auto.actionValue) === v ? 'rgba(0,255,127,0.5)' : 'var(--cc-border)'}`,
                  background: String(auto.actionValue) === v ? 'rgba(0,255,127,0.12)' : 'transparent',
                  color: String(auto.actionValue) === v ? 'var(--cc-green)' : 'var(--text-muted)',
                  cursor: 'pointer', fontSize: '0.75rem',
                  fontFamily: 'var(--font-display)', fontWeight: 700, transition: 'all 0.2s',
                }}
              >
                {v} — {l}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const DeviceDetails: React.FC<DeviceDetailsProps> = ({
  device, modules, onBack, onUpdateModule, onAddModule, onDeleteModule,
}) => {

  // ── Tab state ──────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<ActiveTab>('modules');

  // ── Module form ────────────────────────────────────────────────────────
  const [showForm,      setShowForm]      = useState(false);
  const [editingModule, setEditingModule] = useState<Lamp | null>(null);

  // Basic fields
  const [name,     setName]    = useState('');
  const [pin,      setPin]     = useState<number>(0);
  const [type,     setType]    = useState<AccessoryType>('relay');
  const [usage,    setUsage]   = useState<UsageType>('display');

  // Calibration fields
  const [multiplier,   setMultiplier]   = useState(1);
  const [offset,       setOffset]       = useState(0);
  const [unit,         setUnit]         = useState('');
  const [filterType,   setFilterType]   = useState<Calibration['filterType']>('none');
  const [filterWindow, setFilterWindow] = useState(5);
  const [hysteresis,   setHysteresis]   = useState(0);

  // Edge automations
  const [automations, setAutomations] = useState<LocalAutomation[]>([]);

  const isSensor = type.startsWith('sensor_');

  // ── Telemetry state ────────────────────────────────────────────────────
  const [health, setHealth] = useState<DeviceHealth>(
    device.health ?? { uptime: 345600, ramUsage: 42, rssi: -65, coreTemp: 45.2 }
  );
  const [logs, setLogs] = useState<string[]>([
    '[SYSTEM] Boot sequence initiated...',
    `[WIFI] Connected to IoT_Network (RSSI: ${device.health?.rssi ?? -65}dBm)`,
    '[MQTT] Broker connection established.',
    '[INIT] All modules loaded successfully.',
    '[HEALTH] Telemetry reporting active.',
  ]);

  // ── OTA state ──────────────────────────────────────────────────────────
  const [otaProgress,  setOtaProgress]  = useState(0);
  const [isUpdating,   setIsUpdating]   = useState(false);
  const [otaDone,      setOtaDone]      = useState(false);

  // ── Live telemetry polling ─────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== 'telemetry') return;
    const id = setInterval(() => {
      setHealth(prev => ({
        uptime:   prev.uptime + 1,
        ramUsage: Math.max(20, Math.min(90, prev.ramUsage + (Math.random() * 4 - 2))),
        rssi:     Math.max(-90, Math.min(-40, prev.rssi + (Math.random() * 2 - 1))),
        coreTemp: Math.max(35, Math.min(65, prev.coreTemp + (Math.random() * 1 - 0.5))),
      }));
      if (Math.random() > 0.65) {
        const ts = new Date().toISOString().split('T')[1].split('.')[0];
        const msgs = [
          'SENSOR_READ — all values nominal',
          'HEARTBEAT — status OK',
          'MQTT_PUBLISH — telemetry sent',
          `RSSI_CHECK — ${Math.floor(-65 + Math.random() * 10)}dBm`,
        ];
        const msg = `[${ts}] ${msgs[Math.floor(Math.random() * msgs.length)]}`;
        setLogs(prev => [...prev.slice(-24), msg]);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [activeTab]);

  // ── Form helpers ───────────────────────────────────────────────────────
  const resetForm = useCallback(() => {
    setName(''); setPin(0); setType('relay'); setUsage('display');
    setMultiplier(1); setOffset(0); setUnit('');
    setFilterType('none'); setFilterWindow(5); setHysteresis(0);
    setAutomations([]);
    setEditingModule(null); setShowForm(false);
  }, []);

  const openEdit = useCallback((mod: Lamp) => {
    setEditingModule(mod);
    setName(mod.name); setPin(mod.pin); setType(mod.type ?? 'relay');
    setUsage(mod.usage ?? 'display');
    setMultiplier(mod.calibration?.multiplier ?? 1);
    setOffset(mod.calibration?.offset ?? 0);
    setUnit(mod.calibration?.unit ?? '');
    setFilterType(mod.calibration?.filterType ?? 'none');
    setFilterWindow(mod.calibration?.filterWindow ?? 5);
    setHysteresis(mod.calibration?.hysteresis ?? 0);
    setAutomations(mod.localAutomations ?? []);
    setShowForm(true);
  }, []);

  const applyTemplate = (t: typeof MODULE_TEMPLATES[0]) => {
    setName(t.name); setType(t.type);
    if (t.type.startsWith('sensor_')) {
      setUnit(t.unit); setFilterType(t.filterType);
      setFilterWindow(t.filterWindow);
      setMultiplier(t.multiplier); setOffset(t.offset);
    }
  };

  const handleSave = useCallback(() => {
    if (!name || pin === 0) return;
    const calibration: Calibration | undefined = isSensor
      ? { multiplier, offset, unit, filterType, filterWindow, hysteresis }
      : undefined;

    if (editingModule) {
      onUpdateModule({ ...editingModule, name, pin, type, usage: isSensor ? usage : undefined, calibration, localAutomations: automations });
    } else {
      onAddModule({
        deviceId: device.id, name, pin, type,
        usage: isSensor ? usage : undefined, calibration, localAutomations: automations,
        status: false, brightness: null, color: '#ffffff',
        room: 'Hardware', ip: device.ip, secretKey: device.secretKey,
        state: 'off', deviceOnline: true, isLocked: false, isFavorite: false,
        permissions: { canToggle: true, canTimer: true, canSchedule: true, canRename: true, canFavorite: true, canViewStats: true },
        activeTimer: null, activeSchedules: [], tenantId: device.tenantId,
      });
    }
    resetForm();
  }, [name, pin, type, usage, isSensor, multiplier, offset, unit, filterType, filterWindow, hysteresis, automations, editingModule, editingModule, onUpdateModule, onAddModule, device, resetForm]);

  // Automation helpers
  const addAutomation = () => setAutomations(prev => [...prev, {
    id: Math.random().toString(36).slice(2, 9),
    condition: 'greater_than', threshold: 0,
    logicOperator: 'NONE', actionModuleId: modules[0]?.id ?? 0, actionValue: '1',
  }]);

  const updateAutomation = (i: number, k: keyof LocalAutomation, v: any) =>
    setAutomations(prev => prev.map((a, idx) => idx === i ? { ...a, [k]: v } : a));

  const removeAutomation = (i: number) =>
    setAutomations(prev => prev.filter((_, idx) => idx !== i));

  // OTA simulation
  const handleOTA = () => {
    setIsUpdating(true); setOtaProgress(0); setOtaDone(false);
    const id = setInterval(() => {
      setOtaProgress(p => {
        if (p >= 100) {
          clearInterval(id);
          setIsUpdating(false); setOtaDone(true);
          return 100;
        }
        return p + Math.random() * 8 + 2; // 2–10% increments
      });
    }, 180);
  };

  // Used GPIO pins (for conflict detection)
  const usedPins = modules
    .filter(m => !editingModule || m.id !== editingModule.id)
    .map(m => m.pin);

  // ─────────────────────────────────────────────────────────────────────
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* ── Page header ─────────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex', alignItems: 'center',
          gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap',
        }}
      >
        <button
          className="btn-ghost"
          style={{ padding: '0.5rem 0.9rem', fontSize: '0.82rem' }}
          onClick={onBack}
          aria-label="Back to devices"
        >
          <i className="fas fa-arrow-left" />
        </button>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            className="section-title"
            style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}
          >
            <i className="fas fa-microchip" style={{ color: 'var(--cc-green)' }} />
            {device.name}
          </div>
          <div className="body-text" style={{ fontSize: '0.78rem' }}>
            <code className="code-text">{device.ip}</code>
            <span style={{ margin: '0 0.4rem', opacity: 0.4 }}>·</span>
            Microcontroller Deep Dive
            <span style={{ margin: '0 0.4rem', opacity: 0.4 }}>·</span>
            <span style={{
              color: device.online ? 'var(--cc-green)' : 'var(--cc-red)',
              fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.75rem',
            }}>
              {device.online ? '● Online' : '● Offline'}
            </span>
          </div>
        </div>

        <button
          className="btn-cta"
          style={{ padding: '0.55rem 1.1rem', fontSize: '0.82rem' }}
          onClick={() => setShowForm(true)}
        >
          <i className="fas fa-plus" /> Add Module
        </button>
      </div>

      {/* ── Tab bar ──────────────────────────────────────────────────── */}
      <div
        className="admin-tab-bar"
        style={{ marginBottom: '1.5rem', paddingLeft: 0 }}
        role="tablist"
      >
        {[
          { id:'modules',   icon:'fas fa-puzzle-piece', label:'Hardware Modules', count: modules.length },
          { id:'telemetry', icon:'fas fa-wave-square',  label:'Live Telemetry'   },
          { id:'ota',       icon:'fas fa-cloud-arrow-up',label:'OTA Updates'     },
        ].map(tab => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`admin-tab${activeTab === tab.id ? ' active' : ''}`}
            onClick={() => setActiveTab(tab.id as ActiveTab)}
          >
            <i className={tab.icon} />
            <span className="admin-tab-label">{tab.label}</span>
            {tab.count !== undefined && (
              <span className="admin-tab-count">{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* ── Tab content ──────────────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >

          {/* ────────────────────────────────────────────────────────── */}
          {/* TAB 1: HARDWARE MODULES                                   */}
          {/* ────────────────────────────────────────────────────────── */}
          {activeTab === 'modules' && (
            <div className="lamp-grid">
              {modules.length === 0 && (
                <div
                  className="empty-state"
                  style={{
                    gridColumn: '1 / -1',
                    border: '2px dashed var(--cc-border)',
                    borderRadius: 'var(--radius-card)',
                    minHeight: 240,
                  }}
                >
                  <div className="empty-state-icon">📡</div>
                  <div className="empty-state-title">No Modules Attached</div>
                  <div className="empty-state-body">
                    Add sensors, relays, or displays to this microcontroller.
                  </div>
                  <button
                    className="btn-cta"
                    style={{ marginTop: '1rem' }}
                    onClick={() => setShowForm(true)}
                  >
                    <i className="fas fa-plus" /> Add First Module
                  </button>
                </div>
              )}

              {modules.map(mod => (
                <motion.div
                  key={mod.id}
                  className="glass-card"
                  style={{ padding: '1.2rem' }}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  layout
                >
                  {/* Module card header */}
                  <div
                    style={{
                      display: 'flex', alignItems: 'flex-start',
                      justifyContent: 'space-between', marginBottom: '0.85rem', gap: '0.5rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <div
                        style={{
                          width: 38, height: 38, borderRadius: 10, flexShrink: 0,
                          background: 'rgba(0,255,127,0.1)',
                          border: '1px solid rgba(0,255,127,0.25)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: '1.1rem',
                        }}
                      >
                        {TYPE_ICONS[mod.type ?? 'lamp'] ?? '💡'}
                      </div>
                      <div>
                        <div className="card-title" style={{ fontSize: '0.92rem' }}>
                          {mod.name}
                        </div>
                        <div className="body-text" style={{ fontSize: '0.72rem', marginTop: 2 }}>
                          <span className="badge badge-info" style={{ fontSize: '0.62rem', marginRight: '0.35rem' }}>
                            {TYPE_LABELS[mod.type ?? 'lamp']}
                          </span>
                          GPIO <code className="code-text" style={{ fontSize: '0.72rem' }}>{mod.pin}</code>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.3rem', flexShrink: 0 }}>
                      <button
                        className="btn-icon"
                        style={{ width: 28, height: 28, fontSize: '0.7rem' }}
                        onClick={() => openEdit(mod)}
                        title="Edit module"
                      >
                        <i className="fas fa-pen" />
                      </button>
                      <button
                        className="btn-icon"
                        style={{ width: 28, height: 28, fontSize: '0.7rem', color: 'var(--cc-red)' }}
                        onClick={() => onDeleteModule(mod.id)}
                        title="Delete module"
                      >
                        <i className="fas fa-trash" />
                      </button>
                    </div>
                  </div>

                  {/* Calibration summary */}
                  {mod.type?.startsWith('sensor_') && mod.calibration && (
                    <div
                      className="glass-surface"
                      style={{ padding: '0.75rem', marginBottom: '0.6rem' }}
                    >
                      <div
                        className="label-caps"
                        style={{ color: 'var(--cc-amber)', fontSize: '0.62rem', marginBottom: '0.45rem' }}
                      >
                        <i className="fas fa-sliders" style={{ marginRight: '0.3rem' }} />
                        Calibration
                      </div>
                      <div
                        style={{
                          display: 'grid', gridTemplateColumns: '1fr 1fr',
                          gap: '0.3rem 0.75rem',
                        }}
                      >
                        {[
                          ['Mult', mod.calibration.multiplier],
                          ['Offset', mod.calibration.offset],
                          ['Unit', mod.calibration.unit || '—'],
                          ['Usage', mod.usage || 'display'],
                        ].map(([k, v]) => (
                          <div key={String(k)} className="body-text" style={{ fontSize: '0.75rem' }}>
                            <span style={{ color: 'var(--text-muted)' }}>{k}: </span>
                            <span style={{ color: 'var(--cc-white)', fontWeight: 600 }}>{String(v)}</span>
                          </div>
                        ))}
                        {mod.calibration.filterType && mod.calibration.filterType !== 'none' && (
                          <div className="body-text" style={{ fontSize: '0.75rem', gridColumn: '1 / -1' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Filter: </span>
                            <span style={{ color: '#818cf8', fontWeight: 600 }}>
                              {mod.calibration.filterType.replace(/_/g, ' ')}
                              {' '}(w={mod.calibration.filterWindow})
                            </span>
                          </div>
                        )}
                        {!!mod.calibration.hysteresis && (
                          <div className="body-text" style={{ fontSize: '0.75rem', gridColumn: '1 / -1' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Hysteresis: </span>
                            <span style={{ color: 'var(--cc-amber)', fontWeight: 600 }}>
                              ±{mod.calibration.hysteresis}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Local automations summary */}
                  {mod.localAutomations && mod.localAutomations.length > 0 && (
                    <div
                      style={{
                        background: 'rgba(99,102,241,0.08)',
                        border: '1px solid rgba(99,102,241,0.2)',
                        borderRadius: '0.75rem', padding: '0.65rem 0.85rem',
                      }}
                    >
                      <div
                        className="label-caps"
                        style={{ color: '#818cf8', fontSize: '0.62rem', marginBottom: '0.35rem' }}
                      >
                        <i className="fas fa-code-branch" style={{ marginRight: '0.3rem' }} />
                        {mod.localAutomations.length} Edge Automation{mod.localAutomations.length > 1 ? 's' : ''}
                      </div>
                      {mod.localAutomations.slice(0, 2).map(a => (
                        <div
                          key={a.id}
                          className="body-text"
                          style={{ fontSize: '0.72rem', marginBottom: '0.2rem' }}
                        >
                          If{' '}
                          <span style={{ color: '#818cf8', fontWeight: 600 }}>
                            {a.condition.replace(/_/g,' ')} {a.threshold}
                          </span>
                          {a.logicOperator && a.logicOperator !== 'NONE' && (
                            <span style={{ color: 'var(--cc-green)', fontWeight: 700 }}>
                              {' '}{a.logicOperator}{' '}
                            </span>
                          )}
                          {' → '}
                          <span style={{ color: 'var(--cc-amber)' }}>
                            Module #{a.actionModuleId} = {a.actionValue}
                          </span>
                        </div>
                      ))}
                      {mod.localAutomations.length > 2 && (
                        <div className="body-text" style={{ fontSize: '0.7rem', opacity: 0.5 }}>
                          +{mod.localAutomations.length - 2} more rules…
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          )}

          {/* ────────────────────────────────────────────────────────── */}
          {/* TAB 2: LIVE TELEMETRY                                     */}
          {/* ────────────────────────────────────────────────────────── */}
          {activeTab === 'telemetry' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Health metric cards */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '1rem',
              }}>
                <MetricCard
                  icon="⏱"
                  label="Uptime"
                  value={formatUptime(Math.floor(health.uptime))}
                  color="var(--cc-green)"
                />
                <MetricCard
                  icon="🧠"
                  label="RAM Usage"
                  value={`${health.ramUsage.toFixed(1)}%`}
                  sub={health.ramUsage > 80 ? '⚠ Memory pressure' : 'Heap stable'}
                  color={health.ramUsage > 80 ? 'var(--cc-red)' : '#818cf8'}
                  warn={health.ramUsage > 80}
                />
                <MetricCard
                  icon="📶"
                  label="WiFi RSSI"
                  value={`${health.rssi.toFixed(0)} dBm`}
                  sub={rssiLabel(health.rssi)}
                  color={health.rssi >= -65 ? 'var(--cc-green)' : health.rssi >= -80 ? 'var(--cc-amber)' : 'var(--cc-red)'}
                  warn={health.rssi < -75}
                />
                <MetricCard
                  icon="🌡️"
                  label="Core Temp"
                  value={`${health.coreTemp.toFixed(1)} °C`}
                  sub={health.coreTemp > 60 ? '⚠ High temperature' : 'Normal operating range'}
                  color={health.coreTemp > 60 ? 'var(--cc-red)' : 'var(--cc-amber)'}
                  warn={health.coreTemp > 60}
                />
              </div>

              {/* RAM usage bar */}
              <div className="glass-card" style={{ padding: '1.1rem 1.3rem' }}>
                <div
                  style={{
                    display: 'flex', justifyContent: 'space-between',
                    alignItems: 'center', marginBottom: '0.5rem',
                  }}
                >
                  <span className="label-caps" style={{ fontSize: '0.65rem' }}>
                    Heap Memory
                  </span>
                  <span
                    className="label-caps"
                    style={{ color: health.ramUsage > 80 ? 'var(--cc-red)' : 'var(--cc-green)', fontSize: '0.65rem' }}
                  >
                    {health.ramUsage.toFixed(1)}% used
                  </span>
                </div>
                <div
                  style={{
                    height: 8, borderRadius: 99,
                    background: 'rgba(255,255,255,0.07)', overflow: 'hidden',
                  }}
                >
                  <motion.div
                    style={{ height: '100%', borderRadius: 99 }}
                    animate={{
                      width: `${health.ramUsage}%`,
                      background: health.ramUsage > 80
                        ? 'var(--cc-red)'
                        : `linear-gradient(90deg, var(--cc-green), #818cf8)`,
                    }}
                    transition={{ duration: 0.5 }}
                  />
                </div>
                <div className="body-text" style={{ fontSize: '0.72rem', marginTop: '0.4rem' }}>
                  ESP32 typically crashes at &gt;95% heap usage. Monitor for memory leaks.
                </div>
              </div>

              {/* Remote serial monitor */}
              <div className="glass-card" style={{ overflow: 'hidden' }}>
                <div
                  style={{
                    background: 'rgba(0,0,0,0.6)',
                    borderBottom: '1px solid var(--cc-border)',
                    padding: '0.65rem 1rem',
                    display: 'flex', alignItems: 'center', gap: '0.5rem',
                  }}
                >
                  <i
                    className="fas fa-terminal"
                    style={{ color: 'var(--cc-green)', fontSize: '0.9rem' }}
                  />
                  <span
                    className="label-caps"
                    style={{ fontSize: '0.65rem', color: 'var(--cc-green)' }}
                  >
                    Live Serial Monitor — chromacore/logs/{device.id}
                  </span>
                  <span
                    className="status-dot online"
                    style={{ marginLeft: 'auto' }}
                  />
                </div>
                <div
                  style={{
                    background: '#0a0a0c',
                    padding: '1rem',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.78rem',
                    color: 'var(--cc-green)',
                    height: 220,
                    overflowY: 'auto',
                    display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
                    lineHeight: 1.8,
                  }}
                >
                  {logs.map((log, i) => (
                    <div key={i} style={{ opacity: i < logs.length - 5 ? 0.6 : 1 }}>
                      {log}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ────────────────────────────────────────────────────────── */}
          {/* TAB 3: OTA UPDATES                                        */}
          {/* ────────────────────────────────────────────────────────── */}
          {activeTab === 'ota' && (
            <div className="glass-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
              <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>📡</div>
              <div className="section-title" style={{ marginBottom: '0.5rem' }}>
                Over-The-Air (OTA) Firmware Update
              </div>
              <div className="body-text" style={{ maxWidth: 480, margin: '0 auto 2rem' }}>
                Upload a compiled <code className="code-text">.bin</code> file to flash
                {' '}{device.name} wirelessly. The device will automatically reboot after a
                successful update with zero physical access required.
              </div>

              {/* Upload zone */}
              {!isUpdating && !otaDone && (
                <div
                  style={{
                    border: '2px dashed var(--cc-border)',
                    borderRadius: 'var(--radius-card)',
                    padding: '3rem 2rem',
                    maxWidth: 480, margin: '0 auto',
                    cursor: 'pointer',
                    transition: 'border-color 0.2s',
                  }}
                  onClick={handleOTA}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = 'rgba(0,255,127,0.45)')}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--cc-border)')}
                  role="button"
                  aria-label="Upload firmware file"
                >
                  <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>☁️</div>
                  <div
                    className="card-title"
                    style={{ marginBottom: '0.3rem' }}
                  >
                    Click to browse or drag & drop
                  </div>
                  <div className="body-text" style={{ fontSize: '0.8rem' }}>
                    Accepts <code className="code-text">.bin</code> files up to 2MB
                  </div>
                </div>
              )}

              {/* Progress */}
              {(isUpdating || otaDone) && (
                <div
                  className="glass-surface"
                  style={{ padding: '1.5rem', maxWidth: 480, margin: '0 auto' }}
                >
                  <div
                    style={{
                      display: 'flex', justifyContent: 'space-between',
                      marginBottom: '0.6rem',
                    }}
                  >
                    <span className="body-text" style={{ fontSize: '0.85rem' }}>
                      {otaDone ? '✅ Update complete — device rebooting' : '⚡ Flashing firmware…'}
                    </span>
                    <span
                      className="label-caps"
                      style={{ color: 'var(--cc-green)', fontSize: '0.7rem' }}
                    >
                      {Math.min(100, Math.floor(otaProgress))}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: 10, borderRadius: 99,
                      background: 'rgba(255,255,255,0.07)', overflow: 'hidden',
                    }}
                  >
                    <motion.div
                      style={{
                        height: '100%', borderRadius: 99,
                        background: 'linear-gradient(90deg, var(--cc-green), #818cf8)',
                      }}
                      animate={{ width: `${Math.min(100, otaProgress)}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                  {otaDone && (
                    <button
                      className="btn-ghost"
                      style={{ marginTop: '1.25rem', padding: '0.5rem 1.1rem', fontSize: '0.82rem' }}
                      onClick={() => { setOtaProgress(0); setOtaDone(false); }}
                    >
                      Flash Another
                    </button>
                  )}
                </div>
              )}

              {/* OTA process explanation */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: '0.75rem', maxWidth: 600, margin: '2rem auto 0',
                }}
              >
                {[
                  { n:'1', label:'Upload .bin',       icon:'📁', color:'var(--cc-amber)' },
                  { n:'2', label:'Server stores',     icon:'☁️', color:'#818cf8'          },
                  { n:'3', label:'MQTT command sent', icon:'📡', color:'var(--cc-green)'  },
                  { n:'4', label:'ESP32 flashes',     icon:'⚡', color:'var(--cc-amber)'  },
                  { n:'5', label:'Device reboots',    icon:'🔄', color:'var(--cc-green)'  },
                ].map(step => (
                  <div
                    key={step.n}
                    className="glass-surface"
                    style={{ padding: '0.75rem', textAlign: 'center' }}
                  >
                    <div style={{ fontSize: '1.4rem', marginBottom: '0.3rem' }}>{step.icon}</div>
                    <div
                      className="label-caps"
                      style={{ color: step.color, fontSize: '0.6rem', marginBottom: '0.15rem' }}
                    >
                      Step {step.n}
                    </div>
                    <div className="body-text" style={{ fontSize: '0.72rem' }}>{step.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* ── Add / Edit Module Modal ──────────────────────────────────── */}
      <AnimatePresence>
        {showForm && (
          <div
            className="modal-backdrop"
            onClick={e => e.target === e.currentTarget && resetForm()}
          >
            <motion.div
              className="modal-box wide"
              style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Modal header */}
              <div className="modal-header" style={{ flexShrink: 0 }}>
                <span className="modal-title">
                  <i
                    className="fas fa-puzzle-piece"
                    style={{ color: 'var(--cc-amber)', marginRight: '0.5rem' }}
                  />
                  {editingModule ? 'Edit Module' : 'Add New Module'}
                </span>
                <button className="modal-close" onClick={resetForm} aria-label="Close">
                  <i className="fas fa-xmark" />
                </button>
              </div>

              {/* Scrollable form body */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '0.25rem 0' }}>

                {/* Quick templates (add mode only) */}
                {!editingModule && (
                  <div className="modal-form-row">
                    <label className="modal-label">Quick Templates</label>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {MODULE_TEMPLATES.map(t => (
                        <button
                          key={t.id}
                          className="filter-pill"
                          onClick={() => applyTemplate(t)}
                          type="button"
                        >
                          {t.icon} {t.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Module name */}
                <div className="modal-form-row">
                  <label className="modal-label">Module Name</label>
                  <div className="cc-field" style={{ marginBottom: 0 }}>
                    <span className="cc-field-icon"><i className="fas fa-tag" /></span>
                    <input
                      className="cc-input"
                      placeholder="e.g. Living Room Relay, Hallway Temp Sensor"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      required autoFocus
                    />
                  </div>
                </div>

                {/* GPIO Pin visual grid */}
                <div className="modal-form-row">
                  <label className="modal-label">
                    GPIO Pin Assignment
                    <span style={{ opacity: 0.5, fontFamily: 'var(--font-body)', marginLeft: '0.5rem', fontSize: '0.7rem' }}>
                      — gray = already in use
                    </span>
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {VALID_PINS.map(p => {
                      const inUse = usedPins.includes(p);
                      const selected = pin === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          disabled={inUse}
                          onClick={() => setPin(p)}
                          style={{
                            width: 44, height: 44,
                            borderRadius: '0.6rem',
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.82rem', fontWeight: 700,
                            cursor: inUse ? 'not-allowed' : 'pointer',
                            border: `1px solid ${
                              selected ? 'rgba(0,255,127,0.6)'
                             : inUse ? 'rgba(255,255,255,0.04)'
                             : 'var(--cc-border)'}`,
                            background: selected
                              ? 'rgba(0,255,127,0.18)'
                              : inUse
                              ? 'rgba(255,255,255,0.02)'
                              : 'rgba(255,255,255,0.04)',
                            color: selected ? 'var(--cc-green)'
                              : inUse ? 'rgba(255,255,255,0.18)'
                              : 'var(--text-secondary)',
                            boxShadow: selected ? '0 0 8px rgba(0,255,127,0.3)' : undefined,
                            transition: 'all 0.18s',
                          }}
                          aria-label={`GPIO pin ${p}${inUse ? ' (in use)' : ''}`}
                          aria-pressed={selected}
                        >
                          {p}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Module type */}
                <div className="modal-form-row">
                  <label className="modal-label">Module Type</label>
                  <select
                    className="modal-select"
                    value={type}
                    onChange={e => setType(e.target.value as AccessoryType)}
                  >
                    <optgroup label="Outputs (Actuators)">
                      <option value="relay">⚡ Relay (Lamp / Switch)</option>
                      <option value="servo">🔧 Servo Motor</option>
                      <option value="lcd">🖥️ LCD Display</option>
                      <option value="fan">❄️ Fan</option>
                      <option value="lamp">💡 LED / Lamp</option>
                    </optgroup>
                    <optgroup label="Inputs (Sensors)">
                      <option value="sensor_temp">🌡️ Temperature Sensor (DHT22)</option>
                      <option value="sensor_motion">🏃 Motion Sensor (PIR)</option>
                      <option value="sensor_ultrasonic">📡 Ultrasonic (HC-SR04)</option>
                      <option value="sensor_sound">👂 Sound Sensor</option>
                      <option value="sensor_ldr">☀️ Light Sensor (LDR)</option>
                      <option value="sensor_proximity">📏 Proximity Sensor</option>
                    </optgroup>
                  </select>
                </div>

                {/* Sensor-specific section */}
                <AnimatePresence>
                  {isSensor && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      style={{ overflow: 'hidden' }}
                    >
                      <div
                        style={{
                          borderTop: '1px solid var(--cc-border)',
                          paddingTop: '1.25rem', marginTop: '0.25rem',
                        }}
                      >
                        <div
                          className="label-caps"
                          style={{ color: 'var(--cc-amber)', marginBottom: '1rem' }}
                        >
                          <i className="fas fa-sliders" style={{ marginRight: '0.35rem' }} />
                          Advanced Calibration & Filtering
                        </div>

                        {/* Calibration grid */}
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                            gap: '0.75rem', marginBottom: '1rem',
                          }}
                        >
                          {[
                            { label:'Multiplier', val:multiplier, set:(v:number)=>setMultiplier(v), step:'0.0001', tip:'Linear scale: output = (raw × mult) + offset' },
                            { label:'Offset',     val:offset,     set:(v:number)=>setOffset(v),     step:'0.01',   tip:'Zero-point correction — eliminates sensor bias' },
                          ].map(f => (
                            <div key={f.label} className="modal-form-row" style={{ marginBottom: 0 }}>
                              <label className="modal-label" title={f.tip}>{f.label}</label>
                              <input
                                className="cc-input no-icon"
                                type="number"
                                step={f.step}
                                value={f.val}
                                onChange={e => f.set(Number(e.target.value))}
                                style={{ padding: '0.6rem 0.85rem', fontSize: '0.88rem' }}
                              />
                            </div>
                          ))}
                          <div className="modal-form-row" style={{ marginBottom: 0 }}>
                            <label className="modal-label">SI Unit</label>
                            <div className="cc-field" style={{ marginBottom: 0 }}>
                              <span className="cc-field-icon"><i className="fas fa-ruler" /></span>
                              <input
                                className="cc-input"
                                placeholder="°C, cm, %, dB…"
                                value={unit}
                                onChange={e => setUnit(e.target.value)}
                                style={{ padding: '0.6rem 0.85rem 0.6rem 2.5rem', fontSize: '0.88rem' }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* DSP Filter */}
                        <div
                          className="glass-surface"
                          style={{ padding: '0.9rem', marginBottom: '1rem' }}
                        >
                          <div
                            className="label-caps"
                            style={{ color: '#818cf8', fontSize: '0.62rem', marginBottom: '0.75rem' }}
                          >
                            <i className="fas fa-wave-square" style={{ marginRight: '0.3rem' }} />
                            Digital Signal Filter (compiled into firmware)
                          </div>
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                              gap: '0.65rem',
                            }}
                          >
                            <div className="modal-form-row" style={{ marginBottom: 0 }}>
                              <label className="modal-label">Filter Type</label>
                              <select
                                className="modal-select"
                                style={{ padding: '0.5rem 0.75rem', fontSize: '0.82rem' }}
                                value={filterType}
                                onChange={e => setFilterType(e.target.value as Calibration['filterType'])}
                              >
                                <option value="none">None (Raw Data)</option>
                                <option value="moving_average">Moving Average</option>
                                <option value="low_pass">Low-Pass Filter</option>
                                <option value="kalman">Kalman Filter</option>
                              </select>
                            </div>
                            <div className="modal-form-row" style={{ marginBottom: 0 }}>
                              <label className="modal-label">Window / Strength</label>
                              <input
                                className="cc-input no-icon"
                                type="number"
                                min="1"
                                value={filterWindow}
                                disabled={filterType === 'none'}
                                onChange={e => setFilterWindow(Number(e.target.value))}
                                style={{ padding: '0.6rem 0.85rem', fontSize: '0.88rem', opacity: filterType === 'none' ? 0.4 : 1 }}
                              />
                            </div>
                            <div className="modal-form-row" style={{ marginBottom: 0 }}>
                              <label className="modal-label" title="Prevents rapid toggling near thresholds">Hysteresis ±</label>
                              <input
                                className="cc-input no-icon"
                                type="number"
                                step="0.1"
                                value={hysteresis}
                                onChange={e => setHysteresis(Number(e.target.value))}
                                style={{ padding: '0.6rem 0.85rem', fontSize: '0.88rem' }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Data usage */}
                        <div className="modal-form-row">
                          <label className="modal-label">Data Usage Pipeline</label>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                            {[
                              { v:'display',  l:'Display Only',       icon:'🖥️',  desc:'Web UI values' },
                              { v:'analysis', l:'Data Analysis',      icon:'📊',  desc:'Time-series logging' },
                              { v:'combined', l:'Combined',           icon:'⚡',  desc:'UI + analytics' },
                            ].map(opt => (
                              <button
                                key={opt.v}
                                type="button"
                                onClick={() => setUsage(opt.v as UsageType)}
                                style={{
                                  padding: '0.7rem 0.5rem', borderRadius: 'var(--radius-card)',
                                  border: `1px solid ${usage === opt.v ? 'rgba(0,255,127,0.4)' : 'var(--cc-border)'}`,
                                  background: usage === opt.v ? 'rgba(0,255,127,0.08)' : 'rgba(255,255,255,0.02)',
                                  color: usage === opt.v ? 'var(--cc-green)' : 'var(--text-muted)',
                                  cursor: 'pointer', transition: 'all 0.2s', textAlign: 'center',
                                }}
                                aria-pressed={usage === opt.v}
                              >
                                <div style={{ fontSize: '1.2rem', marginBottom: '0.2rem' }}>{opt.icon}</div>
                                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.75rem' }}>{opt.l}</div>
                                <div style={{ fontSize: '0.65rem', opacity: 0.6, marginTop: '0.1rem' }}>{opt.desc}</div>
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Edge automations */}
                        <div style={{ borderTop: '1px solid var(--cc-border)', paddingTop: '1.1rem' }}>
                          <div
                            style={{
                              display: 'flex', justifyContent: 'space-between',
                              alignItems: 'center', marginBottom: '0.85rem',
                            }}
                          >
                            <div
                              className="label-caps"
                              style={{ color: '#818cf8', fontSize: '0.65rem' }}
                            >
                              <i className="fas fa-code-branch" style={{ marginRight: '0.3rem' }} />
                              Edge Automation Rules (compiled into firmware)
                            </div>
                            <button
                              className="btn-cta"
                              style={{ padding: '0.3rem 0.7rem', fontSize: '0.75rem' }}
                              onClick={addAutomation}
                              type="button"
                            >
                              <i className="fas fa-plus" /> Add Rule
                            </button>
                          </div>

                          {automations.length === 0 && (
                            <div className="body-text" style={{ fontSize: '0.8rem', opacity: 0.5, textAlign: 'center', padding: '1rem' }}>
                              No edge rules configured. Rules run directly on the ESP32 with zero network latency.
                            </div>
                          )}

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            {automations.map((auto, i) => (
                              <AutomationRow
                                key={auto.id}
                                auto={auto}
                                index={i}
                                modules={modules}
                                onChange={updateAutomation}
                                onRemove={removeAutomation}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Modal footer */}
              <div className="modal-actions" style={{ flexShrink: 0 }}>
                <button className="btn-ghost" onClick={resetForm} type="button">Cancel</button>
                <button
                  className="btn-cta"
                  onClick={handleSave}
                  type="button"
                  disabled={!name || pin === 0}
                >
                  <i className="fas fa-check" />
                  {editingModule ? 'Save Changes' : 'Add Module'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default DeviceDetails;
