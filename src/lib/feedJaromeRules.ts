export type FeedJaromeGameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type JunkFoodKind = 'burger' | 'bacon' | 'pizza' | 'fries' | 'donut';
export type HealthyFoodKind = 'broccoli' | 'salad' | 'carrot' | 'smoothie';
export type PowerUpKind = 'soda' | 'golden_burger';
export type FoodKind = JunkFoodKind | HealthyFoodKind | PowerUpKind;

export type JaromeMood =
  | 'IDLE'
  | 'LOOKING_UP'
  | 'CATCHING'
  | 'CHEWING'
  | 'BURPING'
  | 'MEGA_BURPING'
  | 'FEVER_HYPE'
  | 'SODA_GULP'
  | 'SHIELD_BOUNCE'
  | 'GAGGING'
  | 'SAD_MISSED'
  | 'KO';

export interface FoodSpec {
  kind: FoodKind;
  category: 'junk' | 'healthy' | 'powerup';
  label: string;
  basePoints: number;
  weightGain: number;
  radius: number;
  speedMult: number;
}

export interface FeedJaromeRecords {
  bestScore: number;
  peakWeight: number;
}

export const FEED_JAROME_STORAGE_KEY = 'labtools_feed_jarome_records_v1';

export const FEED_JAROME_CONFIG = {
  maxHp: 100,
  startingWeightLbs: 220,
  startingBodyScale: 0.68, // Starts compact & nimble so growing huge feels dramatically funnier!
  maxBodyScale: 1.68, // Nearly 2.5x larger than starting size!
  weightPerJunkLbs: 15,
  healthyCatchDamage: 20,
  missedJunkDamage: 10,
  baseJunkPoints: 100,
  streakBonusStep: 15,
  maxStreakBonus: 180,
  // Mega Burp meter
  burpMax: 100,
  burpPerJunk: 16,
  burpPerSoda: 35,
  burpPerGoldenBurger: 25,
  yeetVeggiePoints: 50,
  // Power-ups & Comebacks
  sodaHealHp: 15,
  sodaPoints: 150,
  sodaWeightLbs: 10,
  goldenBurgerPoints: 300,
  goldenBurgerWeightLbs: 25,
  feverDurationSec: 6.5,
  feverScoreMultiplier: 2,
  // Meme-chaos friendly pacing that still ramps into wild frenzy
  baseFallSpeed: 182,
  maxSpeedMultiplier: 3.15,
  baseSpawnInterval: 1.05,
  minSpawnInterval: 0.34,
  healthyBaseChance: 0.24,
  healthyMaxChance: 0.34,
} as const;

export const FOOD_SPECS: Record<FoodKind, FoodSpec> = {
  burger: {
    kind: 'burger',
    category: 'junk',
    label: 'Cheeseburger',
    basePoints: 100,
    weightGain: FEED_JAROME_CONFIG.weightPerJunkLbs,
    radius: 26,
    speedMult: 1.0,
  },
  bacon: {
    kind: 'bacon',
    category: 'junk',
    label: 'Crispy Bacon',
    basePoints: 110,
    weightGain: FEED_JAROME_CONFIG.weightPerJunkLbs,
    radius: 25,
    speedMult: 1.06,
  },
  pizza: {
    kind: 'pizza',
    category: 'junk',
    label: 'Pepperoni Pizza',
    basePoints: 105,
    weightGain: FEED_JAROME_CONFIG.weightPerJunkLbs,
    radius: 27,
    speedMult: 0.98,
  },
  fries: {
    kind: 'fries',
    category: 'junk',
    label: 'Golden Fries',
    basePoints: 100,
    weightGain: FEED_JAROME_CONFIG.weightPerJunkLbs,
    radius: 25,
    speedMult: 1.03,
  },
  donut: {
    kind: 'donut',
    category: 'junk',
    label: 'Glazed Donut',
    basePoints: 120,
    weightGain: FEED_JAROME_CONFIG.weightPerJunkLbs,
    radius: 24,
    speedMult: 1.08,
  },
  broccoli: {
    kind: 'broccoli',
    category: 'healthy',
    label: 'Broccoli',
    basePoints: 0,
    weightGain: 0,
    radius: 24,
    speedMult: 1.02,
  },
  salad: {
    kind: 'salad',
    category: 'healthy',
    label: 'Garden Salad',
    basePoints: 0,
    weightGain: 0,
    radius: 26,
    speedMult: 0.96,
  },
  carrot: {
    kind: 'carrot',
    category: 'healthy',
    label: 'Crunchy Carrot',
    basePoints: 0,
    weightGain: 0,
    radius: 23,
    speedMult: 1.1,
  },
  smoothie: {
    kind: 'smoothie',
    category: 'healthy',
    label: 'Green Smoothie',
    basePoints: 0,
    weightGain: 0,
    radius: 25,
    speedMult: 1.04,
  },
  soda: {
    kind: 'soda',
    category: 'powerup',
    label: 'Fizzy Soda',
    basePoints: FEED_JAROME_CONFIG.sodaPoints,
    weightGain: FEED_JAROME_CONFIG.sodaWeightLbs,
    radius: 26,
    speedMult: 0.94,
  },
  golden_burger: {
    kind: 'golden_burger',
    category: 'powerup',
    label: 'Golden Cheat Burger',
    basePoints: FEED_JAROME_CONFIG.goldenBurgerPoints,
    weightGain: FEED_JAROME_CONFIG.goldenBurgerWeightLbs,
    radius: 30,
    speedMult: 0.92,
  },
};

