import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LOADOUT,
  DEWA_SPLIT_TIERS,
  GIL_MAX_HP,
  GRAFFI_MAX_HP,
  IRIS_EYE_PALETTES,
  MAX_STAGES,
  MUTATED_DEWA_SPLIT_TIERS,
  MUTATED_GIL_MAX_HP,
  MUTATED_GRAFFI_MAX_HP,
  applyPowerUpPickup,
  evaluatePowerUpDrop,
  getBananaHintSchedule,
  getBananaLaunchSpecs,
  getBossCurtainSpecs,
  getBossStageConfig,
  getDewaCounterBananaSpec,
  getDewaSplitChildren,
  getGilFeastHealAmount,
  getGraffiHandIrisBarrageSpecs,
  getLaserBeamSpecs,
  getLoadoutDisplayLabel,
  getRegularStageBlueprint,
  getStarfishVolleySpecs,
  parseBananaSave,
  pickReachableSafeGapX,
  resolveLoadoutOnHullDamage,
  resolvePiercingLaserTargets,
  resolveUnifiedBossMood,
  serializeBananaSave,
  shouldDewaCatchBanana,
  shouldTriggerGilBananaFeast,
} from './bananaBroadsideRules.ts';

test('60-stage campaign places bosses at 10/20/30 and larger mutated bosses at 40/50/60', () => {
  assert.equal(MAX_STAGES, 60);

  const w10 = getBossStageConfig(10);
  const w20 = getBossStageConfig(20);
  const w30 = getBossStageConfig(30);
  const w40 = getBossStageConfig(40);
  const w50 = getBossStageConfig(50);
  const w60 = getBossStageConfig(60);

  assert.ok(w10 && w20 && w30 && w40 && w50 && w60);
  assert.equal(w10.bossId, 'graffi');
  assert.equal(w10.isMutated, false);
  assert.equal(w10.displayName, 'GRAFFI STAR');
  assert.equal(w10.maxHp, GRAFFI_MAX_HP);

  assert.equal(w20.bossId, 'gil');
  assert.equal(w20.isMutated, false);
  assert.equal(w20.displayName, 'BOSS GIL');
  assert.equal(w20.maxHp, GIL_MAX_HP);

  assert.equal(w30.bossId, 'dewa');
  assert.equal(w30.isMutated, false);
  assert.equal(w30.displayName, 'BOSS DEWA');

  assert.equal(w40.bossId, 'graffi');
  assert.equal(w40.isMutated, true);
  assert.equal(w40.displayName, 'MUTATED GRAFFI STAR');
  assert.equal(w40.maxHp, MUTATED_GRAFFI_MAX_HP);
  assert.ok(w40.maxHp > w10.maxHp && w40.scale > w10.scale);

  assert.equal(w50.bossId, 'gil');
  assert.equal(w50.isMutated, true);
  assert.equal(w50.displayName, 'MUTATED BOSS GIL');
  assert.equal(w50.maxHp, MUTATED_GIL_MAX_HP);
  assert.ok(w50.maxHp > w20.maxHp && w50.scale > w20.scale);

  assert.equal(w60.bossId, 'dewa');
  assert.equal(w60.isMutated, true);
  assert.equal(w60.displayName, 'MUTATED BOSS DEWA');
  assert.ok(w60.maxHp > w30.maxHp && w60.scale > w30.scale);

  assert.equal(getBossStageConfig(1), null);
  assert.equal(getBossStageConfig(35), null);
  assert.equal(getBossStageConfig(59), null);
});

