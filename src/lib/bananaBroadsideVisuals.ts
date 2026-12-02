import { IRIS_EYE_PALETTES, IrisEyePalette, PowerUpKind } from './bananaBroadsideRules';

/**
 * Deterministic pseudo-random helper so every macro iris stamp has rich organic fiber variation
 * while remaining crisp and identical across renders.
 */
function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Renders a high-detail 96x96 offscreen macro Iris Eye Art medallion stamp inspired by
 * macro iris photography (dark limbal border, dense radial collagen fibers, organic collarette,
 * deep black pupil, and studio catchlights).
 */
export function createIrisEyeStamp(palette: IrisEyePalette, paletteIdx: number): HTMLCanvasElement {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cx = size / 2;
  const cy = size / 2;
  const outerR = 42;
  const pupilR = 13.2;

  // 1. Soft dark outer halo & limbal ring base
  ctx.save();
  const baseGrad = ctx.createRadialGradient(cx, cy, pupilR * 0.85, cx, cy, outerR);
  baseGrad.addColorStop(0, '#020617');
  baseGrad.addColorStop(0.28, palette.collarette);
  baseGrad.addColorStop(0.55, palette.midFiber);
  baseGrad.addColorStop(0.84, palette.outerFiber);
  baseGrad.addColorStop(0.95, palette.limbal);
  baseGrad.addColorStop(1, '#020617');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();

  // Clip fibrous strokes cleanly inside iris ring
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 1.5, 0, Math.PI * 2);
  ctx.clip();

  // 2. Layered radial collagen fibers (96 organic strands radiating from pupil to limbal edge)
  const fiberCount = 96;
  for (let i = 0; i < fiberCount; i++) {
    const baseAngle = (i / fiberCount) * Math.PI * 2;
    const jitterA = (seededUnit(paletteIdx * 300 + i) - 0.5) * 0.09;
    const ang = baseAngle + jitterA;
    const lenRatio = 0.72 + seededUnit(paletteIdx * 500 + i * 3) * 0.27;
    const startR = pupilR + 1 + seededUnit(paletteIdx * 700 + i) * 4;
    const endR = pupilR + (outerR - pupilR) * lenRatio;
    const midR = (startR + endR) * 0.52;
    const bend = (seededUnit(paletteIdx * 900 + i) - 0.5) * 0.14;

    ctx.strokeStyle =
      i % 4 === 0
        ? palette.collarette
        : i % 2 === 0
        ? palette.midFiber
        : palette.outerFiber;
    ctx.globalAlpha = i % 4 === 0 ? 0.62 : 0.45;
    ctx.lineWidth = i % 3 === 0 ? 1.65 : 1.05;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * startR, cy + Math.sin(ang) * startR);
    ctx.quadraticCurveTo(
      cx + Math.cos(ang + bend) * midR,
      cy + Math.sin(ang + bend) * midR,
      cx + Math.cos(ang + bend * 0.45) * endR,
      cy + Math.sin(ang + bend * 0.45) * endR
    );
    ctx.stroke();
  }

  // 3. Dark organic iris crypts (adds realistic macro-photography depth pockets)
  ctx.globalAlpha = 0.36;
  ctx.fillStyle = palette.limbal;
  for (let k = 0; k < 18; k++) {
    const ang = (k / 18) * Math.PI * 2 + seededUnit(paletteIdx * 131 + k) * 0.25;
    const dist = pupilR + 11 + seededUnit(paletteIdx * 211 + k) * 14;
    const rx = 2.0 + seededUnit(paletteIdx * 311 + k) * 3.4;
    const ry = 1.1 + seededUnit(paletteIdx * 411 + k) * 1.8;
    ctx.save();
    ctx.translate(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Luminous irregular collarette ring encircling the pupil
  ctx.globalAlpha = 0.82;
  ctx.strokeStyle = palette.collarette;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  const ringPts = 36;
  for (let i = 0; i <= ringPts; i++) {
    const a = (i / ringPts) * Math.PI * 2;
    const r = pupilR + 6.2 + (seededUnit(paletteIdx * 613 + (i % ringPts)) - 0.5) * 4.2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // 5. Deep pitch-black pupil core
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.arc(cx, cy, pupilR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle dark outer limbal vignette ring
  ctx.strokeStyle = palette.limbal;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 2, 0, Math.PI * 2);
  ctx.stroke();

  // 6. Crisp macro-lens specular catchlights
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.ellipse(cx - 10, cy - 11, 5.2, 3.2, -0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.beginPath();
  ctx.arc(cx + 9.5, cy + 10.5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Crisp luminous outer rim highlight so every iris stands out over dark ocean waves
  ctx.save();
  ctx.strokeStyle = palette.spark;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR + 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  return canvas;
}

export function createIrisEyeStamps(): HTMLCanvasElement[] {
  return IRIS_EYE_PALETTES.map((palette, idx) => createIrisEyeStamp(palette, idx));
}

/**
 * Renders a flying Armored Iris Eye Art projectile with luminous motion trail, spinning macro-iris disc,
 * hit-flash feedback, progressive crystalline fracture cracks, and a subtle radial durability arc.
 */
export function drawIrisEyeProjectile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  radius: number,
  pulseTime: number,
  angle: number,
  paletteIndex: number,
  irisStamps: HTMLCanvasElement[],
  hp?: number,
  maxHp?: number,
  hitFlashTimer = 0
): void {
  const safeIdx = ((paletteIndex % IRIS_EYE_PALETTES.length) + IRIS_EYE_PALETTES.length) % IRIS_EYE_PALETTES.length;
  const palette = IRIS_EYE_PALETTES[safeIdx];
  const stamp = irisStamps[safeIdx];
  const speed = Math.hypot(vx, vy) || 1;
  const ux = vx / speed;
  const uy = vy / speed;
  const tailLen = 26;
  const hpRatio = maxHp && maxHp > 0 && typeof hp === 'number' ? Math.max(0, Math.min(1, hp / maxHp)) : 1;
  const damageRatio = 1 - hpRatio;
  const hitJitter = hitFlashTimer > 0 ? Math.sin(pulseTime * 95) * 2.4 : damageRatio >= 0.7 ? Math.sin(pulseTime * 48) * 1.1 : 0;
  const scalePulse = 1 + Math.sin(pulseTime * 11) * 0.07 + (hitFlashTimer > 0 ? 0.1 : 0);

  ctx.save();
  // Radiant iris-colored energy tail
  const tailGrad = ctx.createLinearGradient(x, y, x - ux * tailLen, y - uy * tailLen);
  tailGrad.addColorStop(0, palette.glow);
  tailGrad.addColorStop(0.55, palette.glow.replace(/0\.\d+\)/, '0.24)'));
  tailGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = tailGrad;
  ctx.lineWidth = radius * 1.15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - ux * tailLen, y - uy * tailLen);
  ctx.stroke();

  // Outer aura halo
  ctx.translate(x + hitJitter, y);
  ctx.fillStyle = hitFlashTimer > 0 ? 'rgba(255, 255, 255, 0.72)' : palette.glow;
  ctx.beginPath();
  ctx.arc(0, 0, (radius + 4.8) * scalePulse, 0, Math.PI * 2);
  ctx.fill();

  // Crisp spinning macro Iris Eye Art stamp
  ctx.save();
  ctx.rotate(angle);
  ctx.scale(scalePulse, scalePulse);
  const drawSize = (radius + 4.5) * 2;
  if (stamp) {
    ctx.drawImage(stamp, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  } else {
    ctx.fillStyle = palette.midFiber;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Progressive crystalline fracture lines as armored Iris absorbs hits!
  if (damageRatio > 0.08) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const crackColor = damageRatio >= 0.65 ? '#FEF08A' : '#FFFFFF';
    const crackCount = damageRatio >= 0.68 ? 5 : damageRatio >= 0.36 ? 3 : 2;
    ctx.strokeStyle = crackColor;
    ctx.lineWidth = damageRatio >= 0.68 ? 2.1 : 1.5;
    for (let c = 0; c < crackCount; c++) {
      const baseAng = c * ((Math.PI * 2) / crackCount) + 0.35;
      const r1 = radius * 0.25;
      const r2 = radius * 0.62;
      const r3 = radius * 0.96;
      ctx.beginPath();
      ctx.moveTo(Math.cos(baseAng) * r1, Math.sin(baseAng) * r1);
      ctx.lineTo(Math.cos(baseAng + 0.22) * r2, Math.sin(baseAng + 0.22) * r2);
      ctx.lineTo(Math.cos(baseAng - 0.14) * r3, Math.sin(baseAng - 0.14) * r3);
      ctx.stroke();

      if (damageRatio >= 0.45) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(baseAng + 0.22) * r2, Math.sin(baseAng + 0.22) * r2);
        ctx.lineTo(Math.cos(baseAng + 0.62) * (radius * 0.88), Math.sin(baseAng + 0.62) * (radius * 0.88));
        ctx.stroke();
      }
    }
  }

  // Brief bright impact flash overlay on hit
  if (hitFlashTimer > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.75, hitFlashTimer * 6.5)})`;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle radial armor durability arc once damaged (shows remaining toughness at a glance)
  if (maxHp && maxHp > 1 && typeof hp === 'number' && hp < maxHp) {
    const arcR = radius + 6.5;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, arcR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = hpRatio > 0.5 ? '#38BDF8' : hpRatio > 0.25 ? '#FACC15' : '#FB7185';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, arcR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpRatio);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws an eldritch bio-mutant glowing slit eye (used on Mutated bosses across arms, tentacles & mantle).
 */
export function drawEldritchEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  elapsed: number,
  phase: number,
  irisColor = '#FDE047',
  glowColor = 'rgba(232, 121, 249, 0.7)'
): void {
  // Periodic quick eldritch blink
  const blinkCycle = (elapsed * 0.75 + phase * 1.37) % 4.6;
  const lidOpen = blinkCycle > 4.42 ? Math.max(0.12, Math.abs(blinkCycle - 4.51) / 0.09) : 1;

  ctx.save();
  ctx.translate(x, y);

  // Soft eerie glow
  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  // Dark organic eye socket
  ctx.fillStyle = '#1E082B';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.2, r * 0.86 * lidOpen, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glowing sclera / iris
  ctx.fillStyle = irisColor;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.94, r * 0.64 * lidOpen, 0, 0, Math.PI * 2);
  ctx.fill();

  // Vertical shifting reptilian/eldritch slit pupil
  const lookX = Math.sin(elapsed * 2.4 + phase) * r * 0.24;
  ctx.fillStyle = '#090212';
  ctx.beginPath();
  ctx.ellipse(lookX, 0, Math.max(1.1, r * 0.22), Math.max(1, r * 0.56 * lidOpen), 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny glint
  if (lidOpen > 0.5) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(lookX - r * 0.26, -r * 0.18, Math.max(0.9, r * 0.18), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ============================================================================
// MUSCULAR WHITE-STICKER-OUTLINED HUMAN ARM ENGINE (MATCHES BOSS HEAD CUTOUTS)
// ============================================================================

interface MuscularArmSpec {
  shoulderX: number;
  shoulderY: number;
  elbowX: number;
  elbowY: number;
  handX: number;
  handY: number;
  side: -1 | 1; // -1 = left side of boss, +1 = right side
  scale: number;
  isMutated: boolean;
  handPose: 'open' | 'throw' | 'fist' | 'grab';
  handAngle: number;
  elapsed: number;
  auraColor?: string;
  auraGlow?: string;
  heldBanana?: 'whole' | 'peeled' | 'supercharged' | null;
}

/**
 * Draws a mini yellow (or peeled / supercharged) banana gripped inside a boss's muscular hand.
 */
function drawHeldBananaInHand(
  ctx: CanvasRenderingContext2D,
  mode: 'whole' | 'peeled' | 'supercharged',
  elapsed: number
): void {
  ctx.save();
  ctx.scale(1.42, 1.42);
  if (mode === 'supercharged') {
    const pulse = 1 + Math.sin(elapsed * 26) * 0.14;
    ctx.fillStyle = 'rgba(244, 63, 94, 0.56)';
    ctx.beginPath();
    ctx.arc(0, 0, 23 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.48)';
    ctx.beginPath();
    ctx.arc(0, 0, 15 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp white sticker halo around banana so it reads clearly against dark ocean & fists
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(-13, -12);
  ctx.quadraticCurveTo(5, -20, 16, 6);
  ctx.quadraticCurveTo(1, 2, -13, -12);
  ctx.closePath();
  ctx.stroke();

  // Banana body
  ctx.fillStyle = mode === 'peeled' ? '#FEF9C3' : '#FACC15';
  ctx.strokeStyle = mode === 'supercharged' ? '#E11D48' : '#854D0E';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-13, -12);
  ctx.quadraticCurveTo(5, -20, 16, 6);
  ctx.quadraticCurveTo(1, 2, -13, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (mode === 'peeled') {
    // Bold yellow peel flaps curling outward
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#854D0E';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-1, -2);
    ctx.quadraticCurveTo(-15, 11, -19, 3);
    ctx.quadraticCurveTo(-9, 0, -1, -2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(5, 1);
    ctx.quadraticCurveTo(16, 15, 20, 7);
    ctx.quadraticCurveTo(11, 4, 5, 1);
    ctx.fill();
    ctx.stroke();
  } else {
    // Crisp highlight ridge & stem tips
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -11);
    ctx.quadraticCurveTo(4, -14, 11, 2);
    ctx.stroke();

    ctx.fillStyle = '#713F12';
    ctx.beginPath();
    ctx.arc(-13, -12, 2.5, 0, Math.PI * 2);
    ctx.arc(16, 6, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Renders a full sculpted muscular anime human arm (deltoid, bulging bicep/tricep, defined forearm,
 * wrist, and articulated 5-finger hand) wrapped in the exact same thick crisp WHITE STICKER OUTLINE
 * as the bosses' photo head cutouts, plus optional swirling glowing energy wisps.
 */
function drawMuscularStickerArm(
  ctx: CanvasRenderingContext2D,
  spec: MuscularArmSpec
): void {
  const {
    shoulderX,
    shoulderY,
    elbowX,
    elbowY,
    handX,
    handY,
    side,
    scale,
    isMutated,
    handPose,
    handAngle,
    elapsed,
    auraColor,
    auraGlow,
    heldBanana,
  } = spec;

  const skinHighlight = isMutated ? '#F5D0FE' : '#FFE4D0';
  const skinBase = isMutated ? '#D8A2CC' : '#F6C3A4';
  const skinShade = isMutated ? '#9D5C90' : '#D38E6B';
  const skinDeep = isMutated ? '#6B2B63' : '#A66346';
  const inkLine = isMutated ? '#3B0764' : '#4A2016';
  const nailFill = isMutated ? '#E879F9' : '#FFF1E6';

  const upperAng = Math.atan2(elbowY - shoulderY, elbowX - shoulderX);
  const upperLen = Math.max(12, Math.hypot(elbowX - shoulderX, elbowY - shoulderY));
  const foreAng = Math.atan2(handY - elbowY, handX - elbowX);
  const foreLen = Math.max(12, Math.hypot(handX - elbowX, handY - elbowY));

  const deltoidR = 17.5 * scale;
  const bicepHalfW = 14.5 * scale;
  const elbowR = 11.5 * scale;
  const forearmMaxW = 12.8 * scale;
  const wristHalfW = 7.4 * scale;

  const traceArmGeometry = (pass: 'white_outline' | 'fill_and_shade') => {
    const isOutline = pass === 'white_outline';

    const applySegmentStyle = (fillStyle: string | CanvasGradient) => {
      if (isOutline) {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 10.5 * scale;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
      } else {
        ctx.fillStyle = fillStyle;
        ctx.strokeStyle = inkLine;
        ctx.lineWidth = 2.1 * Math.min(1.2, scale);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
      }
    };

    // --- A. Sculpted Deltoid Shoulder Cap ---
    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.rotate(upperAng);
    const deltGrad = ctx.createRadialGradient(-3 * scale, -5 * scale, 2, 0, 0, deltoidR * 1.15);
    deltGrad.addColorStop(0, skinHighlight);
    deltGrad.addColorStop(0.62, skinBase);
    deltGrad.addColorStop(1, skinShade);
    applySegmentStyle(deltGrad);
    ctx.beginPath();
    ctx.ellipse(2 * scale, 0, deltoidR * 1.18, deltoidR * 0.94, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner deltoid muscle striations
    if (!isOutline) {
      ctx.strokeStyle = skinDeep;
      ctx.lineWidth = 1.45 * scale;
      ctx.beginPath();
      ctx.arc(4 * scale, 0, deltoidR * 0.72, -0.85, 0.85);
      ctx.stroke();
    }
    ctx.restore();

    // --- B. Bulging Bicep & Tricep Upper Arm ---
    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.rotate(upperAng);
    const upperGrad = ctx.createLinearGradient(0, -bicepHalfW, 0, bicepHalfW);
    upperGrad.addColorStop(0, skinHighlight);
    upperGrad.addColorStop(0.45, skinBase);
    upperGrad.addColorStop(0.82, skinShade);
    upperGrad.addColorStop(1, skinDeep);
    applySegmentStyle(upperGrad);

    const topBulge = -(side > 0 ? bicepHalfW * 1.32 : bicepHalfW * 1.08);
    const botBulge = side > 0 ? bicepHalfW * 1.08 : bicepHalfW * 1.32;
    ctx.beginPath();
    ctx.moveTo(4 * scale, -bicepHalfW * 0.8);
    ctx.bezierCurveTo(
      upperLen * 0.32,
      topBulge,
      upperLen * 0.72,
      topBulge * 0.92,
      upperLen,
      -elbowR * 0.84
    );
    ctx.arc(upperLen, 0, elbowR * 0.86, -Math.PI / 2, Math.PI / 2);
    ctx.bezierCurveTo(
      upperLen * 0.72,
      botBulge * 0.92,
      upperLen * 0.32,
      botBulge,
      4 * scale,
      bicepHalfW * 0.8
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Anatomical bicep-tricep separation crease & highlight
    if (!isOutline) {
      ctx.strokeStyle = skinDeep;
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      ctx.moveTo(upperLen * 0.16, 0);
      ctx.quadraticCurveTo(upperLen * 0.5, -side * 3 * scale, upperLen * 0.86, 1.5 * scale);
      ctx.stroke();

      const hiY = side > 0 ? topBulge * 0.54 : botBulge * 0.54;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.lineWidth = 2.4 * scale;
      ctx.beginPath();
      ctx.moveTo(upperLen * 0.24, hiY);
      ctx.quadraticCurveTo(upperLen * 0.52, hiY * 1.18, upperLen * 0.78, hiY * 0.85);
      ctx.stroke();
    }
    ctx.restore();

    // --- C. Sculpted Muscular Forearm (brachioradialis bulge tapering cleanly to wrist) ---
    ctx.save();
    ctx.translate(elbowX, elbowY);
    ctx.rotate(foreAng);
    const foreGrad = ctx.createLinearGradient(0, -forearmMaxW, 0, forearmMaxW);
    foreGrad.addColorStop(0, skinHighlight);
    foreGrad.addColorStop(0.5, skinBase);
    foreGrad.addColorStop(0.85, skinShade);
    foreGrad.addColorStop(1, skinDeep);
    applySegmentStyle(foreGrad);

    ctx.beginPath();
    ctx.moveTo(-2 * scale, -elbowR * 0.85);
    ctx.bezierCurveTo(
      foreLen * 0.26,
      -forearmMaxW * 1.18,
      foreLen * 0.64,
      -wristHalfW * 1.18,
      foreLen,
      -wristHalfW
    );
    ctx.lineTo(foreLen, wristHalfW);
    ctx.bezierCurveTo(
      foreLen * 0.64,
      wristHalfW * 1.18,
      foreLen * 0.26,
      forearmMaxW * 1.08,
      -2 * scale,
      elbowR * 0.85
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Forearm muscle tendon line & elbow crease
    if (!isOutline) {
      ctx.strokeStyle = skinDeep;
      ctx.lineWidth = 1.35 * scale;
      ctx.beginPath();
      ctx.moveTo(foreLen * 0.14, -1.5 * scale);
      ctx.quadraticCurveTo(foreLen * 0.48, -side * 2.5 * scale, foreLen * 0.88, 0);
      ctx.stroke();

      if (isMutated) {
        ctx.strokeStyle = '#E879F9';
        ctx.lineWidth = 2.0 * scale;
        ctx.beginPath();
        ctx.moveTo(foreLen * 0.1, side * 3 * scale);
        ctx.quadraticCurveTo(foreLen * 0.5, -side * 2 * scale, foreLen * 0.9, side * 1.5 * scale);
        ctx.stroke();
      }
    }
    ctx.restore();

    // --- D. Articulated Human Hand (Open Cupped / Throwing / Fist / Grabbing) ---
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(handAngle);
    ctx.scale(side * scale, scale);

    if (handPose === 'fist') {
      // Held banana pokes boldly out of the top of the gripping fist!
      if (!isOutline && heldBanana) {
        ctx.save();
        ctx.translate(4, -17);
        ctx.rotate(-0.45);
        drawHeldBananaInHand(ctx, heldBanana, elapsed);
        ctx.restore();
      }

      // Clenched muscular fist base
      const fistGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, 19);
      fistGrad.addColorStop(0, skinHighlight);
      fistGrad.addColorStop(0.65, skinBase);
      fistGrad.addColorStop(1, skinShade);
      applySegmentStyle(fistGrad);
      ctx.beginPath();
      ctx.roundRect(-15, -13, 30, 26, 10);
      ctx.fill();
      ctx.stroke();

      // 4 curled knuckles across front of fist
      for (let k = 0; k < 4; k++) {
        const kx = -11 + k * 7.2;
        applySegmentStyle(skinBase);
        ctx.beginPath();
        ctx.roundRect(kx - 3.4, -3, 6.8, 14, 3.2);
        ctx.fill();
        ctx.stroke();
      }

      // Wrapped thumb clamping across knuckles
      applySegmentStyle(skinHighlight);
      ctx.beginPath();
      ctx.roundRect(-14, -7, 17, 8, 4);
      ctx.fill();
      ctx.stroke();
    } else {
      // Open cupped / throwing / grabbing 5-finger hand
      const spreadBoost = handPose === 'throw' ? 0.16 : handPose === 'grab' ? 0.1 : 0;
      const fingerSpecs = [
        { bx: -13, by: 5, ang: 0.44 + spreadBoost, len: 22, w: 6.2 },
        { bx: -4, by: 8, ang: 0.14 + spreadBoost * 0.4, len: 25, w: 6.5 },
        { bx: 5.5, by: 7, ang: -0.14 - spreadBoost * 0.4, len: 23, w: 6.2 },
        { bx: 13.5, by: 3, ang: -0.45 - spreadBoost, len: 18.5, w: 5.6 },
      ];

      for (const f of fingerSpecs) {
        ctx.save();
        ctx.translate(f.bx, f.by);
        ctx.rotate(f.ang);
        applySegmentStyle(skinBase);
        ctx.beginPath();
        ctx.roundRect(-f.w / 2, -2, f.w, f.len, f.w * 0.48);
        ctx.fill();
        ctx.stroke();
        if (!isOutline) {
          ctx.strokeStyle = skinShade;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-f.w * 0.28, f.len * 0.48);
          ctx.lineTo(f.w * 0.28, f.len * 0.48);
          ctx.stroke();

          ctx.fillStyle = nailFill;
          if (isMutated) {
            ctx.beginPath();
            ctx.moveTo(-f.w * 0.28, f.len - 2);
            ctx.lineTo(0, f.len + 6.5);
            ctx.lineTo(f.w * 0.28, f.len - 2);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.ellipse(0, f.len - 3, f.w * 0.25, 2.0, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Articulated Thumb
      ctx.save();
      ctx.translate(-15.5, -4);
      ctx.rotate(1.04);
      applySegmentStyle(skinBase);
      ctx.beginPath();
      ctx.roundRect(-3.6, -2, 7.2, 19, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Sculpted Palm
      const palmGrad = ctx.createRadialGradient(-2, -2, 3, 0, 2, 20);
      palmGrad.addColorStop(0, skinHighlight);
      palmGrad.addColorStop(0.68, skinBase);
      palmGrad.addColorStop(1, skinShade);
      applySegmentStyle(palmGrad);
      ctx.beginPath();
      ctx.ellipse(0, -1, 17.5, 15.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (!isOutline) {
        ctx.strokeStyle = skinShade;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(2, 2, 9, 0.2, 1.85);
        ctx.stroke();

        if (heldBanana) {
          ctx.save();
          ctx.translate(0, 4);
          ctx.rotate(-0.2);
          drawHeldBananaInHand(ctx, heldBanana, elapsed);
          ctx.restore();
        }
      }
    }

    ctx.restore();
  };

  // PASS 1: Crisp Thick White Sticker Outline (with subtle drop shadow, matching head cutout!)
  ctx.save();
  ctx.shadowColor = 'rgba(2, 6, 23, 0.56)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 3;
  traceArmGeometry('white_outline');
  ctx.restore();

  // PASS 2: Muscular Anatomical Fill, Shading & Ink Contour
  ctx.save();
  traceArmGeometry('fill_and_shade');
  ctx.restore();

  // PASS 3: Swirling Anime Energy Aura Ribbons wrapping bicep & forearm (inspired by reference photo!)
  if (auraColor) {
    ctx.save();
    ctx.lineCap = 'round';
    const swirlGlow = auraGlow ?? 'rgba(168, 85, 247, 0.55)';
    for (let ring = 0; ring < 3; ring++) {
      const t = 0.22 + ring * 0.34;
      const rx =
        ring < 2
          ? shoulderX + (elbowX - shoulderX) * (t * 1.15)
          : elbowX + (handX - elbowX) * 0.58;
      const ry =
        ring < 2
          ? shoulderY + (elbowY - shoulderY) * (t * 1.15)
          : elbowY + (handY - elbowY) * 0.58;
      const ang = ring < 2 ? upperAng : foreAng;
      const wave = Math.sin(elapsed * 11 + ring * 2.1 + side) * 3.5 * scale;

      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(ang + Math.PI / 2);

      // Soft neon glow stroke
      ctx.strokeStyle = swirlGlow;
      ctx.lineWidth = 6.5 * scale;
      ctx.beginPath();
      ctx.moveTo(-18 * scale, -4 * scale + wave);
      ctx.bezierCurveTo(
        -6 * scale,
        -12 * scale - wave,
        8 * scale,
        10 * scale + wave,
        20 * scale,
        -2 * scale - wave * 0.5
      );
      ctx.stroke();

      // Bright electric core ribbon
      ctx.strokeStyle = auraColor;
      ctx.lineWidth = 2.4 * scale;
      ctx.beginPath();
      ctx.moveTo(-18 * scale, -4 * scale + wave);
      ctx.bezierCurveTo(
        -6 * scale,
        -12 * scale - wave,
        8 * scale,
        10 * scale + wave,
        20 * scale,
        -2 * scale - wave * 0.5
      );
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
}

export interface GraffiHandsRenderParams {
  bossScale: number;
  isMutated: boolean;
  handProgress: number; // 0 (hidden) -> 1 (fully popped out)
  handState: 'hidden' | 'emerging' | 'charging' | 'firing' | 'retracting';
  chargeRatio: number; // 0..1 while charging
  fireRecoil: number; // 0..1 rhythmic thrust
  leftThrowAnim?: number; // 1 -> 0 active whip throw pulse on left arm
  rightThrowAnim?: number; // 1 -> 0 active whip throw pulse on right arm
  elapsed: number;
  previewPaletteIdx: number;
  irisStamps: HTMLCanvasElement[];
}

/**
 * Computes the world-space palm release coordinates for Graffi Star's left & right
 * muscular human arms, including dynamic wind-up & whip-throw arc!
 */
export function getGraffiHandOffsets(
  bossScale: number,
  handProgress: number,
  fireRecoil = 0,
  leftThrowAnim = 0,
  rightThrowAnim = 0
): {
  leftX: number;
  leftY: number;
  rightX: number;
  rightY: number;
} {
  const ease = 1 - Math.pow(1 - Math.max(0, Math.min(1, handProgress)), 3);
  const calcSide = (dir: -1 | 1, throwAnim: number) => {
    // Athletic throwing arc: cocks high & wide during charge/ready, whips forward & downward when launching Iris orbs!
    const whip = Math.sin(Math.max(0, Math.min(1, throwAnim)) * Math.PI);
    const spreadX = (86 + ease * 62 - whip * 28) * bossScale;
    const handY = (-24 + ease * 4 + fireRecoil * 10 + whip * 64) * bossScale;
    return { x: dir * spreadX, y: handY };
  };
  const left = calcSide(-1, leftThrowAnim);
  const right = calcSide(1, rightThrowAnim);
  return {
    leftX: left.x,
    leftY: left.y,
    rightX: right.x,
    rightY: right.y,
  };
}

/**
 * Renders Graffi Star's two FULL MUSCULAR WHITE-OUTLINED HUMAN ARMS wrapped in glowing purple/assorted
 * energy wisps, flexing a bold bent-elbow bicep silhouette and whipping forward to throw big Macro Iris Eye Art orbs!
 */
export function drawGraffiHumanHands(
  ctx: CanvasRenderingContext2D,
  params: GraffiHandsRenderParams
): void {
  const {
    bossScale,
    isMutated,
    handProgress,
    handState,
    chargeRatio,
    fireRecoil,
    leftThrowAnim = 0,
    rightThrowAnim = 0,
    elapsed,
    previewPaletteIdx,
    irisStamps,
  } = params;

  if (handProgress <= 0.01) return;

  const ease = 1 - Math.pow(1 - Math.max(0, Math.min(1, handProgress)), 3);
  const offsets = getGraffiHandOffsets(
    bossScale,
    handProgress,
    fireRecoil,
    leftThrowAnim,
    rightThrowAnim
  );
  const armScale = bossScale * (isMutated ? 1.18 : 1.08) * (0.48 + 0.52 * ease);
  const tremble = handState === 'charging' ? 2.6 * chargeRatio : handState === 'firing' ? 1.8 : 0;

  const sides: Array<{
    dir: -1 | 1;
    handX: number;
    handY: number;
    throwAnim: number;
    stampShift: number;
  }> = [
    {
      dir: -1,
      handX: offsets.leftX,
      handY: offsets.leftY,
      throwAnim: leftThrowAnim,
      stampShift: 0,
    },
    {
      dir: 1,
      handX: offsets.rightX,
      handY: offsets.rightY,
      throwAnim: rightThrowAnim,
      stampShift: 3,
    },
  ];

  for (const s of sides) {
    const pIdx = (previewPaletteIdx + s.stampShift) % IRIS_EYE_PALETTES.length;
    const pal = IRIS_EYE_PALETTES[pIdx];
    const stamp = irisStamps[pIdx];

    const jx = tremble > 0 ? Math.sin(elapsed * 54 + s.dir) * tremble : 0;
    const jy = tremble > 0 ? Math.cos(elapsed * 46 + s.dir) * tremble : 0;
    const whip = Math.sin(Math.max(0, Math.min(1, s.throwAnim)) * Math.PI);

    // Sculpted deltoid shoulder anchored at Graffi Star's upper flank behind her white-outlined head
    const shoulderX = s.dir * (52 + ease * 14) * bossScale;
    const shoulderY = (-14 - (handState === 'charging' ? chargeRatio * 6 : 0)) * bossScale;

    // Dramatic 90-degree muscular bent elbow (drops LOW & WIDE so bicep & forearm flex boldly like the reference!)
    const chargeFlex = handState === 'charging' ? chargeRatio * 14 * bossScale : 0;
    const elbowX = s.dir * (108 + ease * 34 - whip * 6) * bossScale + jx * 0.5;
    const elbowY = (36 + ease * 24 - chargeFlex * 0.35 + whip * 18) * bossScale + jy * 0.5;

    // Raised flexed forearm -> cupped 5-finger palm holding the glowing Iris orb, whipping down on throw!
    const hx = s.handX + jx;
    const hy = s.handY + jy - chargeFlex;
    const handAngle =
      s.dir * (Math.PI * 0.88 - whip * 1.15) +
      Math.sin(elapsed * 7 + s.dir) * 0.06;

    drawMuscularStickerArm(ctx, {
      shoulderX,
      shoulderY,
      elbowX,
      elbowY,
      handX: hx,
      handY: hy,
      side: s.dir,
      scale: armScale,
      isMutated,
      handPose: whip > 0.25 ? 'throw' : 'open',
      handAngle,
      elapsed,
      auraColor: isMutated ? '#E879F9' : pal.spark,
      auraGlow: isMutated ? 'rgba(192, 38, 211, 0.54)' : pal.glow,
    });

    // BIG GLOWING MACRO IRIS EYE ART ORB CRADLED & THROWN FROM THE OPEN MUSCULAR HAND!
    if (handState === 'charging' || handState === 'firing') {
      const orbScale =
        handState === 'charging'
          ? 0.45 + chargeRatio * 0.94
          : 0.94 + whip * 0.38 + Math.sin(elapsed * 30) * 0.08;

      ctx.save();
      ctx.translate(hx, hy - (1 - whip) * 4 * armScale);

      // Fiery purple/iris-colored energy halo matching reference artwork
      const auraR = 36 * armScale * orbScale;
      const aura = ctx.createRadialGradient(0, 0, 5, 0, 0, auraR);
      aura.addColorStop(0, '#FFFFFF');
      aura.addColorStop(0.32, pal.spark);
      aura.addColorStop(0.68, pal.glow);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Swirling flame-arc rings around the palm Iris orb
      ctx.strokeStyle = pal.spark;
      ctx.lineWidth = 2.6 * armScale;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 27 * armScale * orbScale, elapsed * 8 * s.dir, elapsed * 8 * s.dir + Math.PI * 1.55);
      ctx.stroke();
      ctx.setLineDash([]);

      // Big Spinning Macro Iris Eye Art Medallion right in her throwing palm
      const irisSize = 39 * armScale * orbScale;
      ctx.rotate(elapsed * 5.2 * s.dir);
      if (stamp) {
        ctx.drawImage(stamp, -irisSize / 2, -irisSize / 2, irisSize, irisSize);
      }
      ctx.restore();
    }
  }
}

// ============================================================================
// BOSS GIL 20% HP BANANA FEAST — MUSCULAR ARMS + FUNNY UPSET CHEWING OVERLAY
// ============================================================================

export interface GilFeastRenderParams {
  bossScale: number;
  isMutated: boolean;
  feastState: 'idle' | 'emerging' | 'catching' | 'eating' | 'retracting';
  feastProgress: number; // 0..1
  chompPhase: number;
  bananasCaught: number;
  elapsed: number;
}

/**
 * Renders Boss Gil's two popped-out FULL MUSCULAR WHITE-OUTLINED HUMAN ARMS during his
 * one-time 20% HP Banana Feast: grabbing incoming ship bananas, then alternating stuffing
 * peeled bananas straight into his grumpy upset mouth!
 */
export function drawGilFeastArms(
  ctx: CanvasRenderingContext2D,
  params: GilFeastRenderParams
): void {
  const { bossScale, isMutated, feastState, feastProgress, chompPhase, elapsed } = params;
  if (feastState === 'idle' || feastProgress <= 0.01) return;

  const ease = 1 - Math.pow(1 - Math.max(0, Math.min(1, feastProgress)), 3);
  const armScale = bossScale * (isMutated ? 1.06 : 0.96) * (0.45 + 0.55 * ease);

  // Subtle emerald/gold feast vacuum ring during catching phase
  if (feastState === 'catching') {
    ctx.save();
    const vacPulse = 1 + Math.sin(elapsed * 14) * 0.06;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = 3 * bossScale;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(0, 12 * bossScale, 126 * bossScale * vacPulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  for (const dir of [-1, 1] as const) {
    const shoulderX = dir * (50 + ease * 10) * bossScale;
    const shoulderY = 4 * bossScale;

    let elbowX: number;
    let elbowY: number;
    let handX: number;
    let handY: number;
    let handPose: MuscularArmSpec['handPose'] = 'grab';
    let handAngle = dir * -0.25;
    let heldBanana: MuscularArmSpec['heldBanana'] = null;

    if (feastState === 'eating') {
      // Comical rapid alternating left/right banana-shoveling motion straight to mouth!
      const feedCycle = Math.sin(chompPhase * 9.5 + (dir < 0 ? 0 : Math.PI));
      const toMouth = Math.max(0, feedCycle); // 0 = poised at side, 1 = stuffing banana in mouth!
      elbowX = dir * (96 - toMouth * 18) * bossScale;
      elbowY = (30 + toMouth * 12) * bossScale;
      handX = dir * (84 - toMouth * 62) * bossScale;
      handY = (32 - toMouth * 14) * bossScale;
      handPose = 'fist';
      handAngle = dir * (0.55 + toMouth * 0.55);
      heldBanana = 'peeled';
    } else {
      // Wide muscular catching stance grabbing bananas out of the air!
      const grabWave = Math.sin(elapsed * 12 + dir * 1.4);
      elbowX = dir * (98 + ease * 20) * bossScale;
      elbowY = (14 + ease * 18 + grabWave * 6) * bossScale;
      handX = dir * (82 + ease * 50) * bossScale;
      handY = (34 + ease * 32 - grabWave * 10) * bossScale;
      handPose = feastState === 'catching' && grabWave > 0.25 ? 'fist' : 'grab';
      handAngle = dir * -0.4 + grabWave * 0.18;
      heldBanana = feastState === 'catching' ? 'whole' : null;
    }

    drawMuscularStickerArm(ctx, {
      shoulderX,
      shoulderY,
      elbowX,
      elbowY,
      handX,
      handY,
      side: dir,
      scale: armScale,
      isMutated,
      handPose,
      handAngle,
      elapsed,
      auraColor: feastState === 'eating' ? '#34D399' : '#FDE047',
      auraGlow:
        feastState === 'eating'
          ? 'rgba(16, 185, 129, 0.48)'
          : 'rgba(250, 204, 21, 0.42)',
      heldBanana,
    });
  }
}

/**
 * Draws comical puffy chewing cheeks, banana-munching sparkles, and floating emerald +HP hearts/crosses
 * over Boss Gil's upset face while he furiously stuffs & eats bananas!
 */
export function drawGilChewingOverlay(
  ctx: CanvasRenderingContext2D,
  bossScale: number,
  chompPhase: number,
  elapsed: number
): void {
  const chomp = Math.abs(Math.sin(chompPhase * 11));
  ctx.save();

  // Funny puffed-out stuffed cheeks bulging left and right while chewing!
  const cheekR = (9 + chomp * 4.5) * bossScale;
  for (const dir of [-1, 1]) {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.34)';
    ctx.beginPath();
    ctx.arc(dir * 20 * bossScale, 15 * bossScale, cheekR, 0, Math.PI * 2);
    ctx.fill();

    // Comic curved puff-lines outside cheeks
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.0 * bossScale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(
      dir * 24 * bossScale,
      15 * bossScale,
      cheekR * 0.85,
      dir > 0 ? -0.7 : Math.PI - 0.7,
      dir > 0 ? 0.7 : Math.PI + 0.7
    );
    ctx.stroke();
  }

  // Comical half-eaten banana poking out of his grumpy chomping mouth!
  ctx.save();
  ctx.translate(4 * bossScale, (22 - chomp * 3.5) * bossScale);
  ctx.rotate(-0.22 + chomp * 0.28);
  ctx.scale(0.92 * bossScale, 0.92 * bossScale);
  drawHeldBananaInHand(ctx, 'peeled', elapsed);
  ctx.restore();

  // Flying cartoon banana crumbs popping from his puffed chewing cheeks
  for (let c = 0; c < 5; c++) {
    const ct = (elapsed * 2.4 + c * 0.2) % 1;
    const dir = c % 2 === 0 ? 1 : -1;
    const cx = dir * (18 + ct * 38) * bossScale;
    const cy = (18 - Math.sin(ct * Math.PI) * 18 + ct * 14) * bossScale;
    ctx.fillStyle = c % 2 === 0 ? '#FEF08A' : '#FACC15';
    ctx.beginPath();
    ctx.arc(cx, cy, (3.2 - ct * 1.6) * bossScale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rising bright green +HP heal crosses floating around his head
  for (let k = 0; k < 4; k++) {
    const t = (elapsed * 1.35 + k * 0.25) % 1;
    const px = Math.sin(k * 2.3 + elapsed * 3) * 46 * bossScale;
    const py = (26 - t * 88) * bossScale;
    const alpha = Math.sin(t * Math.PI);
    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    ctx.translate(px, py);
    ctx.fillStyle = '#34D399';
    ctx.strokeStyle = '#064E3B';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-2.5 * bossScale, -7 * bossScale, 5 * bossScale, 14 * bossScale, 1.5);
    ctx.roundRect(-7 * bossScale, -2.5 * bossScale, 14 * bossScale, 5 * bossScale, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// BOSS DEWA <= 50% HP BANANA CATCH & COUNTER-THROW ARM + ENEMY BANANA HAZARD
// ============================================================================

export interface DewaCatchArmRenderParams {
  bossScale: number;
  isMutated: boolean;
  catchState: 'idle' | 'catching' | 'throwing';
  side: -1 | 1;
  progress: number; // 0..1
  elapsed: number;
}

export function getDewaCatchHandOffset(
  bossScale: number,
  side: -1 | 1,
  catchState: 'idle' | 'catching' | 'throwing'
): { x: number; y: number } {
  if (catchState === 'throwing') {
    return { x: side * 74 * bossScale, y: 66 * bossScale };
  }
  return { x: side * 116 * bossScale, y: -14 * bossScale };
}

/**
 * Renders Boss Dewa's popped-out FULL MUSCULAR WHITE-OUTLINED HUMAN ARM when he catches
 * the ship's banana at <= 50% HP and whips it straight back!
 */
export function drawDewaCatchArm(
  ctx: CanvasRenderingContext2D,
  params: DewaCatchArmRenderParams
): void {
  const { bossScale, isMutated, catchState, side, progress, elapsed } = params;
  if (catchState === 'idle' || progress <= 0.01) return;

  const ease = Math.max(0, Math.min(1, progress));
  const armScale = bossScale * (isMutated ? 1.05 : 0.95) * (0.55 + 0.45 * ease);
  const shoulderX = side * 46 * bossScale;
  const shoulderY = -8 * bossScale;

  const isThrowing = catchState === 'throwing';
  const elbowX = side * (isThrowing ? 104 : 92) * bossScale;
  const elbowY = (isThrowing ? 24 : -34) * bossScale;
  const handPos = getDewaCatchHandOffset(bossScale, side, catchState);

  drawMuscularStickerArm(ctx, {
    shoulderX,
    shoulderY,
    elbowX,
    elbowY,
    handX: handPos.x,
    handY: handPos.y,
    side,
    scale: armScale,
    isMutated,
    handPose: isThrowing ? 'throw' : 'fist',
    handAngle: side * (isThrowing ? 0.55 : -0.75),
    elapsed,
    auraColor: '#FB7185',
    auraGlow: 'rgba(244, 63, 94, 0.55)',
    heldBanana: isThrowing ? null : 'supercharged',
  });
}

/**
 * Renders Boss Dewa's supercharged counter-thrown banana hurtling back at the cruise ship:
 * fiery crimson-gold trail, glowing red-hot danger halo, and spinning banana silhouette.
 */
export function drawEnemyBananaHazard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  radius: number,
  angle: number,
  pulseTime: number
): void {
  const speed = Math.hypot(vx, vy) || 1;
  const ux = vx / speed;
  const uy = vy / speed;
  const tailLen = 34;
  const scalePulse = 1 + Math.sin(pulseTime * 18) * 0.1;

  ctx.save();
  // Fiery crimson-amber velocity streak
  const tailGrad = ctx.createLinearGradient(x, y, x - ux * tailLen, y - uy * tailLen);
  tailGrad.addColorStop(0, 'rgba(244, 63, 94, 0.9)');
  tailGrad.addColorStop(0.5, 'rgba(250, 204, 21, 0.5)');
  tailGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.strokeStyle = tailGrad;
  ctx.lineWidth = radius * 1.15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - ux * tailLen, y - uy * tailLen);
  ctx.stroke();

  // Danger crimson halo ring
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.42)';
  ctx.beginPath();
  ctx.arc(0, 0, (radius + 5.5) * scalePulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FDA4AF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, (radius + 2.5) * scalePulse, 0, Math.PI * 2);
  ctx.stroke();

  // Spinning white-outlined golden-crimson counter-thrown banana
  ctx.rotate(angle);
  ctx.scale(scalePulse * 1.18, scalePulse * 1.18);

  // Crisp white outline so it pops unmistakably as a lethal boss projectile
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -7);
  ctx.quadraticCurveTo(4, -12, 11, 5);
  ctx.quadraticCurveTo(0, 1.5, -10, -7);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#BE123C';
  ctx.lineWidth = 1.8;
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-5.5, -6);
  ctx.quadraticCurveTo(3.5, -8, 8, 2);
  ctx.stroke();

  ctx.fillStyle = '#881337';
  ctx.beginPath();
  ctx.arc(-10, -7, 2.1, 0, Math.PI * 2);
  ctx.arc(11, 5, 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// ============================================================================
// 4-WEAPON SPECIAL ARSENAL VISUALS
// (BLACK NIKON DSLR THROW · CAMERA FLASH CANNON · HOMING TORPEDOES · CAPSULES)
// ============================================================================

/**
 * Draws the detailed matte-black Nikon DSLR camera silhouette (shared by projectile & pickup icon):
 * crisp white sticker rim so it pops against the dark ocean, pentaprism hump with bold white "NIKON"
 * lettering, iconic red Nikon grip accent stripe, multi-coated optical glass lens barrel & mode dial.
 */
function drawBlackNikonBody(
  ctx: CanvasRenderingContext2D,
  scale: number,
  showText: boolean
): void {
  ctx.save();
  ctx.scale(scale, scale);

  // Pass 1: Crisp white outer sticker rim (matches game cutout style & keeps black camera ultra-legible!)
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(-22, -10, 44, 27, 5);
  ctx.fill();
  ctx.stroke();
  // Pentaprism top hump outline
  ctx.beginPath();
  ctx.moveTo(-12, -10);
  ctx.lineTo(-8, -19);
  ctx.lineTo(8, -19);
  ctx.lineTo(12, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Pass 2: Matte Charcoal-Black DSLR Chassis
  const bodyGrad = ctx.createLinearGradient(0, -19, 0, 17);
  bodyGrad.addColorStop(0, '#27272A');
  bodyGrad.addColorStop(0.42, '#111827');
  bodyGrad.addColorStop(1, '#030712');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#3F3F46';
  ctx.lineWidth = 1.2;

  // Main body
  ctx.beginPath();
  ctx.roundRect(-21, -9.5, 42, 26, 4.5);
  ctx.fill();
  ctx.stroke();

  // Right-hand ergonomic grip + iconic RED Nikon accent slash
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.roundRect(-20.5, -8.5, 9.5, 24, 3);
  ctx.fill();

  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13.5, -4.5);
  ctx.quadraticCurveTo(-11.5, 1.5, -14.2, 6.5);
  ctx.stroke();

  // Top shutter button + mode dial
  ctx.fillStyle = '#D4D4D8';
  ctx.beginPath();
  ctx.roundRect(-18.5, -12.5, 5.5, 3, 1);
  ctx.fill();
  ctx.fillStyle = '#52525B';
  ctx.beginPath();
  ctx.roundRect(11.5, -12.5, 6.5, 3, 1);
  ctx.fill();

  // Pentaprism Hump (black with silver hot-shoe rim)
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#52525B';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-11.5, -9.5);
  ctx.lineTo(-8, -18.5);
  ctx.lineTo(8, -18.5);
  ctx.lineTo(11.5, -9.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Silver hot-shoe mount on top
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(-4.5, -19.2, 9, 2);

  // Sharp white "NIKON" text stamped across pentaprism!
  if (showText) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 7.2px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NIKON', 0, -13);
  }

  // Multi-coated DSLR Lens Barrel (center-right)
  const lx = 2;
  const ly = 4;
  // Outer silver mount ring
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.arc(lx, ly, 11.4, 0, Math.PI * 2);
  ctx.fill();
  // Matte knurled barrel
  ctx.fillStyle = '#09090B';
  ctx.beginPath();
  ctx.arc(lx, ly, 9.8, 0, Math.PI * 2);
  ctx.fill();
  // Signature gold Nikon pro lens ring
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(lx, ly, 8.2, 0, Math.PI * 2);
  ctx.stroke();
  // Deep coated optical glass element
  const lensGrad = ctx.createRadialGradient(lx - 2.5, ly - 2.5, 1, lx, ly, 7.2);
  lensGrad.addColorStop(0, '#38BDF8');
  lensGrad.addColorStop(0.45, '#1E3A8A');
  lensGrad.addColorStop(1, '#020617');
  ctx.fillStyle = lensGrad;
  ctx.beginPath();
  ctx.arc(lx, ly, 6.9, 0, Math.PI * 2);
  ctx.fill();
  // Crisp glass specular highlights
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.beginPath();
  ctx.ellipse(lx - 2.4, ly - 2.4, 2.2, 1.3, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(125, 211, 252, 0.7)';
  ctx.beginPath();
  ctx.arc(lx + 2.5, ly + 2.2, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Tiny AF assist lamp dot
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(-10.5, -5.5, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Renders a heavy spinning Black NIKON DSLR camera projectile soaring upward with motion-blur arcs!
 */
export function drawNikonCameraProjectile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  angle: number,
  scale: number,
  elapsed: number
): void {
  const speed = Math.hypot(vx, vy) || 1;
  const ux = vx / speed;
  const uy = vy / speed;

  ctx.save();
  // Crisp silver-red kinetic streak behind the thrown DSLR
  const streakGrad = ctx.createLinearGradient(x, y, x - ux * 36, y - uy * 36);
  streakGrad.addColorStop(0, 'rgba(248, 250, 252, 0.65)');
  streakGrad.addColorStop(0.45, 'rgba(239, 68, 68, 0.35)');
  streakGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.strokeStyle = streakGrad;
  ctx.lineWidth = 22 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - ux * 36, y - uy * 36);
  ctx.stroke();

  ctx.translate(x, y);

  // Subtle spinning motion-blur swoosh ring
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.5)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 24 * scale, elapsed * 14, elapsed * 14 + Math.PI * 1.1);
  ctx.stroke();
  ctx.restore();

  // Gentle tumble rock (keeps "NIKON" readable while clearly spinning/thrown!)
  ctx.rotate(Math.sin(angle * 0.5) * 0.48 + (vx > 10 ? 0.14 : vx < -10 ? -0.14 : 0));
  drawBlackNikonBody(ctx, scale * 0.94, true);

  ctx.restore();
}

/**
 * Renders a Camera Flash Cannon strobe shell hurtling upward before detonating in an aperture blast.
 */
export function drawFlashCannonShell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  radius: number,
  elapsed: number
): void {
  const speed = Math.hypot(vx, vy) || 1;
  const ux = vx / speed;
  const uy = vy / speed;
  const pulse = 1 + Math.sin(elapsed * 26) * 0.14;

  ctx.save();
  // Warm golden-white flash trail
  const tailGrad = ctx.createLinearGradient(x, y, x - ux * 34, y - uy * 34);
  tailGrad.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
  tailGrad.addColorStop(0.55, 'rgba(245, 158, 11, 0.45)');
  tailGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.strokeStyle = tailGrad;
  ctx.lineWidth = radius * 1.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - ux * 34, y - uy * 34);
  ctx.stroke();

  ctx.translate(x, y);
  // Strobe halo
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 1.9 * pulse);
  halo.addColorStop(0, '#FFFFFF');
  halo.addColorStop(0.4, 'rgba(254, 240, 138, 0.85)');
  halo.addColorStop(0.75, 'rgba(245, 158, 11, 0.35)');
  halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.9 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Mini camera strobe speedlight emitter body
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-radius * 0.78, -radius * 0.65, radius * 1.56, radius * 1.3, 4);
  ctx.fill();
  ctx.stroke();

  // Bright xenon flash tube bar
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(-radius * 0.56, -radius * 0.4, radius * 1.12, radius * 0.55, 2);
  ctx.fill();

  // 4-point strobe cross glint
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 2;
  const g = radius * 1.2 * pulse;
  ctx.beginPath();
  ctx.moveTo(-g, 0);
  ctx.lineTo(g, 0);
  ctx.moveTo(0, -g);
  ctx.lineTo(0, g);
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders the expanding 8-blade photographic aperture shockwave when a Camera Flash shell detonates!
 */
export function drawFlashShockwave(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  maxRadius: number,
  progress: number // 0 -> 1
): void {
  const ease = 1 - Math.pow(1 - Math.max(0, Math.min(1, progress)), 3);
  const r = Math.max(12, maxRadius * ease);
  const alpha = Math.max(0, 1 - progress);

  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;

  // Dazzling strobe flash fill
  const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
  grad.addColorStop(0.45, 'rgba(254, 240, 138, 0.42)');
  grad.addColorStop(0.85, 'rgba(245, 158, 11, 0.16)');
  grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // 8-sided photographic aperture ring
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 3.5 * alpha + 1;
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 2 + progress * 0.9;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Crisp starburst shutter rays
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35);
    ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Renders a sleek Homing Naval Torpedo with crimson warhead, fins, yellow bands, and bubbly wake!
 */
export function drawHomingTorpedoProjectile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  elapsed: number
): void {
  const ang = Math.atan2(vy, vx);
  const speed = Math.hypot(vx, vy) || 1;
  const ux = vx / speed;
  const uy = vy / speed;

  ctx.save();
  // Bubbly coral-cyan sea-foam contrail
  for (let b = 1; b <= 4; b++) {
    const bx = x - ux * (b * 8.5) + Math.sin(elapsed * 22 + b * 2) * 2.2;
    const by = y - uy * (b * 8.5) + Math.cos(elapsed * 19 + b) * 2.2;
    ctx.fillStyle = b === 1 ? 'rgba(251, 146, 60, 0.8)' : `rgba(186, 230, 253, ${0.75 - b * 0.14})`;
    ctx.beginPath();
    ctx.arc(bx, by, 4.6 - b * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(x, y);
  ctx.rotate(ang);

  // White sticker backing for crisp silhouette
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 5.8, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Rear stabilizer fins
  ctx.fillStyle = '#FB7185';
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.lineTo(-19, -9);
  ctx.lineTo(-9, -4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.lineTo(-19, 9);
  ctx.lineTo(-9, 4);
  ctx.closePath();
  ctx.fill();

  // Sleek steel-slate torpedo fuselage
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crimson-orange warhead nose cone
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.ellipse(9.5, 0, 5.2, 4.8, 0, -Math.PI / 2, Math.PI / 2);
  ctx.fill();

  // Caution banana-gold band
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(2, -5, 3.6, 10);

  // Glowing thruster flame
  const flame = 5 + Math.sin(elapsed * 42) * 2.5;
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.moveTo(-13, -3);
  ctx.lineTo(-13 - flame, 0);
  ctx.lineTo(-13, 3);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a crisp target-lock diamond reticle on an enemy targeted by a Homing Torpedo.
 */
export function drawTorpedoLockReticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  elapsed: number
): void {
  const r = Math.min(34, radius * 0.72) + Math.sin(elapsed * 14) * 2.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4 + elapsed * 1.4);
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.78)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * Renders all 6 distinct falling power-up capsules with unmistakable icons + labels
 * (Twin Bananas, Piercing Laser, Camera Flash Cannon, Homing Torpedoes, Black NIKON DSLR, Hull Heal).
 */
export function drawSpecialPowerUpCapsule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: PowerUpKind,
  radius: number,
  elapsed: number
): void {
  const pulse = 1 + Math.sin(elapsed * 7) * 0.08;

  const paletteMap: Record<
    PowerUpKind,
    { glow: string; rim: string; label: string; labelColor: string }
  > = {
    twin: { glow: 'rgba(250, 204, 21, 0.42)', rim: '#FACC15', label: '2X', labelColor: '#FDE047' },
    laser: { glow: 'rgba(56, 189, 248, 0.45)', rim: '#38BDF8', label: 'LZR', labelColor: '#7DD3FC' },
    flash: { glow: 'rgba(245, 158, 11, 0.48)', rim: '#FBBF24', label: 'FLS', labelColor: '#FEF08A' },
    torpedo: { glow: 'rgba(249, 115, 22, 0.46)', rim: '#FB7185', label: 'TRP', labelColor: '#FDBA74' },
    nikon: { glow: 'rgba(239, 68, 68, 0.48)', rim: '#FFFFFF', label: 'NIKON', labelColor: '#FFFFFF' },
    heal: { glow: 'rgba(16, 185, 129, 0.46)', rim: '#34D399', label: '+HP', labelColor: '#6EE7B7' },
  };

  const p = paletteMap[kind];

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);

  // Outer energy aura
  ctx.fillStyle = p.glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 7, 0, Math.PI * 2);
  ctx.fill();

  // Dark badge disc with vivid accent rim
  ctx.fillStyle = kind === 'nikon' ? '#09090B' : '#0F172A';
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (kind === 'twin') {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(-5, -3, 4.2, 0.3, Math.PI + 0.3);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(5, -3, 4.2, 0.3, Math.PI + 0.3);
    ctx.fill();
  } else if (kind === 'laser') {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 1);
    ctx.stroke();
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(0, -4, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'flash') {
    // Mini starburst aperture flash glyph
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 2.5, -3.5 + Math.sin(a) * 2.5);
      ctx.lineTo(Math.cos(a) * 7.8, -3.5 + Math.sin(a) * 7.8);
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, -3.5, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'torpedo') {
    // Mini tilted naval torpedo glyph
    ctx.save();
    ctx.translate(0, -3.5);
    ctx.rotate(-0.7);
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-1.5, -3, 2.8, 6);
    ctx.restore();
  } else if (kind === 'nikon') {
    // Mini Black NIKON DSLR camera silhouette inside the pickup!
    ctx.save();
    ctx.translate(0, -2.5);
    drawBlackNikonBody(ctx, 0.42, false);
    ctx.restore();
  } else if (kind === 'heal') {
    ctx.fillStyle = '#34D399';
    ctx.fillRect(-2.4, -10, 4.8, 12);
    ctx.fillRect(-6, -6.4, 12, 4.8);
  }

  // Crisp non-hue-only text tag at bottom of capsule
  ctx.fillStyle = p.labelColor;
  ctx.font = kind === 'nikon' ? '900 7.5px monospace' : '800 8.5px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.label, 0, 10.5);

  ctx.restore();
}


