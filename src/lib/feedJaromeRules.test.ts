import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FEED_JAROME_CONFIG,
  getBellyScaleFromWeight,
  getBodyScaleFromWeight,
  getComboHypeLabel,
  getDifficultyProfile,
  getWeightRoast,
  isFeedJaromeTrigger,
  loadFeedJaromeRecords,
  mergeAndSaveFeedJaromeRecords,
  pickFairSpawnX,
  resolveHealthyCatch,
  resolveJunkCatch,
  resolveMegaBurp,
  resolveMissedJunk,
  resolvePowerUpCatch,
} from './feedJaromeRules';

test('Feed Jarome trigger matches "jarome daniels" case-insensitively and ignores other searches', () => {
  assert.equal(isFeedJaromeTrigger('jarome daniels'), true);
  assert.equal(isFeedJaromeTrigger('  JAROME   Daniels '), true);
  assert.equal(isFeedJaromeTrigger('Jarome Daniels'), true);
  assert.equal(isFeedJaromeTrigger('jarome'), false);
  assert.equal(isFeedJaromeTrigger('banana'), false);
  assert.equal(isFeedJaromeTrigger('8440'), false);
});

test('Jarome starts smaller (0.68x) and swells dramatically bigger + plump belly with junk food', () => {
  const startBody = getBodyScaleFromWeight(FEED_JAROME_CONFIG.startingWeightLbs);
  assert.equal(startBody, FEED_JAROME_CONFIG.startingBodyScale);
  assert.ok(startBody < 0.75, 'Jarome should start noticeably smaller');

  const first = resolveJunkCatch({
    score: 0,
    weightLbs: FEED_JAROME_CONFIG.startingWeightLbs,
    hp: 100,
    streak: 0,
    junkCaught: 0,
    burpCharge: 0,
    kind: 'burger',
  });
  assert.equal(first.nextWeightLbs, FEED_JAROME_CONFIG.startingWeightLbs + 15);
  assert.equal(first.nextScore, 100);
  assert.equal(first.nextBurpCharge, FEED_JAROME_CONFIG.burpPerJunk);

  const midBody = getBodyScaleFromWeight(520);
  const maxBody = getBodyScaleFromWeight(1500);
  assert.ok(midBody > startBody + 0.4);
  assert.ok(maxBody <= FEED_JAROME_CONFIG.maxBodyScale + 0.001);
  assert.ok(getBellyScaleFromWeight(first.nextWeightLbs) > 1);
  assert.ok(getBellyScaleFromWeight(1200) <= 1.98);
});

test('Fizzy Soda heals +15 HP and supercharges Burp Meter; Golden Burger triggers Cheat Day Fever + Grease Shield', () => {
  const soda = resolvePowerUpCatch({
    score: 200,
    weightLbs: 250,
    hp: 60,
    streak: 2,
    junkCaught: 2,
    burpCharge: 50,
    shieldCharges: 0,
    feverTimerSec: 0,
    kind: 'soda',
  });
  assert.equal(soda.nextHp, 75);
  assert.equal(soda.hpDelta, 15);
  assert.equal(soda.nextBurpCharge, 85);
  assert.equal(soda.nextWeightLbs, 260);

  const golden = resolvePowerUpCatch({
    score: 500,
    weightLbs: 310,
    hp: 75,
    streak: 3,
    junkCaught: 5,
    burpCharge: 85,
    shieldCharges: 0,
    feverTimerSec: 0,
    kind: 'golden_burger',
  });
  assert.equal(golden.nextFeverTimerSec, FEED_JAROME_CONFIG.feverDurationSec);
  assert.equal(golden.nextShieldCharges, 1);
  assert.equal(golden.nextBurpCharge, 100);

  // Double score during Cheat Day Fever
  const feverBurger = resolveJunkCatch({
    score: golden.nextScore,
    weightLbs: golden.nextWeightLbs,
    hp: golden.nextHp,
    streak: 0,
    junkCaught: golden.nextJunkCaught,
    burpCharge: 0,
    shieldCharges: 1,
    feverTimerSec: 4.0,
    kind: 'burger',
  });
  assert.equal(feverBurger.pointsDelta, 200);

  // Grease Shield blocks post-fever healthy veggie hit with 0 HP loss & keeps streak!
  const shielded = resolveHealthyCatch({
    score: 1000,
    weightLbs: 400,
    hp: 70,
    streak: 6,
    junkCaught: 10,
    burpCharge: 40,
    shieldCharges: 1,
    feverTimerSec: 0,
  });
  assert.equal(shielded.shieldBlocked, true);
  assert.equal(shielded.nextHp, 70);
  assert.equal(shielded.nextStreak, 6);
  assert.equal(shielded.nextShieldCharges, 0);
});

