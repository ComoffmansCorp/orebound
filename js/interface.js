import { projectCost, tracked, available } from './milestones.js';
import { colony } from './colony.js';
import { claimLabel, tip } from './campaign.js';
import { journal, ending } from './journal.js';
import { atlas } from './atlas.js';
import { regionAt } from './world.js';
import { TECH, LANES, canLearn } from './research.js';
import { icon, partIcon } from './items.js';
import { svg } from './glyphs.js';
import {
  ITEMS,
  PARTS,
  STAGES,
  BUILDINGS as B,
  RECIPES,
  recipeTime,
  draw,
  generation,
  labRate,
  MANUAL_LIMIT,
  MANUAL,
  availableRecipes,
  PART_PALETTE,
  PART_COLORS,
  order,
  power,
  status,
  progress,
  enabled,
  tunnelPeer,
  tunnelEntry,
  RAW_STAGE,
  isLocal,
  isFluid,
  meetsStage,
  stageCount,
  flowCount,
} from './sim.js';
import { fixed, design, costOf, oreFor, check, starterChip } from './plans.js';

export const $ = (id) => document.getElementById(id);
export const item = (id) => (PARTS[id] ? partIcon(PARTS[id]) : icon(id));
export const num = (n) => String(n).padStart(2, '0');
const counted = (id, title = '') =>
  `<span class="amount" title="${title || ITEMS[id].name}">${item(id)}<b data-stock="${id}"></b></span>`;
const text = (id, t) => {
  const el = $(id);
  if (el && el.textContent !== String(t)) el.textContent = t;
};
const compact = (n) => (n < 10000 ? n : n < 1e6 ? (n / 1000).toFixed(1) + 'k' : (n / 1e6).toFixed(1) + 'M');
export const amounts = (o) =>
  Object.entries(o)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `<span class="amount" title="${ITEMS[id]?.name || 'Наука'}">${item(id)}${n}</span>`)
    .join('');
const arrow = (d) =>
  `<span class="arrow" style="--angle:${[26, 136, 206, 316][d]}deg">${svg('arrow-right', 21)}</span>`;
const buttons = [
  ['atlas', 'map', 'Карта архипелага', 'M'],
  ['inventory', 'boxes', 'Склад', 'I'],
  ['orders', 'shapes', 'Заказы', 'O'],
  ['tech', 'flask-conical', 'Исследования', 'T'],
  ['rates', 'chart-column', 'Производство', 'P'],
  ['help', 'book-open', 'Справочник', '?'],
];
const keys = ['belt', 'miner', 'smelter', 'solar', 'assembler', 'splitter', 'loader', 'bridge', 'depot'];
export const slots = keys;
const groups = [
  ['Добыча и энергия', ['miner', 'smelter', 'solar', 'reactor']],
  ['Логистика', ['belt', 'splitter', 'loader', 'depot', 'bridge', 'sorter', 'tunnel']],
  ['Производство', ['assembler', 'processor', 'lab', 'launchpad']],
  ['Промышленность', ['pump', 'pipe', 'kiln', 'foundry', 'refinery', 'chemical', 'matrix', 'dock']],
  ['Фигурные детали', ['cutter', 'turner', 'painter']],
];
const span = (t, cls = '') => `<span class="${cls}">${t}</span>`;
const btn = (a, t, c = '', extra = '') => `<button data-act="${a}" class="${c}" ${extra}>${t}</button>`;
const close = btn('close', svg('x', 20), 'close', 'aria-label="Закрыть"');
const sub = (t) => `<h3 class="subhead">${t}</h3>`;
const row = (a, b) => `<div class="row"><span>${a}</span><b>${b}</b></div>`;
const bar = (id) => `<span class="track"><i id="${id}"></i></span>`;
const req = (id, n, f) =>
  btn(
    id === 'science' ? 'activeGoal' : 'recipe ' + id,
    `${item(id)}<span>${ITEMS[id]?.name || 'Наука'}</span><b><span class="bright"></span> <span>/ ${n}</span></b>${bar('bar-' + id)}${f ? '<small class="flow-target">За 60 с <span><b data-flow="' + id + '" data-limit="' + f + '"></b> / ' + f + '</span></small>' : ''}`,
    'req',
    `data-goal="${id}" data-max="${n}"`
  );
const powerText = (b) => (b.generation ? '+' + b.generation + ' МВт' : b.power ? b.power + ' МВт' : '');
const note = (t) => `<div class="note">${svg('lightbulb', 17)}<span>${t}</span></div>`;
const actionable = (t) => `<div class="actions">${t}</div>`;
const tabs = (left, right, selected) =>
  `<div class="tabs">${btn('panel ' + left[0], left[1], selected === left[0] ? 'sel' : '')}${btn('panel ' + right[0], right[1], selected === right[0] ? 'sel' : '')}</div>`;
const prepTitle = (title, glyph) => `<div class="panel-top">${svg(glyph, 22)}<h2>${title}</h2>${close}</div>`;
const buildTabs = (k) => tabs(['all', 'Здания'], ['plans', 'Чертежи'], k);
const statTabs = (k) => tabs(['inventory', 'Склад'], ['rates', 'Производство'], k);
const recipeLine = (id, s) =>
  `<div class="flow">${amounts(RECIPES[id].input)}${svg('arrow-right', 16)}${item(id)}<span>${s ? +recipeTime(s, id).toFixed(2) : RECIPES[id].time} с</span></div>`;
export const formatted = (t) =>
  Math.floor(t / 3600) + ':' + num(Math.floor(t / 60) % 60) + ':' + num(Math.floor(t) % 60);

