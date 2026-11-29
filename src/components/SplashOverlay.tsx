import React, { useEffect, useState } from 'react';

interface SplashOverlayProps {
  onDone: () => void;
}

const STAGE_DURATION_MS = 780;
const TOTAL_DURATION_MS = 1600;

export const SplashOverlay: React.FC<SplashOverlayProps> = ({ onDone }) => {
  const [stage, setStage] = useState<1 | 2>(1);
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, Math.round((elapsed / (TOTAL_DURATION_MS - 120)) * 100));
      setProgress(pct);
      if (elapsed < TOTAL_DURATION_MS - 120) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    const t1 = window.setTimeout(() => setStage(2), STAGE_DURATION_MS);
    const t2 = window.setTimeout(() => setFadingOut(true), TOTAL_DURATION_MS - 160);
    const t3 = window.setTimeout(() => onDone(), TOTAL_DURATION_MS);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onDone]);

  return (
    <div
      onClick={onDone}
      title="Click to skip splash screen"
      className={`fixed inset-0 z-50 flex items-center justify-center cursor-pointer select-none transition-opacity duration-200 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 45%, rgba(28, 32, 42, 0.86) 0%, rgba(12, 14, 18, 0.94) 68%, rgba(8, 9, 12, 0.98) 100%)',
        backdropFilter: 'blur(12px)',
      }}
    >
      {/* Ambient blended glow behind card */}
      <div className="relative flex items-center justify-center px-4 w-full max-w-[440px]">
        <div
          className="pointer-events-none absolute -inset-6 rounded-[36px] opacity-40 blur-3xl transition-all duration-500"
          style={{
            background:
              stage === 1
                ? 'radial-gradient(circle at 45% 40%, rgba(56, 189, 248, 0.35), rgba(251, 146, 60, 0.22) 48%, transparent 72%)'
                : 'radial-gradient(circle at 50% 40%, rgba(217, 70, 239, 0.38), rgba(34, 211, 238, 0.30) 50%, transparent 74%)',
          }}
        />

        {/* Crisp gradient-rimmed obsidian launch card — blends seamlessly with backdrop */}
        <div
          className="relative w-full rounded-[22px] p-[1.5px] shadow-[0_28px_80px_rgba(0,0,0,0.75)]"
          style={{
            background:
              'linear-gradient(135deg, #38BDF8 0%, #6366F1 26%, #EC4899 52%, #F97316 76%, #2DD4BF 100%)',
          }}
        >
          <div
            className="relative rounded-[20.5px] px-8 pt-9 pb-6 overflow-hidden flex flex-col items-center justify-between min-h-[328px]"
            style={{
              background:
                'radial-gradient(circle at 50% 24%, #1E222E 0%, #14161E 56%, #0E1016 100%)',
            }}
          >
            {/* Subtle top glass sheen */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-[120px] opacity-35"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 100%)',
              }}
            />

            {/* Stage viewport */}
            <div className="relative w-full flex-1 flex items-center justify-center min-h-[210px]">
              {/* STAGE 1: pixels / LAB TECHNICIAN — Created by Gil */}
              <div
                className={`absolute inset-0 flex flex-col items-center justify-center transition-all duration-300 ${
                  stage === 1
                    ? 'opacity-100 scale-100'
                    : 'opacity-0 scale-95 pointer-events-none'
                }`}
              >
                <div className="relative mb-5">
                  <div
                    className="pointer-events-none absolute -inset-3 rounded-[26px] blur-xl opacity-55"
                    style={{
                      background:
                        'linear-gradient(135deg, #3B82F6 0%, #EC4899 45%, #F97316 75%, #22D3EE 100%)',
                    }}
                  />
                  <div
                    className="relative w-[108px] h-[108px] rounded-[24px] p-[2.5px]"
                    style={{
                      background:
                        'linear-gradient(135deg, #60A5FA 0%, #C084FC 35%, #FB923C 68%, #22D3EE 100%)',
                    }}
                  >
                    <div className="w-full h-full rounded-[21.5px] bg-[#141722] flex flex-col items-center justify-center px-3">
                      <span className="text-[26px] font-bold tracking-[-0.03em] text-white leading-none">
                        pixels
                      </span>
                      <div className="w-full h-[9px] mt-2 rounded-[2px] overflow-hidden grid grid-cols-6">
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

                <div className="text-[23px] font-semibold tracking-[-0.01em] text-white leading-tight">
                  Created by Gil
                </div>
                <div className="mt-1 text-[13px] font-medium text-slate-400">
                  Inspired by Hassan / MTP
                </div>
              </div>

              {/* STAGE 2: Lt — Lab Tools / LABTECH ORDER PRINTING SYSTEM */}
              <div
                className={`absolute inset-0 flex flex-col items-center justify-center transition-all duration-300 ${
                  stage === 2
                    ? 'opacity-100 scale-100'
                    : 'opacity-0 scale-105 pointer-events-none'
                }`}
              >
                <div className="relative mb-5">
                  <div
                    className="pointer-events-none absolute -inset-3.5 rounded-[28px] blur-xl opacity-65"
                    style={{
                      background:
                        'linear-gradient(135deg, #EC4899 0%, #A855F7 48%, #22D3EE 100%)',
                    }}
                  />
                  <div
                    className="relative w-[108px] h-[108px] rounded-[24px] p-[2.5px]"
                    style={{
                      background:
                        'linear-gradient(135deg, #F43F5E 0%, #D946EF 45%, #22D3EE 100%)',
                    }}
                  >
                    <div
                      className="w-full h-full rounded-[21.5px] flex items-center justify-center"
                      style={{
                        background:
                          'radial-gradient(circle at 30% 25%, #3B1246 0%, #1B0E2E 58%, #101624 100%)',
                      }}
                    >
                      <span className="text-[48px] font-bold tracking-[-0.04em] text-white leading-none">
                        Lt
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-[26px] font-bold tracking-[-0.01em] text-white leading-tight">
                  Lab Tools
                </div>
                <div className="mt-1 text-[11px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
                  LABTECH ORDER PRINTING SYSTEM
                </div>
              </div>
            </div>

            {/* Real-time animated spectrum progress bar & v4.0 footer */}
            <div className="w-full mt-5">
              <div className="w-full h-[3px] rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${progress}%`,
                    background:
                      'linear-gradient(90deg, #6366F1 0%, #EC4899 35%, #F59E0B 68%, #22D3EE 100%)',
                  }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[10px] font-mono tracking-[0.08em] text-slate-400">
                <span>LOADING WORKFLOW MODULES...</span>
                <span className="tabular-nums font-semibold text-slate-300">
                  v4.0
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
