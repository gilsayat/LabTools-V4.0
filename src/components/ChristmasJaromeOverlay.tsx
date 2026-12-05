import React, { useEffect, useRef } from 'react';
import jaromePortraitUrl from '../assets/jarome-portrait.jpg';
import { buildJaromeHeadSprites, JaromeHeadSprites } from '../lib/feedJaromeSprite';
import { ChristmasJaromeAudio } from '../lib/christmasJaromeAudio';

export function isChristmasCameoTrigger(rawQuery: string): boolean {
  const normalized = rawQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  return normalized === 'christmas' || normalized === 'merry christmas';
}

interface ChristmasJaromeOverlayProps {
  open: boolean;
  runKey: number;
  onFinish: () => void;
}

type FaceExpression = 'sneaky' | 'shock' | 'dizzy' | 'panic' | 'strain' | 'guilty';

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  swayAmp: number;
  swayFreq: number;
  depth: 0 | 1 | 2;
  rot: number;
  vrot: number;
}

type GiftKind = 'giftRed' | 'giftGreen' | 'giftBlue' | 'candyCane' | 'ornament' | 'banana';

interface SpilledProp {
  kind: GiftKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  bounces: number;
  collected: boolean;
  collectStartX: number;
  collectStartY: number;
  collectDelay: number;
}

interface SweatDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  r: number;
}

interface ImpactSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const TOTAL_DURATION = 15.2;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