test('Mega Burp triggers only at 100%, resets meter, and awards veggie yeet bonus points', () => {
  const notReady = resolveMegaBurp({ score: 400, burpCharge: 80, yeetedVeggiesCount: 3 });
  assert.equal(notReady.triggered, false);
  assert.equal(notReady.nextBurpCharge, 80);

  const ready = resolveMegaBurp({ score: 400, burpCharge: 100, yeetedVeggiesCount: 4 });
  assert.equal(ready.triggered, true);
  assert.equal(ready.bonusPoints, 200);
  assert.equal(ready.nextScore, 600);
  assert.equal(ready.nextBurpCharge, 0);
});

test('Unshielded healthy food deducts 20 HP and missed junk deducts 10 HP, triggering Game Over at 0 HP', () => {
  const afterHealthy = resolveHealthyCatch({
    score: 500,
    weightLbs: 280,
    hp: 100,
    streak: 4,
    junkCaught: 4,
  });
  assert.equal(afterHealthy.nextHp, 80);
  assert.equal(afterHealthy.nextStreak, 0);
  assert.equal(afterHealthy.isGameOver, false);

  const afterMiss = resolveMissedJunk({
    score: 500,
    weightLbs: 280,
    hp: 10,
    streak: 3,
    junkCaught: 4,
  });
  assert.equal(afterMiss.nextHp, 0);
  assert.equal(afterMiss.isGameOver, true);
});

test('Food drop speed accelerates, fair spawn stays reachable, and roasts/combos work cleanly', () => {
  const early = getDifficultyProfile(0, 0);
  const late = getDifficultyProfile(90, 40);
  assert.ok(late.speedMultiplier > early.speedMultiplier);
  assert.ok(late.spawnIntervalSec < early.spawnIntervalSec);

  const xLeft = pickFairSpawnX({
    stageWidth: 900,
    margin: 56,
    category: 'junk',
    lastJunkX: 450,
    speedMultiplier: 2.4,
    rand: () => 0,
  });
  const xRight = pickFairSpawnX({
    stageWidth: 900,
    margin: 56,
    category: 'junk',
    lastJunkX: 450,
    speedMultiplier: 2.4,
    rand: () => 1,
  });
  assert.ok(xLeft >= 56 && xRight <= 844 && xRight - xLeft < 600);

  assert.equal(getComboHypeLabel(3), '3x SNACK ATTACK!');
  assert.equal(getComboHypeLabel(2), null);
  assert.equal(getWeightRoast(250).title, 'Snack Cub');
  assert.equal(getWeightRoast(1050).title, 'PLANETARY CHONK');
});

test('Best Score and Peak Weight persist cleanly in storage and detect new records', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  const initial = loadFeedJaromeRecords(mockStorage);
  assert.equal(initial.bestScore, 0);
  assert.equal(initial.peakWeight, FEED_JAROME_CONFIG.startingWeightLbs);

  const saved1 = mergeAndSaveFeedJaromeRecords(initial, 1450, 385, mockStorage);
  assert.equal(saved1.isNewBestScore, true);
  assert.equal(saved1.isNewPeakWeight, true);
  assert.deepEqual(loadFeedJaromeRecords(mockStorage), { bestScore: 1450, peakWeight: 385 });
});
