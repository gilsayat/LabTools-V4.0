import React, { useEffect, useRef, useState } from 'react';

interface SplashOverlayProps {
  onDone: () => void;
}

const STAGE_SWITCH_MS = 1080;
const TOTAL_DURATION_MS = 2420;

const ViewfinderBrackets: React.FC<{ accentColor: string }> = ({ accentColor }) => (
  <div className="lab-focus-brackets pointer-events-none absolute -inset-[16px]">
    {/* Top-Left */}
    <span
      className="absolute top-0 left-0 w-[18px] h-[18px] border-t-[2px] border-l-[2px] rounded-tl-[5px]"
      style={{
        borderColor: accentColor,
        filter: `drop-shadow(0 0 6px ${accentColor})`,
      }}
    />
    {/* Top-Right */}
    <span
      className="absolute top-0 right-0 w-[18px] h-[18px] border-t-[2px] border-r-[2px] rounded-tr-[5px]"
      style={{
        borderColor: accentColor,
        filter: `drop-shadow(0 0 6px ${accentColor})`,
      }}
    />
    {/* Bottom-Left */}
    <span
      className="absolute bottom-0 left-0 w-[18px] h-[18px] border-b-[2px] border-l-[2px] rounded-bl-[5px]"
      style={{
        borderColor: accentColor,
        filter: `drop-shadow(0 0 6px ${accentColor})`,
      }}
    />
    {/* Bottom-Right */}
    <span
      className="absolute bottom-0 right-0 w-[18px] h-[18px] border-b-[2px] border-r-[2px] rounded-br-[5px]"
      style={{
        borderColor: accentColor,
        filter: `drop-shadow(0 0 6px ${accentColor})`,
      }}
    />
  </div>
);

