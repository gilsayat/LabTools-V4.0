import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Shield, Trophy, X } from 'lucide-react';
import { ThemePalette } from '../types';
import {
  DEFAULT_LOADOUT,
  DEWA_SPLIT_TIERS,
  DewaSplitChildSpec,
  DewaSplitTier,
  LaserBeamSpec,
  LaserLevel,
  POWERUP_MIN_COOLDOWN,
  PowerUpKind,
  SpreadLevel,
  WeaponLoadout,
  applyPowerUpPickup,
  evaluatePowerUpDrop,
  getBananaLaunchSpecs,
  getDewaSplitChildren,
  getLaserBeamSpecs,
  getLoadoutDisplayLabel,
  getLoadoutFireCooldown,
  resolveDewaMood,
  resolveLoadoutOnHullDamage,
  resolvePiercingLaserTargets,
} from '../lib/bananaBroadsideRules';
import bossGilSmileUrl from '../assets/boss-gil-smile.jpg';
import bossGilUpsetUrl from '../assets/boss-gil-upset.jpg';
import bossGilMadUrl from '../assets/boss-gil-mad.jpg';
import bossGilAngryUrl from '../assets/boss-gil-angry.jpg';
import bossDewaSeriousUrl from '../assets/boss-dewa-serious.jpg';
import bossDewaMadUrl from '../assets/boss-dewa-mad.jpg';
import bossDewaAngryUrl from '../assets/boss-dewa-angry.jpg';

interface BananaBroadsideModalProps {
  open: boolean;
  palette: ThemePalette;
  onClose: () => void;
}

type GameStatus = 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';
type MonsterKind = 'jelly' | 'crab' | 'angler' | 'mini' | 'boss';
type BossMood = 'smile' | 'upset' | 'mad' | 'angry';
type BossId = 'gil' | 'dewa';

interface BossSpriteSet {
  smile: HTMLCanvasElement | null;
  upset: HTMLCanvasElement | null;
  mad: HTMLCanvasElement | null;
  angry: HTMLCanvasElement | null;
  dewaSerious: HTMLCanvasElement | null;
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
  // Centered tightly on Boss Dewa's edited non-smiling expression portraits (zero collar, pure black bg)
  dewaSerious: { srcCx: 0.5, srcCy: 0.495, srcZoom: 1.05 },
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
}

interface InkHazard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  pulse: number;
  variant?: 'ink' | 'kraken';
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
    spaceFire: boolean;
    pointerFire: boolean;
    mouseX: number | null;
    lastPointerClientX: number | null;
  };
  bananas: BananaProjectile[];
  lasers: LaserBeam[];
  powerUps: PowerUpDrop[];
  monsters: SeaMonster[];
  hazards: InkHazard[];
  particles: Particle[];
  popups: FloatingText[];
}

const DEFAULT_W = 920;
const DEFAULT_H = 660;
const MAX_WAVES = 6;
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
    waveBannerText: 'WAVE 1 — COASTAL SWELL',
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
      spaceFire: false,
      pointerFire: false,
      mouseX: null,
      lastPointerClientX: null,
    },
    bananas: [],
    lasers: [],
    powerUps: [],
    monsters: [],
    hazards: [],
    particles: [],
    popups: [],
  };
}

function createDewaCloneMonster(sim: SimState, spec: DewaSplitChildSpec): SeaMonster {
  return {
    id: sim.nextEntityId++,
    kind: 'boss',
    bossId: 'dewa',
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
    spawnCooldown: spec.splitTier === 1 ? 6.2 : 99,
    grimaceTimer: 0,
    hitSquash: 0.7,
    hitTilt: Math.sign(spec.vx) * 0.16,
    steamTimer: 0,
    swoopCooldown: spec.splitTier === 1 ? 6.4 : 99,
    swoopState: 'idle',
    swoopTimer: 0,
    shieldCooldown: 99,
    shieldActiveTimer: 0,
    barrageToggle: 0,
  };
}

function spawnWaveEntities(sim: SimState, waveNum: number): void {
  sim.monsters = [];
  sim.hazards = [];

  const W = sim.arenaW;
  const speedScale = Math.max(0.85, Math.min(1.25, sim.arenaH / 560));
  const nextId = () => sim.nextEntityId++;

  const columnX = (col: number, cols: number, marginRatio = 0.14) => {
    const left = W * marginRatio;
    const right = W * (1 - marginRatio);
    if (cols <= 1) return W / 2;
    return left + ((right - left) * col) / (cols - 1);
  };

  if (waveNum === 1) {
    sim.waveBannerText = 'WAVE 1 — COASTAL SWELL';
    sim.waveBannerTimer = 1.6;
    const cols = 4;
    const rows = 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const baseX = columnX(c, cols, 0.16) + (r % 2 === 1 ? 24 : -24);
        sim.monsters.push({
          id: nextId(),
          kind: 'jelly',
          x: baseX,
          y: -45 - r * 86 - c * 10,
          baseX,
          vx: 0,
          vy: (38 + r * 4) * speedScale,
          swayAmp: Math.min(68, W * 0.075),
          swayFreq: 1.4,
          phase: c * 0.9 + r * 1.4,
          hp: 1,
          maxHp: 1,
          radius: 21,
          points: 100,
          hitFlash: 0,
          attackCooldown: 99,
          spawnCooldown: 99,
        });
      }
    }
    return;
  }

  if (waveNum === 2) {
    sim.waveBannerText = 'WAVE 2 — REEF RAID';
    sim.waveBannerTimer = 1.6;
    for (let i = 0; i < 10; i++) {
      const row = Math.floor(i / 5);
      const col = i % 5;
      const isCrab = row === 0;
      const baseX = columnX(col, 5, 0.13);
      sim.monsters.push({
        id: nextId(),
        kind: isCrab ? 'crab' : 'jelly',
        x: baseX,
        y: -45 - row * 90 - (col % 2) * 18,
        baseX,
        vx: 0,
        vy: (isCrab ? 40 : 48) * speedScale,
        swayAmp: Math.min(76, W * 0.085),
        swayFreq: isCrab ? 1.65 : 1.9,
        phase: i * 0.75,
        hp: isCrab ? 2 : 1,
        maxHp: isCrab ? 2 : 1,
        radius: isCrab ? 23 : 20,
        points: isCrab ? 150 : 100,
        hitFlash: 0,
        attackCooldown: 99,
        spawnCooldown: 99,
      });
    }
    return;
  }

  if (waveNum === 3) {
    sim.waveBannerText = 'WAVE 3 — DEEP SURGE';
    sim.waveBannerTimer = 1.6;
    for (let i = 0; i < 12; i++) {
      const row = Math.floor(i / 4);
      const col = i % 4;
      const kind: MonsterKind = row === 0 ? 'angler' : row === 1 ? 'crab' : 'jelly';
      const baseX = columnX(col, 4, 0.15) + (row % 2 === 1 ? 24 : -18);
      const hp = kind === 'angler' ? 3 : kind === 'crab' ? 2 : 1;
      sim.monsters.push({
        id: nextId(),
        kind,
        x: baseX,
        y: -50 - row * 92 - (col % 2) * 20,
        baseX,
        vx: 0,
        vy: (kind === 'angler' ? 38 : kind === 'crab' ? 46 : 54) * speedScale,
        swayAmp: Math.min(86, W * 0.095),
        swayFreq: kind === 'angler' ? 1.55 : 2.0,
        phase: col * 1.1 + row * 1.7,
        hp,
        maxHp: hp,
        radius: kind === 'angler' ? 25 : kind === 'crab' ? 23 : 20,
        points: kind === 'angler' ? 220 : kind === 'crab' ? 150 : 100,
        hitFlash: 0,
        attackCooldown: 99,
        spawnCooldown: 99,
      });
    }
    return;
  }

  if (waveNum === 4) {
    sim.waveBannerText = 'WAVE 4 — ABYSSAL TIDE';
    sim.waveBannerTimer = 1.6;
    for (let i = 0; i < 14; i++) {
      const row = Math.floor(i / 5);
      const col = i % 5;
      const kind: MonsterKind =
        row === 0 ? 'angler' : row === 1 ? (col % 2 === 0 ? 'angler' : 'crab') : 'crab';
      const baseX = columnX(col, 5, 0.12) + (row === 2 ? 22 : 0);
      const hp = kind === 'angler' ? 3 : 2;
      sim.monsters.push({
        id: nextId(),
        kind,
        x: baseX,
        y: -50 - row * 92 - (col % 2) * 22,
        baseX,
        vx: 0,
        vy: (kind === 'angler' ? 44 : 52) * speedScale,
        swayAmp: Math.min(82, W * 0.09),
        swayFreq: 2.1,
        phase: i * 0.82,
        hp,
        maxHp: hp,
        radius: kind === 'angler' ? 25 : 22,
        points: kind === 'angler' ? 240 : 160,
        hitFlash: 0,
        attackCooldown: 99,
        spawnCooldown: 99,
      });
    }
    return;
  }

  if (waveNum === 5) {
    // Wave 5 — BOSS GIL (Octopus head replaced with centered cut-out face + thick white edge)
    sim.waveBannerText = 'WAVE 5 — BOSS GIL';
    sim.waveBannerTimer = 2.0;
    sim.monsters.push({
      id: nextId(),
      kind: 'boss',
      bossId: 'gil',
      x: W / 2,
      y: -95,
      baseX: W / 2,
      vx: 140,
      vy: 150,
      swayAmp: 0,
      swayFreq: 0,
      phase: 0,
      hp: 55,
      maxHp: 55,
      radius: 56,
      points: 1500,
      hitFlash: 0,
      attackCooldown: 1.5,
      spawnCooldown: 5.5,
      grimaceTimer: 0,
      hitSquash: 0,
      hitTilt: 0,
      steamTimer: 0,
    });
    return;
  }

  // Wave 6 — BOSS DEWA (3-Tier Splitting Abyssal Kraken: 75 HP -> 2x40 HP -> 4x22 HP)
  const primeCfg = DEWA_SPLIT_TIERS[0];
  sim.waveBannerText = 'FINAL WAVE 6 — BOSS DEWA · THE KRAKEN';
  sim.waveBannerTimer = 2.4;
  sim.monsters.push({
    id: nextId(),
    kind: 'boss',
    bossId: 'dewa',
    splitTier: 0,
    splitInvuln: 0,
    laneOffsetY: 0,
    x: W / 2,
    y: -115,
    baseX: W / 2,
    vx: primeCfg.baseSpeedX,
    vy: 165,
    swayAmp: 0,
    swayFreq: 0,
    phase: 0,
    hp: primeCfg.hp,
    maxHp: primeCfg.hp,
    radius: primeCfg.radius,
    points: primeCfg.points,
    hitFlash: 0,
    attackCooldown: 0.65,
    spawnCooldown: 4.4,
    grimaceTimer: 0,
    hitSquash: 0,
    hitTilt: 0,
    steamTimer: 0,
    swoopCooldown: 4.8,
    swoopState: 'idle',
    swoopTimer: 0,
    shieldCooldown: 5.8,
    shieldActiveTimer: 0,
    barrageToggle: 0,
  });
}

