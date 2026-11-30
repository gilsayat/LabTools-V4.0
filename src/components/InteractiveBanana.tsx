import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const MAX_CLICKS_TO_BLOW = 10;
const PAUSE_RESET_MS = 1100;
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

export interface InteractiveBananaProps {
  onExplode?: () => void;
  onRespawn?: () => void;
}

export const InteractiveBanana: React.FC<InteractiveBananaProps> = ({
  onExplode,
  onRespawn,
}) => {
  const [clickCount, setClickCount] = useState(0);
  const [shakeSeq, setShakeSeq] = useState(0);
  const [shakeDir, setShakeDir] = useState<'left' | 'right' | null>(null);
  const [exploded, setExploded] = useState(false);
  const [justRespawned, setJustRespawned] = useState(false);
  const [blastOrigin, setBlastOrigin] = useState<{ x: number; y: number; key: number } | null>(null);

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const respawnTimerRef = useRef<number | null>(null);
  const blastCleanupRef = useRef<number | null>(null);
  const respawnBadgeTimerRef = useRef<number | null>(null);
  const onExplodeRef = useRef(onExplode);
  const onRespawnRef = useRef(onRespawn);
  onExplodeRef.current = onExplode;
  onRespawnRef.current = onRespawn;

  const clearTimers = () => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (respawnTimerRef.current !== null) {
      window.clearTimeout(respawnTimerRef.current);
      respawnTimerRef.current = null;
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

  const handleClick = () => {
    if (exploded) return;

    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }

    const nextCount = clickCount + 1;
    setJustRespawned(false);

    if (nextCount >= MAX_CLICKS_TO_BLOW) {
      // Capture exact center of the banana for the unclipped explosion overlay
      const rect = buttonRef.current?.getBoundingClientRect();
      if (rect) {
        setBlastOrigin({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          key: Date.now(),
        });
      }

      setClickCount(0);
      setShakeDir(null);
      setExploded(true);
      onExplodeRef.current?.();

      blastCleanupRef.current = window.setTimeout(() => {
        setBlastOrigin(null);
      }, 1050);

      respawnTimerRef.current = window.setTimeout(() => {
        setExploded(false);
        setJustRespawned(true);
        onRespawnRef.current?.();
        respawnBadgeTimerRef.current = window.setTimeout(() => {
          setJustRespawned(false);
        }, 520);
      }, RESPAWN_DELAY_MS);
      return;
    }

    // Odd clicks shake left, even clicks shake right
    setClickCount(nextCount);
    setShakeDir(nextCount % 2 === 1 ? 'left' : 'right');
    setShakeSeq((s) => s + 1);

    // Pause before the 10th click -> silently reset count back to 0
    resetTimerRef.current = window.setTimeout(() => {
      setClickCount(0);
      setShakeDir(null);
      resetTimerRef.current = null;
    }, PAUSE_RESET_MS);
  };

  // Escalating tilt angle & fiery heat glow as streak climbs from 1 to 9
  const shakeDeg = Math.min(38, 18 + clickCount * 2.3);
  const heatRatio = Math.max(0, (clickCount - 3) / 6); // starts glowing subtly at click 4, peaks at 9
  const heatGlow =
    clickCount >= 8
      ? 'drop-shadow(0 0 10px rgba(239, 68, 68, 0.95)) drop-shadow(0 0 5px rgba(251, 146, 60, 0.95))'
      : clickCount >= 5
        ? `drop-shadow(0 0 ${Math.round(5 + heatRatio * 6)}px rgba(249, 115, 22, ${0.55 + heatRatio * 0.4}))`
        : 'none';

  const animClass = justRespawned
    ? 'banana-respawn-pop'
    : shakeDir === 'left'
      ? 'banana-shake-left'
      : shakeDir === 'right'
        ? 'banana-shake-right'
        : '';

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleClick}
        aria-label="Interactive Banana"
        title="🍌"
        className="relative inline-flex items-center justify-center w-[28px] h-[28px] rounded-[7px] select-none cursor-pointer transition-transform hover:scale-110 active:scale-95 focus:outline-none"
      >
        {exploded ? (
          <span
            className="pointer-events-none inline-block w-[12px] h-[12px] rounded-full banana-scorch-fade"
            style={{
              background:
                'radial-gradient(circle, rgba(249,115,22,0.55) 0%, rgba(100,116,139,0.28) 55%, transparent 100%)',
            }}
          />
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

      {blastOrigin &&
        createPortal(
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
          </div>,
          document.body
        )}
    </>
  );
};
