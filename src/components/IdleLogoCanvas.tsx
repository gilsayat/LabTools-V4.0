import React, { useEffect, useRef } from 'react';
import labtoolsGsLogo from '../assets/labtools-gs-logo.png';

interface IdleLogoCanvasProps {
  paused?: boolean;
}

function addRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Mechanical stepper-motor detent easing with crisp micro-overshoot settle */
function easeServoDetent(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  if (x >= 1) return 1;
  const c1 = 1.65;
  const c3 = c1 + 1;
  const inv = x - 1;
  return 1 + c3 * inv * inv * inv + c1 * inv * inv;
}

/**
 * Mechanical Sci-Fi GS · LT Live Preview Idle Loop (5.0s Precision Servo Cycle):
 * - Offscreen-cached machined gunmetal viewport with micro-bolts, crosshairs & scale ticks
 * - Stepped 24-tooth outer stator gear (quarterly servo detents) + counter-rotating 4-lug caliper ring
 * - Subtle 6-blade mechanical aperture iris breathing behind the transparent GS + LT emblem
 * - 4 articulated chamfered corner servo clamps with piston struts & detent lock flash
 * - Vertical emerald laser calibration scan, metallic sheen sweep & twin opposing rim tracers
 * - Throttled to ~30 FPS with instant auto-pause when hidden, covered, or previewing a photo
 */
