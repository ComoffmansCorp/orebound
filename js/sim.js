// OREBOUND factory simulation. State is plain JSON, with no browser dependencies.
import { TECH, learn, scienceGrant } from './research.js';

export const DIR = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

export const ITEMS = {
  iron: { name: 'Железная руда', color: '#61ccff' },
  copper: { name: 'Медная руда', color: '#ff914c' },
  quartz: { name: 'Кварц', color: '#c18bff' },
  plate: { name: 'Пластина', color: '#bbd0e4' },
  wire: { name: 'Провод', color: '#ff9147' },
  glass: { name: 'Стекло', color: '#97f0fa' },
  chip: { name: 'Микросхема', color: '#46e9ad' },
  gear: { name: 'Шестерня', color: '#a4bbd6' },
  steel: { name: 'Сталь', color: '#859bba' },
  lens: { name: 'Линза', color: '#c797ff' },
  battery: { name: 'Батарея', color: '#aadd58' },
  core: { name: 'Ядро', color: '#51ede0' },
  engine: { name: 'Двигатель', color: '#ff874f' },
  rocket: { name: 'Ракета', color: '#fff4d9' },
};

// Orientation is a property of the cargo, independent of conveyor turns.
export const PART_SHAPES = ['Уголок', 'Флажок', 'Ступень'];
export const PART_COLORS = ['Серебро', 'Коралл', 'Лазурь', 'Лайм'];
export const PART_PALETTE = ['#bbd0e4', '#ff655b', '#46adff', '#aadd58'];
export const PARTS = {};
export function partId(shape, dir = 0, color = 0) {
  return 'part' + shape + dir + color;
}

PART_SHAPES.forEach((shapeName, shape) => {
  for (let dir = 0; dir < 4; dir++) {
    PART_COLORS.forEach((paintName, paint) => {
      const id = partId(shape, dir, paint);
      PARTS[id] = ITEMS[id] = {
        shape,
        dir,
        paint,
        color: PART_PALETTE[paint],
        name: shapeName + ' · ' + dir * 90 + '° · ' + paintName,
      };
    });
  }
});

export function decodePart(id) {
  if (!Object.hasOwn(PARTS, id)) return null;
  const { shape, dir, paint } = PARTS[id];
  return { shape, dir, color: paint };
}

function building(name, stage, cost, power, desc, generation = 0) {
  return { name, stage, cost, power, desc, generation };
}

export const BUILDINGS = {
  belt: building('Конвейер', 0, { plate: 1 }, 0, 'Везёт груз по стрелке. Принимает его сзади и с боков.'),
  miner: building(
    'Бур',
    0,
    { plate: 6, wire: 2 },
    4,
    'Ставится на залежь. Добывает руду или кварц и выдаёт по стрелке.'
  ),
  smelter: building(
    'Плавильня',
    0,
    { plate: 8, wire: 3 },
    6,
    'Превращает руду в пластины или провод, а кварц в стекло. Рецепт выбирается автоматически.'
  ),
  solar: building(
    'Панель',
    0,
    { plate: 6, wire: 3 },
    0,
    'Даёт энергию всей базе. Подключается к сети автоматически.',
    15
  ),
  assembler: building(
    'Сборщик',
    1,
    { plate: 8, wire: 3 },
    5,
    'Выберите рецепт и подайте детали с разных сторон. Выход отмечен стрелкой.'
  ),
  splitter: building(
    'Делитель',
    1,
    { plate: 2, wire: 1 },
    0,
    'По очереди отправляет груз прямо, вправо и влево. Пропускает занятые выходы.'
  ),
  loader: building(
    'Выгрузчик',
    1,
    { plate: 3, wire: 1 },
    1,
    'Берёт выбранный ресурс с общего склада. Направьте его прямо в станок или на ленту.'
  ),
  cutter: building(
    'Штамп',
    1,
    { plate: 4, wire: 1 },
    3,
    'Вырезает из пластины серебристую деталь. Выберите форму по образцу заказа.'
  ),
  turner: building(
    'Поворотник',
    1,
    { plate: 2, wire: 1 },
    2,
    'Поворачивает деталь на 90° по часовой стрелке. Для 180° поставьте два подряд.'
  ),
  painter: building(
    'Колоризатор',
    1,
    { plate: 4, wire: 2 },
    3,
    'Окрашивает детали в выбранный цвет. Форма и угол сохраняются.'
  ),
  bridge: building(
    'Перекрёсток',
    2,
    { plate: 3, wire: 1 },
    0,
    'Два прямых пути пересекаются без смешивания грузов. Поворот не нужен.'
  ),
  sorter: building(
    'Сортировщик',
    2,
    { plate: 4, wire: 2 },
    0,
    'Вход сзади. Выбранный предмет едет прямо, остальные по очереди уходят на свободные боковые выходы.'
  ),
  depot: building(
    'Приёмник',
    2,
    { plate: 4, wire: 2 },
    0,
    'Принимает грузы с любой стороны и сразу отправляет их на общий склад.'
  ),
  tunnel: building(
    'Туннель',
    3,
    { plate: 4, wire: 2, chip: 1 },
    0,
    'Поставьте два портала в ряд с одинаковым направлением и оставьте между ними от 1 до 6 клеток. Груз пройдёт под препятствиями.'
  ),
  lab: building(
    'Лаборатория',
    1,
    { plate: 8, wire: 3, chip: 1 },
    6,
    'Накапливает очки науки для исследований. В начале даёт одно очко за четыре секунды.'
  ),
  processor: building(
    'Синтезатор',
    3,
    { plate: 8, wire: 4, chip: 1 },
    7,
    'Создаёт оптику и сложные компоненты. Выберите рецепт и подведите материалы.'
  ),
  reactor: building(
    'Реактор',
    4,
    { steel: 3, gear: 2, lens: 1 },
    0,
    'Питает крупные производственные линии. Топливо и провода не нужны.',
    85
  ),
  launchpad: building(
    'Космодром',
    6,
    { steel: 2, chip: 3, gear: 2 },
    12,
    'Собирает ракету из трёх компонентов. Отправьте её на склад для запуска.'
  ),
  hub: building(
    'База',
    0,
    {},
    0,
    'Принимает грузы со всех сторон. Запасы доступны для строительства и отгрузки.',
    5
  ),
};

