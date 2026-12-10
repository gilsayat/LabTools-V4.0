import React, { useEffect, useRef, useState } from 'react';
import labtoolsGsLogo from '../assets/labtools-gs-logo.png';

interface SplashOverlayProps {
  onDone: () => void;
}

const STAGE_SWITCH_MS = 1080;
const TOTAL_DURATION_MS = 2660;

const TRANSITION_SPARK_ANGLES = [22, 67, 112, 157, 202, 247, 292, 337];
const GEAR_TEETH_ANGLES = Array.from({ length: 24 }, (_, i) => i * 15);
const IRIS_BLADE_ANGLES = [0, 60, 120, 180, 240, 300];

const ViewfinderBrackets: React.FC<{ accentColor: string }> = ({ accentColor }) => (
  <div className="lab-focus-brackets pointer-events-none absolute -inset-[16px]">
    <span
      className="absolute top-0 left-0 w-[18px] h-[18px] border-t-[2px] border-l-[2px] rounded-tl-[5px]"
      style={{ borderColor: accentColor, filter: `drop-shadow(0 0 6px ${accentColor})` }}
    />
    <span
      className="absolute top-0 right-0 w-[18px] h-[18px] border-t-[2px] border-r-[2px] rounded-tr-[5px]"
      style={{ borderColor: accentColor, filter: `drop-shadow(0 0 6px ${accentColor})` }}
    />
    <span
      className="absolute bottom-0 left-0 w-[18px] h-[18px] border-b-[2px] border-l-[2px] rounded-bl-[5px]"
      style={{ borderColor: accentColor, filter: `drop-shadow(0 0 6px ${accentColor})` }}
    />
    <span
      className="absolute bottom-0 right-0 w-[18px] h-[18px] border-b-[2px] border-r-[2px] rounded-br-[5px]"
      style={{ borderColor: accentColor, filter: `drop-shadow(0 0 6px ${accentColor})` }}
    />
  </div>
);

