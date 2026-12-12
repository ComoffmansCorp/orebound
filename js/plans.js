import { INDUSTRY_ITEMS, INDUSTRY_DEFAULTS } from './industry.js';
import {
  BUILDINGS as B,
  RECIPES,
  DIR,
  ITEMS,
  PARTS,
  partId,
  place,
  setRecipe,
  canPlace,
  availableRecipes,
  validRule,
  validFlow,
  isFluid,
  isLocal,
  RAW_STAGE,
  STAGES,
  UPGRADES,
} from './sim.js';
import { TECH, validTech } from './research.js';
import { obstruction, ores } from './world.js';

export const fixed = ['hub', 'lab', 'depot', 'reactor', 'solar', 'bridge'];
export const oreFor = { plate: 'iron', wire: 'copper', glass: 'quartz' };
export const key = (p) => p.x + ',' + p.z;
export function design(id, stage) {
  const blocks = [];
  const add = (type, x, z, dir = 0, recipe) => blocks.push({ type, x, z, dir, recipe });
  const part = PARTS[id];
  if (part) {
    add('loader', -1, 0, 0, 'plate');
    add('cutter', 0, 0, 0, partId(part.shape));
    let x = 0;
    for (let i = 0; i < part.dir; i++) add('turner', ++x, 0);
    if (part.paint) add('painter', ++x, 0, 0, 'paint' + part.paint);
    if (stage >= 2) add('depot', ++x, 0);
  } else if (oreFor[id]) {
    add('miner', 0, 0);
    add('belt', 1, 0);
    add('smelter', 2, 0, 0, id);
    if (stage >= 2) add('depot', 3, 0);
  } else if (Object.keys(RECIPES[id].input).some(isLocal)) {
    // Leave the physical inputs free. Nothing is teleported from a well.
    const r = RECIPES[id];
    add(r.building, 0, 0, 0, id);
    add('depot', 1, 0);
    const free = Object.keys(r.input).filter((k) => !isLocal(k));
    if (free.length) add('loader', 0, 1, 3, free[0]);
  } else {
    const r = RECIPES[id];
    add(r.building, 0, 0, 0, id);
    if (stage >= 2) add('depot', 1, 0);
    Object.keys(r.input).forEach((item, i) => {
      const dir = [0, 3, 1][i],
        [dx, dz] = DIR[dir];
      add('loader', -dx, -dz, dir, item);
    });
  }
  return blocks;
}
export function orient(blocks, x, z, dir) {
  return blocks.map((b) => {
    const [dx, dz] = DIR[dir];
    return { ...b, x: x + dx * b.x - dz * b.z, z: z + dz * b.x + dx * b.z, dir: (b.dir + dir) % 4 };
  });
}
export function costOf(blocks) {
  const cost = {};
  for (let b of blocks) for (let [id, n] of Object.entries(B[b.type].cost)) cost[id] = (cost[id] || 0) + n;
  return cost;
}
export function check(s, blocks, plan) {
  if (plan && RECIPES[plan]?.stage > s.stage) return 'Рецепт пока недоступен';
  if (oreFor[plan] && ores[key(blocks[0])] !== oreFor[plan])
    return 'Нужна залежь «' + ITEMS[oreFor[plan]].name + '»';
  const occupied = new Set();
  for (let b of blocks) {
    if (occupied.has(key(b))) return 'Здания перекрываются';
    occupied.add(key(b));
    if (b.recipe && !availableRecipes(s, { type: b.type }).includes(b.recipe))
      return 'Рецепт пока недоступен';
    if (plan && s.buildings[key(b)]) return 'Чертежу нужно свободное место';
    const err = obstruction(b.x, b.z) || canPlace(s, b.type, b.x, b.z, b.dir);
    if (err) return err;
  }
  if (plan)
    for (const [id, n] of Object.entries(costOf(blocks)))
      if (s.stock[id] < n) return 'Не хватает материалов для всего чертежа';
  return null;
}
export function construct(s, blocks, plan) {
  const err = check(s, blocks, plan);
  if (err) return err;
  for (const b of blocks) {
    place(s, b.type, b.x, b.z, b.dir);
    if (b.recipe) setRecipe(s, b.x, b.z, b.recipe);
    if (b.rule) s.buildings[key(b)].rule = { ...b.rule };
    if (b.paused) s.buildings[key(b)].paused = true;
  }
  return null;
}
export const starterChip = orient(design('chip', 1), -1, -1, 0);

const natural = (n) => Number.isSafeInteger(n) && n >= 0;
const validCounts = (o) =>
  o &&
  typeof o === 'object' &&
  !Array.isArray(o) &&
  Object.entries(o).every(([k, n]) => Object.hasOwn(ITEMS, k) && natural(n));