// Each product ID also names its recipe. Loader recipes are inventory item IDs.
function recipe(id, building, stage, input, time) {
  return { name: ITEMS[id].name, building, input, output: { [id]: 1 }, time, stage };
}

export const RECIPES = {
  plate: recipe('plate', 'smelter', 0, { iron: 1 }, 1.8),
  wire: recipe('wire', 'smelter', 0, { copper: 1 }, 1.8),
  glass: recipe('glass', 'smelter', 0, { quartz: 1 }, 1.8),
  chip: recipe('chip', 'assembler', 1, { plate: 1, wire: 1 }, 2.4),
  gear: recipe('gear', 'assembler', 2, { plate: 2 }, 2),
  steel: recipe('steel', 'assembler', 3, { plate: 2, glass: 1 }, 3.2),
  lens: recipe('lens', 'processor', 3, { glass: 2, wire: 1 }, 2.8),
  battery: recipe('battery', 'processor', 4, { wire: 2, glass: 1 }, 3),
  core: recipe('core', 'processor', 4, { chip: 2, lens: 1 }, 4.2),
  engine: recipe('engine', 'assembler', 5, { gear: 2, steel: 1, battery: 1 }, 4.2),
  rocket: recipe('rocket', 'launchpad', 6, { engine: 2, core: 2, steel: 3 }, 10),
  part000: recipe('part000', 'cutter', 1, { plate: 1 }, 1.5),
  part100: recipe('part100', 'cutter', 1, { plate: 1 }, 1.5),
  part200: recipe('part200', 'cutter', 1, { plate: 1 }, 1.5),
};

export const STAGES = [
  {
    name: 'Первая поставка',
    desc: 'Доставьте пластины и провод на базу. Обе стартовые линии уже работают.',
    need: { plate: 90, wire: 54 },
    reward: { plate: 50, wire: 20 },
  },
  {
    name: 'Электроника',
    desc: 'Направьте два выгрузчика в сборщик. Выберите пластину и провод, а выход сборщика направьте на базу.',
    need: { chip: 12, plate: 20 },
    reward: { plate: 45, wire: 20, chip: 4 },
  },
  {
    name: 'Кварцевый рубеж',
    desc: 'Поставьте бур на фиолетовый кварц и плавильню рядом. Стекло и шестерни отправьте в приёмники.',
    need: { glass: 18, gear: 10 },
    reward: { plate: 40, wire: 20, glass: 8, gear: 4 },
  },
  {
    name: 'Точная оптика',
    desc: 'Соберите линзы в синтезаторе и сталь в сборщике. Туннели помогут провести грузы под станками.',
    need: { lens: 10, steel: 12 },
    reward: { plate: 45, chip: 5, lens: 4, steel: 6 },
  },
  {
    name: 'Энергосистема',
    desc: 'Переключите синтезаторы на батареи и ядра. Реактор поможет покрыть расход энергии.',
    need: { battery: 12, core: 6 },
    reward: { plate: 40, wire: 25, battery: 5, core: 1 },
  },
  {
    name: 'Тяга',
    desc: 'Подайте в сборщик шестерни, сталь и батареи с трёх сторон. Оставьте четвёртую для выхода.',
    need: { engine: 6, steel: 6 },
    reward: { plate: 50, chip: 6, gear: 4, steel: 6, engine: 1 },
  },
  {
    name: 'Выход на орбиту',
    desc: 'Соберите ракету на космодроме и передайте её в приёмник. Запустите ракету со склада.',
    need: { rocket: 1 },
    reward: { plate: 120, wire: 60, chip: 12 },
  },
];

