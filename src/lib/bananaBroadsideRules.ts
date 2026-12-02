export type SpecialWeaponType = 'laser' | 'flash' | 'torpedo' | 'nikon';
export const ALL_SPECIAL_WEAPONS: readonly SpecialWeaponType[] = [
  'laser',
  'flash',
  'torpedo',
  'nikon',
] as const;

export type PowerUpKind = 'twin' | SpecialWeaponType | 'heal';
export type SpreadLevel = 0 | 1 | 2;
export type SpecialLevel = 0 | 1 | 2 | 3;
export type LaserLevel = SpecialLevel;
export type DewaSplitTier = 0 | 1 | 2;
export type BossId = 'graffi' | 'gil' | 'dewa';
export type UnifiedBossMood = 'smile' | 'upset' | 'mad' | 'angry';

export const MAX_STAGES = 60;
export const MAX_HULL_DEFAULT = 5;
export const BANANA_SAVE_STORAGE_KEY = 'labtools_banana_broadside_save_v1';
export const BANANA_SAVE_VERSION = 2;

// Tanky yet fair Iris Eye Art orb durability (5 hits standard Stage 10, 8 hits mutated Stage 40)
export const IRIS_ORB_HP_STANDARD = 5;
export const IRIS_ORB_HP_MUTATED = 8;

export function getIrisOrbMaxHp(isMutated: boolean): number {
  return isMutated ? IRIS_ORB_HP_MUTATED : IRIS_ORB_HP_STANDARD;
}

export function applyHazardDamage(
  hp: number,
  damage: number
): { nextHp: number; broken: boolean } {
  const nextHp = Math.max(0, hp - Math.max(0, damage));
  return { nextHp, broken: nextHp <= 0 };
}

// Stage 10, 20, 30 Standard Boss HP & Stage 40, 50, 60 Mutated Boss HP
export const GRAFFI_MAX_HP = 520;
export const MUTATED_GRAFFI_MAX_HP = 920;
export const GIL_MAX_HP = 680;
export const MUTATED_GIL_MAX_HP = 1150;

export interface WeaponLoadout {
  spreadLevel: SpreadLevel;
  specialWeapon: SpecialWeaponType | null;
  specialLevel: SpecialLevel;
}

export const DEFAULT_LOADOUT: WeaponLoadout = {
  spreadLevel: 0,
  specialWeapon: null,
  specialLevel: 0,
};

export function isSpecialWeaponType(value: unknown): value is SpecialWeaponType {
  return value === 'laser' || value === 'flash' || value === 'torpedo' || value === 'nikon';
}

export interface BossStageConfig {
  wave: number;
  bossId: BossId;
  isMutated: boolean;
  displayName: string;
  hudName: string;
  bannerText: string;
  maxHp: number;
  radius: number;
  scale: number;
  points: number;
  accentColor: string;
}

export const BOSS_STAGE_CONFIGS: Record<number, BossStageConfig> = {
  10: {
    wave: 10,
    bossId: 'graffi',
    isMutated: false,
    displayName: 'GRAFFI STAR',
    hudName: 'GRAFFI STAR',
    bannerText: 'STAGE 10 BOSS — GRAFFI STAR',
    maxHp: GRAFFI_MAX_HP,
    radius: 58,
    scale: 1.0,
    points: 2600,
    accentColor: '#FBBF24',
  },
  20: {
    wave: 20,
    bossId: 'gil',
    isMutated: false,
    displayName: 'BOSS GIL',
    hudName: 'BOSS GIL',
    bannerText: 'STAGE 20 BOSS — BOSS GIL',
    maxHp: GIL_MAX_HP,
    radius: 56,
    scale: 1.0,
    points: 3200,
    accentColor: '#D8B4FE',
  },
  30: {
    wave: 30,
    bossId: 'dewa',
    isMutated: false,
    displayName: 'BOSS DEWA',
    hudName: 'BOSS DEWA',
    bannerText: 'STAGE 30 BOSS — BOSS DEWA · THE KRAKEN',
    maxHp: 540,
    radius: 62,
    scale: 1.0,
    points: 2400,
    accentColor: '#FB7185',
  },
  40: {
    wave: 40,
    bossId: 'graffi',
    isMutated: true,
    displayName: 'MUTATED GRAFFI STAR',
    hudName: 'MUTATED GRAFFI STAR',
    bannerText: 'STAGE 40 — MUTATED GRAFFI STAR',
    maxHp: MUTATED_GRAFFI_MAX_HP,
    radius: 74,
    scale: 1.28,
    points: 5400,
    accentColor: '#F472B6',
  },
  50: {
    wave: 50,
    bossId: 'gil',
    isMutated: true,
    displayName: 'MUTATED BOSS GIL',
    hudName: 'MUTATED BOSS GIL',
    bannerText: 'STAGE 50 — MUTATED BOSS GIL',
    maxHp: MUTATED_GIL_MAX_HP,
    radius: 72,
    scale: 1.28,
    points: 6400,
    accentColor: '#E879F9',
  },
  60: {
    wave: 60,
    bossId: 'dewa',
    isMutated: true,
    displayName: 'MUTATED BOSS DEWA',
    hudName: 'MUTATED BOSS DEWA',
    bannerText: 'FINAL STAGE 60 — MUTATED BOSS DEWA',
    maxHp: 820,
    radius: 76,
    scale: 1.26,
    points: 4500,
    accentColor: '#FB7185',
  },
};

export function getBossStageConfig(wave: number): BossStageConfig | null {
  return BOSS_STAGE_CONFIGS[wave] ?? null;
}

export interface DewaTierConfig {
  tier: DewaSplitTier;
  hp: number;
  radius: number;
  faceW: number;
  faceH: number;
  tentaclePairs: number; // total tentacles = tentaclePairs * 2
  scale: number;
  points: number;
  baseSpeedX: number;
  attackCooldown: number;
}

export const DEWA_SPLIT_TIERS: Record<DewaSplitTier, DewaTierConfig> = {
  0: {
    tier: 0,
    hp: 540,
    radius: 62,
    faceW: 112,
    faceH: 132,
    tentaclePairs: 5, // 10 tentacles
    scale: 1.0,
    points: 2400,
    baseSpeedX: 218,
    attackCooldown: 0.6,
  },
  1: {
    tier: 1,
    hp: 280,
    radius: 48,
    faceW: 88,
    faceH: 104,
    tentaclePairs: 4, // 8 tentacles
    scale: 0.78,
    points: 1600,
    baseSpeedX: 238,
    attackCooldown: 0.88,
  },
  2: {
    tier: 2,
    hp: 145,
    radius: 36,
    faceW: 66,
    faceH: 78,
    tentaclePairs: 3, // 6 tentacles
    scale: 0.58,
    points: 1150,
    baseSpeedX: 256,
    attackCooldown: 1.15,
  },
};