export function initHUD() {
  $('resources').innerHTML =
    ['plate', 'wire', 'chip']
      .map((id) =>
        btn(
          'panel inventory',
          item(id) + `<span data-stock="${id}"></span>`,
          '',
          `data-tip="${ITEMS[id].name} · Склад" aria-label="${ITEMS[id].name}"`
        )
      )
      .join('') +
    btn(
      'panel rates',
      item('power') + '<span id="draw"></span><small id="capacity"></small>',
      'electric',
      'data-tip="Нагрузка на сеть · МВт" aria-label="Энергосеть"'
    );
  $('speed').innerHTML =
    btn('speed 0', svg('pause', 18), '', 'data-tip="Пауза · Пробел" aria-label="Пауза"') +
    [1, 2, 4].map((n) => btn('speed ' + n, n + '×', '', 'data-tip="Скорость ×' + n + '"')).join('');
  $('options').innerHTML = svg('settings', 23);
  $('radar').querySelector('[data-act=home]').innerHTML = svg('locate-fixed', 17);
  $('shortcuts').innerHTML = buttons
    .map(([p, i, t, k]) =>
      btn(
        'panel ' + p,
        svg(i, 22) + (p === 'tech' ? '<small id="techPoints"></small>' : ''),
        'metal',
        `aria-label="${t}" data-tip="${t} · ${k}"`
      )
    )
    .join('');
  $('camera').innerHTML =
    btn(
      'undo',
      svg('undo-2', 19),
      'metal square utility',
      'data-tip="Отменить стройку · Z" aria-label="Отменить стройку"'
    ) +
    btn(
      'tool copy',
      svg('scan', 20),
      'metal square utility',
      'data-tip="Копировать участок · C" aria-label="Копировать участок"'
    ) +
    btn(
      'tour',
      svg('orbit', 21),
      'metal square orbit',
      'data-tip="Обзор фабрики · F" aria-label="Обзор фабрики"'
    ) +
    btn('grid', svg('grid-3x3', 20), 'metal square', 'data-tip="Сетка · G" aria-label="Сетка"') +
    btn('home', svg('locate-fixed', 21), 'metal square', 'aria-label="К базе" data-tip="К базе · H"') +
    '<div class="metal zoom">' +
    btn('zoom 1', svg('plus', 17), '', 'aria-label="Приблизить"') +
    '<span id="zoom">100%</span>' +
    btn('zoom -1', svg('minus', 17), '', 'aria-label="Отдалить"') +
    '</div>';
}
export function renderTools(ui) {
  const { s, tool, view, panel } = ui;
  const list = keys.slice(0, 6);
  if (tool && B[tool] && !list.includes(tool)) list[5] = tool;
  $('tools').innerHTML =
    list
      .map((type) => {
        const b = B[type],
          hot = keys.indexOf(type) + 1;
        return btn(
          'tool ' + type,
          `${hot ? '<kbd>' + hot + '</kbd>' : ''}${b.stage > s.stage ? span(svg('lock-keyhole', 14), 'lock-flag') : ''}<img src="${view.pictures[type]}" alt="">${b.name}`,
          'tool ' + (type === tool ? 'chosen ' : '') + (b.stage > s.stage ? 'locked' : ''),
          `data-machine="${type}" aria-label="${b.name}"`
        );
      })
      .join('') +
    btn(
      'panel all',
      '<kbd>B</kbd>' + span(svg('grid-2x2', 29), 'bigglyph') + 'Ещё',
      'tool ' + (['all', 'plans'].includes(panel) ? 'chosen' : ''),
      'data-tip="Все здания и чертежи · B"'
    ) +
    '<span class="tool-divider"></span>' +
    btn(
      'tool remove',
      '<kbd>X</kbd>' + span(svg('trash-2', 27), 'bigglyph') + 'Снос',
      'tool danger ' + (tool === 'remove' ? 'chosen' : ''),
      'data-tip="Разобрать и вернуть материалы · X"'
    );
  buildInfo(ui);
}
export function buildInfo(ui) {
  const { tool, plan, dir, s } = ui;
  const el = $('buildinfo');
  el.hidden = !tool && !plan;
  if (el.hidden) return;
  const b = B[tool];
  if (tool === 'copy') {
    el.innerHTML =
      '<b>Копирование</b>' +
      span(ui.anchor ? 'Укажите второй угол' : 'Выберите первый угол') +
      btn('close', svg('x', 16));
    return;
  }
  const removable = tool === 'remove';
  let name =
    plan === 'custom' ? 'Копия · ' + ui.clip.length : plan ? ITEMS[plan].name : removable ? 'Снос' : b.name;
  el.innerHTML =
    `<b>${name}</b>` +
    (removable
      ? span('Возврат 100%', 'good')
      : `<div class="amounts">${amounts(plan ? costOf(plan === 'custom' ? ui.clip : design(plan, s.stage)) : b.cost)}</div>`) +
    (removable || fixed.includes(tool)
      ? ''
      : arrow(dir) + btn('rotate', svg('rotate-cw', 16) + ' R', '', 'aria-label="Повернуть"')) +
    (['belt', 'pipe'].includes(tool) ? span('Ведите по клеткам', 'build-help') : '') +
    btn('close', svg('x', 16), '', 'aria-label="Отменить"');
}

