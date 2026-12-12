import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STAGES,
  BUILDINGS,
  ITEMS,
  RECIPES,
  RAW_STAGE,
  createGame,
  depositStage,
  withdrawStage,
  meetsStage,
} from '../js/sim.js';
import { TECH, learn } from '../js/research.js';
import { ores, starter } from '../js/world.js';
import { tracked, projects, projectCost, rewards, milestones, available } from '../js/milestones.js';
import { bill } from '../js/campaign.js';
import { readSave, serialize } from '../js/plans.js';

test('15 tiers map every available improvement and the actual unlocks to a goal card', () => {
  const s = createGame(ores, starter);
  const pictures = Object.fromEntries(Object.keys(BUILDINGS).map((k) => [k, k]));
  const seen = new Set();
  for (const tier of STAGES.keys()) {
    const ids = projects(tier);
    assert.equal(ids.length, 5);
    for (const project of ids) {
      const grants = rewards(tier, project);
      assert.ok(grants.length > 0);
      if (project !== 'main') {
        seen.add(project);
        assert.equal(TECH[project].stage, tier);
        assert.deepEqual(projectCost(project), { science: TECH[project].price, ...TECH[project].cost });
        for (const g of grants) assert.ok(BUILDINGS[g]);
      } else
        for (const g of grants) {
          if (g === 'colony') assert.equal(tier, 14);
          else assert.equal((BUILDINGS[g] || RECIPES[g])?.stage ?? RAW_STAGE[g], tier + 1);
        }
      for (const reward of grants) {
        const html = milestones({ s, view: { pictures }, tier, project, reward });
        assert.ok(!html.includes('undefined') && !html.includes('NaN'));
      }
    }
  }
  assert.equal(seen.size, 60);
});
test('reserving stock cannot change the planner, fund research or double count goods', () => {
  const s = createGame(ores, starter),
    before = bill(s, 0),
    later = bill(s, 1);
  assert.equal(depositStage(s, 'plate'), null);
  assert.deepEqual(bill(s, 0), before);
  assert.deepEqual(bill(s, 1), later);
  assert.equal(available(s, 'plate', true), 60);
  assert.equal(available(s, 'plate', false), 0);
  assert.equal(meetsStage(s), false);
  assert.equal(available(s, 'science', false), 6);
  assert.equal(withdrawStage(s), null);
  assert.equal(s.stock.plate, 60);
});
test('a pinned improvement stays selected across reload until learned', () => {
  let s = createGame(ores, starter);
  assert.equal(tracked(s), 'main');
  s.tracked = 'carbide';
  s = readSave(serialize(s));
  assert.equal(tracked(s), 'carbide');
  assert.equal(learn(s, s.tracked), null);
  assert.equal(tracked(s), 'main');
});