export const MUTATED_DEWA_SPLIT_TIERS: Record<DewaSplitTier, DewaTierConfig> = {
  0: {
    tier: 0,
    hp: 820,
    radius: 76,
    faceW: 138,
    faceH: 162,
    tentaclePairs: 6, // 12 jagged mutated tentacles
    scale: 1.26,
    points: 4500,
    baseSpeedX: 238,
    attackCooldown: 0.5,
  },
  1: {
    tier: 1,
    hp: 420,
    radius: 58,
    faceW: 108,
    faceH: 128,
    tentaclePairs: 5, // 10 mutated tentacles
    scale: 0.98,
    points: 2800,
    baseSpeedX: 260,
    attackCooldown: 0.74,
  },
  2: {
    tier: 2,
    hp: 210,
    radius: 44,
    faceW: 80,
    faceH: 94,
    tentaclePairs: 4, // 8 mutated tentacles
    scale: 0.73,
    points: 1900,
    baseSpeedX: 278,
    attackCooldown: 0.98,
  },
};

export function getDewaTierConfig(tier: DewaSplitTier, isMutated = false): DewaTierConfig {
  return isMutated ? MUTATED_DEWA_SPLIT_TIERS[tier] : DEWA_SPLIT_TIERS[tier];
}

export interface DewaSplitChildSpec {
  splitTier: DewaSplitTier;
  isMutated: boolean;
  x: number;
  y: number;
  vx: number;
  hp: number;
  maxHp: number;
  radius: number;
  points: number;
  laneOffsetY: number;
  splitInvuln: number;
  attackCooldown: number;
  phaseOffset: number;
}

/**
 * Generates the two smaller Kraken Boss Dewa children when a Boss Dewa reaches 0 HP.
 * Stage 30 Standard: 540 HP -> 2x280 HP -> 4x145 HP (1,680 total HP).
 * Stage 60 Mutated:  820 HP -> 2x420 HP -> 4x210 HP (2,500 total HP).
 * Tier 2 returns an empty array (no further split).
 */
export function getDewaSplitChildren(params: {
  x: number;
  y: number;
  splitTier: DewaSplitTier;
  arenaW: number;
  arenaH: number;
  isMutated?: boolean;
}): DewaSplitChildSpec[] {
  if (params.splitTier >= 2) {
    return [];
  }

  const isMutated = Boolean(params.isMutated);
  const nextTier = (params.splitTier + 1) as DewaSplitTier;
  const cfg = getDewaTierConfig(nextTier, isMutated);
  const margin = cfg.radius + 36;
  const spreadOffset = nextTier === 1 ? (isMutated ? 78 : 66) : isMutated ? 56 : 48;
  const clampedY = Math.max(142, Math.min(params.arenaH * 0.44, params.y));

  return [-1, 1].map((dir, idx) => {
    const childX = Math.max(margin, Math.min(params.arenaW - margin, params.x + dir * spreadOffset));
    const laneOffsetY =
      nextTier === 1
        ? dir < 0
          ? -8
          : 28
        : dir < 0
        ? -14 + (params.x > params.arenaW / 2 ? 22 : 0)
        : 34 + (params.x > params.arenaW / 2 ? 14 : 0);

    return {
      splitTier: nextTier,
      isMutated,
      x: childX,
      y: clampedY,
      vx: dir * (cfg.baseSpeedX + idx * 14),
      hp: cfg.hp,
      maxHp: cfg.hp,
      radius: cfg.radius,
      points: cfg.points,
      laneOffsetY,
      splitInvuln: 0.45,
      attackCooldown: cfg.attackCooldown + idx * 0.36,
      phaseOffset: idx * 2.1,
    };
  });
}

/**
 * Unified 4-expression mood resolver for ALL bosses (Graffi Star, Boss Gil, Boss Dewa,
 * both standard and Mutated):
 * - Full / High HP (> 75%): 'smile' -> flashes 'upset' immediately when getting hit
 * - 51%..75% HP: 'upset' -> flashes 'mad' when getting hit
 * - 26%..50% HP: 'mad' -> flashes 'angry' when getting hit
 * - <= 25% HP: 'angry' (furious rage)
 */
export function getBaseUnifiedBossMood(hp: number, maxHp: number): UnifiedBossMood {
  const ratio = maxHp > 0 ? hp / maxHp : 0;
  if (ratio > 0.75) return 'smile';
  if (ratio > 0.5) return 'upset';
  if (ratio > 0.25) return 'mad';
  return 'angry';
}

export function resolveUnifiedBossMood(
  hp: number,
  maxHp: number,
  grimaceTimer: number
): UnifiedBossMood {
  const base = getBaseUnifiedBossMood(hp, maxHp);
  if (grimaceTimer <= 0) return base;
  if (base === 'smile') return 'upset';
  if (base === 'upset') return 'mad';
  return 'angry';
}

// ============================================================================
// 60-STAGE ENDURANCE WAVE GENERATOR (STAGES 1..59 NON-BOSSES)
// ============================================================================

export type RegularMonsterKind = 'jelly' | 'crab' | 'angler';

export interface RegularMonsterSpawnSpec {
  kind: RegularMonsterKind;
  colRatio: number; // 0..1 across safe playfield width
  yOffset: number; // negative Y above top edge
  hp: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  radius: number;
  points: number;
  spitCooldown: number; // < 90 enables enemy spit projectiles on deeper tiers
  mutatedTint: boolean;
}

export interface RegularStageBlueprint {
  wave: number;
  zoneName: string;
  bannerText: string;
  isMutatedZone: boolean;
  subWaves: RegularMonsterSpawnSpec[][];
}

const OCEAN_ZONES = [
  'COASTAL SWELL',
  'CORAL TRENCH',
  'ABYSSAL REEF',
  'MUTATED BLOOM',
  'VOID CURRENT',
  'ELDRITCH MAELSTROM',
] as const;

/**
 * Generates longer endurance formations with dense enemy swarms and staged reinforcements
 * across all 54 non-boss stages (1..9, 11..19, 21..29, 31..39, 41..49, 51..59).
 */