export const JUNK_FOOD_KINDS: JunkFoodKind[] = ['burger', 'bacon', 'pizza', 'fries', 'donut'];
export const HEALTHY_FOOD_KINDS: HealthyFoodKind[] = ['broccoli', 'salad', 'carrot', 'smoothie'];
export const POWERUP_KINDS: PowerUpKind[] = ['soda', 'golden_burger'];

export const BURP_BUBBLES = [
  '*BURRRP!*',
  '*BUUURP!*',
  '*BELCH!*',
  '*YUM... BURRP!*',
  '*MORE GREASE!*',
  '*NO REGRETS!*',
];

export const MEGA_BURP_BUBBLES = [
  '*GIGA BURRRP!!*',
  '*SONIC BELCH!!*',
  '*EARTHQUAKE BURP!!*',
  '*BYE VEGGIES!!*',
];

export const GAG_BUBBLES = [
  'EW, GREENS!',
  'BLECH! SALAD!',
  'WHO ORDERED THIS?!',
  'CALL 911, VEGGIES!',
];

export const MISSED_BUBBLES = [
  'MY FOOD!!',
  'NOOO! 5-SECOND RULE!',
  'MY CHEESEBURGER!!',
  'TOO FAST!!',
];

export const SODA_BUBBLES = [
  '*AHHH!! FIZZY!*',
  '*CRISP SODA!*',
  '*HP REFILLED!*',
  '*GULP! REFRESHING!*',
];

export const FEVER_BUBBLES = [
  'CHEAT DAY FEVER!!',
  'NO DIET TODAY!!',
  '2X BUFFET MODE!!',
];

export const SHIELD_BUBBLES = [
  '*GREASE SHIELD!*',
  'NICE TRY, SALAD!',
  'BLOCKED!!',
];

/**
 * Matches "jarome daniels" case-insensitively with normalized whitespace.
 */
export function isFeedJaromeTrigger(rawQuery: string): boolean {
  const normalized = rawQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  return normalized === 'jarome daniels';
}

/**
 * Continuous escalating speed multiplier driven by elapsed time and junk caught.
 * Starts playful & chaotic so players hit Mega Burps and Cheat Day Fever, then ramps hard!
 */
export function getDifficultyProfile(elapsedSec: number, junkCaught: number): {
  speedMultiplier: number;
  spawnIntervalSec: number;
  healthyChance: number;
} {
  const safeTime = Math.max(0, elapsedSec);
  const safeCaught = Math.max(0, junkCaught);
  const rawMult = 1 + safeTime * 0.017 + safeCaught * 0.014;
  const speedMultiplier = Math.min(FEED_JAROME_CONFIG.maxSpeedMultiplier, rawMult);

  const progress = (speedMultiplier - 1) / (FEED_JAROME_CONFIG.maxSpeedMultiplier - 1);
  const spawnIntervalSec =
    FEED_JAROME_CONFIG.baseSpawnInterval -
    progress * (FEED_JAROME_CONFIG.baseSpawnInterval - FEED_JAROME_CONFIG.minSpawnInterval);

  const healthyChance =
    FEED_JAROME_CONFIG.healthyBaseChance +
    progress * (FEED_JAROME_CONFIG.healthyMaxChance - FEED_JAROME_CONFIG.healthyBaseChance);

  return {
    speedMultiplier,
    spawnIntervalSec: Math.max(FEED_JAROME_CONFIG.minSpawnInterval, spawnIntervalSec),
    healthyChance,
  };
}

/**
 * Computes overall physical growth scale of Sea Lion Jarome.
 * Starts noticeably smaller (0.68x at 220 lbs) and swells dramatically up to 1.68x (~2.5x bigger!)
 */