export const ChristmasJaromeOverlay: React.FC<ChristmasJaromeOverlayProps> = ({
  open,
  runKey,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    if (!open) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const audio = new ChristmasJaromeAudio();
    audio.unlock();

    // Load Jarome's bundled portrait into the split-jaw organic head sprite cutout
    let headSprites: JaromeHeadSprites | null = null;
    const portraitImg = new Image();
    portraitImg.onload = () => {
      headSprites = buildJaromeHeadSprites(portraitImg);
    };
    portraitImg.src = jaromePortraitUrl;

    // Locate the real Post Canvas Order button & card for physical Sneaky Santa collision
    const targetBtn = document.querySelector<HTMLElement>(
      '[data-christmas-target="post-canvas-btn"]'
    );
    const targetCard = document.querySelector<HTMLElement>(
      '[data-christmas-target="post-canvas-card"]'
    );

    const savedBtnStyles = targetBtn
      ? {
          transform: targetBtn.style.transform,
          transition: targetBtn.style.transition,
          transformOrigin: targetBtn.style.transformOrigin,
          willChange: targetBtn.style.willChange,
          position: targetBtn.style.position,
          zIndex: targetBtn.style.zIndex,
        }
      : null;

    const savedCardStyles = targetCard
      ? {
          transform: targetCard.style.transform,
          transition: targetCard.style.transition,
          willChange: targetCard.style.willChange,
        }
      : null;

    const shakeTimers: number[] = [];

    const restoreDomTargets = () => {
      while (shakeTimers.length > 0) {
        const id = shakeTimers.pop();
        if (id !== undefined) window.clearTimeout(id);
      }
      if (targetBtn && savedBtnStyles) {
        targetBtn.style.transform = savedBtnStyles.transform;
        targetBtn.style.transition = savedBtnStyles.transition;
        targetBtn.style.transformOrigin = savedBtnStyles.transformOrigin;
        targetBtn.style.willChange = savedBtnStyles.willChange;
        targetBtn.style.position = savedBtnStyles.position;
        targetBtn.style.zIndex = savedBtnStyles.zIndex;
      }
      if (targetCard && savedCardStyles) {
        targetCard.style.transform = savedCardStyles.transform;
        targetCard.style.transition = savedCardStyles.transition;
        targetCard.style.willChange = savedCardStyles.willChange;
      }
    };

    const setButtonTransform = (transform: string, transition: string) => {
      if (!targetBtn) return;
      targetBtn.style.willChange = 'transform';
      targetBtn.style.transformOrigin = 'center center';
      targetBtn.style.position = 'relative';
      targetBtn.style.zIndex = '45';
      targetBtn.style.transition = transition;
      targetBtn.style.transform = transform;
    };

    const triggerCardMicroShake = () => {
      if (!targetCard || reducedMotion) return;
      targetCard.style.willChange = 'transform';
      targetCard.style.transition = 'transform 85ms cubic-bezier(0.22, 1, 0.36, 1)';
      targetCard.style.transform = 'translate(5px, -2px) rotate(0.55deg)';
      shakeTimers.push(
        window.setTimeout(() => {
          if (!targetCard) return;
          targetCard.style.transition = 'transform 110ms ease-out';
          targetCard.style.transform = 'translate(-3px, 1px) rotate(-0.3deg)';
        }, 90)
      );
      shakeTimers.push(
        window.setTimeout(() => {
          if (!targetCard) return;
          targetCard.style.transition = 'transform 140ms ease-out';
          targetCard.style.transform = '';
        }, 210)
      );
    };

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(vw * dpr));
      canvas.height = Math.max(1, Math.round(vh * dpr));
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Measure anchor coordinates from the real Post Canvas Order button
    const measureTarget = () => {
      if (targetBtn) {
        const rect = targetBtn.getBoundingClientRect();
        if (rect.width > 20 && rect.height > 20) {
          return {
            btnLeft: rect.left,
            btnRight: rect.right,
            btnCenterX: rect.left + rect.width * 0.5,
            btnCenterY: rect.top + rect.height * 0.5,
            groundY: clamp(rect.bottom + 8, vh * 0.62, vh - 22),
          };
        }
      }
      return {
        btnLeft: vw * 0.38,
        btnRight: vw * 0.38 + 148,
        btnCenterX: vw * 0.38 + 74,
        btnCenterY: vh - 90,
        groundY: vh - 34,
      };
    };

    const anchor = measureTarget();
    const charScale = clamp(Math.min(vw / 1280, vh / 760), 0.78, 1.04);

    // Multi-depth snowfall pool
    const snowflakes: Snowflake[] = Array.from({ length: 108 }, (_, i) => {
      const depth = (i % 3) as 0 | 1 | 2;
      const r = depth === 0 ? 1.6 + Math.random() * 1.4 : depth === 1 ? 2.8 + Math.random() * 1.8 : 4.2 + Math.random() * 2.4;
      const vy = depth === 0 ? 32 + Math.random() * 22 : depth === 1 ? 54 + Math.random() * 28 : 78 + Math.random() * 34;
      return {
        x: Math.random() * vw,
        y: -Math.random() * vh,
        r,
        vy,
        vx: (Math.random() - 0.5) * 14,
        phase: Math.random() * Math.PI * 2,
        swayAmp: 10 + depth * 9 + Math.random() * 8,
        swayFreq: 0.7 + Math.random() * 0.9,
        depth,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 1.4,
      };
    });

    const spilledProps: SpilledProp[] = [];
    const sweatDrops: SweatDrop[] = [];
    const sparks: ImpactSpark[] = [];

    // One-shot milestone flags
    let firedPeekAudio = false;
    let firedBonk = false;
    let firedHideAudio = false;
    let firedScoopInit = false;
    let firedPush1 = false;
    let firedPatFix = false;
    let firedExitChime = false;
    let restoredOnExit = false;
    let lastStepSoundTime = 0;
    let stepCounter = 0;
    let lastSweatSpawnTime = 0;
    let scoopSoundCount = 0;
    let active = true;

    const spawnSpillProps = (originX: number, originY: number) => {
      const kinds: GiftKind[] = [
        'giftRed',
        'candyCane',
        'giftGreen',
        'ornament',
        'banana',
        'giftBlue',
        'candyCane',
        'ornament',
      ];
      kinds.forEach((kind, i) => {
        const spread = -1.1 + (i / (kinds.length - 1)) * 2.25;
        spilledProps.push({
          kind,
          x: originX + (Math.random() - 0.5) * 16,
          y: originY - 20 - Math.random() * 14,
          vx: spread * 145 + (Math.random() - 0.5) * 40,
          vy: -(195 + Math.random() * 145),
          rot: (Math.random() - 0.5) * 0.8,
          vrot: (Math.random() - 0.5) * 10,
          size: (kind === 'banana' ? 16 : 15 + Math.random() * 5) * charScale,
          bounces: 0,
          collected: false,
          collectStartX: 0,
          collectStartY: 0,
          collectDelay: i * 0.085,
        });
      });
    };

    const spawnImpactSparks = (x: number, y: number) => {
      const colors = ['#FACC15', '#FB923C', '#FFFFFF', '#F87171', '#38BDF8'];
      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.25;
        const spd = 95 + Math.random() * 160;
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.25,
          color: colors[i % colors.length],
          size: 4 + Math.random() * 4.5,
        });
      }
    };

    const spawnSweat = (headX: number, headY: number, dir: number) => {
      sweatDrops.push({
        x: headX + (Math.random() > 0.5 ? 24 : -24) * charScale,
        y: headY - 12 * charScale,
        vx: (Math.random() > 0.5 ? 1 : -1) * (24 + Math.random() * 34) + dir * 10,
        vy: -(55 + Math.random() * 45),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.25,
        r: (3.2 + Math.random() * 2.2) * charScale,
      });
    };

    // Drawing helpers
    const drawSnowflake = (f: Snowflake, alphaScale: number) => {
      const baseAlpha = f.depth === 0 ? 0.52 : f.depth === 1 ? 0.78 : 0.94;
      const alpha = baseAlpha * alphaScale;
      if (alpha <= 0.01) return;

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);

      // Subtle icy blue halo so snowflakes remain crisp in both Light and Dark themes
      ctx.fillStyle = `rgba(125, 195, 255, ${(alpha * 0.32).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, f.r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      if (f.depth === 2 && f.r > 4.6) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(-f.r, 0);
          ctx.lineTo(f.r, 0);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, f.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawRedSack = (
      x: number,
      y: number,
      scale: number,
      tilt: number,
      squish = 1,
      openMouth = false
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.scale(scale * (2 - squish), scale * squish);

      // Soft ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 22, 34, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Lumpy crimson Santa sack body
      const grad = ctx.createRadialGradient(-10, -8, 6, 0, 4, 42);
      grad.addColorStop(0, '#EF4444');
      grad.addColorStop(0.65, '#B91C1C');
      grad.addColorStop(1, '#7F1D1D');

      ctx.fillStyle = grad;
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-14, -24);
      ctx.bezierCurveTo(-36, -10, -40, 22, -16, 25);
      ctx.quadraticCurveTo(0, 28, 18, 25);
      ctx.bezierCurveTo(40, 22, 38, -8, 14, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sack fabric folds
      ctx.strokeStyle = 'rgba(254, 202, 202, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-12, 2, 14, 0.5, 2.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(13, 6, 11, 0.9, 2.5);
      ctx.stroke();

      // Ruffled sack top & golden drawstring rope
      if (openMouth) {
        ctx.fillStyle = '#450A0A';
        ctx.beginPath();
        ctx.ellipse(0, -25, 16, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#450A0A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-13, -23);
        ctx.lineTo(-19, -36);
        ctx.lineTo(-5, -31);
        ctx.lineTo(2, -38);
        ctx.lineTo(10, -31);
        ctx.lineTo(19, -35);
        ctx.lineTo(13, -23);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Gold rope tie
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -22);
      ctx.quadraticCurveTo(0, -18, 14, -22);
      ctx.stroke();

      // Small white snowflake stitch patch on sack
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(8, 2, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawSpilledProp = (p: SpilledProp) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      const s = p.size;

      if (p.kind === 'giftRed' || p.kind === 'giftGreen' || p.kind === 'giftBlue') {
        const boxColor =
          p.kind === 'giftRed' ? '#DC2626' : p.kind === 'giftGreen' ? '#16A34A' : '#2563EB';
        const ribbonColor = p.kind === 'giftRed' ? '#FACC15' : '#F8FAFC';

        ctx.fillStyle = boxColor;
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-s * 0.65, -s * 0.55, s * 1.3, s * 1.1, 3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = ribbonColor;
        ctx.fillRect(-s * 0.14, -s * 0.55, s * 0.28, s * 1.1);
        ctx.fillRect(-s * 0.65, -s * 0.14, s * 1.3, s * 0.28);

        // Bow loops
        ctx.strokeStyle = ribbonColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(-s * 0.22, -s * 0.66, s * 0.22, s * 0.13, -0.35, 0, Math.PI * 2);
        ctx.ellipse(s * 0.22, -s * 0.66, s * 0.22, s * 0.13, 0.35, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'candyCane') {
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = s * 0.34;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.72);
        ctx.lineTo(0, -s * 0.24);
        ctx.arc(s * 0.28, -s * 0.24, s * 0.28, Math.PI, 0, false);
        ctx.stroke();

        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = s * 0.32;
        ctx.setLineDash([s * 0.24, s * 0.24]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (p.kind === 'ornament') {
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(-s * 0.18, -s * 0.18, s * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(-s * 0.16, -s * 0.72, s * 0.32, s * 0.2);
      } else if (p.kind === 'banana') {
        // Cheeky miniature golden banana Easter egg cameo!
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#854D0E';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-s * 0.75, -s * 0.15);
        ctx.quadraticCurveTo(0, s * 0.72, s * 0.78, -s * 0.22);
        ctx.quadraticCurveTo(s * 0.12, s * 0.22, -s * 0.75, -s * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawJaromeSantaHead = (
      x: number,
      y: number,
      scale: number,
      headTilt: number,
      facing: number,
      expr: FaceExpression,
      jawOpen: number,
      lookX: number,
      lookY: number,
      hatPopY: number,
      hatTiltExtra: number,
      time: number
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(headTilt);
      ctx.scale(facing * scale, scale);

      const headW = 66;
      const headH = 85;
      const drawX = -headW * 0.5;
      const drawY = -headH * 0.56;
      const jawDropPx = clamp(jawOpen, 0, 1) * 16;

      // 1. Fluffy Santa Beard behind chin (moves gently with jaw!)
      ctx.save();
      ctx.translate(0, 18 + jawDropPx * 0.75);
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-22, -6);
      ctx.quadraticCurveTo(-26, 14, -12, 22);
      ctx.quadraticCurveTo(0, 31, 12, 22);
      ctx.quadraticCurveTo(26, 14, 22, -6);
      ctx.quadraticCurveTo(0, 6, -22, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // 2. Jarome's Real Cutout Face (Upper Head + Split Animated Lower Jaw)
      if (headSprites) {
        if (jawDropPx > 1.2) {
          // Dark open cartoon mouth cavity + tongue behind split jaw
          const mouthY = drawY + headSprites.mouthCenter.y * headH;
          ctx.fillStyle = '#450A0A';
          ctx.beginPath();
          ctx.ellipse(0, mouthY + jawDropPx * 0.48, 12.5, 4.5 + jawDropPx * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.ellipse(0, mouthY + jawDropPx * 0.78, 7.5, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Lower jaw shifted down by jawDropPx
        ctx.drawImage(headSprites.lowerJaw, drawX, drawY + jawDropPx, headW, headH);
        // Upper head on top
        ctx.drawImage(headSprites.upperHead, drawX, drawY, headW, headH);

        // Live animated cartoon facial overlays calibrated to Jarome's real eye anchors!
        const lx = drawX + headSprites.leftEye.x * headW;
        const ly = drawY + headSprites.leftEye.y * headH;
        const rx = drawX + headSprites.rightEye.x * headW;
        const ry = drawY + headSprites.rightEye.y * headH;

        // Rosy embarrassed / cold-winter blush cheeks
        const blushAlpha =
          expr === 'shock' || expr === 'strain' || expr === 'panic' ? 0.52 : 0.28;
        ctx.fillStyle = `rgba(244, 63, 94, ${blushAlpha})`;
        ctx.beginPath();
        ctx.ellipse(lx - 4, ly + 10, 7.5, 4.5, 0, 0, Math.PI * 2);
        ctx.ellipse(rx + 4, ry + 10, 7.5, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        const drawGooglyEye = (ex: number, ey: number, radius: number, pupilR: number, dizzy = false) => {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(ex, ey, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (dizzy) {
            // Spinning spiral / wobble pupil
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            const spin = time * 11;
            for (let a = 0; a < Math.PI * 3.2; a += 0.3) {
              const rr = (a / (Math.PI * 3.2)) * (radius * 0.72);
              const px = ex + Math.cos(a + spin) * rr;
              const py = ey + Math.sin(a + spin) * rr;
              if (a === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
          } else {
            const px = ex + clamp(lookX, -1, 1) * (radius - pupilR - 1.2);
            const py = ey + clamp(lookY, -1, 1) * (radius - pupilR - 1.2);
            ctx.fillStyle = '#0F172A';
            ctx.beginPath();
            ctx.arc(px, py, pupilR, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(px - 1, py - 1, 1.1, 0, Math.PI * 2);
            ctx.fill();
          }
        };

        if (expr === 'shock') {
          drawGooglyEye(lx, ly, 7.2, 2.3);
          drawGooglyEye(rx, ry, 7.8, 2.3);
          // High shocked eyebrows
          ctx.strokeStyle = '#1C1917';
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(lx, ly - 8, 6, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(rx, ry - 9, 6, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        } else if (expr === 'dizzy') {
          drawGooglyEye(lx, ly, 7.2, 2.4, true);
          drawGooglyEye(rx, ry, 7.2, 2.4, true);
        } else if (expr === 'panic' || expr === 'guilty') {
          drawGooglyEye(lx, ly, 6.4, 2.5);
          drawGooglyEye(rx, ry, 6.4, 2.5);
          // Worried angled eyebrows
          ctx.strokeStyle = '#1C1917';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(lx - 6, ly - 7);
          ctx.lineTo(lx + 4, ly - 10);
          ctx.moveTo(rx - 4, ry - 10);
          ctx.lineTo(rx + 6, ry - 7);
          ctx.stroke();
        } else if (expr === 'sneaky') {
          // Shifty side-eye overlays (half-lidded sneaky glance)
          drawGooglyEye(lx, ly, 5.4, 2.4);
          drawGooglyEye(rx, ry, 5.4, 2.4);
          // Cheeky sneaky upper eyelids
          ctx.fillStyle = 'rgba(202, 148, 114, 0.88)';
          ctx.fillRect(lx - 6, ly - 6.5, 12, 4.2);
          ctx.fillRect(rx - 6, ry - 6.5, 12, 4.2);
          ctx.strokeStyle = '#1C1917';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(lx - 6, ly - 2.3);
          ctx.lineTo(lx + 6, ly - 2.3);
          ctx.moveTo(rx - 6, ry - 2.3);
          ctx.lineTo(rx + 6, ry - 2.3);
          ctx.stroke();
        } else if (expr === 'strain') {
          // Determined squinting > < strain eyes while pushing the button!
          ctx.strokeStyle = '#1C1917';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(lx - 5, ly - 3);
          ctx.lineTo(lx + 3, ly);
          ctx.lineTo(lx - 5, ly + 3);
          ctx.moveTo(rx + 5, ry - 3);
          ctx.lineTo(rx - 3, ry);
          ctx.lineTo(rx + 5, ry + 3);
          ctx.stroke();
        }
      } else {
        // Minimal safe fallback while image loads (first ~1 frame)
        ctx.fillStyle = '#D99B72';
        ctx.beginPath();
        ctx.ellipse(0, 0, 24, 29, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Fluffy white Santa mustache trim (just under nose, stays above jaw seam)
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.quadraticCurveTo(-9, 8, -15, 14);
      ctx.quadraticCurveTo(-8, 17, 0, 14);
      ctx.quadraticCurveTo(8, 17, 15, 14);
      ctx.quadraticCurveTo(9, 8, 0, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 4. Bouncy Red Santa Hat with physics pom-pom (pops up into midair on bonk!)
      ctx.save();
      ctx.translate(0, -29 - hatPopY);
      ctx.rotate(hatTiltExtra + Math.sin(time * 7) * 0.05);

      // Red velvet hat cone
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-25, 2);
      ctx.bezierCurveTo(-18, -32, 12, -38, 30, -14);
      ctx.bezierCurveTo(22, -2, 14, -8, 24, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Plush white fur brim
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-29, -3, 58, 13, 6.5);
      ctx.fill();
      ctx.stroke();

      // Dangling white pom-pom
      const pomBob = Math.sin(time * 10) * 2.5;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(33, -12 + pomBob, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Orbiting dizzy cartoon stars right after bonk
      if (expr === 'dizzy') {
        for (let i = 0; i < 3; i++) {
          const a = time * 6.5 + (i * Math.PI * 2) / 3;
          const sx = Math.cos(a) * 32;
          const sy = -42 + Math.sin(a) * 9;
          ctx.fillStyle = i % 2 === 0 ? '#FACC15' : '#FEF08A';
          ctx.strokeStyle = '#B45309';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          for (let p = 0; p < 10; p++) {
            const rr = p % 2 === 0 ? 6 : 2.6;
            const ang = (p * Math.PI) / 5 - Math.PI / 2;
            const px = sx + Math.cos(ang) * rr;
            const py = sy + Math.sin(ang) * rr;
            if (p === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.restore();
    };

    const drawSantaBody = (opts: {
      x: number;
      groundY: number;
      scale: number;
      facing: number;
      bodyTilt: number;
      walkPhase: number;
      tiptoe: boolean;
      crouch: number;
      armMode: 'carrySack' | 'flail' | 'push' | 'peekEdge' | 'scoop';
      expr: FaceExpression;
      jawOpen: number;
      lookX: number;
      lookY: number;
      hatPopY: number;
      hatTiltExtra: number;
      time: number;
    }) => {
      const {
        x,
        groundY,
        scale,
        facing,
        bodyTilt,
        walkPhase,
        tiptoe,
        crouch,
        armMode,
        expr,
        jawOpen,
        lookX,
        lookY,
        hatPopY,
        hatTiltExtra,
        time,
      } = opts;

      const stride = Math.sin(walkPhase);
      const liftL = Math.max(0, Math.cos(walkPhase)) * (tiptoe ? 15 : 9);
      const liftR = Math.max(0, -Math.cos(walkPhase)) * (tiptoe ? 15 : 9);
      const bounceY = Math.abs(Math.sin(walkPhase)) * (tiptoe ? 7 : 4) - crouch * 26;

      ctx.save();
      ctx.translate(x, groundY);
      ctx.scale(scale, scale);

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 34, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, -bounceY);
      ctx.rotate(bodyTilt);
      ctx.scale(facing, 1);

      // Legs + black Santa boots
      const drawLeg = (hipX: number, swing: number, lift: number, back: boolean) => {
        ctx.save();
        ctx.translate(hipX, -34 + crouch * 14);
        ctx.rotate(swing * (tiptoe ? 0.42 : 0.34));

        // Red trousers
        ctx.strokeStyle = back ? '#991B1B' : '#DC2626';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 24 - lift * 0.45);
        ctx.stroke();

        // White boot cuff
        const footY = 25 - lift * 0.5;
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.roundRect(-9, footY - 5, 18, 7, 3.5);
        ctx.fill();

        // Black chunky Santa boot
        ctx.fillStyle = back ? '#0F172A' : '#1E293B';
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-8, footY, 24, 11, 5);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
      };

      drawLeg(-10, -stride, liftL, true);
      drawLeg(10, stride, liftR, false);

      // Plump Crimson Santa Coat Torso
      const torsoY = -66 + crouch * 16;
      const coatGrad = ctx.createRadialGradient(-8, torsoY - 4, 8, 0, torsoY + 6, 44);
      coatGrad.addColorStop(0, '#EF4444');
      coatGrad.addColorStop(0.7, '#DC2626');
      coatGrad.addColorStop(1, '#991B1B');

      ctx.fillStyle = coatGrad;
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, torsoY + 4, 31, 35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Vertical white fur center trim
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-5.5, torsoY - 29, 11, 64, 5);
      ctx.fill();

      // White plush bottom coat hem
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-33, torsoY + 29, 66, 12, 6);
      ctx.fill();
      ctx.stroke();

      // Wide Black Leather Belt + Gleaming Gold Buckle
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-32, torsoY + 6, 64, 11, 3);
      ctx.fill();

      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-7, torsoY + 4.5, 16, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-2.5, torsoY + 8, 7, 7);

      // Arms + White Gloves depending on comedy beat
      const drawArm = (
        sx: number,
        sy: number,
        ex: number,
        ey: number,
        back: boolean
      ) => {
        ctx.strokeStyle = back ? '#991B1B' : '#DC2626';
        ctx.lineWidth = 13;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo((sx + ex) * 0.5, Math.max(sy, ey) + 8, ex, ey);
        ctx.stroke();

        // White fur cuff
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex - (ex - sx) * 0.14, ey - (ey - sy) * 0.14, 7.5, 0, Math.PI * 2);
        ctx.fill();

        // White mitten glove
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ex, ey, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };

      if (armMode === 'carrySack') {
        // Back arm swinging sneakily forward, front arm gripping sack over shoulder
        drawArm(16, torsoY - 14, 34, torsoY + 2 + Math.sin(walkPhase) * 6, true);
        drawArm(-12, torsoY - 14, -22, torsoY - 30 + Math.sin(walkPhase * 2) * 3, false);
      } else if (armMode === 'flail') {
        const wave = Math.sin(time * 26) * 16;
        drawArm(18, torsoY - 14, 42, torsoY - 34 + wave, true);
        drawArm(-18, torsoY - 14, -42, torsoY - 32 - wave, false);
      } else if (armMode === 'push') {
        const strain = Math.sin(time * 28) * 3;
        drawArm(14, torsoY - 16, 46 + strain, torsoY - 12, true);
        drawArm(10, torsoY - 8, 44 + strain, torsoY + 2, false);
      } else if (armMode === 'scoop') {
        const reach = Math.sin(time * 22) * 10;
        drawArm(14, torsoY - 12, 34, torsoY + 18 + reach, true);
        drawArm(-12, torsoY - 12, 20, torsoY + 22 - reach, false);
      } else {
        drawArm(14, torsoY - 14, 32, torsoY - 4, false);
      }

      ctx.restore();

      // Head positioned cleanly above Santa collar (in world-facing space)
      const headOffsetX = Math.sin(bodyTilt) * 106;
      const headOffsetY = -bounceY - 118 + crouch * 18;
      drawJaromeSantaHead(
        headOffsetX,
        headOffsetY,
        1.0,
        bodyTilt * 0.65,
        facing,
        expr,
        jawOpen,
        lookX,
        lookY,
        hatPopY,
        hatTiltExtra,
        time
      );

      ctx.restore();
    };

    const drawSpeechPuff = (x: number, y: number, text: string, alpha: number) => {
      if (alpha <= 0.02) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 12.5px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
      const tw = ctx.measureText(text).width;
      const bw = tw + 22;
      const bh = 28;
      const bx = clamp(x - bw * 0.5, 14, vw - bw - 14);
      const by = clamp(y - bh, 14, vh - bh - 14);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 12);
      ctx.fill();
      ctx.stroke();

      // Speech tail triangle
      const tailX = clamp(x, bx + 14, bx + bw - 14);
      ctx.beginPath();
      ctx.moveTo(tailX - 5, by + bh - 1);
      ctx.lineTo(tailX, by + bh + 7);
      ctx.lineTo(tailX + 6, by + bh - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cover tail seam
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.fillRect(tailX - 4, by + bh - 2.5, 9, 3);

      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + bw * 0.5, by + bh * 0.5 + 0.5);
      ctx.restore();
    };

    let rafId = 0;
    const startTs = performance.now();
    let prevTs = startTs;

    // Precompute key horizontal stations anchored to real Post Canvas button
    const collideX = clamp(anchor.btnLeft - 24 * charScale, 110, vw - 140);
    const reboundX = Math.max(70, collideX - 48 * charScale);
    const fallenSackX = clamp(collideX - 10 * charScale, 90, vw - 120);
    const pushStandX = clamp(anchor.btnLeft - 28 * charScale, 80, vw - 150);

    const frame = (nowTs: number) => {
      if (!active) return;

      const dt = Math.min(0.05, Math.max(0.001, (nowTs - prevTs) / 1000));
      prevTs = nowTs;
      const t = (nowTs - startTs) / 1000;

      if (t >= TOTAL_DURATION) {
        active = false;
        restoreDomTargets();
        audio.dispose();
        onFinishRef.current();
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, vw, vh);

      // 1. Update & Draw Snowfall
      const snowAlpha =
        t < 0.9 ? easeOutCubic(t / 0.9) : t > 13.7 ? 1 - easeInOutCubic((t - 13.7) / 1.5) : 1;

      for (const f of snowflakes) {
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(t * f.swayFreq + f.phase) * f.swayAmp * 0.65) * dt;
        f.rot += f.vrot * dt;
        if (f.y > vh + 14) {
          f.y = -12 - Math.random() * 24;
          f.x = Math.random() * vw;
        }
        if (f.x < -16) f.x = vw + 12;
        if (f.x > vw + 16) f.x = -12;
        drawSnowflake(f, snowAlpha);
      }

      // 2. Choreography State Machine (15.2s total)
      // ------------------------------------------------------------------
      // PHASE 1: SNEAKY PEEK FROM LEFT EDGE (0.0s - 2.2s)
      // ------------------------------------------------------------------
      if (t < 2.2) {
        if (!firedPeekAudio && t > 0.12) {
          firedPeekAudio = true;
          audio.playPeekJingle();
        }
        const peekIn = easeOutBack(clamp((t - 0.15) / 0.85, 0, 1));
        const peekX = lerp(-46 * charScale, 28 * charScale, peekIn);
        const peekY = anchor.groundY - 102 * charScale;
        const lookScan = Math.sin((t - 0.5) * 4.2);

        // White-gloved hand gripping left frame edge
        ctx.save();
        ctx.translate(clamp(peekX - 18 * charScale, 2, 18), peekY + 26 * charScale);
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-8, -11, 20, 22, 9);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Peeking shoulder hint
        ctx.save();
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.ellipse(peekX - 24 * charScale, peekY + 42 * charScale, 28 * charScale, 32 * charScale, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        drawJaromeSantaHead(
          peekX,
          peekY,
          charScale * 1.05,
          0.22 + Math.sin(t * 2.5) * 0.04,
          1,
          'sneaky',
          0.0,
          lookScan,
          0.1,
          0,
          0.08,
          t
        );

        if (t > 0.9 && t < 2.1) {
          const a = Math.min(1, (t - 0.9) * 3.5) * Math.min(1, (2.1 - t) * 3.5);
          drawSpeechPuff(peekX + 36 * charScale, peekY - 56 * charScale, 'psst...', a);
        }
      }
      // ------------------------------------------------------------------
      // PHASE 2: TIPTOE WALK ACROSS WITH RED SACK (2.2s - 5.25s)
      // ------------------------------------------------------------------
      else if (t < 5.25) {
        const p = (t - 2.2) / 3.05;
        const x = lerp(-42 * charScale, collideX, easeInOutCubic(p));
        const walkPhase = t * 7.8;

        if (t - lastStepSoundTime > 0.38) {
          lastStepSoundTime = t;
          audio.playTiptoeStep(stepCounter++, false);
        }

        // Red sack slung over his back/shoulder
        const sackBob = Math.abs(Math.sin(walkPhase)) * 5 * charScale;
        drawRedSack(
          x - 36 * charScale,
          anchor.groundY - 82 * charScale - sackBob,
          charScale * 0.95,
          -0.28 + Math.sin(walkPhase) * 0.08,
          1
        );

        drawSantaBody({
          x,
          groundY: anchor.groundY,
          scale: charScale,
          facing: 1,
          bodyTilt: 0.14 + Math.sin(walkPhase) * 0.04,
          walkPhase,
          tiptoe: true,
          crouch: 0.06,
          armMode: 'carrySack',
          expr: 'sneaky',
          jawOpen: 0,
          lookX: Math.sin(t * 3.2) * 0.85,
          lookY: 0.08,
          hatPopY: 0,
          hatTiltExtra: -0.06,
          time: t,
        });
      }
      // ------------------------------------------------------------------
      // PHASE 3: BUMP POST CANVAS SIDEWAYS + TRIP + SACK SPILL (5.25s - 7.4s)
      // ------------------------------------------------------------------
      else if (t < 7.4) {
        const p = (t - 5.25) / 2.15;

        if (!firedBonk) {
          firedBonk = true;
          audio.playSlipAndBonk();
          spawnSpillProps(fallenSackX + 16 * charScale, anchor.groundY - 40 * charScale);
          spawnImpactSparks(anchor.btnLeft + 10, anchor.btnCenterY);
          triggerCardMicroShake();
          // Knock the real Post Canvas Order button sideways & crooked!
          setButtonTransform(
            reducedMotion
              ? 'translate(10px, -2px) rotate(5deg)'
              : 'translate(22px, -7px) rotate(14deg)',
            'transform 260ms cubic-bezier(0.22, 1.45, 0.36, 1)'
          );
        }

        // Rebound stumble backward then scramble upright
        const stumble = easeOutCubic(clamp(p / 0.42, 0, 1));
        const x = lerp(collideX, reboundX, stumble);
        const tilt =
          p < 0.35
            ? lerp(0.28, -0.46, p / 0.35)
            : lerp(-0.46, -0.08, easeOutCubic((p - 0.35) / 0.65));
        const hatPop = p < 0.55 ? Math.sin((p / 0.55) * Math.PI) * 34 : 0;
        const jawOpen = p < 0.62 ? Math.sin(clamp(p / 0.62, 0, 1) * Math.PI) * 0.96 : 0.3;

        if (t - lastSweatSpawnTime > 0.22) {
          lastSweatSpawnTime = t;
          spawnSweat(x, anchor.groundY - 115 * charScale, -1);
        }

        // Fallen red sack tumbling forward onto floor
        const sackRoll = easeOutCubic(clamp(p / 0.36, 0, 1));
        const sackX = lerp(collideX - 24 * charScale, fallenSackX, sackRoll);
        const sackY =
          anchor.groundY -
          25 * charScale -
          Math.sin(clamp(p / 0.36, 0, 1) * Math.PI) * 52 * charScale;
        drawRedSack(sackX, sackY, charScale * 1.02, lerp(-0.2, 0.48, sackRoll), 0.92, true);

        drawSantaBody({
          x,
          groundY: anchor.groundY,
          scale: charScale,
          facing: 1,
          bodyTilt: tilt,
          walkPhase: p < 0.4 ? t * 24 : t * 4,
          tiptoe: false,
          crouch: p > 0.2 && p < 0.65 ? 0.32 : 0.12,
          armMode: 'flail',
          expr: p < 0.55 ? 'shock' : 'dizzy',
          jawOpen,
          lookX: 0.75,
          lookY: -0.2,
          hatPopY: hatPop,
          hatTiltExtra: -0.25 * (1 - p),
          time: t,
        });

        // Comic "BONK!" burst right at the button edge
        if (p < 0.36) {
          const popScale = easeOutBack(clamp(p / 0.16, 0, 1));
          const fade = 1 - clamp((p - 0.2) / 0.16, 0, 1);
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.translate(anchor.btnLeft + 18, anchor.btnCenterY - 26);
          ctx.scale(popScale, popScale);
          ctx.rotate(-0.14);
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#991B1B';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let i = 0; i < 16; i++) {
            const rr = i % 2 === 0 ? 34 : 21;
            const ang = (i * Math.PI) / 8;
            const px = Math.cos(ang) * rr;
            const py = Math.sin(ang) * rr * 0.65;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#991B1B';
          ctx.font = '900 13px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('BONK!', 0, 1);
          ctx.restore();
        }

        if (p > 0.08 && p < 0.78) {
          const a = Math.min(1, (p - 0.08) * 5) * Math.min(1, (0.78 - p) * 4);
          drawSpeechPuff(x, anchor.groundY - 178 * charScale, 'WHOA!!', a);
        }
      }
      // ------------------------------------------------------------------
      // PHASE 4: PANIC HIDE BEHIND RED SACK (7.4s - 10.2s)
      // ------------------------------------------------------------------
      else if (t < 10.2) {
        const p = (t - 7.4) / 2.8;
        if (!firedHideAudio) {
          firedHideAudio = true;
          audio.playPanicHide();
        }

        const duckIn = easeOutCubic(clamp(p / 0.24, 0, 1));
        const peekBob = Math.sin(t * 4.5) * 7 * charScale;
        const hideX = lerp(reboundX, fallenSackX - 6 * charScale, duckIn);
        const headPeekY =
          anchor.groundY - (56 + (1 - duckIn) * 35) * charScale - Math.max(0, peekBob);

        if (t - lastSweatSpawnTime > 0.32) {
          lastSweatSpawnTime = t;
          spawnSweat(hideX, headPeekY, 0);
        }

        // Jarome's head peeking nervously over the top of the red sack!
        drawJaromeSantaHead(
          hideX,
          headPeekY,
          charScale * 0.96,
          Math.sin(t * 3.8) * 0.08,
          1,
          'panic',
          0.12,
          Math.sin(t * 5.2),
          -0.25,
          0,
          0.04,
          t
        );

        // Big red sack drawn IN FRONT of him so he's genuinely hiding behind it!
        const breathSquish = 1 + Math.sin(t * 8) * 0.03;
        drawRedSack(
          fallenSackX,
          anchor.groundY - 26 * charScale,
          charScale * 1.18,
          Math.sin(t * 6) * 0.03,
          breathSquish,
          false
        );

        // White mittens gripping the top edge of the sack
        ctx.save();
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(fallenSackX - 24 * charScale, anchor.groundY - 50 * charScale, 7.5 * charScale, 0, Math.PI * 2);
        ctx.arc(fallenSackX + 20 * charScale, anchor.groundY - 50 * charScale, 7.5 * charScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        if (p > 0.16 && p < 0.9) {
          const a = Math.min(1, (p - 0.16) * 4) * Math.min(1, (0.9 - p) * 4);
          drawSpeechPuff(
            hideX,
            headPeekY - 54 * charScale,
            'uh oh... nobody saw that',
            a
          );
        }
      }
      // ------------------------------------------------------------------
      // PHASE 5: HASTY SCOOP-UP & PUSH POST CANVAS BACK (10.2s - 12.6s)
      // ------------------------------------------------------------------
      else if (t < 12.6) {
        const p = (t - 10.2) / 2.4;

        // 10.2s - 11.15s: Frantically scoop spilled props back into sack
        if (t < 11.15) {
          const sp = (t - 10.2) / 0.95;
          if (!firedScoopInit) {
            firedScoopInit = true;
            for (const item of spilledProps) {
              item.collectStartX = item.x;
              item.collectStartY = item.y;
            }
          }

          drawRedSack(
            fallenSackX,
            anchor.groundY - 25 * charScale,
            charScale * 1.04,
            0.08,
            1 + Math.sin(t * 18) * 0.04,
            true
          );

          drawSantaBody({
            x: fallenSackX - 38 * charScale,
            groundY: anchor.groundY,
            scale: charScale,
            facing: 1,
            bodyTilt: 0.22 + Math.sin(t * 16) * 0.06,
            walkPhase: t * 14,
            tiptoe: false,
            crouch: 0.25,
            armMode: 'scoop',
            expr: 'panic',
            jawOpen: 0.15,
            lookX: 0.7,
            lookY: 0.45,
            hatPopY: 0,
            hatTiltExtra: 0.08,
            time: t,
          });

          if (sp > 0.1) {
            drawSpeechPuff(
              fallenSackX - 30 * charScale,
              anchor.groundY - 166 * charScale,
              'quick, quick!',
              Math.min(1, sp * 4)
            );
          }
        }
        // 11.15s - 12.6s: Push the crooked Post Canvas button back (with tiny overshoot + pat!)
        else {
          const pp = (t - 11.15) / 1.45;
          const x = lerp(fallenSackX - 30 * charScale, pushStandX, easeOutCubic(clamp(pp / 0.22, 0, 1)));

          if (!firedPush1 && t >= 11.28) {
            firedPush1 = true;
            audio.playPushSqueak();
            // First hasty shove — overshoots slightly crooked the other way!
            setButtonTransform(
              reducedMotion ? 'translate(0px, 0px) rotate(0deg)' : 'translate(-6px, 2px) rotate(-5deg)',
              'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
            );
          }

          if (!firedPatFix && t >= 11.98) {
            firedPatFix = true;
            audio.playPatSnap();
            // Second quick nervous pat — snaps cleanly back to exact original spot!
            setButtonTransform(
              'translate(0px, 0px) rotate(0deg)',
              'transform 240ms cubic-bezier(0.16, 1, 0.3, 1)'
            );
          }

          const pushLean =
            pp < 0.55
              ? 0.28 + Math.sin(t * 28) * 0.04
              : pp < 0.8
              ? 0.18
              : 0.08;

          if (t - lastSweatSpawnTime > 0.28) {
            lastSweatSpawnTime = t;
            spawnSweat(x, anchor.groundY - 118 * charScale, -1);
          }

          // Sack slung back on his back
          drawRedSack(
            x - 36 * charScale,
            anchor.groundY - 82 * charScale,
            charScale * 0.96,
            -0.32,
            1
          );

          drawSantaBody({
            x,
            groundY: anchor.groundY,
            scale: charScale,
            facing: 1,
            bodyTilt: pushLean,
            walkPhase: pp < 0.22 ? t * 14 : 0.4,
            tiptoe: false,
            crouch: 0.14,
            armMode: 'push',
            expr: pp < 0.65 ? 'strain' : 'guilty',
            jawOpen: pp < 0.55 ? 0.08 : 0,
            lookX: 0.8,
            lookY: 0.1,
            hatPopY: 0,
            hatTiltExtra: 0.05,
            time: t,
          });

          if (p > 0.35 && p < 0.96) {
            const a = Math.min(1, (p - 0.35) * 4) * Math.min(1, (0.96 - p) * 5);
            drawSpeechPuff(
              x,
              anchor.groundY - 172 * charScale,
              t < 11.95 ? 'just fix this...' : 'good as new!',
              a
            );
          }
        }
      }
      // ------------------------------------------------------------------
      // PHASE 6: GUILTY TIPTOE EXIT TO RIGHT EDGE + CHEEKY PEEK BACK (12.6s - 15.2s)
      // ------------------------------------------------------------------
      else {
        // Ensure DOM is completely restored once right as he leaves
        if (!restoredOnExit) {
          restoredOnExit = true;
          restoreDomTargets();
        }

        if (!firedExitChime && t >= 12.7) {
          firedExitChime = true;
          audio.playExitChime();
        }

        if (t < 14.3) {
          const ep = (t - 12.6) / 1.7;
          const x = lerp(pushStandX, vw + 88 * charScale, easeInOutCubic(ep));
          const walkPhase = t * 13.5;

          if (t - lastStepSoundTime > 0.21 && x < vw + 20) {
            lastStepSoundTime = t;
            audio.playTiptoeStep(stepCounter++, true);
          }

          const sackBob = Math.abs(Math.sin(walkPhase)) * 6 * charScale;
          drawRedSack(
            x - 36 * charScale,
            anchor.groundY - 82 * charScale - sackBob,
            charScale * 0.96,
            -0.34 + Math.sin(walkPhase) * 0.1,
            1
          );

          drawSantaBody({
            x,
            groundY: anchor.groundY,
            scale: charScale,
            facing: 1,
            bodyTilt: 0.22 + Math.sin(walkPhase) * 0.05,
            walkPhase,
            tiptoe: true,
            crouch: 0.1,
            armMode: 'carrySack',
            expr: 'guilty',
            jawOpen: 0.08,
            // Glancing guiltily backward over his shoulder!
            lookX: -0.95,
            lookY: -0.1,
            hatPopY: 0,
            hatTiltExtra: -0.16,
            time: t,
          });

          if (ep > 0.08 && ep < 0.72) {
            const a = Math.min(1, (ep - 0.08) * 4) * Math.min(1, (0.72 - ep) * 4);
            drawSpeechPuff(x - 10, anchor.groundY - 174 * charScale, 'ho ho—bye!', a);
          }
        } else if (t < 14.92) {
          // One cheeky split-second peek back from the right window edge!
          const bp = (t - 14.3) / 0.62;
          const peekOut = Math.sin(bp * Math.PI);
          const peekX = vw + 44 * charScale - peekOut * 70 * charScale;
          const peekY = anchor.groundY - 102 * charScale;

          drawJaromeSantaHead(
            peekX,
            peekY,
            charScale * 1.0,
            -0.22,
            -1,
            'sneaky',
            0,
            0.75,
            0.05,
            0,
            -0.06,
            t
          );
        }
      }

      // 3. Update & Draw Spilled Sack Props
      for (let i = 0; i < spilledProps.length; i++) {
        const item = spilledProps[i];
        if (item.collected) continue;

        if (t >= 10.2 && t < 11.25) {
          // Magnetize smoothly back into the red sack one by one!
          const localT = (t - 10.2 - item.collectDelay) / 0.32;
          if (localT >= 0) {
            if (localT >= 1) {
              item.collected = true;
              if (scoopSoundCount <= i) {
                scoopSoundCount = i + 1;
                audio.playScoopPop(i);
              }
              continue;
            }
            const k = easeInOutCubic(localT);
            item.x = lerp(item.collectStartX, fallenSackX, k);
            item.y =
              lerp(item.collectStartY, anchor.groundY - 40 * charScale, k) -
              Math.sin(k * Math.PI) * 58 * charScale;
            item.rot += 12 * dt;
          }
        } else if (t < 10.2) {
          item.vy += 680 * dt;
          item.x += item.vx * dt;
          item.y += item.vy * dt;
          item.rot += item.vrot * dt;

          const floorY = anchor.groundY - item.size * 0.48;
          if (item.y > floorY) {
            item.y = floorY;
            if (Math.abs(item.vy) > 75 && item.bounces < 3) {
              item.vy = -item.vy * 0.44;
              item.vx *= 0.68;
              item.vrot *= 0.6;
              item.bounces++;
              if (item.bounces === 1) {
                audio.playGiftBounce(i);
              }
            } else {
              item.vy = 0;
              item.vx *= 0.82;
              item.vrot *= 0.78;
            }
          }
          item.x = clamp(item.x, 22, vw - 22);
        }

        drawSpilledProp(item);
      }

      // 4. Update & Draw Sweat Drops
      for (let i = sweatDrops.length - 1; i >= 0; i--) {
        const s = sweatDrops[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sweatDrops.splice(i, 1);
          continue;
        }
        s.vy += 320 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const a = 1 - s.life / s.maxLife;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - s.r * 1.4);
        ctx.quadraticCurveTo(s.x + s.r, s.y + s.r * 0.4, s.x, s.y + s.r);
        ctx.quadraticCurveTo(s.x - s.r, s.y + s.r * 0.4, s.x, s.y - s.r * 1.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 5. Update & Draw Impact Sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.vy += 360 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        const a = 1 - sp.life / sp.maxLife;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * a, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        active = false;
        window.cancelAnimationFrame(rafId);
        restoreDomTargets();
        audio.dispose();
        onFinishRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('keydown', onKeyDown);
      restoreDomTargets();
      audio.dispose();
    };
  }, [open, runKey]);

  if (!open) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[120] pointer-events-none select-none"
    />
  );
};
