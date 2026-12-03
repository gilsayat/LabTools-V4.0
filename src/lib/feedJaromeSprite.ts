import { FoodKind, JaromeMood } from './feedJaromeRules';

export interface JaromeHeadSprites {
  width: number;
  height: number;
  fullHead: HTMLCanvasElement;
  upperHead: HTMLCanvasElement;
  lowerJaw: HTMLCanvasElement;
  gagUpperHead: HTMLCanvasElement;
  gagLowerJaw: HTMLCanvasElement;
  // Normalized facial anchor coordinates in sprite space (0..1)
  leftEye: { x: number; y: number };
  rightEye: { x: number; y: number };
  mouthCenter: { x: number; y: number };
  chinBottomY: number;
}

const SPRITE_W = 240;
const SPRITE_H = 310;

// Calibrated directly to Jarome's portrait (380x553 mapped to y=4..306):
// Exact dark lip-parting seam is at imgNy = 0.759 -> spriteY = 233.2 (ny = 0.752)
function getMouthSeamY(nx: number): number {
  const dx = (nx - 0.495) / 0.25;
  return (0.752 - Math.min(1.15, dx * dx) * 0.032) * SPRITE_H;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function tintCanvasGreen(src: HTMLCanvasElement): HTMLCanvasElement {
  const out = makeCanvas(src.width, src.height);
  const ctx = out.getContext('2d');
  if (!ctx) return out;
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(74, 222, 128, 0.44)';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.globalCompositeOperation = 'source-over';
  return out;
}

/**
 * Builds a clean, borderless organic head-and-hair silhouette cutout of Jarome's bundled portrait
 * (removing the light studio background and black shirt collar cleanly with ZERO circle borders),
 * and slices it precisely along his real lip seam into animated Upper Head and Lower Jaw pieces.
 */
export function buildJaromeHeadSprites(img: HTMLImageElement): JaromeHeadSprites {
  const fullHead = makeCanvas(SPRITE_W, SPRITE_H);
  const fctx = fullHead.getContext('2d', { willReadFrequently: true });

  const fallbackMeta = {
    width: SPRITE_W,
    height: SPRITE_H,
    leftEye: { x: 0.325, y: 0.522 },
    rightEye: { x: 0.642, y: 0.514 },
    mouthCenter: { x: 0.495, y: 0.752 },
    chinBottomY: 0.946,
  };

  if (!fctx || !img.naturalWidth || !img.naturalHeight) {
    const empty = makeCanvas(SPRITE_W, SPRITE_H);
    return {
      ...fallbackMeta,
      fullHead,
      upperHead: empty,
      lowerJaw: empty,
      gagUpperHead: empty,
      gagLowerJaw: empty,
    };
  }

  const drawH = 302;
  const scale = drawH / img.naturalHeight;
  const drawW = img.naturalWidth * scale;
  const drawX = (SPRITE_W - drawW) * 0.5;
  const drawY = 4;

  fctx.drawImage(img, drawX, drawY, drawW, drawH);

  const imgData = fctx.getImageData(0, 0, SPRITE_W, SPRITE_H);
  const data = imgData.data;

  const total = SPRITE_W * SPRITE_H;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const isWallPixel = (idx: number): boolean => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const a = data[p + 3];
    if (a < 20) return true;
    const sum = r + g + b;
    if (sum > 430) return true;
    if (b >= r - 8 && g >= 115 && b >= 115) return true;
    if (b - r >= 10 && sum > 250) return true;
    return false;
  };

  const enqueueIfBg = (x: number, y: number) => {
    if (x < 0 || x >= SPRITE_W || y < 0 || y >= SPRITE_H) return;
    const idx = y * SPRITE_W + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    if (isWallPixel(idx)) {
      isBg[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < SPRITE_W; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, 1);
  }
  for (let y = 0; y < Math.floor(SPRITE_H * 0.86); y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(SPRITE_W - 1, y);
  }

  while (qHead < qTail) {
    const curr = queue[qHead++];
    const cx = curr % SPRITE_W;
    const cy = (curr - cx) / SPRITE_W;
    enqueueIfBg(cx - 1, cy);
    enqueueIfBg(cx + 1, cy);
    enqueueIfBg(cx, cy - 1);
    if (cy < Math.floor(SPRITE_H * 0.85)) {
      enqueueIfBg(cx, cy + 1);
    }
  }

  const alphaBuf = new Float32Array(total);
  for (let y = 0; y < SPRITE_H; y++) {
    const ny = y / SPRITE_H;
    for (let x = 0; x < SPRITE_W; x++) {
      const idx = y * SPRITE_W + x;
      if (isBg[idx]) {
        alphaBuf[idx] = 0;
        continue;
      }

      const nx = x / SPRITE_W;
      let alpha = 1.0;

      if (ny > 0.67) {
        const t = Math.min(1, Math.max(0, (ny - 0.67) / 0.285));
        const jawHalfW = 0.415 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.9)), 0.55);
        const dx = Math.abs(nx - 0.495);
        const edge = jawHalfW - dx;
        if (edge <= -0.024) {
          alpha = 0;
        } else if (edge < 0.024) {
          alpha = Math.min(alpha, (edge + 0.024) / 0.048);
        }
      }

      if (ny > 0.93) {
        const chinFade = 1 - (ny - 0.93) / 0.036;
        alpha = Math.min(alpha, Math.max(0, chinFade));
      }

      alphaBuf[idx] = alpha;
    }
  }

  for (let y = 1; y < SPRITE_H - 1; y++) {
    for (let x = 1; x < SPRITE_W - 1; x++) {
      const idx = y * SPRITE_W + x;
      const a = alphaBuf[idx];
      if (a <= 0) {
        data[idx * 4 + 3] = 0;
        continue;
      }
      const neighborMin = Math.min(
        alphaBuf[idx - 1],
        alphaBuf[idx + 1],
        alphaBuf[idx - SPRITE_W],
        alphaBuf[idx + SPRITE_W]
      );
      if (neighborMin === 0) {
        const p = idx * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const isBrightFringe = r + g + b > 340 && b >= r - 10;
        const finalA = isBrightFringe ? a * 0.22 : a * 0.74;
        data[p + 3] = Math.round(finalA * 255);
      } else {
        data[idx * 4 + 3] = Math.round(a * 255);
      }
    }
  }
  for (let x = 0; x < SPRITE_W; x++) {
    data[x * 4 + 3] = 0;
    data[((SPRITE_H - 1) * SPRITE_W + x) * 4 + 3] = 0;
  }
  for (let y = 0; y < SPRITE_H; y++) {
    data[y * SPRITE_W * 4 + 3] = 0;
    data[(y * SPRITE_W + SPRITE_W - 1) * 4 + 3] = 0;
  }

  fctx.putImageData(imgData, 0, 0);

  const upperHead = makeCanvas(SPRITE_W, SPRITE_H);
  const lowerJaw = makeCanvas(SPRITE_W, SPRITE_H);
  const uCtx = upperHead.getContext('2d');
  const lCtx = lowerJaw.getContext('2d');

  if (uCtx && lCtx) {
    const uData = fctx.getImageData(0, 0, SPRITE_W, SPRITE_H);
    const lData = fctx.getImageData(0, 0, SPRITE_W, SPRITE_H);
    const ud = uData.data;
    const ld = lData.data;

    for (let y = 0; y < SPRITE_H; y++) {
      for (let x = 0; x < SPRITE_W; x++) {
        const nx = x / SPRITE_W;
        const seamY = getMouthSeamY(nx);
        const p = (y * SPRITE_W + x) * 4;
        const origA = ud[p + 3];
        if (origA === 0) continue;

        const distFromSeam = y - seamY;
        const feather = 2.2;
        if (distFromSeam > feather) {
          ud[p + 3] = 0;
        } else if (distFromSeam > -feather) {
          const upperRatio = Math.max(0, Math.min(1, (feather - distFromSeam) / (feather * 2)));
          ud[p + 3] = Math.round(origA * upperRatio);
        }

        if (distFromSeam < -feather) {
          ld[p + 3] = 0;
        } else if (distFromSeam < feather) {
          const lowerRatio = Math.max(0, Math.min(1, (distFromSeam + feather) / (feather * 2)));
          ld[p + 3] = Math.round(origA * lowerRatio);
        }
      }
    }

    uCtx.putImageData(uData, 0, 0);
    lCtx.putImageData(lData, 0, 0);
  }

  const gagUpperHead = tintCanvasGreen(upperHead);
  const gagLowerJaw = tintCanvasGreen(lowerJaw);

  return {
    ...fallbackMeta,
    fullHead,
    upperHead,
    lowerJaw,
    gagUpperHead,
    gagLowerJaw,
  };
}

