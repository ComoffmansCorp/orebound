import { flowCount } from './sim.js';

// Each expedition measures a different pair of lines at the warehouse.
const expeditions = [
  {
    name: 'Пресная вода',
    desc: 'Прилив затопил колодцы. Пришлите сервомоторы и уплотнения для шлюзов, а для опреснителей — реагент.',
    need: { servo: 168, acid: 248, rubber: 216 },
    flow: { servo: 92, acid: 132 },
    science: 60,
  },
  {
    name: 'Стеклянные сады',
    desc: 'В первую холодную ночь на рассаде выступил иней. Агрономы просят каркасы и стекло для теплиц. Аккумуляторы сохранят тепло до утра.',
    need: { frame: 124, cell: 208, glass: 510 },
    flow: { frame: 68, cell: 112 },
    science: 80,
  },
  {
    name: 'Тропы в тумане',
    desc: 'На перевале пропадают метки тропы. Геологи поставят световые маяки на титановых мачтах и свяжут их с картой поселения.',
    need: { alloy: 208, optics: 160, pcb: 264 },
    flow: { alloy: 108, optics: 82 },
    science: 100,
  },
  {
    name: 'Дорога над водой',
    desc: 'Река вышла из берегов. Протяните стальной трос между посёлками и соберите для канатной дороги лёгкие кабины с резервными двигателями.',
    need: { engine: 216, composite: 252, steel: 400 },
    flow: { engine: 128, composite: 132 },
    science: 120,
  },
  {
    name: 'Библиотека Земли',
    desc: 'Школьники хотят услышать шум земного леса. Для копии бортового архива библиотекари просят кристаллы памяти, ядра и квантовые модули.',
    need: { quantum: 116, wafer: 224, core: 196 },
    flow: { quantum: 62, wafer: 106 },
    science: 150,
  },
  {
    name: 'За горизонт',
    desc: 'Разведчики нашли следующий участок побережья. Соберите жилые модули для первой смены и оснастите грузовые челноки приводами и бортовыми ИИ.',
    need: { habitat: 108, thruster: 132, computer: 76 },
    flow: { habitat: 56, computer: 44 },
    science: 180,
  },
];

export { colonyBonus } from './sim.js';

export function colony(s) {
  const n = s.settlements || 0;
  const index = n % expeditions.length;
  const completed = Math.floor(n / expeditions.length);
  const { name, desc, need, flow, science } = expeditions[index];
  // The map is finite. Grow faster than the colony bonus, but bound the
  // throughput target so even a very old factory can keep expanding.
  const growth = completed / (completed + 10);
  const scale = (items, k) =>
    Object.fromEntries(Object.entries(items).map(([id, count]) => [id, Math.ceil(count * (1 + k * growth))]));
  return {
    sector: completed + 1,
    index,
    name,
    desc,
    need: scale(need, 4),
    flow: scale(flow, 3),
    science: Math.ceil(science * (1 + 4 * growth)),
  };
}

export function supplyColony(s) {
  if (!s.won) return 'Сначала отправьте флот к Лире';
  const { need, flow, science } = colony(s);
  for (const id in need) {
    if (!(s.stock[id] >= need[id])) return 'Соберите на складе весь груз экспедиции';
  }
  if (!(s.science >= science)) return 'Для экспедиции нужно очков науки — ' + science;
  for (const id in flow) {
    if (flowCount(s, id) < flow[id]) return 'Выполните обе нормы приёмки за последние 60 секунд';
  }
  for (const id in need) s.stock[id] -= need[id];
  s.science -= science;
  s.settlements = (s.settlements || 0) + 1;
  return null;
}
