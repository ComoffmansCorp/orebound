import {
  STAGES,
  BUILDINGS as B,
  ITEMS,
  RECIPES,
  RAW_STAGE,
  stageCount,
  stageReward,
  meetsStage,
  flowCount,
  isFluid,
} from './sim.js';
import { LANES, TECH, canLearn, scienceGrant } from './research.js';
import { ACTS, TRANSMISSIONS, claimLabel } from './campaign.js';
import { panorama } from './panoramas.js';
import { emblem } from './emblems.js';
import { svg } from './glyphs.js';
import { icon } from './items.js';
import { check, starterChip } from './plans.js';

const number = (i) => String(i + 1).padStart(2, '0');
const button = (act, html, cls = '', attrs = '') =>
  '<button data-act="' + act + '" class="' + cls + '" ' + attrs + '>' + html + '</button>';
const laneArt = ['factory', 'network', 'zap', 'flask-conical'];
const earlyMachines = {
  carbide: 'miner',
  airflow: 'smelter',
  servos: 'assembler smelter processor',
  plasma: 'miner',
  robotics: 'assembler smelter processor',
  deep: 'miner',
  nano: 'launchpad assembler processor',
  rollers: 'belt loader',
  bins: 'smelter assembler cutter',
  magnets: 'belt loader',
  feeder: 'loader',
  levitation: 'belt loader',
  freight: 'cutter painter turner',
  launch: 'launchpad',
  film: 'solar hub',
  recovery: 'miner smelter',
  inverters: 'solar hub',
  coolant: 'assembler processor',
  breeder: 'reactor',
  ceramics: 'reactor solar',
  grid: 'processor assembler miner',
  journal: 'hub',
  contracts: 'cutter painter turner',
  analyzer: 'lab',
  patterns: 'cutter turner painter',
  optics: 'processor',
  autolab: 'lab',
  station: 'launchpad',
};
export const projectCost = (id) => ({ science: TECH[id].price, ...TECH[id].cost });
export function tracked(s) {
  return TECH[s.tracked] && !s.tech?.[s.tracked] ? s.tracked : 'main';
}
export function available(s, id, main) {
  return id === 'science' ? Math.floor(s.science) : main ? stageCount(s, id) : s.stock[id];
}
export function projects(i) {
  return [
    'main',
    ...Object.keys(TECH)
      .filter((id) => TECH[id].stage === i)
      .sort((a, b) => TECH[a].lane - TECH[b].lane),
  ];
}
export function rewards(i, id) {
  if (id !== 'main') return TECH[id].machines || earlyMachines[id].split(' ');
  if (i === STAGES.length - 1) return ['colony'];
  return [
    ...Object.keys(B).filter((k) => B[k].stage === i + 1),
    ...Object.keys(RECIPES).filter((k) => RECIPES[k].stage === i + 1 && !k.startsWith('part')),
    ...Object.keys(RAW_STAGE).filter((k) => RAW_STAGE[k] === i + 1),
  ];
}
const title = (id) => B[id]?.name || ITEMS[id]?.name || 'Заселение Лиры';
const category = (id) =>
  B[id] ? 'Здание' : RECIPES[id] ? 'Рецепт' : id === 'colony' ? 'Экспедиции' : 'Месторождение';