export function getBodyScaleFromWeight(weightLbs: number): number {
  const gained = Math.max(0, weightLbs - FEED_JAROME_CONFIG.startingWeightLbs);
  const catches = gained / FEED_JAROME_CONFIG.weightPerJunkLbs;
  const maxGrowth = FEED_JAROME_CONFIG.maxBodyScale - FEED_JAROME_CONFIG.startingBodyScale;
  const growth = Math.min(maxGrowth, catches * 0.056 * (1 / (1 + catches * 0.036)));
  return FEED_JAROME_CONFIG.startingBodyScale + growth;
}

/**
 * Computes extra physical belly expansion factor layered on top of whole-body growth
 * (1.0 = trim starting belly, swells extra plump up to 1.98x).
 */
export function getBellyScaleFromWeight(weightLbs: number): number {
  const gained = Math.max(0, weightLbs - FEED_JAROME_CONFIG.startingWeightLbs);
  return 1 + Math.min(0.98, (gained / 15) * 0.072 * (1 / (1 + gained * 0.0015)));
}

/**
 * Hilarious combo hype callout at key streak milestones.
 */
export function getComboHypeLabel(streak: number): string | null {
  if (streak === 3) return '3x SNACK ATTACK!';
  if (streak === 5) return '5x CERTIFIED CHONK!';
  if (streak === 8) return '8x BUFFET MENACE!';
  if (streak === 12) return '12x DRIVE-THRU LEGEND!';
  if (streak >= 16 && streak % 5 === 1) return `${streak}x ABSOLUTE UNIT!!`;
  return null;
}

/**
 * Comedic weight-tier title & roast shown on Game Over.
 */
export function getWeightRoast(peakWeightLbs: number): { title: string; roast: string } {
  if (peakWeightLbs < 280) {
    return {
      title: 'Snack Cub',
      roast: 'Bro barely even touched the appetizer platter!',
    };
  }
  if (peakWeightLbs < 400) {
    return {
      title: 'Midnight Snacker',
      roast: 'Solid warm-up, but the drive-thru is still open!',
    };
  }
  if (peakWeightLbs < 550) {
    return {
      title: 'Buffet Menace',
      roast: 'The all-you-can-eat manager is sweating right now.',
    };
  }
  if (peakWeightLbs < 750) {
    return {
      title: 'Drive-Thru Legend',
      roast: 'Every burger within 3 nautical miles has vanished.',
    };
  }
  if (peakWeightLbs < 1000) {
    return {
      title: 'ABSOLUTE UNIT',
      roast: 'Gravity itself is starting to orbit Sea Lion Jarome!',
    };
  }
  return {
    title: 'PLANETARY CHONK',
    roast: 'Scientists confirmed Jarome has his own zip code.',
  };
}

export interface CatchResolution {
  nextScore: number;
  pointsDelta: number;
  nextWeightLbs: number;
  nextHp: number;
  hpDelta: number;
  nextStreak: number;
  nextJunkCaught: number;
  nextBurpCharge: number;
  nextShieldCharges: number;
  nextFeverTimerSec: number;
  shieldBlocked: boolean;
  isGameOver: boolean;
}

export function resolveJunkCatch(state: {
  score: number;
  weightLbs: number;
  hp: number;
  streak: number;
  junkCaught: number;
  burpCharge?: number;
  shieldCharges?: number;
  feverTimerSec?: number;
  kind: JunkFoodKind;
}): CatchResolution {
  const spec = FOOD_SPECS[state.kind];
  const nextStreak = state.streak + 1;
  const streakBonus = Math.min(
    FEED_JAROME_CONFIG.maxStreakBonus,
    (nextStreak - 1) * FEED_JAROME_CONFIG.streakBonusStep
  );
  const feverTimerSec = Math.max(0, state.feverTimerSec ?? 0);
  const feverMult = feverTimerSec > 0 ? FEED_JAROME_CONFIG.feverScoreMultiplier : 1;
  const pointsDelta = (spec.basePoints + streakBonus) * feverMult;
  const nextBurpCharge = Math.min(
    FEED_JAROME_CONFIG.burpMax,
    (state.burpCharge ?? 0) + FEED_JAROME_CONFIG.burpPerJunk
  );

  return {
    nextScore: state.score + pointsDelta,
    pointsDelta,
    nextWeightLbs: state.weightLbs + spec.weightGain,
    nextHp: state.hp,
    hpDelta: 0,
    nextStreak,
    nextJunkCaught: state.junkCaught + 1,
    nextBurpCharge,
    nextShieldCharges: state.shieldCharges ?? 0,
    nextFeverTimerSec: feverTimerSec,
    shieldBlocked: false,
    isGameOver: state.hp <= 0,
  };
}