// Keep the four speed levels in old saves, but derive their nodes and prices
// from the same tree as the research panel.
export const UPGRADES = Object.fromEntries(
  ['mining', 'belts', 'production', 'energy'].map((id) => {
    const nodes = Object.keys(TECH).filter((k) => TECH[k].upgrade === id);
    return [id, { nodes, cost: nodes.map((k) => TECH[k].price) }];
  })
);

export const MANUAL_LIMIT = { plate: 20, wire: 10, glass: 6 };
export const MANUAL = Object.keys(MANUAL_LIMIT);

const DEFAULT_RECIPE = {
  assembler: 'chip',
  loader: 'plate',
  processor: 'lens',
  launchpad: 'rocket',
  cutter: 'part000',
  painter: 'paint1',
  sorter: 'plate',
};
const PAINTS = ['paint1', 'paint2', 'paint3'];
const MATERIAL = { iron: 'plate', copper: 'wire', quartz: 'glass' };
const FIXED = new Set(['hub', 'depot', 'solar', 'reactor', 'lab', 'bridge']);
const TRANSPORT = new Set(['belt', 'bridge', 'splitter', 'sorter', 'tunnel']);
const inventory = () => Object.fromEntries(Object.keys(ITEMS).map((id) => [id, 0]));
const key = (x, z) => x + ',' + z;
const wrap = (d) => ((d % 4) + 4) % 4;

function machine({ type, x, z, dir = 0, recipe = DEFAULT_RECIPE[type] ?? null }) {
  const b = {
    x,
    z,
    type,
    dir: wrap(dir),
    recipe,
    input: {},
    output: {},
    job: null,
    progress: 0,
    paused: false,
    rule: null,
  };
  if (TRANSPORT.has(type)) b.lanes = [];
  return b;
}

export function createGame(ores = {}, initial = [], warmup = initial.some((b) => b.type === 'hub') ? 16 : 0) {
  const s = {
    t: 0,
    stage: 0,
    won: false,
    launches: 0,
    orders: 0,
    ores: { ...ores },
    buildings: {},
    stock: inventory(),
    delivered: inventory(),
    crafted: inventory(),
    science: 0,
    tech: {},
    upgrades: Object.fromEntries(Object.keys(UPGRADES).map((id) => [id, 0])),
  };
  for (const b of initial) s.buildings[key(b.x, b.z)] = machine(b);
  // Prime live starter lines on a new map only. Saved games resume directly.
  for (let i = 0; i < warmup * 30; i++) step(s, 1 / 30);
  s.t = 0;
  s.science = 6;
  s.stock = { ...inventory(), plate: 60, wire: 24 };
  s.delivered = inventory();
  s.crafted = inventory();
  return s;
}

function add(stock, counts, factor = 1) {
  for (const id in counts) stock[id] = (stock[id] || 0) + factor * counts[id];
}

function shortage(stock, cost) {
  const missing = [];
  for (const id in cost) {
    const n = cost[id] - (stock[id] || 0);
    if (n > 0) missing.push(ITEMS[id].name + ' × ' + n);
  }
  return missing.length ? 'Не хватает — ' + missing.join(', ') : null;
}

export function canPlace(s, type, x, z, dir = 0) {
  if (!Object.hasOwn(BUILDINGS, type)) return 'Неизвестная постройка';
  if (type === 'hub') return 'База уже построена';
  if (!Number.isInteger(x) || !Number.isInteger(z) || !Number.isInteger(dir)) return 'Неверная позиция';
  const def = BUILDINGS[type];
  if (s.stage < def.stage) return 'Откроется на этапе ' + (def.stage + 1);
  const k = key(x, z);
  const old = s.buildings[k];
  if (old) {
    if (old.type === 'belt' && type === 'belt') {
      return old.dir !== wrap(dir) ? null : 'Здесь уже есть конвейер';
    }
    return 'Клетка занята';
  }
  if (type === 'miner' && !MATERIAL[s.ores[k]]) return 'Поставьте бур на залежь руды или кварца';
  return shortage(s.stock, def.cost);
}