export function objective(s) {
  const id = tracked(s),
    main = id === 'main',
    tech = TECH[id],
    st = STAGES[s.stage],
    next = STAGES[s.stage + 1];
  const title = main ? (s.won ? 'Повторный запуск' : st.name) : tech.name;
  const requirements = main ? st.need : projectCost(id);
  const number = main ? s.stage : tech.stage;
  const caption = main
    ? s.won
      ? 'Свободная игра'
      : 'Этап ' + num(number + 1) + ' / ' + num(STAGES.length)
    : 'Исследование · ' + num(number + 1);
  const buttonTitle =
    svg(main ? ([6, 14].includes(number) ? 'rocket' : 'package') : 'flask-conical', 17) +
    (main ? claimLabel(number) : 'Изучить');
  $('objective').innerHTML =
    btn(
      'activeGoal',
      '<span class="eyebrow">' +
        svg(main ? 'layers-3' : 'flask-conical', 16) +
        caption +
        '</span><strong>' +
        title +
        '</strong><span class="end">' +
        svg('chevron-right', 18) +
        '</span>',
      'object-head',
      'aria-label="Активная цель"'
    ) +
    '<div id="requirements">' +
    Object.entries(requirements)
      .map(([k, n]) => req(k, n, main && st.flow?.[k]))
      .join('') +
    btn(main ? 'advance' : 'fund ' + id, buttonTitle, 'primary', 'id="claim" hidden') +
    '</div>' +
    btn('activeGoal', svg('route', 15) + '<span id="nextAction"></span>', 'action-tip') +
    (!main
      ? btn('selectTier ' + s.stage, svg('layers-3', 14) + 'Главная · ' + st.name, 'onward lyra')
      : s.won
        ? btn('colony', svg('earth', 16) + 'Лира · ' + colony(s).name, 'onward lyra')
        : next
          ? btn(
              'selectTier ' + (s.stage + 1),
              '<small>Далее · ' +
                num(s.stage + 2) +
                '</small><span>' +
                amounts(next.need) +
                '</span>' +
                svg('chevron-right', 14),
              'onward'
            )
          : '') +
    '<div class="goal-links">' +
    btn('goals', svg('grid-2x2', 16) + 'Цели развития<kbd>U</kbd>', 'open-journal') +
    btn(
      'chapter',
      svg('book-open', 17),
      'hud-story',
      'data-tip="Журнал экспедиции · J" aria-label="Журнал экспедиции"'
    ) +
    '</div>';
}
export function refresh(ui) {
  const { s, view, panel, selection, speed } = ui,
    p = power(s);
  const id = tracked(s),
    main = id === 'main';
  document.querySelectorAll('[data-stock]').forEach((el) => {
    const n = compact(s.stock[el.dataset.stock]);
    if (el.textContent !== String(n)) el.textContent = n;
  });
  document.querySelectorAll('[data-goal]').forEach((el) => {
    const count = available(s, el.dataset.goal, main);
    const n = Math.min(1, count / +el.dataset.max);
    const track = el.querySelector('.track');
    const display = el.querySelector('.bright');
    if (display.textContent !== String(compact(count))) display.textContent = compact(count);
    track.classList.toggle('done', n >= 1);
    track.firstChild.style.width = n * 100 + '%';
  });
  text('nextAction', main ? tip(s, p) : TECH[id].desc);
  text('region', 'Карта · ' + num(regionAt(view.target.x, view.target.z) + 1) + ' · M');
  document.querySelectorAll('[data-flow]').forEach((el) => {
    const n = flowCount(s, el.dataset.flow);
    el.classList.toggle('good', n >= +el.dataset.limit);
    if (el.textContent !== String(n)) el.textContent = n;
  });
  text('draw', compact(p.used));
  text('capacity', '/ ' + compact(p.total) + ' МВт');
  text('zoom', Math.round(view.zoom * 100) + '%');
  $('draw').classList.toggle('bad', p.used > p.total);
  $('speed')
    .querySelectorAll('button')
    .forEach((el, i) => el.classList.toggle('on', [0, 1, 2, 4][i] === speed));
  $('shortcuts')
    .querySelectorAll('button')
    .forEach((el, i) => {
      const id = buttons[i][0];
      el.classList.toggle('lit', id === panel);
      el.classList.toggle(
        'notice',
        (id === 'rates' && p.used > p.total) ||
          (id === 'orders' && s.stage > 0 && s.stock[order(s).item] >= order(s).count)
      );
    });
  text('techPoints', compact(Math.floor(s.science)));
  if ($('pasteBtn')) $('pasteBtn').disabled = !ui.clip?.length;
  const done = main ? meetsStage(s) : !canLearn(s, id);
  $('claim').hidden = !done;
  $('nextAction').parentElement.hidden = done;
  if ($('quickChip')) $('quickChip').disabled = !!check(s, starterChip, 'chip');

  text('duration', formatted(s.t));
  document.querySelectorAll('[data-manual]').forEach((el) => {
    el.disabled = stageCount(s, el.dataset.manual) >= MANUAL_LIMIT[el.dataset.manual];
  });

  if ($('deliverOrder')) $('deliverOrder').disabled = s.stage < 1 || s.stock[order(s).item] < order(s).count;
  if (panel === 'inspect') {
    const b = s.buildings[selection];
    if (!b) return;
    const label = status(s, b);
    text('nominal', (enabled(s, b) ? (generation(s, b) ? '+' + generation(s, b) : draw(s, b)) : 0) + ' МВт');
    text('operation', label);
    text('workPercent', Math.round(progress(s, b) * 100) + '%');
    const el = $('operating');
    if (el) el.style.width = Math.round(progress(s, b) * 100) + '%';
    if ($('contents')) {
      const data = { ...b.input, ...b.output };
      for (const q of b.lanes || []) data[q.item] = (data[q.item] || 0) + 1;
      const str = JSON.stringify(data);
      if ($('contents').dataset.value !== str) {
        $('contents').dataset.value = str;
        $('contents').innerHTML = amounts(data) || 'Пусто';
      }
    }
  }
  if (panel === 'rates') {
    text('statDraw', p.used + ' МВт');
    text('statSupply', p.total + ' МВт');
    $('statWarning').hidden = p.used <= p.total;
    const stuck = (ui.stalls || []).filter(([k]) => s.buildings[k]);
    const alerts = stuck
      .slice(0, 8)
      .map(([k, reason]) =>
        btn(
          'locate ' + k,
          svg('crosshair', 16) +
            B[s.buildings[k].type].name +
            '<span>' +
            reason +
            '</span>' +
            svg('chevron-right', 13),
          'listitem'
        )
      )
      .join('');
    const content = alerts || '<p class="good">Длительных простоев нет</p>';
    if ($('stalls').dataset.markup !== content) {
      $('stalls').dataset.markup = content;
      $('stalls').innerHTML = content;
    }
    text('eff', Math.min(100, Math.floor((p.total / Math.max(1, p.used)) * 100)) + '%');
    for (let id of Object.keys(ITEMS)) {
      text('made-' + id, s.crafted[id]);
      text('sent-' + id, s.delivered[id]);
      text('rate-' + id, ui.rate[id] || '—');
    }
  }
}
function inspect(ui, b) {
  const { s, view } = ui,
    def = B[b.type];
  let out = `<div class="inspect"><img src="${view.pictures[b.type]}" alt=""><div><h2>${def.name}</h2><p><i class="led"></i><span id="operation"></span></p></div></div><p>${def.desc}</p>`;
  if (b.type === 'tunnel') {
    const peer = tunnelPeer(s, b);
    out += peer
      ? row(
          tunnelEntry(s, b) ? 'Вход в туннель' : 'Выход из туннеля',
          'Длина ' + (Math.abs(peer.x - b.x) + Math.abs(peer.z - b.z) - 1) + ' кл.'
        )
      : note('Поставьте второй туннель в том же направлении. Оставьте между ними от 1 до 6 клеток.');
  }
  if (['pump', 'miner'].includes(b.type)) out += deposit(s.ores[ui.selection]);
  if (!['solar', 'reactor', 'hub', 'depot'].includes(b.type)) {
    out +=
      row('Прогресс', '<span id="workPercent"></span>') +
      bar('operating') +
      row('Внутри', '<span id="contents" class="amounts"></span>');
  }
  if (powerText(def)) out += row(def.generation ? 'Выработка' : 'Потребление', '<span id="nominal"></span>');
  if (b.type === 'lab') out += row('Очки науки за минуту', labRate(s) * 60);
  if (!fixed.includes(b.type))
    out += row(
      'Направление выхода',
      arrow(b.dir) + btn('rotate', svg('rotate-cw', 15) + ' Повернуть', 'keybutton')
    );
  const opts = availableRecipes(s, b);
  if (opts.length) {
    out += sub(
      b.type === 'sorter'
        ? 'Прямо по ленте'
        : b.type === 'loader'
          ? 'Выгружать со склада'
          : b.type === 'painter'
            ? 'Цвет покрытия'
            : 'Рецепт'
    );
    if (b.type === 'smelter') opts.unshift(null);
    out +=
      '<div class="choices">' +
      opts
        .map((id) => {
          let display = id
            ? id.startsWith('paint')
              ? `<i class="swatch" style="background:${PART_PALETTE[+id.at(-1)]}"></i>${PART_COLORS[+id.at(-1)]}`
              : item(id) + ITEMS[id].name
            : svg('sparkles', 19) + 'Автовыбор';
          const selected = b.recipe === id;
          return btn('set ' + id, display + (selected ? svg('check', 16) : ''), selected ? 'sel' : '');
        })
        .join('') +
      '</div>';
    if (RECIPES[b.recipe] && !['loader', 'sorter'].includes(b.type)) out += recipeLine(b.recipe, s);
  }
  if (b.type === 'hub')
    out +=
      btn('goals', svg('layers-3') + 'Цели развития', 'primary wide') +
      btn('panel inventory', svg('boxes') + 'Открыть склад', 'primary wide');
  if (b.type === 'lab') out += btn('panel tech', svg('flask-conical') + 'Исследования', 'primary wide');
  out += automation(s, b);
  if (b.type !== 'hub')
    out +=
      sub('Разборка') +
      btn('demolish', svg('trash-2', 16) + 'Вернуть ' + amounts(def.cost), 'danger keybutton wide');
  return out;
}
function deposit(id) {
  return `<div class="ore-card">${item(id)}<div><b>${ITEMS[id].name}</b><span>${svg('infinity', 19)} Бесконечная жила</span></div></div>`;
}
function automation(s, b) {
  if (b.type === 'hub') return '';
  const rule = b.rule || {
    item: b.type === 'miner' ? s.ores[b.x + ',' + b.z] : ITEMS[b.recipe] ? b.recipe : 'plate',
    mode: 'below',
    count: 50,
  };
  const items = Object.keys(ITEMS).filter(
    (id) => !isLocal(id) && (!PARTS[id] || id === rule.item || s.stock[id] > 0 || order(s).item === id)
  );
  const options = items
    .map((id) => `<option value="${id}" ${rule.item === id ? 'selected' : ''}>${ITEMS[id].name}</option>`)
    .join('');
  return (
    sub('Автоматика') +
    btn(
      'powerUnit',
      svg(b.paused ? 'play' : 'pause', 15) + (b.paused ? 'Включить' : 'Остановить'),
      'wide keybutton'
    ) +
    `<div class="rules"><b>${b.rule ? 'Работает по условию' : 'Условие запуска'}</b>
      <p>Включать, пока запас на складе</p>
      <select aria-label="Ресурс для условия" id="ruleItem">${options}</select>
      <div class="actions"><select id="ruleMode" aria-label="Сравнение"><option value="below">меньше</option><option value="above" ${rule.mode === 'above' ? 'selected' : ''}>больше</option></select>
      <input id="ruleCount" aria-label="Порог" type="number" step="1" min="0" max="999999" value="${rule.count}"></div>
      ${actionable(btn('applyRule', 'Применить', 'keybutton') + (b.rule ? btn('clearRule', 'Сбросить', 'keybutton') : ''))}</div>`
  );
}
const planButton = (id, stage) =>
  btn(
    'plan ' + id,
    svg('layers-3', 18) + 'Взять чертёж',
    'primary wide',
    stage < (RECIPES[id]?.stage ?? 1) ? 'disabled' : ''
  );