function getBaseBossMood(hp: number, maxHp: number): BossMood {
  const ratio = maxHp > 0 ? hp / maxHp : 0;
  if (ratio > 0.75) return 'smile';
  if (ratio > 0.5) return 'upset';
  if (ratio > 0.25) return 'mad';
  return 'angry';
}

function resolveBossMood(m: SeaMonster): BossMood {
  const base = getBaseBossMood(m.hp, m.maxHp);
  const grimace = m.grimaceTimer ?? 0;
  if (grimace <= 0) return base;
  if (base === 'smile') return grimace > 0.11 ? 'mad' : 'upset';
  if (base === 'upset') return 'mad';
  return 'angry';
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
  const ringColor = kind === 'heal' ? '#10B981' : kind === 'laser' ? '#38BDF8' : '#FACC15';
  addSplashRing(sim, clampedX, clampedY, ringColor, 22);
}

function fireStackedWeapons(sim: SimState): LaserBeamSpec[] {
  if (sim.status !== 'PLAYING' || sim.ship.fireCooldown > 0) return [];
  const loadout = sim.ship.loadout;
  sim.ship.fireCooldown = getLoadoutFireCooldown(loadout);
  sim.ship.recoil = loadout.laserLevel > 0 ? 5.6 : 4.5;
  sim.ship.muzzleFlash = loadout.laserLevel > 0 ? 0.13 : 0.08;

  // Always fire the ship's banana cannon (Standard -> Twin -> Triple)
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

  // Simultaneously fire stacked Piercing Laser beam(s) if equipped!
  const beamSpecs = getLaserBeamSpecs(loadout.laserLevel, sim.ship.x);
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

  const { spreadLevel, laserLevel } = ship.loadout;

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
    } else if (laserLevel === 0) {
      ctx.fillStyle = `rgba(250, 204, 21, ${a * 0.78})`;
      ctx.beginPath();
      ctx.arc(0, -31, 10 * a + 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (laserLevel >= 1) {
      ctx.fillStyle = `rgba(56, 189, 248, ${a * 0.9})`;
      ctx.beginPath();
      if (laserLevel >= 2) {
        ctx.arc(-11, -38, 10 * a + 3, 0, Math.PI * 2);
        ctx.arc(11, -38, 10 * a + 3, 0, Math.PI * 2);
      } else {
        ctx.arc(0, -38, 13 * a + 4, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  // EQUIPPED WEAPON DECK HARDWARE (both Spread & Laser mount simultaneously when stacked!)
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

  if (spreadLevel >= 2 && laserLevel === 0) {
    // Triple Spread golden center barrel crown atop funnel
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-3.6, -37, 7.2, 8, 2);
    ctx.fill();
    ctx.stroke();
  }

  if (laserLevel >= 1) {
    // Glowing cyan-white piercing laser prism emitter(s) atop the funnel
    ctx.fillStyle = '#0284C7';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.4;
    if (laserLevel >= 2) {
      // Twin Hyper-Laser emitter prongs
      for (const lx of [-8.5, 8.5]) {
        ctx.beginPath();
        ctx.moveTo(lx - 4, -28);
        ctx.lineTo(lx, -41);
        ctx.lineTo(lx + 4, -28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#7DD3FC';
        ctx.beginPath();
        ctx.arc(lx, -35.5, 2.3, 0, Math.PI * 2);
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
  const isLaser = drop.kind === 'laser';
  const isHeal = drop.kind === 'heal';
  const pulse = 1 + Math.sin(elapsed * 8 + drop.phase) * 0.08;
  const primary = isHeal ? '#10B981' : isLaser ? '#38BDF8' : '#FACC15';
  const rim = isHeal ? '#A7F3D0' : isLaser ? '#E0F2FE' : '#FEF08A';
  const fillBg = isHeal
    ? 'rgba(6, 52, 38, 0.94)'
    : isLaser
    ? 'rgba(7, 42, 74, 0.94)'
    : 'rgba(66, 32, 6, 0.94)';

  ctx.save();
  ctx.translate(drop.x, drop.y);

  // Pulsing beacon ring so rare drop is unmistakable over blurred workspace
  ctx.strokeStyle = primary;
  ctx.globalAlpha = 0.45 + Math.sin(elapsed * 9 + drop.phase) * 0.25;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, drop.radius + 5 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Rounded maritime supply capsule
  ctx.scale(pulse, pulse);
  ctx.fillStyle = fillBg;
  ctx.strokeStyle = primary;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-15, -15, 30, 30, 8);
  ctx.fill();
  ctx.stroke();

  // Inner icon (non-hue-only affordance)
  if (isHeal) {
    // Crisp white hull-repair cross (+) emblem
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(-3.2, -9.5, 6.4, 19, 1.5);
    ctx.roundRect(-9.5, -3.2, 19, 6.4, 1.5);
    ctx.fill();
  } else if (isLaser) {
    // Vertical piercing beam emblem
    ctx.fillStyle = '#7DD3FC';
    ctx.fillRect(-3.5, -10, 7, 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-1.5, -10, 3, 20);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-7, -3);
    ctx.lineTo(0, -10);
    ctx.lineTo(7, -3);
    ctx.stroke();
  } else {
    // Dual diverging spread chevrons emblem
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, 7);
    ctx.lineTo(-4, -7);
    ctx.moveTo(8, 7);
    ctx.lineTo(4, -7);
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-4, -7, 2.2, 0, Math.PI * 2);
    ctx.arc(4, -7, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp explicit text tag underneath capsule
  const tag = isHeal ? 'HEAL' : isLaser ? 'LASER' : 'SPREAD';
  ctx.font = '800 9px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#020617';
  ctx.fillText(tag, 0.8, 25.8);
  ctx.fillStyle = rim;
  ctx.fillText(tag, 0, 25);

  ctx.restore();
}

function drawSeaMonster(
  ctx: CanvasRenderingContext2D,
  m: SeaMonster,
  elapsed: number,
  bossSprites: BossSpriteSet
): void {
  ctx.save();
  ctx.translate(m.x, m.y);

  const hit = m.hitFlash > 0;
  const wiggle = Math.sin(elapsed * 6.5 + m.phase);

  if (m.kind === 'jelly' || m.kind === 'mini') {
    const scale = m.kind === 'mini' ? 0.72 : 1;
    ctx.scale(scale, scale);

    ctx.strokeStyle = hit ? '#FFFFFF' : m.kind === 'mini' ? '#C084FC' : '#34D399';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let t = -2; t <= 2; t++) {
      const tx = t * 6.5;
      ctx.beginPath();
      ctx.moveTo(tx, 6);
      ctx.quadraticCurveTo(tx + wiggle * 5, 16, tx - wiggle * 4, 23);
      ctx.stroke();
    }

    ctx.fillStyle = hit ? '#FFFFFF' : m.kind === 'mini' ? '#9333EA' : '#10B981';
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
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-5.3, -0.8, 1.2, 0, Math.PI * 2);
      ctx.arc(6.7, -0.8, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (m.kind === 'crab') {
    ctx.strokeStyle = hit ? '#FFFFFF' : '#F97316';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const clawLift = wiggle * 4;
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.lineTo(-27, -10 + clawLift);
    ctx.moveTo(16, -2);
    ctx.lineTo(27, -10 - clawLift);
    ctx.stroke();

    ctx.fillStyle = hit ? '#FFFFFF' : '#EA580C';
    ctx.beginPath();
    ctx.arc(-28, -12 + clawLift, 6, 0.4, Math.PI * 1.8);
    ctx.arc(28, -12 - clawLift, 6, 1.4, Math.PI * 2.8);
    ctx.fill();

    ctx.fillStyle = hit ? '#FFFFFF' : '#EF4444';
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 2, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = hit ? '#E2E8F0' : '#991B1B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 3, 13, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    if (!hit) {
      ctx.fillStyle = '#FEF9C3';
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
    ctx.strokeStyle = hit ? '#FFFFFF' : '#67E8F9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(10, -30, 4 + wiggle * 4, -27);
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(4 + wiggle * 4, -27, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hit ? '#FFFFFF' : '#4338CA';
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

    ctx.fillStyle = hit ? '#FFFFFF' : '#6366F1';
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
      ctx.fillStyle = '#FACC15';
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
    const squash = m.hitSquash ?? 0;
    const tilt = m.hitTilt ?? 0;

    if (isDewa) {
      // ================================================================
      // BOSS DEWA — 3-TIER SPLITTING ABYSSAL KRAKEN (1 -> 2 -> 4)
      // Kraken head replaced by centered face-only cutout with thick white edge
      // ================================================================
      const tier: DewaSplitTier = m.splitTier ?? 0;
      const tierCfg = DEWA_SPLIT_TIERS[tier];
      const s = tierCfg.scale;
      const ratio = m.maxHp > 0 ? m.hp / m.maxHp : 0;
      const phase = tier === 2 ? 3 : tier === 1 ? 2 : ratio <= 0.34 ? 3 : ratio <= 0.67 ? 2 : 1;
      const shielded = (m.shieldActiveTimer ?? 0) > 0;
      const telegraphing = m.swoopState === 'telegraph';
      const splitInvuln = (m.splitInvuln ?? 0) > 0;

      if (splitInvuln && Math.floor(elapsed * 24) % 2 === 0) {
        ctx.globalAlpha = 0.7;
      }

      const tentaclePrimary = hit
        ? '#FFFFFF'
        : tier === 2
        ? '#F43F5E'
        : tier === 1
        ? '#E11D48'
        : phase === 3
        ? '#F43F5E'
        : phase === 2
        ? '#FB7185'
        : '#0EA5E9';
      const tentacleSecondary = hit
        ? '#E2E8F0'
        : tier === 2
        ? '#FB923C'
        : tier === 1
        ? '#FB7185'
        : phase === 3
        ? '#FB7185'
        : phase === 2
        ? '#F97316'
        : '#38BDF8';
      const suckerColor = tier >= 1 || phase === 3 ? '#FDE047' : '#BAE6FD';
      const swaySpeed = tier === 2 ? 9.4 : tier === 1 ? 7.6 : phase === 3 ? 9.2 : 6.0;

      const tremble =
        ((phase === 3 ? 2.1 : phase === 2 ? 1.1 : 0.35) + (telegraphing ? 2.8 : 0) + squash * 2.2) *
        s;
      const jitterX = Math.sin(elapsed * 62 + m.phase) * tremble;
      const jitterY = Math.cos(elapsed * 51 + m.phase) * tremble * 0.7;

      // Abyssal Kraken storm aura behind head
      const auraPulse = 1 + Math.sin(elapsed * (phase === 3 ? 16 : 9) + m.phase) * 0.1;
      const auraRadius = 104 * s * auraPulse;
      const auraGrad = ctx.createRadialGradient(0, 0, 32 * s, 0, 0, auraRadius);
      auraGrad.addColorStop(
        0,
        telegraphing
          ? 'rgba(250, 204, 21, 0.56)'
          : tier === 2 || phase === 3
          ? 'rgba(244, 63, 94, 0.50)'
          : tier === 1 || phase === 2
          ? 'rgba(249, 115, 22, 0.42)'
          : 'rgba(14, 165, 233, 0.40)'
      );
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

      // Animated Muscular Kraken Tentacles (10 for Prime, 8 for Split x2, 6 for Swarm x4)
      ctx.lineCap = 'round';
      const pairs = tierCfg.tentaclePairs;
      for (let i = -pairs; i <= pairs; i++) {
        if (i === 0) continue;
        const side = Math.sign(i);
        const rank = Math.abs(i);
        const isOuter = rank >= pairs - 1;
        const startX = i * 14 * s;
        const startY = (isOuter ? 4 + (pairs - rank) * 7 : 26) * s;
        const wave = Math.sin(elapsed * swaySpeed + i * 0.95 + m.phase) * (isOuter ? 22 : 16) * s;
        const ctrlX = startX + side * (isOuter ? 46 : 16) * s + wave;
        const ctrlY = (isOuter ? 34 : 58) * s + (isOuter ? wave * 0.35 : 0);
        const endX = startX * 1.56 + side * (isOuter ? 54 : 16) * s - wave * 0.72;
        const endY = (isOuter ? 74 : 92) * s + (isOuter ? Math.cos(elapsed * swaySpeed + i + m.phase) * 14 * s : 0);

        // Outer dark border stroke for muscular Kraken depth
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.58)';
        ctx.lineWidth = Math.max(6.5, (isOuter ? 13.5 : 11.5) * s);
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

        // Glowing suction-cup accents along each Kraken tentacle
        if (!hit) {
          ctx.fillStyle = suckerColor;
          for (const t of [0.42, 0.68, 0.88]) {
            const mt = 1 - t;
            const px = mt * mt * startX + 2 * mt * t * ctrlX + t * t * endX;
            const py = mt * mt * startY + 2 * mt * t * ctrlY + t * t * endY;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1.4, 2.3 * s), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Giant Curved Kraken Lateral Mantle Fins behind upper head
      ctx.fillStyle = hit ? '#FFFFFF' : tentacleSecondary;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.55)';
      ctx.lineWidth = Math.max(1.4, 2 * s);
      ctx.beginPath();
      ctx.moveTo(-36 * s, -24 * s);
      ctx.quadraticCurveTo(-76 * s, (-54 + wiggle * 8) * s, -98 * s, (-32 + wiggle * 9) * s);
      ctx.quadraticCurveTo(-78 * s, -6 * s, -48 * s, 12 * s);
      ctx.closePath();
      ctx.moveTo(36 * s, -24 * s);
      ctx.quadraticCurveTo(76 * s, (-54 - wiggle * 8) * s, 98 * s, (-32 - wiggle * 9) * s);
      ctx.quadraticCurveTo(78 * s, -6 * s, 48 * s, 12 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // BOSS DEWA Centered Face-Only Cutout (replaces Kraken head, thick white edge, NO circle border)
      const faceW = tierCfg.faceW;
      const faceH = tierCfg.faceH;
      const scaleX = 1 + squash * 0.13;
      const scaleY = 1 - squash * 0.11;

      ctx.save();
      ctx.translate(jitterX, jitterY - 6 * s);
      ctx.rotate(tilt);
      ctx.scale(scaleX, scaleY);

      const dewaMood = resolveDewaMood(m.hp, m.maxHp, tier, m.grimaceTimer ?? 0);
      const dewaSticker =
        dewaMood === 'angry'
          ? bossSprites.dewaAngry ?? bossSprites.dewaMad ?? bossSprites.dewaSerious
          : dewaMood === 'mad'
          ? bossSprites.dewaMad ?? bossSprites.dewaSerious
          : bossSprites.dewaSerious;
      if (dewaSticker) {
        ctx.drawImage(dewaSticker, -faceW / 2, -faceH / 2, faceW, faceH);
      }

      // Subtle phase heat glow or impact flash clipped to the head silhouette
      if (hit || phase >= 2) {
        ctx.save();
        traceHeadSilhouettePath(ctx, 0, 0, faceW * 0.37, faceH * 0.39);
        ctx.clip();
        if (phase >= 2) {
          ctx.fillStyle =
            phase === 3 ? 'rgba(239, 68, 68, 0.22)' : 'rgba(249, 115, 22, 0.11)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        if (hit) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        ctx.restore();
      }

      // Pulsing comic anger vein on Tier 1/2 or enraged Prime
      if (phase >= 2) {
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

      // Prime Dewa Aegis Shield (deflects bananas/lasers briefly at low HP)
      if (shielded) {
        const shieldPulse = 1 + Math.sin(elapsed * 22) * 0.04;
        ctx.save();
        ctx.scale(shieldPulse, shieldPulse);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 4 * s;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.beginPath();
        ctx.arc(0, -4 * s, 72 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(0, -4 * s, 78 * s, elapsed * 3, elapsed * 3 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Individual overhead HP bar on split clones (Tier 1 & Tier 2) so each clone's health is clear
      if (tier >= 1) {
        const bw = tier === 1 ? 66 : 52;
        const barY = -faceH / 2 - 14;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
        ctx.beginPath();
        ctx.roundRect(-bw / 2 - 1, barY - 1, bw + 2, 7, 3);
        ctx.fill();
        ctx.fillStyle = tier === 2 ? '#FB7185' : '#F97316';
        ctx.beginPath();
        ctx.roundRect(-bw / 2, barY, Math.max(3, bw * Math.max(0, ratio)), 5, 2.5);
        ctx.fill();
      }
    } else {
      // ================================================================
      // BOSS GIL (Wave 5) — Centered face-only cutout with thick white edge
      // Replaces the octopus head directly (NO octopus dome, NO circle border)
      // ================================================================
      const baseMood = getBaseBossMood(m.hp, m.maxHp);
      const activeMood = resolveBossMood(m);
      const meta = BOSS_MOOD_META[activeMood];
      const tremble = meta.tremble + (squash > 0.1 ? 2.2 * squash : 0);
      const jitterX = tremble > 0 ? Math.sin(elapsed * 58) * tremble : 0;
      const jitterY = tremble > 0 ? Math.cos(elapsed * 47) * tremble * 0.7 : 0;

      // Fiery rage aura when Mad or Angry
      if (activeMood === 'mad' || activeMood === 'angry') {
        const auraPulse = 1 + Math.sin(elapsed * (activeMood === 'angry' ? 14 : 8)) * 0.08;
        const auraGrad = ctx.createRadialGradient(0, 0, 32, 0, 0, 84 * auraPulse);
        auraGrad.addColorStop(
          0,
          activeMood === 'angry' ? 'rgba(239, 68, 68, 0.55)' : 'rgba(249, 115, 22, 0.35)'
        );
        auraGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 84 * auraPulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // 6 Animated Sweeping Octopus Tentacles emerging directly behind Boss Gil's face
      ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        const sx = i * 17;
        const waveOffset = Math.sin(elapsed * meta.swaySpeed + i * 1.1) * 15;
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.45)';
        ctx.lineWidth = 11.5;
        ctx.beginPath();
        ctx.moveTo(sx, 18);
        ctx.quadraticCurveTo(sx + waveOffset, 46, sx * 1.24 - waveOffset * 0.6, 66);
        ctx.stroke();

        ctx.strokeStyle = hit ? '#FFFFFF' : meta.tentacle;
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(sx, 18);
        ctx.quadraticCurveTo(sx + waveOffset, 46, sx * 1.24 - waveOffset * 0.6, 66);
        ctx.stroke();
      }

      // Side Octopus Crest Fins behind head
      ctx.fillStyle = hit ? '#FFFFFF' : meta.tentacle;
      ctx.beginPath();
      ctx.moveTo(-36, -12);
      ctx.lineTo(-74, -26 + wiggle * 6);
      ctx.lineTo(-48, 12);
      ctx.closePath();
      ctx.moveTo(36, -12);
      ctx.lineTo(74, -26 - wiggle * 6);
      ctx.lineTo(48, 12);
      ctx.closePath();
      ctx.fill();

      // Centered Face-Only Cutout replacing the octopus head (thick white outline, NO circle border)
      const faceW = 102;
      const faceH = 120;
      const chuckleBob = baseMood === 'smile' && squash <= 0.05 ? Math.sin(elapsed * 7) * 1.5 : 0;
      const scaleX = 1 + squash * 0.13;
      const scaleY = 1 - squash * 0.11;

      ctx.save();
      ctx.translate(jitterX, jitterY - 4 + chuckleBob);
      ctx.rotate(tilt);
      ctx.scale(scaleX, scaleY);

      const sprite = bossSprites[activeMood] ?? bossSprites.fallback;
      if (sprite) {
        ctx.drawImage(sprite, -faceW / 2, -faceH / 2, faceW, faceH);
      }

      // Subtle heated flush or white impact flash clipped cleanly to the face silhouette
      if (hit || activeMood === 'mad' || activeMood === 'angry') {
        ctx.save();
        traceHeadSilhouettePath(ctx, 0, 0, faceW * 0.37, faceH * 0.39);
        ctx.clip();
        if (activeMood === 'mad' || activeMood === 'angry') {
          ctx.fillStyle =
            activeMood === 'angry'
              ? 'rgba(239, 68, 68, 0.20)'
              : 'rgba(249, 115, 22, 0.11)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        if (hit) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.44)';
          ctx.fillRect(-faceW / 2, -faceH / 2, faceW, faceH);
        }
        ctx.restore();
      }

      // Mood-Specific Comic FX Overlay
      if (activeMood === 'upset') {
        const dropSlide = ((elapsed * 1.4) % 1) * 10;
        const dropAlpha = 1 - Math.max(0, (dropSlide - 6) / 4);
        ctx.save();
        ctx.globalAlpha = dropAlpha;
        ctx.translate(31, -28 + dropSlide);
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
      } else if (activeMood === 'mad' || activeMood === 'angry') {
        const veinPulse = 1 + Math.sin(elapsed * 14) * 0.18;
        ctx.save();
        ctx.translate(29, -31);
        ctx.scale(veinPulse, veinPulse);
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

      ctx.restore();
    }
  }

  if (m.kind !== 'boss' && m.maxHp > 1 && m.hp < m.maxHp) {
    const bw = 32;
    const ratio = Math.max(0, m.hp / m.maxHp);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(-bw / 2, -m.radius - 11, bw, 4);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-bw / 2, -m.radius - 11, bw * ratio, 4);
  }

  ctx.restore();
}

function drawInkHazard(ctx: CanvasRenderingContext2D, h: InkHazard): void {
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
  const barW = Math.min(isDewa ? 450 : 390, arenaW - 64);
  const barH = 10;
  const bx = (arenaW - barW) / 2;
  const by = 22;

  const totalHp = bosses.reduce((sum, b) => sum + Math.max(0, b.hp), 0);
  const totalMaxHp = bosses.reduce((sum, b) => sum + b.maxHp, 0);
  const ratio = totalMaxHp > 0 ? Math.max(0, totalHp / totalMaxHp) : 0;

  let title = 'BOSS GIL';
  let subLabel = '';
  let subColor = '#FDE047';
  let strokeColor = '#FACC15';
  let gradStart = '#A855F7';
  let gradEnd = '#FACC15';

  if (isDewa) {
    const anyShielded = bosses.some((b) => (b.shieldActiveTimer ?? 0) > 0);
    const maxTier = Math.max(...bosses.map((b) => b.splitTier ?? 0));
    title = 'BOSS DEWA · KRAKEN';
    subLabel = anyShielded
      ? 'SHIELDED'
      : maxTier === 0
      ? 'PRIME'
      : maxTier === 1
      ? `SPLIT ×${bosses.length}`
      : `SWARM ×${bosses.length}`;
    subColor = anyShielded
      ? '#38BDF8'
      : maxTier === 2
      ? '#FB7185'
      : maxTier === 1
      ? '#FB923C'
      : '#7DD3FC';
    strokeColor = anyShielded ? '#38BDF8' : maxTier === 2 ? '#F43F5E' : maxTier === 1 ? '#F97316' : '#0EA5E9';
    gradStart = maxTier === 2 ? '#E11D48' : maxTier === 1 ? '#EA580C' : '#0284C7';
    gradEnd = maxTier === 2 ? '#FACC15' : '#F43F5E';
  } else {
    const mood = resolveBossMood(primary);
    const meta = BOSS_MOOD_META[mood];
    subLabel = meta.label;
    subColor = meta.labelColor;
    strokeColor = meta.rimColor;
    gradStart = meta.tentacle;
    gradEnd = meta.rimColor;
  }

  ctx.save();
  ctx.fillStyle = 'rgba(7, 23, 40, 0.88)';
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(bx - 12, by - 12, barW + 24, 34, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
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
  bossSprites: BossSpriteSet
): void {
  const { arenaW: w, arenaH: h } = sim;
  ctx.save();

  if (sim.shakeTime > 0) {
    const mag = 4.5 * (sim.shakeTime / 0.22);
    ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
  }

  drawOceanOverlay(ctx, w, h, sim.elapsed);

  drawLaserBeams(ctx, sim.lasers);

  for (const drop of sim.powerUps) {
    drawPowerUpDrop(ctx, drop, sim.elapsed);
  }

  for (const hz of sim.hazards) {
    drawInkHazard(ctx, hz);
  }

  for (const b of sim.bananas) {
    drawBananaProjectile(ctx, b);
  }

  for (const m of sim.monsters) {
    drawSeaMonster(ctx, m, sim.elapsed, bossSprites);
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

  // Boss HP Bar (aggregates all active Boss Dewa clones cleanly)
  const activeBosses = sim.monsters.filter((m) => m.kind === 'boss');
  if (activeBosses.length > 0) {
    drawBossBar(ctx, activeBosses, w);
  }

  // Brief Wave Announcement Banner (non-blocking)
  if (sim.waveBannerTimer > 0 && sim.status === 'PLAYING') {
    const fade = Math.min(1, sim.waveBannerTimer / 0.35);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(6, 20, 36, 0.72)';
    ctx.fillRect(0, h * 0.42 - 22, w, 44);
    ctx.fillStyle = '#FACC15';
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
    dewaSerious: null,
    dewaMad: null,
    dewaAngry: null,
    fallback: null,
  });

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
        prev.loadout.laserLevel === sim.ship.loadout.laserLevel &&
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
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderArena(ctx, sim, bossSpritesRef.current);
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
      sim.input.spaceFire = false;
      sim.input.pointerFire = false;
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

      m.hp -= dmg;
      m.hitFlash = 0.09;
      if (m.kind === 'boss') {
        m.grimaceTimer = 0.22;
        m.hitSquash = 1.0;
        m.hitTilt = Math.max(-0.22, Math.min(0.22, ((m.x - hitX) / Math.max(30, m.radius)) * 0.22));
      }
      addBurstParticles(sim, hitX, hitY, 6, ['#FACC15', '#FEF08A', '#E0F2FE'], 'peel', 0.8);

      if (m.hp > 0) {
        return false;
      }

      sim.monsters.splice(monsterIndex, 1);
      sim.monstersDefeated += 1;
      awardPoints(sim, m.points);

      if (m.kind === 'boss') {
        if (m.bossId === 'dewa') {
          const tier: DewaSplitTier = m.splitTier ?? 0;
          const children = getDewaSplitChildren({
            x: m.x,
            y: m.y,
            splitTier: tier,
            arenaW: sim.arenaW,
            arenaH: sim.arenaH,
          });

          if (children.length > 0) {
            // Boss Dewa splits into 2 smaller Krakens! (75 -> 2x40 -> 4x22)
            sim.shakeTime = 0.22;
            addBurstParticles(
              sim,
              m.x,
              m.y,
              28,
              ['#38BDF8', '#FB7185', '#FACC15', '#FFFFFF'],
              'peel',
              1.35
            );
            addSplashRing(sim, m.x, m.y, '#38BDF8', 46);
            addSplashRing(sim, m.x, m.y, '#FACC15', 28);
            addPopup(sim, m.x, m.y - 18, `KRAKEN SPLIT! ×2`, '#FDE047');
            addPopup(sim, m.x, m.y + 8, `+${m.points}`, '#7DD3FC');

            for (const childSpec of children) {
              pendingSpawns.push(createDewaCloneMonster(sim, childSpec));
            }
            trySpawnPowerUp(sim, m.x, m.y, 'boss_split');
            return true;
          }

          // Tier 2 mini Dewa defeated! Victory only when ALL Boss Dewa clones are eliminated
          addBurstParticles(
            sim,
            m.x,
            m.y,
            34,
            ['#FACC15', '#FB7185', '#38BDF8', '#FFFFFF'],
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
            sim.hazards = [];
            addBurstParticles(
              sim,
              m.x,
              m.y,
              52,
              ['#FACC15', '#FEF08A', '#38BDF8', '#FB7185', '#FFFFFF'],
              'circle',
              1.7
            );
            addSplashRing(sim, m.x, m.y, '#38BDF8', 58);
            sim.victoryDelay = 0.85;
          } else {
            trySpawnPowerUp(sim, m.x, m.y, 'boss_defeat');
          }
          return true;
        }

        // Boss Gil defeated -> clear minions/hazards, rare power-up chance, advance to Wave 6!
        sim.monsters = [];
        sim.hazards = [];
        addBurstParticles(
          sim,
          m.x,
          m.y,
          42,
          ['#FACC15', '#FEF08A', '#C084FC', '#38BDF8', '#FFFFFF'],
          'peel',
          1.55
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
        addSplashRing(sim, m.x, m.y, '#FACC15', 52);
        addSplashRing(sim, m.x, m.y, '#38BDF8', 32);
        addPopup(sim, m.x, m.y - 16, `+${m.points}`, '#FACC15');
        addPopup(sim, m.x, m.y + 14, 'BOSS GIL DEFEATED!', '#34D399');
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

  const triggerWeaponFire = useCallback(
    (sim: SimState) => {
      const firedBeams = fireStackedWeapons(sim);
      if (firedBeams.length === 0) return;

      for (const beam of firedBeams) {
        // Piercing laser vaporizes aligned ink hazards cleanly
        for (let hi = sim.hazards.length - 1; hi >= 0; hi--) {
          const hz = sim.hazards[hi];
          if (hz.y < sim.ship.y - 12 && Math.abs(hz.x - beam.x) <= beam.halfWidth + hz.radius) {
            sim.hazards.splice(hi, 1);
            awardPoints(sim, 25);
            addBurstParticles(sim, hz.x, hz.y, 6, ['#38BDF8', '#E0F2FE', '#FACC15'], 'circle', 0.8);
            addPopup(sim, hz.x, hz.y - 8, '+25', '#7DD3FC');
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
            shielded: m.kind === 'boss' && m.bossId === 'dewa' && (m.shieldActiveTimer ?? 0) > 0,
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
    [applyMonsterHit, awardPoints]
  );

  const stepSimulation = useCallback(
    (sim: SimState, dt: number) => {
      const { arenaW: W, arenaH: H } = sim;
      sim.elapsed += dt;
      if (sim.waveBannerTimer > 0) sim.waveBannerTimer = Math.max(0, sim.waveBannerTimer - dt);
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
          sim.input.spaceFire = false;
          sim.input.pointerFire = false;
        }
        return;
      }

      // Ship steering (Keyboard A/D / Arrows OR Optional Mouse X)
      const { ship, input } = sim;
      ship.y = H - 46;
      if (ship.fireCooldown > 0) ship.fireCooldown = Math.max(0, ship.fireCooldown - dt);
      if (ship.invulnTimer > 0) ship.invulnTimer = Math.max(0, ship.invulnTimer - dt);
      if (ship.recoil > 0) ship.recoil = Math.max(0, ship.recoil - dt * 26);
      if (ship.muzzleFlash > 0) ship.muzzleFlash = Math.max(0, ship.muzzleFlash - dt);

      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const prevX = ship.x;
      if (moveDir !== 0) {
        ship.x += moveDir * SHIP_SPEED * dt;
      } else if (input.mouseX !== null) {
        const diff = input.mouseX - ship.x;
        const maxStep = SHIP_SPEED * 1.45 * dt;
        if (Math.abs(diff) <= maxStep) {
          ship.x = input.mouseX;
        } else {
          ship.x += Math.sign(diff) * maxStep;
        }
      }

      const minX = SHIP_HALF_W + 14;
      const maxX = W - SHIP_HALF_W - 14;
      ship.x = Math.max(minX, Math.min(maxX, ship.x));
      ship.vx = dt > 0 ? (ship.x - prevX) / dt : 0;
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

      // Advance Boss ink hazards
      for (let i = sim.hazards.length - 1; i >= 0; i--) {
        const hz = sim.hazards[i];
        hz.x += hz.vx * dt;
        hz.y += hz.vy * dt;
        hz.pulse += dt;

        let shotDown = false;
        for (let bi = sim.bananas.length - 1; bi >= 0; bi--) {
          const b = sim.bananas[bi];
          const dx = b.x - hz.x;
          const dy = b.y - hz.y;
          const rr = b.radius + hz.radius;
          if (dx * dx + dy * dy <= rr * rr) {
            sim.bananas.splice(bi, 1);
            sim.hazards.splice(i, 1);
            awardPoints(sim, 25);
            addBurstParticles(sim, hz.x, hz.y, 7, ['#E879F9', '#FACC15', '#FFFFFF'], 'peel', 0.75);
            addPopup(sim, hz.x, hz.y - 8, '+25', '#F5D0FE');
            shotDown = true;
            break;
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
            // BOSS DEWA (Wave 6) — 3-TIER SPLITTING KRAKEN AI (1 -> 2 -> 4)
            // ============================================================
            if (m.splitInvuln && m.splitInvuln > 0) {
              m.splitInvuln = Math.max(0, m.splitInvuln - dt);
            }
            const tier: DewaSplitTier = m.splitTier ?? 0;
            const ratio = m.maxHp > 0 ? m.hp / m.maxHp : 0;
            const phase = tier === 2 ? 3 : tier === 1 ? 2 : ratio <= 0.34 ? 3 : ratio <= 0.67 ? 2 : 1;
            const baseTargetY = Math.min(
              235,
              Math.max(138, Math.min(182, Math.max(150, H * 0.27)) + (m.laneOffsetY ?? 0))
            );
            const marginX = m.radius + 36;

            if (m.shieldActiveTimer && m.shieldActiveTimer > 0) {
              m.shieldActiveTimer = Math.max(0, m.shieldActiveTimer - dt);
            }

            if (m.y < baseTargetY && (m.swoopState ?? 'idle') === 'idle') {
              m.y = Math.min(baseTargetY, m.y + m.vy * dt);
            } else {
              const speedMult = tier === 2 ? 1.18 : tier === 1 ? 1.12 : phase === 3 ? 1.45 : phase === 2 ? 1.25 : 1.05;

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
                m.y = baseTargetY + Math.sin(sim.elapsed * (tier === 2 ? 3.5 : 2.6) + m.phase) * 12;

                if ((tier === 0 && phase >= 2) || tier === 1) {
                  m.swoopCooldown = (m.swoopCooldown ?? 5.5) - dt;
                  if (m.swoopCooldown <= 0) {
                    m.swoopState = 'telegraph';
                    m.swoopTimer = 0.62;
                    addPopup(sim, m.x, m.y - m.radius - 8, 'KRAKEN SLAM!', '#FDE047');
                  }
                }
              } else if (swoopState === 'telegraph') {
                m.swoopTimer = (m.swoopTimer ?? 0) - dt;
                const trackDx = ship.x - m.x;
                m.x += Math.sign(trackDx) * Math.min(Math.abs(trackDx), 115 * dt);
                if (m.swoopTimer <= 0) {
                  m.swoopState = 'diving';
                }
              } else if (swoopState === 'diving') {
                const diveLimitY = Math.min(H - 138, H * 0.6);
                m.y += (tier === 0 ? 470 : 410) * dt;
                if (m.y >= diveLimitY) {
                  m.y = diveLimitY;
                  m.swoopState = 'returning';
                  sim.shakeTime = 0.18;
                  addSplashRing(sim, m.x, m.y + 24, '#FB7185', 38);
                  const slamSpreads = tier === 0 ? [-150, -60, 60, 150] : [-100, 100];
                  for (const sx of slamSpreads) {
                    sim.hazards.push({
                      x: m.x,
                      y: m.y + 24,
                      vx: sx,
                      vy: 230,
                      radius: 9,
                      pulse: Math.random() * 3,
                      variant: 'kraken',
                    });
                  }
                }
              } else if (swoopState === 'returning') {
                m.y -= 310 * dt;
                if (m.y <= baseTargetY) {
                  m.y = baseTargetY;
                  m.swoopState = 'idle';
                  m.swoopCooldown = tier === 0 ? 5.2 : 7.0;
                }
              }

              // Prime Dewa Aegis Shield in low HP (never active on split swarm to keep 2x/4x readable)
              if (tier === 0 && phase === 3 && (m.shieldActiveTimer ?? 0) <= 0) {
                m.shieldCooldown = (m.shieldCooldown ?? 5.8) - dt;
                if (m.shieldCooldown <= 0) {
                  m.shieldActiveTimer = 1.05;
                  m.shieldCooldown = 6.8;
                  addSplashRing(sim, m.x, m.y, '#38BDF8', 56);
                  addPopup(sim, m.x, m.y - 68, 'KRAKEN AEGIS!', '#38BDF8');
                  for (let k = 0; k < 6; k++) {
                    const ang = Math.PI * 0.18 + (k / 5) * (Math.PI * 0.64);
                    sim.hazards.push({
                      x: m.x,
                      y: m.y + 24,
                      vx: Math.cos(ang) * 230,
                      vy: Math.sin(ang) * 230,
                      radius: 9,
                      pulse: k * 0.5,
                      variant: 'kraken',
                    });
                  }
                }
              }

              // Rising ear steam on enraged Prime or Split clones
              if (phase >= 2) {
                m.steamTimer = (m.steamTimer ?? 0) - dt;
                if (m.steamTimer <= 0) {
                  m.steamTimer = tier === 2 ? 0.28 : phase === 3 ? 0.12 : 0.22;
                  const s = DEWA_SPLIT_TIERS[tier].scale;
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
                        color: 'rgba(254, 202, 202, 0.78)',
                        shape: 'circle',
                        angle: 0,
                        spin: 0,
                      });
                    }
                  }
                }
              }

              // Scaled Kraken Barrages (keeps 1 -> 2 -> 4 chaotic yet dodgeable!)
              m.attackCooldown -= dt;
              if (m.attackCooldown <= 0) {
                m.barrageToggle = ((m.barrageToggle ?? 0) + 1) % 3;
                if (tier === 0) {
                  m.attackCooldown = phase === 3 ? 0.92 : phase === 2 ? 1.12 : 1.3;
                } else if (tier === 1) {
                  m.attackCooldown = 1.48 + Math.random() * 0.28;
                } else {
                  m.attackCooldown = 1.95 + Math.random() * 0.5;
                }

                if (m.barrageToggle === 0 && tier < 2) {
                  const fan =
                    tier === 0
                      ? phase === 3
                        ? [-145, -88, -32, 32, 88, 145]
                        : [-120, -60, 0, 60, 120]
                      : [-76, 0, 76];
                  for (const sx of fan) {
                    sim.hazards.push({
                      x: m.x + sx * 0.2,
                      y: m.y + m.radius * 0.65,
                      vx: sx,
                      vy: tier === 0 ? 250 : 225,
                      radius: 9,
                      pulse: Math.random() * 3,
                      variant: 'kraken',
                    });
                  }
                } else {
                  const dx = ship.x - m.x;
                  const dy = Math.max(80, ship.y - (m.y + 30));
                  const dist = Math.hypot(dx, dy) || 1;
                  const speed = tier === 2 ? 255 : tier === 1 ? 270 : 285;
                  const baseVx = (dx / dist) * speed;
                  const baseVy = (dy / dist) * speed;
                  const offsets = tier === 0 ? [-50, 0, 50] : tier === 1 ? [-32, 32] : [0];
                  for (const ox of offsets) {
                    sim.hazards.push({
                      x: m.x + ox * 0.3,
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

              // Minion summons only on Prime Dewa so 2x/4x Kraken splits stay the star of the arena
              if (tier === 0) {
                m.spawnCooldown -= dt;
                if (m.spawnCooldown <= 0 && sim.monsters.length < 5) {
                  m.spawnCooldown = 5.0;
                  for (const offset of [-72, 72]) {
                    const mx = Math.max(70, Math.min(W - 70, m.x + offset));
                    newMinions.push({
                      id: sim.nextEntityId++,
                      kind: 'mini',
                      x: mx,
                      y: m.y + 44,
                      baseX: mx,
                      vx: 0,
                      vy: 78,
                      swayAmp: 50,
                      swayFreq: 2.6,
                      phase: Math.random() * Math.PI * 2,
                      hp: 1,
                      maxHp: 1,
                      radius: 16,
                      points: 80,
                      hitFlash: 0,
                      attackCooldown: 99,
                      spawnCooldown: 99,
                    });
                  }
                }
              }
            }
          } else {
            // ============================================================
            // BOSS GIL (Wave 5) — Expressive 4-Mood Octopus Boss AI
            // ============================================================
            const mood = getBaseBossMood(m.hp, m.maxHp);
            const enraged = mood === 'mad' || mood === 'angry';
            const targetY = Math.min(172, Math.max(140, H * 0.25));
            if (m.y < targetY) {
              m.y = Math.min(targetY, m.y + m.vy * dt);
            } else {
              const speedMult =
                mood === 'angry' ? 1.55 : mood === 'mad' ? 1.28 : mood === 'upset' ? 1.12 : 1;
              m.x += m.vx * speedMult * dt;
              if (m.x < 102) {
                m.x = 102;
                m.vx = Math.abs(m.vx);
              } else if (m.x > W - 102) {
                m.x = W - 102;
                m.vx = -Math.abs(m.vx);
              }
              m.y = targetY + Math.sin(sim.elapsed * 2.2) * 10;

              // Emit rising comic steam puffs from both ears when Mad (gentle) or Angry (intense!)
              if (mood === 'mad' || mood === 'angry') {
                m.steamTimer = (m.steamTimer ?? 0) - dt;
                if (m.steamTimer <= 0) {
                  m.steamTimer = mood === 'angry' ? 0.09 : 0.24;
                  for (const dir of [-1, 1]) {
                    if (sim.particles.length < 230) {
                      sim.particles.push({
                        x: m.x + dir * 47,
                        y: m.y - 4 + (Math.random() - 0.5) * 6,
                        vx: dir * (42 + Math.random() * 34),
                        vy: -(38 + Math.random() * 34),
                        life: 0.45 + Math.random() * 0.22,
                        maxLife: 0.65,
                        size: mood === 'angry' ? 7 + Math.random() * 4 : 4.5 + Math.random() * 3,
                        color: mood === 'angry' ? 'rgba(248, 250, 252, 0.85)' : 'rgba(226, 232, 240, 0.65)',
                        shape: 'circle',
                        angle: 0,
                        spin: 0,
                      });
                    }
                  }
                }
              }

              m.attackCooldown -= dt;
              if (m.attackCooldown <= 0) {
                m.attackCooldown = mood === 'angry' ? 1.05 : mood === 'mad' ? 1.28 : 1.62;
                const spread = enraged ? [-68, 0, 68] : [-44, 44];
                for (const sx of spread) {
                  sim.hazards.push({
                    x: m.x + sx * 0.35,
                    y: m.y + 42,
                    vx: sx,
                    vy: mood === 'angry' ? 232 : mood === 'mad' ? 210 : 185,
                    radius: 9,
                    pulse: Math.random() * 3,
                    variant: 'ink',
                  });
                }
              }

              if (m.hp <= m.maxHp * 0.65) {
                m.spawnCooldown -= dt;
                if (m.spawnCooldown <= 0 && sim.monsters.length < 5) {
                  m.spawnCooldown = mood === 'angry' ? 4.2 : 5.8;
                  for (const offset of [-64, 64]) {
                    const mx = Math.max(70, Math.min(W - 70, m.x + offset));
                    newMinions.push({
                      id: sim.nextEntityId++,
                      kind: 'mini',
                      x: mx,
                      y: m.y + 34,
                      baseX: mx,
                      vx: 0,
                      vy: 66,
                      swayAmp: 46,
                      swayFreq: 2.6,
                      phase: Math.random() * Math.PI * 2,
                      hp: 1,
                      maxHp: 1,
                      radius: 16,
                      points: 75,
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
          m.y += m.vy * dt;
          m.x = m.baseX + Math.sin(sim.elapsed * m.swayFreq + m.phase) * m.swayAmp;
          m.x = Math.max(m.radius + 14, Math.min(W - m.radius - 14, m.x));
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

      // Wave progression when all monsters cleared
      if (sim.monsters.length === 0 && sim.victoryDelay <= 0) {
        if (sim.wave < MAX_WAVES) {
          sim.waveClearDelay += dt;
          if (sim.waveClearDelay >= 0.75) {
            sim.waveClearDelay = 0;
            sim.wave += 1;
            spawnWaveEntities(sim, sim.wave);
          }
        }
      }
    },
    [applyMonsterHit, awardPoints, damageHull, triggerWeaponFire]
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

  const startNewRound = useCallback(() => {
    blurActiveElement();
    const best = readBestScore();
    const { w, h } = measureStage();
    const fresh = createInitialSim(best, w, h);
    let initialWave = 1;
    let initialSplit = 0;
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
      } else if (weaponParam === 'laser') {
        fresh.ship.loadout.laserLevel = 1;
      }
      const spreadParam = qs.get('bananaSpread');
      const parsedSpread = spreadParam ? parseInt(spreadParam, 10) : -1;
      if (parsedSpread === 1 || parsedSpread === 2) {
        fresh.ship.loadout.spreadLevel = parsedSpread as SpreadLevel;
      }
      const laserParam = qs.get('bananaLaser');
      const parsedLaser = laserParam ? parseInt(laserParam, 10) : -1;
      if (parsedLaser === 1 || parsedLaser === 2) {
        fresh.ship.loadout.laserLevel = parsedLaser as LaserLevel;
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
      const dropParam = qs.get('bananaDrop');
      if (dropParam === 'twin' || dropParam === 'laser' || dropParam === 'heal') {
        fresh.powerUps.push({
          id: fresh.nextEntityId++,
          x: w * 0.62,
          y: h * 0.48,
          baseX: w * 0.62,
          vy: 42,
          phase: 0,
          kind: dropParam,
          radius: 17,
        });
      }
    } catch {
      initialWave = 1;
    }
    fresh.wave = initialWave;
    spawnWaveEntities(fresh, initialWave);
    if (initialWave === 6 && initialSplit > 0) {
      // Optional verification setup to inspect Tier 1 (2x40 HP) or Tier 2 (4x22 HP) Kraken splits
      const tier1Specs = getDewaSplitChildren({
        x: w / 2,
        y: 170,
        splitTier: 0,
        arenaW: w,
        arenaH: h,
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
  }, [drawCurrentFrame, measureStage, startLoop, syncHudFromSim]);

  const handleResume = useCallback(() => {
    const sim = simRef.current;
    if (!sim || sim.status !== 'PAUSED') return;
    blurActiveElement();
    clearInputs();
    sim.status = 'PLAYING';
    syncHudFromSim(sim);
    startLoop();
  }, [clearInputs, startLoop, syncHudFromSim]);

  const handleImmediateExit = useCallback(() => {
    stopLoop();
    clearInputs();
    simRef.current = null;
    onClose();
  }, [clearInputs, onClose, stopLoop]);

  // Preload & pre-bake centered face-only cutouts with thick white edges for Boss Gil & Boss Dewa
  useEffect(() => {
    if (!open) return;
    let active = true;

    const entries: Array<[keyof BossSpriteSet, string]> = [
      ['smile', bossGilSmileUrl],
      ['upset', bossGilUpsetUrl],
      ['mad', bossGilMadUrl],
      ['angry', bossGilAngryUrl],
      ['dewaSerious', bossDewaSeriousUrl],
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

  // Lifecycle: Initialize when opened, observe stage resizes, guaranteed teardown on close/unmount
  useEffect(() => {
    if (!open) {
      stopLoop();
      simRef.current = null;
      return;
    }

    startNewRound();

    const stage = stageRef.current;
    let observer: ResizeObserver | null = null;
    if (stage && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        const sim = simRef.current;
        if (!sim) return;
        const { w, h } = measureStage();
        if (w === sim.arenaW && h === sim.arenaH) return;
        const scaleX = w / sim.arenaW;
        sim.arenaW = w;
        sim.arenaH = h;
        sim.ship.x = Math.max(SHIP_HALF_W + 14, Math.min(w - SHIP_HALF_W - 14, sim.ship.x * scaleX));
        sim.ship.y = h - 46;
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
  }, [drawCurrentFrame, measureStage, open, startNewRound, stopLoop]);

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
      } else if (e.key === 'ArrowRight' || lower === 'd') {
        e.preventDefault();
        sim.input.right = true;
        sim.input.mouseX = null;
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

  const mapPointerToArenaX = (clientX: number): number | null => {
    const canvas = canvasRef.current;
    const sim = simRef.current;
    if (!canvas || !sim) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const ratio = (clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(sim.arenaW, ratio * sim.arenaW));
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim || sim.status !== 'PLAYING') return;
    if (
      sim.input.lastPointerClientX !== null &&
      Math.abs(e.clientX - sim.input.lastPointerClientX) < 2
    ) {
      return;
    }
    sim.input.lastPointerClientX = e.clientX;
    const arenaX = mapPointerToArenaX(e.clientX);
    if (arenaX !== null) {
      sim.input.mouseX = arenaX;
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const sim = simRef.current;
    if (!sim || sim.status !== 'PLAYING') return;
    blurActiveElement();
    const arenaX = mapPointerToArenaX(e.clientX);
    if (arenaX !== null) {
      sim.input.mouseX = arenaX;
    }
    sim.input.pointerFire = true;
    triggerWeaponFire(sim);
  };

  const handleCanvasPointerLeave = () => {
    const sim = simRef.current;
    if (!sim) return;
    sim.input.pointerFire = false;
  };

  const waveStatusLabel =
    hud.status === 'PAUSED'
      ? `Wave ${hud.wave}/${MAX_WAVES} · PAUSED`
      : hud.status === 'VICTORY'
      ? 'VICTORY'
      : hud.status === 'GAME_OVER'
      ? `Wave ${hud.wave}/${MAX_WAVES} · SUNK`
      : hud.wave === 6
      ? `Wave 6/${MAX_WAVES} · BOSS DEWA`
      : hud.wave === 5
      ? `Wave 5/${MAX_WAVES} · BOSS GIL`
      : `Wave ${hud.wave} / ${MAX_WAVES}`;

  return (
    <div
      className="absolute inset-0 z-[70] flex flex-col select-none bg-[#06182C]/55 backdrop-blur-[7px] text-white overflow-hidden"
      role="region"
      aria-label="Banana Broadside Overlay"
    >
      {/* Slim Single-Row Translucent Top HUD Bar — docked directly along the app window top edge */}
      <div
        className="px-3 py-1.5 border-b flex items-center justify-between gap-2.5 shrink-0 bg-[#071B30]/75 border-sky-300/20 overflow-x-auto"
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
                  hud.loadout.spreadLevel > 0 && hud.loadout.laserLevel > 0
                    ? '#67E8F9'
                    : hud.loadout.laserLevel > 0
                    ? '#38BDF8'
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
                    : hud.wave === 6
                    ? '#FB7185'
                    : hud.wave === 5
                    ? '#D8B4FE'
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

        {/* Close / Exit Button */}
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

      {/* Full-Window Translucent Ocean Playfield Over Blurred LabTools */}
      <div ref={stageRef} className="relative flex-1 min-h-0 w-full">
        <canvas
          ref={canvasRef}
          onPointerMove={handleCanvasPointerMove}
          onPointerDown={handleCanvasPointerDown}
          onPointerLeave={handleCanvasPointerLeave}
          className="block w-full h-full cursor-crosshair touch-none"
        />

        {/* PAUSED OVERLAY (1st Escape) */}
        {hud.status === 'PAUSED' && (
          <div className="absolute inset-0 bg-[#061526]/45 flex items-center justify-center p-4">
            <div className="w-full max-w-[330px] rounded-[10px] border border-sky-300/30 bg-[#081C32]/90 px-6 py-5 text-center text-white shadow-2xl">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky-300">
                Wave {hud.wave} of {MAX_WAVES}
              </div>
              <h2 className="mt-1 text-[22px] font-extrabold tracking-tight">
                Paused
              </h2>
              <p className="mt-1.5 text-[12.5px] text-slate-300">
                Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-[11px] text-amber-300">Esc</kbd> again to exit back to LabTools.
              </p>
              <div className="mt-4 flex items-center justify-center gap-2.5">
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
                  onClick={handleImmediateExit}
                  className="h-[34px] px-4 rounded-[7px] border border-slate-500/60 bg-slate-800/80 hover:bg-slate-700 text-slate-100 text-[12.5px] font-semibold cursor-pointer inline-flex items-center gap-1.5"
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
            <div className="w-full max-w-[370px] rounded-[10px] border border-sky-300/30 bg-[#081C32]/92 px-6 py-5 text-center text-white shadow-2xl">
              {hud.status === 'VICTORY' ? (
                <>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                    <Trophy size={13} />
                    <span>All {MAX_WAVES} Waves Cleared</span>
                  </div>
                  <h2 className="mt-1 text-[24px] font-extrabold tracking-tight text-amber-300">
                    Victory
                  </h2>
                  <p className="mt-1 text-[12.5px] text-slate-300">
                    You conquered BOSS GIL and the Kraken BOSS DEWA!
                  </p>
                </>
              ) : (
                <>
                  <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-rose-300">
                    Hull Breached · Wave {hud.wave} / {MAX_WAVES}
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
                    {hud.status === 'VICTORY' ? 'Hull Bonus' : 'Wave Reached'}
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
                  onClick={startNewRound}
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
          <strong className="text-white">Move:</strong> A / D, ← / → or Mouse
          <span className="mx-2 opacity-50">·</span>
          <strong className="text-white">Attack:</strong> Spacebar or Click
        </div>
        <div>
          <strong className="text-white">Esc:</strong> Pause (press twice to exit)
        </div>
      </div>
    </div>
  );
};
