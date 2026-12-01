export type PowerUpKind = 'twin' | 'laser' | 'heal';
export type SpreadLevel = 0 | 1 | 2;
export type LaserLevel = 0 | 1 | 2;
export type DewaSplitTier = 0 | 1 | 2;
export type DewaMood = 'serious' | 'mad' | 'angry';

export interface WeaponLoadout {
  spreadLevel: SpreadLevel;
  laserLevel: LaserLevel;
}

export const DEFAULT_LOADOUT: WeaponLoadout = {
  spreadLevel: 0,
  laserLevel: 0,
};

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
    hp: 75,
    radius: 62,
    faceW: 112,
    faceH: 132,
    tentaclePairs: 5, // 10 tentacles
    scale: 1.0,
    points: 1200,
    baseSpeedX: 175,
    attackCooldown: 0.95,
  },
  1: {
    tier: 1,
    hp: 40,
    radius: 48,
    faceW: 88,
    faceH: 104,
    tentaclePairs: 4, // 8 tentacles
    scale: 0.78,
    points: 900,
    baseSpeedX: 190,
    attackCooldown: 1.35,
  },
  2: {
    tier: 2,
    hp: 22,
    radius: 36,
    faceW: 66,
    faceH: 78,
    tentaclePairs: 3, // 6 tentacles
    scale: 0.58,
    points: 700,
    baseSpeedX: 210,
    attackCooldown: 1.75,
  },
};

export interface DewaSplitChildSpec {
  splitTier: DewaSplitTier;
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
 * Tier 0 (75 HP) -> two Tier 1 (40 HP each) -> each splits into two Tier 2 (22 HP each, 4 total).
 * Tier 2 returns an empty array (no further split).
 */
export function getDewaSplitChildren(params: {
  x: number;
  y: number;
  splitTier: DewaSplitTier;
  arenaW: number;
  arenaH: number;
}): DewaSplitChildSpec[] {
  if (params.splitTier >= 2) {
    return [];
  }

  const nextTier = (params.splitTier + 1) as DewaSplitTier;
  const cfg = DEWA_SPLIT_TIERS[nextTier];
  const margin = cfg.radius + 36;
  const spreadOffset = nextTier === 1 ? 66 : 48;
  const clampedY = Math.max(136, Math.min(params.arenaH * 0.44, params.y));

  return [-1, 1].map((dir, idx) => {
    const childX = Math.max(margin, Math.min(params.arenaW - margin, params.x + dir * spreadOffset));
    const laneOffsetY =
      nextTier === 1
        ? dir < 0
          ? -8
          : 26
        : dir < 0
        ? -14 + (params.x > params.arenaW / 2 ? 22 : 0)
        : 34 + (params.x > params.arenaW / 2 ? 14 : 0);

    return {
      splitTier: nextTier,
      x: childX,
      y: clampedY,
      vx: dir * (cfg.baseSpeedX + idx * 14),
      hp: cfg.hp,
      maxHp: cfg.hp,
      radius: cfg.radius,
      points: cfg.points,
      laneOffsetY,
      splitInvuln: 0.45,
      attackCooldown: cfg.attackCooldown + idx * 0.42,
      phaseOffset: idx * 2.1,
    };
  });
}

/**
 * Escalates Boss Dewa's non-smiling edited expressions by HP, split tier, and hit grimace.
 * Prime starts stern ('serious') -> escalates to 'mad' -> 'angry'.
 * Tier 1 splits start 'mad' -> 'angry' on hit or low HP. Tier 2 swarm is always 'angry'.
 */
export function resolveDewaMood(
  hp: number,
  maxHp: number,
  splitTier: DewaSplitTier,
  grimaceTimer: number
): DewaMood {
  const ratio = maxHp > 0 ? hp / maxHp : 0;
  const hitGrimace = grimaceTimer > 0;

  if (splitTier >= 2) {
    return 'angry';
  }
  if (splitTier === 1) {
    return hitGrimace || ratio <= 0.45 ? 'angry' : 'mad';
  }
  if (ratio <= 0.33) {
    return 'angry';
  }
  if (ratio <= 0.66) {
    return hitGrimace ? 'angry' : 'mad';
  }
  return hitGrimace ? 'mad' : 'serious';
}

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
  monster: 0.09, // Rare (~9%) on regular sea monsters
  boss_defeat: 0.34, // Higher (~34%) on Boss Gil / final Dewa splits
  boss_split: 0.3, // ~30% chance on Boss Dewa split
};

export const POWERUP_MIN_COOLDOWN = 7.0;

