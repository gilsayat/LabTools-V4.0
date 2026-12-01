import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getBananaHintSchedule } from '../lib/bananaBroadsideRules';

const MAX_CLICKS_SHAKE = 10;
const MAX_CLICKS_INFLATE = 20;
const PAUSE_RESET_MS = 1100;
const SHRINK_PAUSE_MS = 650;
const SHRINK_RATE_PER_SEC = 0.42; // Smoothly deflates from full size to original in ~2.3s
const RESPAWN_DELAY_MS = 3000;

interface BlastParticle {
  id: number;
  kind: 'peel' | 'ember' | 'smoke';
  tx: number;
  ty: number;
  rot: number;
  scale: number;
  delayMs: number;
  color: string;
}

const BLAST_PARTICLES: BlastParticle[] = [
  // Curved flying golden banana peel shards
  { id: 1, kind: 'peel', tx: -68, ty: -44, rot: -210, scale: 1.15, delayMs: 0, color: '#FACC15' },
  { id: 2, kind: 'peel', tx: 72, ty: -38, rot: 225, scale: 1.1, delayMs: 15, color: '#FDE047' },
  { id: 3, kind: 'peel', tx: -54, ty: 56, rot: -165, scale: 1.0, delayMs: 25, color: '#EAB308' },
  { id: 4, kind: 'peel', tx: 60, ty: 58, rot: 190, scale: 1.05, delayMs: 10, color: '#FACC15' },
  { id: 5, kind: 'peel', tx: 4, ty: -72, rot: 140, scale: 0.95, delayMs: 20, color: '#FDE047' },
  // Fiery sparks & embers
  { id: 6, kind: 'ember', tx: -84, ty: -10, rot: -90, scale: 1.1, delayMs: 0, color: '#FF6B00' },
  { id: 7, kind: 'ember', tx: 86, ty: 12, rot: 110, scale: 1.05, delayMs: 10, color: '#EF4444' },
  { id: 8, kind: 'ember', tx: -36, ty: -74, rot: -135, scale: 1.0, delayMs: 20, color: '#F97316' },
  { id: 9, kind: 'ember', tx: 42, ty: -68, rot: 125, scale: 0.95, delayMs: 15, color: '#FBBF24' },
  { id: 10, kind: 'ember', tx: -76, ty: 32, rot: -75, scale: 0.9, delayMs: 30, color: '#FB923C' },
  { id: 11, kind: 'ember', tx: 78, ty: 38, rot: 85, scale: 0.95, delayMs: 25, color: '#EF4444' },
  { id: 12, kind: 'ember', tx: -18, ty: 74, rot: -45, scale: 0.9, delayMs: 35, color: '#F59E0B' },
  { id: 13, kind: 'ember', tx: 26, ty: 72, rot: 65, scale: 0.85, delayMs: 20, color: '#FF6B00' },
  // Soft smoke puffs
  { id: 14, kind: 'smoke', tx: -26, ty: -24, rot: -30, scale: 1.25, delayMs: 40, color: '#94A3B8' },
  { id: 15, kind: 'smoke', tx: 28, ty: -20, rot: 35, scale: 1.15, delayMs: 55, color: '#64748B' },
  { id: 16, kind: 'smoke', tx: 0, ty: -38, rot: 15, scale: 1.35, delayMs: 70, color: '#CBD5E1' },
];