export interface SwallowingFoodAnim {
  kind: FoodKind;
  progress: number; // 0 (entering mouth) -> 1 (swallowed)
}

export interface SeaLionRenderState {
  x: number;
  baseY: number;
  vx: number;
  bodyScale: number; // starts compact 0.68x -> grows dramatically up to 1.68x!
  bellyScale: number; // extra round belly expansion on top of bodyScale
  bellyJiggle: number;
  mood: JaromeMood;
  moodTimer: number;
  time: number;
  hp: number;
  headAimAngle: number;
  jawOpen: number; // 0..1
  cheekPuff: number; // 0..1
  lookOffsetX: number; // -1..1
  lookOffsetY: number; // -1..1
  headShakeX: number;
  blinkAmount: number; // 0 (open) .. 1 (blink closed)
  droolAlpha: number; // 0..1 hungry drool when snack overhead
  burpCloudAlpha: number;
  burpCloudScale: number;
  burpReady: boolean;
  feverActive: boolean;
  shieldActive: boolean;
  swallowingFood: SwallowingFoodAnim | null;
}

export interface SeaLionMetrics {
  mouthWorldX: number;
  mouthWorldY: number;
  mouthRadius: number;
  bodyHalfWidth: number;
  headTopWorldY: number;
}

/**
 * Draws Sea Lion Jarome starting trimmer & nimbler (0.68x) and scaling dramatically BIGGER with weight,
 * featuring an ultra-expressive animated face (blinks, eyebrows, hungry drool, star eyes, smug shield wink,
 * squeezed burp eyes, streaming tears, wide-hinged mouth + cheek walls + teeth + tongue + swallowing food!).
 */
