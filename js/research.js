// One node per campaign stage and lane. Prerequisites only point to the
// preceding column; adjacent lanes occasionally share a prerequisite.
export const LANES = ['Промышленность', 'Логистика', 'Энергетика', 'Наука'];

function node(lane, stage, name, desc, need, price, cost = {}, upgrade) {
  const tech = { lane, stage, name, desc, need, price, cost };
  if (upgrade) tech.upgrade = upgrade;
  return tech;
}

export const TECH = {
  carbide: node(0, 0, 'Твёрдые сплавы', 'Скорость всех буров +30%.', [], 3, {}, 'mining'),
  airflow: node(
    0,
    1,
    'Горячее дутьё',
    'Плавильни перерабатывают руду и кварц в 1,5 раза быстрее.',
    ['carbide'],
    5,
    { plate: 3, wire: 1 }
  ),
  servos: node(
    0,
    2,
    'Сервоприводы',
    'Скорость производственных станков +30%.',
    ['airflow', 'bins'],
    7,
    { chip: 1, plate: 4 },
    'production'
  ),
  plasma: node(
    0,
    3,
    'Плазменный бур',
    'Скорость всех буров ещё +30% от базовой.',
    ['servos'],
    10,
    { gear: 2, glass: 2 },
    'mining'
  ),
  robotics: node(
    0,
    4,
    'Манипуляторы',
    'Скорость станков ещё +30% от базовой.',
    ['plasma'],
    15,
    { steel: 2, chip: 2 },
    'production'
  ),
  deep: node(
    0,
    5,
    'Глубокое бурение',
    'Скорость буров ещё +30%. Суммарная прибавка достигает 90%.',
    ['robotics'],
    20,
    { steel: 2, battery: 1 },
    'mining'
  ),
  nano: node(
    0,
    6,
    'Наносборка',
    'Скорость станков ещё +30%. Суммарная прибавка достигает 90%.',
    ['deep'],
    26,
    { engine: 1, core: 1 },
    'production'
  ),

  rollers: node(1, 0, 'Ролики', 'Скорость лент и выгрузчиков +40%.', [], 3, {}, 'belts'),
  bins: node(1, 1, 'Кассеты', 'Станки принимают запас сырья на четыре цикла вместо двух.', ['rollers'], 5, {
    plate: 4,
  }),
  magnets: node(
    1,
    2,
    'Магнитный привод',
    'Скорость лент и выгрузчиков ещё +40% от базовой.',
    ['bins'],
    7,
    { plate: 5, wire: 2 },
    'belts'
  ),
  feeder: node(1, 3, 'Быстрая подача', 'Выгрузчики подают материалы в 1,5 раза быстрее.', ['magnets'], 10, {
    gear: 1,
    chip: 2,
  }),
  levitation: node(
    1,
    4,
    'Левитация',
    'Скорость лент и выгрузчиков ещё +40%. Суммарная прибавка достигает 120%.',
    ['feeder', 'plasma'],
    16,
    { lens: 1, chip: 2 },
    'belts'
  ),
  freight: node(
    1,
    5,
    'Образцы',
    'Для каждого заказа нужно на 25% меньше фигурных деталей. Награда сохраняется.',
    ['levitation'],
    20,
    { battery: 1, gear: 2 }
  ),
  launch: node(
    1,
    6,
    'Стартовый комплекс',
    'Космодром собирает ракеты втрое быстрее. Запуск даёт вдвое больше пластин, провода и микросхем.',
    ['freight', 'deep'],
    26,
    { engine: 1, steel: 2 }
  ),

  film: node(2, 0, 'Световые фильтры', 'Выработка энергии всей базы +20%.', [], 3, {}, 'energy'),
  recovery: node(
    2,
    1,
    'Рекуперация',
    'Каждый бур потребляет на 1 МВт меньше, каждая плавильня на 2 МВт меньше.',
    ['film', 'rollers'],
    6,
    { wire: 3 }
  ),
  inverters: node(
    2,
    2,
    'Инверторы',
    'Выработка энергии ещё +20% от базовой.',
    ['recovery'],
    7,
    { wire: 3, chip: 1 },
    'energy'
  ),
  coolant: node(
    2,
    3,
    'Жидкое охлаждение',
    'Каждый сборщик потребляет на 2 МВт меньше, каждый синтезатор на 3 МВт меньше.',
    ['inverters'],
    11,
    { glass: 3, wire: 4 }
  ),
  breeder: node(
    2,
    4,
    'Активная зона',
    'Каждый реактор даёт дополнительно 50 МВт до применения сетевых бонусов.',
    ['coolant'],
    15,
    { steel: 2, lens: 1 }
  ),
  ceramics: node(
    2,
    5,
    'Сверхпроводники',
    'Выработка энергии ещё +20%. Суммарная прибавка достигает 60%.',
    ['breeder'],
    20,
    { core: 1, glass: 3 },
    'energy'
  ),
  grid: node(
    2,
    6,
    'Умная сеть',
    'Снижает расход энергии на треть с округлением до целых МВт. Минимальный расход 1 МВт.',
    ['ceramics'],
    25,
    { battery: 2, core: 1 }
  ),

  journal: node(3, 0, 'Полевой журнал', 'На 50% больше очков науки за отгрузки этапов и запуски.', [], 3),
  contracts: node(
    3,
    1,
    'Экспорт',
    'На 50% больше материалов и науки за заказы фигурных деталей.',
    ['journal'],
    6,
    { plate: 3, wire: 2 }
  ),
  analyzer: node(
    3,
    2,
    'Анализатор',
    'Лаборатория приносит одно очко науки за две секунды вместо четырёх.',
    ['contracts', 'recovery'],
    8,
    { chip: 2 }
  ),
  patterns: node(
    3,
    3,
    'Лазерный контур',
    'Штампы, поворотники и колоризаторы работают вдвое быстрее.',
    ['analyzer'],
    11,
    { glass: 3, chip: 1 }
  ),
  optics: node(
    3,
    4,
    'Нанолитография',
    'Синтезаторы выпускают линзы, батареи и ядра вдвое быстрее.',
    ['patterns', 'coolant'],
    16,
    { lens: 2 }
  ),
  autolab: node(
    3,
    5,
    'Автолаборатория',
    'Ещё вдвое ускоряет лаборатории. Каждая даёт одно очко науки в секунду.',
    ['optics'],
    20,
    { battery: 1, lens: 2 }
  ),
  station: node(
    3,
    6,
    'Орбитальная станция',
    'После каждого запуска станция возвращает один двигатель и одно ядро для следующей ракеты.',
    ['autolab', 'ceramics'],
    28,
    { steel: 3, core: 1 }
  ),
};