test('Boss Dewa splits 540 -> 2x280 -> 4x145 (Stage 30) and 820 -> 2x420 -> 4x210 (Stage 60 Mutated)', () => {
  assert.equal(DEWA_SPLIT_TIERS[0].hp, 540);
  const stdT1 = getDewaSplitChildren({
    x: 460,
    y: 180,
    splitTier: 0,
    arenaW: 920,
    arenaH: 660,
    isMutated: false,
  });
  assert.equal(stdT1.length, 2);
  assert.equal(stdT1[0].hp, 280);
  assert.equal(stdT1[1].hp, 280);
  assert.equal(stdT1[0].isMutated, false);

  const stdT2 = stdT1.flatMap((c) =>
    getDewaSplitChildren({ x: c.x, y: c.y, splitTier: 1, arenaW: 920, arenaH: 660, isMutated: false })
  );
  assert.equal(stdT2.length, 4);
  for (const mini of stdT2) {
    assert.equal(mini.hp, 145);
    assert.equal(getDewaSplitChildren({ x: mini.x, y: mini.y, splitTier: 2, arenaW: 920, arenaH: 660 }).length, 0);
  }

  assert.equal(MUTATED_DEWA_SPLIT_TIERS[0].hp, 820);
  const mutT1 = getDewaSplitChildren({
    x: 460,
    y: 180,
    splitTier: 0,
    arenaW: 920,
    arenaH: 660,
    isMutated: true,
  });
  assert.equal(mutT1.length, 2);
  assert.equal(mutT1[0].hp, 420);
  assert.equal(mutT1[0].isMutated, true);
  assert.ok(mutT1[0].radius > stdT1[0].radius);

  const mutT2 = mutT1.flatMap((c) =>
    getDewaSplitChildren({ x: c.x, y: c.y, splitTier: 1, arenaW: 920, arenaH: 660, isMutated: true })
  );
  assert.equal(mutT2.length, 4);
  assert.equal(mutT2[0].hp, 210);
});

test('Unified 4-state boss facial expressions start smiling, flash upset on hit, and escalate to angry', () => {
  // Full HP smiling
  assert.equal(resolveUnifiedBossMood(220, 220, 0), 'smile');
  // Getting hit while smiling animates upset
  assert.equal(resolveUnifiedBossMood(215, 220, 0.22), 'upset');
  // 51..75% HP baseline upset -> hit flashes mad
  assert.equal(resolveUnifiedBossMood(140, 220, 0), 'upset');
  assert.equal(resolveUnifiedBossMood(140, 220, 0.2), 'mad');
  // 26..50% HP baseline mad -> hit flashes angry
  assert.equal(resolveUnifiedBossMood(90, 220, 0), 'mad');
  assert.equal(resolveUnifiedBossMood(90, 220, 0.2), 'angry');
  // <= 25% HP angry
  assert.equal(resolveUnifiedBossMood(40, 220, 0), 'angry');
});

test('Endurance wave blueprints generate denser multi-subwave swarms across all 60 stages', () => {
  const s1 = getRegularStageBlueprint(1);
  const s25 = getRegularStageBlueprint(25);
  const s55 = getRegularStageBlueprint(55);

  assert.ok(s1.subWaves.length >= 2);
  assert.equal(s1.isMutatedZone, false);
  assert.ok(s25.subWaves.length >= 3);
  assert.equal(s55.isMutatedZone, true);

  const count1 = s1.subWaves.reduce((sum, batch) => sum + batch.length, 0);
  const count55 = s55.subWaves.reduce((sum, batch) => sum + batch.length, 0);
  assert.ok(count55 > count1);
  assert.ok(s55.subWaves[0].some((m) => m.spitCooldown < 90));
});