function quickChip(s) {
  if (s.stage !== 1 || s.buildings['-1,-1']?.recipe === 'chip') return '';
  const err = check(s, starterChip, 'chip');
  return (
    '<div class="primer"><h3>Первая линия микросхем</h3><p>Два выгрузчика подадут пластины и провод. Сборщик отправит микросхемы прямо на базу.</p><div class="amounts">' +
    amounts(costOf(starterChip)) +
    '</div>' +
    btn('chip', svg('hammer', 16) + 'Собрать у базы', 'primary wide', 'id="quickChip"') +
    (err ? '<p>' + err + '. Можно разместить чертёж вручную.</p>' : '') +
    '</div>'
  );
}
function planNote(id, stage) {
  const local = Object.keys(RECIPES[id]?.input || {}).filter(isLocal);
  if (local.length)
    return (
      'Чертёж ставит цех и приёмник. Подведите сырьё к свободным сторонам вручную. ' +
      local.map((k) => ITEMS[k].name + ' — ' + (isFluid(k) ? 'насос и труба' : 'бур и лента')).join('. ') +
      '.'
    );
  return (
    (oreFor[id]
      ? 'Поставьте бур на залежь «' + ITEMS[oreFor[id]].name + '». '
      : 'Выгрузчики берут сырьё с общего склада. ') +
    (stage >= 2
      ? 'Приёмник в конце линии вернёт продукцию на склад.'
      : 'Соедините выход с базой напрямую или лентой.')
  );
}
function resource(s, id) {
  const locked = RAW_STAGE[id] > s.stage;
  return (
    deposit(id) +
    note(
      isLocal(id)
        ? 'Доставляйте сырьё прямо в цех по ' +
            (isFluid(id) ? 'трубе.' : 'ленте.') +
            ' На общем складе оно не хранится.'
        : 'Запас не уменьшается. Можно поставить несколько буров на одну жилу.'
    ) +
    (locked
      ? note('Добыча откроется на этапе ' + (RAW_STAGE[id] + 1) + '.')
      : isFluid(id)
        ? btn('tool pump', 'Поставить насос', 'primary wide') +
          btn('tool pipe', 'Проложить трубу', 'keybutton wide')
        : btn('tool miner', 'Поставить бур', 'primary wide')) +
    btn('atlas ' + id, svg('map', 17) + 'Найти месторождения', 'keybutton wide')
  );
}
function production(ui, id) {
  const { s } = ui,
    part = PARTS[id],
    r = RECIPES[id];
  let html =
    `<div class="part-large">${item(id)}<h2>${ITEMS[id].name}</h2></div>` + row('На складе', counted(id));
  if (!r && !part) return resource(s, id);
  if (part) return html + btn('panel orders', 'Открыть заказы', 'primary wide');
  html += sub('Производство') + recipeLine(id, s) + row('Здание', B[r.building].name);
  html +=
    sub('Материалы для одной единицы') +
    Object.entries(r.input)
      .map(([k, n]) =>
        btn(
          'recipe ' + k,
          item(k) +
            ITEMS[k].name +
            ' × ' +
            n +
            (isLocal(k) ? '<span>Локально</span>' : '<span>В наличии <b data-stock="' + k + '"></b></span>') +
            svg('chevron-right', 15),
          'listitem'
        )
      )
      .join('');
  if (s.stage < r.stage)
    return html + note('Откроется на этапе ' + (r.stage + 1) + ' «' + STAGES[r.stage].name + '».');
  html +=
    sub('Состав линии') +
    design(id, s.stage)
      .map((b) => row(B[b.type].name, b.recipe ? ITEMS[b.recipe].name : ''))
      .join('');
  return (
    html +
    note(planNote(id, s.stage)) +
    row('Строительство', amounts(costOf(design(id, s.stage)))) +
    planButton(id, s.stage) +
    (id === 'chip' ? quickChip(s) : '')
  );
}
function listBuildings(ui) {
  return (
    buildTabs('all') +
    groups
      .map(
        ([group, types]) =>
          sub(group) +
          '<div class="catalog">' +
          types
            .map((id) => {
              const b = B[id],
                locked = b.stage > ui.s.stage;
              return btn(
                'tool ' + id,
                `<img src="${ui.view.pictures[id]}" alt=""><span><b>${b.name}</b><small>${locked ? 'Этап ' + (b.stage + 1) : amounts(b.cost)}</small></span>${locked ? svg('lock', 14) : ''}`,
                locked ? 'locked' : '',
                `data-machine="${id}"`
              );
            })
            .join('') +
          '</div>'
      )
      .join('')
  );
}
function listPlans(s) {
  return (
    buildTabs('plans') +
    actionable(
      btn('tool copy', svg('scan', 16) + 'Копировать', 'keybutton') +
        btn('paste', svg('layers-3', 16) + 'Вставить', 'keybutton', 'id="pasteBtn"')
    ) +
    note('Чертёж ставит всю линию сразу. Поверните её клавишей R.') +
    quickChip(s) +
    Object.entries(RECIPES)
      .filter(([id]) => !PARTS[id])
      .map(([id, r]) =>
        btn(
          'recipe ' + id,
          item(id) +
            `<b>${ITEMS[id].name}</b><span>${s.stage >= r.stage ? B[r.building].name : 'Этап ' + (r.stage + 1)}</span>` +
            svg('chevron-right', 15),
          'listitem'
        )
      )
      .join('') +
    btn('panel orders', svg('shapes') + 'Детали по заказу', 'keybutton wide')
  );
}
function inventory(s) {
  const ids = Object.keys(ITEMS).filter(
    (id) => !isLocal(id) && ((!PARTS[id] && !(RECIPES[id]?.stage > s.stage)) || s.stock[id])
  );
  return (
    statTabs('inventory') +
    sub('Запасы') +
    '<div class="stock">' +
    ids
      .map((id) => btn('recipe ' + id, item(id) + span(ITEMS[id].name) + '<b data-stock="' + id + '"></b>'))
      .join('') +
    '</div>' +
    sub('Ручная сборка') +
    '<p>Если закончились материалы, соберите их по одному до указанного запаса.</p><div class="manual">' +
    MANUAL.map((id) =>
      btn(
        'craft ' + id,
        item(id) + ' +1 ' + span('/ ' + MANUAL_LIMIT[id]),
        'keybutton',
        `data-manual="${id}"`
      )
    ).join('') +
    '</div>'
  );
}
function rates(s) {
  return (
    statTabs('rates') +
    sub('Электросеть') +
    row('Потребление', '<span id="statDraw"></span>') +
    row('Выработка', '<span id="statSupply"></span>') +
    row('Скорость станков', '<span id="eff"></span>') +
    '<div id="statWarning">' +
    note('Сеть перегружена. Добавьте солнечные панели или реактор.') +
    '</div>' +
    sub('Простои') +
    '<div id="stalls"></div>' +
    sub('Выпуск и поставки') +
    '<div class="stats"><small>Предмет</small><small>За мин</small><small>Всего</small><small>На базу</small>' +
    Object.keys(ITEMS)
      .filter(
        (id) =>
          (!PARTS[id] && (RECIPES[id]?.stage ?? RAW_STAGE[id] ?? 0) <= s.stage) ||
          s.crafted[id] ||
          s.delivered[id]
      )
      .map(
        (id) =>
          `<span>${item(id)}${ITEMS[id].name}</span><span id="rate-${id}"></span><span id="made-${id}"></span><span id="sent-${id}"></span>`
      )
      .join('') +
    '</div><p>Темп выпуска за последнюю минуту игрового времени. Поставки включают возврат грузов через приёмники.</p>' +
    row('Время работы', '<span id="duration"></span>') +
    row('Запусков', s.launches) +
    row('Заказов', s.orders)
  );
}
const arts = [
  ['gear', 'smelter', 'assembler', 'miner', 'processor', 'iron', 'chip'],
  ['belt', 'depot', 'splitter', 'loader', 'bridge', 'cutter', 'launchpad'],
  ['solar', 'battery', 'wire', 'glass', 'reactor', 'core', 'power'],
  ['science', 'plate', 'lens', 'painter', 'quartz', 'lab', 'rocket'],
];
const extendedArt = [
  ['kiln', 'refinery', 'chemical', 'foundry', 'matrix', 'ingot', 'dock', 'ark'],
  ['pump', 'pipe', 'belt', 'miner', 'loader', 'oil', 'titanium', 'tunnel'],
  ['battery', 'solar', 'acid', 'alloy', 'reactor', 'wafer', 'core', 'cell'],
  ['lens', 'coke', 'glass', 'lab', 'optics', 'quantum', 'computer', 'science'],
];
const tints = ['#ffc452', '#62caff', '#64e9bb', '#c397ff'];
function techTree(ui) {
  const { s, view } = ui,
    later = TECH[ui.node].stage >= 7,
    start = later ? 7 : 0,
    count = later ? 8 : 7,
    all = Object.keys(TECH),
    ids = all.filter((k) => TECH[k].stage >= 7 === later);
  const selected = ui.node,
    t = TECH[selected],
    done = s.tech?.[selected];
  const art = (n) => {
    const a = later ? extendedArt[n.lane][n.stage - 7] : arts[n.lane][n.stage];
    return view.pictures[a] ? `<img src="${view.pictures[a]}" alt="">` : item(a);
  };
  const accent = (l) => '--tint:' + tints[l];
  const x = (n) => ((n.stage - start + 0.5) * 100) / count,
    y = (n) => 12.5 + n.lane * 25;
  const wires = ids
    .map((id) => {
      const n = TECH[id];
      return n.need
        .map((prior) => {
          const a = TECH[prior],
            middle = (x(a) + x(n)) * 5;
          const col = s.tech?.[prior] ? tints[a.lane] : id === selected ? '#99afc4' : '#45586a';
          return `<path d="M${x(a) * 10} ${y(a) * 4} H${middle - 7} Q${middle} ${y(a) * 4} ${middle} ${y(a) * 4 + (n.lane - a.lane) * 7} V${y(n) * 4 - (n.lane - a.lane) * 7} Q${middle} ${y(n) * 4} ${middle + 7} ${y(n) * 4} H${x(n) * 10}" stroke="${col}" stroke-width="${id === selected ? 2.8 : 1.75}"/>`;
        })
        .join('');
    })
    .join('');
  const nodes = ids
    .map((id) => {
      const n = TECH[id],
        learned = !!s.tech?.[id],
        locked = s.stage < n.stage || n.need.some((prior) => !s.tech?.[prior]);
      const cls =
        'tech-node ' + (learned ? 'learned' : locked ? 'off' : 'open') + (id === selected ? ' selected' : '');
      const badge = learned ? svg('check', 15) : locked ? svg('lock', 13) : item('science') + n.price;
      return btn(
        'node ' + id,
        art(n) + '<b>' + n.name + '</b><small>' + badge + '</small>',
        cls,
        `style="left:${x(n)}%;top:${y(n)}%;${accent(n.lane)}" aria-label="${n.name}"`
      );
    })
    .join('');
  const prereqs = t.need
    .map((id) =>
      btn(
        'node ' + id,
        svg(s.tech?.[id] ? 'circle-check' : 'lock', 13) + TECH[id].name,
        s.tech?.[id] ? 'good' : ''
      )
    )
    .join('');
  const err = canLearn(s, selected);
  const rowNames = LANES.map((l, i) => `<span style="${accent(i)}"><i></i>${l}</span>`).join('');
  const headings = STAGES.slice(start, start + count)
    .map((st, j) => {
      const i = start + j;
      return `<span class="${i === s.stage ? 'active' : i < s.stage ? 'past' : ''}" title="${st.name}">${i > s.stage ? svg('lock', 12) : i < s.stage ? svg('check', 13) : svg('layers-3', 15)} Этап ${num(i + 1)}</span>`;
    })
    .join('');
  return `<div class="panel-top">${svg('flask-conical', 23)}<h2>Исследования</h2><span class="learned-count">${all.filter((id) => s.tech?.[id]).length} / ${all.length} изучено</span><b class="point-count">${item('science')} ${Math.floor(s.science)} <small>очков науки</small></b>${close}</div>
    <div class="tree-page">${btn('gridPage early', 'База · 01–07', later ? '' : 'chosen')}${btn('gridPage late', 'Архипелаг · 08–15', later ? 'chosen' : '')}</div>
    <div class="tree-scroll"><div class="tree-area ${later ? 'advanced' : ''}"><div class="columns">${headings}</div><div class="lanes">${rowNames}</div><div class="tech-grid"><svg class="links" viewBox="0 0 1000 400" fill="none" preserveAspectRatio="none">${wires}</svg>${nodes}</div></div></div>
    <div class="detail" style="${accent(t.lane)}"><div class="big-art">${art(t)}</div>
      <div class="tech-copy"><div class="eyebrow">${LANES[t.lane]} · Этап ${num(t.stage + 1)}</div><h2>${t.name}</h2><p>${t.desc}</p>
      <div class="pre">${prereqs || 'Очки дают поставки, заказы и лаборатории.'}</div></div>
      <div class="buy"><div class="amounts">${done ? '<span class="good">Технология внедрена</span>' : amounts({ science: t.price, ...t.cost })}</div>
      ${btn('learn ' + selected, svg(done ? 'check' : 'flask-conical', 17) + (done ? 'Изучено' : 'Изучить'), 'primary wide', err ? 'disabled' : '')}
      ${err && !done ? '<small>' + err + '</small>' : ''}</div>
    </div>`;
}
function orders(s) {
  const o = order(s),
    id = o.item,
    blocks = design(id, s.stage);
  return (
    `<div class="contract"><div class="eyebrow">ЗАКАЗ № ${num(s.orders + 1)}</div>${item(id)}<h3>${ITEMS[id].name}</h3><b data-stock="${id}"></b> / ${o.count} шт.</div>` +
    row('Награда', amounts({ ...o.reward, science: o.science })) +
    btn('fulfill', 'Отправить заказ', 'primary wide', 'id="deliverOrder"') +
    sub('Последовательность') +
    blocks
      .map((b, i) =>
        row(
          i + 1 + '. ' + B[b.type].name,
          b.type === 'painter'
            ? PART_COLORS[PARTS[id].paint]
            : b.recipe
              ? ITEMS[b.recipe].name
              : b.type === 'turner'
                ? '+90°'
                : ''
        )
      )
      .join('') +
    note('Поворот ленты не меняет ориентацию детали. ' + planNote(id, s.stage)) +
    (s.stage < 1
      ? note('Заказы откроются на втором этапе.')
      : row('Цена чертежа', amounts(costOf(blocks))) + planButton(id, s.stage))
  );
}

