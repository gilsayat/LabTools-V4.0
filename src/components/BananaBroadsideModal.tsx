import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Save, Shield, Trophy, X } from 'lucide-react';
import { ThemePalette } from '../types';
import {
  BANANA_SAVE_STORAGE_KEY,
  BananaSaveSnapshot,
  BossId,
  DEFAULT_LOADOUT,
  DewaSplitChildSpec,
  DewaSplitTier,
  IRIS_EYE_PALETTES,
  LaserBeamSpec,
  MAX_STAGES,
  POWERUP_MIN_COOLDOWN,
  PowerUpKind,
  SpecialLevel,
  SpecialWeaponType,
  SpreadLevel,
  UnifiedBossMood,
  WeaponLoadout,
  applyHazardDamage,
  applyPowerUpPickup,
  evaluatePowerUpDrop,
  getBananaLaunchSpecs,
  getBaseUnifiedBossMood,
  getBossCurtainSpecs,
  getBossStageConfig,
  getDewaCounterBananaSpec,
  getDewaSplitChildren,
  getDewaTierConfig,
  getFlashCannonSpecs,
  getGilFeastHealAmount,
  getGraffiHandIrisBarrageSpecs,
  getHomingTorpedoSpecs,
  getIrisOrbMaxHp,
  getLaserBeamSpecs,
  getLoadoutDisplayLabel,
  getLoadoutFireCooldown,
  getNikonCameraSpecs,
  getRegularStageBlueprint,
  getStarfishVolleySpecs,
  isSpecialWeaponType,
  parseBananaSave,
  pickReachableSafeGapX,
  resolveLoadoutOnHullDamage,
  resolvePiercingLaserTargets,
  resolveUnifiedBossMood,
  serializeBananaSave,
  shouldDewaCatchBanana,
  shouldTriggerGilBananaFeast,
} from '../lib/bananaBroadsideRules';
import {
  createIrisEyeStamps,
  drawDewaCatchArm,
  drawEldritchEye,
  drawEnemyBananaHazard,
  drawFlashCannonShell,
  drawFlashShockwave,
  drawGilChewingOverlay,
  drawGilFeastArms,
  drawGraffiHumanHands,
  drawHomingTorpedoProjectile,
  drawIrisEyeProjectile,
  drawNikonCameraProjectile,
  drawSpecialPowerUpCapsule,
  drawTorpedoLockReticle,
  getDewaCatchHandOffset,
  getGraffiHandOffsets,
} from '../lib/bananaBroadsideVisuals';
import bossGilSmileUrl from '../assets/boss-gil-smile.jpg';
import bossGilUpsetUrl from '../assets/boss-gil-upset.jpg';
import bossGilMadUrl from '../assets/boss-gil-mad.jpg';
import bossGilAngryUrl from '../assets/boss-gil-angry.jpg';
import bossGraffiSmileUrl from '../assets/boss-graffi-smile.jpg';
import bossGraffiUpsetUrl from '../assets/boss-graffi-upset.jpg';
import bossGraffiMadUrl from '../assets/boss-graffi-mad.jpg';
import bossGraffiAngryUrl from '../assets/boss-graffi-angry.jpg';
import bossDewaSmileUrl from '../assets/boss-dewa-smile.jpg';
import bossDewaUpsetUrl from '../assets/boss-dewa-upset.jpg';
import bossDewaMadUrl from '../assets/boss-dewa-mad.jpg';
import bossDewaAngryUrl from '../assets/boss-dewa-angry.jpg';

interface BananaBroadsideModalProps {
  open: boolean;
  palette: ThemePalette;
  onClose: () => void;
}

type GameStatus = 'RESUME_PROMPT' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';
type MonsterKind = 'jelly' | 'crab' | 'angler' | 'mini' | 'boss';
type BossMood = UnifiedBossMood;

interface BossSpriteSet {
  smile: HTMLCanvasElement | null;
  upset: HTMLCanvasElement | null;
  mad: HTMLCanvasElement | null;
  angry: HTMLCanvasElement | null;
  graffiSmile: HTMLCanvasElement | null;
  graffiUpset: HTMLCanvasElement | null;
  graffiMad: HTMLCanvasElement | null;
  graffiAngry: HTMLCanvasElement | null;
  dewaSmile: HTMLCanvasElement | null;
  dewaUpset: HTMLCanvasElement | null;
  dewaMad: HTMLCanvasElement | null;
  dewaAngry: HTMLCanvasElement | null;
  fallback: HTMLCanvasElement | null;
}

interface FaceCropSpec {
  srcCx: number;
  srcCy: number;
  srcZoom: number;
}

const BOSS_CROP_SPECS: Record<keyof BossSpriteSet, FaceCropSpec> = {
  // Centered tightly on Gil's aligned face & hair (stripping left offset, black margins & shirt)
  smile: { srcCx: 0.418, srcCy: 0.495, srcZoom: 1.36 },
  upset: { srcCx: 0.408, srcCy: 0.495, srcZoom: 1.36 },
  mad: { srcCx: 0.492, srcCy: 0.5, srcZoom: 1.28 },
  angry: { srcCx: 0.495, srcCy: 0.505, srcZoom: 1.26 },
  // Centered tightly on Graffi Star's 4 expression portraits (smiling -> upset -> mad -> angry)
  graffiSmile: { srcCx: 0.492, srcCy: 0.46, srcZoom: 1.16 },
  graffiUpset: { srcCx: 0.494, srcCy: 0.46, srcZoom: 1.16 },
  graffiMad: { srcCx: 0.495, srcCy: 0.47, srcZoom: 1.07 },
  graffiAngry: { srcCx: 0.498, srcCy: 0.452, srcZoom: 1.13 },
  // Centered tightly on Boss Dewa's 4 expression portraits (smiling -> upset -> mad -> angry)
  dewaSmile: { srcCx: 0.5, srcCy: 0.495, srcZoom: 1.05 },
  dewaUpset: { srcCx: 0.5, srcCy: 0.495, srcZoom: 1.05 },
  dewaMad: { srcCx: 0.5, srcCy: 0.495, srcZoom: 1.05 },
  dewaAngry: { srcCx: 0.5, srcCy: 0.485, srcZoom: 1.07 },
  fallback: { srcCx: 0.44, srcCy: 0.36, srcZoom: 1.65 },
};

function traceHeadSilhouettePath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  // Top-right hair & temple
  ctx.bezierCurveTo(
    cx + rx * 0.72,
    cy - ry,
    cx + rx * 1.03,
    cy - ry * 0.62,
    cx + rx * 0.97,
    cy - ry * 0.14
  );
  // Subtle right ear & cheek
  ctx.bezierCurveTo(
    cx + rx * 1.07,
    cy - ry * 0.03,
    cx + rx * 1.03,
    cy + ry * 0.2,
    cx + rx * 0.87,
    cy + ry * 0.3
  );
  // Right jawline down to chin
  ctx.bezierCurveTo(
    cx + rx * 0.76,
    cy + ry * 0.7,
    cx + rx * 0.42,
    cy + ry * 0.99,
    cx,
    cy + ry
  );
  // Chin up left jawline
  ctx.bezierCurveTo(
    cx - rx * 0.42,
    cy + ry * 0.99,
    cx - rx * 0.76,
    cy + ry * 0.7,
    cx - rx * 0.87,
    cy + ry * 0.3
  );
  // Subtle left ear & cheek
  ctx.bezierCurveTo(
    cx - rx * 1.03,
    cy + ry * 0.2,
    cx - rx * 1.07,
    cy - ry * 0.03,
    cx - rx * 0.97,
    cy - ry * 0.14
  );
  // Left temple back to hair crown
  ctx.bezierCurveTo(
    cx - rx * 1.03,
    cy - ry * 0.62,
    cx - rx * 0.72,
    cy - ry,
    cx,
    cy - ry
  );
  ctx.closePath();
}

function createHeadCutoutSticker(
  img: HTMLImageElement,
  spec: FaceCropSpec
): HTMLCanvasElement {
  const outW = 200;
  const outH = 236;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cx = outW / 2;
  const cy = outH / 2;
  const rx = 74;
  const ry = 92;

  // 1. Thick crisp white sticker edge/outline around the organic head silhouette (no circle border)
  ctx.save();
  ctx.shadowColor = 'rgba(2, 6, 23, 0.58)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  traceHeadSilhouettePath(ctx, cx, cy, rx, ry);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 22;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  ctx.restore();

  // 2. Clip tightly to the organic face/head contour and draw the centered face inside
  ctx.save();
  traceHeadSilhouettePath(ctx, cx, cy, rx, ry);
  ctx.clip();

  const nw = img.naturalWidth || 1;
  const nh = img.naturalHeight || 1;
  const minSide = Math.min(nw, nh);
  const baseScale = (Math.max(rx * 2, ry * 2) / minSide) * spec.srcZoom;
  const drawW = nw * baseScale;
  const drawH = nh * baseScale;
  const drawX = cx - spec.srcCx * drawW;
  const drawY = cy - spec.srcCy * drawH;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();

  return canvas;
}

interface BananaProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  radius: number;
}

interface PowerUpDrop {
  id: number;
  x: number;
  y: number;
  baseX: number;
  vy: number;
  phase: number;
  kind: PowerUpKind;
  radius: number;
}

interface LaserBeam {
  x: number;
  topY: number;
  bottomY: number;
  life: number;
  maxLife: number;
}

interface SeaMonster {
  id: number;
  kind: MonsterKind;
  bossId?: BossId;
  isMutated?: boolean;
  bossScale?: number;
  mutatedTint?: boolean;
  splitTier?: DewaSplitTier;
  splitInvuln?: number;
  laneOffsetY?: number;
  x: number;
  y: number;
  baseX: number;
  vx: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  hp: number;
  maxHp: number;
  radius: number;
  points: number;
  hitFlash: number;
  attackCooldown: number;
  spawnCooldown: number;
  grimaceTimer?: number;
  hitSquash?: number;
  hitTilt?: number;
  steamTimer?: number;
  swoopCooldown?: number;
  swoopState?: 'idle' | 'telegraph' | 'diving' | 'returning';
  swoopTimer?: number;
  shieldCooldown?: number;
  shieldActiveTimer?: number;
  barrageToggle?: number;
  starSpinAngle?: number;
  starChargeTimer?: number;
  specialCooldown?: number;
  specialChargeTimer?: number;
  specialGapX?: number;
  specialGapWidth?: number;
  specialSecondWaveTimer?: number;
  specialSecondGapX?: number;
  // Graffi Star Muscular Throwing Arms — Iris Eye Art Barrage
  handState?: 'hidden' | 'emerging' | 'charging' | 'firing' | 'retracting';
  handProgress?: number;
  handTimer?: number;
  handCooldown?: number;
  handVolleysLeft?: number;
  handVolleyGap?: number;
  handRecoil?: number;
  handVolleyIndex?: number;
  leftThrowAnim?: number;
  rightThrowAnim?: number;
  // Boss Gil One-Time 20% HP Banana Feast (+50% Max HP Heal)
  gilFeastUsed?: boolean;
  gilFeastState?: 'idle' | 'emerging' | 'catching' | 'eating' | 'retracting';
  gilFeastProgress?: number;
  gilFeastTimer?: number;
  gilBananasCaught?: number;
  gilHealRemaining?: number;
  gilChompPhase?: number;
  gilPeelTimer?: number;
  // Boss Dewa <= 50% HP Banana Catch & Counter-Throw
  dewaCounterCooldown?: number;
  dewaCatchState?: 'idle' | 'catching' | 'throwing';
  dewaCatchSide?: -1 | 1;
  dewaCatchTimer?: number;
  dewaCatchProgress?: number;
  dewaForceCatch?: boolean;
  // Camera Flash Cannon stun/slow debuff for regular monsters
  slowTimer?: number;
}

interface InkHazard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  pulse: number;
  variant?: 'ink' | 'kraken' | 'star' | 'iris' | 'spit' | 'enemy_banana';
  angle?: number;
  spin?: number;
  irisPaletteIndex?: number;
  hp?: number;
  maxHp?: number;
  hitFlashTimer?: number;
}

interface SpecialProjectile {
  id: number;
  kind: 'flash' | 'torpedo' | 'nikon';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  angle: number;
  spin: number;
  scale: number;
  splashDamage?: number;
  splashRadius?: number;
  slowDuration?: number;
  speed?: number;
  turnRate?: number;
  targetId?: number | null;
  pierceLeft?: number;
  hitIds?: number[];
}

interface FlashShockwave {
  x: number;
  y: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'peel' | 'ring';
  angle: number;
  spin: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface HudSnapshot {
  score: number;
  bestScore: number;
  wave: number;
  hull: number;
  maxHull: number;
  loadout: WeaponLoadout;
  status: GameStatus;
  isNewBest: boolean;
  monstersDefeated: number;
  hullBonus: number;
}

interface SimState {
  arenaW: number;
  arenaH: number;
  status: GameStatus;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  wave: number;
  hull: number;
  maxHull: number;
  monstersDefeated: number;
  hullBonus: number;
  elapsed: number;
  waveBannerTimer: number;
  waveBannerText: string;
  waveClearDelay: number;
  victoryDelay: number;
  shakeTime: number;
  damageFlash: number;
  powerUpDropCooldown: number;
  nextEntityId: number;
  ship: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    tilt: number;
    recoil: number;
    muzzleFlash: number;
    fireCooldown: number;
    invulnTimer: number;
    loadout: WeaponLoadout;
  };
  input: {
    left: boolean;
    right: boolean;
    up: boolean;
    down: boolean;
    spaceFire: boolean;
    pointerFire: boolean;
    mouseX: number | null;
    mouseY: number | null;
    lastPointerClientX: number | null;
    lastPointerClientY: number | null;
  };
  bananas: BananaProjectile[];
  lasers: LaserBeam[];
  specialProjectiles: SpecialProjectile[];
  flashShockwaves: FlashShockwave[];
  powerUps: PowerUpDrop[];
  monsters: SeaMonster[];
  pendingReinforcements: SeaMonster[][];
  hazards: InkHazard[];
  particles: Particle[];
  popups: FloatingText[];
  saveToastTimer: number;
}

const DEFAULT_W = 920;
const DEFAULT_H = 660;
const MAX_WAVES = MAX_STAGES;
const MAX_HULL = 5;
const SHIP_HALF_W = 40;
const SHIP_SPEED = 450;
const BEST_SCORE_STORAGE_KEY = 'labtools_banana_broadside_best';

function readBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeBestScore(score: number): void {
  try {
    localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(Math.max(0, Math.floor(score))));
  } catch {
    // ignore storage restrictions
  }
}

function readSavedVoyage(): BananaSaveSnapshot | null {
  try {
    return parseBananaSave(localStorage.getItem(BANANA_SAVE_STORAGE_KEY));
  } catch {
    return null;
  }
}

function writeSavedVoyage(sim: SimState): BananaSaveSnapshot | null {
  try {
    const raw = serializeBananaSave({
      wave: sim.wave,
      score: sim.score,
      hull: Math.max(1, sim.hull),
      maxHull: sim.maxHull,
      loadout: sim.ship.loadout,
      monstersDefeated: sim.monstersDefeated,
      savedAt: new Date().toISOString(),
    });
    localStorage.setItem(BANANA_SAVE_STORAGE_KEY, raw);
    return parseBananaSave(raw);
  } catch {
    return null;
  }
}

function clearSavedVoyage(): void {
  try {
    localStorage.removeItem(BANANA_SAVE_STORAGE_KEY);
  } catch {
    // ignore storage restrictions
  }
}

function blurActiveElement(): void {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

function createInitialSim(bestScore: number, arenaW: number, arenaH: number): SimState {
  const safeW = Math.max(420, arenaW);
  const safeH = Math.max(320, arenaH);
  return {
    arenaW: safeW,
    arenaH: safeH,
    status: 'PLAYING',
    score: 0,
    bestScore,
    isNewBest: false,
    wave: 1,
    hull: MAX_HULL,
    maxHull: MAX_HULL,
    monstersDefeated: 0,
    hullBonus: 0,
    elapsed: 0,
    waveBannerTimer: 1.6,
    waveBannerText: 'STAGE 1 — COASTAL SWELL',
    waveClearDelay: 0,
    victoryDelay: 0,
    shakeTime: 0,
    damageFlash: 0,
    powerUpDropCooldown: 0,
    nextEntityId: 1,
    ship: {
      x: safeW / 2,
      y: safeH - 46,
      vx: 0,
      vy: 0,
      tilt: 0,
      recoil: 0,
      muzzleFlash: 0,
      fireCooldown: 0,
      invulnTimer: 0,
      loadout: { ...DEFAULT_LOADOUT },
    },
    input: {
      left: false,
      right: false,
      up: false,
      down: false,
      spaceFire: false,
      pointerFire: false,
      mouseX: null,
      mouseY: null,
      lastPointerClientX: null,
      lastPointerClientY: null,
    },
    bananas: [],
    lasers: [],
    specialProjectiles: [],
    flashShockwaves: [],
    powerUps: [],
    monsters: [],
    pendingReinforcements: [],
    hazards: [],
    particles: [],
    popups: [],
    saveToastTimer: 0,
  };
}

function createDewaCloneMonster(sim: SimState, spec: DewaSplitChildSpec): SeaMonster {
  const tierCfg = getDewaTierConfig(spec.splitTier, spec.isMutated);
  return {
    id: sim.nextEntityId++,
    kind: 'boss',
    bossId: 'dewa',
    isMutated: spec.isMutated,
    bossScale: tierCfg.scale,
    splitTier: spec.splitTier,
    splitInvuln: spec.splitInvuln,
    laneOffsetY: spec.laneOffsetY,
    x: spec.x,
    y: spec.y,
    baseX: spec.x,
    vx: spec.vx,
    vy: 165,
    swayAmp: 0,
    swayFreq: 0,
    phase: spec.phaseOffset,
    hp: spec.hp,
    maxHp: spec.maxHp,
    radius: spec.radius,
    points: spec.points,
    hitFlash: 0.12,
    attackCooldown: spec.attackCooldown,
    spawnCooldown: spec.splitTier === 1 ? (spec.isMutated ? 5.0 : 6.0) : 99,
    grimaceTimer: 0,
    hitSquash: 0.7,
    hitTilt: Math.sign(spec.vx) * 0.16,
    steamTimer: 0,
    swoopCooldown: spec.splitTier === 1 ? (spec.isMutated ? 5.2 : 6.2) : 99,
    swoopState: 'idle',
    swoopTimer: 0,
    shieldCooldown: 99,
    shieldActiveTimer: 0,
    barrageToggle: 0,
    specialCooldown: spec.splitTier === 1 ? (spec.isMutated ? 4.8 : 5.6) : 99,
    specialChargeTimer: 0,
    specialGapX: spec.x,
    specialGapWidth: spec.isMutated ? 104 : 108,
    specialSecondWaveTimer: 0,
  };
}

function spawnWaveEntities(sim: SimState, waveNum: number): void {
  sim.monsters = [];
  sim.pendingReinforcements = [];
  sim.hazards = [];

  const W = sim.arenaW;
  const speedScale = Math.max(0.85, Math.min(1.22, sim.arenaH / 560));
  const nextId = () => sim.nextEntityId++;

  const bossCfg = getBossStageConfig(waveNum);
  if (bossCfg) {
    sim.waveBannerText = bossCfg.bannerText;
    sim.waveBannerTimer = 2.35;

    if (bossCfg.bossId === 'graffi') {
      // Stage 10 GRAFFI STAR or Stage 40 MUTATED GRAFFI STAR
      const isMut = bossCfg.isMutated;
      sim.monsters.push({
        id: nextId(),
        kind: 'boss',
        bossId: 'graffi',
        isMutated: isMut,
        bossScale: bossCfg.scale,
        x: W / 2,
        y: isMut ? -125 : -105,
        baseX: W / 2,
        vx: isMut ? 205 : 185,
        vy: 165,
        swayAmp: 0,
        swayFreq: 0,
        phase: 0,
        hp: bossCfg.maxHp,
        maxHp: bossCfg.maxHp,
        radius: bossCfg.radius,
        points: bossCfg.points,
        hitFlash: 0,
        attackCooldown: 0.55,
        spawnCooldown: 99,
        grimaceTimer: 0,
        hitSquash: 0,
        hitTilt: 0,
        steamTimer: 0,
        barrageToggle: 0,
        starSpinAngle: -Math.PI / 2,
        starChargeTimer: 0,
        specialCooldown: isMut ? 5.6 : 6.4,
        specialChargeTimer: 0,
        specialGapX: W / 2,
        specialGapWidth: isMut ? 106 : 112,
        specialSecondWaveTimer: 0,
        handState: 'hidden',
        handProgress: 0,
        handTimer: 0,
        handCooldown: isMut ? 1.15 : 1.45,
        handVolleysLeft: 0,
        handVolleyGap: 0,
        handRecoil: 0,
        handVolleyIndex: 0,
        leftThrowAnim: 0,
        rightThrowAnim: 0,
      });
      return;
    }

    if (bossCfg.bossId === 'gil') {
      // Stage 20 BOSS GIL or Stage 50 MUTATED BOSS GIL
      const isMut = bossCfg.isMutated;
      sim.monsters.push({
        id: nextId(),
        kind: 'boss',
        bossId: 'gil',
        isMutated: isMut,
        bossScale: bossCfg.scale,
        x: W / 2,
        y: isMut ? -120 : -95,
        baseX: W / 2,
        vx: isMut ? 200 : 180,
        vy: 160,
        swayAmp: 0,
        swayFreq: 0,
        phase: 0,
        hp: bossCfg.maxHp,
        maxHp: bossCfg.maxHp,
        radius: bossCfg.radius,
        points: bossCfg.points,
        hitFlash: 0,
        attackCooldown: 0.55,
        spawnCooldown: isMut ? 3.6 : 4.4,
        grimaceTimer: 0,
        hitSquash: 0,
        hitTilt: 0,
        steamTimer: 0,
        barrageToggle: 0,
        specialCooldown: isMut ? 2.8 : 3.2,
        specialChargeTimer: 0,
        specialGapX: W / 2,
        specialGapWidth: isMut ? 100 : 106,
        specialSecondWaveTimer: 0,
        gilFeastUsed: false,
        gilFeastState: 'idle',
        gilFeastProgress: 0,
        gilFeastTimer: 0,
        gilBananasCaught: 0,
        gilHealRemaining: 0,
        gilChompPhase: 0,
        gilPeelTimer: 0,
      });
      return;
    }

    // Stage 30 BOSS DEWA or Final Stage 60 MUTATED BOSS DEWA
    const isMut = bossCfg.isMutated;
    const primeCfg = getDewaTierConfig(0, isMut);
    sim.monsters.push({
      id: nextId(),
      kind: 'boss',
      bossId: 'dewa',
      isMutated: isMut,
      bossScale: primeCfg.scale,
      splitTier: 0,
      splitInvuln: 0,
      laneOffsetY: 0,
      x: W / 2,
      y: isMut ? -135 : -115,
      baseX: W / 2,
      vx: primeCfg.baseSpeedX,
      vy: 175,
      swayAmp: 0,
      swayFreq: 0,
      phase: 0,
      hp: primeCfg.hp,
      maxHp: primeCfg.hp,
      radius: primeCfg.radius,
      points: primeCfg.points,
      hitFlash: 0,
      attackCooldown: 0.5,
      spawnCooldown: isMut ? 3.2 : 3.8,
      grimaceTimer: 0,
      hitSquash: 0,
      hitTilt: 0,
      steamTimer: 0,
      swoopCooldown: isMut ? 3.6 : 4.2,
      swoopState: 'idle',
      swoopTimer: 0,
      shieldCooldown: isMut ? 4.4 : 5.2,
      shieldActiveTimer: 0,
      barrageToggle: 0,
      specialCooldown: isMut ? 3.0 : 3.4,
      specialChargeTimer: 0,
      specialGapX: W / 2,
      specialGapWidth: isMut ? 100 : 104,
      specialSecondWaveTimer: 0,
      dewaCounterCooldown: 0,
      dewaCatchState: 'idle',
      dewaCatchSide: 1,
      dewaCatchTimer: 0,
      dewaCatchProgress: 0,
    });
    return;
  }

  // Regular Endurance Stage (1..9, 11..19, 21..29, 31..39, 41..49, 51..59)
  const bp = getRegularStageBlueprint(waveNum);
  sim.waveBannerText = bp.bannerText;
  sim.waveBannerTimer = 1.65;

  const leftEdge = W * 0.12;
  const rightEdge = W * 0.88;
  const toMonsters = (batch: typeof bp.subWaves[number]): SeaMonster[] =>
    batch.map((spec) => {
      const baseX = leftEdge + (rightEdge - leftEdge) * spec.colRatio;
      return {
        id: nextId(),
        kind: spec.kind,
        mutatedTint: spec.mutatedTint,
        x: baseX,
        y: spec.yOffset,
        baseX,
        vx: 0,
        vy: spec.vy * speedScale,
        swayAmp: Math.min(spec.swayAmp, W * 0.095),
        swayFreq: spec.swayFreq,
        phase: spec.phase,
        hp: spec.hp,
        maxHp: spec.hp,
        radius: spec.radius,
        points: spec.points,
        hitFlash: 0,
        attackCooldown: spec.spitCooldown,
        spawnCooldown: 99,
      };
    });

  if (bp.subWaves.length > 0) {
    sim.monsters = toMonsters(bp.subWaves[0]);
    for (let i = 1; i < bp.subWaves.length; i++) {
      sim.pendingReinforcements.push(toMonsters(bp.subWaves[i]));
    }
  }
}

function getBaseBossMood(hp: number, maxHp: number): BossMood {
  return getBaseUnifiedBossMood(hp, maxHp);
}

function resolveBossMood(m: SeaMonster): BossMood {
  return resolveUnifiedBossMood(m.hp, m.maxHp, m.grimaceTimer ?? 0);
}

const BOSS_MOOD_META: Record<
  BossMood,
  {
    label: string;
    labelColor: string;
    rimColor: string;
    mantleDark: string;
    mantleMain: string;
    tentacle: string;
    swaySpeed: number;
    tremble: number;
  }
> = {
  smile: {
    label: 'SMILING',
    labelColor: '#FDE047',
    rimColor: '#FACC15',
    mantleDark: '#581C87',
    mantleMain: '#7E22CE',
    tentacle: '#A855F7',
    swaySpeed: 4.8,
    tremble: 0,
  },
  upset: {
    label: 'UPSET',
    labelColor: '#FBBF24',
    rimColor: '#F59E0B',
    mantleDark: '#4C1D95',
    mantleMain: '#6D28D9',
    tentacle: '#818CF8',
    swaySpeed: 5.8,
    tremble: 0.4,
  },
  mad: {
    label: 'MAD',
    labelColor: '#FB923C',
    rimColor: '#F97316',
    mantleDark: '#881337',
    mantleMain: '#BE123C',
    tentacle: '#F43F5E',
    swaySpeed: 7.0,
    tremble: 1.35,
  },
  angry: {
    label: 'ANGRY',
    labelColor: '#F87171',
    rimColor: '#EF4444',
    mantleDark: '#7F1D1D',
    mantleMain: '#B91C1C',
    tentacle: '#FB7185',
    swaySpeed: 9.0,
    tremble: 2.5,
  },
};

function addBurstParticles(
  sim: SimState,
  x: number,
  y: number,
  count: number,
  colors: string[],
  shape: 'circle' | 'peel' = 'circle',
  speedScale = 1
): void {
  if (sim.particles.length > 220) {
    sim.particles.splice(0, sim.particles.length - 180);
  }
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (45 + Math.random() * 145) * speedScale;
    const life = 0.28 + Math.random() * 0.42;
    sim.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life,
      maxLife: life,
      size: shape === 'peel' ? 4.5 + Math.random() * 4 : 2.5 + Math.random() * 3.5,
      color: colors[i % colors.length],
      shape,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 10,
    });
  }
}

