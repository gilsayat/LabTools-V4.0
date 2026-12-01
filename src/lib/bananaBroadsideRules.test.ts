import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LOADOUT,
  DEWA_SPLIT_TIERS,
  applyPowerUpPickup,
  evaluatePowerUpDrop,
  getBananaHintSchedule,
  getBananaLaunchSpecs,
  getDewaSplitChildren,
  getLaserBeamSpecs,
  getLoadoutDisplayLabel,
  getLoadoutFireCooldown,
  resolveDewaMood,
  resolveLoadoutOnHullDamage,
  resolvePiercingLaserTargets,
} from './bananaBroadsideRules';

test('Boss Dewa splits 75 HP -> two 40 HP -> four 22 HP -> stops splitting', () => {
  assert.equal(DEWA_SPLIT_TIERS[0].hp, 75);
  assert.equal(DEWA_SPLIT_TIERS[1].hp, 40);
  assert.equal(DEWA_SPLIT_TIERS[2].hp, 22);

  const tier1 = getDewaSplitChildren({
    x: 460,
    y: 165,
    splitTier: 0,
    arenaW: 920,
    arenaH: 660,
  });
  assert.equal(tier1.length, 2);
  assert.equal(tier1[0].splitTier, 1);
  assert.equal(tier1[1].splitTier, 1);
  assert.equal(tier1[0].hp, 40);
  assert.equal(tier1[1].hp, 40);
  assert.ok(tier1[0].vx < 0 && tier1[1].vx > 0, 'children launch in opposite directions');
  assert.ok(tier1[0].splitInvuln > 0 && tier1[1].splitInvuln > 0, 'children get brief split invuln');

  const tier2All = tier1.flatMap((child) =>
    getDewaSplitChildren({
      x: child.x,
      y: child.y,
      splitTier: child.splitTier,
      arenaW: 920,
      arenaH: 660,
    })
  );
  assert.equal(tier2All.length, 4);
  for (const mini of tier2All) {
    assert.equal(mini.splitTier, 2);
    assert.equal(mini.hp, 22);
    assert.equal(mini.maxHp, 22);
    assert.ok(mini.radius < tier1[0].radius, 'mini Dewas are smaller than medium Dewas');
  }

  const tier3 = getDewaSplitChildren({
    x: 300,
    y: 180,
    splitTier: 2,
    arenaW: 920,
    arenaH: 660,
  });
  assert.equal(tier3.length, 0);
});

test('Power-ups stack instead of overwriting and support upgrades + max bonus', () => {
  // 1. Standard + Twin -> Twin (1, 0)
  const r1 = applyPowerUpPickup({
    loadout: DEFAULT_LOADOUT,
    hull: 5,
    maxHull: 5,
    kind: 'twin',
  });
  assert.deepEqual(r1.nextLoadout, { spreadLevel: 1, laserLevel: 0 });
  assert.equal(getLoadoutDisplayLabel(r1.nextLoadout), 'Twin');

  // 2. Twin + Laser -> Twin+Laser (1, 1) — stacked simultaneously!
  const r2 = applyPowerUpPickup({
    loadout: r1.nextLoadout,
    hull: 5,
    maxHull: 5,
    kind: 'laser',
  });
  assert.deepEqual(r2.nextLoadout, { spreadLevel: 1, laserLevel: 1 });
  assert.equal(getLoadoutDisplayLabel(r2.nextLoadout), 'Twin+Laser');

  // 3. Twin+Laser + Twin -> Triple+Laser (2, 1)
  const r3 = applyPowerUpPickup({
    loadout: r2.nextLoadout,
    hull: 5,
    maxHull: 5,
    kind: 'twin',
  });
  assert.deepEqual(r3.nextLoadout, { spreadLevel: 2, laserLevel: 1 });
  assert.equal(getLoadoutDisplayLabel(r3.nextLoadout), 'Triple+Laser');

  // 4. Triple+Laser + Laser -> Triple+Laser+ (2, 2)
  const r4 = applyPowerUpPickup({
    loadout: r3.nextLoadout,
    hull: 5,
    maxHull: 5,
    kind: 'laser',
  });
  assert.deepEqual(r4.nextLoadout, { spreadLevel: 2, laserLevel: 2 });
  assert.equal(getLoadoutDisplayLabel(r4.nextLoadout), 'Triple+Laser+');

  // 5. Already maxed -> awards +250 bonus without losing stack
  const r5 = applyPowerUpPickup({
    loadout: r4.nextLoadout,
    hull: 5,
    maxHull: 5,
    kind: 'twin',
  });
  assert.deepEqual(r5.nextLoadout, { spreadLevel: 2, laserLevel: 2 });
  assert.equal(r5.bonusPoints, 250);
});