function orient(b, dir) {
  b.dir = wrap(dir);
  if (b.lanes)
    for (const q of b.lanes) {
      q.dir = b.dir;
      if (b.type === 'sorter' || b.type === 'tunnel') q.from = b.dir;
    }
  b.next = 0;
}

export function place(s, type, x, z, dir = 0) {
  const error = canPlace(s, type, x, z, dir);
  if (error) return error;
  const k = key(x, z);
  if (s.buildings[k]) {
    orient(s.buildings[k], dir);
  } else {
    add(s.stock, BUILDINGS[type].cost, -1);
    s.buildings[k] = machine({ type, x, z, dir });
    if (type === 'tunnel') tunnelCache.delete(s.buildings);
  }
  return null;
}

// All materials are conserved even if a player repurposes a busy factory.
function empty(s, b) {
  add(s.stock, b.input);
  add(s.stock, b.output);
  if (b.job) {
    if (b.type === 'turner' || b.type === 'painter') add(s.stock, { [b.job]: 1 });
    else add(s.stock, RECIPES[b.job].input);
  }
  if (b.lanes) for (const q of b.lanes) add(s.stock, { [q.item]: 1 });
  b.job = null;
  b.input = {};
  b.output = {};
  b.progress = 0;
  b.running = false;
}

export function remove(s, x, z) {
  const k = key(x, z);
  const b = s.buildings[k];
  if (!b) return 'Здесь нет постройки';
  if (b.type === 'hub') return 'Базу нельзя разобрать';
  empty(s, b);
  add(s.stock, BUILDINGS[b.type].cost);
  delete s.buildings[k];
  if (b.type === 'tunnel') tunnelCache.delete(s.buildings);
  return null;
}

export function rotate(s, x, z) {
  const b = s.buildings[key(x, z)];
  if (!b) return 'Здесь нет постройки';
  if (FIXED.has(b.type)) return 'Поворот не нужен';
  orient(b, b.dir + 1);
  if (b.type === 'tunnel') tunnelCache.delete(s.buildings);
  return null;
}

export function validRule(rule) {
  return (
    rule === null ||
    Boolean(
      rule &&
        typeof rule === 'object' &&
        !Array.isArray(rule) &&
        Object.keys(rule).length === 3 &&
        typeof rule.item === 'string' &&
        Object.hasOwn(ITEMS, rule.item) &&
        (rule.mode === 'below' || rule.mode === 'above') &&
        Number.isInteger(rule.count) &&
        rule.count >= 0 &&
        rule.count <= 999999
    )
  );
}

export function enabled(s, b) {
  if (b.type === 'hub') return true;
  if (b.paused) return false;
  const r = b.rule;
  if (!r) return true;
  const n = s.stock[r.item] || 0;
  return r.mode === 'below' ? n < r.count : n > r.count;
}

export function togglePause(s, x, z) {
  const b = s.buildings[key(x, z)];
  if (!b) return 'Здесь нет постройки';
  if (b.type === 'hub') return 'База всегда работает';
  b.paused = !b.paused;
  if (b.paused) b.running = false;
  return null;
}

export function setRule(s, x, z, rule) {
  const b = s.buildings[key(x, z)];
  if (!b) return 'Здесь нет постройки';
  if (b.type === 'hub') return 'База всегда работает';
  if (!validRule(rule)) return 'Выберите ресурс и целое число от 0 до 999999';
  b.rule = rule && { ...rule };
  if (!enabled(s, b)) b.running = false;
  return null;
}

// Only tunnel endpoints affect pairing. Do not copy derived links into saves.
const tunnelCache = new WeakMap();
function tunnelPairs(s, preview) {
  const lines = new Map(),
    pairs = new Map();
  const portals = Object.values(s.buildings).filter((b) => b.type === 'tunnel');
  if (preview) portals.push(preview);
  for (const b of portals) {
    if (preview && b !== preview && preview.x === b.x && preview.z === b.z) continue;
    const [dx, dz] = DIR[b.dir];
    const row = key(b.dir, dx * b.z - dz * b.x);
    if (!lines.has(row)) lines.set(row, []);
    lines.get(row).push({ b, at: dx * b.x + dz * b.z });
  }
  for (const line of lines.values()) {
    line.sort((a, b) => a.at - b.at);
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      const gap = b.at - a.at - 1;
      if (gap < 1 || gap > 6) continue;
      pairs.set(a.b, b.b);
      pairs.set(b.b, a.b);
      i++;
    }
  }
  return pairs;
}

