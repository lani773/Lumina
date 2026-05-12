"use client";
// ── ScenesPage.tsx ────────────────────────────────────────────────────────────
// ChromaCore-styled scene management page.
//
// Features:
//   • Scene cards with lamp color dot previews (live color from lamp state)
//   • One-tap "Activate" with green flash confirmation animation
//   • Create scene modal — name + per-lamp state/brightness/color config
//   • Delete with animated exit
//   • Empty state with CTA to create first scene
//   • Optimistic activation feedback (no full reload)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Scene, Lamp } from '../types';
import { mockApi } from '../services/mockData';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────
interface ScenesPageProps {
  tenantId:  number;
  lamps:     Lamp[];
  onRefresh: () => void;
}

// New scene form state
interface NewSceneState {
  name: string;
  lampStates: {
    lampId:     number;
    state:      'on' | 'off';
    brightness: number;
    color:      string;
  }[];
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/** Return a sorted array of unique colors from the scene's ON lamps */
const getSceneColors = (scene: Scene): string[] => {
  return scene.lampStates
    .filter(s => s.state === 'on' && s.color && s.color !== '#000000')
    .map(s => s.color)
    .slice(0, 5); // max 5 color dots
};

/** Action icon per action type */
const ACTION_ICONS: Record<string, string> = {
  turn_on:        'fas fa-circle',
  turn_off:       'far fa-circle',
  toggle:         'fas fa-repeat',
  set_brightness: 'fas fa-sun',
  set_color:      'fas fa-palette',
};

// ─────────────────────────────────────────────────────────────────────────────
// SCENE CARD
// ─────────────────────────────────────────────────────────────────────────────
const SceneCard: React.FC<{
  scene:       Scene;
  lamps:       Lamp[];
  onActivate:  (scene: Scene) => void;
  onDelete:    (id: number) => void;
  activating:  boolean;
  justActivated: boolean;
}> = ({ scene, lamps, onActivate, onDelete, activating, justActivated }) => {
  const colors = getSceneColors(scene);
  const onCount  = scene.lampStates.filter(s => s.state === 'on').length;
  const offCount = scene.lampStates.filter(s => s.state === 'off').length;

  return (
    <motion.div
      layout
      className="scene-card"
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, y: 10 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      style={{
        // Flash green border on successful activation
        borderColor: justActivated
          ? 'rgba(0,255,127,0.7)'
          : undefined,
        boxShadow: justActivated
          ? '0 0 24px rgba(0,255,127,0.35)'
          : undefined,
        transition: 'border-color 0.4s, box-shadow 0.4s',
      }}
    >
      {/* ── Header ──────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="scene-name">{scene.name}</div>
          <div className="scene-count">
            {scene.lampStates.length} accessory{scene.lampStates.length !== 1 ? 'ies' : 'y'}
            {onCount > 0  && <span style={{ color: 'var(--cc-green)',  marginLeft: '0.5rem' }}>· {onCount} ON</span>}
            {offCount > 0 && <span style={{ color: 'var(--text-muted)', marginLeft: '0.5rem' }}>· {offCount} OFF</span>}
          </div>
        </div>

        {/* Delete button */}
        <button
          className="btn-icon"
          style={{ width: 28, height: 28, fontSize: '0.72rem', color: 'var(--cc-red)', flexShrink: 0 }}
          onClick={() => onDelete(scene.id)}
          aria-label={`Delete scene ${scene.name}`}
          title="Delete scene"
        >
          <i className="fas fa-trash" />
        </button>
      </div>

      {/* ── Color dot preview ────────────────────────────── */}
      {colors.length > 0 && (
        <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
          {colors.map((color, i) => (
            <div
              key={i}
              title={color}
              style={{
                width: 18,
                height: 18,
                borderRadius: '50%',
                background: color,
                border: '2px solid rgba(255,255,255,0.15)',
                boxShadow: `0 0 6px ${color}60`,
                flexShrink: 0,
              }}
            />
          ))}
          {scene.lampStates.filter(s => s.state === 'off').length > 0 && (
            <div
              title="Off"
              style={{
                width: 18,
                height: 18,
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.08)',
                border: '2px solid rgba(255,255,255,0.15)',
              }}
            />
          )}
        </div>
      )}

      {/* ── Lamp name pills ───────────────────────────────── */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.6rem' }}>
        {scene.lampStates.slice(0, 4).map(ls => {
          const lamp = lamps.find(l => l.id === ls.lampId);
          return (
            <span
              key={ls.lampId}
              className={`badge ${ls.state === 'on' ? 'badge-on' : 'badge-off'}`}
              style={{ fontSize: '0.65rem' }}
            >
              {lamp?.name ?? `Lamp #${ls.lampId}`}
            </span>
          );
        })}
        {scene.lampStates.length > 4 && (
          <span className="badge badge-info" style={{ fontSize: '0.65rem' }}>
            +{scene.lampStates.length - 4} more
          </span>
        )}
      </div>

      {/* ── Activate button ───────────────────────────────── */}
      <button
        className="scene-activate-btn"
        onClick={() => onActivate(scene)}
        disabled={activating}
        aria-label={`Activate scene ${scene.name}`}
        style={{ marginTop: '1rem' }}
      >
        {justActivated ? (
          <><i className="fas fa-check" /> Activated!</>
        ) : activating ? (
          <><span className="btn-spinner" style={{ borderTopColor: 'var(--cc-green)' }} /> Activating…</>
        ) : (
          <><i className="fas fa-play" /> Activate Scene</>
        )}
      </button>
    </motion.div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// CREATE SCENE MODAL
// ─────────────────────────────────────────────────────────────────────────────
const CreateSceneModal: React.FC<{
  lamps:    Lamp[];
  onSave:   (scene: Omit<Scene, 'id'>) => void;
  onClose:  () => void;
  tenantId: number;
}> = ({ lamps, onSave, onClose, tenantId }) => {
  const [name, setName] = useState('');
  const [lampStates, setLampStates] = useState<NewSceneState['lampStates']>(
    lamps.map(l => ({
      lampId:     l.id,
      state:      'off',
      brightness: l.brightness ?? 100,
      color:      l.color ?? '#f8f8ff',
    }))
  );

  const updateLampState = (lampId: number, key: string, value: any) => {
    setLampStates(prev => prev.map(ls =>
      ls.lampId === lampId ? { ...ls, [key]: value } : ls
    ));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      tenantId,
      lampStates: lampStates.filter(ls => ls.state === 'on'), // only include ON lamps in scene
    });
  };

  return (
    <div
      className="modal-backdrop"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        className="modal-box wide"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        style={{ maxHeight: '88vh', display: 'flex', flexDirection: 'column' }}
      >
        {/* Header */}
        <div className="modal-header" style={{ flexShrink: 0 }}>
          <span className="modal-title">
            <i className="fas fa-sliders" style={{ color: 'var(--cc-amber)', marginRight: '0.5rem' }} />
            Create Scene
          </span>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <i className="fas fa-xmark" />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          {/* Scene name */}
          <div className="modal-form-row" style={{ flexShrink: 0 }}>
            <label className="modal-label">Scene Name</label>
            <div className="cc-field" style={{ marginBottom: 0 }}>
              <span className="cc-field-icon"><i className="fas fa-tag" /></span>
              <input
                className="cc-input"
                placeholder="e.g. Movie Night, Good Morning, Reading Mode"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                autoFocus
              />
            </div>
          </div>

          {/* Per-lamp config */}
          <div className="modal-label" style={{ marginBottom: '0.6rem', flexShrink: 0 }}>
            Configure Each Accessory
          </div>

          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {lamps.filter(l => !l.type?.startsWith('sensor_')).map(lamp => {
              const ls = lampStates.find(x => x.lampId === lamp.id)!;
              return (
                <div
                  key={lamp.id}
                  className="glass-surface"
                  style={{ padding: '0.85rem 1rem', display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}
                >
                  {/* Name + room */}
                  <div style={{ minWidth: 120, flex: 1 }}>
                    <div className="body-text" style={{ fontWeight: 600, color: 'var(--cc-white)', fontSize: '0.85rem' }}>
                      {lamp.name}
                    </div>
                    <div className="body-text" style={{ fontSize: '0.72rem' }}>{lamp.room}</div>
                  </div>

                  {/* On/Off toggle */}
                  <label className="toggle-switch" title={ls.state === 'on' ? 'Turn off in this scene' : 'Turn on in this scene'}>
                    <input
                      type="checkbox"
                      checked={ls.state === 'on'}
                      onChange={e => updateLampState(lamp.id, 'state', e.target.checked ? 'on' : 'off')}
                    />
                    <span className="toggle-track" />
                  </label>

                  {/* Brightness (only when ON) */}
                  {ls.state === 'on' && (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: 120 }}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>☀</span>
                        <input
                          type="range"
                          className="cc-slider"
                          min="0"
                          max="100"
                          value={ls.brightness}
                          onChange={e => updateLampState(lamp.id, 'brightness', parseInt(e.target.value))}
                          style={{
                            background: `linear-gradient(to right, ${ls.color} 0%, ${ls.color} ${ls.brightness}%, rgba(255,255,255,0.1) ${ls.brightness}%, rgba(255,255,255,0.1) 100%)`,
                            flex: 1,
                          }}
                        />
                        <span className="label-caps" style={{ fontSize: '0.68rem', color: 'var(--cc-amber)', minWidth: 30 }}>
                          {ls.brightness}%
                        </span>
                      </div>

                      {/* Color picker */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <div
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: '50%',
                            background: ls.color,
                            border: '2px solid rgba(255,255,255,0.2)',
                            boxShadow: `0 0 8px ${ls.color}60`,
                            flexShrink: 0,
                          }}
                        />
                        <input
                          type="color"
                          value={ls.color}
                          onChange={e => updateLampState(lamp.id, 'color', e.target.value)}
                          style={{
                            width: 28,
                            height: 28,
                            border: 'none',
                            background: 'none',
                            cursor: 'pointer',
                            borderRadius: '50%',
                            padding: 0,
                          }}
                          title="Pick color"
                        />
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="modal-actions" style={{ flexShrink: 0, marginTop: '1.25rem' }}>
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button
              type="submit"
              className="btn-cta"
              disabled={!name.trim()}
            >
              <i className="fas fa-plus" /> Create Scene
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
const ScenesPage: React.FC<ScenesPageProps> = ({ tenantId, lamps, onRefresh }) => {
  const [scenes,       setScenes]       = useState<Scene[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [showCreate,   setShowCreate]   = useState(false);

  // Track which scene is currently activating / just activated
  const [activatingId, setActivatingId] = useState<number | null>(null);
  const [activatedId,  setActivatedId]  = useState<number | null>(null);

  // ── Data fetching ──────────────────────────────────────────────────────
  const fetchScenes = useCallback(async () => {
    setLoading(true);
    try {
      const s = await mockApi.getScenes(tenantId);
      setScenes(s);
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => { fetchScenes(); }, [fetchScenes]);

  // ── Activate scene ─────────────────────────────────────────────────────
  const handleActivate = async (scene: Scene) => {
    setActivatingId(scene.id);
    try {
      // Apply each lamp state
      await Promise.all(
        scene.lampStates.map(async ls => {
          const lamp = lamps.find(l => l.id === ls.lampId);
          if (lamp) {
            await mockApi.updateLamp({
              ...lamp,
              status:     ls.state === 'on',
              state:      ls.state,
              brightness: ls.brightness,
              color:      ls.color,
              lastUpdate: new Date().toISOString(),
              lastCommand: ls.state,
            });
          }
        })
      );

      // Show confirmed state briefly
      setActivatedId(scene.id);
      onRefresh(); // tell parent to refresh lamp list
      setTimeout(() => setActivatedId(null), 2500);
    } catch (err) {
      console.error('Scene activation failed', err);
    } finally {
      setActivatingId(null);
    }
  };

  // ── Create scene ───────────────────────────────────────────────────────
  const handleCreate = async (newScene: Omit<Scene, 'id'>) => {
    await mockApi.addScene(newScene);
    setShowCreate(false);
    fetchScenes();
  };

  // ── Delete scene ───────────────────────────────────────────────────────
  const handleDelete = async (id: number) => {
    await mockApi.deleteScene(id);
    setScenes(prev => prev.filter(s => s.id !== id));
  };

  // ─────────────────────────────────────────────────────────────────────
  return (
    <div className="automations-page">

      {/* Section header */}
      <div className="section-header">
        <span className="section-title">
          🎬 Scenes
          <span className="label-caps" style={{ marginLeft: '0.75rem', opacity: 0.5, fontSize: '0.65rem' }}>
            {scenes.length} saved
          </span>
        </span>
        <button
          className="btn-cta"
          style={{ padding: '0.5rem 1.1rem', fontSize: '0.82rem' }}
          onClick={() => setShowCreate(true)}
        >
          <i className="fas fa-plus" /> Create Scene
        </button>
      </div>

      {/* Loading skeletons */}
      {loading && (
        <div className="scenes-grid">
          {[1,2,3].map(i => (
            <div
              key={i}
              className="skeleton"
              style={{ height: 200, borderRadius: 'var(--radius-card)' }}
            />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && scenes.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">🎬</div>
          <div className="empty-state-title">No Scenes Yet</div>
          <div className="empty-state-body">
            Create a scene to save a group of lamp states you can activate with one tap — like "Movie Night" or "Good Morning."
          </div>
          <button
            className="btn-cta"
            style={{ marginTop: '1.25rem' }}
            onClick={() => setShowCreate(true)}
          >
            <i className="fas fa-plus" /> Create Your First Scene
          </button>
        </div>
      )}

      {/* Scene cards grid */}
      {!loading && scenes.length > 0 && (
        <motion.div
          className="scenes-grid"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <AnimatePresence>
            {scenes.map(scene => (
              <SceneCard
                key={scene.id}
                scene={scene}
                lamps={lamps}
                onActivate={handleActivate}
                onDelete={handleDelete}
                activating={activatingId === scene.id}
                justActivated={activatedId === scene.id}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Create modal */}
      <AnimatePresence>
        {showCreate && (
          <CreateSceneModal
            key="create-scene"
            lamps={lamps}
            onSave={handleCreate}
            onClose={() => setShowCreate(false)}
            tenantId={tenantId}
          />
        )}
      </AnimatePresence>

    </div>
  );
};

export default ScenesPage;