export function getRegularStageBlueprint(wave: number): RegularStageBlueprint {
  const clamped = Math.max(1, Math.min(MAX_STAGES, Math.floor(wave)));
  const tierIdx = Math.min(5, Math.floor((clamped - 1) / 10)); // 0..5
  const stageInTier = ((clamped - 1) % 10) + 1; // 1..9
  const isMutatedZone = clamped > 30;
  const zoneName = OCEAN_ZONES[tierIdx];

  // Harder endurance pacing: 2 sub-waves early, escalating to 3 dense sub-waves from stage 11+
  const subWaveCount = clamped >= 11 ? 3 : 2;
  const baseSpeed = 46 + tierIdx * 7.5 + stageInTier * 1.6;
  const mutatedSpeedBoost = isMutatedZone ? 10 : 0;

  const subWaves: RegularMonsterSpawnSpec[][] = [];

  for (let sw = 0; sw < subWaveCount; sw++) {
    const cols = Math.min(7, 4 + Math.floor(tierIdx / 2) + (stageInTier >= 4 ? 1 : 0) + (sw === 2 ? 1 : 0));
    const rows = sw === 0 ? (clamped >= 16 ? 3 : 2) : clamped >= 31 ? 3 : 2;
    const batch: RegularMonsterSpawnSpec[] = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const colRatio = cols <= 1 ? 0.5 : c / (cols - 1);
        const seed = clamped * 31 + sw * 17 + r * 11 + c * 7;

        let kind: RegularMonsterKind = 'jelly';
        if (tierIdx === 0) {
          if (stageInTier >= 4 && r === 0 && c % 2 === 0) kind = 'angler';
          else if (stageInTier >= 2 && r === 0) kind = 'crab';
          else if (stageInTier >= 6 && r === 1 && c % 2 === 1) kind = 'crab';
        } else if (tierIdx === 1) {
          kind = r === 0 ? 'angler' : r === 1 ? (c % 2 === 0 ? 'crab' : 'jelly') : 'crab';
        } else if (tierIdx === 2) {
          kind = r === 0 ? 'angler' : r === 1 ? ((c + sw) % 2 === 0 ? 'angler' : 'crab') : 'crab';
        } else if (tierIdx === 3) {
          kind = r === 0 ? 'angler' : (c + r + sw) % 3 === 0 ? 'angler' : 'crab';
        } else {
          kind = (r === 0 || (c + r + sw) % 2 === 0) ? 'angler' : 'crab';
        }

        const baseHp =
          kind === 'angler'
            ? 4 + Math.floor(tierIdx * 1.1) + (stageInTier >= 5 ? 1 : 0)
            : kind === 'crab'
            ? 2 + Math.floor(tierIdx * 0.9) + (isMutatedZone ? 1 : 0)
            : 1 + Math.floor(tierIdx * 0.6) + (isMutatedZone ? 1 : 0);

        const kindSpeedDelta = kind === 'jelly' ? 12 : kind === 'crab' ? 6 : 0;
        const vy = baseSpeed + mutatedSpeedBoost + kindSpeedDelta + r * 2.8 + sw * 2.8;

        // Earlier & deadlier enemy bio-spit projectiles (anglers from Stage 4+, crabs from Stage 18+)
        let spitCooldown = 99;
        if (kind === 'angler' && clamped >= 4) {
          spitCooldown = Math.max(1.45, 3.6 - tierIdx * 0.42 - (c % 3) * 0.22 + (r % 2) * 0.45);
        } else if (kind === 'crab' && clamped >= 18 && (c + r) % 2 === 0) {
          spitCooldown = Math.max(1.9, 3.9 - Math.max(0, tierIdx - 1) * 0.45 + (c % 2) * 0.45);
        }

        batch.push({
          kind,
          colRatio,
          yOffset: -48 - r * 74 - ((c + sw) % 2) * 18,
          hp: baseHp,
          vy,
          swayAmp: Math.min(82, 46 + tierIdx * 6 + (seed % 14)),
          swayFreq: 1.5 + tierIdx * 0.22 + (r % 2) * 0.25,
          phase: c * 0.88 + r * 1.45 + sw * 1.1,
          radius: kind === 'angler' ? 24 : kind === 'crab' ? 22 : 20,
          points:
            (kind === 'angler' ? 220 : kind === 'crab' ? 150 : 100) +
            tierIdx * 35 +
            (isMutatedZone ? 40 : 0),
          spitCooldown,
          mutatedTint: isMutatedZone,
        });
      }
    }

    subWaves.push(batch);
  }

  return {
    wave: clamped,
    zoneName,
    bannerText: `STAGE ${clamped} — ${zoneName}`,
    isMutatedZone,
    subWaves,
  };
}

// ============================================================================
// ASSORTED MACRO IRIS EYE ART PALETTES & GRAFFI HAND BARRAGE GEOMETRY
// ============================================================================

export interface IrisEyePalette {
  name: string;
  limbal: string;
  outerFiber: string;
  midFiber: string;
  collarette: string;
  glow: string;
  spark: string;
}

export const IRIS_EYE_PALETTES: readonly IrisEyePalette[] = [
  {
    name: 'Glacial Sapphire',
    limbal: '#0B1D3A',
    outerFiber: '#3B82F6',
    midFiber: '#93C5FD',
    collarette: '#E0F2FE',
    glow: 'rgba(96, 165, 250, 0.55)',
    spark: '#BAE6FD',
  },
  {
    name: 'Molten Amber',
    limbal: '#2E1605',
    outerFiber: '#B45309',
    midFiber: '#F59E0B',
    collarette: '#FEF08A',
    glow: 'rgba(245, 158, 11, 0.55)',
    spark: '#FDE68A',
  },
  {
    name: 'Emerald Forest',
    limbal: '#052E16',
    outerFiber: '#059669',
    midFiber: '#34D399',
    collarette: '#D9F99D',
    glow: 'rgba(52, 211, 153, 0.55)',
    spark: '#A7F3D0',
  },
  {
    name: 'Copper Hazel',
    limbal: '#271A0A',
    outerFiber: '#65A30D',
    midFiber: '#D97706',
    collarette: '#FDE047',
    glow: 'rgba(217, 119, 6, 0.52)',
    spark: '#FEF08A',
  },
  {
    name: 'Amethyst Violet',
    limbal: '#1E1038',
    outerFiber: '#7C3AED',
    midFiber: '#C084FC',
    collarette: '#F5D0FE',
    glow: 'rgba(192, 132, 252, 0.55)',
    spark: '#F0ABFC',
  },
  {
    name: 'Ocean Turquoise',
    limbal: '#042F2E',
    outerFiber: '#0D9488',
    midFiber: '#2DD4BF',
    collarette: '#CCFBF1',
    glow: 'rgba(45, 212, 191, 0.55)',
    spark: '#99F6E4',
  },
  {
    name: 'Crimson Ember',
    limbal: '#3B0812',
    outerFiber: '#BE123C',
    midFiber: '#FB7185',
    collarette: '#FDBA74',
    glow: 'rgba(251, 113, 133, 0.55)',
    spark: '#FECDD3',
  },
  {
    name: 'Silver Frost',
    limbal: '#1E293B',
    outerFiber: '#64748B',
    midFiber: '#CBD5E1',
    collarette: '#F8FAFC',
    glow: 'rgba(203, 213, 225, 0.52)',
    spark: '#E2E8F0',
  },
];

export interface IrisProjectileSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spin: number;
  irisPaletteIndex: number;
}

/**
 * Generates a heavy barrage of bigger assorted macro Iris Eye Art projectiles hurled
 * by Graffi Star's muscular human arms (supports alternating left/right arm whips and twin throws).
 */