export function drawSeaLionJarome(
  ctx: CanvasRenderingContext2D,
  sprites: JaromeHeadSprites | null,
  s: SeaLionRenderState
): SeaLionMetrics {
  const {
    x,
    baseY,
    vx,
    bodyScale,
    bellyScale,
    bellyJiggle,
    mood,
    time,
    hp,
    headAimAngle,
    jawOpen,
    cheekPuff,
    lookOffsetX,
    lookOffsetY,
    headShakeX,
    blinkAmount,
    droolAlpha,
    burpCloudAlpha,
    burpCloudScale,
    burpReady,
    feverActive,
    shieldActive,
    swallowingFood,
  } = s;

  const safeBodyScale = Math.max(0.55, bodyScale);
  const effectiveBelly = Math.max(1, bellyScale * (1 + bellyJiggle));
  const bellyRx = 52 * effectiveBelly;
  const bellyRy = 38 * Math.pow(effectiveBelly, 0.88);
  const localBodyCenterY = -bellyRy * 0.72;
  const moveTilt = Math.max(-0.14, Math.min(0.14, vx * 0.00024));
  const breathBob = Math.sin(time * 3.8) * 1.8;
  const flipperFlap =
    Math.sin(time * (Math.abs(vx) > 25 || feverActive ? 17 : 4.5)) *
    (Math.abs(vx) > 25 || feverActive ? 0.36 : 0.11);
  const chewBodyBob = mood === 'CHEWING' ? Math.sin(time * 28) * 3.4 : 0;
  const burpPulse =
    mood === 'MEGA_BURPING'
      ? Math.sin(time * 42) * 7.5
      : mood === 'BURPING'
        ? Math.sin(time * 32) * 4.2
        : 0;

  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(safeBodyScale, safeBodyScale);

  // 0A. Radiant Golden Hype Aura during Cheat Day Fever OR Pulsing Lime Aura when Mega Burp is READY!
  if (feverActive || burpReady) {
    ctx.save();
    const pulse = 0.86 + Math.sin(time * 10) * 0.14;
    const auraR = (bellyRx + 85) * pulse;
    const auraGrad = ctx.createRadialGradient(0, -110, 18, 0, -110, auraR);
    if (feverActive) {
      auraGrad.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
      auraGrad.addColorStop(0.55, 'rgba(245, 158, 11, 0.20)');
      auraGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    } else {
      auraGrad.addColorStop(0, 'rgba(163, 230, 53, 0.32)');
      auraGrad.addColorStop(0.6, 'rgba(132, 204, 22, 0.12)');
      auraGrad.addColorStop(1, 'rgba(132, 204, 22, 0)');
    }
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, -110, auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 1. Soft grounding shadow floating naturally over the blurred LabTools workspace
  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.44)';
  ctx.beginPath();
  ctx.ellipse(0, 4, bellyRx * 1.18, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Wagging Sea Lion Tail Flipper behind the body
  const tailWag = Math.sin(time * (mood === 'GAGGING' || feverActive ? 22 : 5.8)) * 0.25;
  ctx.save();
  ctx.translate(bellyRx * 0.74, -bellyRy * 0.45);
  ctx.rotate(0.28 + tailWag);
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-8, 6);
  ctx.quadraticCurveTo(28, -4, 48, -22);
  ctx.quadraticCurveTo(56, -8, 36, 4);
  ctx.quadraticCurveTo(54, 14, 38, 22);
  ctx.quadraticCurveTo(18, 16, -6, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 3. Cartoon Sea Lion Torso + Extra Plump Expanding Belly
  ctx.save();
  ctx.translate(0, localBodyCenterY + chewBodyBob + breathBob);
  ctx.rotate(moveTilt);

  const bodyGrad = ctx.createRadialGradient(-bellyRx * 0.22, -bellyRy * 0.35, 8, 0, 4, bellyRx * 1.18);
  bodyGrad.addColorStop(0, '#64748B');
  bodyGrad.addColorStop(0.55, '#3E4E63');
  bodyGrad.addColorStop(1, '#1E293B');

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, bellyRx + burpPulse * 0.45, bellyRy - burpPulse * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const tummyGrad = ctx.createRadialGradient(-bellyRx * 0.14, -bellyRy * 0.1, 6, 0, bellyRy * 0.1, bellyRx * 0.85);
  tummyGrad.addColorStop(0, '#A5B8CE');
  tummyGrad.addColorStop(0.65, '#7A90A8');
  tummyGrad.addColorStop(1, '#586A80');
  ctx.fillStyle = tummyGrad;
  ctx.beginPath();
  ctx.ellipse(0, bellyRy * 0.12, bellyRx * 0.74, bellyRy * 0.74, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, bellyRy * 0.28, 5 + (effectiveBelly - 1) * 3.5, 0.25 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.ellipse(-bellyRx * 0.26, -bellyRy * 0.14, bellyRx * 0.24, bellyRy * 0.14, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right Animated Side Flippers hugging the expanding belly
  const drawFlipper = (side: -1 | 1) => {
    ctx.save();
    ctx.translate(side * (bellyRx * 0.82), bellyRy * 0.14);
    ctx.rotate(side * (0.48 + flipperFlap * side));
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(side * 28, -4, side * 38, 22);
    ctx.quadraticCurveTo(side * 26, 36, side * 6, 22);
    ctx.quadraticCurveTo(-side * 4, 14, 0, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  drawFlipper(-1);
  drawFlipper(1);

  // Thick tapered sea lion neck rising seamlessly behind Jarome's jawline
  const neckTopY = -bellyRy * 0.9 - 20;
  const neckGrad = ctx.createLinearGradient(-34, neckTopY, 34, -bellyRy * 0.35);
  neckGrad.addColorStop(0, '#52657C');
  neckGrad.addColorStop(0.5, '#687E97');
  neckGrad.addColorStop(1, '#36465A');
  ctx.fillStyle = neckGrad;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-42, -bellyRy * 0.36);
  ctx.quadraticCurveTo(-36, neckTopY + 12, -30, neckTopY - 8);
  ctx.lineTo(30, neckTopY - 8);
  ctx.quadraticCurveTo(36, neckTopY + 12, 42, -bellyRy * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#7E95AE';
  ctx.beginPath();
  ctx.ellipse(0, -bellyRy * 0.56, 25, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(10, 18, 28, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, neckTopY + 6, 34, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4. BIG BORDERLESS ANIMATED JAROME HEAD
  const headDrawW = 152;
  const headDrawH = 196;
  const neckPivotX = headShakeX;
  const neckPivotY = neckTopY + 18;

  let extraTilt = 0;
  let headDropY = 0;
  if (mood === 'CATCHING') {
    extraTilt = -0.17;
    headDropY = -8;
  } else if (mood === 'CHEWING') {
    extraTilt = Math.sin(time * 26) * 0.075;
    headDropY = Math.abs(Math.sin(time * 26)) * 4.2;
  } else if (mood === 'BURPING') {
    extraTilt = -0.2 + Math.sin(time * 36) * 0.05;
    headDropY = -9;
  } else if (mood === 'MEGA_BURPING') {
    extraTilt = -0.3 + Math.sin(time * 48) * 0.06;
    headDropY = -14;
  } else if (mood === 'FEVER_HYPE') {
    extraTilt = Math.sin(time * 16) * 0.1;
    headDropY = -6 + Math.abs(Math.sin(time * 16)) * -4;
  } else if (mood === 'SODA_GULP') {
    extraTilt = -0.14 + Math.sin(time * 18) * 0.04;
    headDropY = -5;
  } else if (mood === 'SHIELD_BOUNCE') {
    extraTilt = 0.08;
    headDropY = -4;
  } else if (mood === 'GAGGING') {
    extraTilt = Math.sin(time * 42) * 0.14;
    headDropY = 6;
  } else if (mood === 'SAD_MISSED') {
    extraTilt = 0.18;
    headDropY = 13;
  } else if (mood === 'KO') {
    extraTilt = 0.44;
    headDropY = 24;
  }

  const totalHeadAngle = headAimAngle + extraTilt;

  const localMouthOffsetY = -headDrawH * 0.18 + jawOpen * 18;
  const localMouthTotalY =
    localBodyCenterY + chewBodyBob + breathBob + neckPivotY + headDropY + localMouthOffsetY;
  const mouthWorldX =
    x + (neckPivotX - Math.sin(totalHeadAngle + moveTilt) * localMouthOffsetY) * safeBodyScale;
  const mouthWorldY = baseY + localMouthTotalY * safeBodyScale;
  const headTopWorldY =
    baseY + (localBodyCenterY + neckPivotY + headDropY - headDrawH * 0.92) * safeBodyScale;

  ctx.save();
  ctx.translate(neckPivotX, neckPivotY + headDropY);
  ctx.rotate(totalHeadAngle);

  // Expressive squash & stretch on Jarome's big head
  const megaPuff = mood === 'MEGA_BURPING' ? 0.14 : 0;
  const scaleX =
    1 + cheekPuff * 0.14 + megaPuff + (mood === 'CHEWING' ? Math.sin(time * 28) * 0.06 : 0);
  const scaleY =
    1 -
    cheekPuff * 0.05 +
    (mood === 'CATCHING' || mood === 'MEGA_BURPING' ? 0.06 : 0) +
    (mood === 'SODA_GULP' ? Math.sin(time * 24) * 0.04 : 0);
  ctx.scale(scaleX, scaleY);

  const headLeft = -headDrawW * 0.5;
  const headTop = -headDrawH * 0.91;

  // Sea lion whiskers framing his cheeks
  ctx.save();
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.78)';
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  const whiskerY = headTop + headDrawH * 0.75;
  const whiskerTwitch = Math.sin(time * (mood === 'GAGGING' || mood === 'MEGA_BURPING' ? 32 : 6)) * 3.8;
  for (const side of [-1, 1] as const) {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(side * 44, whiskerY + i * 5);
      ctx.quadraticCurveTo(
        side * 66,
        whiskerY + i * 9 + whiskerTwitch * (i === 0 ? 1 : 0.6),
        side * 86,
        whiskerY + i * 14 + 4 + whiskerTwitch
      );
      ctx.stroke();
    }
  }
  ctx.restore();

  if (sprites) {
    const isGagging = mood === 'GAGGING';
    const upperImg = isGagging ? sprites.gagUpperHead : sprites.upperHead;
    const lowerImg = isGagging ? sprites.gagLowerJaw : sprites.lowerJaw;

    const mouthCx = headLeft + sprites.mouthCenter.x * headDrawW;
    const mouthCy = headTop + sprites.mouthCenter.y * headDrawH;

    // Dramatic mouth opening (up to 56px on Mega Burp / Catch!)
    const maxJawDropPx = mood === 'MEGA_BURPING' ? 58 : 52;
    const jawDropPx = jawOpen * maxJawDropPx;
    const upperLiftPx = jawOpen * (mood === 'CATCHING' || mood === 'MEGA_BURPING' ? 9 : 4);
    const upperTiltBack =
      -jawOpen * (mood === 'MEGA_BURPING' ? 0.1 : mood === 'CATCHING' ? 0.075 : 0.035);
    const chewGrindX = mood === 'CHEWING' ? Math.sin(time * 22) * 5.5 : 0;
    const jawRockAngle = mood === 'CHEWING' ? Math.sin(time * 28) * 0.08 : 0;

    if (jawOpen > 0.025) {
      // A. Skin-matched Cheek/Jaw Bridge walls connecting upper cheeks seamlessly to dropped lower jaw
      const cheekHalfW = 47;
      const bridgeTopY = mouthCy - 14 - upperLiftPx * 0.5;
      const bridgeBotY = mouthCy + jawDropPx + 14;
      ctx.save();
      const skinGrad = ctx.createLinearGradient(
        mouthCx - cheekHalfW,
        bridgeTopY,
        mouthCx + cheekHalfW,
        bridgeTopY
      );
      if (isGagging) {
        skinGrad.addColorStop(0, '#3D6A35');
        skinGrad.addColorStop(0.5, '#598A49');
        skinGrad.addColorStop(1, '#3D6A35');
      } else {
        skinGrad.addColorStop(0, '#663824');
        skinGrad.addColorStop(0.5, '#8A5239');
        skinGrad.addColorStop(1, '#663824');
      }
      ctx.fillStyle = skinGrad;
      ctx.beginPath();
      ctx.moveTo(mouthCx - cheekHalfW, bridgeTopY);
      ctx.quadraticCurveTo(
        mouthCx - cheekHalfW - 4,
        (bridgeTopY + bridgeBotY) * 0.5,
        mouthCx - cheekHalfW + 8 + chewGrindX * 0.5,
        bridgeBotY
      );
      ctx.lineTo(mouthCx + cheekHalfW - 8 + chewGrindX * 0.5, bridgeBotY);
      ctx.quadraticCurveTo(
        mouthCx + cheekHalfW + 4,
        (bridgeTopY + bridgeBotY) * 0.5,
        mouthCx + cheekHalfW,
        bridgeTopY
      );
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // B. Deep Anatomical Open Mouth Cavity
      const mouthW =
        mood === 'MEGA_BURPING'
          ? 38 + jawOpen * 18
          : mood === 'BURPING'
            ? 29 + jawOpen * 12
            : 34 + jawOpen * 16 + (mood === 'CATCHING' ? 5 : 0);
      const mouthTopY = mouthCy - 3 - upperLiftPx * 0.6;
      const mouthBotY = mouthCy + jawDropPx + 3;
      const mouthMidY = (mouthTopY + mouthBotY) * 0.5;
      const mouthHalfH = Math.max(8, (mouthBotY - mouthTopY) * 0.54);

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(mouthCx + chewGrindX * 0.35, mouthMidY, mouthW, mouthHalfH, 0, 0, Math.PI * 2);
      ctx.fillStyle = isGagging ? '#1F3116' : '#3B0813';
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = isGagging ? '#365314' : '#58281A';
      ctx.stroke();

      ctx.clip();

      const throatGrad = ctx.createRadialGradient(
        mouthCx,
        mouthMidY - mouthHalfH * 0.1,
        4,
        mouthCx,
        mouthMidY,
        mouthW * 1.1
      );
      throatGrad.addColorStop(0, '#120206');
      throatGrad.addColorStop(0.65, isGagging ? '#243B1A' : '#4C0D1B');
      throatGrad.addColorStop(1, isGagging ? '#3B5C29' : '#7A1C2D');
      ctx.fillStyle = throatGrad;
      ctx.fillRect(mouthCx - mouthW - 10, mouthTopY - 10, (mouthW + 10) * 2, mouthHalfH * 2 + 20);

      // Vibrating uvula during wide catches & MEGA BURP!
      if (jawOpen > 0.48 && !isGagging) {
        const uvulaSwing = Math.sin(time * (mood === 'MEGA_BURPING' ? 52 : 24)) * (mood === 'MEGA_BURPING' ? 5.5 : 2.6);
        ctx.fillStyle = '#E11D48';
        ctx.beginPath();
        ctx.moveTo(mouthCx - 5.5, mouthTopY + 2);
        ctx.quadraticCurveTo(mouthCx + uvulaSwing, mouthTopY + mouthHalfH * 0.98, mouthCx + 5.5, mouthTopY + 2);
        ctx.closePath();
        ctx.fill();
      }

      // Animated plump tongue inside mouth
      if (!isGagging && mood !== 'KO') {
        const tongueBounce = mood === 'CHEWING' ? Math.sin(time * 30) * 3 : Math.sin(time * 10) * 1.5;
        ctx.fillStyle = '#F472B6';
        ctx.strokeStyle = '#9D174D';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(
          mouthCx + chewGrindX * 0.4,
          mouthBotY - 3 + tongueBounce,
          mouthW * 0.72,
          Math.max(7, mouthHalfH * 0.55),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(157, 23, 77, 0.45)';
        ctx.beginPath();
        ctx.moveTo(mouthCx + chewGrindX * 0.4, mouthBotY - mouthHalfH * 0.45 + tongueBounce);
        ctx.lineTo(mouthCx + chewGrindX * 0.4, mouthBotY + 2);
        ctx.stroke();
      }

      // Swallow-into-mouth animation: caught snacks shrink right down his throat!
      if (swallowingFood && swallowingFood.progress < 1) {
        const p = swallowingFood.progress;
        const foodScale = Math.max(0.12, (1 - p) * 0.85);
        const foodY = mouthTopY + p * (mouthMidY - mouthTopY + 6);
        drawFoodItem(ctx, swallowingFood.kind, mouthCx, foodY, p * 0.6, foodScale);
      }

      // Upper & Lower Teeth
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.1;
      const teethW = mouthW * 1.24;
      ctx.beginPath();
      ctx.roundRect(mouthCx - teethW * 0.5, mouthTopY - 1, teethW, 9, [2, 2, 5, 5]);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.roundRect(
        mouthCx + chewGrindX * 0.55 - teethW * 0.46,
        mouthBotY - 8,
        teethW * 0.92,
        8,
        [5, 5, 2, 2]
      );
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      // C. Lower Jaw real photo slice hinging wide open
      ctx.save();
      ctx.translate(mouthCx + chewGrindX, mouthCy + jawDropPx);
      ctx.rotate(jawRockAngle);
      ctx.drawImage(lowerImg, headLeft - mouthCx, headTop - mouthCy, headDrawW, headDrawH);
      ctx.restore();

      // D. Upper Head real photo slice tilting back
      ctx.save();
      ctx.translate(mouthCx, mouthCy - upperLiftPx);
      ctx.rotate(upperTiltBack);
      ctx.drawImage(upperImg, headLeft - mouthCx, headTop - mouthCy, headDrawW, headDrawH);
      ctx.restore();

      // E. Sticking-out Tongue overlays (Gagging / KO)
      if (isGagging) {
        const tongueWag = Math.sin(time * 34) * 8;
        ctx.save();
        ctx.fillStyle = '#84CC16';
        ctx.strokeStyle = '#365314';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(mouthCx - 16, mouthCy + jawDropPx * 0.42);
        ctx.quadraticCurveTo(mouthCx + tongueWag, mouthCy + jawDropPx + 36, mouthCx + 16, mouthCy + jawDropPx * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#3F6212';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(mouthCx, mouthCy + jawDropPx * 0.5);
        ctx.quadraticCurveTo(
          mouthCx + tongueWag * 0.55,
          mouthCy + jawDropPx + 20,
          mouthCx + tongueWag * 0.4,
          mouthCy + jawDropPx + 28
        );
        ctx.stroke();
        ctx.restore();
      } else if (mood === 'KO') {
        ctx.save();
        ctx.fillStyle = '#F472B6';
        ctx.strokeStyle = '#831843';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(mouthCx + 9, mouthCy + jawDropPx + 14, 14, 19, 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else {
      ctx.drawImage(sprites.fullHead, headLeft, headTop, headDrawW, headDrawH);
    }

    // F. ULTRA-EXPRESSIVE FACE OVERLAYS (Eyes, Blinks, Dynamic Eyebrows, Drool, Tears, Star-Eyes, Wink!)
    const eyeShiftY = -upperLiftPx * 0.85;
    const lx = headLeft + sprites.leftEye.x * headDrawW;
    const ly = headTop + sprites.leftEye.y * headDrawH + eyeShiftY;
    const rx = headLeft + sprites.rightEye.x * headDrawW;
    const ry = headTop + sprites.rightEye.y * headDrawH + eyeShiftY;

    // 1. Warm rosy bulging cheeks during chewing, burping, fever, or soda sip
    const blushIntensity =
      mood === 'SODA_GULP' || mood === 'FEVER_HYPE' ? 0.85 : cheekPuff;
    if (blushIntensity > 0.08) {
      ctx.save();
      ctx.fillStyle =
        mood === 'SODA_GULP'
          ? `rgba(56, 189, 248, ${0.32 * blushIntensity})`
          : `rgba(251, 113, 133, ${0.42 * blushIntensity})`;
      ctx.beginPath();
      ctx.ellipse(headLeft + headDrawW * 0.23, headTop + headDrawH * 0.67, 20, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(headLeft + headDrawW * 0.76, headTop + headDrawH * 0.66, 20, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Hungry cartoon drool droplet at mouth corner when snack is directly overhead!
    if (droolAlpha > 0.05 && (mood === 'CATCHING' || mood === 'LOOKING_UP' || mood === 'FEVER_HYPE')) {
      const droolLen = 10 + Math.sin(time * 9) * 4 + droolAlpha * 8;
      const dx = mouthCx + 34;
      const dy = mouthCy + 4;
      ctx.save();
      ctx.globalAlpha = Math.min(0.92, droolAlpha);
      ctx.fillStyle = '#BAE6FD';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(dx - 3, dy);
      ctx.quadraticCurveTo(dx + 5, dy + droolLen * 0.65, dx, dy + droolLen);
      ctx.quadraticCurveTo(dx - 5, dy + droolLen * 0.65, dx + 3, dy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Mood-specific animated eyes + dynamic expressive eyebrows!
    const drawEyebrows = (
      leftOuterY: number,
      leftInnerY: number,
      rightInnerY: number,
      rightOuterY: number,
      color = '#1E1510',
      thickness = 4.6
    ) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx - 15, ly - 15 + leftOuterY);
      ctx.quadraticCurveTo(lx, ly - 20 + (leftOuterY + leftInnerY) * 0.5, lx + 13, ly - 15 + leftInnerY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rx - 13, ry - 15 + rightInnerY);
      ctx.quadraticCurveTo(rx, ry - 20 + (rightInnerY + rightOuterY) * 0.5, rx + 15, ry - 15 + rightOuterY);
      ctx.stroke();
      ctx.restore();
    };

    if (mood === 'FEVER_HYPE' || (feverActive && (mood === 'IDLE' || mood === 'LOOKING_UP' || mood === 'CATCHING'))) {
      // Glowing golden STAR EYES pulsing during Cheat Day Fever!
      ctx.save();
      const starPulse = 10.5 + Math.sin(time * 22) * 2.5;
      for (const [ex, ey] of [
        [lx, ly],
        [rx, ry],
      ] as const) {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(time * 4.5);
        drawMiniStar(ctx, 0, 0, starPulse, '#FDE047', '#92400E');
        ctx.restore();
      }
      drawEyebrows(-7, -3, -3, -7, '#1C1917', 4.8);
      ctx.restore();
    } else if (mood === 'MEGA_BURPING' || mood === 'BURPING') {
      // Squeezed comedic relief "> <" eyes + scrunched effort brows!
      ctx.save();
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Left eye >
      ctx.beginPath();
      ctx.moveTo(lx - 12, ly - 6);
      ctx.lineTo(lx + 7, ly);
      ctx.lineTo(lx - 12, ly + 6);
      ctx.stroke();
      // Right eye <
      ctx.beginPath();
      ctx.moveTo(rx + 12, ry - 6);
      ctx.lineTo(rx - 7, ry);
      ctx.lineTo(rx + 12, ry + 6);
      ctx.stroke();
      drawEyebrows(mood === 'MEGA_BURPING' ? -6 : -3, 4, 4, mood === 'MEGA_BURPING' ? -6 : -3);
      ctx.restore();
    } else if (mood === 'SHIELD_BOUNCE') {
      // Smug wink (left eye curved happy wink, right eye sparkling + cocked eyebrow!)
      ctx.save();
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = 4.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(lx, ly + 3, 11, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(rx + 2, ry - 2, 4.4, 0, Math.PI * 2);
      ctx.fill();
      drawEyebrows(0, 1, -8, -11);
      ctx.restore();
    } else if (mood === 'SODA_GULP') {
      // Refreshed sparkling cyan eyes + floating fizz bubbles!
      ctx.save();
      for (const [ex, ey] of [
        [lx, ly],
        [rx, ry],
      ] as const) {
        drawMiniStar(ctx, ex, ey - 1, 7.5, '#E0F2FE', '#0284C7');
      }
      drawEyebrows(-6, -6, -6, -6);
      // Fizzy refresh bubbles floating beside his cheeks
      for (let i = 0; i < 4; i++) {
        const bx = headLeft + (i % 2 === 0 ? 18 : headDrawW - 18) + Math.sin(time * 9 + i) * 6;
        const by = headTop + headDrawH * 0.62 - ((time * 55 + i * 19) % 58);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bx, by, 4 + (i % 2) * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    } else if (mood === 'CHEWING') {
      // Blissful happy "^ ^" eyes + bouncy arched eyebrows!
      ctx.save();
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      for (const [ex, ey] of [
        [lx, ly],
        [rx, ry],
      ] as const) {
        ctx.beginPath();
        ctx.arc(ex, ey + 4, 12, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      }
      const happyBounce = Math.sin(time * 28) * 2.2;
      drawEyebrows(-5 + happyBounce, -7 + happyBounce, -7 + happyBounce, -5 + happyBounce);
      ctx.restore();
    } else if (mood === 'GAGGING') {
      // Extreme disgust X / > < eyes + pinched angry-gross brows + wavy green stink lines!
      ctx.save();
      ctx.strokeStyle = '#1A2E05';
      ctx.lineWidth = 4.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(lx - 11, ly - 7);
      ctx.lineTo(lx + 7, ly);
      ctx.lineTo(lx - 11, ly + 7);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rx + 11, ry - 7);
      ctx.lineTo(rx - 7, ry);
      ctx.lineTo(rx + 11, ry + 7);
      ctx.stroke();
      drawEyebrows(-4, 7, 7, -4, '#1A2E05', 5.0);

      // Wavy green gross-out lines beside his head
      ctx.strokeStyle = 'rgba(132, 204, 22, 0.85)';
      ctx.lineWidth = 2.6;
      for (const side of [-1, 1] as const) {
        const sx = side * 66;
        ctx.beginPath();
        ctx.moveTo(sx, headTop + 56);
        ctx.quadraticCurveTo(sx + side * 8, headTop + 40 + Math.sin(time * 20) * 5, sx, headTop + 22);
        ctx.stroke();
      }
      ctx.restore();
    } else if (mood === 'SAD_MISSED') {
      // Big watery anime tears streaming + drooping sad brows!
      ctx.save();
      const tearDropOffset = (time * 48) % 24;
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 1.6;
      for (const [ex, ey] of [
        [lx, ly],
        [rx, ry],
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(ex, ey + 7, 9.5, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        const ty = ey + 11 + tearDropOffset;
        ctx.beginPath();
        ctx.moveTo(ex, ty - 6);
        ctx.quadraticCurveTo(ex + 6.5, ty + 2, ex, ty + 7);
        ctx.quadraticCurveTo(ex - 6.5, ty + 2, ex, ty - 6);
        ctx.fill();
        ctx.stroke();
      }
      drawEyebrows(5, -7, -7, 5, '#0F172A', 4.2);
      ctx.restore();
    } else if (mood === 'KO') {
      // Spinning dizzy spirals + orbiting stars!
      ctx.save();
      for (const [ex, ey] of [
        [lx, ly],
        [rx, ry],
      ] as const) {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ex, ey, 12.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(time * 7);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 4.5; a += 0.28) {
          const rad = a * 0.74;
          const sx = Math.cos(a) * rad;
          const sy = Math.sin(a) * rad;
          if (a === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();
      }
      for (let i = 0; i < 3; i++) {
        const ang = time * 4 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(ang) * 58;
        const sy = headTop - 4 + Math.sin(ang) * 14;
        drawMiniStar(ctx, sx, sy, 8.5, '#FACC15', '#854D0E');
      }
      ctx.restore();
    } else {
      // IDLE / LOOKING_UP / CATCHING: Active eye-tracking specular glints + natural blinks + eager eyebrows!
      ctx.save();
      if (blinkAmount > 0.15 && mood !== 'CATCHING') {
        // Skin-toned natural blink eyelids sweeping smoothly down over his real eyes!
        const lidH = Math.min(1, blinkAmount) * 14;
        for (const [ex, ey] of [
          [lx, ly],
          [rx, ry],
        ] as const) {
          ctx.fillStyle = '#7A462F';
          ctx.beginPath();
          ctx.ellipse(ex, ey - 5 + lidH * 0.45, 13.5, Math.max(2, lidH * 0.72), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#2B160D';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(ex - 12, ey - 4 + lidH * 0.9);
          ctx.quadraticCurveTo(ex, ey - 1 + lidH, ex + 12, ey - 4 + lidH * 0.9);
          ctx.stroke();
        }
      } else {
        const gx = lookOffsetX * 4.8;
        const gy = -4.2 + lookOffsetY * 2.5;
        for (const [ex, ey] of [
          [lx, ly],
          [rx, ry],
        ] as const) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
          ctx.beginPath();
          ctx.arc(ex + gx, ey + gy, mood === 'CATCHING' ? 5.0 : 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
          ctx.beginPath();
          ctx.arc(ex + gx - 3.2, ey + gy + 3.2, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (mood === 'CATCHING') {
        drawEyebrows(-8, -5, -5, -8, '#1E1510', 4.6);
      } else if (mood === 'LOOKING_UP') {
        drawEyebrows(-3.5, -2, -2, -3.5, '#1E1510', 3.8);
      }
      ctx.restore();
    }

    // Nervous sweat drop when HP <= 30
    if (hp > 0 && hp <= 30 && mood !== 'KO') {
      const dropY = headTop + headDrawH * 0.34 + ((time * 24) % 18);
      const dropX = headLeft + headDrawW * 0.77;
      ctx.save();
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(dropX, dropY - 8);
      ctx.quadraticCurveTo(dropX + 6, dropY + 2, dropX, dropY + 7);
      ctx.quadraticCurveTo(dropX - 6, dropY + 2, dropX, dropY - 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Cartoon Burp Cloud shooting straight out of Jarome's open mouth!
    if (burpCloudAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, burpCloudAlpha);
      const bx = mouthCx;
      const by = mouthCy + 8 - burpCloudScale * 26;
      ctx.fillStyle =
        mood === 'MEGA_BURPING' ? 'rgba(217, 249, 157, 0.92)' : 'rgba(190, 242, 100, 0.84)';
      ctx.strokeStyle = 'rgba(77, 124, 15, 0.92)';
      ctx.lineWidth = 2.4;
      const r = (mood === 'MEGA_BURPING' ? 20 : 12) + burpCloudScale * 28;
      ctx.beginPath();
      ctx.arc(bx - r * 0.55, by, r * 0.64, 0, Math.PI * 2);
      ctx.arc(bx + r * 0.52, by - r * 0.14, r * 0.74, 0, Math.PI * 2);
      ctx.arc(bx, by - r * 0.46, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#5B3A29';
    ctx.beginPath();
    ctx.ellipse(0, -86, 50, 62, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end head transform
  ctx.restore(); // end torso transform

  // 5. Shimmering Protective Grease Shield Bubble around Sea Lion Jarome when shielded or in Fever!
  if (shieldActive || feverActive) {
    ctx.save();
    const shieldPulse = 1 + Math.sin(time * 9) * 0.03;
    const shieldRx = Math.max(96, bellyRx * 1.42) * shieldPulse;
    const shieldRy = 148 * shieldPulse;
    const shieldCy = -112;
    const strokeCol = feverActive ? 'rgba(253, 224, 71, 0.85)' : 'rgba(56, 189, 248, 0.85)';
    const fillCol = feverActive ? 'rgba(250, 204, 21, 0.10)' : 'rgba(56, 189, 248, 0.11)';

    ctx.fillStyle = fillCol;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 3.2;
    ctx.setLineDash(feverActive ? [12, 6] : []);
    ctx.lineDashOffset = -time * 42;
    ctx.beginPath();
    ctx.ellipse(0, shieldCy, shieldRx, shieldRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glossy bubble specular arc
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, shieldCy, shieldRx * 0.85, Math.PI * 1.15, Math.PI * 1.42);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // end sea lion whole-body transform

  return {
    mouthWorldX,
    mouthWorldY,
    mouthRadius: 58 * safeBodyScale,
    bodyHalfWidth: Math.max(76, bellyRx * 1.15) * safeBodyScale,
    headTopWorldY,
  };
}

/**
 * Draws an expanding comic green-gold Mega Burp Shockwave Ring radiating from Jarome's mouth!
 */
export function drawShockwaveRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Outer lime-gold sonic wave
  ctx.strokeStyle = '#BEF264';
  ctx.lineWidth = Math.max(3, 18 * alpha);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Inner bright golden ring
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = Math.max(2, 9 * alpha);
  ctx.beginPath();
  ctx.arc(x, y, Math.max(4, radius * 0.82), 0, Math.PI * 2);
  ctx.stroke();

  // Subtle translucent fill wave
  ctx.fillStyle = `rgba(163, 230, 53, ${alpha * 0.14})`;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMiniStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  fill: string,
  stroke: string
): void {
  const innerR = outerR * 0.45;
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Hand-drawn crisp cartoon vector food items:
 * 5 Junk Foods + 4 Healthy Foods + 2 Power-Ups (Fizzy Soda & Golden Cheat Day Burger!)
 */
export function drawFoodItem(
  ctx: CanvasRenderingContext2D,
  kind: FoodKind,
  x: number,
  y: number,
  rotation: number,
  scale = 1
): void {
  const isHealthy =
    kind === 'broccoli' || kind === 'salad' || kind === 'carrot' || kind === 'smoothie';
  const isPowerUp = kind === 'soda' || kind === 'golden_burger';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Distinct glow aura so Junk (amber), Healthy (emerald hazard), Soda (cyan), and Golden Burger (radiant gold) pop immediately!
  ctx.save();
  const auraR = isPowerUp ? 44 : 36;
  const aura = ctx.createRadialGradient(0, 0, 5, 0, 0, auraR);
  if (kind === 'soda') {
    aura.addColorStop(0, 'rgba(56, 189, 248, 0.52)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
  } else if (kind === 'golden_burger') {
    aura.addColorStop(0, 'rgba(253, 224, 71, 0.65)');
    aura.addColorStop(0.6, 'rgba(245, 158, 11, 0.28)');
    aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
  } else if (isHealthy) {
    aura.addColorStop(0, 'rgba(34, 197, 94, 0.36)');
    aura.addColorStop(1, 'rgba(34, 197, 94, 0)');
  } else {
    aura.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
    aura.addColorStop(1, 'rgba(251, 191, 36, 0)');
  }
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.rotate(rotation);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(2, 6, 23, 0.42)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  switch (kind) {
    case 'burger': {
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-22, 6, 44, 11, [3, 3, 9, 9]);
      ctx.fill();
      ctx.stroke();

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#6B2D16';
      ctx.beginPath();
      ctx.roundRect(-24, -2, 48, 10, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-23, -2);
      ctx.lineTo(23, -2);
      ctx.lineTo(15, 7);
      ctx.lineTo(4, 1);
      ctx.lineTo(-6, 9);
      ctx.lineTo(-17, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-21, -4);
      ctx.quadraticCurveTo(-12, -8, -4, -4);
      ctx.quadraticCurveTo(6, -8, 14, -4);
      ctx.quadraticCurveTo(19, -7, 22, -4);
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, -4, 22, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF3C7';
      for (const [sx, sy] of [
        [-10, -14],
        [0, -18],
        [10, -13],
        [-4, -10],
        [7, -9],
      ]) {
        ctx.beginPath();
        ctx.ellipse(sx, sy, 2.3, 1.3, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'golden_burger': {
      // Shimmering royal Golden Cheat Day Triple Burger with mini crown!
      ctx.fillStyle = '#EAB308';
      ctx.strokeStyle = '#713F12';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-24, 9, 48, 10, [3, 3, 9, 9]);
      ctx.fill();
      ctx.stroke();

      ctx.shadowColor = 'transparent';
      // Double juicy patties + molten gold cheese
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.roundRect(-26, 2, 52, 8, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.roundRect(-25, -4, 50, 7, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.roundRect(-26, -10, 52, 8, 4);
      ctx.fill();
      ctx.stroke();

      // Golden metallic crown bun
      const bunGrad = ctx.createLinearGradient(-22, -26, 22, -6);
      bunGrad.addColorStop(0, '#FEF9C3');
      bunGrad.addColorStop(0.5, '#FACC15');
      bunGrad.addColorStop(1, '#CA8A04');
      ctx.fillStyle = bunGrad;
      ctx.beginPath();
      ctx.arc(0, -10, 23, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Mini royal crown sitting right on top of the bun!
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = '#854D0E';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-11, -30);
      ctx.lineTo(-13, -41);
      ctx.lineTo(-5, -35);
      ctx.lineTo(0, -44);
      ctx.lineTo(5, -35);
      ctx.lineTo(13, -41);
      ctx.lineTo(11, -30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'soda': {
      // Refreshing Fizzy Soda cup with striped straw + ice bubbles!
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(4, -12);
      ctx.lineTo(10, -28);
      ctx.lineTo(18, -30);
      ctx.stroke();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Red-and-cyan fizzy soda cup
      const cupGrad = ctx.createLinearGradient(-16, -12, 16, 22);
      cupGrad.addColorStop(0, '#38BDF8');
      cupGrad.addColorStop(0.5, '#0284C7');
      cupGrad.addColorStop(1, '#0369A1');
      ctx.fillStyle = cupGrad;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-16, -11);
      ctx.lineTo(16, -11);
      ctx.lineTo(12, 22);
      ctx.lineTo(-12, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crisp white fizz stripe & cup lid
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-18, -16, 36, 6, 3);
      ctx.fill();
      ctx.stroke();

      // Sparkling heart/cross heal emblem on cup front
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-3, -2, 6, 16, 2);
      ctx.roundRect(-8, 3, 16, 6, 2);
      ctx.fill();
      break;
    }

    case 'bacon': {
      for (const offsetY of [-7, 7]) {
        ctx.save();
        ctx.translate(0, offsetY);
        ctx.fillStyle = '#B91C1C';
        ctx.strokeStyle = '#1E1B18';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-24, -3);
        ctx.bezierCurveTo(-14, -11, -2, 5, 8, -5);
        ctx.bezierCurveTo(16, -11, 22, -2, 25, -4);
        ctx.lineTo(24, 6);
        ctx.bezierCurveTo(16, 11, 8, 2, -2, 8);
        ctx.bezierCurveTo(-12, 13, -18, 2, -25, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-20, 1);
        ctx.bezierCurveTo(-10, -5, 0, 5, 10, -1);
        ctx.bezierCurveTo(16, -4, 20, 2, 22, 1);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'pizza': {
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-22, -16);
      ctx.quadraticCurveTo(0, -24, 22, -16);
      ctx.lineTo(19, -8);
      ctx.quadraticCurveTo(0, -14, -19, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-19, -9);
      ctx.quadraticCurveTo(0, -14, 19, -9);
      ctx.lineTo(0, 25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.6;
      for (const [px, py, pr] of [
        [-6, -3, 4.6],
        [7, -2, 4.4],
        [0, 10, 4.5],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'fries': {
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = 2.2;
      const sticks = [
        [-14, -22, 6, 22, -0.15],
        [-7, -25, 6, 24, -0.05],
        [0, -24, 6, 24, 0.04],
        [7, -25, 6, 24, 0.1],
        [13, -20, 6, 21, 0.18],
      ];
      for (const [fx, fy, fw, fh, rot] of sticks) {
        ctx.save();
        ctx.translate(fx, fy + fh * 0.5);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.roundRect(-fw * 0.5, -fh * 0.5, fw, fh, 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(-18, -5);
      ctx.quadraticCurveTo(0, 2, 18, -5);
      ctx.lineTo(14, 21);
      ctx.lineTo(-14, 21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, 9, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'donut': {
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(0, -1, 18.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const sprinkles: Array<[number, number, number, string]> = [
        [-11, -8, 0.4, '#FEF08A'],
        [10, -9, -0.5, '#38BDF8'],
        [13, 4, 0.8, '#FFFFFF'],
        [-12, 7, -0.4, '#4ADE80'],
        [2, 13, 0.1, '#FDE047'],
        [0, -14, -0.2, '#FFFFFF'],
      ];
      for (const [sx, sy, srot, col] of sprinkles) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(srot);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(-3.5, -1.5, 7, 3, 1.5);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'broccoli': {
      ctx.fillStyle = '#84CC16';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-7, 2, 14, 21, 5);
      ctx.fill();
      ctx.stroke();

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#16A34A';
      for (const [cx, cy, cr] of [
        [-12, -4, 11],
        [12, -4, 11],
        [0, -12, 13],
        [-7, -11, 10],
        [8, -10, 10],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(-4, -14, 4, 0, Math.PI * 2);
      ctx.arc(10, -7, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'salad': {
      ctx.fillStyle = '#22C55E';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 2.4;
      for (const [cx, cy, cr] of [
        [-13, -5, 10],
        [0, -11, 12],
        [13, -5, 10],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(-7, -8, 4.2, 0, Math.PI * 2);
      ctx.arc(8, -6, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'carrot': {
      ctx.fillStyle = '#22C55E';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-6, -20, 4.5, 9, -0.4, 0, Math.PI * 2);
      ctx.ellipse(0, -22, 4.5, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(6, -20, 4.5, 9, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#F97316';
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-12, -13);
      ctx.quadraticCurveTo(0, -17, 12, -13);
      ctx.lineTo(0, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#C2410C';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, -5);
      ctx.lineTo(2, -5);
      ctx.moveTo(-2, 4);
      ctx.lineTo(5, 4);
      ctx.moveTo(-3, 12);
      ctx.lineTo(2, 12);
      ctx.stroke();
      break;
    }

    case 'smoothie': {
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(4, -10);
      ctx.lineTo(10, -25);
      ctx.lineTo(17, -26);
      ctx.stroke();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#BEF264';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = '#4ADE80';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-15, -10);
      ctx.lineTo(15, -10);
      ctx.lineTo(11, 21);
      ctx.lineTo(-11, 21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
      ctx.beginPath();
      ctx.arc(0, -10, 15, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.ellipse(0, 5, 5, 8, 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  // Non-hue-only affordance badges so every drop type reads at a glance!
  ctx.shadowColor = 'transparent';
  ctx.rotate(-rotation);
  if (isHealthy) {
    ctx.fillStyle = '#15803D';
    ctx.strokeStyle = '#DCFCE7';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(19, -18, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(15.5, -21.5);
    ctx.lineTo(22.5, -14.5);
    ctx.moveTo(22.5, -21.5);
    ctx.lineTo(15.5, -14.5);
    ctx.stroke();
  } else if (kind === 'soda') {
    ctx.fillStyle = '#0284C7';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(7, -28, 28, 16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 9.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+HP', 21, -20);
  } else if (kind === 'golden_burger') {
    ctx.fillStyle = '#B45309';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(8, -32, 26, 16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF9C3';
    ctx.font = '800 9.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2X', 21, -24);
  }

  ctx.restore();
}