export const IdleLogoCanvas: React.FC<IdleLogoCanvasProps> = React.memo(({ paused = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 280;
    const h = 198;
    const cx = w / 2;
    const cy = h / 2 - 11;
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    // Pre-render static machined gunmetal stage once for near-zero per-frame overhead
    const staticBg = document.createElement('canvas');
    staticBg.width = w * dpr;
    staticBg.height = h * dpr;
    const bctx = staticBg.getContext('2d', { alpha: false });
    if (bctx) {
      bctx.save();
      bctx.scale(dpr, dpr);

      // Deep gunmetal vignette
      const bgGrad = bctx.createRadialGradient(cx, cy, 10, cx, cy, 175);
      bgGrad.addColorStop(0, '#162125');
      bgGrad.addColorStop(0.54, '#10151A');
      bgGrad.addColorStop(1, '#0B0E12');
      bctx.fillStyle = bgGrad;
      bctx.fillRect(0, 0, w, h);

      // Recessed chamfered outer technical bezel
      const pad = 7.5;
      const ch = 10;
      bctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      bctx.lineWidth = 1;
      bctx.beginPath();
      bctx.moveTo(pad + ch, pad);
      bctx.lineTo(w - pad - ch, pad);
      bctx.lineTo(w - pad, pad + ch);
      bctx.lineTo(w - pad, h - pad - ch);
      bctx.lineTo(w - pad - ch, h - pad);
      bctx.lineTo(pad + ch, h - pad);
      bctx.lineTo(pad, h - pad - ch);
      bctx.lineTo(pad, pad + ch);
      bctx.closePath();
      bctx.stroke();

      // Subtle machined hex-socket micro-bolts at 4 corners
      const boltCoords: [number, number][] = [
        [16, 16],
        [w - 16, 16],
        [16, h - 16],
        [w - 16, h - 16],
      ];
      for (const [bx, by] of boltCoords) {
        bctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        bctx.lineWidth = 1;
        bctx.beginPath();
        bctx.arc(bx, by, 2.5, 0, Math.PI * 2);
        bctx.stroke();
        bctx.fillStyle = 'rgba(45, 212, 191, 0.25)';
        bctx.beginPath();
        bctx.arc(bx, by, 0.9, 0, Math.PI * 2);
        bctx.fill();
      }

      // Faint engineering alignment crosshairs
      bctx.strokeStyle = 'rgba(45, 212, 191, 0.065)';
      bctx.lineWidth = 1;
      bctx.beginPath();
      bctx.moveTo(22, cy);
      bctx.lineTo(w - 22, cy);
      bctx.moveTo(cx, 16);
      bctx.lineTo(cx, h - 30);
      bctx.stroke();

      // Precision millimeter caliper ruler ticks along top edge
      bctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
      bctx.lineWidth = 1;
      bctx.beginPath();
      for (let tx = cx - 76; tx <= cx + 76; tx += 8) {
        const major = Math.abs(tx - cx) % 32 === 0;
        bctx.moveTo(tx, 10);
        bctx.lineTo(tx, major ? 15.5 : 13);
      }
      bctx.stroke();

      // Faint concentric machining guide circle
      bctx.strokeStyle = 'rgba(148, 163, 184, 0.075)';
      bctx.lineWidth = 1;
      bctx.beginPath();
      bctx.arc(cx, cy, 84, 0, Math.PI * 2);
      bctx.stroke();

      bctx.restore();
    }

    const logoImg = new Image();
    logoImg.decoding = 'async';
    let logoLoaded = false;

    let rafId = 0;
    const startTime = performance.now();
    let lastDrawTime = -1000;
    const FRAME_INTERVAL_MS = 33; // ~30 FPS crisp mechanical cadence

    const drawFrame = (now: number) => {
      const tSec = Math.max(0, (now - startTime) / 1000);
      const cycleDur = 5.0; // 5.0s seamless mechanical servo cycle
      const loopCycle = ((tSec / cycleDur) % 1.0 + 1.0) % 1.0;

      // 4 quarterly servo detents per cycle (each beat = 1.25s: 0.42s step turn + 0.83s locked hold)
      const beatFloat = loopCycle * 4.0;
      const beatIdx = Math.floor(beatFloat);
      const beatPhase = beatFloat - beatIdx;
      const stepT = Math.min(1, beatPhase / 0.34);
      const steppedAngle = (beatIdx + easeServoDetent(stepT)) * (Math.PI / 6); // 30° per detent

      // Crisp lock impulse right when servo settles (beatPhase ~0.32..0.52)
      const lockImpulse = Math.exp(-Math.pow((beatPhase - 0.36) / 0.09, 2));

      // Subtle mechanical suspension breath
      const mechBreath = 0.5 - 0.5 * Math.cos(tSec * (Math.PI * 2) / 2.5);
      const floatY = Math.sin(tSec * (Math.PI * 2) / 5.0) * 1.6;
      const badgeScale = 1.0 + lockImpulse * 0.018 + mechBreath * 0.008;

      // 1. Blit cached machined gunmetal stage
      ctx.drawImage(staticBg, 0, 0);

      ctx.save();
      ctx.scale(dpr, dpr);

      // 2. Focused emerald-teal core illumination beneath mechanical iris
      const auraR = 72 + lockImpulse * 14 + mechBreath * 6;
      const aura = ctx.createRadialGradient(cx, cy, 12, cx, cy, auraR);
      aura.addColorStop(0, `rgba(0, 212, 159, ${(0.24 + lockImpulse * 0.16).toFixed(3)})`);
      aura.addColorStop(0.55, `rgba(13, 148, 136, ${(0.10 + lockImpulse * 0.06).toFixed(3)})`);
      aura.addColorStop(1, 'rgba(0, 212, 159, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      // 3. 6-Blade Mechanical Aperture Iris behind badge (articulates gently on each detent)
      ctx.save();
      ctx.translate(cx, cy);
      const irisOpen = 0.06 * Math.sin(beatPhase * Math.PI) + lockImpulse * 0.08;
      ctx.rotate(-loopCycle * Math.PI * 0.33);
      for (let b = 0; b < 6; b++) {
        ctx.save();
        ctx.rotate((b * Math.PI) / 3);
        ctx.strokeStyle = `rgba(45, 212, 191, ${(0.16 + lockImpulse * 0.16).toFixed(3)})`;
        ctx.fillStyle = 'rgba(15, 23, 30, 0.42)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        const rIn = 46 + irisOpen * 16;
        const rOut = 64;
        ctx.moveTo(rIn, -10);
        ctx.lineTo(rOut, -22);
        ctx.lineTo(rOut + 4, 6);
        ctx.lineTo(rIn + 2, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 4. Outer Stepped 24-Tooth Machined Stator Gear Ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(steppedAngle);
      const outerR = 76;

      // Primary steel rim
      ctx.strokeStyle = `rgba(148, 163, 184, ${(0.28 + lockImpulse * 0.22).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.stroke();

      // 24 machined gear teeth around outer ring (cardinal teeth illuminated in emerald-teal)
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI * 2) / 24;
        const isMajor = i % 6 === 0;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const innerToothR = outerR - (isMajor ? 5.2 : 2.8);
        const outerToothR = outerR + (isMajor ? 3.8 : 2.0);
        ctx.strokeStyle = isMajor
          ? `rgba(94, 234, 212, ${(0.55 + lockImpulse * 0.42).toFixed(3)})`
          : `rgba(148, 163, 184, ${(0.28 + lockImpulse * 0.14).toFixed(3)})`;
        ctx.lineWidth = isMajor ? 2.1 : 1.15;
        ctx.beginPath();
        ctx.moveTo(cos * innerToothR, sin * innerToothR);
        ctx.lineTo(cos * outerToothR, sin * outerToothR);
        ctx.stroke();
      }
      ctx.restore();

      // 5. Inner Counter-Rotating 4-Lug Segmented Caliper Ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-tSec * 0.34);
      const innerR = 65;

      for (let seg = 0; seg < 4; seg++) {
        const baseA = (seg * Math.PI) / 2;
        ctx.strokeStyle = `rgba(45, 212, 191, ${(0.34 + lockImpulse * 0.34).toFixed(3)})`;
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.arc(0, 0, innerR, baseA + 0.18, baseA + 1.16);
        ctx.stroke();

        // Chamfered mechanical alignment lug on each quadrant
        const lugA = baseA + 0.67;
        const lx1 = Math.cos(lugA) * (innerR - 3.5);
        const ly1 = Math.sin(lugA) * (innerR - 3.5);
        const lx2 = Math.cos(lugA) * (innerR + 4.5);
        const ly2 = Math.sin(lugA) * (innerR + 4.5);
        ctx.strokeStyle = `rgba(153, 246, 228, ${(0.52 + lockImpulse * 0.44).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(lx1, ly1);
        ctx.lineTo(lx2, ly2);
        ctx.stroke();
      }
      ctx.restore();

      // 6. Four Articulated Mechanical Corner Servo Clamps (with hydraulic piston struts)
      const clampSpread = 59.5 - lockImpulse * 4.2 + (1 - stepT) * 2.5;
      const clampGlowAlpha = 0.48 + lockImpulse * 0.50;
      const clampArm = 15;
      const clampBevel = 4.5;

      const corners: [number, number][] = [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ];

      ctx.save();
      ctx.translate(cx, cy);
      for (const [sx, sy] of corners) {
        const px = sx * clampSpread;
        const py = sy * clampSpread;

        // Hydraulic anchor strut connecting outer chassis to clamp jaw
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx * (clampSpread + 11), sy * (clampSpread + 11));
        ctx.lineTo(px + sx * 1.5, py + sy * 1.5);
        ctx.stroke();

        // Chamfered mechanical L-clamp jaw
        ctx.strokeStyle =
          lockImpulse > 0.55
            ? `rgba(204, 251, 241, ${clampGlowAlpha.toFixed(3)})`
            : `rgba(45, 212, 191, ${clampGlowAlpha.toFixed(3)})`;
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'square';
        ctx.lineJoin = 'miter';
        ctx.beginPath();
        ctx.moveTo(px, py - sy * clampArm);
        ctx.lineTo(px, py - sy * clampBevel);
        ctx.lineTo(px - sx * clampBevel, py);
        ctx.lineTo(px - sx * clampArm, py);
        ctx.stroke();

        // Tiny glowing lock-pin LED dot on the bevel elbow
        ctx.fillStyle =
          lockImpulse > 0.45
            ? `rgba(255, 255, 255, ${(0.65 + lockImpulse * 0.35).toFixed(3)})`
            : `rgba(0, 212, 159, ${(0.55 + mechBreath * 0.3).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px - sx * 1.5, py - sy * 1.5, 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 7. Central Transparent GS + LT Squircle Emblem
      const baseSize = 104;
      const size = baseSize * badgeScale;
      const half = size / 2;
      const bx = cx - half;
      const by = cy + floatY - half;
      const cornerR = size * 0.235;

      // Grounded shadow
      ctx.save();
      const shadowGrad = ctx.createRadialGradient(cx, cy + half + 7, 4, cx, cy + half + 7, 42);
      shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
      shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + half + 7, 42, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      if (logoLoaded) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(logoImg, bx, by, size, size);
      } else {
        addRoundedRectPath(ctx, bx, by, size, size, cornerR);
        ctx.fillStyle = '#00BFA5';
        ctx.fill();
      }

      // Clipped overlays inside the squircle silhouette
      addRoundedRectPath(ctx, bx + 1, by + 1, size - 2, size - 2, cornerR);
      ctx.clip();

      // 7a. Vertical Emerald Calibration Laser Scan (active loopCycle 0.08 -> 0.36)
      if (loopCycle >= 0.08 && loopCycle <= 0.36) {
        const scanT = (loopCycle - 0.08) / 0.28;
        const scanY = by - 6 + scanT * (size + 12);
        const scanAlpha = Math.sin(scanT * Math.PI);

        // Soft trailing emerald scan curtain behind laser line
        const trailH = 22;
        const trailGrad = ctx.createLinearGradient(0, scanY - trailH, 0, scanY);
        trailGrad.addColorStop(0, 'rgba(0, 212, 159, 0)');
        trailGrad.addColorStop(1, `rgba(45, 212, 191, ${(0.28 * scanAlpha).toFixed(3)})`);
        ctx.fillStyle = trailGrad;
        ctx.fillRect(bx, scanY - trailH, size, trailH);

        // Razor-sharp calibration beam
        ctx.strokeStyle = `rgba(204, 251, 241, ${(0.92 * scanAlpha).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx, scanY);
        ctx.lineTo(bx + size, scanY);
        ctx.stroke();
      }

      // 7b. Rhythmic pulse over the "LT" badge & twin mechanical tools
      const ltPulse = Math.max(lockImpulse, 0.35 * mechBreath);
      ctx.globalCompositeOperation = 'lighter';
      const ltCx = bx + size * 0.50;
      const ltCy = by + size * 0.695;
      const ltGlow = ctx.createRadialGradient(ltCx, ltCy, 2, ltCx, ltCy, size * 0.23);
      ltGlow.addColorStop(0, `rgba(94, 234, 212, ${(0.24 * ltPulse).toFixed(3)})`);
      ltGlow.addColorStop(1, 'rgba(94, 234, 212, 0)');
      ctx.fillStyle = ltGlow;
      ctx.beginPath();
      ctx.arc(ltCx, ltCy, size * 0.23, 0, Math.PI * 2);
      ctx.fill();

      // Metallic tool gleam on lower-right wrenches (loopCycle ~0.68)
      const toolGleam = Math.exp(-Math.pow(((loopCycle - 0.68 + 1) % 1) / 0.07, 2));
      if (toolGleam > 0.02) {
        const tx = bx + size * 0.76;
        const ty = by + size * 0.68;
        const tGlow = ctx.createRadialGradient(tx, ty, 1, tx, ty, size * 0.16);
        tGlow.addColorStop(0, `rgba(204, 251, 241, ${(0.45 * toolGleam).toFixed(3)})`);
        tGlow.addColorStop(1, 'rgba(204, 251, 241, 0)');
        ctx.fillStyle = tGlow;
        ctx.beginPath();
        ctx.arc(tx, ty, size * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }

      // 7c. Crisp diagonal metallic bevel sheen sweep (loopCycle 0.48 -> 0.72)
      if (loopCycle >= 0.48 && loopCycle <= 0.72) {
        const sheenT = (loopCycle - 0.48) / 0.24;
        const easedSheen =
          sheenT < 0.5 ? 2 * sheenT * sheenT : 1 - Math.pow(-2 * sheenT + 2, 2) / 2;
        const sheenAlpha = Math.sin(sheenT * Math.PI) * 0.42;
        const sweepX = bx - 44 + easedSheen * (size + 88);

        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.translate(sweepX, by + half);
        ctx.rotate((24 * Math.PI) / 180);
        const sheenGrad = ctx.createLinearGradient(-18, 0, 18, 0);
        sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        sheenGrad.addColorStop(0.5, `rgba(230, 255, 250, ${sheenAlpha.toFixed(3)})`);
        sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(-18, -size, 36, size * 2);
        ctx.restore();
      }
      ctx.restore();

      // 7d. Twin opposing precision energy tracers orbiting the squircle bezel
      ctx.save();
      addRoundedRectPath(ctx, bx + 1.4, by + 1.4, size - 2.8, size - 2.8, cornerR);
      const perim = (size - 2.8) * 3.55;
      const segLen = perim * 0.11;
      const gapLen = perim * 0.39;
      ctx.strokeStyle = `rgba(153, 246, 228, ${(0.64 + lockImpulse * 0.3).toFixed(3)})`;
      ctx.lineWidth = 1.9;
      ctx.lineCap = 'round';
      ctx.setLineDash([segLen, gapLen]);
      ctx.lineDashOffset = -loopCycle * perim;
      ctx.shadowColor = 'rgba(0, 212, 159, 0.8)';
      ctx.shadowBlur = 6;
      ctx.stroke();
      ctx.restore();

      // 8. Clean Machined Nameplate with symmetrical chevron lock ticks
      const labelY = h - 18.5;
      ctx.save();
      ctx.font = '700 10px "Segoe UI", system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const textGrad = ctx.createLinearGradient(cx - 72, labelY, cx + 72, labelY);
      const shimmerCenter = Math.max(0, Math.min(1, ((loopCycle * 1.25) % 1.0 + 1.0) % 1.0));
      const s0 = Math.max(0, shimmerCenter - 0.18);
      const s2 = Math.min(1, shimmerCenter + 0.18);
      textGrad.addColorStop(0, 'rgba(148, 163, 184, 0.72)');
      if (s0 > 0.01) textGrad.addColorStop(s0, 'rgba(148, 163, 184, 0.72)');
      textGrad.addColorStop(shimmerCenter, 'rgba(153, 246, 228, 0.98)');
      if (s2 < 0.99) textGrad.addColorStop(s2, 'rgba(148, 163, 184, 0.72)');
      textGrad.addColorStop(1, 'rgba(148, 163, 184, 0.72)');

      ctx.fillStyle = textGrad;
      ctx.fillText('G S   ·   L A B T O O L S', cx, labelY);

      // Symmetrical micro-chevron brackets flanking nameplate (pulse on detent lock)
      const chevAlpha = 0.35 + lockImpulse * 0.55;
      ctx.strokeStyle = `rgba(45, 212, 191, ${chevAlpha.toFixed(3)})`;
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      // Left chevron >
      ctx.moveTo(cx - 82, labelY - 3.2);
      ctx.lineTo(cx - 78, labelY);
      ctx.lineTo(cx - 82, labelY + 3.2);
      // Right chevron <
      ctx.moveTo(cx + 82, labelY - 3.2);
      ctx.lineTo(cx + 78, labelY);
      ctx.lineTo(cx + 82, labelY + 3.2);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    };

    const shouldRun = () =>
      !pausedRef.current && document.visibilityState !== 'hidden';

    const tick = (now: number) => {
      rafId = 0;
      if (!shouldRun()) return;
      if (now - lastDrawTime >= FRAME_INTERVAL_MS) {
        lastDrawTime = now;
        drawFrame(now);
      }
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId || !shouldRun()) return;
      rafId = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const handleVisibility = () => {
      if (shouldRun()) startLoop();
      else stopLoop();
    };

    logoImg.onload = () => {
      logoLoaded = true;
      drawFrame(performance.now());
    };
    logoImg.src = labtoolsGsLogo;

    drawFrame(performance.now());
    startLoop();

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      stopLoop();
      document.removeEventListener('visibilitychange', handleVisibility);
      logoImg.onload = null;
      staticBg.width = 0;
      staticBg.height = 0;
    };
  }, [paused]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full object-contain rounded-[4px]"
    />
  );
});

IdleLogoCanvas.displayName = 'IdleLogoCanvas';