export function getGraffiHandIrisBarrageSpecs(params: {
  leftHandX: number;
  leftHandY: number;
  rightHandX: number;
  rightHandY: number;
  shipX: number;
  shipY: number;
  mood: UnifiedBossMood;
  isMutated: boolean;
  volleyIndex: number;
  activeHand?: 'both' | 'left' | 'right';
}): IrisProjectileSpec[] {
  const {
    leftHandX,
    leftHandY,
    rightHandX,
    rightHandY,
    shipX,
    shipY,
    mood,
    isMutated,
    volleyIndex,
    activeHand = 'both',
  } = params;

  const baseSpeed =
    (isMutated ? 308 : 274) +
    (mood === 'angry' ? 46 : mood === 'mad' ? 28 : mood === 'upset' ? 14 : 0);

  // Denser barrage fan per throwing arm (4-5 per hand Standard, 5-6 per hand Mutated)
  const perHandOffsets = isMutated
    ? mood === 'angry'
      ? [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5]
      : [-0.44, -0.22, 0, 0.22, 0.44]
    : mood === 'angry' || mood === 'mad'
    ? [-0.44, -0.22, 0, 0.22, 0.44]
    : [-0.36, -0.12, 0.12, 0.36];

  const allHands: Array<{ x: number; y: number; side: -1 | 1; key: 'left' | 'right' }> = [
    { x: leftHandX, y: leftHandY, side: -1, key: 'left' },
    { x: rightHandX, y: rightHandY, side: 1, key: 'right' },
  ];
  const hands =
    activeHand === 'both' ? allHands : allHands.filter((h) => h.key === activeHand);

  const specs: IrisProjectileSpec[] = [];
  let colorCursor = (volleyIndex * 3) % IRIS_EYE_PALETTES.length;

  for (const hand of hands) {
    const dx = shipX - hand.x;
    const dy = Math.max(90, shipY - hand.y);
    const aimAngle = Math.atan2(dy, dx);
    // Dynamic alternating throw arc sweep per volley
    const sweepOffset = (volleyIndex % 2 === 0 ? 1 : -1) * hand.side * 0.07;

    for (let i = 0; i < perHandOffsets.length; i++) {
      const ang = aimAngle + perHandOffsets[i] + sweepOffset;
      const spd = baseSpeed + (i % 2 === 0 ? 14 : -10);
      specs.push({
        x: hand.x,
        y: hand.y + 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: isMutated ? 17.5 : 15.5,
        spin: (i % 2 === 0 ? 1 : -1) * (3.1 + (isMutated ? 0.9 : 0)),
        irisPaletteIndex: colorCursor % IRIS_EYE_PALETTES.length,
      });
      colorCursor += 1;
    }
  }

  return specs;
}

// ============================================================================
// BOSS GIL 20% HP BANANA FEAST & BOSS DEWA 50% HP BANANA CATCH/COUNTER-THROW
// ============================================================================

/**
 * Boss Gil (Stage 20 & Mutated Stage 50) triggers his one-time Banana Feast
 * when his HP drops to 20% or below: grows muscular human arms, catches the ship's
 * bananas, eats them all grumpily, and heals 50% of his max HP.
 */
export function shouldTriggerGilBananaFeast(
  hp: number,
  maxHp: number,
  alreadyUsed: boolean
): boolean {
  if (alreadyUsed || maxHp <= 0 || hp <= 0) return false;
  return hp <= maxHp * 0.2;
}

export function getGilFeastHealAmount(maxHp: number): number {
  return Math.round(Math.max(0, maxHp) * 0.5);
}

/**
 * Boss Dewa (Stage 30 & Mutated Stage 60) unlocks his Banana Counter-Throw once HP
 * drops to 50% or below: incoming player bananas have a chance to be caught mid-air
 * by a muscular human arm and thrown straight back at the ship.
 */
export function shouldDewaCatchBanana(params: {
  hp: number;
  maxHp: number;
  isMutated: boolean;
  cooldown: number;
  roll: number; // [0, 1)
}): boolean {
  const { hp, maxHp, isMutated, cooldown, roll } = params;
  if (hp <= 0 || maxHp <= 0 || cooldown > 0) return false;
  if (hp > maxHp * 0.5) return false;
  const catchChance = isMutated ? 0.3 : 0.24;
  return roll < catchChance;
}

export interface DewaCounterBananaSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spin: number;
}

export function getDewaCounterBananaSpec(params: {
  handX: number;
  handY: number;
  shipX: number;
  shipY: number;
  isMutated: boolean;
}): DewaCounterBananaSpec {
  const { handX, handY, shipX, shipY, isMutated } = params;
  const dx = shipX - handX;
  const dy = Math.max(95, shipY - handY);
  const dist = Math.hypot(dx, dy) || 1;
  const speed = isMutated ? 425 : 378;
  return {
    x: handX,
    y: handY,
    vx: (dx / dist) * speed,
    vy: (dy / dist) * speed,
    radius: isMutated ? 13.5 : 12.5,
    spin: 15.5,
  };
}

export interface StarfishProjectileSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spin: number;
}

/**
 * Generates heavy shooting-star projectile volleys fired by GRAFFI STAR & MUTATED GRAFFI STAR:
 * - 'starburst': 7-11 shooting stars radiating from her starfish arm tips.
 * - 'comet': aimed 5-7 star barrage launched toward the cruise ship.
 */
export function getStarfishVolleySpecs(params: {
  mode: 'starburst' | 'comet';
  bossX: number;
  bossY: number;
  armRadius: number;
  spinAngle: number;
  shipX: number;
  shipY: number;
  mood: UnifiedBossMood;
  isMutated?: boolean;
}): StarfishProjectileSpec[] {
  const { mode, bossX, bossY, armRadius, spinAngle, shipX, shipY, mood, isMutated = false } = params;

  if (mode === 'starburst') {
    const speed =
      (isMutated ? 286 : 254) +
      (mood === 'angry' ? 46 : mood === 'mad' ? 28 : mood === 'upset' ? 14 : 0);
    const fanAngles = isMutated
      ? mood === 'angry'
        ? [-1.15, -0.92, -0.69, -0.46, -0.23, 0, 0.23, 0.46, 0.69, 0.92, 1.15]
        : [-1.08, -0.81, -0.54, -0.27, 0, 0.27, 0.54, 0.81, 1.08]
      : mood === 'angry'
      ? [-1.08, -0.81, -0.54, -0.27, 0, 0.27, 0.54, 0.81, 1.08]
      : [-1.02, -0.68, -0.34, 0, 0.34, 0.68, 1.02];

    return fanAngles.map((offsetAngle, idx) => {
      const tipAngle = spinAngle + ((idx % 5) * Math.PI * 2) / 5;
      const spawnX = bossX + Math.cos(tipAngle) * (armRadius * 0.78);
      const spawnY = bossY + Math.sin(tipAngle) * (armRadius * 0.78);
      return {
        x: spawnX,
        y: spawnY,
        vx: Math.sin(offsetAngle) * speed,
        vy: Math.cos(offsetAngle) * speed,
        radius: isMutated ? 10.8 : 10,
        spin: idx % 2 === 0 ? 8.2 : -8.2,
      };
    });
  }

  // Heavy aimed shooting-star comet barrage
  const dx = shipX - bossX;
  const dy = Math.max(90, shipY - (bossY + 24));
  const baseAngle = Math.atan2(dy, dx);
  const speed =
    (isMutated ? 308 : 278) +
    (mood === 'angry' ? 42 : mood === 'mad' ? 24 : mood === 'upset' ? 12 : 0);
  const spreadAngles = isMutated
    ? mood === 'angry'
      ? [-0.42, -0.28, -0.14, 0, 0.14, 0.28, 0.42]
      : [-0.35, -0.21, -0.07, 0.07, 0.21, 0.35]
    : mood === 'angry'
    ? [-0.35, -0.21, -0.07, 0.07, 0.21, 0.35]
    : [-0.32, -0.16, 0, 0.16, 0.32];

  return spreadAngles.map((delta, idx) => {
    const ang = baseAngle + delta;
    return {
      x: bossX + Math.cos(ang) * (armRadius * 0.52),
      y: bossY + Math.sin(ang) * (armRadius * 0.52),
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      radius: isMutated ? 11 : 10.5,
      spin: idx % 2 === 0 ? 9.2 : -9.2,
    };
  });
}

