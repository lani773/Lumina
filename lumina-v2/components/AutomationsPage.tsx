"use client";
// ── AutomationsPage.tsx ───────────────────────────────────────────────────────
// ChromaCore-styled automation rules page.
//
// Features:
//   • Rule cards with color-coded trigger type badges
//   • Active/inactive toggle using ChromaCore toggle-switch
//   • Create Rule modal using cc-input + modal-select system
//   • Context-aware trigger condition selectors
//   • Empty state with create CTA
//   • All original business logic preserved
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AutomationRule, Lamp } from '../types';
import { mockApi } from '../services/mockData';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────
interface AutomationsPageProps {
  lamps:   Lamp[];
  isAdmin: boolean;
}

type TriggerType =
  | 'sensor' | 'switch' | 'sound' | 'time' | 'logic'
  | 'sensor_motion' | 'sensor_temp' | 'sensor_ldr'
  | 'sensor_sound'  | 'sensor_proximity';

type ActionType = 'turn_on' | 'turn_off' | 'toggle' | 'set_brightness' | 'set_color';

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// Trigger type → badge color + icon
const TRIGGER_META: Record<string, { label: string; icon: string; bg: string; color: string }> = {
  sensor_motion:    { label: 'Motion',      icon: 'fas fa-person-running', bg: 'rgba(99,102,241,0.15)',  color: '#818cf8' },
  sensor_temp:      { label: 'Temperature', icon: 'fas fa-temperature-half', bg: 'rgba(239,68,68,0.15)', color: 'var(--cc-red)'   },
  sensor_ldr:       { label: 'Light',       icon: 'fas fa-sun',            bg: 'rgba(255,229,102,0.15)', color: 'var(--cc-yellow)' },
  sensor_sound:     { label: 'Sound',       icon: 'fas fa-ear-listen',     bg: 'rgba(16,185,129,0.15)', color: 'var(--cc-green)'  },
  sensor_proximity: { label: 'Proximity',   icon: 'fas fa-ruler',          bg: 'rgba(255,176,32,0.15)', color: 'var(--cc-amber)'  },
  switch:           { label: 'Switch',      icon: 'fas fa-toggle-on',      bg: 'rgba(124,58,237,0.15)', color: '#a78bfa'          },
  time:             { label: 'Time',        icon: 'fas fa-clock',          bg: 'rgba(14,165,233,0.15)', color: '#38bdf8'          },
  logic:            { label: 'Logic Gate',  icon: 'fas fa-code-branch',    bg: 'rgba(255,69,96,0.15)',  color: 'var(--cc-red)'    },
  sound:            { label: 'Sound',       icon: 'fas fa-ear-listen',     bg: 'rgba(16,185,129,0.15)', color: 'var(--cc-green)'  },
  sensor:           { label: 'Sensor',      icon: 'fas fa-microchip',      bg: 'rgba(99,102,241,0.15)', color: '#818cf8'          },
};

const ACTION_META: Record<string, { label: string; icon: string }> = {
  turn_on:        { label: 'Turn On',        icon: 'fas fa-circle'    },
  turn_off:       { label: 'Turn Off',       icon: 'far fa-circle'    },
  toggle:         { label: 'Toggle',         icon: 'fas fa-repeat'    },
  set_brightness: { label: 'Set Brightness', icon: 'fas fa-sun'       },
  set_color:      { label: 'Set Color',      icon: 'fas fa-palette'   },
};

// Condition options per trigger type
const CONDITION_OPTIONS: Partial<Record<TriggerType, { value: string; label: string }[]>> = {
  sensor_sound:     [{ value: 'double_clap', label: 'Double Clap' }, { value: 'loud_noise', label: 'Loud Noise' }],
  sensor_motion:    [{ value: 'motion_detected', label: 'Motion Detected' }, { value: 'motion_cleared', label: 'Motion Cleared' }],
  sensor_ldr:       [{ value: 'low_light', label: 'Low Light (Twilight)' }, { value: 'bright_light', label: 'Bright Light' }],
  switch:           [{ value: 'toggled', label: 'Toggled (Two-way)' }, { value: 'turned_on', label: 'Turned On' }, { value: 'turned_off', label: 'Turned Off' }],
};

