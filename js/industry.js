// The orbital campaign introduces local resources. Deposits are inexhaustible,
// but raw ore and liquid must be processed on site before entering storage.
export const RAW_STAGE = {
  coal: 7,
  bauxite: 7,
  water: 7,
  oil: 8,
  sulfur: 8,
  lithium: 9,
  titanium: 10,
  iridium: 11,
};
export const isFluid = (id) => id === 'water' || id === 'oil';
export const isLocal = (id) => Object.hasOwn(RAW_STAGE, id);

export const INDUSTRY_ITEMS = {
  coal: { name: 'Уголь', color: '#748390' },
  bauxite: { name: 'Боксит', color: '#f46646' },
  sulfur: { name: 'Сера', color: '#f9d94c' },
  lithium: { name: 'Литий', color: '#65ed99' },
  titanium: { name: 'Титанит', color: '#deeafd' },
  iridium: { name: 'Иридий', color: '#fa75d7' },
  water: { name: 'Вода', color: '#389cff' },
  oil: { name: 'Нефть', color: '#534978' },
  coke: { name: 'Кокс', color: '#708094' },
  alumina: { name: 'Глинозём', color: '#e2eeff' },
  aluminum: { name: 'Алюминий', color: '#b6e4ff' },
  plastic: { name: 'Пластик', color: '#ff7b82' },
  rubber: { name: 'Резина', color: '#69768a' },
  fuel: { name: 'Топливо', color: '#ffb336' },
  acid: { name: 'Реагент', color: '#d0ff58' },
  electrolyte: { name: 'Электролит', color: '#50f3bb' },
  cell: { name: 'Аккумулятор', color: '#57e890' },
  pcb: { name: 'Плата', color: '#36cc91' },
  sponge: { name: 'Губчатый титан', color: '#a7bdd7' },
  alloy: { name: 'Титановый сплав', color: '#90b8ff' },
  servo: { name: 'Сервомотор', color: '#ffa85a' },
  ingot: { name: 'Иридиевый слиток', color: '#f990da' },
  wafer: { name: 'Кристалл', color: '#e891ff' },
  optics: { name: 'Фотоника', color: '#7bd5ff' },
  composite: { name: 'Композит', color: '#829ab7' },
  frame: { name: 'Каркас', color: '#ffcf5b' },
  quantum: { name: 'Квантовый модуль', color: '#ae86ff' },
  thruster: { name: 'Ионный привод', color: '#55dfff' },
  habitat: { name: 'Жилой модуль', color: '#ceedff' },
  computer: { name: 'Бортовой ИИ', color: '#c094ff' },
  ark: { name: 'Ковчег', color: '#fff1b7' },
};

// Building and recipe constructors come from sim.js. This keeps the old and
// new equipment on exactly the same resource accounting and production paths.
export function industryBuildings(building) {
  return {
    pipe: building(
      'Труба',
      7,
      { plate: 1 },
      0,
      'Ведёт воду или нефть по стрелке. Вход сзади и с боков. Жидкости идут сразу в цех.'
    ),
    pump: building(
      'Насос',
      7,
      { plate: 7, wire: 4, gear: 1 },
      5,
      'Ставится на источник воды или нефти. Направьте выход в трубу или прямо в цех.'
    ),
    kiln: building(
      'Промышленная печь',
      7,
      { plate: 10, steel: 2, chip: 2 },
      9,
      'Обжигает уголь и перерабатывает руду. Подавайте местное сырьё прямо с месторождений.'
    ),
    foundry: building(
      'Литейная',
      7,
      { steel: 3, gear: 2, chip: 2 },
      12,
      'Выплавляет алюминий и титановые сплавы. Позже здесь можно делать композиты.'
    ),
    refinery: building(
      'Нефтезавод',
      8,
      { aluminum: 3, steel: 2, gear: 2 },
      11,
      'Превращает нефть в пластик, резину или топливо. Для пластика нужна отдельная труба с водой.'
    ),
    chemical: building(
      'Химзавод',
      8,
      { aluminum: 2, glass: 5, chip: 3 },
      10,
      'Смешивает серу с водой. Переносите готовый реагент на склад или в следующий цех.'
    ),
    matrix: building(
      'Чистая комната',
      9,
      { aluminum: 3, plastic: 3, lens: 2 },
      14,
      'Собирает аккумуляторы, электронику, сервомоторы и оптические компоненты.'
    ),
    dock: building(
      'Верфь',
      12,
      { alloy: 4, pcb: 3, servo: 2 },
      24,
      'Строит секции корабля и собирает «Ковчег». Подайте три компонента и оставьте четвёртую сторону для выхода.'
    ),
  };
}

export const INDUSTRY_DEFAULTS = {
  kiln: 'coke',
  foundry: 'aluminum',
  refinery: 'plastic',
  chemical: 'acid',
  matrix: 'cell',
  dock: 'frame',
};