export function tunnelPeer(s, b) {
  if (!b || b.type !== 'tunnel') return null;
  if (s.buildings[key(b.x, b.z)] !== b) return tunnelPairs(s, b).get(b) || null;
  if (!tunnelCache.has(s.buildings)) tunnelCache.set(s.buildings, tunnelPairs(s));
  return tunnelCache.get(s.buildings).get(b) || null;
}

export function tunnelEntry(s, b) {
  const peer = tunnelPeer(s, b);
  if (!peer) return false;
  const [dx, dz] = DIR[b.dir];
  return (peer.x - b.x) * dx + (peer.z - b.z) * dz > 0;
}

export function availableRecipes(s, b) {
  if (b.type === 'loader' || b.type === 'sorter')
    return Object.keys(ITEMS).filter((id) => {
      if (PARTS[id]) return s.stock[id] > 0 || b.recipe === id;
      return !RECIPES[id] || RECIPES[id].stage <= s.stage;
    });
  if (b.type === 'painter') return s.stage >= BUILDINGS.painter.stage ? [...PAINTS] : [];
  return Object.keys(RECIPES).filter((id) => RECIPES[id].building === b.type && RECIPES[id].stage <= s.stage);
}

export function setRecipe(s, x, z, id) {
  const b = s.buildings[key(x, z)];
  if (!b) return 'Здесь нет постройки';
  if (!(b.type === 'smelter' && id === null) && !availableRecipes(s, b).includes(id)) {
    return 'Рецепт недоступен';
  }
  if (b.recipe !== id) {
    // A changed filter reroutes the existing load without refunding or cloning it.
    if (b.type !== 'sorter') empty(s, b);
    b.recipe = id;
    if (b.type === 'sorter' && b.lanes.length) route(s, b, b.lanes[0]);
  }
  return null;
}

export function craft(s, id) {
  if (!MANUAL.includes(id)) return 'Нужна производственная линия';
  if (s.stock[id] >= MANUAL_LIMIT[id]) return 'Лимит ручной сборки — ' + MANUAL_LIMIT[id] + ' шт. на складе';
  s.stock[id]++;
  return null;
}

export function research(s, id) {
  // Preserve the original four category shortcuts without bypassing the tree.
  if (Object.hasOwn(TECH, id)) return learn(s, id);
  if (!Object.hasOwn(UPGRADES, id)) return 'Неизвестное улучшение';
  const next = UPGRADES[id].nodes.find((key) => !s.tech?.[key]);
  return next ? learn(s, next) : 'Максимальный уровень';
}

export function stageReward(s, index = s.stage) {
  const reward = { ...STAGES[index].reward };
  if (index === STAGES.length - 1) {
    if (s.tech?.launch) for (const id in reward) reward[id] *= 2;
    if (s.tech?.station) Object.assign(reward, { engine: 1, core: 1 });
  }
  return reward;
}

export function advance(s) {
  const stage = STAGES[s.stage];
  const error = shortage(s.stock, stage.need);
  if (error) return error;
  add(s.stock, stage.need, -1);
  add(s.stock, stageReward(s));
  s.science += scienceGrant(s.stage, s);
  if (s.stage === STAGES.length - 1) {
    s.won = true;
    s.launches++;
  } else {
    s.stage++;
  }
  return null;
}

// Teach each operation separately. Then stride by five through all 48 possible
// variants, a full cycle because 5 and 48 are coprime. Only quantities increase.
export function order(s) {
  const n = s.orders || 0;
  const v = ((n - 3) * 5 + 10) % 48;
  const item = n < 3 ? ['part000', 'part110', 'part201'][n] : partId(v % 3, v % 4, Math.floor(v / 4) % 4);
  const { dir, paint } = PARTS[item];
  const quota = n < 3 ? [8, 12, 16][n] : Math.min(40, 14 + 2 * n);
  const count = s.tech?.freight ? Math.ceil(quota * 0.75) : quota;
  const complexity = dir + Number(paint > 0);
  const bonus = s.tech?.contracts ? 1.5 : 1;
  const reward = { plate: (quota + 12 + 4 * complexity) * bonus, wire: (6 + 2 * complexity) * bonus };
  const science = Math.round((5 + Math.min(n, 12) + 2 * complexity) * bonus);
  return { item, count, reward, science };
}

export function fulfill(s) {
  if (s.stage < BUILDINGS.cutter.stage) return 'Заказы откроются на втором этапе';
  const { item, count, reward, science } = order(s);
  const error = shortage(s.stock, { [item]: count });
  if (error) return error;
  s.stock[item] -= count;
  add(s.stock, reward);
  s.science += science;
  s.orders = (s.orders || 0) + 1;
  return null;
}