// ─────────────────────────────────────────────────────────────────────────────
// RULE CARD
// ─────────────────────────────────────────────────────────────────────────────
const RuleCard: React.FC<{
  rule:        AutomationRule;
  lamps:       Lamp[];
  isAdmin:     boolean;
  onToggle:    (rule: AutomationRule) => void;
  onDelete:    (id: number) => void;
}> = ({ rule, lamps, isAdmin, onToggle, onDelete }) => {
  const trigger = TRIGGER_META[rule.triggerType] ?? TRIGGER_META.sensor;
  const action  = ACTION_META[rule.actionType]   ?? ACTION_META.toggle;
  const targetLamp = lamps.find(l => l.id === rule.actionLampId);

  return (
    <motion.div
      layout
      className={`automation-rule-card${!rule.isActive ? ' inactive' : ''}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Left: trigger badge */}
      <div
        className="automation-trigger-badge"
        style={{ background: trigger.bg, color: trigger.color, border: `1px solid ${trigger.color}40` }}
      >
        <i className={trigger.icon} style={{ fontSize: '0.75rem' }} />
        {trigger.label}
      </div>

      {/* Center: rule info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          className="card-title"
          style={{
            fontSize: '0.9rem',
            opacity: rule.isActive ? 1 : 0.45,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {rule.name}
        </div>
        <div className="body-text" style={{ fontSize: '0.75rem', marginTop: '0.2rem', opacity: rule.isActive ? 0.8 : 0.4 }}>
          <span style={{ color: trigger.color }}>{rule.triggerCondition.replace(/_/g, ' ')}</span>
          {' → '}
          <i className={action.icon} style={{ fontSize: '0.7rem', marginRight: '0.2rem' }} />
          {action.label}
          {rule.actionValue && <span style={{ color: 'var(--cc-amber)' }}> ({rule.actionValue})</span>}
          {' on '}
          <span style={{ color: 'var(--cc-white)', fontWeight: 600 }}>
            {targetLamp?.name ?? `Accessory #${rule.actionLampId}`}
          </span>
        </div>
      </div>

      {/* Right: toggle + delete */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
        <label
          className="toggle-switch"
          title={rule.isActive ? 'Disable rule' : 'Enable rule'}
          style={{ pointerEvents: isAdmin ? 'auto' : 'none', opacity: isAdmin ? 1 : 0.5 }}
        >
          <input
            type="checkbox"
            checked={rule.isActive}
            onChange={() => isAdmin && onToggle(rule)}
            disabled={!isAdmin}
          />
          <span className="toggle-track" />
        </label>

        {isAdmin && (
          <button
            className="btn-icon"
            style={{ width: 28, height: 28, fontSize: '0.72rem', color: 'var(--cc-red)' }}
            onClick={() => onDelete(rule.id)}
            title="Delete rule"
            aria-label={`Delete rule ${rule.name}`}
          >
            <i className="fas fa-trash" />
          </button>
        )}
      </div>
    </motion.div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// CREATE RULE MODAL
// ─────────────────────────────────────────────────────────────────────────────
const CreateRuleModal: React.FC<{
  lamps:   Lamp[];
  onSave:  (rule: Omit<AutomationRule, 'id'>) => void;
  onClose: () => void;
}> = ({ lamps, onSave, onClose }) => {
  const [name,            setName]          = useState('');
  const [triggerType,     setTriggerType]   = useState<TriggerType>('sensor_sound');
  const [triggerCond,     setTriggerCond]   = useState('');
  const [actionLampId,    setActionLampId]  = useState<number | ''>('');
  const [actionType,      setActionType]    = useState<ActionType>('toggle');
  const [actionValue,     setActionValue]   = useState('');

  const condOptions = CONDITION_OPTIONS[triggerType];
  const needsTextInput = !condOptions; // free-text for temp, proximity, logic, time

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !triggerCond || actionLampId === '') return;
    onSave({
      name,
      triggerType: triggerType as any,
      triggerCondition: triggerCond,
      actionLampId: Number(actionLampId),
      actionType,
      actionValue: actionValue || undefined,
      isActive: true,
    });
  };

  const inputClass = "cc-input no-icon";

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
        <div className="modal-header">
          <span className="modal-title">
            <i className="fas fa-robot" style={{ color: 'var(--cc-green)', marginRight: '0.5rem' }} />
            Create Automation Rule
          </span>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <i className="fas fa-xmark" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Rule name */}
          <div className="modal-form-row">
            <label className="modal-label">Rule Name</label>
            <div className="cc-field" style={{ marginBottom: 0 }}>
              <span className="cc-field-icon"><i className="fas fa-tag" /></span>
              <input
                className="cc-input"
                placeholder="e.g. Double Clap to Toggle Living Room"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                autoFocus
              />
            </div>
          </div>

          {/* Trigger type */}
          <div className="modal-form-row">
            <label className="modal-label">Trigger Type</label>
            <select
              className="modal-select"
              value={triggerType}
              onChange={e => { setTriggerType(e.target.value as TriggerType); setTriggerCond(''); }}
            >
              <option value="sensor_motion">Motion Sensor</option>
              <option value="sensor_temp">Temperature Sensor</option>
              <option value="sensor_ldr">Light Sensor (LDR)</option>
              <option value="sensor_sound">Sound Sensor</option>
              <option value="sensor_proximity">Proximity Sensor</option>
              <option value="switch">Physical Switch</option>
              <option value="time">Time Based</option>
              <option value="logic">Logic Gate (AND/OR)</option>
            </select>
          </div>

          {/* Trigger condition — dropdown or free text */}
          <div className="modal-form-row">
            <label className="modal-label">Condition</label>
            {condOptions ? (
              <select
                className="modal-select"
                value={triggerCond}
                onChange={e => setTriggerCond(e.target.value)}
                required
              >
                <option value="" disabled>Select condition…</option>
                {condOptions.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            ) : (
              <input
                className={inputClass}
                placeholder={
                  triggerType === 'sensor_temp'      ? 'e.g. > 25 (°C)'       :
                  triggerType === 'sensor_proximity' ? 'e.g. < 10 (cm)'       :
                  triggerType === 'time'             ? 'e.g. 18:00'            :
                  'e.g. motion_detected AND low_light'
                }
                value={triggerCond}
                onChange={e => setTriggerCond(e.target.value)}
                required
              />
            )}
            {triggerType === 'logic' && (
              <div className="body-text" style={{ fontSize: '0.72rem', marginTop: '0.3rem', color: 'var(--cc-amber)' }}>
                <i className="fas fa-info-circle" /> Combine with AND / OR operators.
              </div>
            )}
          </div>

          {/* Target accessory */}
          <div className="modal-form-row">
            <label className="modal-label">Target Accessory</label>
            <select
              className="modal-select"
              value={actionLampId}
              onChange={e => setActionLampId(Number(e.target.value))}
              required
            >
              <option value="" disabled>Select an accessory…</option>
              {lamps.map(l => (
                <option key={l.id} value={l.id}>{l.name} ({l.room})</option>
              ))}
            </select>
          </div>

          {/* Action type */}
          <div className="modal-form-row">
            <label className="modal-label">Action</label>
            <select
              className="modal-select"
              value={actionType}
              onChange={e => setActionType(e.target.value as ActionType)}
            >
              <option value="toggle">Toggle</option>
              <option value="turn_on">Turn On</option>
              <option value="turn_off">Turn Off</option>
              <option value="set_brightness">Set Brightness</option>
              <option value="set_color">Set Color</option>
            </select>
          </div>

          {/* Action value (brightness / color) */}
          {(actionType === 'set_brightness' || actionType === 'set_color') && (
            <div className="modal-form-row">
              <label className="modal-label">
                {actionType === 'set_brightness' ? 'Brightness (0–100)' : 'Color'}
              </label>
              {actionType === 'set_color' ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <input
                    type="color"
                    value={actionValue || '#f8f8ff'}
                    onChange={e => setActionValue(e.target.value)}
                    style={{ width: 44, height: 36, border: 'none', background: 'none', cursor: 'pointer' }}
                  />
                  <input
                    className={inputClass}
                    placeholder="#f8f8ff"
                    value={actionValue}
                    onChange={e => setActionValue(e.target.value)}
                    style={{ flex: 1 }}
                  />
                </div>
              ) : (
                <div className="cc-field" style={{ marginBottom: 0 }}>
                  <span className="cc-field-icon"><i className="fas fa-sun" /></span>
                  <input
                    className="cc-input"
                    type="number"
                    min="0"
                    max="100"
                    placeholder="e.g. 50"
                    value={actionValue}
                    onChange={e => setActionValue(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button
              type="submit"
              className="btn-cta"
              disabled={!name || !triggerCond || actionLampId === ''}
            >
              <i className="fas fa-plus" /> Save Rule
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const AutomationsPage: React.FC<AutomationsPageProps> = ({ lamps, isAdmin }) => {
  const [automations, setAutomations] = useState<AutomationRule[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [showCreate,  setShowCreate]  = useState(false);

  const fetchAutomations = async () => {
    setLoading(true);
    const data = await mockApi.getAutomations();
    setAutomations(data);
    setLoading(false);
  };

  useEffect(() => { fetchAutomations(); }, []);

  const handleSave = async (rule: Omit<AutomationRule, 'id'>) => {
    await mockApi.addAutomation(rule);
    setShowCreate(false);
    fetchAutomations();
  };

  const handleDelete = async (id: number) => {
    await mockApi.deleteAutomation(id);
    setAutomations(prev => prev.filter(r => r.id !== id));
  };

  const handleToggle = async (rule: AutomationRule) => {
    await mockApi.updateAutomation({ ...rule, isActive: !rule.isActive });
    setAutomations(prev => prev.map(r => r.id === rule.id ? { ...r, isActive: !r.isActive } : r));
  };

  if (loading) {
    return (
      <div className="loading-spinner">
        <span className="cc-gem" style={{ fontSize: '1.4rem' }}>
          <i className="fas fa-gem" />
        </span>
        <span className="label-caps">Loading automations…</span>
      </div>
    );
  }

  return (
    <div className="automations-page">
      {/* Header */}
      <div className="section-header">
        <span className="section-title">
          🤖 Automations
          <span className="label-caps" style={{ marginLeft: '0.75rem', opacity: 0.5, fontSize: '0.65rem' }}>
            {automations.filter(r => r.isActive).length} active
          </span>
        </span>
        {isAdmin && (
          <button
            className="btn-cta"
            style={{ padding: '0.5rem 1.1rem', fontSize: '0.82rem' }}
            onClick={() => setShowCreate(true)}
          >
            <i className="fas fa-plus" /> Create Rule
          </button>
        )}
      </div>

      {/* Empty state */}
      {automations.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">⚡</div>
          <div className="empty-state-title">No Automations</div>
          <div className="empty-state-body">
            Create rules to automate your lamps — trigger by sound, motion, time, or sensor data.
          </div>
          {isAdmin && (
            <button
              className="btn-cta"
              style={{ marginTop: '1.25rem' }}
              onClick={() => setShowCreate(true)}
            >
              <i className="fas fa-plus" /> Create First Rule
            </button>
          )}
        </div>
      )}

      {/* Rules list */}
      {automations.length > 0 && (
        <AnimatePresence>
          {automations.map(rule => (
            <RuleCard
              key={rule.id}
              rule={rule}
              lamps={lamps}
              isAdmin={isAdmin}
              onToggle={handleToggle}
              onDelete={handleDelete}
            />
          ))}
        </AnimatePresence>
      )}

      {/* Create modal */}
      <AnimatePresence>
        {showCreate && (
          <CreateRuleModal
            key="create-rule"
            lamps={lamps}
            onSave={handleSave}
            onClose={() => setShowCreate(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default AutomationsPage;