export function industryRecipes(recipe) {
  return {
    coke: recipe('coke', 'kiln', 7, { coal: 1 }, 3.2),
    alumina: recipe('alumina', 'kiln', 7, { bauxite: 1, water: 1 }, 3.6),
    aluminum: recipe('aluminum', 'foundry', 7, { alumina: 1, coke: 1 }, 4.2),
    plastic: recipe('plastic', 'refinery', 8, { oil: 1, water: 1 }, 3.8),
    rubber: recipe('rubber', 'refinery', 8, { oil: 1, coke: 1 }, 3.6),
    fuel: recipe('fuel', 'refinery', 8, { oil: 2 }, 3.2),
    acid: recipe('acid', 'chemical', 8, { sulfur: 1, water: 1 }, 3.5),
    electrolyte: recipe('electrolyte', 'chemical', 9, { lithium: 1, acid: 1 }, 4.2),
    cell: recipe('cell', 'matrix', 9, { electrolyte: 1, aluminum: 1, wire: 2 }, 5.2),
    pcb: recipe('pcb', 'matrix', 9, { plastic: 1, chip: 1, wire: 1 }, 4),
    sponge: recipe('sponge', 'kiln', 10, { titanium: 1, acid: 1 }, 4.5),
    alloy: recipe('alloy', 'foundry', 10, { sponge: 1, aluminum: 1, coke: 1 }, 5.8),
    servo: recipe('servo', 'matrix', 10, { alloy: 1, gear: 2, rubber: 1 }, 5),
    ingot: recipe('ingot', 'kiln', 11, { iridium: 1, coke: 1 }, 5),
    wafer: recipe('wafer', 'matrix', 11, { ingot: 1, pcb: 1, glass: 2 }, 5.4),
    optics: recipe('optics', 'matrix', 11, { wafer: 1, lens: 1, plastic: 1 }, 6.4),
    composite: recipe('composite', 'foundry', 12, { alloy: 1, plastic: 2, coke: 1 }, 5.3),
    frame: recipe('frame', 'dock', 12, { composite: 2, steel: 2, servo: 1 }, 7.2),
    quantum: recipe('quantum', 'matrix', 12, { optics: 1, core: 1, cell: 1 }, 7.8),
    thruster: recipe('thruster', 'dock', 13, { engine: 1, servo: 1, fuel: 2 }, 8.5),
    habitat: recipe('habitat', 'dock', 13, { frame: 1, cell: 2, glass: 3 }, 9),
    computer: recipe('computer', 'dock', 14, { quantum: 2, pcb: 2, optics: 1 }, 11),
    ark: recipe('ark', 'dock', 14, { computer: 2, habitat: 2, thruster: 3 }, 18),
  };
}

// Flow targets use *deliveries*, not machine cycle counts. A player can feed
// intermediate goods directly until a contract requires a measured shipment.
export const INDUSTRY_STAGES = [
  {
    name: 'Алюминиевый пояс',
    desc: 'Обожгите уголь для кокса. Подведите воду к бокситу и сделайте глинозём. Несколько литейных обеспечат нужный темп.',
    need: { coke: 120, aluminum: 90 },
    flow: { coke: 74, aluminum: 52 },
    reward: { aluminum: 28, steel: 24, gear: 20, chip: 24 },
  },
  {
    name: 'Нефтяной узел',
    desc: 'Разведите трубы с водой и нефтью. Подведите серу к химзаводам. Пластик и реагент должны поступать на склад одновременно.',
    need: { plastic: 150, rubber: 90, acid: 100 },
    flow: { plastic: 84, acid: 62 },
    reward: { plastic: 30, aluminum: 30, lens: 20, chip: 36 },
  },
  {
    name: 'Литиевый резерв',
    desc: 'Соедините литиевые буры с химзаводами. Распределите электролит между чистыми комнатами, оставив отдельную линию для плат.',
    need: { cell: 120, pcb: 160 },
    flow: { cell: 65, pcb: 80 },
    reward: { aluminum: 36, steel: 32, cell: 20, pcb: 30 },
  },
  {
    name: 'Титановая дуга',
    desc: 'Направьте титанит и реагент в промышленные печи. Отведите часть сплава на склад, остальные слитки отправьте на сервомоторы.',
    need: { alloy: 110, servo: 95 },
    flow: { alloy: 66, servo: 48 },
    reward: { alloy: 30, servo: 20, plastic: 40, chip: 40 },
  },
  {
    name: 'Иридиевые кристаллы',
    desc: 'Переработайте иридий с коксом. Запустите параллельные линии кристаллов и фотоники, чтобы выдержать темп оптического производства.',
    need: { ingot: 90, wafer: 100, optics: 90 },
    flow: { wafer: 66, optics: 56 },
    reward: { ingot: 30, optics: 20, pcb: 28, lens: 36 },
  },
  {
    name: 'Орбитальная верфь',
    desc: 'Откройте первые верфи. На каркас нужны два композита, поэтому расширьте литейные. Выделите отдельные чистые комнаты для квантовых модулей.',
    need: { composite: 150, frame: 72, quantum: 68 },
    flow: { composite: 86, quantum: 44 },
    reward: { frame: 18, quantum: 16, alloy: 32, servo: 30 },
  },
  {
    name: 'Колониальный флот',
    desc: 'Приводы расходуют топливо и двигатели. Жилым модулям нужны каркасы и аккумуляторы. Разделите выпуск по нескольким верфям.',
    need: { thruster: 88, habitat: 72, fuel: 120 },
    flow: { thruster: 48, habitat: 42 },
    reward: { thruster: 22, habitat: 18, quantum: 18, pcb: 30 },
  },
  {
    name: 'Звёздный ковчег',
    desc: 'Создайте бортовые ИИ и оснастите ими флот. Отправьте готовые «Ковчеги» на склад и дайте команду на старт экспедиции.',
    need: { computer: 44, ark: 18 },
    flow: { computer: 32, ark: 14 },
    reward: { habitat: 12, thruster: 18, quantum: 14, optics: 16 },
  },
];