export interface BossCurtainBulletSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spin: number;
}

/**
 * Picks a tight safe-lane X center for a boss's near-full-arena bullet curtain.
 * Forces the player to reposition (125..260px away from current shipX) while staying
 * strictly reachable during the telegraph + descent window.
 */
export function pickReachableSafeGapX(
  shipX: number,
  arenaW: number,
  roll: number // [0, 1)
): number {
  const minX = 110;
  const maxX = Math.max(minX, arenaW - 110);
  const dist = 125 + Math.max(0, Math.min(0.999, roll)) * 135;
  const leftCandidate = shipX - dist;
  const rightCandidate = shipX + dist;
  const canGoLeft = leftCandidate >= minX;
  const canGoRight = rightCandidate <= maxX;

  if (canGoLeft && canGoRight) {
    return roll < 0.5 ? leftCandidate : rightCandidate;
  }
  if (canGoLeft) return leftCandidate;
  if (canGoRight) return rightCandidate;
  return Math.max(minX, Math.min(maxX, arenaW * 0.5));
}

/**
 * Generates a dense arena-wide bullet curtain covering almost the entire playfield width,
 * leaving a single narrow yet mathematically dodgeable safe corridor around `gapCenterX`.
 */
export function getBossCurtainSpecs(params: {
  arenaW: number;
  spawnY: number;
  gapCenterX: number;
  gapWidth: number;
  speedY: number;
  bulletRadius?: number;
  spacing?: number;
  waveAmp?: number;
}): BossCurtainBulletSpec[] {
  const {
    arenaW,
    spawnY,
    gapCenterX,
    gapWidth,
    speedY,
    bulletRadius = 9.5,
    spacing = 46,
    waveAmp = 14,
  } = params;

  const halfGap = Math.max(52, gapWidth / 2);
  const bullets: BossCurtainBulletSpec[] = [];
  let idx = 0;

  for (let x = 26; x <= arenaW - 26; x += spacing) {
    if (Math.abs(x - gapCenterX) < halfGap + bulletRadius) {
      idx++;
      continue;
    }
    const yRipple = Math.sin(idx * 0.85) * waveAmp;
    bullets.push({
      x,
      y: spawnY + yRipple,
      vx: 0,
      vy: speedY,
      radius: bulletRadius,
      spin: idx % 2 === 0 ? 7.5 : -7.5,
    });
    idx++;
  }

  return bullets;
}

// ============================================================================
// SAVE & CONTINUE PERSISTENCE SERIALIZER / VALIDATOR
// ============================================================================

export interface BananaSaveSnapshot {
  version: number;
  wave: number;
  score: number;
  hull: number;
  maxHull: number;
  loadout: WeaponLoadout;
  monstersDefeated: number;
  savedAt: string;
}

export function serializeBananaSave(snapshot: Omit<BananaSaveSnapshot, 'version'>): string {
  const specialWeapon = isSpecialWeaponType(snapshot.loadout.specialWeapon)
    ? snapshot.loadout.specialWeapon
    : null;
  const rawSpecialLevel = specialWeapon
    ? Math.max(1, Math.min(3, Math.floor(snapshot.loadout.specialLevel || 1)))
    : 0;
  const payload: BananaSaveSnapshot = {
    version: BANANA_SAVE_VERSION,
    wave: Math.max(1, Math.min(MAX_STAGES, Math.floor(snapshot.wave))),
    score: Math.max(0, Math.floor(snapshot.score)),
    maxHull: Math.max(1, Math.min(8, Math.floor(snapshot.maxHull || MAX_HULL_DEFAULT))),
    hull: Math.max(1, Math.min(Math.floor(snapshot.maxHull || MAX_HULL_DEFAULT), Math.floor(snapshot.hull))),
    loadout: {
      spreadLevel: Math.max(0, Math.min(2, Math.floor(snapshot.loadout.spreadLevel))) as SpreadLevel,
      specialWeapon,
      specialLevel: rawSpecialLevel as SpecialLevel,
    },
    monstersDefeated: Math.max(0, Math.floor(snapshot.monstersDefeated)),
    savedAt: snapshot.savedAt || new Date().toISOString(),
  };
  return JSON.stringify(payload);
}