const MEGA_BLAST_PARTICLES: BlastParticle[] = [
  // Giant golden banana peel shards flying across the full app window
  { id: 101, kind: 'peel', tx: -420, ty: -250, rot: -420, scale: 3.1, delayMs: 0, color: '#FACC15' },
  { id: 102, kind: 'peel', tx: 430, ty: -230, rot: 460, scale: 3.0, delayMs: 12, color: '#FDE047' },
  { id: 103, kind: 'peel', tx: -390, ty: 240, rot: -380, scale: 2.8, delayMs: 24, color: '#EAB308' },
  { id: 104, kind: 'peel', tx: 405, ty: 260, rot: 410, scale: 2.9, delayMs: 18, color: '#FACC15' },
  { id: 105, kind: 'peel', tx: -155, ty: -340, rot: -310, scale: 2.7, delayMs: 20, color: '#FDE047' },
  { id: 106, kind: 'peel', tx: 165, ty: -335, rot: 330, scale: 2.75, delayMs: 14, color: '#FACC15' },
  { id: 107, kind: 'peel', tx: -480, ty: 15, rot: -520, scale: 2.6, delayMs: 30, color: '#FDE047' },
  { id: 108, kind: 'peel', tx: 485, ty: -20, rot: 510, scale: 2.65, delayMs: 22, color: '#EAB308' },
  { id: 109, kind: 'peel', tx: -185, ty: 315, rot: -290, scale: 2.5, delayMs: 36, color: '#FACC15' },
  { id: 110, kind: 'peel', tx: 190, ty: 310, rot: 340, scale: 2.55, delayMs: 28, color: '#FDE047' },
  { id: 111, kind: 'peel', tx: -280, ty: -140, rot: -470, scale: 2.2, delayMs: 42, color: '#EAB308' },
  { id: 112, kind: 'peel', tx: 295, ty: 145, rot: 440, scale: 2.25, delayMs: 38, color: '#FACC15' },
  // High-velocity fiery sparks & embers
  { id: 113, kind: 'ember', tx: -520, ty: -90, rot: -160, scale: 2.4, delayMs: 0, color: '#FF6B00' },
  { id: 114, kind: 'ember', tx: 525, ty: 85, rot: 170, scale: 2.35, delayMs: 8, color: '#EF4444' },
  { id: 115, kind: 'ember', tx: -260, ty: -370, rot: -195, scale: 2.2, delayMs: 16, color: '#F97316' },
  { id: 116, kind: 'ember', tx: 270, ty: -360, rot: 210, scale: 2.25, delayMs: 12, color: '#FBBF24' },
  { id: 117, kind: 'ember', tx: -460, ty: 160, rot: -130, scale: 2.1, delayMs: 24, color: '#FB923C' },
  { id: 118, kind: 'ember', tx: 465, ty: 175, rot: 145, scale: 2.15, delayMs: 20, color: '#EF4444' },
  { id: 119, kind: 'ember', tx: -110, ty: 365, rot: -85, scale: 2.0, delayMs: 32, color: '#F59E0B' },
  { id: 120, kind: 'ember', tx: 120, ty: 355, rot: 95, scale: 2.05, delayMs: 28, color: '#FF6B00' },
  { id: 121, kind: 'ember', tx: -340, ty: -290, rot: -175, scale: 1.9, delayMs: 36, color: '#FDE047' },
  { id: 122, kind: 'ember', tx: 350, ty: -285, rot: 185, scale: 1.95, delayMs: 30, color: '#F97316' },
  { id: 123, kind: 'ember', tx: -340, ty: 295, rot: -115, scale: 1.85, delayMs: 40, color: '#EF4444' },
  { id: 124, kind: 'ember', tx: 345, ty: 280, rot: 125, scale: 1.9, delayMs: 34, color: '#FBBF24' },
  { id: 125, kind: 'ember', tx: 0, ty: -390, rot: 60, scale: 2.3, delayMs: 10, color: '#FFFBEB' },
  { id: 126, kind: 'ember', tx: -25, ty: 375, rot: -60, scale: 2.1, delayMs: 22, color: '#FB923C' },
  // Billowing full-window smoke clouds
  { id: 127, kind: 'smoke', tx: -180, ty: -120, rot: -35, scale: 3.1, delayMs: 35, color: '#94A3B8' },
  { id: 128, kind: 'smoke', tx: 190, ty: -110, rot: 40, scale: 2.9, delayMs: 50, color: '#64748B' },
  { id: 129, kind: 'smoke', tx: 0, ty: -185, rot: 15, scale: 3.3, delayMs: 65, color: '#CBD5E1' },
  { id: 130, kind: 'smoke', tx: -145, ty: 115, rot: -25, scale: 2.8, delayMs: 55, color: '#94A3B8' },
  { id: 131, kind: 'smoke', tx: 150, ty: 120, rot: 30, scale: 2.75, delayMs: 70, color: '#64748B' },
  { id: 132, kind: 'smoke', tx: 0, ty: 10, rot: 0, scale: 3.5, delayMs: 45, color: '#CBD5E1' },
];

