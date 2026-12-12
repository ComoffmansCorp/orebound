import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, createGame, ITEMS, RECIPES } from '../js/sim.js';
import { ACTS, TRANSMISSIONS, ARCHIVE, bill, rescue } from '../js/campaign.js';
import { journal, ending } from '../js/journal.js';
import { readSave, serialize } from '../js/plans.js';
import { ores, starter } from '../js/world.js';
const fresh = () => createGame(ores, starter);
test('each mission previews real objectives, conceals future radio traffic and has a valid plan', () => {
  const s = fresh();
  assert.equal(ACTS.length * 3, STAGES.length);
  assert.equal(TRANSMISSIONS.length, STAGES.length);
  for (const [chapter, stage] of STAGES.entries()) {
    const page = journal({ s, chapter });
    assert.ok(page.includes(stage.name));
    assert.equal(page.includes(TRANSMISSIONS[chapter][1]), chapter === 0);
    for (const id in stage.need) assert.ok(page.includes('data-act="recipe ' + id + '"'));
    s.stage = chapter;
    assert.ok(journal({ s, chapter }).includes(TRANSMISSIONS[chapter][1]));
    assert.ok(!journal({ s, chapter, calc: true }).includes('NaN'));
    for (const { id, amount, rate, lines } of bill(s, chapter)) {
      assert.ok(ITEMS[id] && [amount, rate, lines].every(Number.isSafeInteger));
      assert.equal(rate > 0, lines > 0);
    }
    s.stage = 0;
  }
});
test('bill reserves shared inputs once, subtracts the current delivery and credits its reward', () => {
  const s = fresh();
  const amounts = () => Object.fromEntries(bill(s, s.stage).map((r) => [r.id, r.amount]));
  assert.deepEqual(amounts(), { plate: 30, iron: 30, wire: 30, copper: 30 });
  const original = serialize(s);
  assert.deepEqual(
    bill(s, 1).map((r) => r.id),
    ['chip']
  );
  assert.equal(serialize(s), original);
  s.stage = 7;
  s.stock.coke = 110;
  const plan = Object.fromEntries(bill(s, 7).map((r) => [r.id, r]));
  assert.equal(plan.coke.amount, 100);
  assert.equal(plan.coal.amount, 100);
  assert.equal(plan.coke.rate, 126);
  assert.equal(plan.coal.lines, 5);
  assert.equal(plan.water.rate, 52);
  assert.equal(plan.water.lines, 2);
  assert.equal(plan.coke.lines, 7);
  s.stock.aluminum = 120;
  assert.equal(amounts().coke, 10);
  assert.equal(amounts().alumina, 0);
});
test('personal shipments have a one-time cost, persist across saves and appear in the epilogue', () => {
  let s = fresh();
  for (const [i, a] of ARCHIVE.entries()) {
    s.stage = a.stage - 1;
    Object.assign(s.stock, a.cost);
    assert.equal(rescue(s, i), false);
    s.stage = a.stage;
    const science = s.science;
    assert.equal(rescue(s, i), true);
    assert.equal(s.science, science + a.science);
    for (const k in a.cost) {
      assert.equal(s.stock[k], 0);
      assert.ok(RECIPES[k].stage <= a.stage);
    }
    Object.assign(s.stock, a.cost);
    assert.equal(rescue(s, i), false);
    s = readSave(serialize(s));
    assert.ok(ending(s, '').includes(a.ending));
  }
  assert.deepEqual(s.archive, [0, 1, 2, 3, 4]);
  for (const archive of [[0, 0], [8], {}, ['a']]) assert.throws(() => readSave(serialize({ ...s, archive })));
  assert.throws(() => readSave(serialize({ ...s, settlements: 1 })));
});