export function parseBananaSave(raw: string | null | undefined): BananaSaveSnapshot | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as (Partial<BananaSaveSnapshot> & {
      loadout?: Partial<WeaponLoadout> & { laserLevel?: number };
    }) | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.wave !== 'number' || !Number.isFinite(parsed.wave)) return null;
    const wave = Math.floor(parsed.wave);
    if (wave < 1 || wave > MAX_STAGES) return null;

    const maxHull =
      typeof parsed.maxHull === 'number' && Number.isFinite(parsed.maxHull)
        ? Math.max(1, Math.min(8, Math.floor(parsed.maxHull)))
        : MAX_HULL_DEFAULT;
    const hull =
      typeof parsed.hull === 'number' && Number.isFinite(parsed.hull)
        ? Math.max(1, Math.min(maxHull, Math.floor(parsed.hull)))
        : maxHull;
    const score =
      typeof parsed.score === 'number' && Number.isFinite(parsed.score)
        ? Math.max(0, Math.floor(parsed.score))
        : 0;
    const monstersDefeated =
      typeof parsed.monstersDefeated === 'number' && Number.isFinite(parsed.monstersDefeated)
        ? Math.max(0, Math.floor(parsed.monstersDefeated))
        : 0;

    const rawSpread = parsed.loadout?.spreadLevel ?? 0;
    const spreadLevel = (
      Number.isFinite(rawSpread) ? Math.max(0, Math.min(2, Math.floor(rawSpread))) : 0
    ) as SpreadLevel;

    // Support both v2 (specialWeapon + specialLevel) and backward-compatible v1 (laserLevel)
    let specialWeapon: SpecialWeaponType | null = null;
    let specialLevel: SpecialLevel = 0;

    if (isSpecialWeaponType(parsed.loadout?.specialWeapon)) {
      specialWeapon = parsed.loadout.specialWeapon;
      const rawLv = parsed.loadout?.specialLevel ?? 1;
      specialLevel = (
        Number.isFinite(rawLv) ? Math.max(1, Math.min(3, Math.floor(rawLv))) : 1
      ) as SpecialLevel;
    } else if (
      typeof parsed.loadout?.laserLevel === 'number' &&
      Number.isFinite(parsed.loadout.laserLevel) &&
      parsed.loadout.laserLevel > 0
    ) {
      specialWeapon = 'laser';
      specialLevel = Math.max(1, Math.min(3, Math.floor(parsed.loadout.laserLevel))) as SpecialLevel;
    }

    return {
      version: typeof parsed.version === 'number' ? parsed.version : BANANA_SAVE_VERSION,
      wave,
      score,
      hull,
      maxHull,
      loadout: { spreadLevel, specialWeapon, specialLevel },
      monstersDefeated,
      savedAt: typeof parsed.savedAt === 'string' && parsed.savedAt ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

// ============================================================================
// POWER-UP STACKING, HULL HEAL & WEAPON LAUNCH RULES
// ============================================================================

export interface PowerUpDropParams {
  source: 'monster' | 'boss_defeat' | 'boss_split';
  activeDropCount: number;
  dropCooldown: number;
  loadout: WeaponLoadout;
  hull: number;
  maxHull: number;
  roll: number; // [0, 1)
  kindRoll: number; // [0, 1)
}

export const POWERUP_DROP_RATES: Record<PowerUpDropParams['source'], number> = {
  monster: 0.1, // ~10% on regular sea monsters so all 4 specials + bananas show up smoothly
  boss_defeat: 0.48, // Rewarding (~48%) on boss clears
  boss_split: 0.36, // ~36% chance on Boss Dewa split
};

export const POWERUP_MIN_COOLDOWN = 5.6;

/**
 * Picks one of the 4 special weapons with smart weighting:
 * - If the player has an active special below Lv 3, ~44% chance to drop that same special (to level up)
 *   and ~56% split evenly among the other 3 specials (for tactical swaps).
 * - Otherwise uniform across all 4 specials (Laser, Camera Flash Cannon, Homing Torpedoes, Nikon DSLR).
 */
function pickSpecialWeaponDrop(
  loadout: WeaponLoadout,
  roll: number // [0, 1)
): SpecialWeaponType {
  const clamped = Math.max(0, Math.min(0.9999, roll));
  if (loadout.specialWeapon && loadout.specialLevel < 3) {
    if (clamped < 0.44) {
      return loadout.specialWeapon;
    }
    const others = ALL_SPECIAL_WEAPONS.filter((w) => w !== loadout.specialWeapon);
    const norm = (clamped - 0.44) / 0.56;
    return others[Math.min(others.length - 1, Math.floor(norm * others.length))];
  }
  const idx = Math.min(ALL_SPECIAL_WEAPONS.length - 1, Math.floor(clamped * ALL_SPECIAL_WEAPONS.length));
  return ALL_SPECIAL_WEAPONS[idx];
}

/**
 * Determines whether a rare power-up capsule drops and which kind it grants.
 * Enforces max 1 active capsule on screen and minimum cooldown between drops.
 * Includes 'heal' when hull < maxHull, normal 'twin' spread, and all 4 special weapons.
 */
export function evaluatePowerUpDrop(params: PowerUpDropParams): PowerUpKind | null {
  if (params.activeDropCount >= 1 || params.dropCooldown > 0) {
    return null;
  }
  const threshold = POWERUP_DROP_RATES[params.source];
  if (params.roll >= threshold) {
    return null;
  }

  const needsHeal = params.hull < params.maxHull;
  let weaponRoll = Math.max(0, Math.min(0.9999, params.kindRoll));
  if (needsHeal) {
    const healShare = 0.34;
    if (weaponRoll < healShare) {
      return 'heal';
    }
    weaponRoll = (weaponRoll - healShare) / (1 - healShare);
  }

  const { spreadLevel, specialLevel } = params.loadout;
  // Share between normal Banana spread ('twin') and the 4 Special Weapons
  const twinShare =
    spreadLevel >= 2 ? 0.16 : spreadLevel < specialLevel ? 0.48 : specialLevel === 0 ? 0.34 : 0.36;

  if (weaponRoll < twinShare) {
    return 'twin';
  }
  const specialSubRoll = (weaponRoll - twinShare) / (1 - twinShare);
  return pickSpecialWeaponDrop(params.loadout, specialSubRoll);
}

export interface PowerUpPickupResult {
  nextLoadout: WeaponLoadout;
  nextHull: number;
  bonusPoints: number;
  popupText: string;
  popupColor: string;
  accentColor: string;
}

const SPECIAL_WEAPON_META: Record<
  SpecialWeaponType,
  {
    shortHud: string;
    pickupName: string;
    upgradeNames: [string, string, string];
    popupColor: string;
    accentColor: string;
  }
> = {
  laser: {
    shortHud: 'Laser',
    pickupName: 'LASER',
    upgradeNames: ['+PIERCING LASER', '+TWIN LASER LV2', '+HYPER TRI-LASER LV3'],
    popupColor: '#38BDF8',
    accentColor: '#38BDF8',
  },
  flash: {
    shortHud: 'Flash',
    pickupName: 'FLASH CANNON',
    upgradeNames: ['+FLASH CANNON', '+DUAL FLASH LV2', '+STROBE BARRAGE LV3'],
    popupColor: '#FEF08A',
    accentColor: '#F59E0B',
  },
  torpedo: {
    shortHud: 'Torpedo',
    pickupName: 'TORPEDOES',
    upgradeNames: ['+HOMING TORPEDO', '+TWIN TORPEDO LV2', '+TORPEDO SWARM LV3'],
    popupColor: '#FDA4AF',
    accentColor: '#F97316',
  },
  nikon: {
    shortHud: 'Nikon',
    pickupName: 'NIKON DSLR',
    upgradeNames: ['+NIKON DSLR', '+DUAL NIKON LV2', '+PRO NIKON TRIPLE LV3'],
    popupColor: '#F8FAFC',
    accentColor: '#EF4444',
  },
};

/**
 * Applies power-up stacking & special-weapon swap rules:
 * - 'twin': upgrades normal Banana spread (0 -> 1 Twin -> 2 Triple) while keeping your active Special Weapon.
 * - Special Weapons ('laser' | 'flash' | 'torpedo' | 'nikon'):
 *     - Always stack alongside your normal Banana spread.
 *     - Catching the SAME special upgrades it Lv 1 -> Lv 2 -> Lv 3 (+250 MAX bonus at Lv 3).
 *     - Catching a DIFFERENT special swaps your active special immediately to the new one at Lv 1
 *       (never stacking two different specials together).
 * - 'heal': restores +1 hull up to maxHull (or +300 bonus at full hull) while keeping all weapons.
 */
export function applyPowerUpPickup(params: {
  loadout: WeaponLoadout;
  hull: number;
  maxHull: number;
  kind: PowerUpKind;
}): PowerUpPickupResult {
  const { loadout, hull, maxHull, kind } = params;

  if (kind === 'heal') {
    if (hull < maxHull) {
      return {
        nextLoadout: { ...loadout },
        nextHull: Math.min(maxHull, hull + 1),
        bonusPoints: 0,
        popupText: '+1 HULL REPAIR',
        popupColor: '#6EE7B7',
        accentColor: '#10B981',
      };
    }
    return {
      nextLoadout: { ...loadout },
      nextHull: hull,
      bonusPoints: 300,
      popupText: '+300 FULL HULL',
      popupColor: '#6EE7B7',
      accentColor: '#10B981',
    };
  }

  if (kind === 'twin') {
    if (loadout.spreadLevel === 0) {
      return {
        nextLoadout: { ...loadout, spreadLevel: 1 },
        nextHull: hull,
        bonusPoints: 0,
        popupText: '+TWIN SPREAD',
        popupColor: '#FACC15',
        accentColor: '#FACC15',
      };
    }
    if (loadout.spreadLevel === 1) {
      return {
        nextLoadout: { ...loadout, spreadLevel: 2 },
        nextHull: hull,
        bonusPoints: 0,
        popupText: '+TRIPLE SPREAD',
        popupColor: '#FDE047',
        accentColor: '#FACC15',
      };
    }
    return {
      nextLoadout: { ...loadout },
      nextHull: hull,
      bonusPoints: 250,
      popupText: '+250 MAX SPREAD',
      popupColor: '#FDE047',
      accentColor: '#FACC15',
    };
  }

  // Special Weapon ('laser' | 'flash' | 'torpedo' | 'nikon')
  const meta = SPECIAL_WEAPON_META[kind];

  // Same special weapon -> upgrade Lv 1 -> Lv 2 -> Lv 3
  if (loadout.specialWeapon === kind && loadout.specialLevel > 0) {
    if (loadout.specialLevel === 1) {
      return {
        nextLoadout: { ...loadout, specialWeapon: kind, specialLevel: 2 },
        nextHull: hull,
        bonusPoints: 0,
        popupText: meta.upgradeNames[1],
        popupColor: meta.popupColor,
        accentColor: meta.accentColor,
      };
    }
    if (loadout.specialLevel === 2) {
      return {
        nextLoadout: { ...loadout, specialWeapon: kind, specialLevel: 3 },
        nextHull: hull,
        bonusPoints: 0,
        popupText: meta.upgradeNames[2],
        popupColor: meta.popupColor,
        accentColor: meta.accentColor,
      };
    }
    return {
      nextLoadout: { ...loadout },
      nextHull: hull,
      bonusPoints: 250,
      popupText: `+250 MAX ${meta.pickupName}`,
      popupColor: meta.popupColor,
      accentColor: meta.accentColor,
    };
  }

  // Different special weapon (swap -> Lv 1) or equipping first special (none -> Lv 1)
  const isSwap = loadout.specialWeapon !== null && loadout.specialLevel > 0;
  return {
    nextLoadout: {
      spreadLevel: loadout.spreadLevel,
      specialWeapon: kind,
      specialLevel: 1,
    },
    nextHull: hull,
    bonusPoints: 0,
    popupText: isSwap ? `SWAP → ${meta.pickupName}!` : meta.upgradeNames[0],
    popupColor: meta.popupColor,
    accentColor: meta.accentColor,
  };
}

export function resolveLoadoutOnHullDamage(loadout: WeaponLoadout): {
  nextLoadout: WeaponLoadout;
  lostWeapon: boolean;
} {
  return {
    nextLoadout: { spreadLevel: 0, specialWeapon: null, specialLevel: 0 },
    lostWeapon: loadout.spreadLevel > 0 || (loadout.specialWeapon !== null && loadout.specialLevel > 0),
  };
}

export function getLoadoutFireCooldown(loadout: WeaponLoadout): number {
  const hasSpecial = loadout.specialWeapon !== null && loadout.specialLevel > 0;
  if (hasSpecial) {
    if (loadout.specialWeapon === 'laser') {
      return loadout.spreadLevel > 0 ? 0.21 : 0.24;
    }
    if (loadout.specialWeapon === 'flash') {
      return loadout.spreadLevel > 0 ? 0.22 : 0.24;
    }
    if (loadout.specialWeapon === 'torpedo') {
      return loadout.spreadLevel > 0 ? 0.2 : 0.22;
    }
    if (loadout.specialWeapon === 'nikon') {
      return loadout.spreadLevel > 0 ? 0.22 : 0.24;
    }
  }
  if (loadout.spreadLevel >= 2) return 0.165;
  if (loadout.spreadLevel === 1) return 0.175;
  return 0.19;
}

export interface ProjectileLaunchSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
}

