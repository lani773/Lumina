"use client";
// ── BackgroundCanvas.tsx ──────────────────────────────────────────────────────
// The ChromaCore living background system.
// Renders ONCE at the root level (App.tsx) at z-index 0.
// All application content sits above this at z-index 20+.
//
// Layers (back → front):
//   1. Deep space base gradient        (radial, static)
//   2. Aurora color wash               (300% gradient, 20s animation)
//   3. Five drifting blur orbs         (each on independent timing)
//   4. Reactive mouse-parallax         (subtle depth effect, opt-in via props)
//   5. Film grain noise overlay        (SVG feTurbulence, opacity 0.035)
//
// Props:
//   interactive  — enables mouse parallax on orbs  (default: true)
//   intensity    — 'subtle' | 'normal' | 'vivid'   (default: 'normal')
//   pauseOnBlur  — pauses CSS animations when tab is hidden (default: true)
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useCallback } from 'react';

// ── Types ──────────────────────────────────────────────────────────────────────
interface BackgroundCanvasProps {
  /** Enable subtle mouse-parallax depth effect on orbs */
  interactive?: boolean;
  /** Control overall brightness / opacity of orbs */
  intensity?: 'subtle' | 'normal' | 'vivid';
  /** Pause CSS animations when the browser tab loses focus */
  pauseOnBlur?: boolean;
}

// ── Orb configuration ──────────────────────────────────────────────────────────
// Each orb has a base position, size, color, drift duration, and a parallax
// depth factor (higher = moves more with the mouse).
const ORB_CONFIG = [
  {
    id: 1,
    // Giant green orb — top-left anchor
    className: 'cc-orb cc-orb-1',
    baseX: -12,    // vw from left
    baseY: -20,    // vh from top
    depthFactor: 0.012,
  },
  {
    id: 2,
    // Red orb — bottom-right
    className: 'cc-orb cc-orb-2',
    baseX: 88,
    baseY: 82,
    depthFactor: 0.018,
  },
  {
    id: 3,
    // Amber orb — center-right
    className: 'cc-orb cc-orb-3',
    baseX: 52,
    baseY: 38,
    depthFactor: 0.022,
  },
  {
    id: 4,
    // Yellow orb — bottom-left
    className: 'cc-orb cc-orb-4',
    baseX: -4,
    baseY: 74,
    depthFactor: 0.015,
  },
  {
    id: 5,
    // White orb — mid-right
    className: 'cc-orb cc-orb-5',
    baseX: 80,
    baseY: 55,
    depthFactor: 0.028,
  },
] as const;

// ── Opacity multipliers per intensity ─────────────────────────────────────────
const INTENSITY_MAP = {
  subtle: 0.55,
  normal: 1.0,
  vivid:  1.45,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
const BackgroundCanvas: React.FC<BackgroundCanvasProps> = ({
  interactive  = true,
  intensity    = 'normal',
  pauseOnBlur  = true,
}) => {
  // Refs for each orb DOM element — allows direct transform updates
  // without triggering React re-renders (performance critical)
  const orbRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rafRef  = useRef<number | null>(null);
  const mouseRef = useRef({ x: 0.5, y: 0.5 }); // normalized 0-1
  const targetRef = useRef({ x: 0.5, y: 0.5 }); // lerp target
  const sceneRef = useRef<HTMLDivElement | null>(null);

  // ── Mouse tracking ───────────────────────────────────────────────────────
  const handleMouseMove = useCallback((e: MouseEvent) => {
    // Normalize to 0-1 range (center = 0.5, 0.5)
    targetRef.current = {
      x: e.clientX / window.innerWidth,
      y: e.clientY / window.innerHeight,
    };
  }, []);

  // ── Animation loop — smooth lerp toward mouse target ────────────────────
  const animate = useCallback(() => {
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const speed = 0.04; // lower = smoother/slower follow

    // Lerp mouse position toward target
    mouseRef.current.x = lerp(mouseRef.current.x, targetRef.current.x, speed);
    mouseRef.current.y = lerp(mouseRef.current.y, targetRef.current.y, speed);

    const { x: mx, y: my } = mouseRef.current;

    // Apply parallax offset to each orb
    orbRefs.current.forEach((orbEl, i) => {
      if (!orbEl) return;
      const orb = ORB_CONFIG[i];
      // Offset is proportional to depth factor
      // Mouse center (0.5) = no offset; edges = max offset
      const dx = (mx - 0.5) * orb.depthFactor * 100; // vw units
      const dy = (my - 0.5) * orb.depthFactor * 100; // vh units

      // Apply via translate — CSS animations handle the drift,
      // we only nudge on top with the parallax offset
      orbEl.style.setProperty('--parallax-x', `${dx}vw`);
      orbEl.style.setProperty('--parallax-y', `${dy}vh`);
    });

    rafRef.current = requestAnimationFrame(animate);
  }, []);

  // ── Visibility API — pause when tab is hidden ────────────────────────────
  const handleVisibilityChange = useCallback(() => {
    if (!sceneRef.current) return;
    if (document.hidden) {
      // Pause all CSS animations inside the scene
      sceneRef.current.style.animationPlayState = 'paused';
      sceneRef.current.querySelectorAll<HTMLElement>('*').forEach(el => {
        el.style.animationPlayState = 'paused';
      });
      // Stop RAF
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    } else {
      // Resume
      sceneRef.current.style.animationPlayState = 'running';
      sceneRef.current.querySelectorAll<HTMLElement>('*').forEach(el => {
        el.style.animationPlayState = 'running';
      });
      if (interactive) rafRef.current = requestAnimationFrame(animate);
    }
  }, [interactive, animate]);

  // ── Effect: mount / unmount listeners ────────────────────────────────────
  useEffect(() => {
    if (interactive) {
      window.addEventListener('mousemove', handleMouseMove, { passive: true });
      rafRef.current = requestAnimationFrame(animate);
    }

    if (pauseOnBlur) {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      if (interactive) {
        window.removeEventListener('mousemove', handleMouseMove);
      }
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (pauseOnBlur) {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [interactive, pauseOnBlur, handleMouseMove, animate, handleVisibilityChange]);

  // ── Intensity — CSS custom property on the scene root ────────────────────
  const opacityMult = INTENSITY_MAP[intensity];

  return (
    // ── Scene root — fixed full-viewport, z-index 0 ───────────────────────
    // pointer-events: none ensures it never intercepts clicks
    <div
      className="cc-scene"
      ref={sceneRef}
      aria-hidden="true"           // decorative — hidden from screen readers
      role="presentation"
      style={{
        // Scale orb opacities via CSS filter on the whole scene
        // This is cheaper than updating each orb's style individually
        filter: intensity !== 'normal'
          ? `brightness(${opacityMult})`
          : undefined,
      }}
    >

      {/* ── Layer 1: Aurora wash ──────────────────────────────────────── */}
      <div className="cc-aurora" />

      {/* ── Layer 2: Animated orbs with parallax support ─────────────── */}
      {ORB_CONFIG.map((orb, i) => (
        <div
          key={orb.id}
          className={orb.className}
          ref={el => { orbRefs.current[i] = el; }}
          style={{
            // CSS animation handles the drift keyframes.
            // We apply parallax on top via CSS custom props.
            // The CSS class sets position/size/color/blur/opacity/animation.
            // translate() stacks on top of the drift animation cleanly.
            transform: 'translate(var(--parallax-x, 0px), var(--parallax-y, 0px))',
          }}
        />
      ))}

      {/* ── Layer 3: Film grain noise overlay ────────────────────────── */}
      <div className="cc-grain" />

    </div>
  );
};

export default BackgroundCanvas;