export const SplashOverlay: React.FC<SplashOverlayProps> = ({ onDone }) => {
  const [stage, setStage] = useState<1 | 2>(1);
  const [aperturePulse, setAperturePulse] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const completedRef = useRef(false);

  const finishNow = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onDoneRef.current();
  };

  useEffect(() => {
    const tPulse = window.setTimeout(() => setAperturePulse(true), STAGE_SWITCH_MS - 60);
    const tStage2 = window.setTimeout(() => setStage(2), STAGE_SWITCH_MS);
    const tFade = window.setTimeout(() => setFadingOut(true), TOTAL_DURATION_MS - 240);
    const tDone = window.setTimeout(() => finishNow(), TOTAL_DURATION_MS);

    return () => {
      window.clearTimeout(tPulse);
      window.clearTimeout(tStage2);
      window.clearTimeout(tFade);
      window.clearTimeout(tDone);
    };
  }, []);

  return (
    <div
      onClick={finishNow}
      title="Click to skip splash"
      className={`fixed inset-0 z-50 flex items-center justify-center cursor-pointer select-none transition-opacity duration-200 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
      style={{
        backgroundColor: 'rgba(10, 12, 18, 0.62)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
      }}
    >
      {/* Frameless transparent floating logo — Shutter Focus Lock & Diagonal Light Sweep */}
      <div
        className={`relative w-[420px] h-[300px] flex items-center justify-center transition-transform duration-200 ease-out will-change-transform ${
          fadingOut ? 'scale-95' : 'scale-100'
        }`}
      >
        {/* Expanding optical aperture ring flash concentrically around badge center */}
        {aperturePulse && (
          <div
            className="lab-aperture-pulse pointer-events-none absolute top-[34px] w-[142px] h-[142px] rounded-full border-[2px]"
            style={{
              borderColor: 'rgba(125, 211, 252, 0.85)',
              boxShadow:
                '0 0 28px rgba(217, 70, 239, 0.55), inset 0 0 20px rgba(34, 211, 238, 0.45)',
            }}
          />
        )}

        {/* STAGE 1: pixels / LAB TECHNICIAN — Created by Gil */}
        {stage === 1 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="relative mb-9">
              <div
                className="pointer-events-none absolute -inset-5 rounded-[34px] blur-2xl opacity-60"
                style={{
                  background:
                    'linear-gradient(135deg, #3B82F6 0%, #EC4899 45%, #F97316 75%, #22D3EE 100%)',
                }}
              />

              {/* Camera Viewfinder Focus Lock Brackets */}
              <ViewfinderBrackets accentColor="rgba(125, 211, 252, 0.9)" />

              <div
                className="lab-badge-snap relative w-[114px] h-[114px] rounded-[26px] p-[2.5px] shadow-[0_20px_48px_rgba(0,0,0,0.72)]"
                style={{
                  background:
                    'linear-gradient(135deg, #60A5FA 0%, #C084FC 35%, #FB923C 68%, #22D3EE 100%)',
                }}
              >
                <div className="relative w-full h-full rounded-[23.5px] bg-[#141722] flex flex-col items-center justify-center px-3 overflow-hidden">
                  {/* Diagonal specular lens light sweep */}
                  <div
                    className="lab-sheen-sweep pointer-events-none absolute inset-y-0 -left-1/2 w-[56%]"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.42) 50%, transparent 100%)',
                    }}
                  />

                  <span className="relative z-10 text-[28px] font-bold tracking-[-0.03em] text-white leading-none">
                    pixels
                  </span>
                  <div className="lab-spectrum-sweep relative z-10 w-full h-[9px] mt-2 rounded-[2px] overflow-hidden grid grid-cols-6">
                    <span className="bg-[#EF4444]" />
                    <span className="bg-[#F59E0B]" />
                    <span className="bg-[#FACC15]" />
                    <span className="bg-[#22C55E]" />
                    <span className="bg-[#38BDF8]" />
                    <span className="bg-[#A855F7]" />
                  </div>
                  <span className="relative z-10 mt-1.5 text-[7.5px] font-bold tracking-[0.14em] text-slate-300 uppercase">
                    LAB TECHNICIAN
                  </span>
                </div>
              </div>
            </div>

            <div
              className="lab-text-glide text-[24px] font-bold tracking-[-0.01em] text-white leading-tight"
              style={{ textShadow: '0 2px 16px rgba(0,0,0,0.9), 0 1px 3px rgba(0,0,0,0.95)' }}
            >
              Created by Gil
            </div>
            <div
              className="lab-text-glide-delay mt-1.5 text-[13px] font-semibold text-slate-200 leading-snug"
              style={{ textShadow: '0 2px 12px rgba(0,0,0,0.9), 0 1px 2px rgba(0,0,0,0.95)' }}
            >
              Inspired by Hassan / MTP
            </div>
          </div>
        )}

        {/* STAGE 2: Lt — Lab Tools v4.1 / LABTECH ORDER PRINTING SYSTEM */}
        {stage === 2 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="relative mb-9">
              <div
                className="pointer-events-none absolute -inset-5 rounded-[34px] blur-2xl opacity-65"
                style={{
                  background:
                    'linear-gradient(135deg, #EC4899 0%, #A855F7 48%, #22D3EE 100%)',
                }}
              />

              {/* Re-locking Camera Viewfinder Focus Brackets */}
              <ViewfinderBrackets accentColor="rgba(232, 121, 249, 0.92)" />

              <div
                className="lab-badge-snap relative w-[114px] h-[114px] rounded-[26px] p-[2.5px] shadow-[0_20px_48px_rgba(0,0,0,0.72)]"
                style={{
                  background:
                    'linear-gradient(135deg, #F43F5E 0%, #D946EF 45%, #22D3EE 100%)',
                }}
              >
                <div
                  className="relative w-full h-full rounded-[23.5px] flex items-center justify-center overflow-hidden"
                  style={{
                    background:
                      'radial-gradient(circle at 30% 25%, #3B1246 0%, #1B0E2E 58%, #101624 100%)',
                  }}
                >
                  {/* Second diagonal specular lens light sweep */}
                  <div
                    className="lab-sheen-sweep pointer-events-none absolute inset-y-0 -left-1/2 w-[56%]"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.48) 50%, transparent 100%)',
                    }}
                  />

                  <span className="relative z-10 text-[48px] font-bold tracking-[-0.04em] text-white leading-none">
                    Lt
                  </span>
                </div>
              </div>
            </div>

            <div
              className="lab-text-glide flex items-baseline gap-2.5 leading-tight"
              style={{ textShadow: '0 2px 16px rgba(0,0,0,0.9), 0 1px 3px rgba(0,0,0,0.95)' }}
            >
              <span className="text-[26px] font-bold tracking-[-0.01em] text-white">
                Lab Tools
              </span>
              <span className="text-[14.5px] font-bold tracking-[0.02em] text-sky-300">
                v4.92
              </span>
            </div>
            <div
              className="lab-text-glide-delay mt-2 text-[11px] font-bold tracking-[0.14em] text-slate-200 uppercase leading-snug"
              style={{ textShadow: '0 2px 12px rgba(0,0,0,0.9), 0 1px 2px rgba(0,0,0,0.95)' }}
            >
              LABTECH ORDER PRINTING SYSTEM
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