export function resolvePowerUpCatch(state: {
  score: number;
  weightLbs: number;
  hp: number;
  streak: number;
  junkCaught: number;
  burpCharge: number;
  shieldCharges: number;
  feverTimerSec: number;
  kind: PowerUpKind;
}): CatchResolution {
  const spec = FOOD_SPECS[state.kind];
  const feverMult = state.feverTimerSec > 0 ? FEED_JAROME_CONFIG.feverScoreMultiplier : 1;
  const pointsDelta = spec.basePoints * feverMult;
  const nextStreak = state.streak + 1;

  if (state.kind === 'soda') {
    const nextHp = Math.min(FEED_JAROME_CONFIG.maxHp, state.hp + FEED_JAROME_CONFIG.sodaHealHp);
    const hpDelta = nextHp - state.hp;
    return {
      nextScore: state.score + pointsDelta,
      pointsDelta,
      nextWeightLbs: state.weightLbs + spec.weightGain,
      nextHp,
      hpDelta,
      nextStreak,
      nextJunkCaught: state.junkCaught + 1,
      nextBurpCharge: Math.min(
        FEED_JAROME_CONFIG.burpMax,
        state.burpCharge + FEED_JAROME_CONFIG.burpPerSoda
      ),
      nextShieldCharges: state.shieldCharges,
      nextFeverTimerSec: state.feverTimerSec,
      shieldBlocked: false,
      isGameOver: false,
    };
  }

  // Golden Cheat Day Burger: activates 6.5s Cheat Day Fever + grants Grease Shield!
  return {
    nextScore: state.score + pointsDelta,
    pointsDelta,
    nextWeightLbs: state.weightLbs + spec.weightGain,
    nextHp: state.hp,
    hpDelta: 0,
    nextStreak,
    nextJunkCaught: state.junkCaught + 1,
    nextBurpCharge: Math.min(
      FEED_JAROME_CONFIG.burpMax,
      state.burpCharge + FEED_JAROME_CONFIG.burpPerGoldenBurger
    ),
    nextShieldCharges: Math.max(1, state.shieldCharges),
    nextFeverTimerSec: FEED_JAROME_CONFIG.feverDurationSec,
    shieldBlocked: false,
    isGameOver: false,
  };
}

export function resolveHealthyCatch(state: {
  score: number;
  weightLbs: number;
  hp: number;
  streak: number;
  junkCaught: number;
  burpCharge?: number;
  shieldCharges?: number;
  feverTimerSec?: number;
}): CatchResolution {
  const burpCharge = state.burpCharge ?? 0;
  const shieldCharges = state.shieldCharges ?? 0;
  const feverTimerSec = Math.max(0, state.feverTimerSec ?? 0);

  // During Cheat Day Fever or while Grease Shield is active, deflect greens with zero HP loss!
  if (feverTimerSec > 0 || shieldCharges > 0) {
    const nextShieldCharges = feverTimerSec > 0 ? shieldCharges : Math.max(0, shieldCharges - 1);
    return {
      nextScore: state.score + 50,
      pointsDelta: 50,
      nextWeightLbs: state.weightLbs,
      nextHp: state.hp,
      hpDelta: 0,
      nextStreak: state.streak,
      nextJunkCaught: state.junkCaught,
      nextBurpCharge: burpCharge,
      nextShieldCharges,
      nextFeverTimerSec: feverTimerSec,
      shieldBlocked: true,
      isGameOver: false,
    };
  }

  const nextHp = Math.max(0, state.hp - FEED_JAROME_CONFIG.healthyCatchDamage);
  return {
    nextScore: state.score,
    pointsDelta: 0,
    nextWeightLbs: state.weightLbs,
    nextHp,
    hpDelta: -FEED_JAROME_CONFIG.healthyCatchDamage,
    nextStreak: 0,
    nextJunkCaught: state.junkCaught,
    nextBurpCharge: burpCharge,
    nextShieldCharges: 0,
    nextFeverTimerSec: 0,
    shieldBlocked: false,
    isGameOver: nextHp <= 0,
  };
}