// Nominal ratings include research effects. The network counts only buildings
// whose manual switch and stock conditions currently allow operation.
export function draw(s, b) {
  let mw = BUILDINGS[b.type].power;
  if (s.tech?.recovery) {
    if (b.type === 'miner') mw -= 1;
    if (b.type === 'smelter') mw -= 2;
  }
  if (s.tech?.coolant) {
    if (b.type === 'assembler') mw -= 2;
    if (b.type === 'processor') mw -= 3;
  }
  return mw && s.tech?.grid ? Math.max(1, Math.round((mw * 2) / 3)) : mw;
}

export function generation(s, b) {
  const bonus = s.tech?.breeder && b.type === 'reactor' ? 50 : 0;
  return Math.round((BUILDINGS[b.type].generation + bonus) * (1 + s.upgrades.energy * 0.2));
}

export function labRate(s) {
  return 0.25 * (s.tech?.analyzer ? 2 : 1) * (s.tech?.autolab ? 2 : 1);
}

function productionRate(s, type) {
  const rate = 1 + 0.3 * s.upgrades.production;
  if (type === 'smelter' && s.tech?.airflow) return rate * 1.5;
  if (type === 'processor' && s.tech?.optics) return rate * 2;
  if (type === 'launchpad' && s.tech?.launch) return rate * 3;
  if (s.tech?.patterns && (type === 'cutter' || type === 'turner' || type === 'painter')) return rate * 2;
  return rate;
}

export function recipeTime(s, id) {
  const r = RECIPES[id];
  return r.time / productionRate(s, r.building);
}

function network(s, list) {
  let used = 0,
    total = 0;
  for (const b of list) {
    if (!enabled(s, b)) continue;
    used += draw(s, b);
    total += generation(s, b);
  }
  return { used, total };
}

export function power(s) {
  return network(s, Object.values(s.buildings));
}

export function cargo(s, b) {
  return b.lanes || [];
}

export function progress(s, b) {
  if (b.lanes) return b.lanes[0]?.t || 0;
  return b.progress;
}

export function active(s, b) {
  return enabled(s, b) && Boolean(b.running || BUILDINGS[b.type].generation || b.type === 'depot');
}

function neighbor(s, b, d) {
  const [dx, dz] = DIR[d];
  return s.buildings[key(b.x + dx, b.z + dz)];
}

function destination(s, b, dir) {
  if (b.type === 'tunnel') {
    const peer = tunnelPeer(s, b);
    if (!peer || tunnelEntry(s, b)) return peer;
  }
  return neighbor(s, b, dir);
}

function accepts(s, b, item, dir, source) {
  if (!b || !enabled(s, b)) return false;
  const batches = s.tech?.bins ? 4 : 2;
  switch (b.type) {
    case 'hub':
    case 'depot':
      return true;
    case 'belt':
    case 'splitter':
      return b.lanes.length === 0 && b.dir !== (dir + 2) % 4;
    case 'sorter':
      return !b.lanes.length && dir === b.dir;
    case 'tunnel': {
      if (b.lanes.length || dir !== b.dir) return false;
      const peer = tunnelPeer(s, b);
      return Boolean(peer) && (tunnelEntry(s, b) || source === peer);
    }
    case 'bridge':
      return !b.lanes.some((q) => q.dir % 2 === dir % 2);
    case 'smelter':
      if (!b.recipe) return Boolean(MATERIAL[item]) && (b.input[item] || 0) < batches;
      break;
    case 'turner':
    case 'painter':
      return Boolean(PARTS[item]) && Object.values(b.input).reduce((a, n) => a + n, 0) < batches;
    case 'assembler':
    case 'processor':
    case 'launchpad':
    case 'cutter':
      break;
    default:
      return false;
  }
  const need = RECIPES[b.recipe].input[item];
  return Boolean(need) && (b.input[item] || 0) < need * batches;
}

function receive(s, b, item, dir) {
  if (b.type === 'hub' || b.type === 'depot') {
    s.stock[item] = (s.stock[item] || 0) + 1;
    s.delivered[item] = (s.delivered[item] || 0) + 1;
  } else if (b.lanes) {
    const lane = { item, from: dir, dir: b.type === 'bridge' ? dir : b.dir, t: 0 };
    if (b.type === 'splitter' || b.type === 'sorter') route(s, b, lane);
    b.lanes.push(lane);
  } else {
    b.input[item] = (b.input[item] || 0) + 1;
  }
}

