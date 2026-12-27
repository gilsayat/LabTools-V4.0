import React, { useEffect, useRef, useState } from 'react';
import labtoolsGsLogo from '../assets/labtools-gs-logo.png';

interface SplashOverlayProps {
  onDone: () => void;
  getTargetRect?: () => DOMRect | null;
}

// Lightweight, compositor-only 3-stage timeline matching native SplashForm.cs
const STAGE1_FADE_MS = 860;
const STAGE2_START_MS = 1020;
const DOCK_START_MS = 2260;
const DOCK_GLIDE_DELAY_MS = 90;
const DOCK_GLIDE_DURATION_MS = 650;
const DOCK_PULSE_MS = DOCK_START_MS + 110 + DOCK_GLIDE_DURATION_MS - 30;
const FADE_OUT_MS = DOCK_START_MS + 800;
const TOTAL_DURATION_MS = DOCK_START_MS + 1000;

interface DockGeometry {
  dx: number;
  dy: number;
  scale: number;
  targetCenterX: number;
  targetCenterY: number;
}

export const SplashOverlay: React.FC<SplashOverlayProps> = ({ onDone, getTargetRect }) => {
  const [stage, setStage] = useState<1 | 2>(1);
  const [stage1Fading, setStage1Fading] = useState(false);
  const [docking, setDocking] = useState(false);
  const [dockGlideActive, setDockGlideActive] = useState(false);
  const [dockPulse, setDockPulse] = useState(false);
  const [dockGeometry, setDockGeometry] = useState<DockGeometry | null>(null);
  const [fadingOut, setFadingOut] = useState(false);

  const stage2BadgeRef = useRef<HTMLDivElement | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const getTargetRectRef = useRef(getTargetRect);
  getTargetRectRef.current = getTargetRect;
  const completedRef = useRef(false);

  const finishNow = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onDoneRef.current();
  };

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const tS1Fade = window.setTimeout(() => setStage1Fading(true), STAGE1_FADE_MS);
    const tStage2 = window.setTimeout(() => setStage(2), STAGE2_START_MS);

    if (prefersReducedMotion) {
      const tFadeShort = window.setTimeout(() => setFadingOut(true), DOCK_START_MS - 180);
      const tDoneShort = window.setTimeout(() => finishNow(), DOCK_START_MS);
      return () => {
        window.clearTimeout(tS1Fade);
        window.clearTimeout(tStage2);
        window.clearTimeout(tFadeShort);
        window.clearTimeout(tDoneShort);
      };
    }

    let rafId1 = 0;
    let rafId2 = 0;
    let tGlideStart = 0;

    const tDockStart = window.setTimeout(() => {
      const badgeRect = stage2BadgeRef.current?.getBoundingClientRect();
      const targetRect = getTargetRectRef.current?.() ?? null;

      if (badgeRect && targetRect && badgeRect.width > 0 && targetRect.width > 0) {
        const startCenterX = badgeRect.left + badgeRect.width / 2;
        const startCenterY = badgeRect.top + badgeRect.height / 2;
        const targetCenterX = targetRect.left + targetRect.width / 2;
        const targetCenterY = targetRect.top + targetRect.height / 2;
        setDockGeometry({
          dx: targetCenterX - startCenterX,
          dy: targetCenterY - startCenterY,
          scale: Math.max(0.12, targetRect.width / badgeRect.width),
          targetCenterX,
          targetCenterY,
        });
      } else {
        const fallbackX = 24;
        const fallbackY = 20;
        const startCenterX = badgeRect
          ? badgeRect.left + badgeRect.width / 2
          : window.innerWidth / 2;
        const startCenterY = badgeRect
          ? badgeRect.top + badgeRect.height / 2
          : window.innerHeight / 2;
        setDockGeometry({
          dx: fallbackX - startCenterX,
          dy: fallbackY - startCenterY,
          scale: 20 / 108,
          targetCenterX: fallbackX,
          targetCenterY: fallbackY,
        });
      }

      setDocking(true);
      tGlideStart = window.setTimeout(() => {
        rafId1 = window.requestAnimationFrame(() => {
          rafId2 = window.requestAnimationFrame(() => {
            setDockGlideActive(true);
          });
        });
      }, DOCK_GLIDE_DELAY_MS);
    }, DOCK_START_MS);

    const tDockPulse = window.setTimeout(() => setDockPulse(true), DOCK_PULSE_MS);
    const tFade = window.setTimeout(() => setFadingOut(true), FADE_OUT_MS);
    const tDone = window.setTimeout(() => finishNow(), TOTAL_DURATION_MS);

    return () => {
      window.clearTimeout(tS1Fade);
      window.clearTimeout(tStage2);
      window.clearTimeout(tDockStart);
      window.clearTimeout(tGlideStart);
      window.clearTimeout(tDockPulse);
      window.clearTimeout(tFade);
      window.clearTimeout(tDone);
      if (rafId1) window.cancelAnimationFrame(rafId1);
      if (rafId2) window.cancelAnimationFrame(rafId2);
    };
  }, []);

  return (
    <div
      onClick={finishNow}
      title="Click to skip splash"
      className="fixed inset-0 z-50 flex items-center justify-center cursor-pointer select-none"
      style={{
        opacity: fadingOut ? 0 : 1,
        transition: 'opacity 200ms ease-out',
      }}
    >
      {/* Pure GPU opacity scrim (no expensive animated backdrop-filter blur) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundColor: 'rgba(11, 14, 19, 0.78)',
          opacity: docking ? 0 : 1,
          transition: 'opacity 380ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />

      {/* Crisp lightweight arrival ring right at the docked upper-left app logo */}
      {dockPulse && dockGeometry && (
        <div
          aria-hidden="true"
          className="lab-dock-pulse pointer-events-none fixed rounded-full border-[1.5px]"
          style={{
            left: `${dockGeometry.targetCenterX - 14}px`,
            top: `${dockGeometry.targetCenterY - 14}px`,
            width: '28px',
            height: '28px',
            borderColor: 'rgba(94, 234, 212, 0.9)',
          }}
        />
      )}

      {/* Centered lightweight stage container */}
      <div className="relative z-10 w-[340px] h-[236px] flex items-center justify-center">
        {/* STAGE 1: pixels / LAB TECHNICIAN — Created by Gil */}
        {stage === 1 && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center"
            style={{
              opacity: stage1Fading ? 0 : 1,
              transform: stage1Fading ? 'scale(0.96)' : 'scale(1)',
              transition: 'opacity 160ms ease-out, transform 160ms ease-out',
            }}
          >
            <div className="mb-5">
              <div
                className="lab-badge-snap relative w-[108px] h-[108px] rounded-[24px] p-[2.5px] shadow-[0_14px_32px_rgba(0,0,0,0.55)]"
                style={{
                  background:
                    'linear-gradient(135deg, #60A5FA 0%, #C084FC 35%, #FB923C 68%, #22D3EE 100%)',
                }}
              >
                <div className="relative w-full h-full rounded-[21.5px] bg-[#141722] flex flex-col items-center justify-center px-3 overflow-hidden">
                  <span className="text-[26px] font-bold tracking-[-0.03em] text-white leading-none">
                    pixels
                  </span>
                  <div className="lab-spectrum-sweep w-full h-[8.5px] mt-2 rounded-[2px] overflow-hidden grid grid-cols-6">
                    <span className="bg-[#EF4444]" />
                    <span className="bg-[#F59E0B]" />
                    <span className="bg-[#FACC15]" />
                    <span className="bg-[#22C55E]" />
                    <span className="bg-[#38BDF8]" />
                    <span className="bg-[#A855F7]" />
                  </div>
                  <span className="mt-1.5 text-[7.5px] font-bold tracking-[0.14em] text-slate-300 uppercase">
                    LAB TECHNICIAN
                  </span>
                </div>
              </div>
            </div>

            <div className="lab-text-glide text-[23px] font-bold tracking-[-0.01em] text-white leading-tight">
              Created by Gil
            </div>
            <div className="lab-text-glide-delay mt-1 text-[13px] font-semibold text-slate-200 leading-snug">
              Inspired by Hassan / MTP
            </div>
          </div>
        )}

        {/* STAGE 2 & STAGE 3: Lab Tools v4.4 -> Smooth 1.0s Glide to Upper-Left Logo */}
        {stage === 2 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="relative mb-5">
              {/* Single lightweight expanding teal pulse ring on Stage 2 entry */}
              {!docking && (
                <div
                  aria-hidden="true"
                  className="lab-aperture-pulse pointer-events-none absolute -inset-[10px] rounded-full border-[2px]"
                  style={{ borderColor: 'rgba(94, 234, 212, 0.85)' }}
                />
              )}

              {/* Smoothly gliding GS + LT Squircle Emblem (compositor transform only, zero jump) */}
              <div
                ref={stage2BadgeRef}
                className="relative w-[108px] h-[108px] will-change-transform"
                style={{
                  transform:
                    dockGlideActive && dockGeometry
                      ? `translate3d(${dockGeometry.dx}px, ${dockGeometry.dy}px, 0) scale(${dockGeometry.scale})`
                      : 'translate3d(0, 0, 0) scale(1)',
                  transition: `transform ${DOCK_GLIDE_DURATION_MS}ms cubic-bezier(0.65, 0, 0.35, 1)`,
                }}
              >
                <div className="lab-badge-snap relative w-full h-full rounded-[24px] overflow-hidden">
                  <img
                    src={labtoolsGsLogo}
                    alt="LabTools GS LT emblem"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain select-none pointer-events-none"
                    draggable={false}
                  />
                </div>
              </div>
            </div>

            {/* Stage 2 Typography fades out smoothly as emblem begins docking */}
            <div
              className="flex flex-col items-center"
              style={{
                opacity: docking ? 0 : 1,
                transition: 'opacity 150ms ease-out',
              }}
            >
              <div className="lab-text-glide flex items-baseline gap-2 leading-tight">
                <span className="text-[25px] font-bold tracking-[-0.01em] text-white">
                  Lab Tools
                </span>
                <span className="text-[14px] font-bold tracking-[0.02em] text-teal-300">
                  v4.4
                </span>
              </div>

              <div
                className="lab-title-flare mt-1.5 h-[1.5px] w-[136px] rounded-full"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(94, 234, 212, 0.2) 0%, rgba(94, 234, 212, 0.95) 50%, rgba(94, 234, 212, 0.2) 100%)',
                }}
              />

              <div className="lab-text-glide-delay mt-1.5 text-[10.5px] font-bold tracking-[0.14em] text-slate-200 uppercase leading-snug">
                LABTECH ORDER PRINTING SYSTEM
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