/**
 * Determines whether a rare power-up capsule drops and which kind it grants.
 * Enforces max 1 active capsule on screen and minimum cooldown between drops.
 * Includes 'heal' when hull < maxHull, and favors the lower-level weapon to reward stacking.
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
  let weaponRoll = params.kindRoll;
  if (needsHeal) {
    const healShare = 0.36;
    if (params.kindRoll < healShare) {
      return 'heal';
    }
    weaponRoll = (params.kindRoll - healShare) / (1 - healShare);
  }

  const { spreadLevel, laserLevel } = params.loadout;
  if (spreadLevel < laserLevel) {
    return weaponRoll < 0.72 ? 'twin' : 'laser';
  }
  if (laserLevel < spreadLevel) {
    return weaponRoll < 0.72 ? 'laser' : 'twin';
  }
  return weaponRoll < 0.5 ? 'twin' : 'laser';
}

export interface PowerUpPickupResult {
  nextLoadout: WeaponLoadout;
  nextHull: number;
  bonusPoints: number;
  popupText: string;
  popupColor: string;
  accentColor: string;
}

/**
 * Stacks power-ups instead of overwriting:
 * - 'twin' upgrades spreadLevel (0 -> 1 Twin -> 2 Triple) while keeping laserLevel.
 * - 'laser' upgrades laserLevel (0 -> 1 Piercing Laser -> 2 Hyper Dual Laser) while keeping spreadLevel.
 * - 'heal' restores +1 hull up to maxHull (or awards +300 bonus at full hull) while keeping weapons.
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
        nextLoadout: { spreadLevel: 1, laserLevel: loadout.laserLevel },
        nextHull: hull,
        bonusPoints: 0,
        popupText: '+TWIN SPREAD',
        popupColor: '#FACC15',
        accentColor: '#FACC15',
      };
    }
    if (loadout.spreadLevel === 1) {
      return {
        nextLoadout: { spreadLevel: 2, laserLevel: loadout.laserLevel },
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

  // kind === 'laser'
  if (loadout.laserLevel === 0) {
    return {
      nextLoadout: { spreadLevel: loadout.spreadLevel, laserLevel: 1 },
      nextHull: hull,
      bonusPoints: 0,
      popupText: '+PIERCING LASER',
      popupColor: '#38BDF8',
      accentColor: '#38BDF8',
    };
  }
  if (loadout.laserLevel === 1) {
    return {
      nextLoadout: { spreadLevel: loadout.spreadLevel, laserLevel: 2 },
      nextHull: hull,
      bonusPoints: 0,
      popupText: '+HYPER LASER',
      popupColor: '#7DD3FC',
      accentColor: '#38BDF8',
    };
  }
  return {
    nextLoadout: { ...loadout },
    nextHull: hull,
    bonusPoints: 250,
    popupText: '+250 MAX LASER',
    popupColor: '#7DD3FC',
    accentColor: '#38BDF8',
  };
}

export function resolveLoadoutOnHullDamage(loadout: WeaponLoadout): {
  nextLoadout: WeaponLoadout;
  lostWeapon: boolean;
} {
  return {
    nextLoadout: { spreadLevel: 0, laserLevel: 0 },
    lostWeapon: loadout.spreadLevel > 0 || loadout.laserLevel > 0,
  };
}

export function getLoadoutFireCooldown(loadout: WeaponLoadout): number {
  if (loadout.laserLevel > 0 && loadout.spreadLevel > 0) return 0.21;
  if (loadout.laserLevel > 0) return 0.25;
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

/**
 * Always fires the ship's banana cannon (Standard -> Twin -> Triple) even when Laser is stacked,
 * so weapon power-ups genuinely stack rather than replacing each other.
 */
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

export interface LaserBeamSpec {
  x: number;
  halfWidth: number;
  damage: number;
}

export function getLaserBeamSpecs(laserLevel: LaserLevel, shipX: number): LaserBeamSpec[] {
  if (laserLevel <= 0) return [];
  if (laserLevel === 1) {
    return [{ x: shipX, halfWidth: 12, damage: 2 }];
  }
  return [
    { x: shipX - 11, halfWidth: 10, damage: 2 },
    { x: shipX + 11, halfWidth: 10, damage: 2 },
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

/**
 * Resolves all vertically aligned targets hit by a single Piercing Laser Beam
 * traveling upward from shipY to the top of the arena.
 */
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
  const laserLabel =
    loadout.laserLevel === 2 ? 'Laser+' : loadout.laserLevel === 1 ? 'Laser' : '';

  if (spreadLabel && laserLabel) return `${spreadLabel}+${laserLabel}`;
  if (spreadLabel) return spreadLabel;
  if (laserLabel) return laserLabel;
  return 'Standard';
}

export interface BananaHintSchedule {
  showDelayMs: number;
  fadeOutStartMs: number;
  respawnDelayMs: number;
}

/**
 * Computes deterministic timing milestones for the subtle post-explosion whisper hint
 * so it fades in once the blast settles and fades out smoothly right before respawn.
 */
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