function autoRecipe(b) {
  // Rotate between materials so a continuous iron stream cannot starve copper.
  const ids = ['iron', 'copper', 'quartz'];
  for (let i = 0; i < ids.length; i++) {
    const k = ((b.autoNext || 0) + i) % ids.length;
    if (b.input[ids[k]] > 0) {
      b.autoNext = (k + 1) % ids.length;
      return MATERIAL[ids[k]];
    }
  }
  return null;
}

function hasOutput(b) {
  for (const id in b.output) if (b.output[id]) return id;
  return null;
}

function produce(s, b, dt) {
  let item, time;
  switch (b.type) {
    case 'miner':
      item = s.ores[key(b.x, b.z)];
      if (!item) return;
      time = 2 / (1 + 0.3 * s.upgrades.mining);
      break;
    case 'loader':
      if (!s.stock[b.recipe]) return;
      item = b.recipe;
      time = 0.75 / ((1 + 0.4 * s.upgrades.belts) * (s.tech?.feeder ? 1.5 : 1));
      break;
    case 'lab': {
      const points = dt * labRate(s);
      s.science += points;
      b.progress = (b.progress + points) % 1;
      b.running = dt > 0;
      return;
    }
    case 'turner':
    case 'painter': {
      // The unmodified input is retained until completion so a refund can
      // recover its exact shape, orientation and paint during reconfiguration.
      if (!b.job) {
        const source = Object.keys(b.input)[0];
        if (!source) return;
        if (--b.input[source] === 0) delete b.input[source];
        b.job = source;
      }
      const { shape, dir, paint } = PARTS[b.job];
      item =
        b.type === 'turner'
          ? partId(shape, wrap(dir + 1), paint)
          : partId(shape, dir, Number(b.recipe.at(-1)));
      time = (b.type === 'turner' ? 0.8 : 1.2) / productionRate(s, b.type);
      break;
    }
    case 'assembler':
    case 'smelter':
    case 'processor':
    case 'launchpad':
    case 'cutter':
      if (!b.job) {
        const id = b.recipe || autoRecipe(b);
        if (!id) return;
        const input = RECIPES[id].input;
        for (const part in input) if (!(b.input[part] >= input[part])) return;
        add(b.input, input, -1);
        b.job = id;
      }
      item = b.job;
      time = recipeTime(s, item);
      break;
    default:
      return;
  }
  b.running = dt > 0 && b.progress < 1;
  b.progress += dt / time;
  if (b.progress >= 1 - 1e-9) {
    b.progress = 1;
    // Loaders never reserve an item until the receiving tile has room.
    if (b.type !== 'loader') {
      b.output[item] = 1;
      s.crafted[item] = (s.crafted[item] || 0) + 1;
      b.job = null;
    }
    return item;
  }
}

// The filter's selected item can never leak to a side, even if its output
// stalls. Other items alternate sides, skipping any busy or disabled receiver.
const SPLIT = [0, 1, -1],
  SIDES = [1, -1],
  FORWARD = [0];
function route(s, b, q) {
  const choices = b.type === 'splitter' ? SPLIT : q.item === b.recipe ? FORWARD : SIDES;
  for (let offset = 0; offset < choices.length; offset++) {
    const turn = ((b.next || 0) + offset) % choices.length;
    const d = wrap(b.dir + choices[turn]);
    if ((q.from + 2) % 4 === d) continue;
    if (accepts(s, neighbor(s, b, d), q.item, d, b)) {
      q.dir = d;
      return true;
    }
  }
  if (b.type === 'sorter') q.dir = wrap(b.dir + choices[0]);
  return false;
}

function offer(s, pending, b, item, dir, lane) {
  const target = destination(s, b, dir);
  if (!accepts(s, target, item, dir, b)) return;
  const requests = pending.get(target) || [];
  requests.push({ b, item, dir, lane });
  pending.set(target, requests);
}

function transfer(s, target, request) {
  const { b, item, dir, lane } = request;
  // Recheck inventory conditions atomically. Two loaders must not both spend
  // the last item above a shared reserve during the same simulation tick.
  if (!enabled(s, b) || !accepts(s, target, item, dir, b)) return;
  if (lane) {
    b.lanes.splice(b.lanes.indexOf(lane), 1);
    if (b.type === 'splitter') b.next = dir === b.dir ? 1 : dir === wrap(b.dir + 1) ? 2 : 0;
    if (b.type === 'sorter' && dir !== b.dir) b.next = dir === wrap(b.dir + 1) ? 1 : 0;
  } else {
    if (b.type === 'loader') {
      if (!s.stock[item]) return;
      s.stock[item]--;
    } else {
      delete b.output[item];
    }
    b.progress = 0;
  }
  b.running = true;
  receive(s, target, item, dir);
  target.turn = (dir + 1) % 4;
}