/** Chamfered Mechanical Sci-Fi 4-Axis Servo Clamps with hydraulic struts */
const MechanicalServoClamps: React.FC = () => (
  <svg
    className="lab-mech-clamps pointer-events-none absolute -inset-[26px] w-[166px] h-[166px]"
    viewBox="0 0 166 166"
    fill="none"
    aria-hidden="true"
  >
    {[
      { sx: 1, sy: 1, tx: 0, ty: 0 },
      { sx: -1, sy: 1, tx: 166, ty: 0 },
      { sx: 1, sy: -1, tx: 0, ty: 166 },
      { sx: -1, sy: -1, tx: 166, ty: 166 },
    ].map((c, idx) => (
      <g key={idx} transform={`translate(${c.tx} ${c.ty}) scale(${c.sx} ${c.sy})`}>
        {/* Outer chassis hydraulic piston strut */}
        <line
          x1="4"
          y1="4"
          x2="16"
          y2="16"
          stroke="rgba(148, 163, 184, 0.52)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Chamfered clamp jaw */}
        <path
          d="M 15 34 L 15 20 L 20 15 L 34 15"
          stroke="#2DD4BF"
          strokeWidth="2.4"
          strokeLinecap="square"
          strokeLinejoin="miter"
          style={{ filter: 'drop-shadow(0 0 6px rgba(45, 212, 191, 0.85))' }}
        />
        {/* Inner lock indicator pin */}
        <circle cx="18.5" cy="18.5" r="1.8" fill="#CCFBF1" />
      </g>
    ))}
  </svg>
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
        backgroundColor: 'rgba(9, 12, 16, 0.68)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
      }}
    >
      {/* Frameless transparent floating logo — Mechanical Sci-Fi Aperture & Servo Lock */}
      <div
        className={`relative w-[420px] h-[300px] flex items-center justify-center transition-transform duration-200 ease-out will-change-transform ${
          fadingOut ? 'scale-95' : 'scale-100'
        }`}
      >
        {/* 6-Blade Mechanical Iris Shutter Release + Twin Machined Shockwaves + Sparks */}
        {aperturePulse && (
          <>
            <svg
              className="lab-mech-iris pointer-events-none absolute top-[18px] w-[174px] h-[174px]"
              viewBox="0 0 174 174"
              fill="none"
              aria-hidden="true"
            >
              <g transform="translate(87 87)">
                {IRIS_BLADE_ANGLES.map((deg) => (
                  <polygon
                    key={deg}
                    points="38,-12 72,-28 76,6 42,18"
                    transform={`rotate(${deg})`}
                    fill="rgba(15, 25, 32, 0.72)"
                    stroke="rgba(94, 234, 212, 0.78)"
                    strokeWidth="1.4"
                  />
                ))}
              </g>
            </svg>
            <div
              className="lab-aperture-pulse pointer-events-none absolute top-[34px] w-[142px] h-[142px] rounded-full border-[2px]"
              style={{
                borderColor: 'rgba(94, 234, 212, 0.92)',
                boxShadow:
                  '0 0 28px rgba(0, 212, 159, 0.58), inset 0 0 20px rgba(45, 212, 191, 0.42)',
              }}
            />
            <div
              className="lab-aperture-pulse-secondary pointer-events-none absolute top-[34px] w-[142px] h-[142px] rounded-full border-[1.5px] border-dashed"
              style={{
                borderColor: 'rgba(148, 163, 184, 0.65)',
                boxShadow: '0 0 16px rgba(16, 185, 129, 0.35)',
              }}
            />
            <div className="pointer-events-none absolute top-[105px] left-1/2 -translate-x-1/2 -translate-y-1/2 w-0 h-0">
              {TRANSITION_SPARK_ANGLES.map((deg, idx) => (
                <span
                  key={deg}
                  className="lab-spark-burst absolute left-0 top-0 h-[2.2px] rounded-full"
                  style={
                    {
                      width: idx % 2 === 0 ? '14px' : '9px',
                      background:
                        idx % 2 === 0
                          ? 'linear-gradient(90deg, rgba(94,234,212,0) 0%, #5EEAD4 60%, #FFFFFF 100%)'
                          : 'linear-gradient(90deg, rgba(0,212,159,0) 0%, #00D49F 65%, #99F6E4 100%)',
                      boxShadow: '0 0 8px rgba(45, 212, 191, 0.85)',
                      '--spark-angle': `${deg}deg`,
                      animationDelay: `${(idx % 3) * 26}ms`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          </>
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

              <ViewfinderBrackets accentColor="rgba(125, 211, 252, 0.9)" />

              <div
                className="lab-badge-snap relative w-[114px] h-[114px] rounded-[26px] p-[2.5px] shadow-[0_20px_48px_rgba(0,0,0,0.72)]"
                style={{
                  background:
                    'linear-gradient(135deg, #60A5FA 0%, #C084FC 35%, #FB923C 68%, #22D3EE 100%)',
                }}
              >
                <div className="relative w-full h-full rounded-[23.5px] bg-[#141722] flex flex-col items-center justify-center px-3 overflow-hidden">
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

        {/* STAGE 2: Mechanical Sci-Fi GS + LT Teal — Lab Tools v4.3 */}
        {stage === 2 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="relative mb-10">
              {/* Focused emerald-teal core illumination */}
              <div
                className="pointer-events-none absolute -inset-6 rounded-[36px] blur-2xl opacity-65"
                style={{
                  background:
                    'radial-gradient(circle at 50% 45%, rgba(0, 212, 159, 0.72) 0%, rgba(13, 148, 136, 0.36) 52%, rgba(6, 78, 59, 0) 100%)',
                }}
              />

              {/* Outer 24-Tooth Stepped Servo Stator Gear Ring */}
              <svg
                className="lab-mech-gear-outer pointer-events-none absolute -inset-[33px] w-[180px] h-[180px]"
                viewBox="0 0 180 180"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="90"
                  cy="90"
                  r="80"
                  stroke="rgba(148, 163, 184, 0.38)"
                  strokeWidth="1.4"
                />
                <g transform="translate(90 90)">
                  {GEAR_TEETH_ANGLES.map((deg, i) => {
                    const major = i % 6 === 0;
                    return (
                      <line
                        key={deg}
                        x1={major ? 74 : 77}
                        y1="0"
                        x2={major ? 86 : 83}
                        y2="0"
                        transform={`rotate(${deg})`}
                        stroke={major ? '#5EEAD4' : 'rgba(148, 163, 184, 0.45)'}
                        strokeWidth={major ? 2.4 : 1.3}
                        strokeLinecap="butt"
                      />
                    );
                  })}
                </g>
              </svg>

              {/* Inner Counter-Rotating 4-Lug Segmented Caliper Ring */}
              <svg
                className="lab-mech-gear-inner pointer-events-none absolute -inset-[22px] w-[158px] h-[158px]"
                viewBox="0 0 158 158"
                fill="none"
                aria-hidden="true"
              >
                <g transform="translate(79 79)">
                  {[0, 90, 180, 270].map((deg) => (
                    <g key={deg} transform={`rotate(${deg})`}>
                      <path
                        d="M 14 -68 A 69 69 0 0 1 65 -24"
                        stroke="rgba(45, 212, 191, 0.72)"
                        strokeWidth="2.1"
                        strokeLinecap="butt"
                      />
                      <line
                        x1="45"
                        y1="-45"
                        x2="51"
                        y2="-51"
                        stroke="#CCFBF1"
                        strokeWidth="2.6"
                        strokeLinecap="square"
                      />
                    </g>
                  ))}
                </g>
              </svg>

              {/* Articulated Chamfered Corner Servo Clamps with lock flash */}
              <MechanicalServoClamps />

              {/* Transparent GS + LT Squircle Emblem with vertical laser scan + diagonal bevel sheen */}
              <div className="lab-mech-badge relative w-[114px] h-[114px] rounded-[25px] overflow-hidden shadow-[0_22px_48px_rgba(0,0,0,0.75)]">
                <img
                  src={labtoolsGsLogo}
                  alt="LabTools GS LT emblem"
                  referrerPolicy="no-referrer"
                  className="relative z-10 w-full h-full object-contain select-none pointer-events-none"
                  draggable={false}
                />

                {/* Vertical Emerald Calibration Laser Scanline */}
                <div className="lab-mech-laser pointer-events-none absolute inset-x-0 top-0 z-20">
                  <div
                    className="h-[20px] w-full"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(0, 212, 159, 0) 0%, rgba(45, 212, 191, 0.36) 100%)',
                    }}
                  />
                  <div
                    className="h-[2px] w-full"
                    style={{
                      backgroundColor: '#CCFBF1',
                      boxShadow: '0 0 10px rgba(94, 234, 212, 0.95)',
                    }}
                  />
                </div>

                {/* Crisp diagonal metallic bevel sheen */}
                <div
                  className="lab-sheen-sweep-fast pointer-events-none absolute inset-y-0 -left-1/2 z-20 w-[52%]"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(230,255,250,0.54) 50%, transparent 100%)',
                  }}
                />
              </div>
            </div>

            <div
              className="lab-text-glide flex items-baseline gap-2.5 leading-tight"
              style={{ textShadow: '0 2px 16px rgba(0,0,0,0.9), 0 1px 3px rgba(0,0,0,0.95)' }}
            >
              <span className="text-[26px] font-bold tracking-[-0.01em] text-white">
                Lab Tools
              </span>
              <span className="text-[14.5px] font-bold tracking-[0.02em] text-teal-300">
                v4.3
              </span>
            </div>

            {/* Expanding precision-machined emerald-teal rail divider with end ticks */}
            <div className="lab-title-flare mt-1.5 flex items-center gap-1.5">
              <span className="w-[4px] h-[4px] rotate-45 bg-teal-300/90" />
              <span
                className="h-[1.5px] w-[144px] rounded-full"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(94, 234, 212, 0.2) 0%, rgba(94, 234, 212, 0.95) 50%, rgba(94, 234, 212, 0.2) 100%)',
                  boxShadow: '0 0 10px rgba(0, 212, 159, 0.65)',
                }}
              />
              <span className="w-[4px] h-[4px] rotate-45 bg-teal-300/90" />
            </div>

            <div
              className="lab-text-glide-delay mt-1.5 text-[11px] font-bold tracking-[0.14em] text-slate-200 uppercase leading-snug"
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