export function getBananaLaunchSpecs(
  spreadLevel: SpreadLevel,
  shipX: number,
  shipY: number
): ProjectileLaunchSpec[] {
  if (spreadLevel >= 2) {
    return [
      { x: shipX - 20, y: shipY - 25, vx: -86, vy: -635, angle: -0.62 },
      { x: shipX, y: shipY - 31, vx: 0, vy: -645, angle: -0.4 },
      { x: shipX + 20, y: shipY - 25, vx: 86, vy: -635, angle: -0.18 },
    ];
  }
  if (spreadLevel === 1) {
    return [
      { x: shipX - 18, y: shipY - 26, vx: -54, vy: -635, angle: -0.55 },
      { x: shipX + 18, y: shipY - 26, vx: 54, vy: -635, angle: -0.25 },
    ];
  }
  return [{ x: shipX, y: shipY - 30, vx: 0, vy: -620, angle: -0.4 }];
}

// --- SPECIAL WEAPON 1: PIERCING LASER (LV 1-3) ---
export interface LaserBeamSpec {
  x: number;
  halfWidth: number;
  damage: number;
}

export function getLaserBeamSpecs(specialLevel: SpecialLevel, shipX: number): LaserBeamSpec[] {
  if (specialLevel <= 0) return [];
  if (specialLevel === 1) {
    return [{ x: shipX, halfWidth: 12, damage: 2 }];
  }
  if (specialLevel === 2) {
    return [
      { x: shipX - 12, halfWidth: 10, damage: 2 },
      { x: shipX + 12, halfWidth: 10, damage: 2 },
    ];
  }
  // Lv 3: Hyper Tri-Laser (wide central core + twin flanking beams)
  return [
    { x: shipX - 24, halfWidth: 9, damage: 2 },
    { x: shipX, halfWidth: 15, damage: 3 },
    { x: shipX + 24, halfWidth: 9, damage: 2 },
  ];
}

// --- SPECIAL WEAPON 2: CAMERA FLASH CANNON (LV 1-3) ---
export interface FlashCannonSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  directDamage: number;
  splashDamage: number;
  splashRadius: number;
  slowDuration: number;
}