const GRANTS = [9, 13, 18, 24, 32, 40, 15];
export function scienceGrant(stageIndex, s) {
  return Math.round((GRANTS[stageIndex] || 0) * (s?.tech?.journal ? 1.5 : 1));
}

export function canLearn(s, id) {
  if (typeof id !== 'string' || !Object.hasOwn(TECH, id)) return 'Неизвестная технология';
  if (s.tech?.[id]) return 'Уже изучено';
  const t = TECH[id];
  if (s.stage < t.stage) return 'Откроется на этапе ' + (t.stage + 1);
  const missing = t.need.filter((prior) => !s.tech?.[prior]);
  if (missing.length)
    return 'Сначала изучите «' + missing.map((prior) => TECH[prior].name).join('» и «') + '»';
  // An old save can already have all three levels of a speed upgrade.
  if (t.upgrade && s.upgrades[t.upgrade] >= 3) return null;
  if (s.science < t.price) return 'Недостаточно очков науки';
  if (Object.entries(t.cost).some(([item, n]) => !(s.stock[item] >= n))) {
    return 'Недостаточно материалов на складе';
  }
  return null;
}

export function learn(s, id) {
  const error = canLearn(s, id);
  if (error) return error;
  const t = TECH[id];
  if (!t.upgrade || s.upgrades[t.upgrade] < 3) {
    s.science -= t.price;
    for (const [item, n] of Object.entries(t.cost)) s.stock[item] -= n;
    if (t.upgrade) s.upgrades[t.upgrade]++;
  }
  s.tech ??= {};
  s.tech[id] = true;
  return null;
}

export function validTech(s) {
  if (s.tech === undefined) return true;
  if (!s.tech || typeof s.tech !== 'object' || Array.isArray(s.tech)) return false;
  const levels = {};
  for (const [id, value] of Object.entries(s.tech)) {
    if (value !== true || !Object.hasOwn(TECH, id)) return false;
    const t = TECH[id];
    if (t.stage > s.stage || t.need.some((p) => s.tech[p] !== true)) return false;
    if (t.upgrade) {
      levels[t.upgrade] = (levels[t.upgrade] || 0) + 1;
      if (!(s.upgrades?.[t.upgrade] >= levels[t.upgrade])) return false;
    }
  }
  return true;
}