test('Graffi Star muscular-arm Iris Eye Art barrage fires bigger denser assorted iris orbs', () => {
  assert.ok(IRIS_EYE_PALETTES.length >= 8);

  const stdBarrage = getGraffiHandIrisBarrageSpecs({
    leftHandX: 350,
    leftHandY: 185,
    rightHandX: 570,
    rightHandY: 185,
    shipX: 460,
    shipY: 614,
    mood: 'smile',
    isMutated: false,
    volleyIndex: 0,
  });
  assert.equal(stdBarrage.length, 8); // 4 per hand
  assert.ok(stdBarrage[0].radius >= 15);
  assert.ok(stdBarrage.some((b) => b.x === 350));
  assert.ok(stdBarrage.some((b) => b.x === 570));
  assert.ok(stdBarrage.every((b) => b.vy > 100));
  const distinctColors = new Set(stdBarrage.map((b) => b.irisPaletteIndex));
  assert.equal(distinctColors.size, 8);

  const leftOnly = getGraffiHandIrisBarrageSpecs({
    leftHandX: 350,
    leftHandY: 185,
    rightHandX: 570,
    rightHandY: 185,
    shipX: 460,
    shipY: 614,
    mood: 'mad',
    isMutated: false,
    volleyIndex: 1,
    activeHand: 'left',
  });
  assert.equal(leftOnly.length, 5);
  assert.ok(leftOnly.every((b) => b.x === 350));

  const mutAngryBarrage = getGraffiHandIrisBarrageSpecs({
    leftHandX: 320,
    leftHandY: 190,
    rightHandX: 600,
    rightHandY: 190,
    shipX: 460,
    shipY: 614,
    mood: 'angry',
    isMutated: true,
    volleyIndex: 2,
  });
  assert.equal(mutAngryBarrage.length, 12); // 6 per hand
  assert.ok(mutAngryBarrage[0].radius > stdBarrage[0].radius);
});

test('Boss Gil triggers one-time Banana Feast at <= 20% HP and heals 50% of max HP', () => {
  assert.equal(shouldTriggerGilBananaFeast(140, GIL_MAX_HP, false), false); // > 20%
  assert.equal(shouldTriggerGilBananaFeast(136, GIL_MAX_HP, false), true); // exactly 20%
  assert.equal(shouldTriggerGilBananaFeast(60, GIL_MAX_HP, false), true); // < 20%
  assert.equal(shouldTriggerGilBananaFeast(60, GIL_MAX_HP, true), false); // only happens once!
  assert.equal(shouldTriggerGilBananaFeast(0, GIL_MAX_HP, false), false); // not when dead
  assert.equal(getGilFeastHealAmount(GIL_MAX_HP), 340);
  assert.equal(getGilFeastHealAmount(MUTATED_GIL_MAX_HP), 575);
});

test('Boss Dewa catches bananas only at <= 50% HP and throws them back at the ship', () => {
  assert.equal(
    shouldDewaCatchBanana({ hp: 271, maxHp: 540, isMutated: false, cooldown: 0, roll: 0.01 }),
    false
  ); // above 50% HP
  assert.equal(
    shouldDewaCatchBanana({ hp: 270, maxHp: 540, isMutated: false, cooldown: 0, roll: 0.1 }),
    true
  ); // <= 50% HP and within chance
  assert.equal(
    shouldDewaCatchBanana({ hp: 270, maxHp: 540, isMutated: false, cooldown: 0, roll: 0.9 }),
    false
  ); // chance roll missed
  assert.equal(
    shouldDewaCatchBanana({ hp: 270, maxHp: 540, isMutated: false, cooldown: 0.4, roll: 0.01 }),
    false
  ); // on cooldown

  const counter = getDewaCounterBananaSpec({
    handX: 380,
    handY: 195,
    shipX: 500,
    shipY: 610,
    isMutated: false,
  });
  assert.ok(counter.vy > 300);
  assert.ok(counter.vx > 0); // aimed toward ship on the right
  assert.ok(counter.radius >= 12);
});

