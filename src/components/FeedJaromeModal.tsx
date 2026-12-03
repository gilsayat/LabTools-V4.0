import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Pause, Play, RotateCcw, Shield, Trophy, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { ThemePalette } from '../types';
import jaromePortraitUrl from '../assets/jarome-portrait.jpg';
import {
  BURP_BUBBLES,
  FEED_JAROME_CONFIG,
  FEVER_BUBBLES,
  FOOD_SPECS,
  FeedJaromeGameState,
  FeedJaromeRecords,
  FoodKind,
  GAG_BUBBLES,
  HEALTHY_FOOD_KINDS,
  JUNK_FOOD_KINDS,
  JaromeMood,
  MEGA_BURP_BUBBLES,
  MISSED_BUBBLES,
  PowerUpKind,
  SHIELD_BUBBLES,
  SODA_BUBBLES,
  getBellyScaleFromWeight,
  getBodyScaleFromWeight,
  getComboHypeLabel,
  getDifficultyProfile,
  getWeightRoast,
  loadFeedJaromeRecords,
  mergeAndSaveFeedJaromeRecords,
  pickFairSpawnX,
  resolveHealthyCatch,
  resolveJunkCatch,
  resolveMegaBurp,
  resolveMissedJunk,
  resolvePowerUpCatch,
} from '../lib/feedJaromeRules';
import { FeedJaromeAudio } from '../lib/feedJaromeAudio';
import {
  JaromeHeadSprites,
  SwallowingFoodAnim,
  buildJaromeHeadSprites,
  drawFoodItem,
  drawSeaLionJarome,
  drawShockwaveRing,
} from '../lib/feedJaromeSprite';

interface FeedJaromeModalProps {
  open: boolean;
  palette: ThemePalette;
  onClose: () => void;
}

interface FallingFood {
  id: number;
  kind: FoodKind;
  category: 'junk' | 'healthy' | 'powerup';
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  spin: number;
  radius: number;
  magnetized: boolean;
}

interface YeetedFood {
  kind: FoodKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  spin: number;
  life: number;
  maxLife: number;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  delay: number;
  life: number;
  maxLife: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  text: string;
  x: number;
  y: number;
  vy: number;
  color: string;
  stroke: string;
  life: number;
  maxLife: number;
  size: number;
}

interface SpeechBubble {
  text: string;
  variant: 'burp' | 'mega' | 'gag' | 'miss' | 'soda' | 'fever' | 'shield';
  life: number;
  maxLife: number;
}

interface HudSnapshot {
  score: number;
  weightLbs: number;
  peakWeightLbs: number;
  growthRatio: number;
  hp: number;
  streak: number;
  bestStreak: number;
  junkCaught: number;
  speedMultiplier: number;
  burpCharge: number;
  feverTimerSec: number;
  shieldCharges: number;
  isNewBestScore: boolean;
  isNewPeakWeight: boolean;
}

interface SimState {
  stageW: number;
  stageH: number;
  time: number;
  elapsedPlaySec: number;
  hitFreezeTimer: number;
  playerX: number;
  playerVx: number;
  mouseTargetX: number | null;
  mouthWorldX: number;
  mouthWorldY: number;
  mouthRadius: number;
  bodyHalfWidth: number;
  headTopWorldY: number;
  score: number;
  weightLbs: number;
  peakWeightLbs: number;
  hp: number;
  streak: number;
  bestStreak: number;
  junkCaught: number;
  speedMultiplier: number;
  bodyScale: number;
  bellyScale: number;
  bellyJiggle: number;
  bellyJiggleVel: number;
  // Chaos mechanics
  burpCharge: number;
  feverTimerSec: number;
  shieldCharges: number;
  powerUpCooldown: number;
  // Expressive face animation state
  mood: JaromeMood;
  moodTimer: number;
  pendingBurpAfterChew: boolean;
  lastChewChompIndex: number;
  headAimAngle: number;
  jawOpen: number;
  cheekPuff: number;
  lookOffsetX: number;
  lookOffsetY: number;
  headShakeX: number;
  blinkCooldown: number;
  blinkTimer: number;
  blinkAmount: number;
  droolAlpha: number;
  burpCloudAlpha: number;
  burpCloudScale: number;
  swallowingFood: SwallowingFoodAnim | null;
  // Visual feedback
  redFlashAlpha: number;
  goldFlashAlpha: number;
  screenShake: number;
  bubble: SpeechBubble | null;
  foods: FallingFood[];
  yeetedFoods: YeetedFood[];
  shockwaves: ShockwaveRing[];
  particles: Particle[];
  floaters: FloatingText[];
  spawnTimer: number;
  nextFoodId: number;
  lastJunkX: number | null;
  lastHudSyncAt: number;
}

function createInitialSim(stageW = 940, stageH = 680): SimState {
  const startScale = FEED_JAROME_CONFIG.startingBodyScale;
  return {
    stageW,
    stageH,
    time: 0,
    elapsedPlaySec: 0,
    hitFreezeTimer: 0,
    playerX: stageW * 0.5,
    playerVx: 0,
    mouseTargetX: null,
    mouthWorldX: stageW * 0.5,
    mouthWorldY: stageH - 110,
    mouthRadius: 58 * startScale,
    bodyHalfWidth: 76 * startScale,
    headTopWorldY: stageH - 205,
    score: 0,
    weightLbs: FEED_JAROME_CONFIG.startingWeightLbs,
    peakWeightLbs: FEED_JAROME_CONFIG.startingWeightLbs,
    hp: FEED_JAROME_CONFIG.maxHp,
    streak: 0,
    bestStreak: 0,
    junkCaught: 0,
    speedMultiplier: 1.0,
    bodyScale: startScale,
    bellyScale: 1.0,
    bellyJiggle: 0,
    bellyJiggleVel: 0,
    burpCharge: 0,
    feverTimerSec: 0,
    shieldCharges: 0,
    powerUpCooldown: 7.5,
    mood: 'IDLE',
    moodTimer: 0,
    pendingBurpAfterChew: false,
    lastChewChompIndex: -1,
    headAimAngle: 0,
    jawOpen: 0,
    cheekPuff: 0,
    lookOffsetX: 0,
    lookOffsetY: -0.2,
    headShakeX: 0,
    blinkCooldown: 2.2,
    blinkTimer: 0,
    blinkAmount: 0,
    droolAlpha: 0,
    burpCloudAlpha: 0,
    burpCloudScale: 0,
    swallowingFood: null,
    redFlashAlpha: 0,
    goldFlashAlpha: 0,
    screenShake: 0,
    bubble: null,
    foods: [],
    yeetedFoods: [],
    shockwaves: [],
    particles: [],
    floaters: [],
    spawnTimer: 0.42,
    nextFoodId: 1,
    lastJunkX: stageW * 0.5,
    lastHudSyncAt: 0,
  };
}

function getCrumbColors(kind: FoodKind): string[] {
  switch (kind) {
    case 'burger':
      return ['#F59E0B', '#FACC15', '#7C2D12', '#FEF3C7'];
    case 'golden_burger':
      return ['#FEF08A', '#FACC15', '#F59E0B', '#FFFFFF'];
    case 'soda':
      return ['#38BDF8', '#BAE6FD', '#FFFFFF', '#0284C7'];
    case 'bacon':
      return ['#DC2626', '#FDE68A', '#991B1B'];
    case 'pizza':
      return ['#FACC15', '#EF4444', '#D97706'];
    case 'fries':
      return ['#FDE047', '#F59E0B', '#FEF9C3'];
    case 'donut':
      return ['#F472B6', '#FEF08A', '#38BDF8', '#D97706'];
    default:
      return ['#22C55E', '#84CC16', '#BBF7D0'];
  }
}