export function step(s, dt) {
  const list = Object.values(s.buildings);
  const { used, total } = network(s, list);
  const machineDt = used > total ? (dt * total) / used : dt;
  const movement = dt * 1.6 * (1 + 0.4 * s.upgrades.belts);
  const pending = new Map();
  s.t += dt;
  for (const b of list) {
    b.running = false;
    if (!enabled(s, b)) continue;
    if (b.lanes) {
      if (b.type === 'tunnel' && !tunnelPeer(s, b)) continue;
      for (const lane of b.lanes) {
        const prev = lane.t;
        lane.t = Math.min(1, lane.t + movement);
        if ((b.type === 'splitter' || b.type === 'sorter') && lane.t >= 0.5 && !route(s, b, lane)) {
          lane.t = Math.max(prev, 0.5);
          if (lane.t > prev) b.running = true;
          continue;
        }
        if (lane.t > prev) b.running = true;
        if (lane.t >= 1) offer(s, pending, b, lane.item, lane.dir, lane);
      }
    } else {
      const item = hasOutput(b) || produce(s, b, machineDt);
      if (item) offer(s, pending, b, item, b.dir, null);
    }
  }
  // Two phases prevent items from moving twice in one frame. At a merge the
  // receiver rotates priority, independent of direction or construction order.
  for (const [target, requests] of pending) {
    if (requests.length > 1) {
      const start = target.turn || 0;
      requests.sort((a, b) => wrap(a.dir - start) - wrap(b.dir - start));
    }
    for (const request of requests) transfer(s, target, request);
  }
}

function exitStatus(s, b, item, dir) {
  const dst = destination(s, b, dir);
  if (!dst) return 'Подключите выход';
  if (!enabled(s, dst)) return 'Получатель отключён';
  if (accepts(s, dst, item, dir, b)) return 'Передача груза';
  if (dst.type === 'belt' || dst.type === 'splitter') {
    if (wrap(dst.dir + 2) === dir) return 'Встречное движение';
  } else if (dst.type === 'sorter' || dst.type === 'tunnel') {
    if (dst.dir !== dir) return 'Вход только сзади';
    if (dst.type === 'tunnel') {
      if (!tunnelPeer(s, dst)) return 'Туннель без пары';
      if (!tunnelEntry(s, dst) && tunnelPeer(s, dst) !== b) return 'Это выход туннеля';
    }
  } else if (dst.type === 'painter' || dst.type === 'turner') {
    if (!PARTS[item]) return 'Подайте деталь';
  } else if (dst.type === 'smelter' && !dst.recipe) {
    if (!MATERIAL[item]) return 'Не подходит сырьё';
  } else if (dst.type === 'loader' || (!dst.lanes && !dst.recipe)) {
    return 'Нет входа для груза';
  } else if (dst.recipe && !RECIPES[dst.recipe].input[item]) {
    return 'Не подходит рецепт';
  }
  return 'Выход занят';
}

export function status(s, b) {
  if (b.paused && b.type !== 'hub') return 'На паузе';
  if (!enabled(s, b)) return 'Ожидает условия';
  if (b.type === 'hub' || b.type === 'depot') return 'Принимает грузы';
  if (BUILDINGS[b.type].generation) return 'В сети';
  if (b.lanes) {
    if (b.type === 'tunnel') {
      if (!tunnelPeer(s, b)) return 'Нет пары';
      if (!b.lanes.length) return tunnelEntry(s, b) ? 'Вход туннеля' : 'Выход туннеля';
    }
    if (!b.lanes.length) return 'Ждёт груз';
    if (b.running) return 'Перевозка';
    const q = b.lanes[0];
    if (b.type === 'sorter' && q.item !== b.recipe) return 'Нет бокового выхода';
    return b.type === 'splitter' ? 'Нет свободного выхода' : exitStatus(s, b, q.item, q.dir);
  }
  const item = hasOutput(b);
  if (item) return exitStatus(s, b, item, b.dir);
  if (b.type === 'loader' && !s.stock[b.recipe]) return 'Нет на складе';
  if (b.type === 'loader' && b.progress === 1) return exitStatus(s, b, b.recipe, b.dir);
  if (b.type === 'lab') return 'Исследование';
  if (b.type === 'miner') return 'Добыча';
  if (b.type === 'loader') return 'Выгрузка';
  if (!b.job && !b.running) return 'Ждёт сырьё';
  return 'Производство';
}