export function getFlashCannonSpecs(
  specialLevel: SpecialLevel,
  shipX: number,
  shipY: number
): FlashCannonSpec[] {
  if (specialLevel <= 0) return [];
  if (specialLevel === 1) {
    return [
      {
        x: shipX,
        y: shipY - 34,
        vx: 0,
        vy: -510,
        radius: 13,
        directDamage: 3,
        splashDamage: 2,
        splashRadius: 96,
        slowDuration: 1.25,
      },
    ];
  }
  if (specialLevel === 2) {
    return [
      {
        x: shipX - 22,
        y: shipY - 28,
        vx: -48,
        vy: -520,
        radius: 13.5,
        directDamage: 3,
        splashDamage: 2,
        splashRadius: 110,
        slowDuration: 1.45,
      },
      {
        x: shipX + 22,
        y: shipY - 28,
        vx: 48,
        vy: -520,
        radius: 13.5,
        directDamage: 3,
        splashDamage: 2,
        splashRadius: 110,
        slowDuration: 1.45,
      },
    ];
  }
  // Lv 3: Studio Strobe Barrage (3-way dazzling flash shells with huge aperture blasts!)
  return [
    {
      x: shipX - 28,
      y: shipY - 26,
      vx: -96,
      vy: -525,
      radius: 14,
      directDamage: 3,
      splashDamage: 3,
      splashRadius: 122,
      slowDuration: 1.65,
    },
    {
      x: shipX,
      y: shipY - 36,
      vx: 0,
      vy: -545,
      radius: 15,
      directDamage: 4,
      splashDamage: 3,
      splashRadius: 132,
      slowDuration: 1.8,
    },
    {
      x: shipX + 28,
      y: shipY - 26,
      vx: 96,
      vy: -525,
      radius: 14,
      directDamage: 3,
      splashDamage: 3,
      splashRadius: 122,
      slowDuration: 1.65,
    },
  ];
}

// --- SPECIAL WEAPON 3: HOMING TORPEDOES (LV 1-3) ---
export interface HomingTorpedoSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  speed: number;
  turnRate: number; // rad/s
}

export function getHomingTorpedoSpecs(
  specialLevel: SpecialLevel,
  shipX: number,
  shipY: number
): HomingTorpedoSpec[] {
  if (specialLevel <= 0) return [];
  if (specialLevel === 1) {
    return [
      {
        x: shipX,
        y: shipY - 32,
        vx: 0,
        vy: -430,
        radius: 11,
        damage: 3,
        speed: 455,
        turnRate: 4.8,
      },
    ];
  }
  if (specialLevel === 2) {
    return [
      {
        x: shipX - 24,
        y: shipY - 24,
        vx: -115,
        vy: -415,
        radius: 11,
        damage: 3,
        speed: 475,
        turnRate: 5.4,
      },
      {
        x: shipX + 24,
        y: shipY - 24,
        vx: 115,
        vy: -415,
        radius: 11,
        damage: 3,
        speed: 475,
        turnRate: 5.4,
      },
    ];
  }
  // Lv 3: Salvo Swarm (3 agile lock-on torpedoes)
  return [
    {
      x: shipX - 28,
      y: shipY - 22,
      vx: -165,
      vy: -405,
      radius: 11.5,
      damage: 4,
      speed: 500,
      turnRate: 6.2,
    },
    {
      x: shipX,
      y: shipY - 34,
      vx: 0,
      vy: -460,
      radius: 12,
      damage: 4,
      speed: 515,
      turnRate: 6.2,
    },
    {
      x: shipX + 28,
      y: shipY - 22,
      vx: 165,
      vy: -405,
      radius: 11.5,
      damage: 4,
      speed: 500,
      turnRate: 6.2,
    },
  ];
}

// --- SPECIAL WEAPON 4: THROWING BLACK NIKON DSLR CAMERA (LV 1-3) ---
export interface NikonCameraSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  pierceCount: number;
  spin: number;
  scale: number;
}

export function getNikonCameraSpecs(
  specialLevel: SpecialLevel,
  shipX: number,
  shipY: number
): NikonCameraSpec[] {
  if (specialLevel <= 0) return [];
  if (specialLevel === 1) {
    return [
      {
        x: shipX,
        y: shipY - 34,
        vx: 0,
        vy: -535,
        radius: 19,
        damage: 4,
        pierceCount: 2,
        spin: 8.5,
        scale: 1.0,
      },
    ];
  }
  if (specialLevel === 2) {
    return [
      {
        x: shipX - 24,
        y: shipY - 28,
        vx: -62,
        vy: -545,
        radius: 19.5,
        damage: 4,
        pierceCount: 3,
        spin: -9.5,
        scale: 1.05,
      },
      {
        x: shipX + 24,
        y: shipY - 28,
        vx: 62,
        vy: -545,
        radius: 19.5,
        damage: 4,
        pierceCount: 3,
        spin: 9.5,
        scale: 1.05,
      },
    ];
  }
  // Lv 3: Pro Telephoto Triple Nikon Throw!
  return [
    {
      x: shipX - 30,
      y: shipY - 26,
      vx: -108,
      vy: -550,
      radius: 20,
      damage: 4,
      pierceCount: 4,
      spin: -10.5,
      scale: 1.08,
    },
    {
      x: shipX,
      y: shipY - 38,
      vx: 0,
      vy: -575,
      radius: 23,
      damage: 5,
      pierceCount: 4,
      spin: 11.2,
      scale: 1.24,
    },
    {
      x: shipX + 30,
      y: shipY - 26,
      vx: 108,
      vy: -550,
      radius: 20,
      damage: 4,
      pierceCount: 4,
      spin: 10.5,
      scale: 1.08,
    },
  ];
}

export interface LaserTargetBox {
  id: number;
  x: number;
  y: number;
  radius: number;
  shielded?: boolean;
  invulnerable?: boolean;
}

export interface LaserHitResolution {
  damagedIds: number[];
  blockedIds: number[];
}

export function resolvePiercingLaserTargets(
  beamX: number,
  beamHalfWidth: number,
  shipY: number,
  targets: LaserTargetBox[]
): LaserHitResolution {
  const damagedIds: number[] = [];
  const blockedIds: number[] = [];

  for (const t of targets) {
    if (t.y > shipY - 12 || t.y + t.radius < 0) continue;
    if (Math.abs(t.x - beamX) <= beamHalfWidth + t.radius) {
      if (t.invulnerable) continue;
      if (t.shielded) {
        blockedIds.push(t.id);
      } else {
        damagedIds.push(t.id);
      }
    }
  }

  return { damagedIds, blockedIds };
}

export function getLoadoutDisplayLabel(loadout: WeaponLoadout): string {
  const spreadLabel =
    loadout.spreadLevel === 2 ? 'Triple' : loadout.spreadLevel === 1 ? 'Twin' : '';
  const specialLabel =
    loadout.specialWeapon && loadout.specialLevel > 0
      ? `${SPECIAL_WEAPON_META[loadout.specialWeapon].shortHud} Lv${loadout.specialLevel}`
      : '';

  if (spreadLabel && specialLabel) return `${spreadLabel} + ${specialLabel}`;
  if (spreadLabel) return spreadLabel;
  if (specialLabel) return specialLabel;
  return 'Standard';
}

export interface BananaHintSchedule {
  showDelayMs: number;
  fadeOutStartMs: number;
  respawnDelayMs: number;
}

export function getBananaHintSchedule(respawnDelayMs: number): BananaHintSchedule {
  const safeRespawn = Math.max(1200, Math.round(respawnDelayMs));
  const showDelayMs = Math.min(600, Math.round(safeRespawn * 0.15));
  const fadeOutDurationMs = 380;
  const fadeOutStartMs = Math.max(showDelayMs + 250, safeRespawn - fadeOutDurationMs);
  return {
    showDelayMs,
    fadeOutStartMs,
    respawnDelayMs: safeRespawn,
  };
}