test('Graffi Star starbursts, comets, and arena-wide curtains keep clean dodgeable safe corridors', () => {
  const starburst = getStarfishVolleySpecs({
    mode: 'starburst',
    bossX: 460,
    bossY: 170,
    armRadius: 94,
    spinAngle: -Math.PI / 2,
    shipX: 460,
    shipY: 614,
    mood: 'smile',
    isMutated: false,
  });
  assert.equal(starburst.length, 7);
  assert.ok(starburst[0].vx < 0 && starburst[6].vx > 0);

  const mutStarburst = getStarfishVolleySpecs({
    mode: 'starburst',
    bossX: 460,
    bossY: 170,
    armRadius: 118,
    spinAngle: -Math.PI / 2,
    shipX: 460,
    shipY: 614,
    mood: 'angry',
    isMutated: true,
  });
  assert.equal(mutStarburst.length, 11);

  const gapX = pickReachableSafeGapX(460, 920, 0.35);
  assert.ok(gapX >= 110 && gapX <= 810);
  const curtain = getBossCurtainSpecs({
    arenaW: 920,
    spawnY: 198,
    gapCenterX: gapX,
    gapWidth: 112,
    speedY: 260,
    bulletRadius: 10,
    spacing: 46,
  });
  assert.ok(curtain.length >= 14);
  for (const bullet of curtain) {
    assert.ok(Math.abs(bullet.x - gapX) >= 66);
  }
});

test('Save & Continue serializer and parser preserve state and reject corrupted saves', () => {
  const raw = serializeBananaSave({
    wave: 42,
    score: 128450,
    hull: 4,
    maxHull: 5,
    loadout: { spreadLevel: 2, laserLevel: 1 },
    monstersDefeated: 318,
    savedAt: '2026-12-02T08:00:00.000Z',
  });
  const parsed = parseBananaSave(raw);
  assert.ok(parsed);
  assert.equal(parsed.wave, 42);
  assert.equal(parsed.score, 128450);
  assert.equal(parsed.hull, 4);
  assert.deepEqual(parsed.loadout, { spreadLevel: 2, laserLevel: 1 });
  assert.equal(parsed.monstersDefeated, 318);

  assert.equal(parseBananaSave(null), null);
  assert.equal(parseBananaSave('{bad json'), null);
  assert.equal(parseBananaSave(JSON.stringify({ wave: 99 })), null);
  assert.equal(parseBananaSave(JSON.stringify({ wave: 0 })), null);
});

test('Power-ups stack, heal restores hull, and damage resets weapons', () => {
  const s1 = applyPowerUpPickup({ loadout: DEFAULT_LOADOUT, hull: 5, maxHull: 5, kind: 'twin' });
  assert.deepEqual(s1.nextLoadout, { spreadLevel: 1, laserLevel: 0 });
  const s2 = applyPowerUpPickup({ loadout: s1.nextLoadout, hull: 5, maxHull: 5, kind: 'laser' });
  assert.deepEqual(s2.nextLoadout, { spreadLevel: 1, laserLevel: 1 });
  assert.equal(getLoadoutDisplayLabel(s2.nextLoadout), 'Twin+Laser');

  const healed = applyPowerUpPickup({ loadout: s2.nextLoadout, hull: 3, maxHull: 5, kind: 'heal' });
  assert.equal(healed.nextHull, 4);
  assert.deepEqual(healed.nextLoadout, s2.nextLoadout);

  const drop = evaluatePowerUpDrop({
    source: 'monster',
    activeDropCount: 0,
    dropCooldown: 0,
    loadout: DEFAULT_LOADOUT,
    hull: 2,
    maxHull: 5,
    roll: 0.02,
    kindRoll: 0.1,
  });
  assert.equal(drop, 'heal');

  const afterHit = resolveLoadoutOnHullDamage(s2.nextLoadout);
  assert.equal(afterHit.lostWeapon, true);
  assert.deepEqual(afterHit.nextLoadout, DEFAULT_LOADOUT);

  assert.equal(getBananaLaunchSpecs(2, 400, 600).length, 3);
  assert.equal(getLaserBeamSpecs(2, 400).length, 2);
  const res = resolvePiercingLaserTargets(300, 12, 600, [
    { id: 1, x: 300, y: 200, radius: 20 },
    { id: 2, x: 300, y: 120, radius: 20, shielded: true },
  ]);
  assert.deepEqual(res.damagedIds, [1]);
  assert.deepEqual(res.blockedIds, [2]);

  const sched = getBananaHintSchedule(10000);
  assert.equal(sched.respawnDelayMs, 10000);
  assert.ok(sched.showDelayMs < sched.fadeOutStartMs);
});