export const FeedJaromeModal: React.FC<FeedJaromeModalProps> = ({ open, onClose }) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<SimState>(createInitialSim());
  const gameStateRef = useRef<FeedJaromeGameState>('TITLE_MENU');
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const spritesRef = useRef<JaromeHeadSprites | null>(null);
  const audioRef = useRef<FeedJaromeAudio | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  const [gameState, setGameState] = useState<FeedJaromeGameState>('TITLE_MENU');
  const [muted, setMuted] = useState<boolean>(false);
  const [records, setRecords] = useState<FeedJaromeRecords>(() =>
    typeof window !== 'undefined'
      ? loadFeedJaromeRecords(window.localStorage)
      : loadFeedJaromeRecords(null)
  );
  const recordsRef = useRef<FeedJaromeRecords>(records);

  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    weightLbs: FEED_JAROME_CONFIG.startingWeightLbs,
    peakWeightLbs: FEED_JAROME_CONFIG.startingWeightLbs,
    growthRatio: 1.0,
    hp: FEED_JAROME_CONFIG.maxHp,
    streak: 0,
    bestStreak: 0,
    junkCaught: 0,
    speedMultiplier: 1.0,
    burpCharge: 0,
    feverTimerSec: 0,
    shieldCharges: 0,
    isNewBestScore: false,
    isNewPeakWeight: false,
  });

  const syncHudFromSim = useCallback(
    (extras?: { isNewBestScore?: boolean; isNewPeakWeight?: boolean }) => {
      const s = simRef.current;
      setHud((prev) => ({
        score: s.score,
        weightLbs: s.weightLbs,
        peakWeightLbs: s.peakWeightLbs,
        growthRatio: s.bodyScale / FEED_JAROME_CONFIG.startingBodyScale,
        hp: s.hp,
        streak: s.streak,
        bestStreak: s.bestStreak,
        junkCaught: s.junkCaught,
        speedMultiplier: s.speedMultiplier,
        burpCharge: Math.round(s.burpCharge),
        feverTimerSec: s.feverTimerSec,
        shieldCharges: s.shieldCharges,
        isNewBestScore: extras?.isNewBestScore ?? prev.isNewBestScore,
        isNewPeakWeight: extras?.isNewPeakWeight ?? prev.isNewPeakWeight,
      }));
    },
    []
  );

  // Shared visual helper functions accessible to both sim loop and Mega Burp trigger
  const spawnParticles = useCallback(
    (
      x: number,
      y: number,
      colors: string[],
      count: number,
      speedMin = 70,
      speedMax = 240
    ) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 95,
          size: 3.2 + Math.random() * 5,
          color: colors[i % colors.length],
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
        });
      }
    },
    []
  );

  const addFloater = useCallback(
    (
      text: string,
      x: number,
      y: number,
      color: string,
      stroke = '#0F172A',
      size = 19
    ) => {
      simRef.current.floaters.push({
        text,
        x,
        y,
        vy: -78,
        color,
        stroke,
        life: 0.98,
        maxLife: 0.98,
        size,
      });
    },
    []
  );

  // Trigger the hilarious MEGA BURP SHOCKWAVE when Burp Meter reaches 100%!
  const triggerMegaBurp = useCallback(() => {
    if (gameStateRef.current !== 'PLAYING') return;
    const s = simRef.current;
    if (s.burpCharge < FEED_JAROME_CONFIG.burpMax) return;

    audioRef.current?.unlock();

    // Count & yeet every healthy veggie currently on screen!
    let yeetedCount = 0;
    for (let i = s.foods.length - 1; i >= 0; i--) {
      const f = s.foods[i];
      if (f.category === 'healthy') {
        yeetedCount++;
        const dx = f.x - s.mouthWorldX;
        const dir = dx >= 0 ? 1 : -1;
        s.yeetedFoods.push({
          kind: f.kind,
          x: f.x,
          y: f.y,
          vx: dir * (280 + Math.random() * 340),
          vy: -(520 + Math.random() * 260),
          rotation: f.rotation,
          spin: dir * (12 + Math.random() * 8),
          life: 0.85,
          maxLife: 0.85,
        });
        spawnParticles(f.x, f.y, ['#BEF264', '#FDE047', '#22C55E'], 10, 90, 260);
        addFloater('+50 YEET!', f.x, f.y - 12, '#BEF264', '#1A2E05', 19);
        s.foods.splice(i, 1);
      } else {
        // Magnetize EVERY junk food & power-up on screen straight into Jarome's mouth!
        f.magnetized = true;
      }
    }

    const res = resolveMegaBurp({
      score: s.score,
      burpCharge: s.burpCharge,
      yeetedVeggiesCount: yeetedCount,
      feverTimerSec: s.feverTimerSec,
    });
    if (!res.triggered) return;

    s.score = res.nextScore;
    s.burpCharge = res.nextBurpCharge;
    s.hitFreezeTimer = 0.055;
    s.screenShake = 20;
    s.bellyJiggleVel += 9.5;
    s.pendingBurpAfterChew = false;
    s.mood = 'MEGA_BURPING';
    s.moodTimer = 0.88;
    s.burpCloudAlpha = 1.0;
    s.burpCloudScale = 0.22;
    s.bubble = {
      text: MEGA_BURP_BUBBLES[Math.floor(Math.random() * MEGA_BURP_BUBBLES.length)],
      variant: 'mega',
      life: 1.25,
      maxLife: 1.25,
    };

    const maxR = Math.hypot(s.stageW, s.stageH) * 0.92;
    s.shockwaves.push(
      {
        x: s.mouthWorldX,
        y: s.mouthWorldY,
        radius: 26,
        maxRadius: maxR,
        delay: 0,
        life: 0.62,
        maxLife: 0.62,
      },
      {
        x: s.mouthWorldX,
        y: s.mouthWorldY,
        radius: 18,
        maxRadius: maxR * 0.84,
        delay: 0.1,
        life: 0.56,
        maxLife: 0.56,
      }
    );

    spawnParticles(
      s.mouthWorldX,
      s.mouthWorldY,
      ['#BEF264', '#FDE047', '#84CC16', '#FFFFFF'],
      28,
      140,
      420
    );
    addFloater(
      yeetedCount > 0 ? `MEGA BURP! +${res.bonusPoints}` : 'MEGA BURP VACUUM!',
      s.mouthWorldX,
      Math.max(84, s.headTopWorldY - 12),
      '#BEF264',
      '#1A2E05',
      24
    );

    audioRef.current?.playMegaBurp();
    syncHudFromSim();
  }, [addFloater, spawnParticles, syncHudFromSim]);

  // Lazy-init Web Audio synth
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new FeedJaromeAudio();
    }
    audioRef.current.setMuted(muted);
  }, [muted]);

  // Pre-bake Jarome's borderless split-jaw head cutout from bundled portrait once when opened
  useEffect(() => {
    if (!open || spritesRef.current) return;
    let active = true;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!active) return;
      spritesRef.current = buildJaromeHeadSprites(img);
    };
    img.src = jaromePortraitUrl;
    return () => {
      active = false;
    };
  }, [open]);

  // Measure full LabTools window stage dynamically via ResizeObserver
  useEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 100 || rect.height < 100) return;
      const prevW = simRef.current.stageW;
      const ratioX = prevW > 0 ? simRef.current.playerX / prevW : 0.5;
      simRef.current.stageW = rect.width;
      simRef.current.stageH = rect.height;
      simRef.current.playerX = Math.max(55, Math.min(rect.width - 55, ratioX * rect.width));
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  // Reset to clean title overlay whenever opened
  useEffect(() => {
    if (!open) return;
    const loaded = loadFeedJaromeRecords(
      typeof window !== 'undefined' ? window.localStorage : null
    );
    setRecords(loaded);
    recordsRef.current = loaded;
    const rect = stageRef.current?.getBoundingClientRect();
    const w = rect && rect.width > 100 ? rect.width : 940;
    const h = rect && rect.height > 100 ? rect.height : 680;
    simRef.current = createInitialSim(w, h);
    gameStateRef.current = 'TITLE_MENU';
    setGameState('TITLE_MENU');
    keysRef.current = { left: false, right: false };
    syncHudFromSim({ isNewBestScore: false, isNewPeakWeight: false });
  }, [open, syncHudFromSim]);

  const startNewRun = useCallback(() => {
    audioRef.current?.unlock();
    const prev = simRef.current;
    const fresh = createInitialSim(prev.stageW, prev.stageH);
    fresh.mouseTargetX = prev.mouseTargetX;
    if (fresh.mouseTargetX !== null) {
      fresh.playerX = Math.max(70, Math.min(fresh.stageW - 70, fresh.mouseTargetX));
    }
    simRef.current = fresh;
    gameStateRef.current = 'PLAYING';
    setGameState('PLAYING');
    syncHudFromSim({ isNewBestScore: false, isNewPeakWeight: false });
  }, [syncHudFromSim]);

  const togglePause = useCallback(() => {
    if (gameStateRef.current === 'PLAYING') {
      gameStateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (gameStateRef.current === 'PAUSED') {
      gameStateRef.current = 'PLAYING';
      setGameState('PLAYING');
      lastFrameRef.current = performance.now();
    }
  }, []);

  // Keyboard controls (Left/Right arrows, A/D, Space = Mega Burp / Start, Escape = Pause/Exit)
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        keysRef.current.left = true;
        simRef.current.mouseTargetX = null;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        keysRef.current.right = true;
        simRef.current.mouseTargetX = null;
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (gameStateRef.current === 'PLAYING' || gameStateRef.current === 'PAUSED') {
          togglePause();
        } else {
          onClose();
        }
      } else if (e.key === ' ') {
        e.preventDefault();
        if (gameStateRef.current === 'PLAYING') {
          triggerMegaBurp();
        } else if (gameStateRef.current === 'TITLE_MENU' || gameStateRef.current === 'GAME_OVER') {
          startNewRun();
        } else if (gameStateRef.current === 'PAUSED') {
          togglePause();
        }
      } else if (e.key === 'Enter') {
        if (gameStateRef.current === 'TITLE_MENU' || gameStateRef.current === 'GAME_OVER') {
          e.preventDefault();
          startNewRun();
        } else if (gameStateRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = false;
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [open, onClose, startNewRun, togglePause, triggerMegaBurp]);

  // Main 60 FPS Simulation + Transparent Full-Window Canvas Renderer
  useEffect(() => {
    if (!open) return;

    const triggerGameOver = () => {
      const s = simRef.current;
      s.mood = 'KO';
      s.moodTimer = 999;
      s.jawOpen = 0.58;
      s.pendingBurpAfterChew = false;
      s.swallowingFood = null;
      s.feverTimerSec = 0;
      gameStateRef.current = 'GAME_OVER';
      setGameState('GAME_OVER');
      audioRef.current?.playGameOver();

      const saved = mergeAndSaveFeedJaromeRecords(
        recordsRef.current,
        s.score,
        s.peakWeightLbs,
        typeof window !== 'undefined' ? window.localStorage : null
      );
      recordsRef.current = saved.records;
      setRecords(saved.records);
      syncHudFromSim({
        isNewBestScore: saved.isNewBestScore,
        isNewPeakWeight: saved.isNewPeakWeight,
      });
    };

    const stepSimulation = (dt: number) => {
      const s = simRef.current;
      s.time += dt;

      // Brief comic hit-freeze pop on Mega Burp!
      if (s.hitFreezeTimer > 0) {
        s.hitFreezeTimer = Math.max(0, s.hitFreezeTimer - dt);
        s.screenShake = Math.max(0, s.screenShake - dt * 14);
        return;
      }

      // Natural blinking timer so Jarome's face feels genuinely alive!
      if (s.blinkTimer > 0) {
        s.blinkTimer -= dt;
        const p = 1 - Math.max(0, s.blinkTimer) / 0.14;
        s.blinkAmount = Math.sin(p * Math.PI);
      } else {
        s.blinkAmount = 0;
        s.blinkCooldown -= dt;
        if (s.blinkCooldown <= 0) {
          s.blinkTimer = 0.14;
          s.blinkCooldown = 2.2 + Math.random() * 2.5;
        }
      }

      // Decay screen flashes, shakes, and spring belly physics
      s.redFlashAlpha = Math.max(0, s.redFlashAlpha - dt * 1.45);
      s.goldFlashAlpha = Math.max(0, s.goldFlashAlpha - dt * 1.35);
      s.screenShake = Math.max(0, s.screenShake - dt * 34);

      const springK = 185;
      const damping = 9.0;
      const accel = -springK * s.bellyJiggle - damping * s.bellyJiggleVel;
      s.bellyJiggleVel += accel * dt;
      s.bellyJiggle += s.bellyJiggleVel * dt;

      // Smoothly grow WHOLE Sea Lion Jarome (from compact 0.68x up to giant 1.68x!) + plump belly!
      const targetBodyScale = getBodyScaleFromWeight(s.weightLbs);
      const targetBellyScale = getBellyScaleFromWeight(s.weightLbs);
      s.bodyScale += (targetBodyScale - s.bodyScale) * Math.min(1, dt * 6.5);
      s.bellyScale += (targetBellyScale - s.bellyScale) * Math.min(1, dt * 7.5);

      if (s.swallowingFood) {
        s.swallowingFood.progress += dt / 0.16;
        if (s.swallowingFood.progress >= 1) {
          s.swallowingFood = null;
        }
      }

      if (s.burpCloudAlpha > 0) {
        s.burpCloudAlpha = Math.max(0, s.burpCloudAlpha - dt * 1.4);
        s.burpCloudScale = Math.min(1.85, s.burpCloudScale + dt * 2.0);
      }

      if (s.bubble) {
        s.bubble.life -= dt;
        if (s.bubble.life <= 0) s.bubble = null;
      }

      // Update expanding Mega Burp shockwaves
      for (let i = s.shockwaves.length - 1; i >= 0; i--) {
        const sw = s.shockwaves[i];
        if (sw.delay > 0) {
          sw.delay -= dt;
          continue;
        }
        sw.life -= dt;
        const progress = 1 - Math.max(0, sw.life) / sw.maxLife;
        sw.radius = 24 + (sw.maxRadius - 24) * (1 - Math.pow(1 - progress, 2.2));
        if (sw.life <= 0) s.shockwaves.splice(i, 1);
      }

      // Update spinning yeeted veggies flying off screen!
      for (let i = s.yeetedFoods.length - 1; i >= 0; i--) {
        const yf = s.yeetedFoods[i];
        yf.life -= dt;
        yf.vy += 420 * dt;
        yf.x += yf.vx * dt;
        yf.y += yf.vy * dt;
        yf.rotation += yf.spin * dt;
        if (yf.life <= 0) s.yeetedFoods.splice(i, 1);
      }

      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.life -= dt;
        p.vy += 460 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.floaters.length - 1; i >= 0; i--) {
        const f = s.floaters[i];
        f.life -= dt;
        f.y += f.vy * dt;
        f.vy *= Math.pow(0.25, dt);
        if (f.life <= 0) s.floaters.splice(i, 1);
      }

      const mode = gameStateRef.current;
      if (mode === 'TITLE_MENU') {
        s.playerX = s.stageW * 0.5 + Math.sin(s.time * 1.4) * 68;
        s.playerVx = Math.cos(s.time * 1.4) * 90;
        s.headAimAngle = Math.sin(s.time * 2.0) * 0.12;
        s.jawOpen = 0.12 + Math.max(0, Math.sin(s.time * 2.6)) * 0.52;
        s.cheekPuff = 0;
        s.droolAlpha = 0;
        s.mood = 'LOOKING_UP';
        return;
      }

      if (mode !== 'PLAYING') {
        if (mode === 'GAME_OVER') {
          s.playerVx *= Math.pow(0.05, dt);
          s.headShakeX = 0;
          s.droolAlpha = 0;
          s.jawOpen = 0.54 + Math.sin(s.time * 2.4) * 0.06;
        }
        return;
      }

      // --- PLAYING STATE ---
      s.elapsedPlaySec += dt;
      if (s.feverTimerSec > 0) {
        s.feverTimerSec = Math.max(0, s.feverTimerSec - dt);
      }
      const feverActive = s.feverTimerSec > 0;
      const diff = getDifficultyProfile(s.elapsedPlaySec, s.junkCaught);
      s.speedMultiplier = diff.speedMultiplier;

      // Dynamic movement bounds adapt cleanly as Jarome grows from compact cub -> colossal unit!
      const marginX = Math.min(s.stageW * 0.3, Math.max(54, s.bodyHalfWidth * 0.78));
      const maxKeyboardSpeed = 690;
      const moveDir = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
      if (moveDir !== 0) {
        const targetVx = moveDir * maxKeyboardSpeed;
        s.playerVx += (targetVx - s.playerVx) * Math.min(1, dt * 16);
        s.playerX += s.playerVx * dt;
      } else if (s.mouseTargetX !== null) {
        const clampedTarget = Math.max(marginX, Math.min(s.stageW - marginX, s.mouseTargetX));
        const deltaX = clampedTarget - s.playerX;
        const stepX = deltaX * Math.min(1, dt * 19);
        s.playerVx = stepX / Math.max(0.001, dt);
        s.playerX += stepX;
      } else {
        s.playerVx *= Math.pow(0.001, dt);
        s.playerX += s.playerVx * dt;
      }

      if (s.playerX < marginX) {
        s.playerX = marginX;
        s.playerVx = 0;
      } else if (s.playerX > s.stageW - marginX) {
        s.playerX = s.stageW - marginX;
        s.playerVx = 0;
      }

      // Smart Power-Up Cooldown (Fizzy Soda heals clutch HP; Golden Burger triggers Cheat Day Fever!)
      s.powerUpCooldown -= dt;

      // Spawn falling junk, healthy greens, and special power-ups
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        const effectiveInterval = feverActive
          ? Math.max(0.24, diff.spawnIntervalSec * 0.56)
          : diff.spawnIntervalSec;
        s.spawnTimer = effectiveInterval * (0.85 + Math.random() * 0.3);

        let kind: FoodKind;
        if (s.powerUpCooldown <= 0 && !feverActive) {
          // Higher Soda spawn probability when HP is below 65 so comebacks feel exciting!
          const sodaChance = s.hp <= 60 ? 0.66 : 0.48;
          kind = Math.random() < sodaChance ? 'soda' : 'golden_burger';
          s.powerUpCooldown = 8.5 + Math.random() * 4.5;
        } else if (!feverActive && Math.random() < diff.healthyChance) {
          kind = HEALTHY_FOOD_KINDS[Math.floor(Math.random() * HEALTHY_FOOD_KINDS.length)];
        } else {
          kind = JUNK_FOOD_KINDS[Math.floor(Math.random() * JUNK_FOOD_KINDS.length)];
        }

        const spec = FOOD_SPECS[kind];
        const spawnX = pickFairSpawnX({
          stageWidth: s.stageW,
          margin: 56,
          category: spec.category,
          lastJunkX: s.lastJunkX,
          speedMultiplier: diff.speedMultiplier,
          rand: Math.random,
        });
        if (spec.category !== 'healthy') {
          s.lastJunkX = spawnX;
        }

        const heightSpeedFactor = Math.max(0.95, Math.min(1.45, s.stageH / 560));
        const fallSpeed =
          FEED_JAROME_CONFIG.baseFallSpeed *
          heightSpeedFactor *
          diff.speedMultiplier *
          spec.speedMult *
          (feverActive ? 1.06 : 1) *
          (0.92 + Math.random() * 0.16);

        s.foods.push({
          id: s.nextFoodId++,
          kind,
          category: spec.category,
          x: spawnX,
          y: -36,
          vx: (Math.random() - 0.5) * 26,
          vy: fallSpeed,
          rotation: (Math.random() - 0.5) * 0.5,
          spin: (Math.random() - 0.5) * 2.4,
          radius: spec.radius,
          magnetized: false,
        });
      }

      // Track nearest falling junk or power-up above Jarome for wide-open mouth + hungry drool!
      let nearestTasty: FallingFood | null = null;
      let bestPriority = Infinity;
      let tastyInCatchCone = false;

      const catchConeHalfW = Math.max(105, 138 * s.bodyScale);
      const catchConeHeight = Math.max(210, 265 * s.bodyScale);

      for (const f of s.foods) {
        if (f.category === 'healthy') continue;
        const dy = s.mouthWorldY - f.y;
        if (dy < -45) continue;
        const dx = Math.abs(f.x - s.mouthWorldX);
        const scoreDist = dy + dx * 0.55 - (f.category === 'powerup' ? 80 : 0);
        if (scoreDist < bestPriority) {
          bestPriority = scoreDist;
          nearestTasty = f;
        }
        if (dx < catchConeHalfW && dy > -14 && dy < catchConeHeight) {
          tastyInCatchCone = true;
        }
      }

      const targetDrool = tastyInCatchCone ? 1 : 0;
      s.droolAlpha += (targetDrool - s.droolAlpha) * Math.min(1, dt * 8);

      // Advance timed facial reactions
      if (s.moodTimer > 0) {
        s.moodTimer -= dt;
        if (s.mood === 'CHEWING') {
          const chewProgress = 1 - Math.max(0, s.moodTimer) / 0.44;
          const chompIndex = Math.floor(chewProgress * 3);
          if (chompIndex > s.lastChewChompIndex && chompIndex < 3) {
            s.lastChewChompIndex = chompIndex;
            audioRef.current?.playChew(chompIndex);
            spawnParticles(
              s.mouthWorldX,
              s.mouthWorldY + 6,
              ['#FDE047', '#F59E0B', '#FEF3C7'],
              5,
              55,
              150
            );
          }
          if (s.moodTimer <= 0 && s.pendingBurpAfterChew) {
            s.pendingBurpAfterChew = false;
            s.mood = 'BURPING';
            s.moodTimer = 0.46;
            s.bellyJiggleVel += 4.2;
            s.burpCloudAlpha = 0.94;
            s.burpCloudScale = 0.14;
            const bubbleText =
              s.streak >= 5
                ? '*MEGA BURRRP!*'
                : BURP_BUBBLES[s.junkCaught % BURP_BUBBLES.length];
            s.bubble = { text: bubbleText, variant: 'burp', life: 0.9, maxLife: 0.9 };
            audioRef.current?.playBurp(Math.min(3, 1 + s.streak * 0.18));
          }
        } else if (s.moodTimer <= 0) {
          s.mood = tastyInCatchCone
            ? 'CATCHING'
            : feverActive
              ? 'FEVER_HYPE'
              : nearestTasty
                ? 'LOOKING_UP'
                : 'IDLE';
        }
      } else {
        s.mood = tastyInCatchCone
          ? 'CATCHING'
          : feverActive
            ? 'FEVER_HYPE'
            : nearestTasty
              ? 'LOOKING_UP'
              : 'IDLE';
      }

      // Drive head aim, eye tracking, dramatic jaw openness, cheek puff, and shiver!
      let targetAim = 0;
      let targetLookX = 0;
      let targetLookY = -0.25;
      if (nearestTasty && s.mood !== 'GAGGING' && s.mood !== 'SAD_MISSED' && s.mood !== 'MEGA_BURPING') {
        const dx = nearestTasty.x - s.playerX;
        const dy = Math.max(40, s.mouthWorldY - nearestTasty.y);
        targetAim = Math.max(-0.3, Math.min(0.3, Math.atan2(dx, dy) * 0.48));
        targetLookX = Math.max(-1, Math.min(1, dx / 180));
        targetLookY = Math.max(-1, Math.min(0.2, -dy / 260));
      }
      s.headAimAngle += (targetAim - s.headAimAngle) * Math.min(1, dt * 11);
      s.lookOffsetX += (targetLookX - s.lookOffsetX) * Math.min(1, dt * 12);
      s.lookOffsetY += (targetLookY - s.lookOffsetY) * Math.min(1, dt * 12);

      let targetJaw = 0;
      let targetCheek = 0;
      if (s.mood === 'MEGA_BURPING') {
        targetJaw = 1.0;
        targetCheek = 1.0;
      } else if (s.mood === 'CATCHING') {
        targetJaw = 1.0;
        targetCheek = 0.05;
      } else if (s.mood === 'CHEWING') {
        const chompWave = 0.5 + 0.5 * Math.sin(s.time * 36);
        targetJaw = 0.14 + chompWave * 0.72;
        targetCheek = 0.6 + (1 - chompWave) * 0.4;
      } else if (s.mood === 'BURPING') {
        targetJaw = 0.8 + Math.sin(s.time * 32) * 0.09;
        targetCheek = 1.0;
      } else if (s.mood === 'SODA_GULP') {
        targetJaw = 0.48 + Math.sin(s.time * 24) * 0.14;
        targetCheek = 0.75;
      } else if (s.mood === 'FEVER_HYPE') {
        targetJaw = 0.45 + Math.sin(s.time * 18) * 0.12;
        targetCheek = 0.35;
      } else if (s.mood === 'SHIELD_BOUNCE') {
        targetJaw = 0.25;
        targetCheek = 0.4;
      } else if (s.mood === 'GAGGING') {
        targetJaw = 0.96;
        targetCheek = 0.18;
      } else if (s.mood === 'SAD_MISSED') {
        targetJaw = 0.44 + Math.sin(s.time * 24) * 0.08;
        targetCheek = 0;
      } else if (s.mood === 'LOOKING_UP') {
        targetJaw = 0.24;
        targetCheek = 0;
      }
      s.jawOpen += (targetJaw - s.jawOpen) * Math.min(1, dt * 22);
      s.cheekPuff += (targetCheek - s.cheekPuff) * Math.min(1, dt * 15);
      s.headShakeX =
        s.mood === 'GAGGING'
          ? Math.sin(s.time * 58) * 11
          : s.mood === 'MEGA_BURPING'
            ? Math.sin(s.time * 64) * 5
            : 0;

      // Update falling foods & evaluate mouth catches + misses
      let hudDirty = false;
      const floorMissY = s.stageH - 6;

      for (let i = s.foods.length - 1; i >= 0; i--) {
        const f = s.foods[i];

        if (f.magnetized) {
          // Mega Burp Vacuum! Pull junk & power-ups directly into Jarome's open mouth!
          const dxM = s.mouthWorldX - f.x;
          const dyM = s.mouthWorldY - f.y;
          const dist = Math.max(1, Math.hypot(dxM, dyM));
          const pullSpeed = 1080;
          f.x += (dxM / dist) * pullSpeed * dt;
          f.y += (dyM / dist) * pullSpeed * dt;
          f.rotation += f.spin * 3.5 * dt;
        } else {
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.rotation += f.spin * dt;
          if (f.x < 34) {
            f.x = 34;
            f.vx = Math.abs(f.vx);
          } else if (f.x > s.stageW - 34) {
            f.x = s.stageW - 34;
            f.vx = -Math.abs(f.vx);
          }
        }

        const dxMouth = f.x - s.mouthWorldX;
        const dyMouth = f.y - s.mouthWorldY;
        const distMouth = Math.hypot(dxMouth, dyMouth);

        // Generous playful suction right above Jarome's open mouth for junk & power-ups!
        const magnetRange = Math.max(105, 130 * s.bodyScale);
        if (!f.magnetized && f.category !== 'healthy' && distMouth < magnetRange && dyMouth < 26) {
          f.x -= dxMouth * Math.min(1, dt * 6.8);
        }

        const effectiveMouthR = Math.max(46, s.mouthRadius);
        const catchRadius =
          f.category === 'healthy'
            ? effectiveMouthR * 0.76 + f.radius
            : effectiveMouthR + f.radius + 4;
        const caught = distMouth <= catchRadius;

        if (caught) {
          s.foods.splice(i, 1);
          hudDirty = true;

          if (f.category === 'powerup') {
            const pKind = f.kind as PowerUpKind;
            const res = resolvePowerUpCatch({
              score: s.score,
              weightLbs: s.weightLbs,
              hp: s.hp,
              streak: s.streak,
              junkCaught: s.junkCaught,
              burpCharge: s.burpCharge,
              shieldCharges: s.shieldCharges,
              feverTimerSec: s.feverTimerSec,
              kind: pKind,
            });
            s.score = res.nextScore;
            s.weightLbs = res.nextWeightLbs;
            s.peakWeightLbs = Math.max(s.peakWeightLbs, s.weightLbs);
            s.hp = res.nextHp;
            s.streak = res.nextStreak;
            s.bestStreak = Math.max(s.bestStreak, s.streak);
            s.junkCaught = res.nextJunkCaught;
            s.burpCharge = res.nextBurpCharge;
            s.shieldCharges = res.nextShieldCharges;
            s.feverTimerSec = res.nextFeverTimerSec;
            s.swallowingFood = { kind: f.kind, progress: 0 };
            s.bellyJiggleVel += 6.2;

            if (pKind === 'soda') {
              s.mood = 'SODA_GULP';
              s.moodTimer = 0.68;
              s.pendingBurpAfterChew = false;
              s.bubble = {
                text: SODA_BUBBLES[Math.floor(Math.random() * SODA_BUBBLES.length)],
                variant: 'soda',
                life: 1.0,
                maxLife: 1.0,
              };
              audioRef.current?.playSodaHeal();
              spawnParticles(
                s.mouthWorldX,
                s.mouthWorldY,
                ['#38BDF8', '#BAE6FD', '#FFFFFF', '#7DD3FC'],
                18,
                95,
                270
              );
              addFloater(
                res.hpDelta > 0 ? `+${res.hpDelta} HP!` : 'MAX HP!',
                s.mouthWorldX - 24,
                s.mouthWorldY - 48 * Math.max(0.85, s.bodyScale),
                '#7DD3FC',
                '#0C4A6E',
                22
              );
              addFloater(
                '+35% BURP',
                s.mouthWorldX + 42,
                s.mouthWorldY - 22 * Math.max(0.85, s.bodyScale),
                '#BEF264',
                '#1A2E05',
                17
              );
            } else {
              // GOLDEN CHEAT DAY BURGER! Transmute every active veggie into delicious junk food!
              for (const other of s.foods) {
                if (other.category === 'healthy') {
                  const newKind =
                    JUNK_FOOD_KINDS[Math.floor(Math.random() * JUNK_FOOD_KINDS.length)];
                  other.kind = newKind;
                  other.category = 'junk';
                  other.radius = FOOD_SPECS[newKind].radius;
                  spawnParticles(other.x, other.y, ['#FEF08A', '#FACC15', '#FFFFFF'], 10, 70, 210);
                  addFloater('CHEAT DAY!', other.x, other.y - 10, '#FEF08A', '#713F12', 16);
                }
              }
              s.goldFlashAlpha = 0.34;
              s.screenShake = 12;
              s.mood = 'FEVER_HYPE';
              s.moodTimer = 0.9;
              s.pendingBurpAfterChew = false;
              s.bubble = {
                text: FEVER_BUBBLES[Math.floor(Math.random() * FEVER_BUBBLES.length)],
                variant: 'fever',
                life: 1.2,
                maxLife: 1.2,
              };
              audioRef.current?.playFeverStart();
              spawnParticles(
                s.mouthWorldX,
                s.mouthWorldY,
                ['#FEF08A', '#FACC15', '#F59E0B', '#FFFFFF'],
                24,
                110,
                340
              );
              addFloater(
                'CHEAT DAY FEVER! 2X',
                s.mouthWorldX,
                Math.max(84, s.headTopWorldY - 12),
                '#FEF08A',
                '#713F12',
                23
              );
            }
          } else if (f.category === 'junk') {
            const prevBurp = s.burpCharge;
            const res = resolveJunkCatch({
              score: s.score,
              weightLbs: s.weightLbs,
              hp: s.hp,
              streak: s.streak,
              junkCaught: s.junkCaught,
              burpCharge: s.burpCharge,
              shieldCharges: s.shieldCharges,
              feverTimerSec: s.feverTimerSec,
              kind: f.kind as (typeof JUNK_FOOD_KINDS)[number],
            });
            s.score = res.nextScore;
            s.weightLbs = res.nextWeightLbs;
            s.peakWeightLbs = Math.max(s.peakWeightLbs, s.weightLbs);
            s.streak = res.nextStreak;
            s.bestStreak = Math.max(s.bestStreak, s.streak);
            s.junkCaught = res.nextJunkCaught;
            s.burpCharge = res.nextBurpCharge;

            s.swallowingFood = { kind: f.kind, progress: 0 };
            s.bellyJiggleVel += 5.2;
            if (s.mood !== 'MEGA_BURPING') {
              s.mood = 'CHEWING';
              s.moodTimer = 0.44;
              s.pendingBurpAfterChew = true;
              s.lastChewChompIndex = -1;
            } else {
              audioRef.current?.playChew(s.junkCaught);
            }

            spawnParticles(s.mouthWorldX, s.mouthWorldY, getCrumbColors(f.kind), 14, 80, 240);
            addFloater(
              `+${res.pointsDelta}`,
              s.mouthWorldX - 28,
              s.mouthWorldY - 46 * Math.max(0.85, s.bodyScale),
              feverActive ? '#FEF08A' : '#FDE047',
              '#422006',
              feverActive ? 23 : 20
            );
            addFloater(
              '+15 lbs',
              s.mouthWorldX + 38,
              s.mouthWorldY - 22 * Math.max(0.85, s.bodyScale),
              '#FB923C',
              '#431407',
              16
            );

            // Hype combo callout!
            const comboLabel = getComboHypeLabel(s.streak);
            if (comboLabel) {
              audioRef.current?.playComboChime(s.streak);
              addFloater(
                comboLabel,
                s.playerX,
                Math.max(82, s.headTopWorldY - 28),
                '#FDE047',
                '#7C2D12',
                22
              );
            }

            // Celebrate when Mega Burp hits 100%!
            if (prevBurp < FEED_JAROME_CONFIG.burpMax && s.burpCharge >= FEED_JAROME_CONFIG.burpMax) {
              audioRef.current?.playComboChime(10);
              addFloater(
                'MEGA BURP READY! [SPACE / CLICK]',
                s.stageW * 0.5,
                Math.max(96, s.stageH * 0.25),
                '#BEF264',
                '#1A2E05',
                22
              );
            }
          } else {
            // Caught healthy greens — check Fever / Grease Shield first!
            const res = resolveHealthyCatch({
              score: s.score,
              weightLbs: s.weightLbs,
              hp: s.hp,
              streak: s.streak,
              junkCaught: s.junkCaught,
              burpCharge: s.burpCharge,
              shieldCharges: s.shieldCharges,
              feverTimerSec: s.feverTimerSec,
            });
            s.score = res.nextScore;
            s.hp = res.nextHp;
            s.streak = res.nextStreak;
            s.shieldCharges = res.nextShieldCharges;

            if (res.shieldBlocked) {
              // Smug Grease Shield bounce-off!
              const dir = f.x >= s.mouthWorldX ? 1 : -1;
              s.yeetedFoods.push({
                kind: f.kind,
                x: f.x,
                y: f.y,
                vx: dir * 390,
                vy: -520,
                rotation: f.rotation,
                spin: dir * 15,
                life: 0.75,
                maxLife: 0.75,
              });
              s.screenShake = 6;
              s.mood = 'SHIELD_BOUNCE';
              s.moodTimer = 0.56;
              s.pendingBurpAfterChew = false;
              s.bubble = {
                text: SHIELD_BUBBLES[Math.floor(Math.random() * SHIELD_BUBBLES.length)],
                variant: 'shield',
                life: 0.95,
                maxLife: 0.95,
              };
              audioRef.current?.playShieldBounce();
              spawnParticles(s.mouthWorldX, s.mouthWorldY, ['#38BDF8', '#FEF08A', '#FFFFFF'], 16, 100, 270);
              addFloater(
                'SHIELD BLOCK! +50',
                s.mouthWorldX,
                s.mouthWorldY - 48 * Math.max(0.85, s.bodyScale),
                '#7DD3FC',
                '#0C4A6E',
                21
              );
            } else {
              // Unshielded healthy greens -> -20 HP, red flash, dramatic gag face!
              s.redFlashAlpha = 0.5;
              s.screenShake = 11.5;
              s.pendingBurpAfterChew = false;
              s.swallowingFood = null;
              s.mood = 'GAGGING';
              s.moodTimer = 0.82;
              s.bubble = {
                text: GAG_BUBBLES[Math.floor(Math.random() * GAG_BUBBLES.length)],
                variant: 'gag',
                life: 0.98,
                maxLife: 0.98,
              };
              audioRef.current?.playGagBuzz();
              spawnParticles(
                s.mouthWorldX,
                s.mouthWorldY,
                ['#22C55E', '#84CC16', '#EF4444'],
                16,
                95,
                265
              );
              addFloater(
                '-20 HP',
                s.mouthWorldX,
                s.mouthWorldY - 52 * Math.max(0.85, s.bodyScale),
                '#FCA5A5',
                '#7F1D1D',
                23
              );

              if (res.isGameOver) {
                triggerGameOver();
                return;
              }
            }
          }
          continue;
        }

        // Food fell past bottom edge of the app window
        if (f.y - f.radius > floorMissY) {
          s.foods.splice(i, 1);
          if (f.category === 'junk') {
            // During Cheat Day Fever, missed bonus snacks don't ruin the celebration!
            if (feverActive) {
              spawnParticles(f.x, s.stageH - 12, ['#FDE047', '#F59E0B'], 6, 40, 120);
              continue;
            }
            hudDirty = true;
            const res = resolveMissedJunk({
              score: s.score,
              weightLbs: s.weightLbs,
              hp: s.hp,
              streak: s.streak,
              junkCaught: s.junkCaught,
              burpCharge: s.burpCharge,
              shieldCharges: s.shieldCharges,
              feverTimerSec: s.feverTimerSec,
            });
            s.hp = res.nextHp;
            s.streak = res.nextStreak;
            s.redFlashAlpha = Math.max(s.redFlashAlpha, 0.28);
            s.screenShake = Math.max(s.screenShake, 7);
            if (s.mood !== 'GAGGING' && s.mood !== 'MEGA_BURPING') {
              s.pendingBurpAfterChew = false;
              s.mood = 'SAD_MISSED';
              s.moodTimer = 0.68;
              s.bubble = {
                text: MISSED_BUBBLES[Math.floor(Math.random() * MISSED_BUBBLES.length)],
                variant: 'miss',
                life: 0.88,
                maxLife: 0.88,
              };
            }
            audioRef.current?.playMissSplash();
            spawnParticles(f.x, s.stageH - 12, ['#38BDF8', '#F59E0B', '#E0F2FE'], 13, 75, 210);
            addFloater('-10 HP', f.x, s.stageH - 28, '#FCA5A5', '#7F1D1D', 20);

            if (res.isGameOver) {
              triggerGameOver();
              return;
            }
          } else {
            spawnParticles(f.x, s.stageH - 12, ['#38BDF8', '#BAE6FD'], 6, 40, 110);
          }
        }
      }

      if (hudDirty || s.time - s.lastHudSyncAt > 0.14) {
        s.lastHudSyncAt = s.time;
        syncHudFromSim();
      }
    };

    const drawStage = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = simRef.current;
      const w = Math.max(300, Math.round(s.stageW));
      const h = Math.max(300, Math.round(s.stageH));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Transparent canvas — preserves your real blurred LabTools workspace underneath!
      ctx.clearRect(0, 0, w, h);

      if (s.screenShake > 0.2) {
        const sx = (Math.random() - 0.5) * s.screenShake;
        const sy = (Math.random() - 0.5) * s.screenShake;
        ctx.translate(sx, sy);
      }

      // 1. Expanding Mega Burp Shockwave Rings
      for (const sw of s.shockwaves) {
        if (sw.delay > 0) continue;
        drawShockwaveRing(ctx, sw.x, sw.y, sw.radius, sw.life / sw.maxLife);
      }

      // 2. Draw Sea Lion Jarome (starts trimmer & nimbler at 0.68x -> grows huge up to 1.68x!)
      const playerBaseY = h - 18;
      const metrics = drawSeaLionJarome(ctx, spritesRef.current, {
        x: s.playerX,
        baseY: playerBaseY,
        vx: s.playerVx,
        bodyScale: s.bodyScale,
        bellyScale: s.bellyScale,
        bellyJiggle: s.bellyJiggle,
        mood: s.mood,
        moodTimer: s.moodTimer,
        time: s.time,
        hp: s.hp,
        headAimAngle: s.headAimAngle,
        jawOpen: s.jawOpen,
        cheekPuff: s.cheekPuff,
        lookOffsetX: s.lookOffsetX,
        lookOffsetY: s.lookOffsetY,
        headShakeX: s.headShakeX,
        blinkAmount: s.blinkAmount,
        droolAlpha: s.droolAlpha,
        burpCloudAlpha: s.burpCloudAlpha,
        burpCloudScale: s.burpCloudScale,
        burpReady: s.burpCharge >= FEED_JAROME_CONFIG.burpMax,
        feverActive: s.feverTimerSec > 0,
        shieldActive: s.shieldCharges > 0,
        swallowingFood: s.swallowingFood,
      });
      s.mouthWorldX = metrics.mouthWorldX;
      s.mouthWorldY = metrics.mouthWorldY;
      s.mouthRadius = metrics.mouthRadius;
      s.bodyHalfWidth = metrics.bodyHalfWidth;
      s.headTopWorldY = metrics.headTopWorldY;

      // 3. Draw Falling Food & Power-Ups
      for (const f of s.foods) {
        drawFoodItem(ctx, f.kind, f.x, f.y, f.rotation, f.magnetized ? 1.08 : 1);
      }

      // 4. Draw Yeeted Spinning Veggies flying away!
      for (const yf of s.yeetedFoods) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, (yf.life / yf.maxLife) * 1.4));
        drawFoodItem(ctx, yf.kind, yf.x, yf.y, yf.rotation, 0.92);
        ctx.restore();
      }

      // 5. Draw Particles
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 6. Draw Comic Speech Bubble
      if (s.bubble) {
        const b = s.bubble;
        const age = b.maxLife - b.life;
        const popScale = age < 0.12 ? 0.5 + (age / 0.12) * 0.58 : 1;
        const fade = b.life < 0.2 ? b.life / 0.2 : 1;
        ctx.save();
        ctx.font = '800 17px system-ui, -apple-system, sans-serif';
        const textW = ctx.measureText(b.text).width;
        const bw = textW + 30;
        const bh = 38;
        const sideOffset = (88 + 26 * s.bodyScale) * (s.playerX > w * 0.65 ? -1 : 1);
        const bx = Math.max(bw * 0.5 + 16, Math.min(w - bw * 0.5 - 16, s.playerX + sideOffset));
        const by = Math.max(46, s.headTopWorldY + 12);

        ctx.translate(bx, by);
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = Math.max(0, fade);

        const styles: Record<SpeechBubble['variant'], { bg: string; border: string; text: string }> = {
          burp: { bg: '#FFFFFF', border: '#0F172A', text: '#0F172A' },
          mega: { bg: '#ECFCCB', border: '#4D7C0F', text: '#365314' },
          gag: { bg: '#FEF2F2', border: '#DC2626', text: '#B91C1C' },
          miss: { bg: '#FFFBEB', border: '#D97706', text: '#B45309' },
          soda: { bg: '#F0F9FF', border: '#0284C7', text: '#0369A1' },
          fever: { bg: '#FEF9C3', border: '#CA8A04', text: '#854D0E' },
          shield: { bg: '#E0F2FE', border: '#0369A1', text: '#0C4A6E' },
        };
        const st = styles[b.variant];

        ctx.shadowColor = 'rgba(2, 6, 23, 0.35)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = st.bg;
        ctx.strokeStyle = st.border;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 14);
        ctx.fill();
        ctx.stroke();

        ctx.shadowColor = 'transparent';
        const tailDir = s.playerX > bx ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(tailDir * 8, bh * 0.5 - 2);
        ctx.lineTo(tailDir * 24, bh * 0.5 + 14);
        ctx.lineTo(tailDir * 24, bh * 0.5 - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = st.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.text, 0, 1);
        ctx.restore();
      }

      // 7. Draw Floating Callouts
      for (const fl of s.floaters) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fl.life / fl.maxLife);
        ctx.font = `800 ${fl.size}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = fl.stroke;
        ctx.strokeText(fl.text, fl.x, fl.y);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
        ctx.restore();
      }

      // 8. Full-Window Subtle Flash Overlays (Red on damage, Gold on Cheat Day Fever start)
      if (s.redFlashAlpha > 0.01) {
        ctx.fillStyle = `rgba(220, 38, 38, ${s.redFlashAlpha})`;
        ctx.fillRect(0, 0, w, h);
      }
      if (s.goldFlashAlpha > 0.01) {
        ctx.fillStyle = `rgba(250, 204, 21, ${s.goldFlashAlpha})`;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.restore();
    };

    lastFrameRef.current = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      stepSimulation(dt);
      drawStage();

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [open, addFloater, spawnParticles, syncHudFromSim]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'PLAYING') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * simRef.current.stageW;
    simRef.current.mouseTargetX = x;
  }, []);

  const handlePointerDown = useCallback(() => {
    if (gameStateRef.current === 'PLAYING') {
      triggerMegaBurp();
    }
  }, [triggerMegaBurp]);

  if (!open) return null;

  const hpPct = Math.max(0, Math.min(100, (hud.hp / FEED_JAROME_CONFIG.maxHp) * 100));
  const hpBarColor = hud.hp <= 25 ? '#EF4444' : hud.hp <= 55 ? '#F59E0B' : '#22C55E';
  const burpPct = Math.max(0, Math.min(100, (hud.burpCharge / FEED_JAROME_CONFIG.burpMax) * 100));
  const burpReady = hud.burpCharge >= FEED_JAROME_CONFIG.burpMax;
  const shieldActive = hud.shieldCharges > 0 || hud.feverTimerSec > 0;
  const weightRoast = getWeightRoast(hud.peakWeightLbs);

  return (
    <div
      className="absolute inset-0 z-[70] flex flex-col select-none bg-[#06182C]/50 backdrop-blur-[7px] text-white overflow-hidden"
      role="region"
      aria-label="Feed Jarome Overlay"
    >
      {/* Slim Single-Row Translucent Top HUD Bar */}
      <div className="px-3 py-1.5 border-b flex items-center justify-between gap-2 shrink-0 bg-[#071B30]/80 border-sky-300/20 overflow-x-auto">
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-[13px] font-bold tracking-[0.01em] text-white whitespace-nowrap shrink-0">
            Feed Jarome
          </span>

          <div className="h-3.5 w-[1px] bg-sky-200/20" />

          {/* Clean Unboxed Tabular Metrics */}
          <div className="flex items-center gap-2.5 text-[11.5px] tabular-nums whitespace-nowrap">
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
                Weight
              </span>
              <span className="font-mono text-[13px] font-bold text-orange-300">
                {hud.weightLbs} lbs
              </span>
            </div>

            <div className="h-3.5 w-[1px] bg-sky-200/20 hidden sm:block" />

            <div className="hidden sm:flex items-baseline gap-1">
              <span className="text-[9.5px] font-bold uppercase tracking-[0.05em] text-slate-300">
                Size
              </span>
              <span className="font-mono text-[12.5px] font-semibold text-sky-200">
                {hud.growthRatio.toFixed(1)}x
              </span>
            </div>

            {hud.streak >= 2 && (
              <>
                <div className="h-3.5 w-[1px] bg-sky-200/20" />
                <div className="flex items-center gap-1 text-amber-300 font-mono text-[12px] font-bold">
                  <Flame size={12} />
                  <span>{hud.streak}x</span>
                </div>
              </>
            )}

            <div className="h-3.5 w-[1px] bg-sky-200/20 hidden xl:block" />

            <div className="hidden xl:flex items-baseline gap-1 text-slate-200">
              <span className="text-[9.5px] font-bold uppercase tracking-[0.05em] text-slate-300">
                Best
              </span>
              <span className="font-mono text-[12px] font-semibold">
                {records.bestScore.toLocaleString()} · {records.peakWeight} lbs
              </span>
            </div>
          </div>
        </div>

        {/* Right Meters (Mega Burp + Shield + HP) & Action Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Mega Burp Meter / Interactive Ready Trigger */}
          {burpReady && gameState === 'PLAYING' ? (
            <button
              type="button"
              onClick={triggerMegaBurp}
              title="Trigger Mega Burp Shockwave (Space or Click)"
              className="h-[26px] px-2.5 rounded-[6px] bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap shadow-sm transition-transform active:scale-95"
            >
              <Zap size={12} />
              <span>Burp! [Space]</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0" title="Fill to 100% then press Space or Click to unleash Mega Burp">
              <span className="text-[9.5px] font-bold uppercase tracking-[0.05em] text-lime-200 whitespace-nowrap">
                Burp
              </span>
              <div className="w-[58px] h-[9px] rounded-sm bg-slate-900/80 overflow-hidden border border-lime-300/30">
                <div
                  className="h-full transition-all duration-150 bg-lime-400"
                  style={{ width: `${burpPct}%` }}
                />
              </div>
              <span className="font-mono text-[11px] font-bold text-lime-200 tabular-nums whitespace-nowrap">
                {hud.burpCharge}%
              </span>
            </div>
          )}

          {/* Explicit Shield Status (icon + text, never hue-only) */}
          {shieldActive && (
            <div className="flex items-center gap-1 text-[11px] font-bold text-sky-300 whitespace-nowrap shrink-0">
              <Shield size={13} />
              <span>{hud.feverTimerSec > 0 ? 'Fever Shield' : 'Shield'}</span>
            </div>
          )}

          <div className="h-3.5 w-[1px] bg-sky-200/20" />

          {/* HP Bar */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.05em] text-slate-300">
              HP
            </span>
            <div className="w-[68px] h-[9px] rounded-sm bg-slate-900/80 overflow-hidden border border-sky-200/25">
              <div
                className="h-full transition-all duration-150"
                style={{ width: `${hpPct}%`, backgroundColor: hpBarColor }}
              />
            </div>
            <span className="font-mono text-[11.5px] font-bold text-white tabular-nums whitespace-nowrap">
              {hud.hp}/{FEED_JAROME_CONFIG.maxHp}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? 'Unmute Sound' : 'Mute Sound'}
            className="h-[26px] w-[26px] rounded-[6px] border border-sky-200/25 bg-slate-900/60 hover:bg-slate-800/80 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>

          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={togglePause}
              title={gameState === 'PAUSED' ? 'Resume (Esc)' : 'Pause (Esc)'}
              className="h-[26px] px-2 rounded-[6px] border border-sky-200/25 bg-slate-900/60 hover:bg-slate-800/80 text-white text-[11.5px] font-semibold cursor-pointer inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
            >
              {gameState === 'PAUSED' ? <Play size={12} /> : <Pause size={12} />}
              <span>{gameState === 'PAUSED' ? 'Resume' : 'Pause'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            title="Exit Feed Jarome"
            className="h-[26px] px-2.5 rounded-[6px] border border-sky-200/25 bg-slate-900/60 hover:bg-slate-800/80 text-white text-[11.5px] font-semibold cursor-pointer inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
          >
            <X size={12} />
            <span>Exit</span>
          </button>
        </div>
      </div>

      {/* Full-Window Transparent Playfield Over Blurred LabTools Workspace */}
      <div ref={stageRef} className="relative flex-1 min-h-0 w-full">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          className="block w-full h-full cursor-crosshair touch-none"
        />

        {/* Slim Top-Center Cheat Day Fever Countdown Banner (never covers Jarome!) */}
        {gameState === 'PLAYING' && hud.feverTimerSec > 0 && (
          <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-amber-500/90 border border-yellow-200/80 text-slate-950 shadow-lg flex items-center gap-2 text-[12px] font-extrabold tracking-wide whitespace-nowrap">
            <Flame size={14} />
            <span>CHEAT DAY FEVER · 2X POINTS</span>
            <span className="font-mono tabular-nums">{hud.feverTimerSec.toFixed(1)}s</span>
          </div>
        )}

        {/* TITLE OVERLAY */}
        {gameState === 'TITLE_MENU' && (
          <div className="pointer-events-none absolute inset-0 flex items-start justify-center pt-8 sm:pt-12 px-4">
            <div className="pointer-events-auto max-w-[490px] w-full rounded-[12px] bg-[#081C32]/92 border border-sky-300/30 p-5 text-center shadow-2xl space-y-3.5">
              <div className="space-y-1">
                <h2 className="text-[24px] font-extrabold tracking-tight text-white">
                  Feed Jarome
                </h2>
                <p className="text-[12.5px] text-slate-300 leading-relaxed">
                  Move with <strong>Left / Right</strong>, <strong>A / D</strong>, or your{' '}
                  <strong>Mouse</strong>. Fill the <strong>Burp Meter</strong> then press{' '}
                  <strong>Space / Click</strong> to blast veggies away and vacuum snacks!
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-2.5 border-y border-slate-700/80 text-[11.5px]">
                <div>
                  <div className="font-bold text-amber-300">Junk Food</div>
                  <div className="text-slate-300">+15 lbs · +Burp</div>
                </div>
                <div>
                  <div className="font-bold text-sky-300">Fizzy Soda</div>
                  <div className="text-slate-300">+15 HP · +35% Burp</div>
                </div>
                <div>
                  <div className="font-bold text-yellow-300">Golden Burger</div>
                  <div className="text-slate-300">2X Fever · Shield</div>
                </div>
                <div>
                  <div className="font-bold text-red-400">Greens / Miss</div>
                  <div className="text-slate-300">-20 HP / -10 HP</div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 text-[12px] font-mono tabular-nums text-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  <Trophy size={13} className="text-amber-400" />
                  Best {records.bestScore.toLocaleString()}
                </span>
                <span className="text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span>Peak {records.peakWeight} lbs</span>
              </div>

              <div className="pt-0.5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={startNewRun}
                  className="px-6 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[13.5px] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play size={15} />
                  Start Game
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PAUSED OVERLAY */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 bg-[#061526]/45 flex items-center justify-center p-4">
            <div className="max-w-[340px] w-full rounded-[12px] bg-[#081C32]/95 border border-sky-300/30 p-5 text-center space-y-3.5 shadow-2xl">
              <h3 className="text-[21px] font-bold text-white">Game Paused</h3>
              <p className="text-[12.5px] text-slate-300">
                Jarome is resting at{' '}
                <strong className="text-orange-300 font-mono tabular-nums">
                  {hud.weightLbs} lbs
                </strong>{' '}
                (<span className="font-mono tabular-nums">{hud.growthRatio.toFixed(1)}x</span> size).
              </p>
              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={togglePause}
                  className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[13px] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={startNewRun}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-[13px] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Restart
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GAME OVER OVERLAY */}
        {gameState === 'GAME_OVER' && (
          <div className="pointer-events-none absolute inset-0 flex items-start justify-center pt-8 sm:pt-12 px-4">
            <div className="pointer-events-auto max-w-[440px] w-full rounded-[12px] bg-[#081C32]/95 border border-sky-300/30 p-5 text-center space-y-3.5 shadow-2xl">
              <div className="space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-amber-300">
                  Final Rank · {weightRoast.title}
                </div>
                <h3 className="text-[24px] font-extrabold text-white">Game Over</h3>
                <p className="text-[12.5px] text-slate-300">{weightRoast.roast}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-700/80 text-center">
                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-slate-400">
                    Final Score
                  </div>
                  <div className="font-mono text-[22px] font-extrabold text-amber-300 tabular-nums">
                    {hud.score.toLocaleString()}
                  </div>
                  {hud.isNewBestScore && (
                    <div className="text-[11px] font-bold text-amber-200">New Best Score</div>
                  )}
                </div>

                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-slate-400">
                    Peak Weight
                  </div>
                  <div className="font-mono text-[22px] font-extrabold text-orange-300 tabular-nums">
                    {hud.peakWeightLbs} lbs
                  </div>
                  {hud.isNewPeakWeight && (
                    <div className="text-[11px] font-bold text-orange-200">New Peak Weight</div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 text-[12px] text-slate-300 font-mono tabular-nums">
                <span>Size {hud.growthRatio.toFixed(1)}x</span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span>Best Combo {hud.bestStreak}x</span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span>Record {records.bestScore.toLocaleString()}</span>
              </div>

              <div className="pt-0.5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={startNewRun}
                  className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[13.5px] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw size={14} />
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-[13px] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