function addSplashRing(sim: SimState, x: number, y: number, color: string, size = 18): void {
  sim.particles.push({
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.34,
    maxLife: 0.34,
    size,
    color,
    shape: 'ring',
    angle: 0,
    spin: 0,
  });
}

function addPopup(sim: SimState, x: number, y: number, text: string, color: string): void {
  if (sim.popups.length > 24) sim.popups.shift();
  sim.popups.push({
    x,
    y,
    text,
    color,
    life: 0.72,
    maxLife: 0.72,
  });
}

function trySpawnPowerUp(
  sim: SimState,
  x: number,
  y: number,
  source: 'monster' | 'boss_defeat' | 'boss_split'
): void {
  const kind = evaluatePowerUpDrop({
    source,
    activeDropCount: sim.powerUps.length,
    dropCooldown: sim.powerUpDropCooldown,
    loadout: sim.ship.loadout,
    hull: sim.hull,
    maxHull: sim.maxHull,
    roll: Math.random(),
    kindRoll: Math.random(),
  });
  if (!kind) return;

  sim.powerUpDropCooldown = POWERUP_MIN_COOLDOWN;
  const clampedX = Math.max(46, Math.min(sim.arenaW - 46, x));
  const clampedY = Math.max(64, Math.min(sim.arenaH - 160, y));
  sim.powerUps.push({
    id: sim.nextEntityId++,
    x: clampedX,
    y: clampedY,
    baseX: clampedX,
    vy: 86,
    phase: Math.random() * Math.PI * 2,
    kind,
    radius: 17,
  });
  const ringColor =
    kind === 'heal'
      ? '#10B981'
      : kind === 'laser'
      ? '#38BDF8'
      : kind === 'flash'
      ? '#F59E0B'
      : kind === 'torpedo'
      ? '#F97316'
      : kind === 'nikon'
      ? '#EF4444'
      : '#FACC15';
  addSplashRing(sim, clampedX, clampedY, ringColor, 22);
}

function fireStackedWeapons(sim: SimState): LaserBeamSpec[] {
  if (sim.status !== 'PLAYING' || sim.ship.fireCooldown > 0) return [];
  const loadout = sim.ship.loadout;
  const hasSpecial = loadout.specialWeapon !== null && loadout.specialLevel > 0;
  sim.ship.fireCooldown = getLoadoutFireCooldown(loadout);
  sim.ship.recoil = hasSpecial ? 5.6 : 4.5;
  sim.ship.muzzleFlash = hasSpecial ? 0.13 : 0.08;

  // Always fire the ship's normal banana cannon (Standard -> Twin -> Triple)
  const shots = getBananaLaunchSpecs(loadout.spreadLevel, sim.ship.x, sim.ship.y);
  for (const s of shots) {
    sim.bananas.push({
      x: s.x,
      y: s.y,
      vx: s.vx,
      vy: s.vy,
      angle: s.angle,
      spin: 11.5,
      radius: 10,
    });
  }

  if (!hasSpecial || !loadout.specialWeapon) {
    return [];
  }

  // Simultaneously fire the currently active Special Weapon (stacked with Bananas!)
  if (loadout.specialWeapon === 'laser') {
    const beamSpecs = getLaserBeamSpecs(loadout.specialLevel, sim.ship.x);
    for (const spec of beamSpecs) {
      sim.lasers.push({
        x: spec.x,
        topY: 0,
        bottomY: sim.ship.y - 34,
        life: 0.16,
        maxLife: 0.16,
      });
    }
    return beamSpecs;
  }

  if (loadout.specialWeapon === 'flash') {
    const flashSpecs = getFlashCannonSpecs(loadout.specialLevel, sim.ship.x, sim.ship.y);
    for (const fs of flashSpecs) {
      sim.specialProjectiles.push({
        id: sim.nextEntityId++,
        kind: 'flash',
        x: fs.x,
        y: fs.y,
        vx: fs.vx,
        vy: fs.vy,
        radius: fs.radius,
        damage: fs.directDamage,
        splashDamage: fs.splashDamage,
        splashRadius: fs.splashRadius,
        slowDuration: fs.slowDuration,
        angle: 0,
        spin: 0,
        scale: 1,
      });
    }
    return [];
  }

  if (loadout.specialWeapon === 'torpedo') {
    const torpedoSpecs = getHomingTorpedoSpecs(loadout.specialLevel, sim.ship.x, sim.ship.y);
    for (const ts of torpedoSpecs) {
      sim.specialProjectiles.push({
        id: sim.nextEntityId++,
        kind: 'torpedo',
        x: ts.x,
        y: ts.y,
        vx: ts.vx,
        vy: ts.vy,
        radius: ts.radius,
        damage: ts.damage,
        speed: ts.speed,
        turnRate: ts.turnRate,
        targetId: null,
        angle: Math.atan2(ts.vy, ts.vx),
        spin: 0,
        scale: 1,
      });
    }
    return [];
  }

  if (loadout.specialWeapon === 'nikon') {
    const nikonSpecs = getNikonCameraSpecs(loadout.specialLevel, sim.ship.x, sim.ship.y);
    for (const ns of nikonSpecs) {
      sim.specialProjectiles.push({
        id: sim.nextEntityId++,
        kind: 'nikon',
        x: ns.x,
        y: ns.y,
        vx: ns.vx,
        vy: ns.vy,
        radius: ns.radius,
        damage: ns.damage,
        pierceLeft: ns.pierceCount,
        hitIds: [],
        angle: 0,
        spin: ns.spin,
        scale: ns.scale,
      });
    }
    return [];
  }

  return [];
}

// ============================================================================
// PURE 2D CANVAS VECTOR RENDERING (TRANSLUCENT OVER BLURRED APP)
// ============================================================================

function drawOceanOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number
): void {
  // Keep canvas transparent so the blurred LabTools app shines right through
  ctx.clearRect(0, 0, w, h);

  // Subtle translucent maritime ocean tint for crisp readability over blurred UI
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(6, 20, 36, 0.22)');
  grad.addColorStop(0.65, 'rgba(10, 34, 58, 0.30)');
  grad.addColorStop(1, 'rgba(14, 52, 86, 0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal ocean swell crests floating over the blurred window
  ctx.lineWidth = 1.25;
  const rows = Math.max(8, Math.ceil(h / 58));
  for (let row = 0; row < rows; row++) {
    const baseY = ((row * 58 + elapsed * 24) % (h + 30)) - 15;
    const alpha = 0.075 + (row % 3) * 0.02;
    ctx.strokeStyle = `rgba(186, 230, 253, ${alpha})`;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 28) {
      const wy = baseY + Math.sin(x * 0.018 + elapsed * 1.4 + row) * 3.5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  // Subtle bottom defense lane marker
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.20)';
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(18, h - 16);
  ctx.lineTo(w - 18, h - 16);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawCruiseShip(ctx: CanvasRenderingContext2D, sim: SimState): void {
  const { ship, elapsed } = sim;
  if (ship.invulnTimer > 0 && Math.floor(ship.invulnTimer * 18) % 2 === 0) {
    return;
  }

  const bob = Math.sin(elapsed * 4.2) * 1.6;
  const cx = ship.x;
  const cy = ship.y + bob + ship.recoil;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ship.tilt);

  // Subtle drop shadow so the vessel pops cleanly over the blurred workspace
  ctx.fillStyle = 'rgba(2, 6, 23, 0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 21, 38, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated waterline wake foam behind the blue hull
  const wakePulse = Math.sin(elapsed * 9) * 3;
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-42 - wakePulse * 0.4, 18);
  ctx.quadraticCurveTo(-20, 24 + wakePulse * 0.25, 0, 22);
  ctx.quadraticCurveTo(20, 24 - wakePulse * 0.25, 42 + wakePulse * 0.4, 18);
  ctx.stroke();

  const { spreadLevel, specialWeapon, specialLevel } = ship.loadout;
  const activeSpecial = specialWeapon && specialLevel > 0 ? specialWeapon : null;

  // Muzzle launch glow above bow/funnel & wing cannons when firing (supports stacked weapons!)
  if (ship.muzzleFlash > 0) {
    const a = Math.min(1, ship.muzzleFlash / 0.1);
    if (spreadLevel >= 1) {
      ctx.fillStyle = `rgba(250, 204, 21, ${a * 0.85})`;
      ctx.beginPath();
      ctx.arc(-18, -26, 8 * a + 3, 0, Math.PI * 2);
      ctx.arc(18, -26, 8 * a + 3, 0, Math.PI * 2);
      if (spreadLevel >= 2) {
        ctx.arc(0, -32, 9 * a + 3, 0, Math.PI * 2);
      }
      ctx.fill();
    } else if (!activeSpecial) {
      ctx.fillStyle = `rgba(250, 204, 21, ${a * 0.78})`;
      ctx.beginPath();
      ctx.arc(0, -31, 10 * a + 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (activeSpecial === 'laser') {
      ctx.fillStyle = `rgba(56, 189, 248, ${a * 0.9})`;
      ctx.beginPath();
      if (specialLevel >= 2) {
        ctx.arc(-11, -38, 10 * a + 3, 0, Math.PI * 2);
        ctx.arc(11, -38, 10 * a + 3, 0, Math.PI * 2);
        if (specialLevel >= 3) ctx.arc(0, -40, 12 * a + 4, 0, Math.PI * 2);
      } else {
        ctx.arc(0, -38, 13 * a + 4, 0, Math.PI * 2);
      }
      ctx.fill();
    } else if (activeSpecial === 'flash') {
      ctx.fillStyle = `rgba(254, 240, 138, ${a * 0.95})`;
      ctx.beginPath();
      ctx.arc(0, -38, 15 * a + 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (activeSpecial === 'torpedo') {
      ctx.fillStyle = `rgba(249, 115, 22, ${a * 0.9})`;
      ctx.beginPath();
      ctx.arc(-20, -24, 9 * a + 3, 0, Math.PI * 2);
      ctx.arc(20, -24, 9 * a + 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (activeSpecial === 'nikon') {
      ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.9})`;
      ctx.beginPath();
      ctx.arc(0, -38, 11 * a + 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // EQUIPPED WEAPON DECK HARDWARE (both Spread & active Special Weapon mount simultaneously!)
  if (spreadLevel >= 1) {
    // Dual gold/amber wing banana cannons mounted left and right of funnel
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * 19, -11);
      ctx.rotate(dir * (spreadLevel >= 2 ? 0.16 : 0.1));
      ctx.fillStyle = spreadLevel >= 2 ? '#F59E0B' : '#D97706';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-3.8, -16, 7.6, 16, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-3.2, -17, 6.4, 3.8);
      ctx.restore();
    }
  }

  // RED FUNNEL ON TOP (classic cruise stack with navy top band)
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(-9, -15);
  ctx.lineTo(-6.5, -31);
  ctx.lineTo(6.5, -31);
  ctx.lineTo(9, -15);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-7, -31, 14, 4.2);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(-10.5, -24, 21, 3);

  if (spreadLevel >= 2 && !activeSpecial) {
    // Triple Spread golden center barrel crown atop funnel
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-3.6, -37, 7.2, 8, 2);
    ctx.fill();
    ctx.stroke();
  }

  if (activeSpecial === 'laser') {
    // Glowing cyan-white piercing laser prism emitter(s) atop the funnel
    ctx.fillStyle = '#0284C7';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.4;
    if (specialLevel >= 2) {
      const prongXs = specialLevel >= 3 ? [-11, 0, 11] : [-8.5, 8.5];
      for (const lx of prongXs) {
        ctx.beginPath();
        ctx.moveTo(lx - 3.8, -28);
        ctx.lineTo(lx, lx === 0 ? -43 : -40);
        ctx.lineTo(lx + 3.8, -28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#7DD3FC';
        ctx.beginPath();
        ctx.arc(lx, -35.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0284C7';
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(-6, -29);
      ctx.lineTo(0, -40);
      ctx.lineTo(6, -29);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7DD3FC';
      ctx.beginPath();
      ctx.arc(0, -35.5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (activeSpecial === 'flash') {
    // Studio Camera Flash Cannon speedlight housing atop funnel
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-10, -40, 20, 11, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-7.5, -38, 15, 5.5);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-6, -32, 12, 2);
  } else if (activeSpecial === 'torpedo') {
    // Twin naval homing torpedo launch tubes flanking the deck
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(dir * 24 - 4.5, -24, 9, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(dir * 24, -24, 3.6, Math.PI, 0);
      ctx.fill();
    }
  } else if (activeSpecial === 'nikon') {
    // Matte-black Nikon DSLR turret launcher atop the funnel with red grip & glowing lens
    ctx.fillStyle = '#09090B';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-11, -40, 22, 12, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7.5, -38);
    ctx.lineTo(-7.5, -31);
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(2, -34, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // WHITE UPPER HULL / SUPERSTRUCTURE DECKS
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.roundRect(-20, -16, 40, 10, [4, 4, 0, 0]);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-36, 4);
  ctx.lineTo(-31, -7);
  ctx.lineTo(31, -7);
  ctx.lineTo(36, 4);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-31, -6.5);
  ctx.lineTo(31, -6.5);
  ctx.stroke();

  // Bridge panoramic window
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(-14, -13.5, 28, 4.2, 2);
  ctx.fill();

  // Lit warm porthole windows on white upper hull
  ctx.fillStyle = '#FDE047';
  for (let px = -22; px <= 22; px += 11) {
    ctx.beginPath();
    ctx.arc(px, -1.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // BLUE LOWER HULL
  ctx.fillStyle = '#1D4ED8';
  ctx.beginPath();
  ctx.moveTo(-40, 4);
  ctx.lineTo(40, 4);
  ctx.lineTo(33, 18);
  ctx.lineTo(-33, 18);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1E3A8A';
  ctx.beginPath();
  ctx.moveTo(-36, 12);
  ctx.lineTo(36, 12);
  ctx.lineTo(33, 18);
  ctx.lineTo(-33, 18);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(-38, 3.2, 76, 2);

  ctx.restore();
}

function drawBananaProjectile(ctx: CanvasRenderingContext2D, b: BananaProjectile): void {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);

  ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#854D0E';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-9, -6);
  ctx.quadraticCurveTo(4, -10, 10, 4);
  ctx.quadraticCurveTo(0, 1, -9, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-5, -5.5);
  ctx.quadraticCurveTo(3, -7, 7, 1.5);
  ctx.stroke();

  ctx.fillStyle = '#713F12';
  ctx.beginPath();
  ctx.arc(-9, -6, 1.8, 0, Math.PI * 2);
  ctx.arc(10, 4, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawLaserBeams(ctx: CanvasRenderingContext2D, lasers: LaserBeam[]): void {
  for (const beam of lasers) {
    const alpha = Math.max(0, beam.life / beam.maxLife);
    const widthScale = 0.55 + alpha * 0.75;
    ctx.save();
    ctx.globalAlpha = alpha;

    // Outer luminous cyan beam sheath
    ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.fillRect(beam.x - 12 * widthScale, beam.topY, 24 * widthScale, beam.bottomY - beam.topY);

    // Mid electric beam
    ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.fillRect(beam.x - 5.5 * widthScale, beam.topY, 11 * widthScale, beam.bottomY - beam.topY);

    // Crisp pure-white piercing core spine
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(beam.x - 2.2 * widthScale, beam.topY, 4.4 * widthScale, beam.bottomY - beam.topY);

    // Launch flare at ship emitter
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(beam.x, beam.bottomY, 11 * widthScale, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawPowerUpDrop(
  ctx: CanvasRenderingContext2D,
  drop: PowerUpDrop,
  elapsed: number
): void {
  drawSpecialPowerUpCapsule(ctx, drop.x, drop.y, drop.kind, drop.radius, elapsed + drop.phase);
}

function drawSeaMonster(
  ctx: CanvasRenderingContext2D,
  m: SeaMonster,
  elapsed: number,
  bossSprites: BossSpriteSet,
  irisStamps: HTMLCanvasElement[]
): void {
  ctx.save();
  ctx.translate(m.x, m.y);

  const hit = m.hitFlash > 0;
  const wiggle = Math.sin(elapsed * 6.5 + m.phase);
  const mutRegular = Boolean(m.mutatedTint);

  if (m.kind === 'jelly' || m.kind === 'mini') {
    const scale = m.kind === 'mini' ? 0.72 : 1;
    ctx.scale(scale, scale);

    ctx.strokeStyle = hit
      ? '#FFFFFF'
      : m.kind === 'mini'
      ? '#C084FC'
      : mutRegular
      ? '#E879F9'
      : '#34D399';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let t = -2; t <= 2; t++) {
      const tx = t * 6.5;
      ctx.beginPath();
      ctx.moveTo(tx, 6);
      ctx.quadraticCurveTo(tx + wiggle * 5, 16, tx - wiggle * 4, 23);
      ctx.stroke();
    }

    ctx.fillStyle = hit
      ? '#FFFFFF'
      : m.kind === 'mini'
      ? '#9333EA'
      : mutRegular
      ? '#7E22CE'
      : '#10B981';
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 2, 19, Math.PI, 0, false);
    ctx.lineTo(19, 8);
    ctx.quadraticCurveTo(0, 13, -19, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!hit) {
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-6, 0, 3.2, 0, Math.PI * 2);
      ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mutRegular ? '#F43F5E' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(-5.3, -0.8, 1.3, 0, Math.PI * 2);
      ctx.arc(6.7, -0.8, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (m.kind === 'crab') {
    ctx.strokeStyle = hit ? '#FFFFFF' : mutRegular ? '#D946EF' : '#F97316';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const clawLift = wiggle * 4;
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.lineTo(-27, -10 + clawLift);
    ctx.moveTo(16, -2);
    ctx.lineTo(27, -10 - clawLift);
    ctx.stroke();

    ctx.fillStyle = hit ? '#FFFFFF' : mutRegular ? '#A21CAF' : '#EA580C';
    ctx.beginPath();
    ctx.arc(-28, -12 + clawLift, 6, 0.4, Math.PI * 1.8);
    ctx.arc(28, -12 - clawLift, 6, 1.4, Math.PI * 2.8);
    ctx.fill();

    ctx.fillStyle = hit ? '#FFFFFF' : mutRegular ? '#9F1239' : '#EF4444';
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 2, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = hit ? '#E2E8F0' : mutRegular ? '#4C0519' : '#991B1B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 3, 13, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    if (!hit) {
      ctx.fillStyle = mutRegular ? '#34D399' : '#FEF9C3';
      ctx.beginPath();
      ctx.arc(-7, -4, 4, 0, Math.PI * 2);
      ctx.arc(7, -4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-7, -4, 2, 0, Math.PI * 2);
      ctx.arc(7, -4, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (m.kind === 'angler') {
    ctx.strokeStyle = hit ? '#FFFFFF' : mutRegular ? '#E879F9' : '#67E8F9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(10, -30, 4 + wiggle * 4, -27);
    ctx.stroke();
    ctx.fillStyle = mutRegular ? '#34D399' : '#FEF08A';
    ctx.beginPath();
    ctx.arc(4 + wiggle * 4, -27, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hit ? '#FFFFFF' : mutRegular ? '#581C87' : '#4338CA';
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(-32, -8 + wiggle * 4);
    ctx.lineTo(-28, 10 + wiggle * 4);
    ctx.closePath();
    ctx.moveTo(20, 0);
    ctx.lineTo(32, -8 - wiggle * 4);
    ctx.lineTo(28, 10 - wiggle * 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hit ? '#FFFFFF' : mutRegular ? '#7E22CE' : '#6366F1';
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 23, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!hit) {
      ctx.fillStyle = '#1E1B4B';
      ctx.beginPath();
      ctx.arc(0, 7, 11, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      for (let tx = -7; tx <= 7; tx += 4.6) {
        ctx.beginPath();
        ctx.moveTo(tx - 1.8, 7);
        ctx.lineTo(tx, 12.5);
        ctx.lineTo(tx + 1.8, 7);
        ctx.fill();
      }
      ctx.fillStyle = mutRegular ? '#FB7185' : '#FACC15';
      ctx.beginPath();
      ctx.arc(-8, -4, 3.8, 0, Math.PI * 2);
      ctx.arc(8, -4, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-8, -4, 1.6, 0, Math.PI * 2);
      ctx.arc(8, -4, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (m.kind === 'boss') {
    const isDewa = m.bossId === 'dewa';
    const isGraffi = m.bossId === 'graffi';
    const isMut = Boolean(m.isMutated);
    const squash = m.hitSquash ?? 0;
    const tilt = m.hitTilt ?? 0;

    if (isDewa) {
      // ================================================================
      // STAGE 30 BOSS DEWA & STAGE 60 MUTATED BOSS DEWA (1 -> 2 -> 4 Kraken)
      // Unified 4-expression animation: smile -> upset on hit -> mad -> angry
      // ================================================================
      const tier: DewaSplitTier = m.splitTier ?? 0;
      const tierCfg = getDewaTierConfig(tier, isMut);
      const s = tierCfg.scale;
      const ratio = m.maxHp > 0 ? m.hp / m.maxHp : 0;
      const dewaMood = resolveBossMood(m);
      const phase =
        dewaMood === 'angry' || tier === 2 ? 3 : dewaMood === 'mad' || tier === 1 ? 2 : 1;
      const shielded = (m.shieldActiveTimer ?? 0) > 0;
      const telegraphing = m.swoopState === 'telegraph';
      const splitInvuln = (m.splitInvuln ?? 0) > 0;

      if (splitInvuln && Math.floor(elapsed * 24) % 2 === 0) {
        ctx.globalAlpha = 0.7;
      }

      const tentaclePrimary = hit
        ? '#FFFFFF'
        : isMut
        ? phase === 3
          ? '#BE123C'
          : '#581C87'
        : tier === 2 || phase === 3
        ? '#F43F5E'
        : tier === 1 || phase === 2
        ? '#FB7185'
        : '#0EA5E9';
      const tentacleSecondary = hit
        ? '#E2E8F0'
        : isMut
        ? phase === 3
          ? '#E879F9'
          : '#9333EA'
        : tier === 2
        ? '#FB923C'
        : tier === 1 || phase === 3
        ? '#FB7185'
        : phase === 2
        ? '#F97316'
        : '#38BDF8';
      const suckerColor = isMut ? '#34D399' : tier >= 1 || phase === 3 ? '#FDE047' : '#BAE6FD';
      const swaySpeed = (tier === 2 ? 9.4 : tier === 1 ? 7.6 : phase === 3 ? 9.2 : 6.0) * (isMut ? 1.15 : 1);

      const tremble =
        ((dewaMood === 'angry' ? 2.4 : dewaMood === 'mad' ? 1.3 : dewaMood === 'upset' ? 0.55 : 0.15) +
          (telegraphing ? 2.8 : 0) +
          squash * 2.2) *
        s;
      const jitterX = Math.sin(elapsed * 62 + m.phase) * tremble;
      const jitterY = Math.cos(elapsed * 51 + m.phase) * tremble * 0.7;

      // Abyssal / Eldritch Kraken storm aura behind head
      const auraPulse = 1 + Math.sin(elapsed * (phase === 3 || isMut ? 15 : 9) + m.phase) * 0.1;
      const auraRadius = (isMut ? 120 : 104) * s * auraPulse;
      const auraGrad = ctx.createRadialGradient(0, 0, 32 * s, 0, 0, auraRadius);
      auraGrad.addColorStop(
        0,
        telegraphing
          ? 'rgba(250, 204, 21, 0.58)'
          : isMut
          ? 'rgba(192, 38, 211, 0.58)'
          : tier === 2 || phase === 3
          ? 'rgba(244, 63, 94, 0.50)'
          : tier === 1 || phase === 2
          ? 'rgba(249, 115, 22, 0.42)'
          : 'rgba(14, 165, 233, 0.40)'
      );
      auraGrad.addColorStop(0.65, isMut ? 'rgba(159, 18, 57, 0.25)' : 'rgba(14, 165, 233, 0.08)');
      auraGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
      ctx.fill();

      // Telegraph warning ring right before Kraken Swoop Slam
      if (telegraphing) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, 74 * s + Math.sin(elapsed * 30) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Animated Muscular Kraken Tentacles (10..12 for Prime, 8..10 for Split x2, 6..8 for Swarm x4)
      ctx.lineCap = 'round';
      const pairs = tierCfg.tentaclePairs;
      for (let i = -pairs; i <= pairs; i++) {
        if (i === 0) continue;
        const side = Math.sign(i);
        const rank = Math.abs(i);
        const isOuter = rank >= pairs - 1;
        const startX = i * 13.5 * s;
        const startY = (isOuter ? 2 + (pairs - rank) * 7 : 26) * s;
        const wave = Math.sin(elapsed * swaySpeed + i * 0.95 + m.phase) * (isOuter ? 24 : 17) * s;
        const ctrlX = startX + side * (isOuter ? 48 : 16) * s + wave;
        const ctrlY = (isOuter ? 34 : 58) * s + (isOuter ? wave * 0.35 : 0);
        const endX = startX * 1.56 + side * (isOuter ? 58 : 18) * s - wave * 0.72;
        const endY =
          (isOuter ? 78 : 94) * s +
          (isOuter ? Math.cos(elapsed * swaySpeed + i + m.phase) * 14 * s : 0);

        // Outer dark border stroke
        ctx.strokeStyle = isMut ? 'rgba(15, 2, 26, 0.85)' : 'rgba(2, 6, 23, 0.58)';
        ctx.lineWidth = Math.max(6.5, (isOuter ? 14 : 11.5) * s);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.stroke();

        // Main Kraken tentacle stroke
        ctx.strokeStyle = isOuter ? tentacleSecondary : tentaclePrimary;
        ctx.lineWidth = Math.max(4.5, (isOuter ? 9.5 : 8) * s);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.stroke();

        // Jagged bone barbs + glowing eldritch eyes on Mutated Boss Dewa tentacles!
        if (!hit) {
          for (const t of [0.42, 0.68, 0.88]) {
            const mt = 1 - t;
            const px = mt * mt * startX + 2 * mt * t * ctrlX + t * t * endX;
            const py = mt * mt * startY + 2 * mt * t * ctrlY + t * t * endY;

            if (isMut && t === 0.68 && rank % 2 === 1) {
              // Jagged eldritch barb spur jutting off mutated tentacle
              ctx.fillStyle = '#F43F5E';
              ctx.beginPath();
              ctx.moveTo(px, py - 3 * s);
              ctx.lineTo(px + side * 14 * s, py - 7 * s);
              ctx.lineTo(px + side * 3 * s, py + 4 * s);
              ctx.closePath();
              ctx.fill();
              drawEldritchEye(ctx, px, py, Math.max(3.6, 5.2 * s), elapsed, i * 1.3 + m.phase, '#34D399', 'rgba(52, 211, 153, 0.45)');
            } else {
              ctx.fillStyle = suckerColor;
              ctx.beginPath();
              ctx.arc(px, py, Math.max(1.4, 2.3 * s), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      // Giant Curved Kraken Lateral Mantle Fins (jagged bio-spined on Stage 60 Mutated Dewa!)
      ctx.fillStyle = hit ? '#FFFFFF' : tentacleSecondary;
      ctx.strokeStyle = isMut ? '#34D399' : 'rgba(2, 6, 23, 0.55)';
      ctx.lineWidth = Math.max(1.6, 2.2 * s);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 36 * s, -24 * s);
        if (isMut) {
          // Serrated jagged eldritch crest fin
          ctx.lineTo(side * 66 * s, (-66 + wiggle * 8) * s);
          ctx.lineTo(side * 74 * s, (-42 + wiggle * 6) * s);
          ctx.lineTo(side * 112 * s, (-38 + wiggle * 10) * s);
          ctx.lineTo(side * 84 * s, (-10 + wiggle * 5) * s);
          ctx.lineTo(side * 102 * s, (8 + wiggle * 7) * s);
          ctx.lineTo(side * 48 * s, 14 * s);
        } else {
          ctx.quadraticCurveTo(side * 76 * s, (-54 + side * wiggle * 8) * s, side * 98 * s, (-32 + side * wiggle * 9) * s);
          ctx.quadraticCurveTo(side * 78 * s, -6 * s, side * 48 * s, 12 * s);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (isMut && !hit) {
          drawEldritchEye(ctx, side * 72 * s, -22 * s, Math.max(4.5, 6.2 * s), elapsed, side * 2.4 + m.phase, '#FDE047', 'rgba(232, 121, 249, 0.55)');
        }
      }

      // Boss Dewa <= 50% HP Muscular Banana Catch & Throw-Back Arm!
      if ((m.dewaCatchState ?? 'idle') !== 'idle' && (m.dewaCatchProgress ?? 0) > 0.01) {
        drawDewaCatchArm(ctx, {
          bossScale: s,
          isMutated: isMut,
          catchState: m.dewaCatchState ?? 'idle',
          side: m.dewaCatchSide ?? 1,
          progress: m.dewaCatchProgress ?? 0,
          elapsed,
        });
      }

      // BOSS DEWA Centered Face-Only Cutout (smiling -> upset on hit -> mad -> angry)
      const faceW = tierCfg.faceW;
      const faceH = tierCfg.faceH;
      const chuckleBob = dewaMood === 'smile' && squash <= 0.05 ? Math.sin(elapsed * 7) * 1.5 : 0;
      const scaleX = 1 + squash * 0.13;
      const scaleY = 1 - squash * 0.11;

      ctx.save();
      ctx.translate(jitterX, jitterY - 6 * s + chuckleBob);
      ctx.rotate(tilt);
      ctx.scale(scaleX, scaleY);

      const dewaSticker =
        dewaMood === 'angry'
          ? bossSprites.dewaAngry ?? bossSprites.dewaMad ?? bossSprites.dewaSmile
          : dewaMood === 'mad'
          ? bossSprites.dewaMad ?? bossSprites.dewaUpset ?? bossSprites.dewaSmile
          : dewaMood === 'upset'
          ? bossSprites.dewaUpset ?? bossSprites.dewaMad ?? bossSprites.dewaSmile
          : bossSprites.dewaSmile ?? bossSprites.dewaUpset;
      if (dewaSticker) {
        ctx.drawImage(dewaSticker, -faceW / 2, -faceH / 2, faceW, faceH);
      }

      // Subtle heat glow / mutated eldritch tint / white impact flash clipped cleanly to head
      if (hit || dewaMood === 'mad' || dewaMood === 'angry' || isMut) {
        ctx.save();
        traceHeadSilhouettePath(ctx, 0, 0, faceW * 0.37, faceH * 0.39);
        ctx.clip();
        if (isMut) {
          ctx.fillStyle = 'rgba(147, 51, 234, 0.14)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        if (dewaMood === 'mad' || dewaMood === 'angry') {
          ctx.fillStyle =
            dewaMood === 'angry' ? 'rgba(239, 68, 68, 0.22)' : 'rgba(249, 115, 22, 0.11)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        if (hit) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        ctx.restore();
      }

      // Mood-Specific Comic FX Overlay (sweatdrop on Upset, anger vein on Mad/Angry)
      if (dewaMood === 'upset') {
        const dropSlide = ((elapsed * 1.4) % 1) * 10;
        const dropAlpha = 1 - Math.max(0, (dropSlide - 6) / 4);
        ctx.save();
        ctx.globalAlpha = dropAlpha;
        ctx.translate(32 * s, (-28 + dropSlide) * s);
        ctx.scale(s, s);
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.quadraticCurveTo(5.5, 1, 0, 6);
        ctx.quadraticCurveTo(-5.5, 1, 0, -7);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (dewaMood === 'mad' || dewaMood === 'angry') {
        const veinPulse = 1 + Math.sin(elapsed * 16 + m.phase) * 0.2;
        ctx.save();
        ctx.translate(32 * s, -36 * s);
        ctx.scale(veinPulse * s, veinPulse * s);
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        for (let q = 0; q < 4; q++) {
          ctx.save();
          ctx.rotate((q * Math.PI) / 2 + Math.PI / 4);
          ctx.beginPath();
          ctx.moveTo(2.5, -9);
          ctx.quadraticCurveTo(3.4, -3.4, 9, -2.5);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      ctx.restore();

      // Prime Dewa Aegis Shield
      if (shielded) {
        const shieldPulse = 1 + Math.sin(elapsed * 22) * 0.04;
        ctx.save();
        ctx.scale(shieldPulse, shieldPulse);
        ctx.strokeStyle = isMut ? '#E879F9' : '#38BDF8';
        ctx.lineWidth = 4 * s;
        ctx.fillStyle = isMut ? 'rgba(232, 121, 249, 0.20)' : 'rgba(56, 189, 248, 0.18)';
        ctx.beginPath();
        ctx.arc(0, -4 * s, 74 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(0, -4 * s, 80 * s, elapsed * 3, elapsed * 3 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Individual overhead HP bar on split clones (Tier 1 & Tier 2)
      if (tier >= 1) {
        const bw = (tier === 1 ? 66 : 52) * (isMut ? 1.15 : 1);
        const barY = -faceH / 2 - 14;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
        ctx.beginPath();
        ctx.roundRect(-bw / 2 - 1, barY - 1, bw + 2, 7, 3);
        ctx.fill();
        ctx.fillStyle = isMut ? '#E879F9' : tier === 2 ? '#FB7185' : '#F97316';
        ctx.beginPath();
        ctx.roundRect(-bw / 2, barY, Math.max(3, bw * Math.max(0, ratio)), 5, 2.5);
        ctx.fill();
      }
    } else if (isGraffi) {
      // ================================================================
      // STAGE 10 GRAFFI STAR & STAGE 40 MUTATED GRAFFI STAR
      // Animated Starfish + Pop-Out Animated Human Hands Firing Iris Eye Art!
      // Unified 4-expression animation: smile -> upset on hit -> mad -> angry
      // ================================================================
      const s = m.bossScale ?? (isMut ? 1.28 : 1.0);
      const graffiMood = resolveBossMood(m);
      const charging = (m.starChargeTimer ?? 0) > 0;
      const spinAngle = m.starSpinAngle ?? -Math.PI / 2;
      const pulse = 1 + Math.sin(elapsed * (graffiMood === 'angry' || isMut ? 9.5 : 5.4)) * 0.045;
      const tremble =
        ((graffiMood === 'angry'
          ? 2.3
          : graffiMood === 'mad'
          ? 1.15
          : graffiMood === 'upset'
          ? 0.45
          : 0.1) +
          (charging ? 1.3 : 0) +
          squash * 2.2) *
        s;
      const jitterX = Math.sin(elapsed * 60 + m.phase) * tremble;
      const jitterY = Math.cos(elapsed * 49 + m.phase) * tremble * 0.7;

      // Aura behind starfish body (eldritch bio-magenta on Stage 40 Mutated!)
      const auraRadius = (charging ? 118 : isMut ? 116 : 104) * s * pulse;
      const auraGrad = ctx.createRadialGradient(0, 0, 34 * s, 0, 0, auraRadius);
      auraGrad.addColorStop(
        0,
        charging
          ? 'rgba(253, 224, 71, 0.56)'
          : isMut
          ? 'rgba(217, 70, 239, 0.56)'
          : graffiMood === 'angry'
          ? 'rgba(244, 63, 94, 0.52)'
          : 'rgba(251, 113, 133, 0.42)'
      );
      auraGrad.addColorStop(0.68, isMut ? 'rgba(136, 19, 55, 0.25)' : 'rgba(251, 191, 36, 0.06)');
      auraGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
      ctx.fill();

      // Animated 5-Point Starfish Body (plus jagged secondary mutated limbs & eldritch eyes on Stage 40!)
      const outerR = 96 * s * pulse;
      const innerR = 44 * s * pulse;
      ctx.save();
      ctx.rotate(spinAngle);

      // Eldritch Mutated Jagged Secondary Bio-Spurs jutting between the 5 main arms
      if (isMut) {
        ctx.fillStyle = hit ? '#FFFFFF' : '#4A044E';
        ctx.strokeStyle = hit ? '#FDE047' : '#34D399';
        ctx.lineWidth = 2.4;
        for (let k = 0; k < 5; k++) {
          const midA = ((k + 0.5) * Math.PI * 2) / 5;
          const spurWig = Math.sin(elapsed * 9 + k * 1.9) * 8 * s;
          const tipX = Math.cos(midA) * (outerR * 0.94 + spurWig);
          const tipY = Math.sin(midA) * (outerR * 0.94 + spurWig);
          const b1X = Math.cos(midA - 0.16) * (innerR * 0.85);
          const b1Y = Math.sin(midA - 0.16) * (innerR * 0.85);
          const b2X = Math.cos(midA + 0.16) * (innerR * 0.85);
          const b2Y = Math.sin(midA + 0.16) * (innerR * 0.85);
          ctx.beginPath();
          ctx.moveTo(b1X, b1Y);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(b2X, b2Y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      const traceStarfishPath = (oR: number, iR: number) => {
        ctx.beginPath();
        const points = 5;
        for (let k = 0; k < points; k++) {
          const tipA = (k * Math.PI * 2) / points;
          const prevValleyA = tipA - Math.PI / points;
          const nextValleyA = tipA + Math.PI / points;
          const armWiggle =
            Math.sin(elapsed * (graffiMood === 'angry' || isMut ? 8.8 : 5.2) + k * 1.4) * 5.5 * s;
          const tipX = Math.cos(tipA) * (oR + armWiggle);
          const tipY = Math.sin(tipA) * (oR + armWiggle);
          const v1X = Math.cos(prevValleyA) * iR;
          const v1Y = Math.sin(prevValleyA) * iR;
          const v2X = Math.cos(nextValleyA) * iR;
          const v2Y = Math.sin(nextValleyA) * iR;
          const c1X = Math.cos(tipA - 0.24) * (oR * 0.72);
          const c1Y = Math.sin(tipA - 0.24) * (oR * 0.72);
          const c2X = Math.cos(tipA + 0.24) * (oR * 0.72);
          const c2Y = Math.sin(tipA + 0.24) * (oR * 0.72);

          if (k === 0) {
            ctx.moveTo(v1X, v1Y);
          }
          ctx.quadraticCurveTo(c1X, c1Y, tipX, tipY);
          ctx.quadraticCurveTo(c2X, c2Y, v2X, v2Y);
        }
        ctx.closePath();
      };

      // Shadow under starfish arms
      ctx.save();
      ctx.translate(0, 5 * s);
      traceStarfishPath(outerR, innerR);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
      ctx.fill();
      ctx.restore();

      // Main starfish fill
      traceStarfishPath(outerR, innerR);
      if (hit) {
        ctx.fillStyle = '#FFFFFF';
      } else {
        const starGrad = ctx.createRadialGradient(0, 0, 18 * s, 0, 0, outerR);
        if (isMut) {
          starGrad.addColorStop(0, '#F0ABFC');
          starGrad.addColorStop(0.45, '#A21CAF');
          starGrad.addColorStop(0.8, '#881337');
          starGrad.addColorStop(1, '#3B0764');
        } else if (graffiMood === 'angry') {
          starGrad.addColorStop(0, '#FDE047');
          starGrad.addColorStop(0.45, '#F43F5E');
          starGrad.addColorStop(1, '#BE123C');
        } else if (graffiMood === 'mad') {
          starGrad.addColorStop(0, '#FCD34D');
          starGrad.addColorStop(0.5, '#FB7185');
          starGrad.addColorStop(1, '#E11D48');
        } else {
          starGrad.addColorStop(0, '#FDE68A');
          starGrad.addColorStop(0.48, '#FB7185');
          starGrad.addColorStop(1, '#F43F5E');
        }
        ctx.fillStyle = starGrad;
      }
      ctx.fill();
      ctx.lineWidth = 3.2 * Math.min(1.25, s);
      ctx.strokeStyle = hit ? '#FEF08A' : charging ? '#FEF08A' : isMut ? '#E879F9' : '#9F1239';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Arm ridges, glowing eldritch eyes (Mutated), & arm-tip charge glints
      if (!hit) {
        for (let k = 0; k < 5; k++) {
          const tipA = (k * Math.PI * 2) / 5;
          const armWiggle =
            Math.sin(elapsed * (graffiMood === 'angry' || isMut ? 8.8 : 5.2) + k * 1.4) * 5.5 * s;

          if (isMut) {
            const eyeDist = (outerR + armWiggle) * 0.66;
            drawEldritchEye(
              ctx,
              Math.cos(tipA) * eyeDist,
              Math.sin(tipA) * eyeDist,
              7.2 * s,
              elapsed,
              k * 1.7,
              k % 2 === 0 ? '#FDE047' : '#34D399',
              'rgba(232, 121, 249, 0.55)'
            );
          } else {
            for (let d = 0.56; d <= 0.84; d += 0.14) {
              const dist = (outerR + armWiggle) * d;
              ctx.fillStyle = charging ? '#FEF9C3' : 'rgba(254, 240, 138, 0.88)';
              ctx.beginPath();
              ctx.arc(
                Math.cos(tipA) * dist,
                Math.sin(tipA) * dist,
                (d > 0.78 ? 2.8 : 3.6) * s,
                0,
                Math.PI * 2
              );
              ctx.fill();
            }
          }

          if (charging) {
            const tipDist = outerR + armWiggle - 4 * s;
            const gx = Math.cos(tipA) * tipDist;
            const gy = Math.sin(tipA) * tipDist;
            ctx.save();
            ctx.translate(gx, gy);
            ctx.fillStyle = '#FEF08A';
            ctx.beginPath();
            ctx.arc(0, 0, (7 + Math.sin(elapsed * 32) * 2) * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(0, 0, 3.5 * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      ctx.restore();

      // FULL MUSCULAR WHITE-OUTLINED HUMAN ARMS CHARGING & THROWING BIG IRIS EYE ART!
      if ((m.handProgress ?? 0) > 0.01) {
        const chargeDur = isMut ? 0.62 : 0.72;
        const chargeRatio =
          m.handState === 'charging'
            ? Math.max(0, Math.min(1, 1 - (m.handTimer ?? 0) / chargeDur))
            : m.handState === 'firing'
            ? 1
            : 0;
        drawGraffiHumanHands(ctx, {
          bossScale: s,
          isMutated: isMut,
          handProgress: m.handProgress ?? 0,
          handState: m.handState ?? 'hidden',
          chargeRatio,
          fireRecoil: m.handRecoil ?? 0,
          leftThrowAnim: m.leftThrowAnim ?? 0,
          rightThrowAnim: m.rightThrowAnim ?? 0,
          elapsed,
          previewPaletteIdx: Math.floor(elapsed * 5 + (m.handVolleyIndex ?? 0) * 2) % IRIS_EYE_PALETTES.length,
          irisStamps,
        });
      }

      // Centered Face-Only Cutout Sticker in the center of the starfish (smiling -> upset -> mad -> angry)
      const faceW = 100 * s;
      const faceH = 118 * s;
      const chuckleBob = graffiMood === 'smile' && squash <= 0.05 ? Math.sin(elapsed * 7) * 1.5 : 0;
      const scaleX = 1 + squash * 0.13;
      const scaleY = 1 - squash * 0.11;

      ctx.save();
      ctx.translate(jitterX, jitterY - 2 * s + chuckleBob);
      ctx.rotate(tilt);
      ctx.scale(scaleX, scaleY);

      const graffiSticker =
        graffiMood === 'angry'
          ? bossSprites.graffiAngry ?? bossSprites.graffiMad ?? bossSprites.graffiSmile
          : graffiMood === 'mad'
          ? bossSprites.graffiMad ?? bossSprites.graffiUpset ?? bossSprites.graffiSmile
          : graffiMood === 'upset'
          ? bossSprites.graffiUpset ?? bossSprites.graffiMad ?? bossSprites.graffiSmile
          : bossSprites.graffiSmile ?? bossSprites.graffiUpset;
      if (graffiSticker) {
        ctx.drawImage(graffiSticker, -faceW / 2, -faceH / 2, faceW, faceH);
      }

      if (hit || graffiMood === 'mad' || graffiMood === 'angry' || isMut) {
        ctx.save();
        traceHeadSilhouettePath(ctx, 0, 0, faceW * 0.37, faceH * 0.39);
        ctx.clip();
        if (isMut) {
          ctx.fillStyle = 'rgba(192, 38, 211, 0.13)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        if (graffiMood === 'mad' || graffiMood === 'angry') {
          ctx.fillStyle =
            graffiMood === 'angry' ? 'rgba(244, 63, 94, 0.19)' : 'rgba(249, 115, 22, 0.10)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        if (hit) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        ctx.restore();
      }

      if (graffiMood === 'upset') {
        const dropSlide = ((elapsed * 1.4) % 1) * 10;
        const dropAlpha = 1 - Math.max(0, (dropSlide - 6) / 4);
        ctx.save();
        ctx.globalAlpha = dropAlpha;
        ctx.translate(31 * s, (-28 + dropSlide) * s);
        ctx.scale(s, s);
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.quadraticCurveTo(5.5, 1, 0, 6);
        ctx.quadraticCurveTo(-5.5, 1, 0, -7);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (graffiMood === 'mad' || graffiMood === 'angry') {
        const veinPulse = 1 + Math.sin(elapsed * 15) * 0.18;
        ctx.save();
        ctx.translate(30 * s, -32 * s);
        ctx.scale(veinPulse * s, veinPulse * s);
        ctx.strokeStyle = graffiMood === 'angry' ? '#EF4444' : '#F97316';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        for (let q = 0; q < 4; q++) {
          ctx.save();
          ctx.rotate((q * Math.PI) / 2 + Math.PI / 4);
          ctx.beginPath();
          ctx.moveTo(2.5, -8.5);
          ctx.quadraticCurveTo(3.2, -3.2, 8.5, -2.5);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      ctx.restore();
    } else {
      // ================================================================
      // STAGE 20 BOSS GIL & STAGE 50 MUTATED BOSS GIL (Octopus / Eldritch Bio-Octopus)
      // Unified 4-expression animation: smile -> upset on hit -> mad -> angry
      // ================================================================
      const s = m.bossScale ?? (isMut ? 1.28 : 1.0);
      const baseMood = getBaseBossMood(m.hp, m.maxHp);
      const activeMood = resolveBossMood(m);
      const meta = BOSS_MOOD_META[activeMood];
      const tremble = (meta.tremble + (squash > 0.1 ? 2.2 * squash : 0)) * s;
      const jitterX = tremble > 0 ? Math.sin(elapsed * 58) * tremble : 0;
      const jitterY = tremble > 0 ? Math.cos(elapsed * 47) * tremble * 0.7 : 0;

      // Fiery rage aura or eerie eldritch mutation aura
      if (isMut || activeMood === 'mad' || activeMood === 'angry') {
        const auraPulse = 1 + Math.sin(elapsed * (activeMood === 'angry' || isMut ? 14 : 8)) * 0.09;
        const auraR = (isMut ? 108 : 84) * s * auraPulse;
        const auraGrad = ctx.createRadialGradient(0, 0, 32 * s, 0, 0, auraR);
        auraGrad.addColorStop(
          0,
          isMut
            ? 'rgba(192, 38, 211, 0.56)'
            : activeMood === 'angry'
            ? 'rgba(239, 68, 68, 0.55)'
            : 'rgba(249, 115, 22, 0.35)'
        );
        auraGrad.addColorStop(0.68, isMut ? 'rgba(16, 185, 129, 0.18)' : 'rgba(239, 68, 68, 0.05)');
        auraGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Animated Sweeping Octopus Tentacles (6 standard -> 10 jagged barbed tentacles when Mutated!)
      ctx.lineCap = 'round';
      const tentacleCountHalf = isMut ? 5 : 3;
      const tentacleColor = hit ? '#FFFFFF' : isMut ? '#9333EA' : meta.tentacle;
      for (let i = -tentacleCountHalf; i <= tentacleCountHalf; i++) {
        if (i === 0) continue;
        const sx = i * (isMut ? 13 : 17) * s;
        const waveOffset = Math.sin(elapsed * meta.swaySpeed * (isMut ? 1.15 : 1) + i * 1.1) * 16 * s;
        const endX = sx * 1.28 - waveOffset * 0.65;
        const endY = (isMut ? 76 : 66) * s + Math.abs(i) * (isMut ? 3.5 : 0) * s;
        const ctrlX = sx + waveOffset;
        const ctrlY = 48 * s;

        ctx.strokeStyle = isMut ? 'rgba(12, 2, 24, 0.8)' : 'rgba(2, 6, 23, 0.45)';
        ctx.lineWidth = (isMut ? 12 : 11.5) * s;
        ctx.beginPath();
        ctx.moveTo(sx, 18 * s);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.stroke();

        ctx.strokeStyle = tentacleColor;
        ctx.lineWidth = 8.5 * s;
        ctx.beginPath();
        ctx.moveTo(sx, 18 * s);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.stroke();

        // Jagged bone spikes & glowing eldritch eyes on Mutated Boss Gil's tentacles!
        if (isMut && !hit) {
          const midX = 0.25 * sx + 0.5 * ctrlX + 0.25 * endX;
          const midY = 0.25 * (18 * s) + 0.5 * ctrlY + 0.25 * endY;
          if (Math.abs(i) % 2 === 1) {
            const side = Math.sign(i);
            ctx.fillStyle = '#34D399';
            ctx.beginPath();
            ctx.moveTo(midX, midY - 3 * s);
            ctx.lineTo(midX + side * 12 * s, midY - 6 * s);
            ctx.lineTo(midX + side * 2 * s, midY + 4 * s);
            ctx.closePath();
            ctx.fill();
            drawEldritchEye(ctx, midX, midY, 4.6 * s, elapsed, i * 1.6, '#FDE047', 'rgba(232, 121, 249, 0.5)');
          }
        }
      }

      // Side Octopus Crest Fins behind head (jagged horned eldritch crests when Mutated!)
      ctx.fillStyle = tentacleColor;
      ctx.strokeStyle = isMut ? '#34D399' : 'rgba(2, 6, 23, 0.4)';
      ctx.lineWidth = isMut ? 2.2 : 1.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 36 * s, -12 * s);
        if (isMut) {
          ctx.lineTo(side * 72 * s, (-52 + wiggle * 6) * s);
          ctx.lineTo(side * 66 * s, (-24 + wiggle * 5) * s);
          ctx.lineTo(side * 98 * s, (-18 + wiggle * 8) * s);
          ctx.lineTo(side * 72 * s, (4 + wiggle * 5) * s);
          ctx.lineTo(side * 48 * s, 14 * s);
        } else {
          ctx.lineTo(side * 74 * s, (-26 + side * wiggle * 6) * s);
          ctx.lineTo(side * 48 * s, 12 * s);
        }
        ctx.closePath();
        ctx.fill();
        if (isMut) {
          ctx.stroke();
          if (!hit) {
            drawEldritchEye(ctx, side * 64 * s, -14 * s, 5.8 * s, elapsed, side * 2.1, '#34D399', 'rgba(52, 211, 153, 0.5)');
          }
        }
      }

      // Centered Face-Only Cutout replacing the octopus head
      const feastState = m.gilFeastState ?? 'idle';
      const isFeasting = feastState !== 'idle';
      const isEatingBananas = feastState === 'eating';
      const chompPhase = m.gilChompPhase ?? 0;

      // During catching/emerging/retracting, draw muscular arms behind head cutout so shoulders blend cleanly
      if (isFeasting && !isEatingBananas) {
        drawGilFeastArms(ctx, {
          bossScale: s,
          isMutated: isMut,
          feastState,
          feastProgress: m.gilFeastProgress ?? 0,
          chompPhase,
          bananasCaught: m.gilBananasCaught ?? 0,
          elapsed,
        });
      }

      // While eating bananas, force Boss Gil's hilarious UPSET expression with funny chewing squash!
      const displayedMood: BossMood = isEatingBananas ? 'upset' : activeMood;
      const chompSquash = isEatingBananas ? Math.sin(chompPhase * 11) * 0.13 : 0;
      const chompTilt = isEatingBananas ? Math.sin(chompPhase * 5.5) * 0.11 : 0;
      const faceW = 102 * s;
      const faceH = 120 * s;
      const chuckleBob =
        !isFeasting && baseMood === 'smile' && squash <= 0.05 ? Math.sin(elapsed * 7) * 1.5 : 0;
      const scaleX = 1 + squash * 0.13 + chompSquash;
      const scaleY = 1 - squash * 0.11 - chompSquash * 0.85;

      ctx.save();
      ctx.translate(jitterX, jitterY - 4 * s + chuckleBob);
      ctx.rotate(tilt + chompTilt);
      ctx.scale(scaleX, scaleY);

      const sprite = bossSprites[displayedMood] ?? bossSprites.fallback;
      if (sprite) {
        ctx.drawImage(sprite, -faceW / 2, -faceH / 2, faceW, faceH);
      }

      if (hit || displayedMood === 'mad' || displayedMood === 'angry' || isMut) {
        ctx.save();
        traceHeadSilhouettePath(ctx, 0, 0, faceW * 0.37, faceH * 0.39);
        ctx.clip();
        if (isMut) {
          ctx.fillStyle = 'rgba(147, 51, 234, 0.14)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        if (displayedMood === 'mad' || displayedMood === 'angry') {
          ctx.fillStyle =
            displayedMood === 'angry' ? 'rgba(239, 68, 68, 0.20)' : 'rgba(249, 115, 22, 0.11)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        if (hit) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.44)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        ctx.restore();
      }

      if (displayedMood === 'upset') {
        const dropSlide = ((elapsed * 1.4) % 1) * 10;
        const dropAlpha = 1 - Math.max(0, (dropSlide - 6) / 4);
        ctx.save();
        ctx.globalAlpha = dropAlpha;
        ctx.translate(31 * s, (-28 + dropSlide) * s);
        ctx.scale(s, s);
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.quadraticCurveTo(5.5, 1, 0, 6);
        ctx.quadraticCurveTo(-5.5, 1, 0, -7);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (displayedMood === 'mad' || displayedMood === 'angry') {
        const veinPulse = 1 + Math.sin(elapsed * 14) * 0.18;
        ctx.save();
        ctx.translate(29 * s, -31 * s);
        ctx.scale(veinPulse * s, veinPulse * s);
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        for (let q = 0; q < 4; q++) {
          ctx.save();
          ctx.rotate((q * Math.PI) / 2 + Math.PI / 4);
          ctx.beginPath();
          ctx.moveTo(2.5, -8.5);
          ctx.quadraticCurveTo(3.2, -3.2, 8.5, -2.5);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      if (isEatingBananas) {
        drawGilChewingOverlay(ctx, s, chompPhase, elapsed);
      }

      ctx.restore();

      // During eating, draw muscular arms IN FRONT so his fists visually stuff peeled bananas into his mouth!
      if (isEatingBananas) {
        drawGilFeastArms(ctx, {
          bossScale: s,
          isMutated: isMut,
          feastState,
          feastProgress: m.gilFeastProgress ?? 1,
          chompPhase,
          bananasCaught: m.gilBananasCaught ?? 0,
          elapsed,
        });
      }
    }
  }

  if (m.kind !== 'boss' && m.maxHp > 1 && m.hp < m.maxHp) {
    const bw = 32;
    const ratio = Math.max(0, m.hp / m.maxHp);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(-bw / 2, -m.radius - 11, bw, 4);
    ctx.fillStyle = m.mutatedTint ? '#E879F9' : '#FACC15';
    ctx.fillRect(-bw / 2, -m.radius - 11, bw * ratio, 4);
  }

  ctx.restore();
}

function drawInkHazard(
  ctx: CanvasRenderingContext2D,
  h: InkHazard,
  irisStamps: HTMLCanvasElement[]
): void {
  if (h.variant === 'enemy_banana') {
    drawEnemyBananaHazard(
      ctx,
      h.x,
      h.y,
      h.vx,
      h.vy,
      h.radius,
      h.angle ?? h.pulse * 14,
      h.pulse
    );
    return;
  }

  if (h.variant === 'iris') {
    drawIrisEyeProjectile(
      ctx,
      h.x,
      h.y,
      h.vx,
      h.vy,
      h.radius,
      h.pulse,
      h.angle ?? h.pulse * 2.5,
      h.irisPaletteIndex ?? 0,
      irisStamps,
      h.hp,
      h.maxHp,
      h.hitFlashTimer ?? 0
    );
    return;
  }

  if (h.variant === 'star') {
    // Spinning 5-point golden-coral shooting star with luminous comet tail!
    const speed = Math.hypot(h.vx, h.vy) || 1;
    const ux = h.vx / speed;
    const uy = h.vy / speed;
    const tailLen = 28;

    ctx.save();
    const tailGrad = ctx.createLinearGradient(
      h.x,
      h.y,
      h.x - ux * tailLen,
      h.y - uy * tailLen
    );
    tailGrad.addColorStop(0, 'rgba(253, 224, 71, 0.85)');
    tailGrad.addColorStop(0.55, 'rgba(251, 113, 133, 0.45)');
    tailGrad.addColorStop(1, 'rgba(251, 113, 133, 0)');
    ctx.strokeStyle = tailGrad;
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(h.x, h.y);
    ctx.lineTo(h.x - ux * tailLen, h.y - uy * tailLen);
    ctx.stroke();

    const pulse = 1 + Math.sin(h.pulse * 12) * 0.1;
    ctx.translate(h.x, h.y);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 0, (h.radius + 5) * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(h.angle ?? h.pulse * 7);
    ctx.scale(pulse, pulse);
    const outerR = h.radius + 2.5;
    const innerR = outerR * 0.44;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? outerR : innerR;
      const a = (k * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#FDE047';
    ctx.fill();
    ctx.lineWidth = 1.9;
    ctx.strokeStyle = '#F43F5E';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  if (h.variant === 'spit') {
    const pulse = 1 + Math.sin(h.pulse * 12) * 0.12;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(52, 211, 153, 0.36)';
    ctx.beginPath();
    ctx.arc(0, 0, h.radius + 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#065F46';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D1FAE5';
    ctx.beginPath();
    ctx.arc(-2, -2, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const pulse = 1 + Math.sin(h.pulse * 10) * 0.12;
  const isKraken = h.variant === 'kraken';
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.scale(pulse, pulse);

  ctx.fillStyle = isKraken ? 'rgba(244, 63, 94, 0.42)' : 'rgba(192, 132, 252, 0.38)';
  ctx.beginPath();
  ctx.arc(0, 0, h.radius + 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isKraken ? '#4C0519' : '#3B0764';
  ctx.strokeStyle = isKraken ? '#FB7185' : '#E879F9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isKraken ? '#FDE047' : '#F5D0FE';
  ctx.beginPath();
  ctx.arc(-2.5, -2.5, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.shape === 'ring') {
      const progress = 1 - alpha;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.5 * alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.6 + progress * 1.9), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shape === 'peel') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-p.size, -p.size * 0.4);
      ctx.quadraticCurveTo(0, -p.size * 0.9, p.size, p.size * 0.4);
      ctx.quadraticCurveTo(0, 0, -p.size, -p.size * 0.4);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha + 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBossBar(ctx: CanvasRenderingContext2D, bosses: SeaMonster[], arenaW: number): void {
  if (bosses.length === 0) return;
  const primary = bosses[0];
  const isDewa = primary.bossId === 'dewa';
  const isGraffi = primary.bossId === 'graffi';
  const isMut = Boolean(primary.isMutated);
  const barW = Math.min(isMut ? 480 : isDewa ? 450 : isGraffi ? 420 : 390, arenaW - 64);
  const barH = 10;
  const bx = (arenaW - barW) / 2;
  const by = 22;

  const totalHp = bosses.reduce((sum, b) => sum + Math.max(0, b.hp), 0);
  const totalMaxHp = bosses.reduce((sum, b) => sum + b.maxHp, 0);
  const ratio = totalMaxHp > 0 ? Math.max(0, totalHp / totalMaxHp) : 0;

  const primaryMood = resolveBossMood(primary);
  const moodMeta = BOSS_MOOD_META[primaryMood];

  let title = isMut ? 'MUTATED BOSS GIL' : 'BOSS GIL';
  let subLabel = moodMeta.label;
  let subColor = moodMeta.labelColor;
  let strokeColor = isMut ? '#E879F9' : moodMeta.rimColor;
  let gradStart = isMut ? '#A21CAF' : moodMeta.tentacle;
  let gradEnd = isMut ? '#34D399' : moodMeta.rimColor;

  if (isDewa) {
    const anyShielded = bosses.some((b) => (b.shieldActiveTimer ?? 0) > 0);
    const anySpecial = bosses.some((b) => (b.specialChargeTimer ?? 0) > 0);
    const anyCounter = bosses.some((b) => (b.dewaCatchState ?? 'idle') !== 'idle');
    const maxTier = Math.max(...bosses.map((b) => b.splitTier ?? 0));
    title = isMut ? 'MUTATED BOSS DEWA' : 'BOSS DEWA · KRAKEN';
    subLabel = anyCounter
      ? 'BANANA COUNTER!'
      : anySpecial
      ? 'MAELSTROM!'
      : anyShielded
      ? 'SHIELDED'
      : maxTier === 0
      ? moodMeta.label
      : maxTier === 1
      ? `SPLIT ×${bosses.length} · ${moodMeta.label}`
      : `SWARM ×${bosses.length}`;
    subColor = anyCounter
      ? '#FDA4AF'
      : anySpecial
      ? '#FDE047'
      : anyShielded
      ? '#38BDF8'
      : moodMeta.labelColor;
    strokeColor = anyCounter
      ? '#FB7185'
      : anySpecial
      ? '#FACC15'
      : anyShielded
      ? '#38BDF8'
      : isMut
      ? '#E879F9'
      : moodMeta.rimColor;
    gradStart = isMut ? '#7E22CE' : maxTier === 2 ? '#E11D48' : maxTier === 1 ? '#EA580C' : '#0284C7';
    gradEnd = isMut ? '#FB7185' : maxTier === 2 ? '#FACC15' : '#F43F5E';
  } else if (isGraffi) {
    const chargingSpecial = (primary.specialChargeTimer ?? 0) > 0;
    const handActive = primary.handState === 'charging' || primary.handState === 'firing';
    title = isMut ? 'MUTATED GRAFFI STAR' : 'GRAFFI STAR';
    subLabel = handActive
      ? 'IRIS BARRAGE!'
      : chargingSpecial
      ? 'STARFALL!'
      : moodMeta.label;
    subColor = handActive ? '#67E8F9' : chargingSpecial ? '#FEF08A' : moodMeta.labelColor;
    strokeColor = handActive ? '#38BDF8' : chargingSpecial ? '#FEF08A' : isMut ? '#E879F9' : moodMeta.rimColor;
    gradStart = isMut ? '#A21CAF' : '#F43F5E';
    gradEnd = isMut ? '#FDE047' : '#FDE047';
  } else {
    const feasting = (primary.gilFeastState ?? 'idle') !== 'idle';
    const chargingSpecial = (primary.specialChargeTimer ?? 0) > 0;
    subLabel = feasting
      ? 'BANANA FEAST! (+50% HP)'
      : chargingSpecial
      ? 'INK TSUNAMI!'
      : moodMeta.label;
    subColor = feasting ? '#6EE7B7' : chargingSpecial ? '#F0ABFC' : moodMeta.labelColor;
    strokeColor = feasting ? '#34D399' : chargingSpecial ? '#E879F9' : isMut ? '#34D399' : moodMeta.rimColor;
    if (feasting) {
      gradStart = '#10B981';
      gradEnd = '#FACC15';
    }
  }

  ctx.save();
  ctx.fillStyle = 'rgba(7, 23, 40, 0.90)';
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = isMut ? 1.8 : 1.4;
  ctx.beginPath();
  ctx.roundRect(bx - 12, by - 12, barW + 24, 34, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isMut ? '#F5D0FE' : '#F8FAFC';
  ctx.font = '800 11px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, bx, by - 1);
  const titleWidth = ctx.measureText(title).width;

  ctx.fillStyle = subColor;
  ctx.font = '700 10px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(`·  ${subLabel}`, bx + titleWidth + 8, by - 1);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${totalHp} / ${totalMaxHp} HP`, bx + barW, by - 1);

  ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
  ctx.beginPath();
  ctx.roundRect(bx, by + 5, barW, barH, 4);
  ctx.fill();

  const fillGrad = ctx.createLinearGradient(bx, 0, bx + barW, 0);
  fillGrad.addColorStop(0, gradStart);
  fillGrad.addColorStop(1, gradEnd);
  ctx.fillStyle = fillGrad;
  if (ratio > 0) {
    ctx.beginPath();
    ctx.roundRect(bx, by + 5, Math.max(6, barW * ratio), barH, 4);
    ctx.fill();
  }
  ctx.restore();
}

function renderArena(
  ctx: CanvasRenderingContext2D,
  sim: SimState,
  bossSprites: BossSpriteSet,
  irisStamps: HTMLCanvasElement[]
): void {
  const { arenaW: w, arenaH: h } = sim;
  ctx.save();

  if (sim.shakeTime > 0) {
    const mag = 4.5 * (sim.shakeTime / 0.22);
    ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
  }

  drawOceanOverlay(ctx, w, h, sim.elapsed);

  // Subtle eldritch deep-ocean violet atmosphere wash on Mutated Stages 31..60
  if (sim.wave > 30) {
    const mutGrad = ctx.createRadialGradient(w / 2, h * 0.25, 40, w / 2, h * 0.5, Math.max(w, h) * 0.72);
    mutGrad.addColorStop(0, 'rgba(126, 34, 206, 0.14)');
    mutGrad.addColorStop(1, 'rgba(15, 2, 26, 0.24)');
    ctx.fillStyle = mutGrad;
    ctx.fillRect(0, 0, w, h);
  }

  // Boss Special Move Telegraph: highlights the tight dodgeable safe corridor before the bullet wall drops
  for (const m of sim.monsters) {
    if (m.kind !== 'boss' || (m.specialChargeTimer ?? 0) <= 0) continue;
    const gapX = m.specialGapX ?? w / 2;
    const gapW = m.specialGapWidth ?? 110;
    const leftEdge = Math.max(0, gapX - gapW / 2);
    const rightEdge = Math.min(w, gapX + gapW / 2);
    const pulse = 0.55 + Math.sin(sim.elapsed * 28) * 0.3;
    const dangerTint =
      m.bossId === 'graffi'
        ? `rgba(251, 191, 36, ${0.14 * pulse})`
        : m.bossId === 'gil'
        ? `rgba(192, 132, 252, ${0.16 * pulse})`
        : `rgba(244, 63, 94, ${0.16 * pulse})`;
    const lineColor =
      m.bossId === 'graffi' ? '#FDE047' : m.bossId === 'gil' ? '#E879F9' : '#FB7185';

    ctx.save();
    ctx.fillStyle = dangerTint;
    if (leftEdge > 0) ctx.fillRect(0, m.y + 18, leftEdge, h - (m.y + 18));
    if (rightEdge < w) ctx.fillRect(rightEdge, m.y + 18, w - rightEdge, h - (m.y + 18));

    ctx.strokeStyle = `rgba(52, 211, 153, ${0.65 * pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(leftEdge, m.y + 24);
    ctx.lineTo(leftEdge, h - 18);
    ctx.moveTo(rightEdge, m.y + 24);
    ctx.lineTo(rightEdge, h - 18);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = lineColor;
    ctx.globalAlpha = 0.78 * pulse;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius + 22 + Math.sin(sim.elapsed * 32) * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawLaserBeams(ctx, sim.lasers);

  for (const sw of sim.flashShockwaves) {
    const progress = 1 - Math.max(0, sw.life / sw.maxLife);
    drawFlashShockwave(ctx, sw.x, sw.y, sw.maxRadius, progress);
  }

  for (const drop of sim.powerUps) {
    drawPowerUpDrop(ctx, drop, sim.elapsed);
  }

  for (const hz of sim.hazards) {
    drawInkHazard(ctx, hz, irisStamps);
  }

  for (const b of sim.bananas) {
    drawBananaProjectile(ctx, b);
  }

  // Render target-lock reticles on monsters tracked by active Homing Torpedoes
  const lockedIds = new Set<number>();
  for (const sp of sim.specialProjectiles) {
    if (sp.kind === 'torpedo' && typeof sp.targetId === 'number') {
      lockedIds.add(sp.targetId);
    }
  }

  for (const m of sim.monsters) {
    drawSeaMonster(ctx, m, sim.elapsed, bossSprites, irisStamps);
    if ((m.slowTimer ?? 0) > 0 && m.kind !== 'boss') {
      // Subtle dazzled camera-flash golden halo around slowed sea monsters
      ctx.save();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius + 6, sim.elapsed * 5, sim.elapsed * 5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    if (lockedIds.has(m.id)) {
      drawTorpedoLockReticle(ctx, m.x, m.y, m.radius, sim.elapsed);
    }
  }

  for (const sp of sim.specialProjectiles) {
    if (sp.kind === 'nikon') {
      drawNikonCameraProjectile(ctx, sp.x, sp.y, sp.vx, sp.vy, sp.angle, sp.scale, sim.elapsed);
    } else if (sp.kind === 'flash') {
      drawFlashCannonShell(ctx, sp.x, sp.y, sp.vx, sp.vy, sp.radius, sim.elapsed);
    } else if (sp.kind === 'torpedo') {
      drawHomingTorpedoProjectile(ctx, sp.x, sp.y, sp.vx, sp.vy, sim.elapsed);
    }
  }

  drawCruiseShip(ctx, sim);
  drawParticles(ctx, sim.particles);

  // Floating score popups
  ctx.textAlign = 'center';
  ctx.font = '800 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  for (const pop of sim.popups) {
    const alpha = Math.max(0, pop.life / pop.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#020617';
    ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  // Boss HP Bar
  const activeBosses = sim.monsters.filter((m) => m.kind === 'boss');
  if (activeBosses.length > 0) {
    drawBossBar(ctx, activeBosses, w);
  }

  // Quiet auto-save confirmation indicator in top-right of canvas
  if (sim.saveToastTimer > 0 && sim.status === 'PLAYING') {
    const a = Math.min(1, sim.saveToastTimer / 0.35);
    ctx.save();
    ctx.globalAlpha = a * 0.9;
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#6EE7B7';
    ctx.fillText(`STAGE ${sim.wave} SAVED`, w - 16, 22);
    ctx.restore();
  }

  // Brief Wave Announcement Banner (non-blocking)
  if (sim.waveBannerTimer > 0 && sim.status === 'PLAYING') {
    const fade = Math.min(1, sim.waveBannerTimer / 0.35);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = sim.wave > 30 ? 'rgba(26, 8, 42, 0.78)' : 'rgba(6, 20, 36, 0.72)';
    ctx.fillRect(0, h * 0.42 - 22, w, 44);
    ctx.fillStyle = sim.wave > 30 ? '#F0ABFC' : '#FACC15';
    ctx.font = '800 18px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sim.waveBannerText, w / 2, h * 0.42 + 6);
    ctx.restore();
  }

  // Damage red edge flash
  if (sim.damageFlash > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(239, 68, 68, ${Math.min(0.85, sim.damageFlash * 2.4)})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// REACT FULL-WINDOW BLURRED OVERLAY COMPONENT (NO POPUP BOX)
// ============================================================================

export const BananaBroadsideModal: React.FC<BananaBroadsideModalProps> = ({
  open,
  palette,
  onClose,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<SimState | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const bossSpritesRef = useRef<BossSpriteSet>({
    smile: null,
    upset: null,
    mad: null,
    angry: null,
    graffiSmile: null,
    graffiUpset: null,
    graffiMad: null,
    graffiAngry: null,
    dewaSmile: null,
    dewaUpset: null,
    dewaMad: null,
    dewaAngry: null,
    fallback: null,
  });
  const irisStampsRef = useRef<HTMLCanvasElement[]>([]);
  const [savedRun, setSavedRun] = useState<BananaSaveSnapshot | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    score: 0,
    bestScore: readBestScore(),
    wave: 1,
    hull: MAX_HULL,
    maxHull: MAX_HULL,
    loadout: { ...DEFAULT_LOADOUT },
    status: 'PLAYING',
    isNewBest: false,
    monstersDefeated: 0,
    hullBonus: 0,
  }));

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTimeRef.current = 0;
  }, []);

  const syncHudFromSim = useCallback((sim: SimState) => {
    setHud((prev) => {
      if (
        prev.score === sim.score &&
        prev.bestScore === sim.bestScore &&
        prev.wave === sim.wave &&
        prev.hull === sim.hull &&
        prev.loadout.spreadLevel === sim.ship.loadout.spreadLevel &&
        prev.loadout.specialWeapon === sim.ship.loadout.specialWeapon &&
        prev.loadout.specialLevel === sim.ship.loadout.specialLevel &&
        prev.status === sim.status &&
        prev.isNewBest === sim.isNewBest &&
        prev.monstersDefeated === sim.monstersDefeated &&
        prev.hullBonus === sim.hullBonus
      ) {
        return prev;
      }
      return {
        score: sim.score,
        bestScore: sim.bestScore,
        wave: sim.wave,
        hull: sim.hull,
        maxHull: sim.maxHull,
        loadout: { ...sim.ship.loadout },
        status: sim.status,
        isNewBest: sim.isNewBest,
        monstersDefeated: sim.monstersDefeated,
        hullBonus: sim.hullBonus,
      };
    });
  }, []);

  const clearInputs = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    sim.input.left = false;
    sim.input.right = false;
    sim.input.up = false;
    sim.input.down = false;
    sim.input.spaceFire = false;
    sim.input.pointerFire = false;
  }, []);

  const measureStage = useCallback((): { w: number; h: number } => {
    const stage = stageRef.current;
    if (!stage) return { w: DEFAULT_W, h: DEFAULT_H };
    const rect = stage.getBoundingClientRect();
    return {
      w: Math.max(420, Math.round(rect.width || DEFAULT_W)),
      h: Math.max(320, Math.round(rect.height || DEFAULT_H)),
    };
  }, []);

  const drawCurrentFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const sim = simRef.current;
    if (!canvas || !sim) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(sim.arenaW * dpr);
    const targetH = Math.round(sim.arenaH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    if (irisStampsRef.current.length === 0) {
      irisStampsRef.current = createIrisEyeStamps();
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderArena(ctx, sim, bossSpritesRef.current, irisStampsRef.current);
  }, []);

  const awardPoints = useCallback((sim: SimState, pts: number) => {
    sim.score += pts;
    if (sim.score > sim.bestScore) {
      sim.bestScore = sim.score;
      sim.isNewBest = true;
      writeBestScore(sim.bestScore);
    }
  }, []);

  const damageHull = useCallback((sim: SimState, amount: number, grantInvuln: boolean) => {
    if (sim.status !== 'PLAYING') return;
    sim.hull = Math.max(0, sim.hull - amount);
    sim.shakeTime = 0.22;
    sim.damageFlash = 0.32;
    if (grantInvuln) {
      sim.ship.invulnTimer = 0.78;
    }

    // Active stacked weapon power-ups last until hull damage
    const weaponRes = resolveLoadoutOnHullDamage(sim.ship.loadout);
    sim.ship.loadout = weaponRes.nextLoadout;

    addBurstParticles(sim, sim.ship.x, sim.ship.y, 12, ['#F87171', '#FCA5A5', '#E0F2FE'], 'circle', 0.9);
    addSplashRing(sim, sim.ship.x, sim.ship.y, '#EF4444', 24);
    addPopup(sim, sim.ship.x, sim.ship.y - 34, '-1 HULL', '#FCA5A5');
    if (weaponRes.lostWeapon) {
      addBurstParticles(sim, sim.ship.x, sim.ship.y - 16, 10, ['#FACC15', '#38BDF8', '#FFFFFF'], 'circle', 1.1);
      addPopup(sim, sim.ship.x, sim.ship.y - 54, 'WEAPONS LOST', '#FDE047');
    }

    if (sim.hull <= 0) {
      sim.status = 'GAME_OVER';
      sim.input.left = false;
      sim.input.right = false;
      sim.input.up = false;
      sim.input.down = false;
      sim.input.spaceFire = false;
      sim.input.pointerFire = false;
      clearSavedVoyage();
      setSavedRun(null);
    }
  }, []);

  const applyMonsterHit = useCallback(
    (
      sim: SimState,
      m: SeaMonster,
      monsterIndex: number,
      dmg: number,
      hitX: number,
      hitY: number,
      pendingSpawns: SeaMonster[]
    ): boolean => {
      if ((m.splitInvuln ?? 0) > 0) {
        return false;
      }

      if (m.kind === 'boss' && m.bossId === 'dewa' && (m.shieldActiveTimer ?? 0) > 0) {
        addBurstParticles(sim, hitX, hitY, 6, ['#38BDF8', '#BAE6FD', '#FFFFFF'], 'circle', 0.9);
        addPopup(sim, hitX, hitY - 10, 'BLOCKED', '#7DD3FC');
        return false;
      }

      // Boss Gil is temporarily immune while catching & eating bananas during his one-time 20% Feast!
      if (m.kind === 'boss' && m.bossId === 'gil' && (m.gilFeastState ?? 'idle') !== 'idle') {
        addBurstParticles(sim, hitX, hitY, 6, ['#FACC15', '#34D399', '#FFFFFF'], 'peel', 0.85);
        addPopup(sim, hitX, hitY - 10, 'BUSY EATING!', '#6EE7B7');
        return false;
      }

      m.hp -= dmg;
      m.hitFlash = 0.09;
      if (m.kind === 'boss') {
        m.grimaceTimer = 0.22;
        m.hitSquash = 1.0;
        m.hitTilt = Math.max(-0.22, Math.min(0.22, ((m.x - hitX) / Math.max(30, m.radius)) * 0.22));
      }
      addBurstParticles(sim, hitX, hitY, 6, ['#FACC15', '#FEF08A', '#E0F2FE'], 'peel', 0.8);

      // Boss Gil One-Time 20% HP Super Power: grow muscular arms, catch & eat bananas, heal +50% max HP!
      if (
        m.kind === 'boss' &&
        m.bossId === 'gil' &&
        !m.gilFeastUsed &&
        shouldTriggerGilBananaFeast(Math.max(1, m.hp), m.maxHp, Boolean(m.gilFeastUsed))
      ) {
        m.hp = Math.max(1, m.hp);
        m.gilFeastUsed = true;
        m.gilFeastState = 'emerging';
        m.gilFeastProgress = 0;
        m.gilFeastTimer = 0.36;
        m.gilBananasCaught = 0;
        m.gilHealRemaining = getGilFeastHealAmount(m.maxHp);
        m.gilChompPhase = 0;
        m.gilPeelTimer = 0;
        m.specialChargeTimer = 0;
        m.specialSecondWaveTimer = 0;
        sim.shakeTime = 0.2;
        addSplashRing(sim, m.x, m.y, '#34D399', 64);
        addSplashRing(sim, m.x, m.y, '#FACC15', 42);
        addPopup(sim, m.x, m.y - m.radius - 16, 'HUNGRY!! BANANA FEAST!', '#6EE7B7');
        return false;
      }

      if (m.hp > 0) {
        return false;
      }

      sim.monsters.splice(monsterIndex, 1);
      sim.monstersDefeated += 1;
      awardPoints(sim, m.points);

      if (m.kind === 'boss') {
        const isMut = Boolean(m.isMutated);
        if (m.bossId === 'dewa') {
          const tier: DewaSplitTier = m.splitTier ?? 0;
          const children = getDewaSplitChildren({
            x: m.x,
            y: m.y,
            splitTier: tier,
            arenaW: sim.arenaW,
            arenaH: sim.arenaH,
            isMutated: isMut,
          });

          if (children.length > 0) {
            // Boss Dewa splits into 2 smaller Krakens!
            sim.shakeTime = 0.24;
            addBurstParticles(
              sim,
              m.x,
              m.y,
              28,
              isMut
                ? ['#E879F9', '#FB7185', '#34D399', '#FFFFFF']
                : ['#38BDF8', '#FB7185', '#FACC15', '#FFFFFF'],
              'peel',
              1.38
            );
            addSplashRing(sim, m.x, m.y, isMut ? '#E879F9' : '#38BDF8', 48);
            addSplashRing(sim, m.x, m.y, '#FACC15', 30);
            addPopup(sim, m.x, m.y - 18, isMut ? 'MUTATED SPLIT! ×2' : 'KRAKEN SPLIT! ×2', '#FDE047');
            addPopup(sim, m.x, m.y + 8, `+${m.points}`, '#7DD3FC');

            for (const childSpec of children) {
              pendingSpawns.push(createDewaCloneMonster(sim, childSpec));
            }
            trySpawnPowerUp(sim, m.x, m.y, 'boss_split');
            return true;
          }

          // Tier 2 mini Dewa defeated! Stage clears when ALL Boss Dewa clones are eliminated
          addBurstParticles(
            sim,
            m.x,
            m.y,
            34,
            isMut
              ? ['#E879F9', '#FB7185', '#34D399', '#FACC15']
              : ['#FACC15', '#FB7185', '#38BDF8', '#FFFFFF'],
            'peel',
            1.45
          );
          addSplashRing(sim, m.x, m.y, '#FACC15', 38);
          addPopup(sim, m.x, m.y - 12, `+${m.points}`, '#FACC15');

          const anyBossLeft =
            sim.monsters.some((other) => other.kind === 'boss') ||
            pendingSpawns.some((other) => other.kind === 'boss');

          if (!anyBossLeft) {
            sim.monsters = [];
            sim.pendingReinforcements = [];
            sim.hazards = [];
            addBurstParticles(
              sim,
              m.x,
              m.y,
              54,
              isMut
                ? ['#E879F9', '#FACC15', '#34D399', '#FB7185', '#FFFFFF']
                : ['#FACC15', '#FEF08A', '#38BDF8', '#FB7185', '#FFFFFF'],
              'circle',
              1.75
            );
            addSplashRing(sim, m.x, m.y, isMut ? '#E879F9' : '#38BDF8', 60);
            if (sim.wave >= MAX_WAVES) {
              clearSavedVoyage();
              setSavedRun(null);
              sim.victoryDelay = 0.85;
            } else {
              addPopup(sim, m.x, m.y + 16, 'BOSS DEWA DEFEATED!', '#38BDF8');
              trySpawnPowerUp(sim, m.x, m.y, 'boss_defeat');
              sim.waveClearDelay = -0.35;
            }
          } else {
            trySpawnPowerUp(sim, m.x, m.y, 'boss_defeat');
          }
          return true;
        }

        if (m.bossId === 'graffi') {
          sim.monsters = [];
          sim.pendingReinforcements = [];
          sim.hazards = [];
          addBurstParticles(
            sim,
            m.x,
            m.y,
            48,
            isMut
              ? ['#E879F9', '#FDE047', '#38BDF8', '#FB7185', '#FFFFFF']
              : ['#FDE047', '#FB7185', '#F43F5E', '#FEF08A', '#FFFFFF'],
            'peel',
            1.65
          );
          addBurstParticles(
            sim,
            m.x,
            m.y,
            30,
            ['#67E8F9', '#FACC15', '#FDA4AF'],
            'circle',
            1.45
          );
          addSplashRing(sim, m.x, m.y, '#FDE047', 58);
          addSplashRing(sim, m.x, m.y, isMut ? '#E879F9' : '#FB7185', 36);
          addPopup(sim, m.x, m.y - 16, `+${m.points}`, '#FACC15');
          addPopup(
            sim,
            m.x,
            m.y + 14,
            isMut ? 'MUTATED GRAFFI STAR DEFEATED!' : 'GRAFFI STAR DEFEATED!',
            '#FDE047'
          );
          trySpawnPowerUp(sim, m.x, m.y, 'boss_defeat');
          sim.waveClearDelay = -0.35;
          return true;
        }

        // Boss Gil / Mutated Boss Gil defeated
        sim.monsters = [];
        sim.pendingReinforcements = [];
        sim.hazards = [];
        addBurstParticles(
          sim,
          m.x,
          m.y,
          46,
          isMut
            ? ['#E879F9', '#34D399', '#FACC15', '#FFFFFF']
            : ['#FACC15', '#FEF08A', '#C084FC', '#38BDF8', '#FFFFFF'],
          'peel',
          1.6
        );
        addBurstParticles(
          sim,
          m.x,
          m.y,
          28,
          ['#BAE6FD', '#FDE047', '#F472B6'],
          'circle',
          1.4
        );
        addSplashRing(sim, m.x, m.y, '#FACC15', 54);
        addSplashRing(sim, m.x, m.y, isMut ? '#34D399' : '#38BDF8', 34);
        addPopup(sim, m.x, m.y - 16, `+${m.points}`, '#FACC15');
        addPopup(
          sim,
          m.x,
          m.y + 14,
          isMut ? 'MUTATED BOSS GIL DEFEATED!' : 'BOSS GIL DEFEATED!',
          '#34D399'
        );
        trySpawnPowerUp(sim, m.x, m.y, 'boss_defeat');
        sim.waveClearDelay = -0.35;
        return true;
      }

      // Regular sea monster defeated
      const burstPalette =
        m.kind === 'crab'
          ? ['#FB923C', '#FACC15', '#BAE6FD']
          : m.kind === 'angler'
          ? ['#818CF8', '#FACC15', '#BAE6FD']
          : ['#34D399', '#FACC15', '#BAE6FD'];
      addBurstParticles(sim, m.x, m.y, 12, burstPalette, 'peel', 1.0);
      addSplashRing(sim, m.x, m.y, '#7DD3FC', m.radius * 0.8);
      addPopup(sim, m.x, m.y - 10, `+${m.points}`, '#FEF08A');
      if (m.kind !== 'mini') {
        trySpawnPowerUp(sim, m.x, m.y, 'monster');
      }
      return true;
    },
    [awardPoints]
  );

  const damageHazard = useCallback(
    (sim: SimState, hazardIndex: number, dmg: number, overrideBurstColors?: string[]): boolean => {
      const hz = sim.hazards[hazardIndex];
      if (!hz) return false;

      const isIris = hz.variant === 'iris';
      const currentHp = isIris ? hz.hp ?? 1 : 1;
      const res = applyHazardDamage(currentHp, dmg);

      if (!res.broken && isIris) {
        hz.hp = res.nextHp;
        hz.hitFlashTimer = 0.14;
        const pal =
          IRIS_EYE_PALETTES[
            ((hz.irisPaletteIndex ?? 0) % IRIS_EYE_PALETTES.length + IRIS_EYE_PALETTES.length) %
              IRIS_EYE_PALETTES.length
          ];
        addBurstParticles(
          sim,
          hz.x,
          hz.y,
          4,
          overrideBurstColors ?? ['#FFFFFF', pal.midFiber, pal.collarette],
          'circle',
          0.62
        );
        return false;
      }

      sim.hazards.splice(hazardIndex, 1);
      const pts = isIris ? 50 : 25;
      awardPoints(sim, pts);

      let burstColors: string[];
      let popupColor = '#F5D0FE';
      if (isIris) {
        const pal =
          IRIS_EYE_PALETTES[
            ((hz.irisPaletteIndex ?? 0) % IRIS_EYE_PALETTES.length + IRIS_EYE_PALETTES.length) %
              IRIS_EYE_PALETTES.length
          ];
        burstColors = [pal.outerFiber, pal.midFiber, pal.collarette, '#FFFFFF'];
        popupColor = pal.spark;
        addSplashRing(sim, hz.x, hz.y, pal.midFiber, hz.radius + 14);
      } else if (hz.variant === 'enemy_banana') {
        burstColors = ['#FACC15', '#FB7185', '#FFFFFF'];
        popupColor = '#FDA4AF';
      } else if (hz.variant === 'star') {
        burstColors = ['#FDE047', '#FB7185', '#FFFFFF'];
        popupColor = '#FDE047';
      } else if (hz.variant === 'spit') {
        burstColors = ['#34D399', '#67E8F9', '#FFFFFF'];
        popupColor = '#6EE7B7';
      } else {
        burstColors = ['#E879F9', '#FACC15', '#FFFFFF'];
      }
      addBurstParticles(
        sim,
        hz.x,
        hz.y,
        isIris ? 12 : 7,
        overrideBurstColors ?? burstColors,
        isIris ? 'circle' : 'peel',
        isIris ? 1.05 : 0.78
      );
      addPopup(sim, hz.x, hz.y - 8, isIris ? `+${pts} SHATTER!` : `+${pts}`, popupColor);
      return true;
    },
    [awardPoints]
  );

  const triggerWeaponFire = useCallback(
    (sim: SimState) => {
      const firedBeams = fireStackedWeapons(sim);
      if (firedBeams.length === 0) return;

      for (const beam of firedBeams) {
        // Piercing laser chips armored Iris orbs (2 HP) and vaporizes regular 1-HP hazards cleanly
        for (let hi = sim.hazards.length - 1; hi >= 0; hi--) {
          const hz = sim.hazards[hi];
          if (hz.y < sim.ship.y - 12 && Math.abs(hz.x - beam.x) <= beam.halfWidth + hz.radius) {
            damageHazard(sim, hi, Math.min(2, beam.damage), ['#38BDF8', '#E0F2FE', '#FACC15']);
          }
        }

        // Piercing laser hits ALL vertically aligned targets in each beam
        const resolution = resolvePiercingLaserTargets(
          beam.x,
          beam.halfWidth,
          sim.ship.y,
          sim.monsters.map((m) => ({
            id: m.id,
            x: m.x,
            y: m.y,
            radius: m.radius,
            shielded:
              (m.kind === 'boss' && m.bossId === 'dewa' && (m.shieldActiveTimer ?? 0) > 0) ||
              (m.kind === 'boss' && m.bossId === 'gil' && (m.gilFeastState ?? 'idle') !== 'idle'),
            invulnerable: (m.splitInvuln ?? 0) > 0,
          }))
        );

        for (const blockedId of resolution.blockedIds) {
          const bm = sim.monsters.find((m) => m.id === blockedId);
          if (bm) {
            addBurstParticles(sim, beam.x, bm.y + bm.radius * 0.5, 6, ['#38BDF8', '#FFFFFF'], 'circle', 0.9);
            addPopup(sim, beam.x, bm.y, 'BLOCKED', '#7DD3FC');
          }
        }

        const pendingSpawns: SeaMonster[] = [];
        const damagedSet = new Set(resolution.damagedIds);
        for (let mi = sim.monsters.length - 1; mi >= 0; mi--) {
          const m = sim.monsters[mi];
          if (!damagedSet.has(m.id)) continue;
          addBurstParticles(sim, beam.x, m.y, 5, ['#38BDF8', '#FFFFFF', '#FDE047'], 'circle', 0.85);
          applyMonsterHit(sim, m, mi, beam.damage, beam.x, m.y, pendingSpawns);
          if (sim.victoryDelay > 0) break;
        }

        if (pendingSpawns.length > 0 && sim.victoryDelay <= 0) {
          sim.monsters.push(...pendingSpawns);
        }
        if (sim.victoryDelay > 0) break;
      }
    },
    [applyMonsterHit, damageHazard]
  );

  const stepSimulation = useCallback(
    (sim: SimState, dt: number) => {
      const { arenaW: W, arenaH: H } = sim;
      sim.elapsed += dt;
      if (sim.waveBannerTimer > 0) sim.waveBannerTimer = Math.max(0, sim.waveBannerTimer - dt);
      if (sim.saveToastTimer > 0) sim.saveToastTimer = Math.max(0, sim.saveToastTimer - dt);
      if (sim.shakeTime > 0) sim.shakeTime = Math.max(0, sim.shakeTime - dt);
      if (sim.damageFlash > 0) sim.damageFlash = Math.max(0, sim.damageFlash - dt);
      if (sim.powerUpDropCooldown > 0) {
        sim.powerUpDropCooldown = Math.max(0, sim.powerUpDropCooldown - dt);
      }

      for (let i = sim.lasers.length - 1; i >= 0; i--) {
        sim.lasers[i].life -= dt;
        if (sim.lasers[i].life <= 0) {
          sim.lasers.splice(i, 1);
        }
      }

      for (let i = sim.flashShockwaves.length - 1; i >= 0; i--) {
        sim.flashShockwaves[i].life -= dt;
        if (sim.flashShockwaves[i].life <= 0) {
          sim.flashShockwaves.splice(i, 1);
        }
      }

      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          sim.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.angle += p.spin * dt;
      }

      for (let i = sim.popups.length - 1; i >= 0; i--) {
        const pop = sim.popups[i];
        pop.life -= dt;
        if (pop.life <= 0) {
          sim.popups.splice(i, 1);
          continue;
        }
        pop.y -= 34 * dt;
      }

      if (sim.status !== 'PLAYING') {
        return;
      }

      if (sim.victoryDelay > 0) {
        sim.victoryDelay -= dt;
        if (sim.victoryDelay <= 0) {
          sim.hullBonus = sim.hull * 200;
          if (sim.hullBonus > 0) {
            awardPoints(sim, sim.hullBonus);
          }
          sim.status = 'VICTORY';
          sim.input.left = false;
          sim.input.right = false;
          sim.input.up = false;
          sim.input.down = false;
          sim.input.spaceFire = false;
          sim.input.pointerFire = false;
        }
        return;
      }

      // Full 2D Ship steering (Keyboard WASD / Arrow Keys OR Mouse X & Y)
      const { ship, input } = sim;
      if (ship.fireCooldown > 0) ship.fireCooldown = Math.max(0, ship.fireCooldown - dt);
      if (ship.invulnTimer > 0) ship.invulnTimer = Math.max(0, ship.invulnTimer - dt);
      if (ship.recoil > 0) ship.recoil = Math.max(0, ship.recoil - dt * 26);
      if (ship.muzzleFlash > 0) ship.muzzleFlash = Math.max(0, ship.muzzleFlash - dt);

      const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const moveY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      const prevX = ship.x;
      const prevY = ship.y;

      if (moveX !== 0 || moveY !== 0) {
        const mag = Math.hypot(moveX, moveY) || 1;
        ship.x += (moveX / mag) * SHIP_SPEED * dt;
        ship.y += (moveY / mag) * SHIP_SPEED * dt;
      } else if (input.mouseX !== null || input.mouseY !== null) {
        const targetX = input.mouseX ?? ship.x;
        const targetY = input.mouseY ?? ship.y;
        const dx = targetX - ship.x;
        const dy = targetY - ship.y;
        const dist = Math.hypot(dx, dy);
        const maxStep = SHIP_SPEED * 1.45 * dt;
        if (dist <= maxStep) {
          ship.x = targetX;
          ship.y = targetY;
        } else if (dist > 0) {
          ship.x += (dx / dist) * maxStep;
          ship.y += (dy / dist) * maxStep;
        }
      }

      const minX = SHIP_HALF_W + 14;
      const maxX = W - SHIP_HALF_W - 14;
      const minY = Math.max(92, Math.round(H * 0.22));
      const maxY = H - 38;
      ship.x = Math.max(minX, Math.min(maxX, ship.x));
      ship.y = Math.max(minY, Math.min(maxY, ship.y));
      ship.vx = dt > 0 ? (ship.x - prevX) / dt : 0;
      ship.vy = dt > 0 ? (ship.y - prevY) / dt : 0;
      const targetTilt = Math.max(-0.14, Math.min(0.14, ship.vx * 0.00032));
      ship.tilt += (targetTilt - ship.tilt) * Math.min(1, dt * 14);

      // Firing via Spacebar OR Mouse Click
      if (input.spaceFire || input.pointerFire) {
        triggerWeaponFire(sim);
        if (sim.victoryDelay > 0) return;
      }

      // Advance drifting rare power-up capsules & ship pickup checks
      for (let i = sim.powerUps.length - 1; i >= 0; i--) {
        const drop = sim.powerUps[i];
        drop.y += drop.vy * dt;
        drop.x = Math.max(
          28,
          Math.min(W - 28, drop.baseX + Math.sin(sim.elapsed * 3.1 + drop.phase) * 20)
        );

        if (
          Math.abs(drop.x - ship.x) < SHIP_HALF_W + drop.radius &&
          Math.abs(drop.y - ship.y) < 26 + drop.radius
        ) {
          sim.powerUps.splice(i, 1);
          const pickup = applyPowerUpPickup({
            loadout: sim.ship.loadout,
            hull: sim.hull,
            maxHull: sim.maxHull,
            kind: drop.kind,
          });
          sim.ship.loadout = pickup.nextLoadout;
          sim.hull = pickup.nextHull;
          if (pickup.bonusPoints > 0) {
            awardPoints(sim, pickup.bonusPoints);
          }
          addSplashRing(sim, ship.x, ship.y - 10, pickup.accentColor, 36);
          addBurstParticles(
            sim,
            ship.x,
            ship.y - 10,
            16,
            [pickup.accentColor, '#FFFFFF', pickup.popupColor],
            'circle',
            1.15
          );
          addPopup(sim, ship.x, ship.y - 44, pickup.popupText, pickup.popupColor);
          continue;
        }

        if (drop.y > H + 30) {
          sim.powerUps.splice(i, 1);
        }
      }

      // Advance bananas (supporting angled Twin Spread vx)
      for (let i = sim.bananas.length - 1; i >= 0; i--) {
        const b = sim.bananas[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle += b.spin * dt;
        if (b.y < -26 || b.x < -26 || b.x > W + 26) {
          sim.bananas.splice(i, 1);
        }
      }

      // Advance Special Weapon Projectiles (Camera Flash Cannon · Homing Torpedoes · Black NIKON DSLR)
      const specialSpawns: SeaMonster[] = [];
      for (let si = sim.specialProjectiles.length - 1; si >= 0; si--) {
        const sp = sim.specialProjectiles[si];

        if (sp.kind === 'torpedo') {
          // Acquire or validate closest live monster target above bottom line
          let target =
            typeof sp.targetId === 'number'
              ? sim.monsters.find((m) => m.id === sp.targetId && (m.splitInvuln ?? 0) <= 0)
              : undefined;
          if (!target && sim.monsters.length > 0) {
            let bestDist = Infinity;
            for (const cand of sim.monsters) {
              if ((cand.splitInvuln ?? 0) > 0) continue;
              const d = Math.hypot(cand.x - sp.x, cand.y - sp.y);
              if (d < bestDist) {
                bestDist = d;
                target = cand;
              }
            }
            sp.targetId = target ? target.id : null;
          }

          if (target) {
            const desiredAngle = Math.atan2(target.y - sp.y, target.x - sp.x);
            const curAngle = Math.atan2(sp.vy, sp.vx);
            let delta = desiredAngle - curAngle;
            while (delta > Math.PI) delta -= Math.PI * 2;
            while (delta < -Math.PI) delta += Math.PI * 2;
            const maxTurn = (sp.turnRate ?? 5.2) * dt;
            const nextAngle = curAngle + Math.max(-maxTurn, Math.min(maxTurn, delta));
            const spd = sp.speed ?? 480;
            sp.vx = Math.cos(nextAngle) * spd;
            sp.vy = Math.sin(nextAngle) * spd;
            sp.angle = nextAngle;
          }
        }

        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.spin) {
          sp.angle += sp.spin * dt;
        }

        if (sp.y < -56 || sp.y > H + 46 || sp.x < -56 || sp.x > W + 56) {
          sim.specialProjectiles.splice(si, 1);
          continue;
        }

        let consumed = false;

        if (sp.kind === 'flash') {
          // Detonate Camera Flash Cannon shell on monster hit OR armored Iris orb hit
          let hitMonsterIdx = -1;
          for (let mi = sim.monsters.length - 1; mi >= 0; mi--) {
            const m = sim.monsters[mi];
            if ((m.splitInvuln ?? 0) > 0) continue;
            const dx = sp.x - m.x;
            const dy = sp.y - m.y;
            const rr = sp.radius + m.radius;
            if (dx * dx + dy * dy <= rr * rr) {
              hitMonsterIdx = mi;
              break;
            }
          }
          let hitIrisIdx = -1;
          if (hitMonsterIdx < 0) {
            for (let hi = sim.hazards.length - 1; hi >= 0; hi--) {
              const hz = sim.hazards[hi];
              const dx = sp.x - hz.x;
              const dy = sp.y - hz.y;
              const rr = sp.radius + hz.radius;
              if (dx * dx + dy * dy <= rr * rr) {
                hitIrisIdx = hi;
                break;
              }
            }
          }

          if (hitMonsterIdx >= 0 || hitIrisIdx >= 0) {
            const blastR = sp.splashRadius ?? 104;
            const splashDmg = sp.splashDamage ?? 2;
            const slowDur = sp.slowDuration ?? 1.4;
            sim.flashShockwaves.push({
              x: sp.x,
              y: sp.y,
              maxRadius: blastR,
              life: 0.34,
              maxLife: 0.34,
            });
            addBurstParticles(sim, sp.x, sp.y, 14, ['#FFFFFF', '#FEF08A', '#F59E0B'], 'circle', 1.25);

            const primaryMonsterId = hitMonsterIdx >= 0 ? sim.monsters[hitMonsterIdx]?.id : null;
            for (let mi = sim.monsters.length - 1; mi >= 0; mi--) {
              const m = sim.monsters[mi];
              const dist = Math.hypot(m.x - sp.x, m.y - sp.y);
              if (dist <= blastR + m.radius) {
                const isPrimary = m.id === primaryMonsterId;
                if (m.kind !== 'boss') {
                  m.slowTimer = Math.max(m.slowTimer ?? 0, slowDur);
                }
                applyMonsterHit(
                  sim,
                  m,
                  mi,
                  isPrimary ? sp.damage : splashDmg,
                  sp.x,
                  sp.y,
                  specialSpawns
                );
                if (sim.victoryDelay > 0) break;
              }
            }
            for (let hi = sim.hazards.length - 1; hi >= 0; hi--) {
              const hz = sim.hazards[hi];
              const dist = Math.hypot(hz.x - sp.x, hz.y - sp.y);
              if (dist <= blastR + hz.radius) {
                damageHazard(sim, hi, splashDmg, ['#FFFFFF', '#FEF08A', '#F59E0B']);
              }
            }

            sim.specialProjectiles.splice(si, 1);
            consumed = true;
          }
        } else if (sp.kind === 'torpedo') {
          // Homing Torpedo impact on monsters
          for (let mi = sim.monsters.length - 1; mi >= 0; mi--) {
            const m = sim.monsters[mi];
            if ((m.splitInvuln ?? 0) > 0) continue;
            const dx = sp.x - m.x;
            const dy = sp.y - m.y;
            const rr = sp.radius + m.radius;
            if (dx * dx + dy * dy <= rr * rr) {
              addSplashRing(sim, sp.x, sp.y, '#F97316', 32);
              addBurstParticles(sim, sp.x, sp.y, 12, ['#F97316', '#FACC15', '#FFFFFF'], 'circle', 1.15);
              applyMonsterHit(sim, m, mi, sp.damage, sp.x, sp.y, specialSpawns);
              sim.specialProjectiles.splice(si, 1);
              consumed = true;
              break;
            }
          }
          // Torpedo can also slam into armored Iris orbs
          if (!consumed) {
            for (let hi = sim.hazards.length - 1; hi >= 0; hi--) {
              const hz = sim.hazards[hi];
              if (hz.variant !== 'iris') continue;
              const dx = sp.x - hz.x;
              const dy = sp.y - hz.y;
              const rr = sp.radius + hz.radius;
              if (dx * dx + dy * dy <= rr * rr) {
                addSplashRing(sim, sp.x, sp.y, '#F97316', 24);
                damageHazard(sim, hi, 2, ['#F97316', '#FEF08A', '#FFFFFF']);
                sim.specialProjectiles.splice(si, 1);
                consumed = true;
                break;
              }
            }
          }
        } else if (sp.kind === 'nikon') {
          // Heavy spinning Black NIKON DSLR camera smashes & pierces multiple monsters + cracks Iris orbs!
          const hitIds = sp.hitIds ?? (sp.hitIds = []);
          for (let mi = sim.monsters.length - 1; mi >= 0; mi--) {
            const m = sim.monsters[mi];
            if ((m.splitInvuln ?? 0) > 0 || hitIds.includes(m.id)) continue;
            const dx = sp.x - m.x;
            const dy = sp.y - m.y;
            const rr = sp.radius + m.radius;
            if (dx * dx + dy * dy <= rr * rr) {
              hitIds.push(m.id);
              addSplashRing(sim, sp.x, sp.y, '#FFFFFF', 28);
              addBurstParticles(sim, sp.x, sp.y, 10, ['#FFFFFF', '#EF4444', '#FACC15'], 'circle', 1.05);
              applyMonsterHit(sim, m, mi, sp.damage, sp.x, sp.y, specialSpawns);
              sp.pierceLeft = (sp.pierceLeft ?? 1) - 1;
              if (sp.pierceLeft <= 0 || sim.victoryDelay > 0) {
                sim.specialProjectiles.splice(si, 1);
                consumed = true;
                break;
              }
            }
          }
          // Heavy DSLR direct smash deals 3 armor-cracking damage to Iris Eye Art orbs & clears minor hazards!
          if (!consumed) {
            for (let hi = sim.hazards.length - 1; hi >= 0; hi--) {
              const hz = sim.hazards[hi];
              const dx = sp.x - hz.x;
              const dy = sp.y - hz.y;
              const rr = sp.radius + hz.radius;
              if (dx * dx + dy * dy <= rr * rr) {
                addSplashRing(sim, sp.x, sp.y, '#FFFFFF', 24);
                damageHazard(sim, hi, 3, ['#FFFFFF', '#EF4444', '#38BDF8']);
                sp.pierceLeft = (sp.pierceLeft ?? 1) - 1;
                if (sp.pierceLeft <= 0) {
                  sim.specialProjectiles.splice(si, 1);
                  consumed = true;
                  break;
                }
              }
            }
          }
        }

        if (sim.victoryDelay > 0) break;
        if (consumed) continue;
      }
      if (specialSpawns.length > 0 && sim.victoryDelay <= 0) {
        sim.monsters.push(...specialSpawns);
      }
      if (sim.victoryDelay > 0) return;

      // Advance Boss ink, kraken, shooting-star & armored Iris Eye Art hazards
      for (let i = sim.hazards.length - 1; i >= 0; i--) {
        const hz = sim.hazards[i];
        hz.x += hz.vx * dt;
        hz.y += hz.vy * dt;
        hz.pulse += dt;
        if (hz.hitFlashTimer && hz.hitFlashTimer > 0) {
          hz.hitFlashTimer = Math.max(0, hz.hitFlashTimer - dt);
        }
        if (hz.spin) {
          hz.angle = (hz.angle ?? 0) + hz.spin * dt;
        }

        let shotDown = false;
        for (let bi = sim.bananas.length - 1; bi >= 0; bi--) {
          const b = sim.bananas[bi];
          const dx = b.x - hz.x;
          const dy = b.y - hz.y;
          const rr = b.radius + hz.radius;
          if (dx * dx + dy * dy <= rr * rr) {
            sim.bananas.splice(bi, 1);
            if (damageHazard(sim, i, 1)) {
              shotDown = true;
              break;
            }
          }
        }
        if (shotDown) continue;

        if (
          ship.invulnTimer <= 0 &&
          Math.abs(hz.x - ship.x) < SHIP_HALF_W - 4 + hz.radius &&
          Math.abs(hz.y - ship.y) < 18 + hz.radius
        ) {
          sim.hazards.splice(i, 1);
          damageHull(sim, 1, true);
          if (sim.status !== 'PLAYING') return;
          continue;
        }

        if (hz.y > H + 24 || hz.x < -30 || hz.x > W + 30) {
          sim.hazards.splice(i, 1);
        }
      }

      // Advance sea monsters & Boss
      const newMinions: SeaMonster[] = [];
      for (let i = sim.monsters.length - 1; i >= 0; i--) {
        const m = sim.monsters[i];
        if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);

        if (m.kind === 'boss') {
          if (m.grimaceTimer && m.grimaceTimer > 0) {
            m.grimaceTimer = Math.max(0, m.grimaceTimer - dt);
          }
          if (m.hitSquash && m.hitSquash > 0) {
            m.hitSquash = Math.max(0, m.hitSquash - dt * 5.8);
          }
          if (m.hitTilt && Math.abs(m.hitTilt) > 0.002) {
            m.hitTilt *= Math.max(0, 1 - dt * 11);
          } else {
            m.hitTilt = 0;
          }

          if (m.bossId === 'dewa') {
            // ============================================================
            // STAGE 30 BOSS DEWA & FINAL STAGE 60 MUTATED BOSS DEWA
            // 3-Tier Splitting Kraken + Abyssal Maelstrom + Unified Moods
            // ============================================================
            if (m.splitInvuln && m.splitInvuln > 0) {
              m.splitInvuln = Math.max(0, m.splitInvuln - dt);
            }
            const isMut = Boolean(m.isMutated);
            const tier: DewaSplitTier = m.splitTier ?? 0;
            const tierCfg = getDewaTierConfig(tier, isMut);
            const dewaMood = getBaseBossMood(m.hp, m.maxHp);
            const phase =
              tier === 2
                ? 3
                : tier === 1
                ? 2
                : dewaMood === 'angry'
                ? 3
                : dewaMood === 'mad'
                ? 2
                : 1;
            const baseTargetY = Math.min(
              238,
              Math.max(138, Math.min(182, Math.max(150, H * 0.27)) + (m.laneOffsetY ?? 0))
            );
            const marginX = m.radius + 36;

            if (m.shieldActiveTimer && m.shieldActiveTimer > 0) {
              m.shieldActiveTimer = Math.max(0, m.shieldActiveTimer - dt);
            }
            if ((m.dewaCounterCooldown ?? 0) > 0) {
              m.dewaCounterCooldown = Math.max(0, (m.dewaCounterCooldown ?? 0) - dt);
            }

            // Boss Dewa <= 50% HP Muscular Arm Catch -> Counter-Throw animation & launch!
            if ((m.dewaCatchState ?? 'idle') === 'catching') {
              m.dewaCatchTimer = Math.max(0, (m.dewaCatchTimer ?? 0) - dt);
              m.dewaCatchProgress = 1;
              if (m.dewaCatchTimer <= 0) {
                const side = m.dewaCatchSide ?? 1;
                const handOff = getDewaCatchHandOffset(tierCfg.scale, side, 'throwing');
                const counter = getDewaCounterBananaSpec({
                  handX: m.x + handOff.x,
                  handY: m.y + handOff.y,
                  shipX: ship.x,
                  shipY: ship.y,
                  isMutated: isMut,
                });
                sim.hazards.push({
                  x: counter.x,
                  y: counter.y,
                  vx: counter.vx,
                  vy: counter.vy,
                  radius: counter.radius,
                  pulse: 0,
                  variant: 'enemy_banana',
                  angle: 0,
                  spin: counter.spin,
                });
                m.dewaCatchState = 'throwing';
                m.dewaCatchTimer = 0.3;
                sim.shakeTime = 0.14;
                addSplashRing(sim, counter.x, counter.y, '#FB7185', 34);
                addBurstParticles(sim, counter.x, counter.y, 10, ['#FACC15', '#FB7185', '#FFFFFF'], 'circle', 1.1);
                addPopup(sim, m.x + side * 42, m.y - 16, 'RETURN TO SENDER!', '#FDA4AF');
              }
            } else if (m.dewaCatchState === 'throwing') {
              m.dewaCatchTimer = Math.max(0, (m.dewaCatchTimer ?? 0) - dt);
              m.dewaCatchProgress = Math.max(0, (m.dewaCatchTimer ?? 0) / 0.3);
              if (m.dewaCatchTimer <= 0) {
                m.dewaCatchState = 'idle';
                m.dewaCatchProgress = 0;
              }
            }

            if (m.y < baseTargetY && (m.swoopState ?? 'idle') === 'idle') {
              m.y = Math.min(baseTargetY, m.y + m.vy * dt);
            } else {
              const mutMult = isMut ? 1.15 : 1.0;
              const speedMult =
                (tier === 2 ? 1.24 : tier === 1 ? 1.18 : phase === 3 ? 1.54 : phase === 2 ? 1.32 : 1.12) *
                mutMult;

              // Follow-up shifted second curtain when enraged (Phase 3 Standard, Phase 2+ Mutated)
              if ((m.specialSecondWaveTimer ?? 0) > 0) {
                m.specialSecondWaveTimer = Math.max(0, (m.specialSecondWaveTimer ?? 0) - dt);
                if (m.specialSecondWaveTimer <= 0) {
                  const secondGap = m.specialSecondGapX ?? pickReachableSafeGapX(ship.x, W, Math.random());
                  const wall2 = getBossCurtainSpecs({
                    arenaW: W,
                    spawnY: m.y + 32,
                    gapCenterX: secondGap,
                    gapWidth: isMut ? 104 : 112,
                    speedY: isMut ? 306 : 284,
                    spacing: isMut ? 40 : 44,
                  });
                  for (const b of wall2) {
                    sim.hazards.push({
                      x: b.x,
                      y: b.y,
                      vx: b.vx,
                      vy: b.vy,
                      radius: b.radius,
                      pulse: Math.random() * 3,
                      variant: 'kraken',
                    });
                  }
                  addSplashRing(sim, m.x, m.y, isMut ? '#E879F9' : '#F43F5E', 54);
                }
              }

              // Boss Dewa Special Move — ABYSSAL MAELSTROM (Arena-wide crimson orb curtain with tight dodge gap!)
              if ((m.specialChargeTimer ?? 0) > 0) {
                m.specialChargeTimer = Math.max(0, (m.specialChargeTimer ?? 0) - dt);
                if (m.specialChargeTimer <= 0) {
                  const gapX = m.specialGapX ?? W / 2;
                  const gapW = m.specialGapWidth ?? (isMut ? 104 : 108);
                  const wall = getBossCurtainSpecs({
                    arenaW: W,
                    spawnY: m.y + 30,
                    gapCenterX: gapX,
                    gapWidth: gapW,
                    speedY:
                      (tier === 0 ? (phase === 3 ? 298 : 276) : 262) + (isMut ? 26 : 0),
                    spacing: isMut ? 40 : 44,
                  });
                  for (const b of wall) {
                    sim.hazards.push({
                      x: b.x,
                      y: b.y,
                      vx: b.vx,
                      vy: b.vy,
                      radius: b.radius,
                      pulse: Math.random() * 3,
                      variant: 'kraken',
                    });
                  }
                  sim.shakeTime = 0.22;
                  addSplashRing(sim, m.x, m.y, isMut ? '#E879F9' : '#FACC15', 60);
                  m.specialCooldown =
                    tier === 0
                      ? phase === 3
                        ? isMut
                          ? 3.7
                          : 4.2
                        : isMut
                        ? 4.6
                        : 5.2
                      : isMut
                      ? 5.8
                      : 6.6;
                  if (tier === 0 && (phase === 3 || (isMut && phase >= 2))) {
                    m.specialSecondGapX = pickReachableSafeGapX(gapX, W, Math.random());
                    m.specialSecondWaveTimer = isMut ? 0.68 : 0.72;
                  }
                }
              } else if ((tier === 0 || tier === 1) && (m.swoopState ?? 'idle') === 'idle') {
                m.specialCooldown = (m.specialCooldown ?? 5.0) - dt;
                const anotherCharging = sim.monsters.some(
                  (other) => other.id !== m.id && (other.specialChargeTimer ?? 0) > 0
                );
                if (m.specialCooldown <= 0 && !anotherCharging) {
                  m.specialGapX = pickReachableSafeGapX(ship.x, W, Math.random());
                  m.specialGapWidth = tier === 0 ? (isMut ? 104 : 108) : isMut ? 108 : 114;
                  m.specialChargeTimer = isMut ? 0.66 : 0.7;
                  addPopup(
                    sim,
                    m.x,
                    m.y - m.radius - 12,
                    isMut ? 'MUTATED MAELSTROM!' : 'ABYSSAL MAELSTROM!',
                    isMut ? '#F0ABFC' : '#FDE047'
                  );
                }
              }

              // Kraken Swoop Slam (Prime Phase 2+ & Medium Tier 1 clones)
              const swoopState = m.swoopState ?? 'idle';
              if (swoopState === 'idle') {
                m.x += m.vx * speedMult * dt;
                if (m.x < marginX) {
                  m.x = marginX;
                  m.vx = Math.abs(m.vx);
                } else if (m.x > W - marginX) {
                  m.x = W - marginX;
                  m.vx = -Math.abs(m.vx);
                }
                m.y = baseTargetY + Math.sin(sim.elapsed * (tier === 2 ? 3.9 : 2.9) + m.phase) * 12;

                if (((tier === 0 && (phase >= 2 || isMut)) || tier === 1) && (m.specialChargeTimer ?? 0) <= 0) {
                  m.swoopCooldown = (m.swoopCooldown ?? 4.6) - dt;
                  if (m.swoopCooldown <= 0) {
                    m.swoopState = 'telegraph';
                    m.swoopTimer = isMut ? 0.5 : 0.56;
                    addPopup(sim, m.x, m.y - m.radius - 8, isMut ? 'ELDRITCH SLAM!' : 'KRAKEN SLAM!', '#FDE047');
                  }
                }
              } else if (swoopState === 'telegraph') {
                m.swoopTimer = (m.swoopTimer ?? 0) - dt;
                const trackDx = ship.x - m.x;
                m.x += Math.sign(trackDx) * Math.min(Math.abs(trackDx), (isMut ? 155 : 135) * dt);
                if (m.swoopTimer <= 0) {
                  m.swoopState = 'diving';
                }
              } else if (swoopState === 'diving') {
                const diveLimitY = Math.min(H - 138, H * 0.6);
                m.y += ((tier === 0 ? 505 : 445) + (isMut ? 55 : 0)) * dt;
                if (m.y >= diveLimitY) {
                  m.y = diveLimitY;
                  m.swoopState = 'returning';
                  sim.shakeTime = 0.2;
                  addSplashRing(sim, m.x, m.y + 24, isMut ? '#E879F9' : '#FB7185', 44);
                  const slamSpreads =
                    tier === 0
                      ? isMut
                        ? [-240, -180, -120, -60, 0, 60, 120, 180, 240]
                        : [-210, -130, -52, 52, 130, 210]
                      : isMut
                      ? [-170, -85, 0, 85, 170]
                      : [-140, -48, 48, 140];
                  for (const sx of slamSpreads) {
                    sim.hazards.push({
                      x: m.x,
                      y: m.y + 24,
                      vx: sx,
                      vy: isMut ? 278 : 258,
                      radius: 9.5,
                      pulse: Math.random() * 3,
                      variant: 'kraken',
                    });
                  }
                }
              } else if (swoopState === 'returning') {
                m.y -= (isMut ? 360 : 330) * dt;
                if (m.y <= baseTargetY) {
                  m.y = baseTargetY;
                  m.swoopState = 'idle';
                  m.swoopCooldown = tier === 0 ? (isMut ? 3.8 : 4.4) : isMut ? 5.2 : 6.0;
                }
              }

              // Prime Dewa Aegis Shield in low HP (or Phase 2+ Mutated)
              if (tier === 0 && (phase === 3 || (isMut && phase >= 2)) && (m.shieldActiveTimer ?? 0) <= 0) {
                m.shieldCooldown = (m.shieldCooldown ?? 5.0) - dt;
                if (m.shieldCooldown <= 0) {
                  m.shieldActiveTimer = isMut ? 1.15 : 1.05;
                  m.shieldCooldown = isMut ? 4.9 : 6.0;
                  addSplashRing(sim, m.x, m.y, isMut ? '#E879F9' : '#38BDF8', 58);
                  addPopup(sim, m.x, m.y - 68, isMut ? 'VOID AEGIS!' : 'KRAKEN AEGIS!', '#38BDF8');
                  const count = isMut ? 10 : 8;
                  for (let k = 0; k < count; k++) {
                    const ang = Math.PI * 0.12 + (k / (count - 1)) * (Math.PI * 0.76);
                    sim.hazards.push({
                      x: m.x,
                      y: m.y + 24,
                      vx: Math.cos(ang) * (isMut ? 280 : 258),
                      vy: Math.sin(ang) * (isMut ? 280 : 258),
                      radius: 9.5,
                      pulse: k * 0.5,
                      variant: 'kraken',
                    });
                  }
                }
              }

              // Rising ear steam on enraged Prime or Split clones
              if (phase >= 2 || isMut) {
                m.steamTimer = (m.steamTimer ?? 0) - dt;
                if (m.steamTimer <= 0) {
                  m.steamTimer = tier === 2 ? 0.24 : phase === 3 ? 0.1 : 0.19;
                  const s = tierCfg.scale;
                  for (const dir of [-1, 1]) {
                    if (sim.particles.length < 240) {
                      sim.particles.push({
                        x: m.x + dir * 50 * s,
                        y: m.y - 6 * s + (Math.random() - 0.5) * 6,
                        vx: dir * (40 + Math.random() * 32),
                        vy: -(36 + Math.random() * 30),
                        life: 0.4 + Math.random() * 0.2,
                        maxLife: 0.6,
                        size: (5 + Math.random() * 3) * s,
                        color: isMut ? 'rgba(232, 121, 249, 0.72)' : 'rgba(254, 202, 202, 0.78)',
                        shape: 'circle',
                        angle: 0,
                        spin: 0,
                      });
                    }
                  }
                }
              }

              // Heavy Kraken Barrages (intense bullet-hell pressure across 1 -> 2 -> 4!)
              m.attackCooldown -= dt;
              if (m.attackCooldown <= 0 && (m.specialChargeTimer ?? 0) <= 0) {
                m.barrageToggle = ((m.barrageToggle ?? 0) + 1) % 3;
                if (tier === 0) {
                  m.attackCooldown =
                    (phase === 3 ? 0.68 : phase === 2 ? 0.82 : 0.96) * (isMut ? 0.88 : 1);
                } else if (tier === 1) {
                  m.attackCooldown = (isMut ? 0.96 : 1.1) + Math.random() * 0.22;
                } else {
                  m.attackCooldown = (isMut ? 1.24 : 1.4) + Math.random() * 0.34;
                }

                if (m.barrageToggle === 0 && tier < 2) {
                  const fan =
                    tier === 0
                      ? phase === 3 || isMut
                        ? [-230, -172, -115, -58, 0, 58, 115, 172, 230]
                        : [-180, -120, -60, 0, 60, 120, 180]
                      : isMut
                      ? [-168, -112, -56, 0, 56, 112, 168]
                      : [-140, -70, 0, 70, 140];
                  for (const sx of fan) {
                    sim.hazards.push({
                      x: m.x + sx * 0.18,
                      y: m.y + m.radius * 0.65,
                      vx: sx,
                      vy: (tier === 0 ? 280 : 252) + (isMut ? 24 : 0),
                      radius: 9.5,
                      pulse: Math.random() * 3,
                      variant: 'kraken',
                    });
                  }
                } else {
                  const dx = ship.x - m.x;
                  const dy = Math.max(80, ship.y - (m.y + 30));
                  const dist = Math.hypot(dx, dy) || 1;
                  const speed = (tier === 2 ? 278 : tier === 1 ? 298 : 318) + (isMut ? 26 : 0);
                  const baseVx = (dx / dist) * speed;
                  const baseVy = (dy / dist) * speed;
                  const offsets =
                    tier === 0
                      ? isMut
                        ? [-135, -90, -45, 0, 45, 90, 135]
                        : [-108, -54, 0, 54, 108]
                      : tier === 1
                      ? isMut
                        ? [-84, -28, 28, 84]
                        : [-64, 0, 64]
                      : isMut
                      ? [-44, 0, 44]
                      : [-28, 28];
                  for (const ox of offsets) {
                    sim.hazards.push({
                      x: m.x + ox * 0.25,
                      y: m.y + m.radius * 0.6,
                      vx: baseVx + ox,
                      vy: baseVy,
                      radius: tier === 2 ? 8.5 : 9.5,
                      pulse: Math.random() * 3,
                      variant: 'kraken',
                    });
                  }
                }
              }

              // Minion summons on Prime Dewa
              if (tier === 0) {
                m.spawnCooldown -= dt;
                if (m.spawnCooldown <= 0 && sim.monsters.length < (isMut ? 7 : 6)) {
                  m.spawnCooldown = isMut ? 3.4 : 4.2;
                  const offsets = isMut ? [-118, -40, 40, 118] : [-92, 0, 92];
                  for (const offset of offsets) {
                    const mx = Math.max(70, Math.min(W - 70, m.x + offset));
                    newMinions.push({
                      id: sim.nextEntityId++,
                      kind: 'mini',
                      mutatedTint: isMut,
                      x: mx,
                      y: m.y + 44,
                      baseX: mx,
                      vx: 0,
                      vy: isMut ? 98 : 86,
                      swayAmp: 54,
                      swayFreq: 2.9,
                      phase: Math.random() * Math.PI * 2,
                      hp: isMut ? 2 : 1,
                      maxHp: isMut ? 2 : 1,
                      radius: 16,
                      points: isMut ? 110 : 80,
                      hitFlash: 0,
                      attackCooldown: 99,
                      spawnCooldown: 99,
                    });
                  }
                }
              }
            }
          } else if (m.bossId === 'graffi') {
            // ============================================================
            // STAGE 10 GRAFFI STAR & STAGE 40 MUTATED GRAFFI STAR
            // Starfish Boss: Animated Human-Hand Iris Eye Art Barrage + Shooting Stars + Starfall Curtain
            // ============================================================
            const graffiMood = getBaseBossMood(m.hp, m.maxHp);
            const isMut = Boolean(m.isMutated);
            const s = m.bossScale ?? (isMut ? 1.28 : 1.0);
            const targetY = Math.min(186, Math.max(152, H * 0.27));
            const marginX = Math.round(118 * s);

            const handState = m.handState ?? 'hidden';
            const handActive = handState !== 'hidden';
            const chargingAny =
              (m.starChargeTimer ?? 0) > 0 ||
              (m.specialChargeTimer ?? 0) > 0 ||
              handState === 'charging';
            const spinRate = chargingAny
              ? isMut
                ? 3.6
                : 3.1
              : graffiMood === 'angry'
              ? 1.55
              : graffiMood === 'mad'
              ? 1.15
              : graffiMood === 'upset'
              ? 0.92
              : 0.78;
            m.starSpinAngle = (m.starSpinAngle ?? -Math.PI / 2) + spinRate * dt;
            if ((m.handRecoil ?? 0) > 0) {
              m.handRecoil = Math.max(0, (m.handRecoil ?? 0) - dt * 4.5);
            }
            if ((m.leftThrowAnim ?? 0) > 0) {
              m.leftThrowAnim = Math.max(0, (m.leftThrowAnim ?? 0) - dt * 3.8);
            }
            if ((m.rightThrowAnim ?? 0) > 0) {
              m.rightThrowAnim = Math.max(0, (m.rightThrowAnim ?? 0) - dt * 3.8);
            }

            if (m.y < targetY) {
              m.y = Math.min(targetY, m.y + m.vy * dt);
            } else {
              const speedMult =
                (graffiMood === 'angry'
                  ? 1.58
                  : graffiMood === 'mad'
                  ? 1.34
                  : graffiMood === 'upset'
                  ? 1.18
                  : 1.08) *
                (isMut ? 1.15 : 1.0) *
                (handState === 'charging' || handState === 'firing' ? 0.52 : 1.0);
              if ((m.specialChargeTimer ?? 0) <= 0) {
                m.x += m.vx * speedMult * dt;
                if (m.x < marginX) {
                  m.x = marginX;
                  m.vx = Math.abs(m.vx);
                } else if (m.x > W - marginX) {
                  m.x = W - marginX;
                  m.vx = -Math.abs(m.vx);
                }
              }
              m.y = targetY + Math.sin(sim.elapsed * 2.8) * 14;

              // Radiant sparks when enraged or mutated
              if (graffiMood === 'angry' || isMut) {
                m.steamTimer = (m.steamTimer ?? 0) - dt;
                if (m.steamTimer <= 0) {
                  m.steamTimer = graffiMood === 'angry' ? 0.11 : 0.2;
                  const sparkA = Math.random() * Math.PI * 2;
                  if (sim.particles.length < 230) {
                    sim.particles.push({
                      x: m.x + Math.cos(sparkA) * (68 * s),
                      y: m.y + Math.sin(sparkA) * (68 * s),
                      vx: Math.cos(sparkA) * (36 + Math.random() * 28),
                      vy: Math.sin(sparkA) * (36 + Math.random() * 28) - 18,
                      life: 0.36 + Math.random() * 0.18,
                      maxLife: 0.54,
                      size: 3.5 + Math.random() * 2.5,
                      color: isMut
                        ? Math.random() < 0.5
                          ? '#E879F9'
                          : '#34D399'
                        : Math.random() < 0.5
                        ? '#FDE047'
                        : '#FB7185',
                      shape: 'circle',
                      angle: 0,
                      spin: 0,
                    });
                  }
                }
              }

              // ============================================================
              // SIGNATURE SPECIAL: MUSCULAR WHITE-OUTLINED HUMAN ARMS — FREQUENT HEAVY IRIS THROW BARRAGE
              // ============================================================
              if (handState === 'hidden') {
                if ((m.specialChargeTimer ?? 0) <= 0 && (m.specialSecondWaveTimer ?? 0) <= 0) {
                  m.handCooldown = (m.handCooldown ?? 2.8) - dt;
                  if (m.handCooldown <= 0) {
                    m.handState = 'emerging';
                    m.handProgress = 0;
                    m.handTimer = 0.3;
                    m.starChargeTimer = 0;
                    addPopup(
                      sim,
                      m.x,
                      m.y - m.radius - 14,
                      isMut ? 'MUTATED IRIS BARRAGE!' : 'IRIS EYE BARRAGE!',
                      '#67E8F9'
                    );
                  }
                }
              } else if (handState === 'emerging') {
                m.handProgress = Math.min(1, (m.handProgress ?? 0) + dt / 0.3);
                if (m.handProgress >= 1) {
                  m.handState = 'charging';
                  m.handTimer = isMut ? 0.62 : 0.72;
                  const offs = getGraffiHandOffsets(s, 1, 0);
                  addSplashRing(sim, m.x + offs.leftX, m.y + offs.leftY, '#38BDF8', 26);
                  addSplashRing(sim, m.x + offs.rightX, m.y + offs.rightY, '#F59E0B', 26);
                }
              } else if (handState === 'charging') {
                m.handTimer = Math.max(0, (m.handTimer ?? 0) - dt);
                // Swirling assorted-color iris energy particles converging into both open muscular hands
                if (Math.random() < 0.72 && sim.particles.length < 235) {
                  const offs = getGraffiHandOffsets(s, 1, 0);
                  const side = Math.random() < 0.5 ? -1 : 1;
                  const px = m.x + (side < 0 ? offs.leftX : offs.rightX);
                  const py = m.y + (side < 0 ? offs.leftY : offs.rightY);
                  const ang = Math.random() * Math.PI * 2;
                  const dist = 30 + Math.random() * 26;
                  const pal =
                    IRIS_EYE_PALETTES[Math.floor(Math.random() * IRIS_EYE_PALETTES.length)];
                  sim.particles.push({
                    x: px + Math.cos(ang) * dist,
                    y: py + Math.sin(ang) * dist,
                    vx: -Math.cos(ang) * 105,
                    vy: -Math.sin(ang) * 105,
                    life: 0.28,
                    maxLife: 0.28,
                    size: 3.4 + Math.random() * 2.4,
                    color: pal.midFiber,
                    shape: 'circle',
                    angle: 0,
                    spin: 0,
                  });
                }
                if (m.handTimer <= 0) {
                  m.handState = 'firing';
                  // More frequent & heavier barrage: 5-6 volleys Standard, 6-7 volleys Mutated!
                  m.handVolleysLeft = isMut
                    ? graffiMood === 'angry'
                      ? 7
                      : 6
                    : graffiMood === 'angry'
                    ? 6
                    : 5;
                  m.handVolleyGap = 0;
                }
              } else if (handState === 'firing') {
                m.handVolleyGap = Math.max(0, (m.handVolleyGap ?? 0) - dt);
                if (m.handVolleyGap <= 0 && (m.handVolleysLeft ?? 0) > 0) {
                  const volleyIdx = m.handVolleyIndex ?? 0;
                  // Athletic alternating throwing rhythm: left whip -> right whip -> twin double-arm slam!
                  const phase3 = volleyIdx % 3;
                  const activeHand: 'both' | 'left' | 'right' =
                    phase3 === 0 ? 'left' : phase3 === 1 ? 'right' : 'both';

                  if (activeHand === 'left' || activeHand === 'both') {
                    m.leftThrowAnim = 1;
                  }
                  if (activeHand === 'right' || activeHand === 'both') {
                    m.rightThrowAnim = 1;
                  }

                  const offs = getGraffiHandOffsets(
                    s,
                    1,
                    1,
                    m.leftThrowAnim ?? 0,
                    m.rightThrowAnim ?? 0
                  );
                  const leftHandX = m.x + offs.leftX;
                  const leftHandY = m.y + offs.leftY;
                  const rightHandX = m.x + offs.rightX;
                  const rightHandY = m.y + offs.rightY;

                  const irisSpecs = getGraffiHandIrisBarrageSpecs({
                    leftHandX,
                    leftHandY,
                    rightHandX,
                    rightHandY,
                    shipX: ship.x,
                    shipY: ship.y,
                    mood: graffiMood,
                    isMutated: isMut,
                    volleyIndex: volleyIdx,
                    activeHand,
                  });

                  const irisMaxHp = getIrisOrbMaxHp(isMut);
                  for (const spec of irisSpecs) {
                    sim.hazards.push({
                      x: spec.x,
                      y: spec.y,
                      vx: spec.vx,
                      vy: spec.vy,
                      radius: spec.radius,
                      pulse: Math.random() * 4,
                      variant: 'iris',
                      angle: Math.random() * Math.PI * 2,
                      spin: spec.spin,
                      irisPaletteIndex: spec.irisPaletteIndex,
                      hp: irisMaxHp,
                      maxHp: irisMaxHp,
                      hitFlashTimer: 0,
                    });
                  }

                  const palL = IRIS_EYE_PALETTES[volleyIdx % IRIS_EYE_PALETTES.length];
                  const palR = IRIS_EYE_PALETTES[(volleyIdx + 3) % IRIS_EYE_PALETTES.length];
                  if (activeHand === 'left' || activeHand === 'both') {
                    addSplashRing(sim, leftHandX, leftHandY, palL.midFiber, 30);
                  }
                  if (activeHand === 'right' || activeHand === 'both') {
                    addSplashRing(sim, rightHandX, rightHandY, palR.midFiber, 30);
                  }

                  m.handRecoil = 1;
                  m.handVolleyIndex = volleyIdx + 1;
                  m.handVolleysLeft = (m.handVolleysLeft ?? 1) - 1;
                  m.handVolleyGap = isMut ? 0.21 : 0.24;
                } else if ((m.handVolleysLeft ?? 0) <= 0 && (m.handVolleyGap ?? 0) <= 0) {
                  m.handState = 'retracting';
                  m.handTimer = 0.3;
                }
              } else if (handState === 'retracting') {
                m.handProgress = Math.max(0, (m.handProgress ?? 0) - dt / 0.3);
                if (m.handProgress <= 0) {
                  m.handState = 'hidden';
                  // Much more frequent Iris throw skill cooldown!
                  m.handCooldown = isMut
                    ? graffiMood === 'angry'
                      ? 2.0
                      : 2.6
                    : graffiMood === 'angry'
                    ? 2.4
                    : 3.1;
                }
              }

              // Follow-up shifted Starfall Curtain when enraged (Angry Standard, Mad+ Mutated)
              if ((m.specialSecondWaveTimer ?? 0) > 0) {
                m.specialSecondWaveTimer = Math.max(0, (m.specialSecondWaveTimer ?? 0) - dt);
                if (m.specialSecondWaveTimer <= 0) {
                  const secondGap = m.specialSecondGapX ?? pickReachableSafeGapX(ship.x, W, Math.random());
                  const wall2 = getBossCurtainSpecs({
                    arenaW: W,
                    spawnY: m.y + 30,
                    gapCenterX: secondGap,
                    gapWidth: isMut ? 100 : 108,
                    speedY: isMut ? 314 : 286,
                    bulletRadius: 10,
                    spacing: isMut ? 38 : 42,
                  });
                  for (const sp of wall2) {
                    sim.hazards.push({
                      x: sp.x,
                      y: sp.y,
                      vx: sp.vx,
                      vy: sp.vy,
                      radius: sp.radius,
                      pulse: Math.random() * 3,
                      variant: 'star',
                      angle: Math.random() * Math.PI * 2,
                      spin: sp.spin,
                    });
                  }
                  addSplashRing(sim, m.x, m.y, isMut ? '#E879F9' : '#FB7185', 54);
                }
              }

              // GRAFFI STAR Special Move — STARFALL CURTAIN (Near-full-arena star wall with tight safe gap!)
              if ((m.specialChargeTimer ?? 0) > 0) {
                m.specialChargeTimer = Math.max(0, (m.specialChargeTimer ?? 0) - dt);
                if (m.specialChargeTimer <= 0) {
                  const gapX = m.specialGapX ?? W / 2;
                  const gapW = m.specialGapWidth ?? (isMut ? 100 : 106);
                  const wall = getBossCurtainSpecs({
                    arenaW: W,
                    spawnY: m.y + 28,
                    gapCenterX: gapX,
                    gapWidth: gapW,
                    speedY:
                      (graffiMood === 'angry' ? 298 : graffiMood === 'mad' ? 280 : 262) +
                      (isMut ? 28 : 0),
                    bulletRadius: 10,
                    spacing: isMut ? 38 : 42,
                  });
                  for (const sp of wall) {
                    sim.hazards.push({
                      x: sp.x,
                      y: sp.y,
                      vx: sp.vx,
                      vy: sp.vy,
                      radius: sp.radius,
                      pulse: Math.random() * 3,
                      variant: 'star',
                      angle: Math.random() * Math.PI * 2,
                      spin: sp.spin,
                    });
                  }
                  sim.shakeTime = 0.18;
                  addSplashRing(sim, m.x, m.y, '#FDE047', 58);
                  m.specialCooldown =
                    (graffiMood === 'angry' ? 4.0 : 5.0) * (isMut ? 0.88 : 1.0);
                  if (graffiMood === 'angry' || (isMut && graffiMood === 'mad')) {
                    m.specialSecondGapX = pickReachableSafeGapX(gapX, W, Math.random());
                    m.specialSecondWaveTimer = isMut ? 0.64 : 0.7;
                  }
                }
              } else if (!handActive) {
                m.specialCooldown = (m.specialCooldown ?? 5.2) - dt;
                if (m.specialCooldown <= 0) {
                  m.specialGapX = pickReachableSafeGapX(ship.x, W, Math.random());
                  m.specialGapWidth = isMut ? 100 : graffiMood === 'angry' ? 104 : 108;
                  m.specialChargeTimer = isMut ? 0.64 : 0.68;
                  m.starChargeTimer = 0;
                  addPopup(
                    sim,
                    m.x,
                    m.y - m.radius - 12,
                    isMut ? 'MUTATED STARFALL!' : 'STARFALL CURTAIN!',
                    '#FDE047'
                  );
                }
              }

              // Regular dense Shooting-Star volleys (7-11 starburst / 5-7 aimed comets)
              if ((m.specialChargeTimer ?? 0) <= 0 && !handActive) {
                if ((m.starChargeTimer ?? 0) > 0) {
                  m.starChargeTimer = Math.max(0, (m.starChargeTimer ?? 0) - dt);
                  if (m.starChargeTimer <= 0) {
                    const toggle = m.barrageToggle ?? 0;
                    const mode = toggle % 2 === 0 ? 'starburst' : 'comet';
                    m.barrageToggle = toggle + 1;
                    const stars = getStarfishVolleySpecs({
                      mode,
                      bossX: m.x,
                      bossY: m.y,
                      armRadius: 94 * s,
                      spinAngle: m.starSpinAngle ?? -Math.PI / 2,
                      shipX: ship.x,
                      shipY: ship.y,
                      mood: graffiMood,
                      isMutated: isMut,
                    });
                    for (const sp of stars) {
                      sim.hazards.push({
                        x: sp.x,
                        y: sp.y,
                        vx: sp.vx,
                        vy: sp.vy,
                        radius: sp.radius,
                        pulse: Math.random() * 3,
                        variant: 'star',
                        angle: Math.random() * Math.PI * 2,
                        spin: sp.spin,
                      });
                    }
                    addSplashRing(sim, m.x, m.y, '#FDE047', 44);
                    m.attackCooldown =
                      (graffiMood === 'angry'
                        ? 0.74
                        : graffiMood === 'mad'
                        ? 0.9
                        : graffiMood === 'upset'
                        ? 1.02
                        : 1.12) * (isMut ? 0.86 : 1.0);
                  }
                } else {
                  m.attackCooldown -= dt;
                  if (m.attackCooldown <= 0) {
                    m.starChargeTimer = isMut ? 0.24 : 0.28;
                  }
                }
              }
            }
          } else {
            // ============================================================
            // STAGE 20 BOSS GIL & STAGE 50 MUTATED BOSS GIL
            // Heavy Ink Barrages + INK TSUNAMI Special Move + Bio-Octopus Escalation
            // ============================================================
            const mood = getBaseBossMood(m.hp, m.maxHp);
            const isMut = Boolean(m.isMutated);
            const s = m.bossScale ?? (isMut ? 1.28 : 1.0);
            const enraged = mood === 'mad' || mood === 'angry';
            const targetY = Math.min(182, Math.max(146, H * 0.26));
            const marginX = Math.round(108 * s);
            if (m.y < targetY) {
              m.y = Math.min(targetY, m.y + m.vy * dt);
            } else if ((m.gilFeastState ?? 'idle') !== 'idle') {
              // ============================================================
              // BOSS GIL ONE-TIME 20% HP SUPER POWER — BANANA FEAST!
              // Grows muscular human arms, catches the ship's bananas,
              // grumpily eats them all with funny animation, and heals +50% HP!
              // ============================================================
              const feastState = m.gilFeastState ?? 'idle';
              m.y = targetY + Math.sin(sim.elapsed * 4.5) * 8;

              if (feastState === 'emerging') {
                m.gilFeastProgress = Math.min(1, (m.gilFeastProgress ?? 0) + dt / 0.36);
                if (m.gilFeastProgress >= 1) {
                  m.gilFeastState = 'catching';
                  m.gilFeastTimer = 2.15;
                  addPopup(sim, m.x, m.y - m.radius - 12, 'GIMME THOSE BANANAS!', '#FDE047');
                }
              } else if (feastState === 'catching') {
                // Drift eagerly toward the ship's firing lane to snatch incoming bananas!
                const trackDx = ship.x - m.x;
                m.x += Math.sign(trackDx) * Math.min(Math.abs(trackDx), 185 * dt);
                m.x = Math.max(marginX, Math.min(W - marginX, m.x));

                // Vacuum/catch any player banana within generous muscular arm reach!
                const catchReach = m.radius + 98 * s;
                for (let bi = sim.bananas.length - 1; bi >= 0; bi--) {
                  const b = sim.bananas[bi];
                  const dx = b.x - m.x;
                  const dy = b.y - m.y;
                  if (dx * dx + dy * dy <= catchReach * catchReach) {
                    sim.bananas.splice(bi, 1);
                    m.gilBananasCaught = (m.gilBananasCaught ?? 0) + 1;
                    addBurstParticles(sim, b.x, b.y, 6, ['#FACC15', '#FEF08A', '#34D399'], 'circle', 0.85);
                    if ((m.gilBananasCaught ?? 0) % 2 === 1) {
                      const catchQuips = ['YOINK!', 'MINE!', 'SNATCHED!', 'DELICIOUS!'];
                      addPopup(
                        sim,
                        b.x,
                        b.y - 10,
                        catchQuips[(m.gilBananasCaught ?? 0) % catchQuips.length],
                        '#FDE047'
                      );
                    }
                  }
                }

                m.gilFeastTimer = Math.max(0, (m.gilFeastTimer ?? 0) - dt);
                if (m.gilFeastTimer <= 0) {
                  m.gilFeastState = 'eating';
                  m.gilFeastTimer = 2.45;
                  m.gilChompPhase = 0;
                  m.gilPeelTimer = 0.08;
                  addPopup(sim, m.x, m.y - m.radius - 16, 'OM NOM NOM!! +50% HP!', '#34D399');
                  addSplashRing(sim, m.x, m.y, '#34D399', 54);
                }
              } else if (feastState === 'eating') {
                // Funny upset chewing animation + flying yellow peels + smooth +50% max HP heal!
                m.gilChompPhase = (m.gilChompPhase ?? 0) + dt * 1.5;
                m.gilFeastTimer = Math.max(0, (m.gilFeastTimer ?? 0) - dt);

                const totalHeal = getGilFeastHealAmount(m.maxHp);
                const tickHeal = Math.min(
                  m.gilHealRemaining ?? 0,
                  Math.max(1, Math.ceil((totalHeal / 2.2) * dt))
                );
                if (tickHeal > 0) {
                  m.hp = Math.min(m.maxHp, m.hp + tickHeal);
                  m.gilHealRemaining = Math.max(0, (m.gilHealRemaining ?? 0) - tickHeal);
                }

                // Tossing yellow banana peels & comic chewing popups while grumpily eating!
                m.gilPeelTimer = (m.gilPeelTimer ?? 0) - dt;
                if (m.gilPeelTimer <= 0) {
                  m.gilPeelTimer = 0.24;
                  addBurstParticles(
                    sim,
                    m.x + (Math.random() - 0.5) * 34 * s,
                    m.y + 12 * s,
                    5,
                    ['#FACC15', '#FEF08A', '#34D399'],
                    'peel',
                    1.05
                  );
                  if (Math.random() < 0.52) {
                    const chompQuips = ['OM NOM NOM!', 'GRR... YUM!', '*CHOMP*', '+HP!!'];
                    addPopup(
                      sim,
                      m.x + (Math.random() - 0.5) * 90,
                      m.y - 18 + (Math.random() - 0.5) * 30,
                      chompQuips[Math.floor(Math.random() * chompQuips.length)],
                      Math.random() < 0.5 ? '#6EE7B7' : '#FDE047'
                    );
                  }
                }

                // Still snatch any bananas shot at him while eating!
                const eatReach = m.radius + 76 * s;
                for (let bi = sim.bananas.length - 1; bi >= 0; bi--) {
                  const b = sim.bananas[bi];
                  const dx = b.x - m.x;
                  const dy = b.y - m.y;
                  if (dx * dx + dy * dy <= eatReach * eatReach) {
                    sim.bananas.splice(bi, 1);
                    addBurstParticles(sim, b.x, b.y, 5, ['#FACC15', '#34D399'], 'peel', 0.8);
                  }
                }

                if (m.gilFeastTimer <= 0) {
                  // Ensure exact +50% max HP heal finishes cleanly
                  if ((m.gilHealRemaining ?? 0) > 0) {
                    m.hp = Math.min(m.maxHp, m.hp + (m.gilHealRemaining ?? 0));
                    m.gilHealRemaining = 0;
                  }
                  m.gilFeastState = 'retracting';
                  m.gilFeastTimer = 0.34;
                  addSplashRing(sim, m.x, m.y, '#10B981', 64);
                  addPopup(sim, m.x, m.y - m.radius - 14, 'FULL BELLY!! +50% HP!', '#34D399');
                }
              } else if (feastState === 'retracting') {
                m.gilFeastProgress = Math.max(0, (m.gilFeastProgress ?? 0) - dt / 0.34);
                if (m.gilFeastProgress <= 0) {
                  m.gilFeastState = 'idle';
                  m.attackCooldown = 0.55;
                  m.specialCooldown = 2.6;
                }
              }
            } else {
              const speedMult =
                (mood === 'angry' ? 1.66 : mood === 'mad' ? 1.42 : mood === 'upset' ? 1.22 : 1.1) *
                (isMut ? 1.15 : 1.0);
              if ((m.specialChargeTimer ?? 0) <= 0) {
                m.x += m.vx * speedMult * dt;
                if (m.x < marginX) {
                  m.x = marginX;
                  m.vx = Math.abs(m.vx);
                } else if (m.x > W - marginX) {
                  m.x = W - marginX;
                  m.vx = -Math.abs(m.vx);
                }
              }
              m.y = targetY + Math.sin(sim.elapsed * 2.6) * 11;

              // Emit rising comic steam puffs from both ears when Mad/Angry (or eldritch mist when Mutated)
              if (mood === 'mad' || mood === 'angry' || isMut) {
                m.steamTimer = (m.steamTimer ?? 0) - dt;
                if (m.steamTimer <= 0) {
                  m.steamTimer = mood === 'angry' ? 0.09 : 0.2;
                  for (const dir of [-1, 1]) {
                    if (sim.particles.length < 230) {
                      sim.particles.push({
                        x: m.x + dir * 47 * s,
                        y: m.y - 4 * s + (Math.random() - 0.5) * 6,
                        vx: dir * (42 + Math.random() * 34),
                        vy: -(38 + Math.random() * 34),
                        life: 0.45 + Math.random() * 0.22,
                        maxLife: 0.65,
                        size: (mood === 'angry' ? 7 + Math.random() * 4 : 4.5 + Math.random() * 3) * s,
                        color: isMut
                          ? 'rgba(192, 132, 252, 0.78)'
                          : mood === 'angry'
                          ? 'rgba(248, 250, 252, 0.85)'
                          : 'rgba(226, 232, 240, 0.65)',
                        shape: 'circle',
                        angle: 0,
                        spin: 0,
                      });
                    }
                  }
                }
              }

              // Follow-up shifted Ink Tsunami wall when Mad/Angry (or Upset+ when Mutated)!
              if ((m.specialSecondWaveTimer ?? 0) > 0) {
                m.specialSecondWaveTimer = Math.max(0, (m.specialSecondWaveTimer ?? 0) - dt);
                if (m.specialSecondWaveTimer <= 0) {
                  const secondGap = m.specialSecondGapX ?? pickReachableSafeGapX(ship.x, W, Math.random());
                  const wall2 = getBossCurtainSpecs({
                    arenaW: W,
                    spawnY: m.y + 34,
                    gapCenterX: secondGap,
                    gapWidth: isMut ? 106 : 114,
                    speedY: isMut ? 300 : 276,
                    spacing: isMut ? 41 : 45,
                  });
                  for (const b of wall2) {
                    sim.hazards.push({
                      x: b.x,
                      y: b.y,
                      vx: b.vx,
                      vy: b.vy,
                      radius: b.radius,
                      pulse: Math.random() * 3,
                      variant: 'ink',
                    });
                  }
                  addSplashRing(sim, m.x, m.y, '#E879F9', 56);
                }
              }

              // BOSS GIL Special Move — INK TSUNAMI (Near-full-arena ink wall with tight safe gap!)
              if ((m.specialChargeTimer ?? 0) > 0) {
                m.specialChargeTimer = Math.max(0, (m.specialChargeTimer ?? 0) - dt);
                if (m.specialChargeTimer <= 0) {
                  const gapX = m.specialGapX ?? W / 2;
                  const gapW = m.specialGapWidth ?? (isMut ? 104 : 110);
                  const wall = getBossCurtainSpecs({
                    arenaW: W,
                    spawnY: m.y + 34,
                    gapCenterX: gapX,
                    gapWidth: gapW,
                    speedY:
                      (mood === 'angry' ? 290 : mood === 'mad' ? 272 : 254) + (isMut ? 26 : 0),
                    spacing: isMut ? 41 : 45,
                  });
                  for (const b of wall) {
                    sim.hazards.push({
                      x: b.x,
                      y: b.y,
                      vx: b.vx,
                      vy: b.vy,
                      radius: b.radius,
                      pulse: Math.random() * 3,
                      variant: 'ink',
                    });
                  }
                  sim.shakeTime = 0.2;
                  addSplashRing(sim, m.x, m.y, isMut ? '#34D399' : '#C084FC', 60);
                  m.specialCooldown = (mood === 'angry' ? 3.8 : 4.8) * (isMut ? 0.88 : 1.0);
                  if (enraged || (isMut && mood !== 'smile')) {
                    m.specialSecondGapX = pickReachableSafeGapX(gapX, W, Math.random());
                    m.specialSecondWaveTimer = isMut ? 0.68 : 0.72;
                  }
                }
              } else {
                m.specialCooldown = (m.specialCooldown ?? 4.6) - dt;
                if (m.specialCooldown <= 0) {
                  m.specialGapX = pickReachableSafeGapX(ship.x, W, Math.random());
                  m.specialGapWidth = isMut ? 104 : enraged ? 108 : 112;
                  m.specialChargeTimer = isMut ? 0.66 : 0.7;
                  addPopup(
                    sim,
                    m.x,
                    m.y - m.radius - 12,
                    isMut ? 'MUTATED INK TSUNAMI!' : 'INK TSUNAMI!',
                    '#F0ABFC'
                  );
                }
              }

              // Heavy alternating wide ink fans (5-9 orbs) & aimed ink barrages (3-7 orbs)
              if ((m.specialChargeTimer ?? 0) <= 0) {
                m.attackCooldown -= dt;
                if (m.attackCooldown <= 0) {
                  m.barrageToggle = ((m.barrageToggle ?? 0) + 1) % 2;
                  m.attackCooldown =
                    (mood === 'angry' ? 0.74 : mood === 'mad' ? 0.9 : 1.1) * (isMut ? 0.86 : 1.0);

                  if (m.barrageToggle === 0) {
                    const spread = isMut
                      ? mood === 'angry'
                        ? [-224, -168, -112, -56, 0, 56, 112, 168, 224]
                        : [-180, -120, -60, 0, 60, 120, 180]
                      : mood === 'angry'
                      ? [-180, -120, -60, 0, 60, 120, 180]
                      : enraged
                      ? [-156, -104, -52, 0, 52, 104, 156]
                      : [-130, -65, 0, 65, 130];
                    for (const sx of spread) {
                      sim.hazards.push({
                        x: m.x + sx * 0.22,
                        y: m.y + 42 * s,
                        vx: sx,
                        vy: (mood === 'angry' ? 278 : mood === 'mad' ? 258 : 234) + (isMut ? 26 : 0),
                        radius: 9.5,
                        pulse: Math.random() * 3,
                        variant: 'ink',
                      });
                    }
                  } else {
                    const dx = ship.x - m.x;
                    const dy = Math.max(80, ship.y - (m.y + 34));
                    const dist = Math.hypot(dx, dy) || 1;
                    const speed = (mood === 'angry' ? 304 : mood === 'mad' ? 284 : 262) + (isMut ? 26 : 0);
                    const baseVx = (dx / dist) * speed;
                    const baseVy = (dy / dist) * speed;
                    const offsets = isMut
                      ? enraged
                        ? [-135, -90, -45, 0, 45, 90, 135]
                        : [-104, -52, 0, 52, 104]
                      : enraged
                      ? [-104, -52, 0, 52, 104]
                      : [-60, 0, 60];
                    for (const ox of offsets) {
                      sim.hazards.push({
                        x: m.x + ox * 0.26,
                        y: m.y + 42 * s,
                        vx: baseVx + ox,
                        vy: baseVy,
                        radius: 9.5,
                        pulse: Math.random() * 3,
                        variant: 'ink',
                      });
                    }
                  }
                }
              }

              if (m.hp <= m.maxHp * (isMut ? 0.85 : 0.75)) {
                m.spawnCooldown -= dt;
                if (m.spawnCooldown <= 0 && sim.monsters.length < (isMut ? 7 : 6)) {
                  m.spawnCooldown = (mood === 'angry' ? 3.3 : 4.4) * (isMut ? 0.88 : 1.0);
                  const offsets = isMut ? [-110, -36, 36, 110] : [-88, 0, 88];
                  for (const offset of offsets) {
                    const mx = Math.max(70, Math.min(W - 70, m.x + offset));
                    newMinions.push({
                      id: sim.nextEntityId++,
                      kind: 'mini',
                      mutatedTint: isMut,
                      x: mx,
                      y: m.y + 34 * s,
                      baseX: mx,
                      vx: 0,
                      vy: isMut ? 92 : 78,
                      swayAmp: 52,
                      swayFreq: 2.9,
                      phase: Math.random() * Math.PI * 2,
                      hp: isMut ? 2 : 1,
                      maxHp: isMut ? 2 : 1,
                      radius: 16,
                      points: isMut ? 105 : 75,
                      hitFlash: 0,
                      attackCooldown: 99,
                      spawnCooldown: 99,
                    });
                  }
                }
              }
            }
          }
        } else {
          // Regular endurance stage sea monsters (slowed briefly when dazzled by Camera Flash Cannon)
          let speedMult = 1;
          if (m.slowTimer && m.slowTimer > 0) {
            m.slowTimer = Math.max(0, m.slowTimer - dt);
            speedMult = 0.46;
          }
          m.y += m.vy * speedMult * dt;
          m.x = m.baseX + Math.sin(sim.elapsed * m.swayFreq + m.phase) * m.swayAmp;
          m.x = Math.max(m.radius + 14, Math.min(W - m.radius - 14, m.x));

          if (m.attackCooldown < 90) {
            m.attackCooldown -= dt;
            if (m.attackCooldown <= 0) {
              if (m.y > 28 && m.y < H * 0.58 && sim.hazards.length < 24) {
                const dx = ship.x - m.x;
                const dy = Math.max(70, ship.y - m.y);
                const dist = Math.hypot(dx, dy) || 1;
                const spd = m.mutatedTint ? 270 : 235;
                sim.hazards.push({
                  x: m.x,
                  y: m.y + m.radius * 0.55,
                  vx: (dx / dist) * spd,
                  vy: (dy / dist) * spd,
                  radius: 7.8,
                  pulse: Math.random() * 3,
                  variant: 'spit',
                });
              }
              m.attackCooldown = (m.mutatedTint ? 2.0 : 2.75) + Math.random() * 1.25;
            }
          }
        }

        // Banana hit checks
        let destroyed = false;
        for (let bi = sim.bananas.length - 1; bi >= 0; bi--) {
          const b = sim.bananas[bi];
          const dx = b.x - m.x;
          const dy = b.y - m.y;
          const hitR = b.radius + m.radius;
          if (dx * dx + dy * dy <= hitR * hitR) {
            if ((m.splitInvuln ?? 0) > 0) {
              continue;
            }

            // Boss Dewa <= 50% HP Super Power: chance to catch the ship's banana and hurl it straight back!
            if (
              m.kind === 'boss' &&
              m.bossId === 'dewa' &&
              (m.shieldActiveTimer ?? 0) <= 0 &&
              (m.dewaCatchState ?? 'idle') === 'idle' &&
              shouldDewaCatchBanana({
                hp: m.hp,
                maxHp: m.maxHp,
                isMutated: Boolean(m.isMutated),
                cooldown: m.dewaCounterCooldown ?? 0,
                roll: m.dewaForceCatch ? 0 : Math.random(),
              })
            ) {
              sim.bananas.splice(bi, 1);
              m.dewaCatchState = 'catching';
              m.dewaCatchSide = b.x < m.x ? -1 : 1;
              m.dewaCatchTimer = 0.24;
              m.dewaCatchProgress = 1;
              m.dewaCounterCooldown = m.isMutated ? 0.72 : 0.9;
              m.dewaForceCatch = false;
              addBurstParticles(sim, b.x, b.y, 10, ['#FACC15', '#FB7185', '#FFFFFF'], 'circle', 1.0);
              addSplashRing(sim, b.x, b.y, '#FACC15', 28);
              addPopup(sim, b.x, b.y - 12, 'CAUGHT IT!', '#FDE047');
              continue;
            }

            sim.bananas.splice(bi, 1);
            if (applyMonsterHit(sim, m, i, 1, b.x, b.y, newMinions)) {
              destroyed = true;
              break;
            }
          }
        }
        if (destroyed) {
          if (sim.victoryDelay > 0) return;
          continue;
        }

        // Monster collides with cruise ship
        if (
          m.kind !== 'boss' &&
          ship.invulnTimer <= 0 &&
          Math.abs(m.x - ship.x) < SHIP_HALF_W - 4 + m.radius * 0.8 &&
          Math.abs(m.y - ship.y) < 18 + m.radius * 0.8
        ) {
          sim.monsters.splice(i, 1);
          damageHull(sim, 1, true);
          if (sim.status !== 'PLAYING') return;
          continue;
        }

        // Boss direct body collision when sailing too close to a boss
        if (
          m.kind === 'boss' &&
          (m.splitInvuln ?? 0) <= 0 &&
          ship.invulnTimer <= 0 &&
          Math.hypot(m.x - ship.x, m.y - ship.y) < m.radius * 0.78 + 20
        ) {
          damageHull(sim, 1, true);
          if (sim.status !== 'PLAYING') return;
        }

        // Monster reaches bottom shoreline
        if (m.kind !== 'boss' && m.y + m.radius >= H - 14) {
          sim.monsters.splice(i, 1);
          addSplashRing(sim, m.x, H - 16, '#F87171', 20);
          damageHull(sim, 1, false);
          if (sim.status !== 'PLAYING') return;
        }
      }

      if (newMinions.length > 0) {
        sim.monsters.push(...newMinions);
      }

      // Endurance sub-wave reinforcements flow in as the current swarm thins out
      if (sim.pendingReinforcements.length > 0 && sim.monsters.length <= 4 && sim.victoryDelay <= 0) {
        const nextBatch = sim.pendingReinforcements.shift();
        if (nextBatch && nextBatch.length > 0) {
          sim.monsters.push(...nextBatch);
        }
      }

      // Stage progression + Auto-Save when all monsters & reinforcements cleared
      if (sim.monsters.length === 0 && sim.pendingReinforcements.length === 0 && sim.victoryDelay <= 0) {
        if (sim.wave < MAX_WAVES) {
          sim.waveClearDelay += dt;
          if (sim.waveClearDelay >= 0.75) {
            sim.waveClearDelay = 0;
            sim.wave += 1;
            spawnWaveEntities(sim, sim.wave);
            const saved = writeSavedVoyage(sim);
            if (saved) {
              setSavedRun(saved);
            }
            sim.saveToastTimer = 2.0;
          }
        }
      }
    },
    [applyMonsterHit, awardPoints, damageHazard, damageHull, triggerWeaponFire]
  );

  const startLoop = useCallback(() => {
    stopLoop();
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const sim = simRef.current;
      if (!sim || sim.status === 'PAUSED') {
        rafRef.current = null;
        return;
      }

      const rawDt = (now - lastTimeRef.current) / 1000;
      lastTimeRef.current = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      stepSimulation(sim, dt);
      drawCurrentFrame();
      syncHudFromSim(sim);

      if (sim.status === 'PLAYING') {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [drawCurrentFrame, stepSimulation, stopLoop, syncHudFromSim]);

  const startNewRound = useCallback(
    (clearSaveFirst = false) => {
      blurActiveElement();
      if (clearSaveFirst) {
        clearSavedVoyage();
        setSavedRun(null);
      }
      const best = readBestScore();
      const { w, h } = measureStage();
      const fresh = createInitialSim(best, w, h);
      let initialWave = 1;
      let initialSplit = 0;
      let forceIris = false;
      try {
        const qs = new URLSearchParams(window.location.search);
        const waveParam = qs.get('bananaWave');
        const parsedWave = waveParam ? parseInt(waveParam, 10) : 1;
        if (Number.isFinite(parsedWave) && parsedWave >= 1 && parsedWave <= MAX_WAVES) {
          initialWave = parsedWave;
        }
        const weaponParam = qs.get('bananaWeapon');
        if (weaponParam === 'twin') {
          fresh.ship.loadout.spreadLevel = 1;
        } else if (isSpecialWeaponType(weaponParam)) {
          fresh.ship.loadout.specialWeapon = weaponParam;
          fresh.ship.loadout.specialLevel = 1;
        }
        const spreadParam = qs.get('bananaSpread');
        const parsedSpread = spreadParam ? parseInt(spreadParam, 10) : -1;
        if (parsedSpread === 1 || parsedSpread === 2) {
          fresh.ship.loadout.spreadLevel = parsedSpread as SpreadLevel;
        }
        const laserParam = qs.get('bananaLaser');
        const parsedLaser = laserParam ? parseInt(laserParam, 10) : -1;
        if (parsedLaser >= 1 && parsedLaser <= 3) {
          fresh.ship.loadout.specialWeapon = 'laser';
          fresh.ship.loadout.specialLevel = parsedLaser as SpecialLevel;
        }
        const specialParam = qs.get('bananaSpecial');
        if (isSpecialWeaponType(specialParam)) {
          fresh.ship.loadout.specialWeapon = specialParam;
          const lvParam = qs.get('bananaSpecialLv');
          const parsedLv = lvParam ? parseInt(lvParam, 10) : 1;
          fresh.ship.loadout.specialLevel = (
            parsedLv >= 1 && parsedLv <= 3 ? parsedLv : 1
          ) as SpecialLevel;
        }
        const hullParam = qs.get('bananaHull');
        const parsedHull = hullParam ? parseInt(hullParam, 10) : -1;
        if (Number.isFinite(parsedHull) && parsedHull >= 1 && parsedHull <= MAX_HULL) {
          fresh.hull = parsedHull;
        }
        const splitParam = qs.get('bananaSplit');
        const parsedSplit = splitParam ? parseInt(splitParam, 10) : 0;
        if (parsedSplit === 1 || parsedSplit === 2) {
          initialSplit = parsedSplit;
        }
        forceIris = qs.get('bananaIris') === '1';
        const dropParam = qs.get('bananaDrop');
        if (
          dropParam === 'twin' ||
          dropParam === 'heal' ||
          isSpecialWeaponType(dropParam)
        ) {
          fresh.powerUps.push({
            id: fresh.nextEntityId++,
            x: w * 0.62,
            y: h * 0.48,
            baseX: w * 0.62,
            vy: 42,
            phase: 0,
            kind: dropParam as PowerUpKind,
            radius: 17,
          });
        }
      } catch {
        initialWave = 1;
      }
      let initialBossHp: number | null = null;
      try {
        const qs = new URLSearchParams(window.location.search);
        const bossHpParam = qs.get('bananaBossHp');
        const parsedBossHp = bossHpParam ? parseInt(bossHpParam, 10) : NaN;
        if (Number.isFinite(parsedBossHp) && parsedBossHp >= 1) {
          initialBossHp = parsedBossHp;
        }
      } catch {
        initialBossHp = null;
      }
      fresh.wave = initialWave;
      spawnWaveEntities(fresh, initialWave);
      if (initialBossHp !== null) {
        for (const m of fresh.monsters) {
          if (m.kind === 'boss') {
            m.hp = Math.min(m.maxHp, initialBossHp);
          }
        }
      }
      let forceGilFeast = false;
      let forceDewaCounter = false;
      try {
        const qs = new URLSearchParams(window.location.search);
        forceGilFeast = qs.get('bananaGilFeast') === '1';
        forceDewaCounter = qs.get('bananaDewaCounter') === '1';
      } catch {
        forceGilFeast = false;
        forceDewaCounter = false;
      }
      if (forceIris) {
        for (const m of fresh.monsters) {
          if (m.kind === 'boss' && m.bossId === 'graffi') {
            m.y = 166;
            m.handCooldown = 0.08;
            m.specialCooldown = 9.0;
            fresh.waveBannerTimer = 0;
          }
        }
      }
      if (forceGilFeast) {
        for (const m of fresh.monsters) {
          if (m.kind === 'boss' && m.bossId === 'gil') {
            m.y = 166;
            m.hp = Math.floor(m.maxHp * 0.2);
            m.gilFeastUsed = true;
            m.gilFeastState = 'eating';
            m.gilFeastProgress = 1;
            m.gilFeastTimer = 2.6;
            m.gilHealRemaining = getGilFeastHealAmount(m.maxHp);
            m.gilChompPhase = 0.4;
            m.gilPeelTimer = 0.05;
            fresh.waveBannerTimer = 0;
          }
        }
      }
      if (forceDewaCounter) {
        for (const m of fresh.monsters) {
          if (m.kind === 'boss' && m.bossId === 'dewa') {
            m.y = 168;
            m.hp = Math.floor(m.maxHp * 0.48);
            m.dewaForceCatch = true;
            m.dewaCounterCooldown = 0;
            m.specialCooldown = 9.0;
            m.swoopCooldown = 9.0;
            m.shieldCooldown = 9.0;
            fresh.waveBannerTimer = 0;
          }
        }
      }
      if ((initialWave === 30 || initialWave === 60) && initialSplit > 0) {
        const isMutSplit = initialWave === 60;
        const tier1Specs = getDewaSplitChildren({
          x: w / 2,
          y: 170,
          splitTier: 0,
          arenaW: w,
          arenaH: h,
          isMutated: isMutSplit,
        });
        if (initialSplit === 1) {
          fresh.monsters = tier1Specs.map((spec) => createDewaCloneMonster(fresh, spec));
          fresh.waveBannerTimer = 0;
        } else {
          const tier2Specs = tier1Specs.flatMap((parent) =>
            getDewaSplitChildren({
              x: parent.x,
              y: parent.y,
              splitTier: 1,
              arenaW: w,
              arenaH: h,
              isMutated: isMutSplit,
            })
          );
          fresh.monsters = tier2Specs.map((spec) => createDewaCloneMonster(fresh, spec));
          fresh.waveBannerTimer = 0;
        }
      }
      simRef.current = fresh;
      syncHudFromSim(fresh);
      drawCurrentFrame();
      startLoop();
    },
    [drawCurrentFrame, measureStage, startLoop, syncHudFromSim]
  );

  const continueSavedRound = useCallback(
    (snapshot: BananaSaveSnapshot) => {
      blurActiveElement();
      const best = Math.max(readBestScore(), snapshot.score);
      const { w, h } = measureStage();
      const resumed = createInitialSim(best, w, h);
      resumed.wave = snapshot.wave;
      resumed.score = snapshot.score;
      resumed.hull = Math.max(1, Math.min(MAX_HULL, snapshot.hull));
      resumed.maxHull = MAX_HULL;
      resumed.ship.loadout = { ...snapshot.loadout };
      resumed.monstersDefeated = snapshot.monstersDefeated;
      resumed.status = 'PLAYING';
      spawnWaveEntities(resumed, snapshot.wave);
      resumed.saveToastTimer = 1.6;
      simRef.current = resumed;
      syncHudFromSim(resumed);
      drawCurrentFrame();
      startLoop();
    },
    [drawCurrentFrame, measureStage, startLoop, syncHudFromSim]
  );

  const handleResume = useCallback(() => {
    const sim = simRef.current;
    if (!sim || sim.status !== 'PAUSED') return;
    blurActiveElement();
    clearInputs();
    sim.status = 'PLAYING';
    syncHudFromSim(sim);
    startLoop();
  }, [clearInputs, startLoop, syncHudFromSim]);

  const handleSaveAndExit = useCallback(() => {
    const sim = simRef.current;
    if (sim && (sim.status === 'PLAYING' || sim.status === 'PAUSED') && sim.hull > 0) {
      const saved = writeSavedVoyage(sim);
      if (saved) {
        setSavedRun(saved);
      }
    }
    stopLoop();
    clearInputs();
    simRef.current = null;
    onClose();
  }, [clearInputs, onClose, stopLoop]);

  const handleImmediateExit = useCallback(() => {
    stopLoop();
    clearInputs();
    simRef.current = null;
    onClose();
  }, [clearInputs, onClose, stopLoop]);

  // Preload & pre-bake centered face-only cutouts for all 12 boss expressions + Iris Eye Art stamps
  useEffect(() => {
    if (!open) return;
    let active = true;

    if (irisStampsRef.current.length === 0) {
      irisStampsRef.current = createIrisEyeStamps();
    }

    const entries: Array<[keyof BossSpriteSet, string]> = [
      ['smile', bossGilSmileUrl],
      ['upset', bossGilUpsetUrl],
      ['mad', bossGilMadUrl],
      ['angry', bossGilAngryUrl],
      ['graffiSmile', bossGraffiSmileUrl],
      ['graffiUpset', bossGraffiUpsetUrl],
      ['graffiMad', bossGraffiMadUrl],
      ['graffiAngry', bossGraffiAngryUrl],
      ['dewaSmile', bossDewaSmileUrl],
      ['dewaUpset', bossDewaUpsetUrl],
      ['dewaMad', bossDewaMadUrl],
      ['dewaAngry', bossDewaAngryUrl],
      ['fallback', '/gil-portrait.jpg'],
    ];

    for (const [key, src] of entries) {
      if (bossSpritesRef.current[key]) continue;
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (!active) return;
        bossSpritesRef.current[key] = createHeadCutoutSticker(img, BOSS_CROP_SPECS[key]);
        drawCurrentFrame();
      };
      img.src = src;
    }

    return () => {
      active = false;
    };
  }, [drawCurrentFrame, open]);

  // Lifecycle: Initialize when opened (show Continue Saved Voyage prompt if a saved run exists), observe stage resizes
  useEffect(() => {
    if (!open) {
      stopLoop();
      simRef.current = null;
      return;
    }

    let hasExplicitWave = false;
    try {
      const qs = new URLSearchParams(window.location.search);
      hasExplicitWave = qs.has('bananaWave');
    } catch {
      hasExplicitWave = false;
    }

    const existingSave = !hasExplicitWave ? readSavedVoyage() : null;
    if (existingSave) {
      setSavedRun(existingSave);
      const best = Math.max(readBestScore(), existingSave.score);
      const { w, h } = measureStage();
      const preview = createInitialSim(best, w, h);
      preview.status = 'RESUME_PROMPT';
      preview.wave = existingSave.wave;
      preview.score = existingSave.score;
      preview.hull = existingSave.hull;
      preview.ship.loadout = { ...existingSave.loadout };
      preview.monstersDefeated = existingSave.monstersDefeated;
      preview.waveBannerTimer = 0;
      simRef.current = preview;
      syncHudFromSim(preview);
      drawCurrentFrame();
    } else {
      startNewRound(false);
    }

    const stage = stageRef.current;
    let observer: ResizeObserver | null = null;
    if (stage && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        const sim = simRef.current;
        if (!sim) return;
        const { w, h } = measureStage();
        if (w === sim.arenaW && h === sim.arenaH) return;
        const scaleX = w / sim.arenaW;
        const scaleY = h / sim.arenaH;
        sim.arenaW = w;
        sim.arenaH = h;
        const minY = Math.max(92, Math.round(h * 0.22));
        const maxY = h - 38;
        sim.ship.x = Math.max(SHIP_HALF_W + 14, Math.min(w - SHIP_HALF_W - 14, sim.ship.x * scaleX));
        sim.ship.y = Math.max(minY, Math.min(maxY, sim.ship.y * scaleY));
        for (const m of sim.monsters) {
          m.baseX *= scaleX;
          m.x *= scaleX;
        }
        drawCurrentFrame();
      });
      observer.observe(stage);
    }

    return () => {
      if (observer) observer.disconnect();
      stopLoop();
      simRef.current = null;
    };
  }, [drawCurrentFrame, measureStage, open, startNewRound, stopLoop, syncHudFromSim]);

  // Focus-safe Window Keyboard & Blur Controller (Spacebar attack + A/D/Arrows + 2-Step Esc)
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (!sim) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (sim.status === 'PLAYING') {
          sim.status = 'PAUSED';
          clearInputs();
          stopLoop();
          drawCurrentFrame();
          syncHudFromSim(sim);
        } else {
          handleImmediateExit();
        }
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        if (sim.status === 'PLAYING') {
          e.preventDefault();
          e.stopPropagation();
          sim.input.spaceFire = true;
          triggerWeaponFire(sim);
        }
        return;
      }

      if (sim.status !== 'PLAYING') return;

      const lower = e.key.toLowerCase();
      if (e.key === 'ArrowLeft' || lower === 'a') {
        e.preventDefault();
        sim.input.left = true;
        sim.input.mouseX = null;
        sim.input.mouseY = null;
      } else if (e.key === 'ArrowRight' || lower === 'd') {
        e.preventDefault();
        sim.input.right = true;
        sim.input.mouseX = null;
        sim.input.mouseY = null;
      } else if (e.key === 'ArrowUp' || lower === 'w') {
        e.preventDefault();
        sim.input.up = true;
        sim.input.mouseX = null;
        sim.input.mouseY = null;
      } else if (e.key === 'ArrowDown' || lower === 's') {
        e.preventDefault();
        sim.input.down = true;
        sim.input.mouseX = null;
        sim.input.mouseY = null;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (!sim) return;

      if (e.code === 'Space' || e.key === ' ') {
        sim.input.spaceFire = false;
        return;
      }

      const lower = e.key.toLowerCase();
      if (e.key === 'ArrowLeft' || lower === 'a') {
        sim.input.left = false;
      } else if (e.key === 'ArrowRight' || lower === 'd') {
        sim.input.right = false;
      } else if (e.key === 'ArrowUp' || lower === 'w') {
        sim.input.up = false;
      } else if (e.key === 'ArrowDown' || lower === 's') {
        sim.input.down = false;
      }
    };

    const onPointerUpGlobal = () => {
      const sim = simRef.current;
      if (sim) {
        sim.input.pointerFire = false;
      }
    };

    const onWindowBlur = () => {
      clearInputs();
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('pointerup', onPointerUpGlobal);
    window.addEventListener('blur', onWindowBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('pointerup', onPointerUpGlobal);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [clearInputs, drawCurrentFrame, handleImmediateExit, open, stopLoop, syncHudFromSim, triggerWeaponFire]);

  if (!open) return null;

  const mapPointerToArena = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    const sim = simRef.current;
    if (!canvas || !sim) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const rx = (clientX - rect.left) / rect.width;
    const ry = (clientY - rect.top) / rect.height;
    return {
      x: Math.max(0, Math.min(sim.arenaW, rx * sim.arenaW)),
      y: Math.max(0, Math.min(sim.arenaH, ry * sim.arenaH)),
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim || sim.status !== 'PLAYING') return;
    if (
      sim.input.lastPointerClientX !== null &&
      sim.input.lastPointerClientY !== null &&
      Math.hypot(
        e.clientX - sim.input.lastPointerClientX,
        e.clientY - sim.input.lastPointerClientY
      ) < 2
    ) {
      return;
    }
    sim.input.lastPointerClientX = e.clientX;
    sim.input.lastPointerClientY = e.clientY;
    const pt = mapPointerToArena(e.clientX, e.clientY);
    if (pt) {
      sim.input.mouseX = pt.x;
      sim.input.mouseY = pt.y;
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const sim = simRef.current;
    if (!sim || sim.status !== 'PLAYING') return;
    blurActiveElement();
    const pt = mapPointerToArena(e.clientX, e.clientY);
    if (pt) {
      sim.input.mouseX = pt.x;
      sim.input.mouseY = pt.y;
    }
    sim.input.pointerFire = true;
    triggerWeaponFire(sim);
  };

  const handleCanvasPointerLeave = () => {
    const sim = simRef.current;
    if (!sim) return;
    sim.input.pointerFire = false;
  };

  const activeBossCfg = getBossStageConfig(hud.wave);
  const waveStatusLabel =
    hud.status === 'RESUME_PROMPT'
      ? `Saved · Stage ${hud.wave}/${MAX_WAVES}`
      : hud.status === 'PAUSED'
      ? `Stage ${hud.wave}/${MAX_WAVES} · PAUSED`
      : hud.status === 'VICTORY'
      ? 'VICTORY · 60/60'
      : hud.status === 'GAME_OVER'
      ? `Stage ${hud.wave}/${MAX_WAVES} · SUNK`
      : activeBossCfg
      ? `Stage ${hud.wave}/${MAX_WAVES} · ${activeBossCfg.hudName}`
      : `Stage ${hud.wave} / ${MAX_WAVES}`;

  const canSaveNow = hud.status === 'PLAYING' || hud.status === 'PAUSED';
  const savedTimeLabel = savedRun
    ? (() => {
        const d = new Date(savedRun.savedAt);
        return Number.isNaN(d.getTime())
          ? ''
          : d.toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            });
      })()
    : '';

  return (
    <div
      className="absolute inset-0 z-[70] flex flex-col select-none bg-[#06182C]/55 backdrop-blur-[7px] text-white overflow-hidden"
      role="region"
      aria-label="Banana Broadside Overlay"
    >
      {/* Slim Single-Row Translucent Top HUD Bar — docked directly along the app window top edge */}
      <div
        className="px-3 py-1.5 border-b flex items-center justify-between gap-2 shrink-0 bg-[#071B30]/75 border-sky-300/20 overflow-x-auto"
        style={{
          color: '#F8FAFC',
        }}
      >
        {/* Title */}
        <div className="flex items-center gap-1.5 shrink-0">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M4.5 16.5C8.5 19.5 16 17 19.5 8.5C20 7.2 19.2 5.5 18.2 5C17.2 8.5 13 13 6.2 13.8C4.8 14 3.6 15.6 4.5 16.5Z"
              fill="#FACC15"
              stroke="#A16207"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[13px] font-bold tracking-[0.01em] text-white whitespace-nowrap">
            Banana Broadside
          </span>
        </div>

        {/* Unboxed Single-Row Tabular Metrics */}
        <div className="flex items-center gap-2.5 text-[11.5px] tabular-nums whitespace-nowrap shrink-0">
          <div className="flex items-baseline gap-1">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.05em] text-slate-300">
              Score
            </span>
            <span className="font-mono text-[13px] font-bold text-amber-300">
              {hud.score.toLocaleString()}
            </span>
          </div>

          <div className="h-3.5 w-[1px] bg-sky-200/20" />

          <div className="flex items-baseline gap-1">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.05em] text-slate-300">
              Best
            </span>
            <span className="font-mono text-[12.5px] font-semibold text-white">
              {hud.bestScore.toLocaleString()}
            </span>
          </div>

          <div className="h-3.5 w-[1px] bg-sky-200/20" />

          <div className="flex items-baseline gap-1">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.05em] text-slate-300">
              Weapon
            </span>
            <span
              className="font-semibold text-[11.5px] whitespace-nowrap"
              style={{
                color:
                  hud.loadout.specialWeapon === 'laser' && hud.loadout.specialLevel > 0
                    ? '#67E8F9'
                    : hud.loadout.specialWeapon === 'flash' && hud.loadout.specialLevel > 0
                    ? '#FEF08A'
                    : hud.loadout.specialWeapon === 'torpedo' && hud.loadout.specialLevel > 0
                    ? '#FDBA74'
                    : hud.loadout.specialWeapon === 'nikon' && hud.loadout.specialLevel > 0
                    ? '#FFFFFF'
                    : hud.loadout.spreadLevel > 0
                    ? '#FACC15'
                    : '#CBD5E1',
              }}
            >
              {getLoadoutDisplayLabel(hud.loadout)}
            </span>
          </div>

          <div className="h-3.5 w-[1px] bg-sky-200/20" />

          <div className="flex items-baseline gap-1">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.05em] text-slate-300">
              Status
            </span>
            <span
              className="font-semibold text-[11.5px] whitespace-nowrap"
              style={{
                color:
                  hud.status === 'VICTORY'
                    ? '#34D399'
                    : hud.status === 'GAME_OVER'
                    ? '#F87171'
                    : activeBossCfg?.isMutated
                    ? '#F0ABFC'
                    : activeBossCfg?.bossId === 'dewa'
                    ? '#FB7185'
                    : activeBossCfg?.bossId === 'gil'
                    ? '#D8B4FE'
                    : activeBossCfg?.bossId === 'graffi'
                    ? '#FBBF24'
                    : '#F8FAFC',
              }}
            >
              {waveStatusLabel}
            </span>
          </div>

          <div className="h-3.5 w-[1px] bg-sky-200/20" />

          <div className="flex items-center gap-1.5">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.05em] inline-flex items-center gap-0.5 text-slate-300">
              <Shield size={10} />
              Hull
            </span>
            <div className="flex items-center gap-0.5" aria-label={`Hull ${hud.hull} of ${hud.maxHull}`}>
              {Array.from({ length: hud.maxHull }).map((_, idx) => {
                const filled = idx < hud.hull;
                const low = hud.hull <= 1;
                return (
                  <span
                    key={idx}
                    className="w-2.5 h-2 rounded-[2px] transition-colors"
                    style={{
                      backgroundColor: filled
                        ? low
                          ? '#EF4444'
                          : '#38BDF8'
                        : 'rgba(15, 23, 42, 0.55)',
                      border: `1px solid ${
                        filled
                          ? low
                            ? '#FCA5A5'
                            : '#7DD3FC'
                          : 'rgba(148, 163, 184, 0.35)'
                      }`,
                    }}
                  />
                );
              })}
            </div>
            <span className="font-mono text-[11.5px] font-bold text-white">
              {hud.hull}/{hud.maxHull}
            </span>
          </div>
        </div>

        {/* Save & Exit Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {canSaveNow && (
            <button
              type="button"
              onClick={handleSaveAndExit}
              className="h-[26px] px-2.5 rounded-[6px] border border-emerald-400/40 bg-emerald-950/60 hover:bg-emerald-900/75 text-emerald-200 text-[11.5px] font-semibold cursor-pointer inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
              title="Save current stage progress and return to LabTools"
            >
              <Save size={12} />
              <span>Save</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleImmediateExit}
            className="h-[26px] px-2.5 rounded-[6px] border border-sky-200/25 bg-slate-900/60 hover:bg-slate-800/80 text-white text-[11.5px] font-semibold cursor-pointer inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
            title="Exit Banana Broadside immediately (Esc twice)"
          >
            <X size={12} />
            <span>Exit</span>
          </button>
        </div>
      </div>

      {/* Full-Window Translucent Ocean Playfield Over Blurred LabTools */}
      <div ref={stageRef} className="relative flex-1 min-h-0 w-full">
        <canvas
          ref={canvasRef}
          onPointerMove={handleCanvasPointerMove}
          onPointerDown={handleCanvasPointerDown}
          onPointerLeave={handleCanvasPointerLeave}
          className="block w-full h-full cursor-crosshair touch-none"
        />

        {/* CONTINUE SAVED VOYAGE PROMPT */}
        {hud.status === 'RESUME_PROMPT' && savedRun && (
          <div className="absolute inset-0 bg-[#061526]/55 flex items-center justify-center p-4">
            <div className="w-full max-w-[380px] rounded-[10px] border border-sky-300/30 bg-[#081C32]/94 px-6 py-5 text-center text-white shadow-2xl">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                Saved Voyage Ready
              </div>
              <h2 className="mt-1 text-[22px] font-extrabold tracking-tight text-white">
                Continue Stage {savedRun.wave} / {MAX_WAVES}
              </h2>
              <p className="mt-1 text-[12px] text-slate-300">
                {getBossStageConfig(savedRun.wave)
                  ? `Next encounter: ${getBossStageConfig(savedRun.wave)?.displayName}`
                  : 'Pick up right where you left off in your 60-stage climb.'}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5 text-left rounded-[8px] border border-slate-700/80 bg-slate-900/70 p-3 text-[12px] tabular-nums">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                    Stage
                  </div>
                  <div className="mt-0.5 font-mono text-[15px] font-extrabold text-sky-300">
                    {savedRun.wave} / {MAX_WAVES}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                    Score
                  </div>
                  <div className="mt-0.5 font-mono text-[15px] font-extrabold text-amber-300">
                    {savedRun.score.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                    Weapon
                  </div>
                  <div className="mt-0.5 font-semibold text-[12.5px] text-cyan-200">
                    {getLoadoutDisplayLabel(savedRun.loadout)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                    Hull
                  </div>
                  <div className="mt-0.5 font-mono text-[13px] font-bold text-white">
                    {savedRun.hull} / {savedRun.maxHull}
                  </div>
                </div>
              </div>

              {savedTimeLabel && (
                <div className="mt-2 text-[11px] text-slate-400">
                  Saved {savedTimeLabel}
                </div>
              )}

              <div className="mt-4 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => continueSavedRound(savedRun)}
                  className="h-[36px] px-4 rounded-[7px] text-white text-[12.5px] font-semibold cursor-pointer inline-flex items-center gap-1.5 hover:opacity-95"
                  style={{ backgroundColor: palette.accentBlue }}
                >
                  <Play size={13} />
                  <span>Continue Stage {savedRun.wave}</span>
                </button>
                <button
                  type="button"
                  onClick={() => startNewRound(true)}
                  className="h-[36px] px-3.5 rounded-[7px] border border-slate-500/60 bg-slate-800/80 hover:bg-slate-700 text-slate-100 text-[12.5px] font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RotateCcw size={13} />
                  <span>New Run</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PAUSED OVERLAY (1st Escape) */}
        {hud.status === 'PAUSED' && (
          <div className="absolute inset-0 bg-[#061526]/45 flex items-center justify-center p-4">
            <div className="w-full max-w-[360px] rounded-[10px] border border-sky-300/30 bg-[#081C32]/92 px-6 py-5 text-center text-white shadow-2xl">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky-300">
                Stage {hud.wave} of {MAX_WAVES}
              </div>
              <h2 className="mt-1 text-[22px] font-extrabold tracking-tight">
                Paused
              </h2>
              <p className="mt-1.5 text-[12.5px] text-slate-300">
                Save your progress to continue later, or press{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-[11px] text-amber-300">
                  Esc
                </kbd>{' '}
                again to exit.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleResume}
                  className="h-[34px] px-4 rounded-[7px] text-white text-[12.5px] font-semibold cursor-pointer inline-flex items-center gap-1.5 hover:opacity-95"
                  style={{ backgroundColor: palette.accentBlue }}
                >
                  <Play size={13} />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveAndExit}
                  className="h-[34px] px-3.5 rounded-[7px] border border-emerald-400/50 bg-emerald-900/70 hover:bg-emerald-800/80 text-emerald-100 text-[12.5px] font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Save size={13} />
                  <span>Save &amp; Exit</span>
                </button>
                <button
                  type="button"
                  onClick={handleImmediateExit}
                  className="h-[34px] px-3.5 rounded-[7px] border border-slate-500/60 bg-slate-800/80 hover:bg-slate-700 text-slate-100 text-[12.5px] font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <X size={13} />
                  <span>Exit</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GAME OVER & VICTORY OVERLAY */}
        {(hud.status === 'GAME_OVER' || hud.status === 'VICTORY') && (
          <div className="absolute inset-0 bg-[#061526]/50 flex items-center justify-center p-4">
            <div className="w-full max-w-[380px] rounded-[10px] border border-sky-300/30 bg-[#081C32]/92 px-6 py-5 text-center text-white shadow-2xl">
              {hud.status === 'VICTORY' ? (
                <>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                    <Trophy size={13} />
                    <span>All {MAX_WAVES} Stages Cleared</span>
                  </div>
                  <h2 className="mt-1 text-[24px] font-extrabold tracking-tight text-amber-300">
                    Victory
                  </h2>
                  <p className="mt-1 text-[12.5px] text-slate-300">
                    You conquered GRAFFI STAR, BOSS GIL, BOSS DEWA, and all Mutated Bosses!
                  </p>
                </>
              ) : (
                <>
                  <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-rose-300">
                    Hull Breached · Stage {hud.wave} / {MAX_WAVES}
                  </div>
                  <h2 className="mt-1 text-[24px] font-extrabold tracking-tight text-white">
                    Game Over
                  </h2>
                  <p className="mt-1 text-[12.5px] text-slate-300">
                    The sea monsters overwhelmed the cruise ship.
                  </p>
                </>
              )}

              <div className="mt-4 grid grid-cols-2 gap-2 text-left rounded-[8px] border border-slate-700/80 bg-slate-900/70 p-3 text-[12px] tabular-nums">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                    Final Score
                  </div>
                  <div className="mt-0.5 font-mono text-[16px] font-extrabold text-amber-300">
                    {hud.score.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                    Best Score
                  </div>
                  <div className="mt-0.5 font-mono text-[16px] font-bold text-white flex items-center gap-1.5">
                    <span>{hud.bestScore.toLocaleString()}</span>
                    {hud.isNewBest && (
                      <span className="text-[10px] font-sans font-bold uppercase tracking-[0.05em] text-emerald-300">
                        New
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                    Monsters Hit
                  </div>
                  <div className="mt-0.5 font-mono text-[13.5px] font-semibold text-slate-200">
                    {hud.monstersDefeated}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                    {hud.status === 'VICTORY' ? 'Hull Bonus' : 'Stage Reached'}
                  </div>
                  <div className="mt-0.5 font-mono text-[13.5px] font-semibold text-sky-300">
                    {hud.status === 'VICTORY'
                      ? `+${hud.hullBonus.toLocaleString()} (${hud.hull}/${hud.maxHull})`
                      : `${hud.wave} / ${MAX_WAVES}`}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => startNewRound(true)}
                  className="h-[35px] px-4 rounded-[7px] text-white text-[12.5px] font-semibold cursor-pointer inline-flex items-center gap-1.5 hover:opacity-95"
                  style={{ backgroundColor: palette.accentBlue }}
                >
                  <RotateCcw size={13} />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  onClick={handleImmediateExit}
                  className="h-[35px] px-4 rounded-[7px] border border-slate-500/60 bg-slate-800/80 hover:bg-slate-700 text-slate-100 text-[12.5px] font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <X size={13} />
                  <span>Exit</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Slim Translucent Bottom Controls Strip */}
      <div className="px-4 py-1.5 border-t border-sky-300/20 bg-[#071B30]/75 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 shrink-0">
        <div>
          <strong className="text-white">Move:</strong> W A S D, Arrow Keys or Mouse
          <span className="mx-2 opacity-50">·</span>
          <strong className="text-white">Attack:</strong> Spacebar or Click
        </div>
        <div>
          <strong className="text-white">Auto-Saves Every Stage</strong>
          <span className="mx-2 opacity-50">·</span>
          <strong className="text-white">Esc:</strong> Pause / Save &amp; Exit
        </div>
      </div>
    </div>
  );
};