test('Hull Repair (HEAL) power-up restores +1 hull, preserves weapons, and drops only when damaged', () => {
  const damagedPickup = applyPowerUpPickup({
    loadout: { spreadLevel: 1, laserLevel: 1 },
    hull: 3,
    maxHull: 5,
    kind: 'heal',
  });
  assert.equal(damagedPickup.nextHull, 4);
  assert.deepEqual(damagedPickup.nextLoadout, { spreadLevel: 1, laserLevel: 1 });
  assert.equal(damagedPickup.bonusPoints, 0);

  const fullPickup = applyPowerUpPickup({
    loadout: { spreadLevel: 2, laserLevel: 0 },
    hull: 5,
    maxHull: 5,
    kind: 'heal',
  });
  assert.equal(fullPickup.nextHull, 5);
  assert.deepEqual(fullPickup.nextLoadout, { spreadLevel: 2, laserLevel: 0 });
  assert.equal(fullPickup.bonusPoints, 300);

  // Drop gating: HEAL drops when hull < maxHull, never when at full hull
  assert.equal(
    evaluatePowerUpDrop({
      source: 'monster',
      activeDropCount: 0,
      dropCooldown: 0,
      loadout: DEFAULT_LOADOUT,
      hull: 3,
      maxHull: 5,
      roll: 0.03,
      kindRoll: 0.1,
    }),
    'heal'
  );
  assert.notEqual(
    evaluatePowerUpDrop({
      source: 'monster',
      activeDropCount: 0,
      dropCooldown: 0,
      loadout: DEFAULT_LOADOUT,
      hull: 5,
      maxHull: 5,
      roll: 0.03,
      kindRoll: 0.1,
    }),
    'heal'
  );

  // Enforces active cap and cooldown
  assert.equal(
    evaluatePowerUpDrop({
      source: 'boss_split',
      activeDropCount: 1,
      dropCooldown: 0,
      loadout: DEFAULT_LOADOUT,
      hull: 3,
      maxHull: 5,
      roll: 0.01,
      kindRoll: 0.1,
    }),
    null
  );
  assert.equal(
    evaluatePowerUpDrop({
      source: 'boss_split',
      activeDropCount: 0,
      dropCooldown: 4,
      loadout: DEFAULT_LOADOUT,
      hull: 3,
      maxHull: 5,
      roll: 0.01,
      kindRoll: 0.1,
    }),
    null
  );
});

test('Hull damage resets stacked weapon loadout back to standard', () => {
  assert.deepEqual(resolveLoadoutOnHullDamage({ spreadLevel: 2, laserLevel: 1 }), {
    nextLoadout: { spreadLevel: 0, laserLevel: 0 },
    lostWeapon: true,
  });
  assert.deepEqual(resolveLoadoutOnHullDamage(DEFAULT_LOADOUT), {
    nextLoadout: { spreadLevel: 0, laserLevel: 0 },
    lostWeapon: false,
  });
});

test('Stacked spread bananas and dual piercing lasers launch simultaneously', () => {
  const twin = getBananaLaunchSpecs(1, 400, 600);
  assert.equal(twin.length, 2);
  assert.ok(twin[0].vx < 0 && twin[1].vx > 0);

  const triple = getBananaLaunchSpecs(2, 400, 600);
  assert.equal(triple.length, 3);
  assert.equal(triple[1].vx, 0);
  assert.ok(triple[0].vx < 0 && triple[2].vx > 0);

  assert.equal(getLaserBeamSpecs(0, 400).length, 0);
  assert.equal(getLaserBeamSpecs(1, 400).length, 1);
  const dualBeams = getLaserBeamSpecs(2, 400);
  assert.equal(dualBeams.length, 2);
  assert.ok(dualBeams[0].x < 400 && dualBeams[1].x > 400);

  assert.ok(
    getLoadoutFireCooldown({ spreadLevel: 2, laserLevel: 0 }) <
      getLoadoutFireCooldown(DEFAULT_LOADOUT)
  );

  const hits = resolvePiercingLaserTargets(400, 10, 600, [
    { id: 1, x: 405, y: 180, radius: 36 },
    { id: 2, x: 392, y: 310, radius: 22 },
    { id: 3, x: 540, y: 200, radius: 36 },
    { id: 4, x: 400, y: 150, radius: 48, shielded: true },
    { id: 5, x: 400, y: 160, radius: 48, invulnerable: true },
  ]);
  assert.deepEqual(hits.damagedIds, [1, 2]);
  assert.deepEqual(hits.blockedIds, [4]);
});

test('Boss Dewa mood escalates serious -> mad -> angry with zero smile', () => {
  assert.equal(resolveDewaMood(75, 75, 0, 0), 'serious');
  assert.equal(resolveDewaMood(75, 75, 0, 0.15), 'mad');
  assert.equal(resolveDewaMood(42, 75, 0, 0), 'mad');
  assert.equal(resolveDewaMood(42, 75, 0, 0.15), 'angry');
  assert.equal(resolveDewaMood(20, 75, 0, 0), 'angry');
  assert.equal(resolveDewaMood(40, 40, 1, 0), 'mad');
  assert.equal(resolveDewaMood(15, 40, 1, 0), 'angry');
  assert.equal(resolveDewaMood(22, 22, 2, 0), 'angry');
});

test('Top-bar banana respawn hint schedule fits cleanly inside 10s cooldown', () => {
  const schedule = getBananaHintSchedule(10000);
  assert.equal(schedule.respawnDelayMs, 10000);
  assert.equal(schedule.showDelayMs, 600);
  assert.ok(schedule.fadeOutStartMs > schedule.showDelayMs);
  assert.ok(schedule.fadeOutStartMs < schedule.respawnDelayMs);
  assert.equal(schedule.respawnDelayMs - schedule.fadeOutStartMs, 380);
});