export interface InteractiveBananaProps {
  mode?: 'shake' | 'inflate';
  respawnDelayMs?: number;
  explodedHint?: string;
  isDark?: boolean;
  onExplode?: () => void;
  onRespawn?: () => void;
}

export const InteractiveBanana: React.FC<InteractiveBananaProps> = ({
  mode = 'shake',
  respawnDelayMs = RESPAWN_DELAY_MS,
  explodedHint,
  isDark = true,
  onExplode,
  onRespawn,
}) => {
  const isInflateMode = mode === 'inflate';
  const maxClicks = isInflateMode ? MAX_CLICKS_INFLATE : MAX_CLICKS_SHAKE;

  const [clickCount, setClickCount] = useState(0);
  const [shakeSeq, setShakeSeq] = useState(0);
  const [shakeDir, setShakeDir] = useState<'left' | 'right' | null>(null);
  const [exploded, setExploded] = useState(false);
  const [hintPhase, setHintPhase] = useState<'hidden' | 'visible' | 'fading'>('hidden');
  const [justRespawned, setJustRespawned] = useState(false);
  const [portalActive, setPortalActive] = useState(false);
  const [maxBananaPx, setMaxBananaPx] = useState(() =>
    typeof window !== 'undefined'
      ? Math.max(240, Math.round(Math.min(window.innerWidth, window.innerHeight) * 0.82))
      : 540
  );
  const [blastOrigin, setBlastOrigin] = useState<{
    x: number;
    y: number;
    key: number;
    mega: boolean;
  } | null>(null);

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const portalButtonRef = useRef<HTMLButtonElement | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const respawnTimerRef = useRef<number | null>(null);
  const hintShowTimerRef = useRef<number | null>(null);
  const hintFadeTimerRef = useRef<number | null>(null);
  const blastCleanupRef = useRef<number | null>(null);
  const respawnBadgeTimerRef = useRef<number | null>(null);
  const windowShakeTimerRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);

  // Smooth 60fps continuous inflation physics state (no React re-render per frame!)
  const progressRef = useRef(0); // current rendered 0..1
  const targetProgressRef = useRef(0); // target 0..1
  const isShrinkingRef = useRef(false);
  const lastFrameTsRef = useRef(0);
  const anchorRef = useRef({ x: 0, y: 0 });
  const maxBananaPxRef = useRef(maxBananaPx);
  maxBananaPxRef.current = maxBananaPx;

  const onExplodeRef = useRef(onExplode);
  const onRespawnRef = useRef(onRespawn);
  onExplodeRef.current = onExplode;
  onRespawnRef.current = onRespawn;

  const refreshAnchorAndViewport = () => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 760;
    const nextMax = Math.max(240, Math.round(Math.min(vw, vh) * 0.82));
    maxBananaPxRef.current = nextMax;
    setMaxBananaPx(nextMax);

    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      anchorRef.current = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
  };

  const computeTransformForProgress = (p: number) => {
    const clamped = Math.min(1, Math.max(0, p));
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 760;
    const originX = anchorRef.current.x || vw - 110;
    const originY = anchorRef.current.y || 24;
    const maxPx = maxBananaPxRef.current;

    // Ease-in position curve: barely drifts on early clicks, then glides faster into center as it gets huge
    const posT = Math.pow(clamped, 2.2);
    const curX = originX + (vw / 2 - originX) * posT;
    const curY = originY + (vh / 2 - originY) * posT;

    // Smooth progressive size curve: noticeable puff at first, accelerating smoothly to ~82% viewport
    const sizeT = Math.pow(clamped, 1.55);
    const sizePx = 18 + (maxPx - 18) * sizeT;
    const scale = sizePx / maxPx;

    return { curX, curY, sizePx, scale, maxPx };
  };

  const applyPortalTransform = (p: number) => {
    const el = portalButtonRef.current;
    if (!el) return;
    const { curX, curY, scale, maxPx } = computeTransformForProgress(p);
    el.style.transform = `translate3d(${(curX - maxPx / 2).toFixed(2)}px, ${(curY - maxPx / 2).toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;
  };

  const stopAnimationLoop = () => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  };

  const startAnimationLoop = () => {
    if (rafIdRef.current !== null) return;
    lastFrameTsRef.current = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTsRef.current) / 1000));
      lastFrameTsRef.current = now;

      if (isShrinkingRef.current) {
        // Gradually deflate target continuously down to 0
        targetProgressRef.current = Math.max(
          0,
          targetProgressRef.current - SHRINK_RATE_PER_SEC * dt
        );
        const approxClicks = Math.round(targetProgressRef.current * (MAX_CLICKS_INFLATE - 1));
        setClickCount((prev) => (prev !== approxClicks ? approxClicks : prev));
      }

      // Smooth frame-rate-independent exponential damping toward targetProgress
      const dampSpeed = isShrinkingRef.current ? 7.5 : 13.5;
      const alpha = 1 - Math.exp(-dampSpeed * dt);
      progressRef.current += (targetProgressRef.current - progressRef.current) * alpha;

      applyPortalTransform(progressRef.current);

      // Snap cleanly back into resting top-bar slot once fully shrunk
      if (targetProgressRef.current <= 0.0001 && progressRef.current <= 0.0025) {
        progressRef.current = 0;
        targetProgressRef.current = 0;
        isShrinkingRef.current = false;
        rafIdRef.current = null;
        setClickCount(0);
        setShakeDir(null);
        setPortalActive(false);
        return;
      }

      // Pause rAF while resting at an inflated plateau waiting for next click or shrink timer
      if (
        !isShrinkingRef.current &&
        Math.abs(targetProgressRef.current - progressRef.current) < 0.0004
      ) {
        progressRef.current = targetProgressRef.current;
        applyPortalTransform(progressRef.current);
        rafIdRef.current = null;
        return;
      }

      rafIdRef.current = window.requestAnimationFrame(step);
    };

    rafIdRef.current = window.requestAnimationFrame(step);
  };

  const stopPauseTimer = () => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  };

  const clearWindowShake = () => {
    if (windowShakeTimerRef.current !== null) {
      window.clearTimeout(windowShakeTimerRef.current);
      windowShakeTimerRef.current = null;
    }
    if (typeof document !== 'undefined') {
      document.getElementById('root')?.classList.remove('banana-mega-window-shake');
    }
  };

  const clearTimers = () => {
    stopPauseTimer();
    stopAnimationLoop();
    clearWindowShake();
    if (respawnTimerRef.current !== null) {
      window.clearTimeout(respawnTimerRef.current);
      respawnTimerRef.current = null;
    }
    if (hintShowTimerRef.current !== null) {
      window.clearTimeout(hintShowTimerRef.current);
      hintShowTimerRef.current = null;
    }
    if (hintFadeTimerRef.current !== null) {
      window.clearTimeout(hintFadeTimerRef.current);
      hintFadeTimerRef.current = null;
    }
    if (blastCleanupRef.current !== null) {
      window.clearTimeout(blastCleanupRef.current);
      blastCleanupRef.current = null;
    }
    if (respawnBadgeTimerRef.current !== null) {
      window.clearTimeout(respawnBadgeTimerRef.current);
      respawnBadgeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  // Immediately place newly mounted portal at current progressRef (starts at exact top-bar pixel on click 1!)
  useEffect(() => {
    if (portalActive) {
      applyPortalTransform(progressRef.current);
      startAnimationLoop();
    }
  }, [portalActive]);

  // Keep anchor & viewport accurate on window resize while portal is active
  useEffect(() => {
    if (!isInflateMode || !portalActive) return;
    const onResize = () => {
      refreshAnchorAndViewport();
      applyPortalTransform(progressRef.current);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isInflateMode, portalActive]);

  const triggerWindowShake = () => {
    if (typeof document === 'undefined') return;
    const rootEl = document.getElementById('root');
    if (!rootEl) return;
    clearWindowShake();
    rootEl.classList.remove('banana-mega-window-shake');
    void rootEl.offsetWidth;
    rootEl.classList.add('banana-mega-window-shake');
    windowShakeTimerRef.current = window.setTimeout(() => {
      rootEl.classList.remove('banana-mega-window-shake');
      windowShakeTimerRef.current = null;
    }, 500);
  };

  const handleClick = () => {
    if (exploded) return;

    stopPauseTimer();

    if (isInflateMode) {
      refreshAnchorAndViewport();
      isShrinkingRef.current = false;
    }

    // If user clicks mid-shrink, build cleanly from the current visual level rather than jumping
    const currentEffectiveCount = isInflateMode
      ? Math.max(clickCount, Math.floor(progressRef.current * (MAX_CLICKS_INFLATE - 1)))
      : clickCount;
    const nextCount = currentEffectiveCount + 1;
    setJustRespawned(false);

    if (nextCount >= maxClicks) {
      stopAnimationLoop();
      if (isInflateMode) {
        const { curX, curY } = computeTransformForProgress(Math.max(progressRef.current, 0.95));
        setBlastOrigin({
          x: curX,
          y: curY,
          key: Date.now(),
          mega: true,
        });
        progressRef.current = 0;
        targetProgressRef.current = 0;
        isShrinkingRef.current = false;
        setPortalActive(false);
        triggerWindowShake();
      } else {
        const rect = buttonRef.current?.getBoundingClientRect();
        if (rect) {
          setBlastOrigin({
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
            key: Date.now(),
            mega: false,
          });
        }
      }

      setClickCount(0);
      setShakeDir(null);
      setExploded(true);
      setHintPhase('hidden');
      onExplodeRef.current?.();

      const hintSchedule = getBananaHintSchedule(respawnDelayMs);

      blastCleanupRef.current = window.setTimeout(
        () => {
          setBlastOrigin(null);
        },
        isInflateMode ? 1450 : 1050
      );

      if (explodedHint) {
        hintShowTimerRef.current = window.setTimeout(() => {
          setHintPhase('visible');
          hintShowTimerRef.current = null;
        }, hintSchedule.showDelayMs);

        hintFadeTimerRef.current = window.setTimeout(() => {
          setHintPhase('fading');
          hintFadeTimerRef.current = null;
        }, hintSchedule.fadeOutStartMs);
      }

      respawnTimerRef.current = window.setTimeout(() => {
        setHintPhase('hidden');
        setExploded(false);
        setJustRespawned(true);
        onRespawnRef.current?.();
        respawnBadgeTimerRef.current = window.setTimeout(() => {
          setJustRespawned(false);
        }, 520);
      }, hintSchedule.respawnDelayMs);
      return;
    }

    // Odd clicks nudge left, even clicks nudge right
    setClickCount(nextCount);
    setShakeDir(nextCount % 2 === 1 ? 'left' : 'right');
    setShakeSeq((s) => s + 1);

    if (isInflateMode) {
      targetProgressRef.current = Math.min(1, nextCount / (MAX_CLICKS_INFLATE - 1));
      if (!portalActive) {
        // Start smoothly from exact resting position (progressRef = 0) with zero initial jump
        progressRef.current = 0;
        setPortalActive(true);
      } else {
        startAnimationLoop();
      }

      // Pause clicking -> smoothly deflate continuously all the way back to original spot & size
      resetTimerRef.current = window.setTimeout(() => {
        resetTimerRef.current = null;
        setShakeDir(null);
        isShrinkingRef.current = true;
        startAnimationLoop();
      }, SHRINK_PAUSE_MS);
    } else {
      // Standard shake mode: pause before the 10th click -> silently reset count back to 0
      resetTimerRef.current = window.setTimeout(() => {
        setClickCount(0);
        setShakeDir(null);
        resetTimerRef.current = null;
      }, PAUSE_RESET_MS);
    }
  };

  // Escalating tilt angle & fiery heat glow as streak climbs
  const shakeDeg = isInflateMode
    ? Math.min(24, 10 + clickCount * 0.75)
    : Math.min(38, 18 + clickCount * 2.3);

  const heatStart = isInflateMode ? 9 : 4;
  const heatPeak = isInflateMode ? 16 : 8;
  const heatRatio = Math.max(0, (clickCount - (heatStart - 1)) / Math.max(1, maxClicks - heatStart));
  const heatGlow =
    clickCount >= heatPeak
      ? isInflateMode
        ? 'drop-shadow(0 0 28px rgba(239, 68, 68, 0.95)) drop-shadow(0 0 14px rgba(251, 146, 60, 0.95))'
        : 'drop-shadow(0 0 10px rgba(239, 68, 68, 0.95)) drop-shadow(0 0 5px rgba(251, 146, 60, 0.95))'
      : clickCount >= heatStart
        ? `drop-shadow(0 0 ${Math.round((isInflateMode ? 10 : 5) + heatRatio * (isInflateMode ? 18 : 6))}px rgba(249, 115, 22, ${0.55 + heatRatio * 0.4}))`
        : 'none';

  const animClass = justRespawned
    ? 'banana-respawn-pop'
    : shakeDir === 'left'
      ? 'banana-shake-left'
      : shakeDir === 'right'
        ? 'banana-shake-right'
        : '';

  const showInflatedPortal = isInflateMode && portalActive && !exploded;
  const isCriticalMass = isInflateMode && clickCount >= 16;
  const initialPortalTransform = showInflatedPortal
    ? (() => {
        const { curX, curY, scale, maxPx } = computeTransformForProgress(progressRef.current);
        return `translate3d(${(curX - maxPx / 2).toFixed(2)}px, ${(curY - maxPx / 2).toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;
      })()
    : undefined;

  return (
    <>
      <span className="relative inline-flex items-center">
        <button
          ref={buttonRef}
          type="button"
          onClick={handleClick}
          disabled={exploded}
          aria-label="Interactive Banana"
          title={exploded ? undefined : '🍌'}
          className={`relative inline-flex items-center justify-center w-[28px] h-[28px] rounded-[7px] select-none transition-transform focus:outline-none ${
            exploded ? 'pointer-events-none cursor-default' : 'cursor-pointer hover:scale-110 active:scale-95'
          }`}
        >
          {exploded ? (
            <span
              className="pointer-events-none inline-block w-[12px] h-[12px] rounded-full banana-scorch-fade"
              style={{
                background:
                  'radial-gradient(circle, rgba(249,115,22,0.55) 0%, rgba(100,116,139,0.28) 55%, transparent 100%)',
              }}
            />
          ) : showInflatedPortal ? (
            // Reserve exact 28x28 navbar footprint while the giant banana floats smoothly in the top-layer portal
            <span className="inline-block w-[18px] h-[18px] opacity-0 pointer-events-none" aria-hidden="true">
              🍌
            </span>
          ) : (
            <span
              key={shakeSeq}
              className={`inline-block text-[18px] leading-none will-change-transform ${animClass}`}
              style={
                {
                  '--shake-deg': `${shakeDeg}deg`,
                  filter: heatGlow,
                } as React.CSSProperties
              }
            >
              🍌
            </span>
          )}
        </button>

        {/* Tiny non-clickable hidden-game whisper anchored to the empty banana slot until respawn */}
        {exploded && explodedHint && hintPhase !== 'hidden' && (
          <span
            role="status"
            aria-live="polite"
            className={`pointer-events-none select-none absolute left-0.5 top-1/2 whitespace-nowrap text-[10.5px] italic font-medium tracking-[0.02em] leading-none banana-hint-whisper ${
              isDark ? 'banana-hint-whisper-dark' : 'banana-hint-whisper-light'
            } ${hintPhase === 'fading' ? 'banana-hint-fading' : ''}`}
          >
            {explodedHint}
          </span>
        )}
      </span>

      {/* Smooth 60fps Giant Inflating Banana Portal (Top-Bar Mode Only) */}
      {showInflatedPortal &&
        createPortal(
          <button
            ref={portalButtonRef}
            type="button"
            onClick={handleClick}
            aria-label={`Inflating Banana (${clickCount} of ${MAX_CLICKS_INFLATE})`}
            className="fixed z-[9999] flex items-center justify-center select-none cursor-pointer bg-transparent border-0 p-0 focus:outline-none"
            style={{
              left: 0,
              top: 0,
              width: `${maxBananaPx}px`,
              height: `${maxBananaPx}px`,
              transform: initialPortalTransform,
              willChange: 'transform',
            }}
          >
            <span
              className={`inline-flex items-center justify-center w-full h-full ${isCriticalMass ? 'banana-critical-tremble' : ''}`}
            >
              <span
                key={shakeSeq}
                className={`inline-block leading-none will-change-transform ${animClass}`}
                style={
                  {
                    fontSize: `${Math.round(maxBananaPx * 0.88)}px`,
                    '--shake-deg': `${shakeDeg}deg`,
                    filter: heatGlow,
                  } as React.CSSProperties
                }
              >
                🍌
              </span>
            </span>
          </button>,
          document.body
        )}

      {/* Explosion Portal (Standard 10-Click Blast OR Mega Full-Window 20-Click Blast) */}
      {blastOrigin &&
        createPortal(
          blastOrigin.mega ? (
            <>
              {/* Brief Full-Window Golden-White Flash */}
              <div
                key={`flash-${blastOrigin.key}`}
                className="banana-mega-flash pointer-events-none fixed inset-0 z-[9998]"
                style={{
                  background:
                    'radial-gradient(circle at center, rgba(255,251,235,0.95) 0%, rgba(253,224,71,0.75) 38%, rgba(249,115,22,0.45) 75%, rgba(239,68,68,0.18) 100%)',
                }}
              />
              <div
                key={blastOrigin.key}
                className="pointer-events-none fixed z-[9999]"
                style={{
                  left: blastOrigin.x,
                  top: blastOrigin.y,
                  width: 0,
                  height: 0,
                }}
              >
                {/* Giant Incandescent Core */}
                <div
                  className="banana-mega-core absolute -left-[130px] -top-[130px] w-[260px] h-[260px] rounded-full"
                  style={{
                    background:
                      'radial-gradient(circle, #FFFBEB 0%, #FDE047 30%, #F97316 62%, rgba(239,68,68,0) 100%)',
                  }}
                />

                {/* Primary & Secondary Giant Fiery Shockwave Rings */}
                <div
                  className="banana-mega-ring absolute -left-[160px] -top-[160px] w-[320px] h-[320px] rounded-full border-[7px]"
                  style={{
                    borderColor: '#FB923C',
                    boxShadow:
                      '0 0 42px rgba(249, 115, 22, 0.95), inset 0 0 28px rgba(250, 204, 21, 0.85)',
                  }}
                />
                <div
                  className="banana-mega-ring absolute -left-[120px] -top-[120px] w-[240px] h-[240px] rounded-full border-[5px]"
                  style={{
                    borderColor: '#FDE047',
                    animationDelay: '70ms',
                    boxShadow:
                      '0 0 30px rgba(253, 224, 71, 0.9), inset 0 0 18px rgba(255, 251, 235, 0.85)',
                  }}
                />

                {/* Giant Flying Peels, Sparks & Billowing Smoke */}
                {MEGA_BLAST_PARTICLES.map((p) => (
                  <div
                    key={p.id}
                    className={
                      p.kind === 'smoke'
                        ? 'banana-mega-smoke absolute left-0 top-0'
                        : 'banana-mega-particle-fly absolute left-0 top-0'
                    }
                    style={
                      {
                        '--tx': `${p.tx}px`,
                        '--ty': `${p.ty}px`,
                        '--rot': `${p.rot}deg`,
                        '--sc': p.scale,
                        animationDelay: `${p.delayMs}ms`,
                      } as React.CSSProperties
                    }
                  >
                    {p.kind === 'peel' && (
                      <svg
                        width="22"
                        height="15"
                        viewBox="0 0 15 10"
                        className="-ml-[11px] -mt-[7.5px] drop-shadow-[0_2px_8px_rgba(249,115,22,0.9)]"
                      >
                        <path
                          d="M1 8.5C4.5 9.2 10.5 6.8 14 1.5C11.4 3.2 6.8 4.4 2.2 4.6C1.1 4.7 0.4 7.8 1 8.5Z"
                          fill={p.color}
                          stroke="#CA8A04"
                          strokeWidth="0.8"
                        />
                      </svg>
                    )}
                    {p.kind === 'ember' && (
                      <span
                        className="block w-[10px] h-[10px] -ml-[5px] -mt-[5px] rounded-full"
                        style={{
                          backgroundColor: p.color,
                          boxShadow: `0 0 14px ${p.color}, 0 0 5px #FEF08A`,
                        }}
                      />
                    )}
                    {p.kind === 'smoke' && (
                      <span
                        className="block w-[40px] h-[40px] -ml-[20px] -mt-[20px] rounded-full blur-[6px]"
                        style={{ backgroundColor: p.color, opacity: 0.48 }}
                      />
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div
              key={blastOrigin.key}
              className="pointer-events-none fixed z-[9999]"
              style={{
                left: blastOrigin.x,
                top: blastOrigin.y,
                width: 0,
                height: 0,
              }}
            >
              {/* Incandescent core flash */}
              <div
                className="banana-blast-core absolute -left-[26px] -top-[26px] w-[52px] h-[52px] rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, #FFFBEB 0%, #FDE047 32%, #F97316 64%, rgba(239,68,68,0) 100%)',
                }}
              />

              {/* Expanding fiery shockwave ring */}
              <div
                className="banana-blast-ring absolute -left-[34px] -top-[34px] w-[68px] h-[68px] rounded-full border-[3px]"
                style={{
                  borderColor: '#FB923C',
                  boxShadow:
                    '0 0 18px rgba(249, 115, 22, 0.9), inset 0 0 12px rgba(250, 204, 21, 0.75)',
                }}
              />

              {/* Flying golden banana peels, fiery sparks & smoke wisps */}
              {BLAST_PARTICLES.map((p) => (
                <div
                  key={p.id}
                  className={
                    p.kind === 'smoke'
                      ? 'banana-smoke-puff absolute left-0 top-0'
                      : 'banana-spark-fly absolute left-0 top-0'
                  }
                  style={
                    {
                      '--tx': `${p.tx}px`,
                      '--ty': `${p.ty}px`,
                      '--rot': `${p.rot}deg`,
                      '--sc': p.scale,
                      animationDelay: `${p.delayMs}ms`,
                    } as React.CSSProperties
                  }
                >
                  {p.kind === 'peel' && (
                    <svg
                      width="15"
                      height="10"
                      viewBox="0 0 15 10"
                      className="-ml-[7px] -mt-[5px] drop-shadow-[0_1px_4px_rgba(249,115,22,0.85)]"
                    >
                      <path
                        d="M1 8.5C4.5 9.2 10.5 6.8 14 1.5C11.4 3.2 6.8 4.4 2.2 4.6C1.1 4.7 0.4 7.8 1 8.5Z"
                        fill={p.color}
                        stroke="#CA8A04"
                        strokeWidth="0.8"
                      />
                    </svg>
                  )}
                  {p.kind === 'ember' && (
                    <span
                      className="block w-[7px] h-[7px] -ml-[3.5px] -mt-[3.5px] rounded-full"
                      style={{
                        backgroundColor: p.color,
                        boxShadow: `0 0 8px ${p.color}, 0 0 3px #FEF08A`,
                      }}
                    />
                  )}
                  {p.kind === 'smoke' && (
                    <span
                      className="block w-[16px] h-[16px] -ml-[8px] -mt-[8px] rounded-full blur-[3px]"
                      style={{ backgroundColor: p.color, opacity: 0.5 }}
                    />
                  )}
                </div>
              ))}
            </div>
          ),
          document.body
        )}
    </>
  );
};