const direction = (n) => natural(n) && n < 4;
// Saves may be imported from another browser. Only accept coherent game state.
export function readSave(raw) {
  const data = JSON.parse(raw);
  if (data?.format !== 'orebound-1') throw Error('format');
  const s = data.game;
  // Version one ended with a rocket. Old completed campaigns resume with
  // their inventory and factory intact at the start of the archipelago.
  const legacy = data.format === 'orebound-1' && s.flow === undefined;
  if (legacy) {
    for (const o of [s.stock, s.crafted, s.delivered]) for (const id in INDUSTRY_ITEMS) o[id] ??= 0;
    if (s.stage === 6 && s.won && s.launches > 0) {
      s.won = false;
      s.stage = 7;
    }
  }
  const fail = () => {
    throw Error('damaged');
  };
  if (
    !Number.isFinite(s.t) ||
    s.t < 0 ||
    !natural(s.stage) ||
    s.stage >= STAGES.length ||
    !Number.isFinite(s.science) ||
    s.science < 0 ||
    !natural(s.orders) ||
    !natural(s.launches) ||
    typeof s.won !== 'boolean' ||
    !s.buildings ||
    s.buildings['0,-1']?.type !== 'hub'
  )
    fail();
  if (s.settlements !== undefined && (!s.won || !natural(s.settlements))) fail();
  if (
    s.tracked !== undefined &&
    (typeof s.tracked !== 'string' || !Object.hasOwn(TECH, s.tracked) || TECH[s.tracked].stage > s.stage)
  )
    fail();
  if (
    s.archive !== undefined &&
    (!Array.isArray(s.archive) ||
      s.archive.length > 5 ||
      new Set(s.archive).size !== s.archive.length ||
      s.archive.some((i) => !natural(i) || i >= 5 || s.stage < 3 * i + 2))
  )
    fail();
  if (!validTech(s) || !validFlow(s)) fail();
  s.flow ??= {};
  if (Object.keys(RAW_STAGE).some((id) => s.stock[id] !== 0)) fail();
  s.tech ??= {};
  for (let id in UPGRADES) if (!direction(s.upgrades[id])) fail();
  for (let o of [s.stock, s.crafted, s.delivered])
    if (!validCounts(o) || Object.keys(ITEMS).some((id) => !natural(o[id]))) fail();
  if (s.pledged !== undefined) {
    if (!validCounts(s.pledged)) fail();
    const { need } = STAGES[s.stage];
    for (const [id, n] of Object.entries(s.pledged)) {
      if (!Object.hasOwn(need, id) || n === 0 || n > need[id] || !natural(s.stock[id] + n)) fail();
    }
  }
  for (const [k, b] of Object.entries(s.buildings)) {
    if (
      typeof b.type !== 'string' ||
      !Object.hasOwn(B, b.type) ||
      !Number.isInteger(b.x) ||
      !Number.isInteger(b.z) ||
      key(b) !== k ||
      obstruction(b.x, b.z) ||
      !direction(b.dir) ||
      B[b.type].stage > s.stage ||
      !validCounts(b.input) ||
      !validCounts(b.output) ||
      !Number.isFinite(b.progress) ||
      b.progress < 0 ||
      b.progress > 1
    )
      fail();
    if (
      (b.paused !== undefined && typeof b.paused !== 'boolean') ||
      (b.rule !== undefined && !validRule(b.rule)) ||
      (b.type === 'hub' && (b.paused || b.rule))
    )
      fail();
    if (b.type === 'miner' || b.type === 'pump') {
      if (!ores[k] || (b.type === 'pump') !== isFluid(ores[k]) || RAW_STAGE[ores[k]] > s.stage) fail();
    }
    if (b.type === 'hub' && k !== '0,-1') fail();
    if (b.recipe != null) {
      if (typeof b.recipe !== 'string' || !availableRecipes(s, b).includes(b.recipe)) fail();
      if (
        b.type === 'painter'
          ? !['paint1', 'paint2', 'paint3'].includes(b.recipe)
          : ['loader', 'sorter'].includes(b.type)
            ? !Object.hasOwn(ITEMS, b.recipe)
            : RECIPES[b.recipe]?.building !== b.type
      )
        fail();
    } else if (
      [
        'assembler',
        'processor',
        'cutter',
        'launchpad',
        'painter',
        'loader',
        'sorter',
        ...Object.keys(INDUSTRY_DEFAULTS),
      ].includes(b.type)
    )
      fail();
    const changing = b.type === 'painter' || b.type === 'turner';
    if (changing && Object.entries(b.input).some(([id, n]) => !PARTS[id] || n < 1)) fail();
    if (b.job != null) {
      if (typeof b.job !== 'string' || !Object.hasOwn(ITEMS, b.job)) fail();
      if (changing) {
        if (!PARTS[b.job]) fail();
      } else if (
        RECIPES[b.job]?.building !== b.type ||
        RECIPES[b.job].stage > s.stage ||
        (b.recipe && b.recipe !== b.job)
      )
        fail();
    }
    if (
      ['bridge', 'belt', 'splitter', 'tunnel', 'sorter', 'pipe'].includes(b.type) !== Array.isArray(b.lanes)
    )
      fail();
    if (
      b.lanes &&
      (!Array.isArray(b.lanes) ||
        b.lanes.length > (b.type === 'bridge' ? 2 : 1) ||
        b.lanes.some(
          (q) =>
            !direction(q.from) ||
            !direction(q.dir) ||
            typeof q.item !== 'string' ||
            (b.type === 'pipe') !== isFluid(q.item) ||
            (q.fresh !== undefined && typeof q.fresh !== 'boolean') ||
            !Object.hasOwn(ITEMS, q.item) ||
            !Number.isFinite(q.t) ||
            q.t < 0 ||
            q.t > 1
        ))
    )
      fail();
    for (let name of ['turn', 'autoNext', 'next']) if (b[name] != null && !direction(b[name])) fail();
  }
  s.ores = { ...ores };
  return s;
}
export const serialize = (s) => JSON.stringify({ format: 'orebound-1', game: { ...s, ores: undefined } });