export function resolveMissedJunk(state: {
  score: number;
  weightLbs: number;
  hp: number;
  streak: number;
  junkCaught: number;
  burpCharge?: number;
  shieldCharges?: number;
  feverTimerSec?: number;
}): CatchResolution {
  const nextHp = Math.max(0, state.hp - FEED_JAROME_CONFIG.missedJunkDamage);
  return {
    nextScore: state.score,
    pointsDelta: 0,
    nextWeightLbs: state.weightLbs,
    nextHp,
    hpDelta: -FEED_JAROME_CONFIG.missedJunkDamage,
    nextStreak: 0,
    nextJunkCaught: state.junkCaught,
    nextBurpCharge: state.burpCharge ?? 0,
    nextShieldCharges: state.shieldCharges ?? 0,
    nextFeverTimerSec: Math.max(0, state.feverTimerSec ?? 0),
    shieldBlocked: false,
    isGameOver: nextHp <= 0,
  };
}

export function resolveMegaBurp(state: {
  score: number;
  burpCharge: number;
  yeetedVeggiesCount: number;
  feverTimerSec?: number;
}): { triggered: boolean; nextScore: number; bonusPoints: number; nextBurpCharge: number } {
  if (state.burpCharge < FEED_JAROME_CONFIG.burpMax) {
    return {
      triggered: false,
      nextScore: state.score,
      bonusPoints: 0,
      nextBurpCharge: state.burpCharge,
    };
  }
  const feverMult = (state.feverTimerSec ?? 0) > 0 ? FEED_JAROME_CONFIG.feverScoreMultiplier : 1;
  const bonusPoints = Math.max(0, state.yeetedVeggiesCount) * FEED_JAROME_CONFIG.yeetVeggiePoints * feverMult;
  return {
    triggered: true,
    nextScore: state.score + bonusPoints,
    bonusPoints,
    nextBurpCharge: 0,
  };
}

/**
 * Picks a fair spawn X coordinate so consecutive junk items stay reachable across the stage
 * as drop speed ramps up, while still encouraging fun left/right dashing.
 */
export function pickFairSpawnX(params: {
  stageWidth: number;
  margin: number;
  category: 'junk' | 'healthy' | 'powerup';
  lastJunkX: number | null;
  speedMultiplier: number;
  rand: () => number;
}): number {
  const { stageWidth, margin, category, lastJunkX, speedMultiplier, rand } = params;
  const minX = margin;
  const maxX = Math.max(margin + 10, stageWidth - margin);
  const span = maxX - minX;

  if (category === 'healthy' || lastJunkX === null) {
    return minX + rand() * span;
  }

  // Constrain max horizontal jump at high speeds so every junk/powerup drop is genuinely catchable
  const maxJumpRatio = Math.max(0.3, 0.54 - (speedMultiplier - 1) * 0.14);
  const maxDelta = span * maxJumpRatio;
  const low = Math.max(minX, lastJunkX - maxDelta);
  const high = Math.min(maxX, lastJunkX + maxDelta);
  return low + rand() * Math.max(10, high - low);
}

export function loadFeedJaromeRecords(storage?: Pick<Storage, 'getItem'> | null): FeedJaromeRecords {
  const fallback: FeedJaromeRecords = {
    bestScore: 0,
    peakWeight: FEED_JAROME_CONFIG.startingWeightLbs,
  };
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(FEED_JAROME_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<FeedJaromeRecords>;
    const bestScore =
      typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) && parsed.bestScore >= 0
        ? Math.floor(parsed.bestScore)
        : 0;
    const peakWeight =
      typeof parsed.peakWeight === 'number' &&
      Number.isFinite(parsed.peakWeight) &&
      parsed.peakWeight >= FEED_JAROME_CONFIG.startingWeightLbs
        ? Math.floor(parsed.peakWeight)
        : FEED_JAROME_CONFIG.startingWeightLbs;
    return { bestScore, peakWeight };
  } catch {
    return fallback;
  }
}

export function mergeAndSaveFeedJaromeRecords(
  current: FeedJaromeRecords,
  runScore: number,
  runPeakWeight: number,
  storage?: Pick<Storage, 'setItem'> | null
): { records: FeedJaromeRecords; isNewBestScore: boolean; isNewPeakWeight: boolean } {
  const safeScore = Math.max(0, Math.floor(runScore));
  const safeWeight = Math.max(FEED_JAROME_CONFIG.startingWeightLbs, Math.floor(runPeakWeight));
  const isNewBestScore = safeScore > current.bestScore && safeScore > 0;
  const isNewPeakWeight =
    safeWeight > current.peakWeight && safeWeight > FEED_JAROME_CONFIG.startingWeightLbs;

  const records: FeedJaromeRecords = {
    bestScore: Math.max(current.bestScore, safeScore),
    peakWeight: Math.max(current.peakWeight, safeWeight),
  };

  if (storage) {
    try {
      storage.setItem(FEED_JAROME_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors
    }
  }

  return { records, isNewBestScore, isNewPeakWeight };
}