const help = () => `
  <h2>С чего начать</h2>
  ${btn('goals', svg('grid-2x2', 17) + 'Выбрать цель развития', 'primary wide')}
  <p>Откройте этап и выберите карточку. Главная поставка открывает следующий этап. Четыре исследования улучшают фабрику. Нажмите на награду, чтобы рассмотреть её, или на стоимость, чтобы открыть рецепт.</p>
  <p>В «Активной цели» можно внести часть груза. Зарезервированные предметы сохраняются при смене цели. Верните их на склад перед использованием в цехах.</p>
  ${btn('chapter', svg('book-open', 17) + 'Задачи и расчёт материалов', 'keybutton wide')}
  ${btn('atlas', svg('map', 17) + 'Острова и месторождения', 'keybutton wide')}
  <p>Для первой отгрузки нужны пластины и провод. Когда оба счётчика заполнятся, нажмите «Отгрузить». Нажмите на предмет в цели, чтобы увидеть его рецепт и чертёж.</p>
  ${note('Жилы бесконечны. Ставьте дополнительные буры на соседние клетки того же цвета.')}
  ${sub('Исследования')}<p>Нажмите T и выберите две первые технологии. Отгрузки открывают столбцы сетки и дают очки науки. Со второго этапа стройте лаборатории. Чтобы изучить технологию с двумя входами, откройте обе предыдущие.</p>
  ${sub('Первые линии')}
  ${recipeLine('plate')}${recipeLine('wire')}${recipeLine('glass')}${recipeLine('chip')}
  <p>Бур → конвейер → плавильня → база. Стрелка указывает выход. Ленты с поворотами удобно тянуть мышью. Соседним зданиям лента не нужна.</p>
  <p>Выгрузчики берут предметы со склада, приёмники возвращают их туда. Нажмите на станок без инструмента в руке, чтобы сменить рецепт и проверить его состояние.</p>
  ${sub('Управление')}
  ${[
    ['Цели развития', 'U'],
    ['Журнал · карта', 'J · M'],
    ['Камера', 'WASD / перетаскивание'],
    ['Масштаб', 'Колесо / два пальца'],
    ['Построить или выбрать', 'ЛКМ / касание'],
    ['Поворот', 'R'],
    ['Отмена', 'ПКМ / Esc'],
    ['Быстрый выбор', '1 – 9'],
    ['Снос с возвратом', 'X'],
    ['Копировать участок', 'C'],
    ['Вставить копию', 'V'],
    ['Отменить стройку', 'Z'],
    ['Вращение карты', 'Q / E'],
    ['Обзор фабрики', 'F'],
    ['Чертежи и здания', 'B'],
    ['Сетка · к базе', 'G · H'],
    ['Склад · производство', 'I · P'],
    ['Исследования · заказы', 'T · O'],
    ['Пауза', 'Пробел'],
  ]
    .map(([a, b]) => row(a, b))
    .join('')}
  ${sub('Архипелаг')}
  <p>На карте M выберите любую из четырёх равнин 33 × 33. Общий склад и энергосеть доступны повсюду. На этапе 08 откроется местное сырьё. От насоса ведите трубу с водой или нефтью, от бура ведите ленту. Чертежи оставляют для этих входов свободные стороны.</p>
  <p>Вторая половина кампании требует запаса и темпа поставок. Считаются новые изделия, дошедшие до приёмника за последние 60 игровых секунд. Повторный провоз товара со склада не учитывается. Расчёт в журнале подскажет, сколько потребуется параллельных линий.</p>
  ${sub('Автоматика')}
  <p>В панели станка включите условие по запасу. Например, при пороге «Микросхема меньше 50» сборщик остановится на 50 и возобновит работу при расходе. Выключенное здание не потребляет энергию.</p>
  <p>Сортировщик отправляет выбранный предмет прямо, остальные — в стороны. Два туннеля, направленные одинаково, проведут ленту под препятствием.</p>
  <p>На телефоне перемещайте карту двумя пальцами во время строительства. Сохранения записываются автоматически. Резервную копию можно скачать в настройках.</p>
  ${btn('panel plans', svg('layers-3', 17) + 'Чертежи', 'primary wide')}`;

