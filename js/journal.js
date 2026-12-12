import { colony, colonyBonus } from './colony.js';
import {
  ITEMS,
  RECIPES,
  STAGES,
  BUILDINGS,
  RAW_STAGE,
  isFluid,
  flowCount,
  meetsStage,
  stageReward,
  stageCount,
} from './sim.js';
import { scienceGrant } from './research.js';
import { ACTS, TRANSMISSIONS, ARCHIVE, bill, claimLabel, canRescue } from './campaign.js';
import { panorama } from './panoramas.js';
import { icon } from './items.js';
import { svg } from './glyphs.js';

const num = (i) => String(i + 1).padStart(2, '0');
const button = (act, html, cls = '', disabled = false) =>
  '<button data-act="' +
  act +
  '" class="' +
  cls +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  html +
  '</button>';
const flightTitle = 'Последний рассвет';
const close = '<button class="close" data-act="close" aria-label="Закрыть">' + svg('x', 19) + '</button>';
export function unlocks(i) {
  return [
    ...Object.entries(BUILDINGS)
      .filter(([id, b]) => b.stage === i && id !== 'hub')
      .map(([, b]) => b.name),
    ...Object.entries(RAW_STAGE)
      .filter(([, stage]) => stage === i)
      .map(([id]) => ITEMS[id].name),
    ...Object.entries(RECIPES)
      .filter(([id, r]) => r.stage === i && !id.startsWith('part'))
      .map(([, r]) => r.name),
  ].join(' · ');
}
export function supply(s, i, active = i === s.stage, st = STAGES[i]) {
  return (
    '<div class="supplies">' +
    Object.entries(st.need)
      .map(([id, n]) => {
        const f = st.flow?.[id];
        return button(
          'recipe ' + id,
          icon(id) +
            '<span>' +
            ITEMS[id].name +
            (f
              ? '<small>' +
                (active
                  ? '<b data-flow="' + id + '" data-limit="' + f + '">' + flowCount(s, id) + '</b> / '
                  : '') +
                f +
                ' за 60 с</small>'
              : '') +
            '</span><strong>' +
            (active ? '<b>' + (st === STAGES[i] ? stageCount(s, id) : s.stock[id]) + '</b> / ' : '') +
            n +
            '</strong>' +
            svg('chevron-right', 15),
          'supply'
        );
      })
      .join('') +
    '</div>'
  );
}
function loot(cost) {
  return (
    '<div class="cargo-list">' +
    Object.entries(cost)
      .map(([k, n]) => '<span title="' + (ITEMS[k]?.name || 'Наука') + '">' + icon(k) + n + '</span>')
      .join('') +
    '</div>'
  );
}
function personal(s, i) {
  const a = ARCHIVE[i],
    done = s.archive?.includes(i),
    open = s.stage >= a.stage;
  return (
    '<article class="letter ' +
    (done ? 'preserved' : '') +
    '"><div class="eyebrow">' +
    svg(done ? 'check' : open ? 'package' : 'lock', 15) +
    (done ? 'На борту' : 'С этапа ' + num(a.stage)) +
    '</div><h2>' +
    a.name +
    '</h2><p>' +
    a.text +
    '</p>' +
    (done
      ? '<p class="good">Груз принят. Ника записала его в полётный журнал.</p>'
      : supplyCost(s, a.cost) +
        button(
          'rescue ' + i,
          'Передать груз ' + icon('science') + ' +' + a.science,
          'primary wide',
          !canRescue(s, i)
        )) +
    '</article>'
  );
}
function supplyCost(s, cost) {
  return Object.entries(cost)
    .map(([k, n]) =>
      button(
        'recipe ' + k,
        icon(k) +
          '<span>' +
          ITEMS[k].name +
          '</span><strong class="' +
          (s.stock[k] >= n ? 'good' : '') +
          '">' +
          s.stock[k] +
          ' / ' +
          n +
          '</strong>' +
          svg('chevron-right', 14),
        'supply'
      )
    )
    .join('');
}
function navigation(s, i) {
  return ACTS.map(
    (a, act) =>
      '<div class="j-act">' +
      button('chapter ' + act * 3, '<span>0' + (act + 1) + '</span>' + a, 'j-act-label') +
      STAGES.slice(act * 3, act * 3 + 3)
        .map((st, k) => {
          const step = k + act * 3;
          return button(
            'chapter ' + step,
            '<small>' +
              num(step) +
              '</small><span>' +
              st.name +
              '</span>' +
              (step < s.stage || s.won
                ? svg('check', 15)
                : step > s.stage
                  ? svg('lock', 13)
                  : '<i class="led"></i>'),
            'mission ' + (i === step ? 'viewed ' : '') + (s.stage === step ? 'present' : '')
          );
        })
        .join('') +
      '</div>'
  ).join('');
}
export function banner(i, subtitle, title) {
  return (
    '<div class="j-hero">' +
    panorama(Math.floor(i / 3)) +
    '<div class="j-title"><span class="eyebrow">' +
    subtitle +
    '</span><h2>' +
    title +
    '</h2></div></div>'
  );
}
function forecast(s, i) {
  const lines = bill(s, i);
  const placed = {};
  for (const [k, b] of Object.entries(s.buildings)) {
    const id = ['miner', 'pump'].includes(b.type) ? s.ores[k] : b.recipe || b.job;
    if (id && (RECIPES[id]?.building === b.type || b.type === 'pump' || b.type === 'miner'))
      placed[id] = (placed[id] || 0) + 1;
  }

  return (
    '<div class="calculation"><h2>План производства</h2><p>' +
    (i === s.stage + 1
      ? 'Вычтены текущая поставка и запасы, учтена награда за неё.'
      : 'Вычтено то, что сейчас есть на складе.') +
    ' Показан остаток по всей цепочке без затрат на стройку.' +
    (STAGES[i].flow
      ? ' Темп рассчитан на непрерывную работу без запасов. Станки — установлено с заданным рецептом / нужно при полном питании. Учитываются исследования. Плавильни с автовыбором учтены во время работы.'
      : '') +
    '</p>' +
    (!lines.length
      ? '<p class="good">Материалы уже на складе.</p>'
      : '<div class="calc-row calc-label"><span>Ресурс и цех</span><span>Осталось</span><span>За мин</span><span>Станки</span></div>') +
    lines
      .map(({ id, amount, rate, lines }) => {
        const r = RECIPES[id];
        return button(
          (r ? 'recipe ' : 'atlas ') + id,
          '<span>' +
            icon(id) +
            '<span>' +
            ITEMS[id].name +
            '<small>' +
            (r ? BUILDINGS[r.building].name : (isFluid(id) ? 'Насос' : 'Бур') + ' · На карте') +
            '</small></span></span><b>' +
            (amount || '—') +
            '</b><b>' +
            (rate || '—') +
            '</b><b>' +
            (lines ? (placed[id] || 0) + ' / ' + lines : '—') +
            '</b>',
          'calc-row' + (lines && lines > (placed[id] || 0) ? ' shortage' : '')
        );
      })
      .join('') +
    '</div>'
  );
}
function colonyStatus(s) {
  const c = colony(s),
    ok =
      Object.entries(c.need).every(([k, n]) => s.stock[k] >= n) &&
      Object.entries(c.flow).every(([k, n]) => flowCount(s, k) >= n) &&
      s.science >= c.science;
  return (
    '<div class="j-entry">' +
    banner(14, 'Заселение Лиры · Сектор ' + c.sector, c.name) +
    '<div class="j-spread"><div><div class="eyebrow">Экспедиция ' +
    (c.index + 1) +
    ' из 6</div><div class="transmission"><span>' +
    svg('volume-2', 17) +
    'Мира · служба колоний</span>' +
    c.desc +
    '</div><h2>Поставки на Лиру · ' +
    (s.settlements || 0) +
    '</h2><p>Каждая экспедиция ускоряет производственные цеха на всех островах. Спустя шесть экспедиций откроется новый сектор с более крупными заказами.</p><div class="eyebrow">Скорость производства</div><h2>+' +
    colonyBonus(s) +
    '% → +' +
    colonyBonus({ settlements: (s.settlements || 0) + 1 }) +
    '%</h2><p>Получайте науку в лабораториях и выполняйте нормы приёмки за одни и те же 60 игровых секунд.</p>' +
    button('panel rates', svg('chart-column', 16) + 'Проверить производство', 'keybutton wide') +
    '</div><div class="manifest"><div class="eyebrow">Груз для колонии</div>' +
    supply(s, s.stage, true, c) +
    '<div class="supply">' +
    icon('science') +
    'Наука<strong>' +
    Math.floor(s.science) +
    ' / ' +
    c.science +
    '</strong></div>' +
    button('settle', 'Снарядить экспедицию', 'wide primary', !ok) +
    '</div></div></div>'
  );
}
function mission(s, i, calc) {
  const now = s.stage === i,
    st = STAGES[i],
    future = i > s.stage,
    a = Math.floor(i / 3),
    [speaker, line, goal, task, prep] = TRANSMISSIONS[i];
  const next = STAGES[i + 1];
  const handover = now
    ? button(
        'advance',
        svg(i === 6 || i === 14 ? 'rocket' : 'package', 17) + claimLabel(i),
        'primary wide',
        !meetsStage(s)
      )
    : '';
  const lines =
    now || i === s.stage + 1
      ? button(
          'calculation',
          svg(calc ? 'arrow-left' : 'chart-column', 17) + (calc ? 'К заданию' : 'Рассчитать линии'),
          'wide keybutton'
        )
      : '';
  const action =
    now && i === 1 && !s.buildings['-1,-1']
      ? button('activeGoal', svg('hammer', 16) + 'Готовая линия у базы', 'wide keybutton')
      : '';
  const find = future
    ? ''
    : i >= 7
      ? button(
          'atlas ' + (['coal', 'oil', 'lithium', 'titanium', 'iridium'][i - 7] || ''),
          svg('compass', 16) + (i >= 12 ? 'Найти площадку' : 'Найти сырьё'),
          'wide keybutton'
        )
      : '';
  return (
    banner(i, 'Глава 0' + (a + 1) + ' · ' + ACTS[a], goal) +
    '<div class="j-spread"><div>' +
    (calc
      ? forecast(s, i)
      : (future
          ? '<div class="transmission sealed"><span>' +
            svg('lock', 15) +
            'Канал закрыт</span>Запись откроется после этапа «' +
            STAGES[i - 1].name +
            '». Планировать цеха можно уже сейчас.</div>'
          : '<div class="transmission"><span>' +
            svg('volume-2', 17) +
            speaker +
            '</span>«' +
            line +
            '»</div>') +
        '<div class="eyebrow">Задача ' +
        num(i) +
        ' · ' +
        st.name +
        '</div><p>' +
        task +
        '</p>' +
        action +
        '<div class="eyebrow">Подготовка</div><p>' +
        prep +
        '</p>' +
        '<div class="j-unlocks"><b>Открывается на этапе ' +
        num(i) +
        '</b><p>' +
        unlocks(i) +
        '</p></div>' +
        '<div class="j-prize"><b>За поставку</b>' +
        loot({ ...stageReward(s, i), science: scienceGrant(i, s) }) +
        '</div>') +
    '</div><div class="manifest"><div class="eyebrow">' +
    (now ? 'Текущая поставка' : future ? 'План поставки' : 'Поставка выполнена') +
    '</div>' +
    supply(s, i) +
    (st.flow
      ? '<p class="flow-help">В зачёт идут новые изделия, поступившие на склад за последние 60 игровых секунд. Выполните обе нормы одновременно.</p>'
      : '') +
    handover +
    lines +
    find +
    (next
      ? '<div class="j-next"><div class="eyebrow">Далее · Этап ' +
        num(i + 1) +
        '</div>' +
        button('chapter ' + (i + 1), next.name + svg('arrow-right', 18), 'next-title') +
        supply(s, i + 1, false) +
        '</div>'
      : '<div class="j-next"><h3>Далее · Свободная игра</h3></div>') +
    '</div></div>'
  );
}
export function journal(ui) {
  const { s, chapter: i, letters, calc } = ui;
  const total = s.archive?.length || 0;
  return (
    '<div class="panel-top">' +
    svg('book-open', 21) +
    '<h2>' +
    flightTitle +
    '</h2><nav>' +
    button('goals', 'Цели') +
    button(
      'chapter ' + s.stage,
      s.won ? 'Этапы' : 'Сюжет',
      ui.colonizing || letters || i !== s.stage ? '' : 'active'
    ) +
    (s.won ? button('colony', 'Лира', ui.colonizing ? 'active' : '') : '') +
    button(
      'letters',
      'Поручения · ' + total + '/5' + (ARCHIVE.some((_, k) => canRescue(s, k)) ? '<i class="led"></i>' : ''),
      letters ? 'active' : ''
    ) +
    '</nav>' +
    close +
    '</div>' +
    (ui.colonizing
      ? colonyStatus(s)
      : letters
        ? '<div class="panel-inner"><h2>Личный груз</h2><p>Пять необязательных поручений. За каждое вы получите очки науки и новую сцену в рассказе о прибытии. Можно вернуться за грузом позже.</p><div class="letters">' +
          ARCHIVE.map((_, k) => personal(s, k)).join('') +
          '</div></div>'
        : '<div class="j-layout"><nav class="journey">' +
          navigation(s, i) +
          '</nav><div class="j-entry">' +
          mission(s, i, calc) +
          '</div></div>')
  );
}
export function ending(s, duration) {
  return (
    '<div class="panel-top">' +
    svg('trophy', 22) +
    '<h2>Последний рассвет</h2>' +
    close +
    '</div><div class="j-entry victory">' +
    banner(14, 'Эпилог · Лира', 'Доброе утро') +
    '<div class="panel-inner"><div class="transmission"><span>Ника · прогноз № 3 288</span>«За бортом семнадцать градусов. Ветер с океана. На рассвете возможен дождь. Мира, я открываю шторки».</div>' +
    '<p>Все 4 096 капсул открылись. Сын Миры первым ступил на мокрый песок. Он попросил ещё пять минут до завтрака.</p>' +
    '<p>' +
    ARCHIVE.filter((_, k) => s.archive?.includes(k))
      .map((a) => a.ending)
      .join(' ') +
    '</p>' +
    '<div class="flight-data">Время ' +
    duration +
    ' · Поручения ' +
    (s.archive?.length || 0) +
    '/5 · Запуски ' +
    s.launches +
    '</div>' +
    button('colony', 'Начать заселение Лиры', 'primary wide') +
    button('close', 'Вернуться к фабрике', 'wide keybutton') +
    '</div></div>'
  );
}