function description(id) {
  if (B[id]) return B[id].desc;
  if (id === 'colony')
    return 'Снабжайте колонию и ускоряйте производство. В каждом новом секторе вас ждут шесть экспедиций.';
  const r = RECIPES[id];
  if (r)
    return (
      B[r.building].name +
      ' · ' +
      Object.entries(r.input)
        .map(([k, n]) => ITEMS[k].name + ' × ' + n)
        .join(' + ')
    );
  return isFluid(id)
    ? 'Поставьте насос на источник и подведите трубу к цеху.'
    : 'Поставьте бур на жилу и направьте конвейер к цеху.';
}
function rewardIcon(ui, k) {
  return B[k]
    ? '<img alt="" src="' + ui.view.pictures[k] + '">'
    : k === 'colony'
      ? svg('earth', 52)
      : icon(k);
}
function display(ui) {
  const id = ui.project,
    i = ui.tier,
    s = ui.s,
    main = id === 'main',
    st = STAGES[i],
    t = TECH[id],
    live = tracked(s);
  const active = main ? live === 'main' && i === s.stage : live === id;
  const done = main ? i < s.stage : !!s.tech[id];
  const required = main ? [] : t.need.filter((k) => !s.tech[k]);
  const locked = i > s.stage || required.length > 0;
  return { id, i, s, main, st, t, active, done, required, locked };
}
function tabs(ui) {
  const { s, i } = display(ui);
  return (
    '<header class="ms-head">' +
    button('selectTier ' + i, svg('grid-2x2', 18) + 'Выбор цели', !ui.activeTab ? 'sel' : '') +
    button('activeGoal', svg('circle-check', 18) + 'Активная цель', ui.activeTab ? 'sel' : '') +
    button('chapter ' + i, svg('book-open', 18) + '<span>Журнал</span>', 'ms-book', 'aria-label="Журнал"') +
    '<span class="ms-chapter">Глава ' +
    number(Math.floor(i / 3)) +
    ' · ' +
    ACTS[Math.floor(i / 3)] +
    '</span>' +
    button('close', svg('x', 20), 'close', 'aria-label="Закрыть"') +
    '</header>' +
    '<nav class="ms-tiers" aria-label="Этапы">' +
    STAGES.map((st, k) => {
      const passed = k < s.stage || s.won,
        layout = k === i ? 'sel' : passed ? 'cleared' : k === s.stage ? 'current' : 'locked';
      return button(
        'selectTier ' + k,
        '<span>Этап</span><strong>' +
          number(k) +
          '</strong>' +
          (passed ? svg('check', 15) : k > s.stage ? svg('lock', 13) : '<i></i>'),
        layout,
        'title="' +
          st.name +
          '" aria-label="Этап ' +
          number(k) +
          ' · ' +
          st.name +
          '" aria-pressed="' +
          (k === i) +
          '"'
      );
    }).join('') +
    '</nav>'
  );
}
function options(ui) {
  const { s, i, id, st } = display(ui),
    live = tracked(s);
  return (
    '<nav class="ms-projects" aria-label="Цели этапа">' +
    projects(i)
      .map((k) => {
        const main = k === 'main',
          t = TECH[k],
          done = main ? i < s.stage : !!s.tech[k],
          locked = i > s.stage || (!main && t.need.some((n) => !s.tech[n]));
        const on = k === live && (main ? i === s.stage : true);
        const name = main ? st.name : t.name;
        const flag = done
          ? svg('circle-check', 17)
          : locked
            ? svg('lock', 15)
            : on
              ? '<i class="led"></i>'
              : '';
        return button(
          'project ' + k,
          '<small>' +
            (main ? 'Главная цель' : LANES[t.lane]) +
            '</small>' +
            (main ? emblem(i) : svg(laneArt[t.lane], 53)) +
            '<b>' +
            name +
            '</b><em>' +
            flag +
            '</em>',
          (k === id ? 'sel ' : '') + (done ? 'cleared' : locked ? 'locked' : ''),
          'aria-label="' + name + '" aria-pressed="' + (k === id) + '"'
        );
      })
      .join('') +
    '</nav>'
  );
}
function benefits(ui) {
  const { s, i, id, main, t } = display(ui);
  const loot = { ...stageReward(s, i), science: scienceGrant(i, s) };
  const next = STAGES[i + 1];
  return (
    '<section class="ms-benefit"><div class="ms-bar"><h3>' +
    (main ? 'Награды' : 'Эффект исследования') +
    '</h3>' +
    (main && next
      ? button(
          'selectTier ' + (i + 1),
          'Откроется этап ' + number(i + 1) + ' · ' + next.name + svg('chevron-right', 14)
        )
      : '') +
    '</div>' +
    (main ? '' : '<p class="ms-effect">' + t.desc + '</p>') +
    '<div class="ms-loot">' +
    rewards(i, id)
      .map((k) =>
        button(
          'showReward ' + k,
          rewardIcon(ui, k) +
            '<span>' +
            title(k) +
            '</span>' +
            (main
              ? '<em>' +
                svg(B[k] ? 'factory' : RECIPES[k] ? 'layers-3' : k === 'colony' ? 'earth' : 'pickaxe', 12) +
                '</em>'
              : ''),
          k === ui.reward ? 'sel' : '',
          'aria-pressed="' + (k === ui.reward) + '"'
        )
      )
      .join('') +
    '</div>' +
    (main
      ? '<div class="ms-grant"><span>За поставку</span>' +
        Object.entries(loot)
          .map(
            ([k, n]) => '<b title="' + (ITEMS[k]?.name || 'Очки науки') + '">' + icon(k) + '+' + n + '</b>'
          )
          .join('') +
        '</div>'
      : '') +
    '</section>'
  );
}
export function specimen(ui) {
  const k = ui.reward;
  return (
    '<div class="ms-model"><span>' +
    category(k) +
    '</span>' +
    (B[k]
      ? '<canvas id="turntable" aria-label="' + title(k) + '"></canvas>' + svg('rotate-cw', 17)
      : rewardIcon(ui, k)) +
    '</div>' +
    '<div class="ms-caption"><h3>' +
    title(k) +
    '</h3><p>' +
    description(k) +
    '</p>' +
    (B[k] && ui.s.stage >= B[k].stage
      ? button('tool ' + k, 'Построить' + svg('arrow-right', 14))
      : ITEMS[k]
        ? button(
            (RECIPES[k] ? 'recipe ' : 'atlas ') + k,
            (RECIPES[k] ? 'Открыть рецепт' : 'На карте') + svg('arrow-right', 14)
          )
        : '') +
    '</div>'
  );
}
function cost(ui) {
  const { st, i, id, main, done, s } = display(ui),
    bill = main ? st.need : projectCost(id);
  const reserve = main && i === s.stage && ui.activeTab;
  const hint = done
    ? 'Выполнено'
    : main && i === s.stage && s.pledged
      ? 'На складе и в резерве'
      : 'В наличии / нужно';
  return (
    '<section class="ms-cost"><div class="ms-bar"><h3>Стоимость</h3><span>' +
    hint +
    '</span></div><div class="ms-materials">' +
    Object.entries(bill)
      .map(([k, n]) => {
        const flow = main && st.flow?.[k];
        return (
          '<div data-price="' +
          k +
          '" data-price-max="' +
          n +
          '">' +
          button(
            k === 'science' ? 'openTech ' + id : 'recipe ' + k,
            icon(k) +
              '<span>' +
              (ITEMS[k]?.name || 'Очки науки') +
              '<strong><b></b> / ' +
              n +
              '</strong></span>',
            'ms-product',
            'title="' + (k === 'science' ? 'Сетка исследований' : 'Как изготовить') + '"'
          ) +
          '<progress max="' +
          n +
          '" value="0"></progress>' +
          (flow ? '<small class="ms-rate" data-quota="' + flow + '"></small>' : '') +
          (ui.activeTab ? '<small class="ms-missing"></small>' : '') +
          (reserve ? button('reserve ' + k, 'Внести', 'ms-reserve') : '') +
          '</div>'
        );
      })
      .join('') +
    '</div></section>'
  );
}
function controls(ui) {
  const { i, s, id, main, active, locked, done, required } = display(ui);
  let note = '',
    cta = '',
    extra = '';
  if (done) {
    note = 'Цель выполнена';
    cta = button('activeGoal', 'К активной цели', 'ms-primary');
  } else if (locked) {
    const next = required[0];
    note =
      i > s.stage
        ? 'Откроется после этапа ' + number(i - 1) + ' «' + STAGES[i - 1].name + '»'
        : 'Сначала изучите ' + required.map((k) => '«' + TECH[k].name + '»').join(' и ');
    cta = button(
      i > s.stage ? 'selectTier ' + s.stage : 'openPrereq ' + next,
      i > s.stage ? 'К текущему этапу' : 'К нужному исследованию',
      'ms-primary'
    );
  } else if (!active) {
    note = 'Цель появится на игровом поле';
    cta = button('track ' + id, svg('check', 21) + 'Выбрать цель', 'ms-primary');
  } else if (!ui.activeTab) {
    note = 'Цель уже отслеживается на игровом поле';
    cta = button('activeGoal', 'К активной цели ' + svg('arrow-right', 19), 'ms-primary');
  } else if (main) {
    note = STAGES[i].flow
      ? 'За 60 с нужны обе нормы новых изделий на складе.'
      : 'Можно внести груз частями. Резерв недоступен станкам.';
    extra =
      button('reserve', 'Внести всё', 'ms-alt', 'id="ms-all"') +
      (s.pledged
        ? button(
            'returnStock',
            svg('undo-2', 17) + 'Вернуть',
            'ms-alt',
            'title="Вернуть весь резерв на склад"'
          )
        : '');
    cta = button(
      'advance',
      svg(i === 6 || i === 14 ? 'rocket' : 'package', 19) + claimLabel(i),
      'ms-primary',
      'id="ms-claim"'
    );
  } else {
    note = 'Улучшение действует на все острова';
    extra = button('track main', 'К главной цели', 'ms-alt');
    cta = button('fund ' + id, svg('flask-conical', 18) + 'Изучить', 'ms-primary', 'id="ms-learn"');
  }
  return '<footer class="ms-bottom"><span>' + note + '</span>' + extra + cta + '</footer>';
}
function activeHeader(ui) {
  const { i, main, t, st } = display(ui);
  return (
    '<div class="ms-active">' +
    panorama(Math.floor(i / 3)) +
    '<div><small>' +
    svg('circle-check', 15) +
    'Этап ' +
    number(i) +
    ' · ' +
    (main ? st.name : LANES[t.lane]) +
    '</small><h2>' +
    (main ? TRANSMISSIONS[i][2] : t.name) +
    '</h2></div></div>'
  );
}
export function milestones(ui) {
  const { i, s, main, id, t, st } = display(ui);
  const guide = main
    ? i === 0 && Object.keys(s.buildings).length === 1
      ? 'Подайте железную и медную руду от буров в плавильни. Соедините выходы с базой.'
      : TRANSMISSIONS[i][3]
    : t.desc;
  const helper =
    main && i === s.stage && i === 1 && !s.buildings['-1,-1']
      ? button('chip', svg('hammer', 16) + 'Собрать у базы', '', 'id="ms-chip"')
      : main && (i === s.stage || i === s.stage + 1)
        ? button('bill ' + i, svg('chart-column', 16) + 'Расчёт линий')
        : main
          ? button('chapter ' + i, 'План этапа' + svg('chevron-right', 15))
          : button('openTech ' + id, 'Сетка исследований' + svg('network', 16));
  const content = ui.activeTab ? cost(ui) + benefits(ui) : benefits(ui) + cost(ui);
  return (
    tabs(ui) +
    (ui.activeTab ? '' : options(ui)) +
    '<div class="ms-scroll">' +
    (ui.activeTab ? activeHeader(ui) : '') +
    '<div class="ms-body"><div class="ms-left">' +
    content +
    '</div><aside class="ms-preview">' +
    specimen(ui) +
    '</aside></div>' +
    '<div class="ms-how"><span>' +
    svg('route', 17) +
    '</span><p>' +
    (main
      ? guide
      : 'Очки науки дают поставки и лаборатории. Главная цель «' + st.name + '» открывает следующий этап.') +
    '</p>' +
    helper +
    '</div></div>' +
    controls(ui)
  );
}
export function updateMilestone(ui) {
  const { i, s, id, main } = display(ui),
    current = main && s.stage === i;
  let free = false;
  const el = document.getElementById('modal');
  for (const cell of el.querySelectorAll('[data-price]')) {
    const k = cell.dataset.price,
      need = +cell.dataset.priceMax,
      count = available(s, k, current);
    const n = cell.querySelector('strong b');
    if (n.textContent !== String(count)) n.textContent = count;
    const progress = cell.querySelector('progress');
    if (progress.value !== Math.min(count, need)) progress.value = Math.min(count, need);
    cell.classList.toggle('enough', count >= need);
    const rate = cell.querySelector('.ms-rate');
    if (rate) {
      const f = flowCount(s, k),
        quota = +rate.dataset.quota,
        label = f + ' / ' + quota + ' за 60 с';
      if (rate.textContent !== label) rate.textContent = label;
      rate.classList.toggle('good', f >= quota);
    }
    const missing = cell.querySelector('.ms-missing');
    if (missing) {
      const label = count >= need ? 'Собрано' : 'Не хватает ' + (need - count);
      if (missing.textContent !== label) missing.textContent = label;
    }
    const reserve = cell.querySelector('.ms-reserve');
    if (reserve) {
      const paid = s.pledged?.[k] || 0,
        amount = Math.min(need - paid, s.stock[k]);
      const label = paid
        ? 'Внесено ' + paid + (amount ? ' · +' + amount : '')
        : amount
          ? 'Внести ' + amount
          : 'Внести';
      if (reserve.textContent !== label) reserve.textContent = label;
      reserve.disabled = !amount;
      if (amount) free = true;
    }
  }
  const disable = (q, v) => {
    const e = el.querySelector(q);
    if (e) e.disabled = !!v;
  };
  disable('#ms-claim', !meetsStage(s));
  disable('#ms-all', !free);
  disable('#ms-learn', !main && canLearn(s, id));
  if (el.querySelector('#ms-chip')) disable('#ms-chip', check(s, starterChip, 'chip'));
}