export function panelContent(ui) {
  const { s, panel, selection } = ui;
  let data;
  switch (panel) {
    case 'inspect':
      data = ['Постройка', 'settings-2', inspect(ui, s.buildings[selection])];
      break;
    case 'deposit':
      data = ['Месторождение', 'pickaxe', resource(s, s.ores[selection])];
      break;
    case 'inventory':
      data = ['Ресурсы', 'boxes', inventory(s)];
      break;
    case 'rates':
      data = ['Сводка', 'chart-column', rates(s)];
      break;

    case 'orders':
      data = ['Заказы', 'shapes', orders(s)];
      break;
    case 'all':
      data = ['Строительство', 'grid-2x2', listBuildings(ui)];
      break;
    case 'plans':
      data = ['Строительство', 'grid-2x2', listPlans(s)];
      break;
    case 'recipe':
      data = ['Технология', 'factory', production(ui, selection)];
      break;
    case 'help':
      data = ['Справочник', 'book-open', help()];
      break;
    default:
      return '';
  }
  return prepTitle(data[0], data[1]) + '<div class="panel-inner">' + data[2] + '</div>';
}
export function modalContent(ui) {
  const { s, prefs, modal } = ui;
  if (modal === 'tech') return techTree(ui);
  if (modal === 'slots')
    return (
      prepTitle('Мои фабрики', 'save') +
      '<div class="panel-inner"><p>У каждой ячейки своё автосохранение. В третьей доступен демонстрационный завод с готовой ракетой.</p>' +
      ui.summaries
        .map((g, i) =>
          btn(
            'slot ' + i,
            svg(g ? 'factory' : 'plus', 22) +
              '<b>' +
              (i === 2 && g?.stage === 6 && !g?.won ? 'Демо · Фабрика 3' : 'Фабрика ' + (i + 1)) +
              '</b><span>' +
              (g ? 'Этап ' + (g.stage + 1) + ' · ' + formatted(g.t) : 'Новая игра') +
              '</span>' +
              (i === ui.slot ? svg('check', 16) : svg('chevron-right', 16)),
            'listitem',
            i === ui.slot ? 'disabled' : ''
          )
        )
        .join('') +
      btn('settings', 'Назад', 'keybutton wide') +
      '</div>'
    );
  if (modal === 'new')
    return (
      prepTitle('Новая фабрика', 'rotate-ccw') +
      '<div class="panel-inner"><p>Игра в текущей ячейке будет заменена. Скачайте копию, если захотите вернуться.</p>' +
      btn('export', svg('download', 16) + 'Скачать копию', 'keybutton wide') +
      sub('Стартовые условия') +
      '<p>Стандартный старт включает две работающие линии. При старте с нуля остаются только база и запас для первой стройки.</p>' +
      actionable(btn('reset empty', 'С нуля', 'keybutton') + btn('reset', 'Стандарт', 'primary')) +
      (ui.slot === 2 ? btn('reset demo', 'Восстановить демо-фабрику', 'keybutton wide') : '') +
      btn('settings', 'Отмена', 'keybutton wide') +
      '</div>'
    );
  if (modal === 'import')
    return (
      prepTitle('Загрузить фабрику', 'upload') +
      '<div class="panel-inner"><p>Заменить текущее сохранение фабрикой из файла? Вы сможете продолжить с этапа ' +
      (ui.pending.stage + 1) +
      '.</p>' +
      actionable(btn('settings', 'Отмена', 'keybutton') + btn('restore', 'Загрузить', 'primary')) +
      '</div>'
    );
  if (modal === 'atlas') return atlas(ui);
  if (modal === 'story') return journal(ui);
  if (modal === 'win') return ending(s, formatted(s.t));
  return (
    prepTitle('Настройки', 'settings') +
    '<div class="panel-inner">' +
    [
      ['sound', 'Звуки игры'],
      ['music', 'Музыка'],
      ['cycle', 'Смена дня и ночи'],
      ['grid', 'Разметка поля'],
      ['eco', 'Экономный режим'],
    ]
      .map(([id, label]) =>
        btn(
          'toggle ' + id,
          label + '<span class="switch ' + (prefs[id] ? 'on' : '') + '"></span>',
          'switchRow'
        )
      )
      .join('') +
    sub('Сохранение') +
    btn('slots', svg('factory', 17) + 'Мои фабрики · ' + (ui.slot + 1) + ' из 3', 'keybutton wide') +
    '<p id="saveNote">Прогресс сохраняется в этом браузере каждые 10 секунд.</p>' +
    actionable(
      btn('export', svg('download', 17) + 'Скачать', 'keybutton') +
        btn('import', svg('upload', 17) + 'Загрузить', 'keybutton')
    ) +
    btn('new', svg('rotate-ccw', 16) + 'Начать заново', 'danger keybutton wide') +
    btn('close', 'Вернуться в игру', 'primary wide') +
    '</div>'
  );
}
export function machineTip(s, type) {
  const b = B[type];
  return `<strong>${b.name}</strong><p>${b.desc}</p>${s.stage < b.stage ? span('Доступно с этапа ' + (b.stage + 1), 'accent') : '<div class="amounts">' + amounts(b.cost) + span(b.generation ? '+' + generation(s, { type }) + ' МВт' : b.power ? draw(s, { type }) + ' МВт' : '') + '</div>'}`;
}
