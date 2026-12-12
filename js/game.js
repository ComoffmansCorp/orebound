import {
  BUILDINGS as B,
  ITEMS,
  DIR,
  STAGES,
  createGame,
  step,
  advance,
  fulfill,
  order,
  remove,
  rotate,
  setRecipe,
  craft,
  status,
  togglePause,
  setRule,
  meetsStage,
  depositStage,
  withdrawStage,
} from './sim.js';
import { drawAtlas } from './atlas.js';
import { previewBuilding, stopPreview } from './turntable.js';
import { tracked, rewards, milestones, updateMilestone, specimen } from './milestones.js';
import { supplyColony } from './colony.js';
import { rescue, ARCHIVE } from './campaign.js';
import { ores, starter, regionAt, regions } from './world.js';
import { FactoryView } from './view.js';
import { design, orient, key, check, construct, starterChip, readSave, serialize } from './plans.js';
import {
  $,
  initHUD,
  refresh,
  renderTools,
  buildInfo,
  objective,
  panelContent,
  modalContent,
  machineTip,
  slots,
} from './interface.js';
import { svg } from './glyphs.js';

import { TECH, canLearn, learn } from './research.js';
import { demo } from './demo.js';
import { Score } from './music.js';
const score = new Score();
const SETTINGS = 'orebound.options.v1',
  ACTIVE = 'orebound.slot.v1';
const saveKey = (i) => 'orebound.game.v1' + (i ? '.' + i : '');
let slot = 0;
let prefs = { sound: true, grid: true, eco: false, music: true, cycle: true };
let s,
  storage = true,
  recovery = false;
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem(SETTINGS) || '{}'));
  slot = [1, 2].includes(+localStorage.getItem(ACTIVE)) ? +localStorage.getItem(ACTIVE) : 0;
  const data = localStorage.getItem(saveKey(slot));
  if (data)
    try {
      s = readSave(data);
    } catch {
      localStorage.setItem(saveKey(slot) + '.backup', data);
      recovery = true;
    }
} catch {
  storage = false;
}
s ??= createGame(ores, starter);
const canvas = $('world');
let view;
try {
  view = new FactoryView(canvas);
} catch (err) {
  $('loading').querySelector('span').textContent =
    'Не удалось запустить 3D. Включите аппаратное ускорение и откройте игру в браузере с WebGL 2.';
  throw err;
}
const flight = view.flight;
const ui = {
  s,
  view,
  prefs,
  slot,
  tool: null,
  plan: null,
  dir: 0,
  speed: 1,
  modal: null,
  panel: null,
  selection: null,
  rate: {},
};
let lastSpeed = 1,
  ctx,
  hover = null,
  saveWarned = false,
  stageReady = false,
  orderReady = false;
const keys = new Set(),
  edits = [];
function snapshot(b) {
  if (!b) return null;
  const { x, z, type, dir, recipe, paused, rule } = b;
  return { x, z, type, dir, recipe, paused, rule };
}
function record(changes) {
  if (drag?.moved && drag.draw) {
    drag.changes ??= new Map();
    for (const c of changes) if (!drag.changes.has(key(c))) drag.changes.set(key(c), c);
    return;
  }
  if (changes.length) {
    edits.push(changes);
    if (edits.length > 36) edits.shift();
  }
}
function undo() {
  if (!edits.length) return toast('Пока нет действий для отмены');
  const changes = edits.at(-1),
    trial = structuredClone(s);
  for (const p of changes) if (trial.buildings[key(p)]) remove(trial, p.x, p.z);
  const old = changes.map((c) => c.before).filter(Boolean);
  if (old.length) {
    const err = construct(trial, old, 'custom');
    if (err) return toast(err, true);
  }
  edits.pop();
  s = ui.s = trial;
  clearSelection();
  sync();
  tone('remove');
  toast('Действие отменено');
}
function copyArea(p) {
  if (!ui.anchor) {
    ui.anchor = p;
    buildInfo(ui);
    preview();
    return;
  }
  const a = ui.anchor;
  const entries = Object.values(s.buildings).filter(
    (b) => b.type !== 'hub' && (b.x - a.x) * (b.x - p.x) <= 0 && (b.z - a.z) * (b.z - p.z) <= 0
  );
  ui.anchor = null;
  if (!entries.length) {
    buildInfo(ui);
    preview();
    return toast('В этой области нет зданий', true);
  }
  if (entries.length > 90) {
    buildInfo(ui);
    preview();
    return toast('Выберите участок до 90 зданий', true);
  }
  ui.clip = entries.map((b) => ({ ...snapshot(b), x: b.x - a.x, z: b.z - a.z }));
  ui.dir = 0;
  choose(null, 'custom');
}
function audio() {
  score.mix({
    sound: !!prefs.sound,
    music: !!prefs.music,
    night: view.night || 0,
    busy: Math.min(1, Object.keys(s.buildings).length / 36),
    visible: !document.hidden,
  });
}
function beginSound() {
  if (prefs.music || prefs.sound) {
    score.start();
    audio();
  }
}
document.addEventListener('pointerdown', beginSound);
document.addEventListener('keydown', beginSound);
document.addEventListener('visibilitychange', audio);
setInterval(audio, 330);

function tone(type = 'tap') {
  if (!prefs.sound) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    const melody = {
      tap: [540],
      build: [260, 430],
      remove: [300, 170],
      success: [392, 523, 659, 784],
      error: [163, 130],
      win: [330, 392, 494, 659, 784, 988, 1318],
    };
    (melody[type] || melody.tap).forEach((n, i) => {
      let osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        start = ctx.currentTime + i * (type === 'success' || type === 'win' ? 0.105 : 0.043);
      osc.type = type === 'remove' ? 'sine' : 'triangle';
      osc.frequency.value = n;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.062, start + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + (type === 'win' ? 0.65 : 0.155));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  } catch {
    prefs.sound = false;
  }
}
function toast(message, error = false) {
  if (error) tone('error');
  const box = $('toasts');
  if (box.lastElementChild?.textContent === message) return;
  const node = document.createElement('div');
  node.className = 'toast' + (error ? ' warn' : '');
  node.innerHTML = svg(error ? 'triangle-alert' : 'circle-check', 18);
  node.append(document.createTextNode(message));
  if (box.children.length > 2) box.firstChild.remove();
  box.append(node);
  setTimeout(() => node.remove(), error ? 3200 : 2800);
}
function save() {
  try {
    localStorage.setItem(saveKey(slot), serialize(s));
    localStorage.setItem(ACTIVE, String(slot));
    localStorage.setItem(SETTINGS, JSON.stringify(prefs));
    storage = true;
  } catch {
    storage = false;
    if (!saveWarned) {
      saveWarned = true;
      toast('Нет доступа к хранилищу. Скачайте сохранение в настройках.', true);
    }
  }
}
function restore(game) {
  edits.length = 0;
  ui.clip = null;
  ui.stalls = [];
  since.clear();
  s = ui.s = game;
  ui.pending = null;
  ui.rate = {};
  samples = [];
  ui.speed = lastSpeed = 1;
  stageReady = orderReady = false;
  ui.dir = 0;
  $('toasts').replaceChildren();
  clearSelection();
  modal(null);
  objective(s);
  view.home();
  if (Object.keys(s.buildings).length > 70) view.zoomAt(0.81);
  sync();
  save();
}
function exportSave() {
  const url = URL.createObjectURL(new Blob([serialize(s)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.download = 'orebound-stage-' + (s.stage + 1) + '.json';
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
$('import').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 5000000) throw Error();
    ui.pending = readSave(await file.text());
    modal('import');
  } catch {
    $('saveNote').textContent = 'Не удалось прочитать файл. Выберите сохранение OREBOUND.';
    $('saveNote').className = 'bad';
  }
});
function updateSettings() {
  view.cycle = prefs.cycle;
  view.eco = !!prefs.eco;
  view.resize();
  view.renderer.shadowMap.enabled = !prefs.eco;
  view.renderer.shadowMap.needsUpdate = true;
  preview();
}
function preferredNode(advanced) {
  const grid = Object.keys(TECH).filter((n) => TECH[n].stage >= 7 === advanced);
  return grid.find((n) => !canLearn(s, n)) || grid.find((n) => !s.tech[n]) || grid.at(-1);
}
function story(i = s.stage, letters = false, calc = false, colonizing = false) {
  ui.colonizing = colonizing;
  ui.chapter = i;
  ui.letters = letters;
  ui.calc = calc;
  modal('story');
}
function goals(tier = s.stage, project = 'main', activeTab = false) {
  ui.tier = tier;
  ui.project = project;
  ui.activeTab = activeTab;
  ui.reward = rewards(tier, project)[0];
  modal('goals');
}
function pinned(activeTab = true) {
  const k = tracked(s);
  goals(k === 'main' ? s.stage : TECH[k].stage, k, activeTab);
}
function displayModel() {
  const target = $('turntable');
  if (target) previewBuilding(target, ui.reward, view);
}
function modal(id) {
  stopPreview();
  const previous = ui.modal;
  const scroll = $('modal').querySelector('.tree-scroll');
  const offset = scroll ? [scroll.scrollLeft, scroll.scrollTop] : null;
  ui.modal = id;
  keys.clear();
  hideHint();
  $('modal').classList.toggle('tree', id === 'tech');
  for (const name of ['atlas', 'story', 'win', 'goals']) $('modal').classList.toggle(name, id === name);
  if (id === 'tech' && previous !== 'tech') ui.node = ui.openNode || preferredNode(s.stage >= 7);
  ui.openNode = null;

  $('shade').hidden = !id;
  if (!id) $('modal').replaceChildren();
  if (id) {
    $('modal').innerHTML = id === 'goals' ? milestones(ui) : modalContent(ui);
    if (id === 'goals') {
      updateMilestone(ui);
      displayModel();
      for (const row of $('modal').querySelectorAll('nav')) {
        const active = row.querySelector('.sel');
        if (active) row.scrollLeft = active.offsetLeft + (active.offsetWidth - row.clientWidth) / 2;
      }
    }
    if (id === 'atlas') drawAtlas(ui);
    if (id === 'story')
      $('modal').querySelector('.viewed')?.scrollIntoView({ block: 'nearest', inline: 'center' });

    if (id === 'tech') {
      const el = $('modal').querySelector('.tree-scroll');
      if (offset) {
        el.scrollLeft = offset[0];
        el.scrollTop = offset[1];
        $('modal').querySelector('.selected').scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else $('modal').querySelector('.selected').scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    if (!storage && $('saveNote'))
      $('saveNote').textContent = 'Автосохранение недоступно. Скачайте копию перед выходом.';
  }
}
function panel(id = null, selection = null, preserve = false) {
  hideHint();
  let pane = $('panel');
  const before = preserve ? pane.querySelector('.panel-inner')?.scrollTop || 0 : 0;
  ui.panel = id;
  ui.selection = selection;
  if (id) {
    ui.tool = ui.plan = null;
    hover = null;
  }
  if (ui.tool !== 'copy') ui.anchor = null;
  canvas.classList.toggle('build', !!(ui.tool || ui.plan));
  pane.hidden = !id;
  pane.innerHTML = panelContent(ui);
  if (id) pane.querySelector('.panel-inner').scrollTop = before;
  renderTools(ui);
  refresh(ui);
  preview();
}
function clearSelection() {
  ui.tool = ui.plan = null;
  hover = null;
  panel();
}
function cinematic(kind) {
  clearSelection();
  keys.clear();
  hideHint();
  const bar = $('cinema');
  bar.hidden = !kind;
  document.body.classList.toggle('cinematic', !!kind);
  bar.classList.toggle('launch', kind === 'launch');
  if (kind === 'launch') {
    flight.launch(s.won);
    score.launch();
    bar.innerHTML =
      '<span id="counter"></span><button data-act="exitFilm">Пропустить ' +
      svg('chevrons-right', 18) +
      '</button>';
  }
  if (kind === 'tour') {
    flight.startTour();
    bar.innerHTML =
      '<span>Тяните для вращения · Колесо для приближения · WASD</span><button data-act="exitFilm">' +
      svg('x', 17) +
      'К строительству</button>';
  }
  if (!kind) {
    if (flight.movie) {
      flight.finish();
      score.endLaunch();
      if (s.won) modal('win');
      else story();
    }
    flight.stopTour();
    preview();
  }
}
function close() {
  if (flight.movie || flight.tour) return cinematic(null);
  if (ui.modal) {
    modal(null);
    if (ui.panel) panel(ui.panel, ui.selection, true);
  } else if (ui.tool || ui.plan || ui.panel) clearSelection();
  else modal('settings');
}
function choose(type, plan = null) {
  if (type && B[type] && B[type].stage > s.stage) {
    toast(B[type].name + ' откроется на этапе ' + (B[type].stage + 1));
    goals(B[type].stage);
    return;
  }
  if (ui.tool === type && ui.plan === plan) {
    clearSelection();
    return;
  }
  ui.tool = type;
  ui.plan = plan;
  panel();
  if (type === 'copy') toast('Выберите два угла участка. База не копируется.');
  if (plan) toast('Выберите место. R поворачивает всю линию.');
}
function rotateSelection() {
  if (ui.tool || ui.plan) {
    if (ui.tool === 'copy') return;
    ui.dir = (ui.dir + 1) % 4;
    buildInfo(ui);
    preview();
    tone();
    return;
  }
  const b = ui.panel === 'inspect' ? s.buildings[ui.selection] : hover && s.buildings[key(hover)];
  if (b) {
    const before = snapshot(b),
      err = rotate(s, b.x, b.z);
    if (err) return toast(err, true);
    record([{ x: b.x, z: b.z, before }]);
    tone('build');
    sync();
    if (ui.panel === 'inspect') panel('inspect', ui.selection, true);
  }
}
function getPlan(p, dir = ui.dir) {
  return ui.plan
    ? orient(ui.plan === 'custom' ? ui.clip : design(ui.plan, s.stage), p.x, p.z, dir)
    : [{ type: ui.tool, x: p.x, z: p.z, dir }];
}
function inspect(p) {
  let k = key(p);
  if (s.buildings[k]) panel('inspect', k);
  else if (ores[k]) panel('deposit', k);
  else clearSelection();
}
function preview() {
  const building = !!(ui.tool || ui.plan);
  const target = hover || (ui.panel === 'inspect' ? s.buildings[ui.selection] : null);
  const removeMode = ui.tool === 'remove';
  view.selection(ui.anchor, hover);
  const blocks = hover && building && !removeMode && ui.tool !== 'copy' ? getPlan(hover) : [];
  const err = removeMode || (blocks.length && check(s, blocks, ui.plan));
  view.preview(blocks, err, target, building, prefs.grid);
}
function sync() {
  view.sync(s);
  diagnose();
  preview();
  refresh(ui);
  view.minimap($('map'), s);
}
function buildAt(p, dir = ui.dir, quiet = false) {
  if (ui.tool === 'copy') return copyArea(p);
  const k = key(p),
    removeMode = ui.tool === 'remove';
  const old = s.buildings[k];
  if (quiet && removeMode && !old) return;
  if (quiet && ['belt', 'pipe'].includes(ui.tool) && old && (old.type !== ui.tool || old.dir === dir)) return;
  const blocks = removeMode ? [] : getPlan(p, dir);
  const changes = (removeMode ? [p] : blocks).map((b) => ({
    x: b.x,
    z: b.z,
    before: snapshot(s.buildings[key(b)]),
  }));
  let error = removeMode ? remove(s, p.x, p.z) : construct(s, blocks, ui.plan);
  if (error) {
    if (!quiet) toast(error, true);
    return;
  }
  record(changes);
  if (removeMode) view.burst(p.x, p.z, '#ff815e');
  else for (const b of blocks) view.burst(b.x, b.z, '#ffda74', quiet ? 4 : 11);
  if (!quiet) tone(removeMode ? 'remove' : 'build');
  if (ui.plan) {
    ui.plan = null;
    clearSelection();
  }
  sync();
}
function progressStage() {
  const launched = s.stage === 6;
  const err = advance(s);
  if (err) return toast(err, true);
  delete s.tracked;
  $('toasts').replaceChildren();
  edits.length = 0;
  stageReady = false;
  clearSelection();
  objective(s);
  refresh(ui);
  save();
  view.burst(0, -1, '#58eeff', 42);
  if (s.won || launched) {
    cinematic('launch');
  } else {
    tone('success');
    toast('Открыт этап ' + (s.stage + 1) + ' · ' + STAGES[s.stage].name);
    pinned();
  }
}
function run(action, value) {
  hideHint();
  let err;
  if (
    ['story', 'goals'].includes(ui.modal) &&
    ['plan', 'chip', 'recipe', 'panel', 'advance', 'tool'].includes(action)
  ) {
    modal(null);
    clearSelection();
  }
  switch (action) {
    case 'goals':
      return pinned(false);
    case 'activeGoal':
      return pinned();
    case 'selectTier':
      return goals(+value);
    case 'project':
      return goals(ui.tier, value);
    case 'showReward': {
      stopPreview();
      ui.reward = value;
      $('modal')
        .querySelectorAll('.ms-loot button')
        .forEach((el) => {
          const on = el.dataset.act === 'showReward ' + value;
          el.classList.toggle('sel', on);
          el.setAttribute('aria-pressed', String(on));
        });
      $('modal').querySelector('.ms-preview').innerHTML = specimen(ui);
      displayModel();
      return;
    }
    case 'openPrereq':
      return goals(TECH[value].stage, value);
    case 'openTech':
      ui.openNode = value;
      return modal('tech');
    case 'bill':
      return story(+value, false, true);
    case 'reserve':
    case 'returnStock': {
      const err = action === 'reserve' ? depositStage(s, value) : withdrawStage(s);
      if (err) return toast(err, true);
      save();
      refresh(ui);
      return goals(s.stage, 'main', true);
    }
    case 'track': {
      if (value !== 'main') {
        const t = TECH[value];
        if (!t || s.stage < t.stage || s.tech[value] || t.need.some((n) => !s.tech[n])) return;
        s.tracked = value;
      } else delete s.tracked;
      objective(s);
      refresh(ui);
      save();
      return pinned();
    }
    case 'fund': {
      const err = learn(s, value);
      if (err) return toast(err, true);
      delete s.tracked;
      objective(s);
      refresh(ui);
      save();
      tone('success');
      toast('Изучено · ' + TECH[value].name);
      if (ui.modal === 'goals') return goals(s.stage, 'main', true);
      return;
    }
    case 'chapter':
      return story(value != null ? +value : s.stage);
    case 'colony':
      if (s.won) return story(s.stage, false, false, true);
      return;
    case 'settle': {
      const err = supplyColony(s);
      if (err) return toast(err, true);
      save();
      tone('success');
      objective(s);
      refresh(ui);
      return story(s.stage, false, false, true);
    }
    case 'letters':
      return story(s.stage, true);
    case 'calculation':
      return story(ui.chapter, false, !ui.calc);
    case 'rescue':
      if (rescue(s, +value)) {
        save();
        tone('success');
        refresh(ui);
        story(s.stage, true);
        toast(ARCHIVE[+value].name + ' · груз принят');
      }
      return;
    case 'atlas':
      ui.point = { x: view.target.x, z: view.target.z };
      ui.region = regionAt(ui.point.x, ui.point.z);
      ui.ore = value || null;
      return modal('atlas');
    case 'mapRegion':
      ui.region = +value;
      return modal('atlas');
    case 'mapOre':
      ui.ore = value === 'all' || value === ui.ore ? null : value;
      return modal('atlas');
    case 'jump': {
      const [x, z] = value.split(',').map(Number);
      modal(null);
      clearSelection();
      view.target.set(x, 0, z);
      view.move(0, 0);
      view.burst(x, z, '#62f1ff', 35);
      toast(regions[regionAt(x, z)].name + ' · ' + x + ', ' + z);
      return;
    }
    case 'gridPage':
      ui.node = preferredNode(value === 'late');
      return modal('tech');
    case 'close':
      return close();
    case 'panel':
      if (value === 'stages') return goals();
      return value === 'atlas'
        ? run('atlas')
        : value === 'tech'
          ? modal('tech')
          : panel(ui.panel === value ? null : value);
    case 'node':
      ui.node = value;
      return modal('tech');
    case 'learn': {
      const err = learn(s, value);
      if (!err) {
        if (s.tracked === value) {
          delete s.tracked;
          objective(s);
        }
        tone('success');
        refresh(ui);
        save();
      }
      return modal('tech');
    }
    case 'recipe':
      return panel('recipe', value);
    case 'tool':
      return choose(value);
    case 'plan':
      return choose(null, value);
    case 'tour':
      return cinematic('tour');
    case 'exitFilm':
      return cinematic(null);
    case 'turn':
      view.turn(+value);
      hover = null;
      preview();
      break;
    case 'undo':
      return undo();
    case 'paste':
      if (!ui.clip?.length) return toast('Сначала скопируйте участок клавишей C');
      ui.dir = 0;
      return choose(null, 'custom');
    case 'powerUnit':
    case 'applyRule':
    case 'clearRule': {
      const b = s.buildings[ui.selection];
      if (!b) return;
      if (action === 'powerUnit') err = togglePause(s, b.x, b.z);
      else
        err = setRule(
          s,
          b.x,
          b.z,
          action === 'clearRule'
            ? null
            : { item: $('ruleItem').value, mode: $('ruleMode').value, count: $('ruleCount').valueAsNumber }
        );
      if (!err) {
        panel('inspect', ui.selection, true);
        toast(
          action === 'powerUnit'
            ? b.paused
              ? 'Здание остановлено'
              : 'Здание включено'
            : action === 'applyRule'
              ? 'Условие применено'
              : 'Условие отключено'
        );
      }
      break;
    }
    case 'rotate':
      return rotateSelection();
    case 'demolish': {
      const b = s.buildings[ui.selection];
      if (!b) return;
      record([{ x: b.x, z: b.z, before: snapshot(b) }]);
      err = remove(s, b.x, b.z);
      if (!err) {
        view.burst(b.x, b.z, '#ff815e');
        clearSelection();
        sync();
        tone('remove');
      }
      break;
    }
    case 'set': {
      const b = s.buildings[ui.selection];
      err = setRecipe(s, b.x, b.z, value === 'null' ? null : value);
      if (!err) panel('inspect', ui.selection, true);
      break;
    }
    case 'craft':
      err = craft(s, value);
      break;

    case 'advance':
      return progressStage();
    case 'fulfill':
      err = fulfill(s);
      if (!err) {
        tone('success');
        toast('Заказ отправлен. Получены материалы и очки науки.');
        panel('orders');
        save();
      }
      break;
    case 'chip':
      err = construct(s, starterChip, 'chip');
      if (!err) {
        record(starterChip.map(({ x, z }) => ({ x, z, before: null })));
        clearSelection();
        view.home();
        sync();
        tone('build');
        view.burst(-1, -1);
        toast('Сборка микросхем запущена');
        save();
      }
      break;
    case 'locate': {
      const b = s.buildings[value];
      if (b) {
        view.target.set(b.x, 0, b.z);
        view.move(0, 0);
        view.pan(innerWidth < 660 ? 0 : 145, 0);
        view.burst(b.x, b.z);
        panel('inspect', value);
      }
      break;
    }
    case 'slots':
      save();
      if (!storage) return toast('Хранилище недоступно', true);
      ui.summaries = [0, 1, 2].map((n) => {
        const data = localStorage.getItem(saveKey(n));
        if (!data) return n === 2 ? readSave(demo) : null;
        try {
          return readSave(data);
        } catch {
          return null;
        }
      });
      return modal('slots');
    case 'slot': {
      save();
      if (!storage) return;
      const n = Number(value);
      if (!ui.summaries[n] && localStorage.getItem(saveKey(n))) return modal('settings');
      slot = ui.slot = n;
      restore(ui.summaries[n] || createGame(ores, starter));
      ui.summaries = null;
      return;
    }
    case 'settings':
      return modal('settings');
    case 'new':
      return modal('new');
    case 'reset':
      return value === 'demo'
        ? restore(readSave(demo))
        : restore(createGame(ores, value === 'empty' ? starter.filter((b) => b.type === 'hub') : starter));
    case 'toggle':
      prefs[value] = !prefs[value];
      beginSound();
      audio();
      updateSettings();
      save();
      return modal('settings');
    case 'import':
      return $('import').click();
    case 'restore':
      return restore(ui.pending);
    case 'export':
      return exportSave();
    case 'grid':
      prefs.grid = !prefs.grid;
      preview();
      break;
    case 'zoom':
      view.zoomAt(1.2 ** Number(value));
      preview();
      break;
    case 'home':
      view.home();
      preview();
      break;
    case 'speed':
      const speed = Number(value);
      if (ui.speed) lastSpeed = ui.speed;
      ui.speed = speed === 0 && ui.speed === 0 ? lastSpeed : speed;
      break;
  }
  if (err) toast(err, true);
  refresh(ui);
}
document.addEventListener('click', (e) => {
  if (e.target === $('shade')) return close();
  const el = e.target.closest('button[data-act]');
  if (!el || el.disabled) return;
  const [action, value] = el.dataset.act.split(' ');
  tone();
  run(action, value);
});
let tipTimeout,
  tipKey = '';
function hideHint() {
  clearTimeout(tipTimeout);
  $('hint').hidden = true;
  tipKey = '';
}
function showHint(id, html, x, y, delay = 330, center = false) {
  if (id === tipKey) return;
  hideHint();
  tipKey = id;
  tipTimeout = setTimeout(() => {
    let hint = $('hint');
    hint.innerHTML = html;
    hint.hidden = false;
    hint.style.left =
      Math.max(9, Math.min(innerWidth - hint.offsetWidth - 9, x + (center ? -hint.offsetWidth / 2 : 14))) +
      'px';
    hint.style.top = (y - hint.offsetHeight - 12 > 5 ? y - hint.offsetHeight - 12 : y + 26) + 'px';
  }, delay);
}
document.addEventListener('pointerover', (e) => {
  if (e.pointerType === 'touch' || ui.modal) return;
  if (e.target === canvas) return;
  const el = e.target.closest('button[data-tip],button[data-machine]');
  if (!el) return hideHint();
  const r = el.getBoundingClientRect();
  const tooltip = el.dataset.tip || machineTip(s, el.dataset.machine);
  showHint(el.dataset.act, tooltip, r.left + r.width / 2, r.top, 240, true);
});
document.addEventListener('pointerdown', hideHint);
document.addEventListener('wheel', hideHint, { passive: true });
function showTile(e) {
  if (!hover || e.pointerType === 'touch' || ui.modal) return;
  const k = key(hover),
    b = s.buildings[k],
    ore = ores[k];
  let msg;
  if (ui.tool || ui.plan) {
    if (!['remove', 'copy'].includes(ui.tool)) msg = check(s, getPlan(hover), ui.plan);
  } else if (b) msg = '<strong>' + B[b.type].name + '</strong>' + status(s, b);
  else if (ore) msg = '<strong>' + ITEMS[ore].name + '</strong>∞ Бесконечная жила';
  if (msg) showHint(k, msg, e.clientX, e.clientY, ui.tool ? 425 : 560);
  else hideHint();
}
const pointers = new Map();
let drag = null,
  pinch = null;
function pos(e) {
  return { x: e.clientX, y: e.clientY };
}
function pinchInfo() {
  const [a, b] = Array.from(pointers.values());
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
}
function extendLine(p) {
  let tail = drag.tile;
  if (tail.x === p.x && tail.z === p.z) return;
  // Interpolate across skipped cells when dragging faster than the event rate.
  while (tail.x !== p.x || tail.z !== p.z) {
    const dx = p.x - tail.x,
      dz = p.z - tail.z;
    const d = Math.abs(dx) >= Math.abs(dz) ? (dx > 0 ? 0 : 2) : dz > 0 ? 1 : 3;
    if (['belt', 'pipe'].includes(ui.tool) && d !== ui.dir) {
      ui.dir = d;
      buildInfo(ui);
    }
    buildAt(tail, d, true);
    tail = { x: tail.x + DIR[d][0], z: tail.z + DIR[d][1] };
  }
  drag.tile = tail;
  buildAt(tail, ui.dir, true);
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (ui.modal || flight.movie) return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, pos(e));
  if (pointers.size >= 2) {
    const changes = drag?.changes;
    pinch = pinchInfo();
    drag = null;
    if (changes?.size) record([...changes.values()]);
    hover = null;
    preview();
    return;
  }
  const { x, y } = pos(e);
  const draw = e.button === 0 && !keys.has('ShiftLeft') && ['belt', 'pipe', 'remove'].includes(ui.tool);
  drag = {
    id: e.pointerId,
    x,
    y,
    lastX: x,
    lastY: y,
    tile: view.hit(x, y),
    draw,
    button: e.button,
    moved: false,
  };
});
canvas.addEventListener('pointermove', (e) => {
  const { x, y } = pos(e);
  if (flight.movie) return;
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, pos(e));
  if (pinch && pointers.size >= 2) {
    let pt = pinchInfo();
    view.pan(pinch.x - pt.x, pinch.y - pt.y);
    view.zoomAt(pt.d / pinch.d, pt.x, pt.y);
    pinch = pt;
    return;
  }
  if (drag) {
    if (drag.id !== e.pointerId) return;
    if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 6) return;
    drag.moved = true;
    hideHint();
    if (flight.tour) flight.orbit(x - drag.lastX, y - drag.lastY);
    else if (drag.draw) {
      hover = view.hit(x, y);
      extendLine(hover);
      preview();
    } else {
      canvas.classList.add('dragging');
      hover = null;
      view.pan(drag.lastX - x, drag.lastY - y);
      preview();
    }
    drag.lastX = x;
    drag.lastY = y;
    return;
  }
  if (e.pointerType === 'touch' || pinch || flight.tour) return;
  const p = (ui.tool && ui.tool !== 'remove') || ui.plan ? view.hit(x, y) : view.pick(x, y);
  if (!hover || key(hover) !== key(p)) {
    hover = p;
    preview();
    showTile(e);
  }
});
function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (!drag || drag.id !== e.pointerId) return;
  const { x, y, button, moved, changes } = drag;
  drag = null;
  if (changes?.size) record([...changes.values()]);
  canvas.classList.remove('dragging');
  if (e.type === 'pointerup' && !moved && !flight.tour && !ui.modal) {
    if (button === 2) clearSelection();
    else if (button === 0) {
      const p = (ui.tool && ui.tool !== 'remove') || ui.plan ? view.hit(x, y) : view.pick(x, y);
      if (ui.tool || ui.plan) buildAt(p);
      else inspect(p);
    }
  }
  if (e.pointerType === 'touch') {
    hover = null;
    preview();
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => {
  hover = null;
  hideHint();
  preview();
});
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (ui.modal || flight.movie) return;
    view.zoomAt(Math.exp(-Math.max(-180, Math.min(180, e.deltaY)) * 0.0017), e.clientX, e.clientY);
    if (!flight.tour) {
      hover = view.hit(e.clientX, e.clientY);
      preview();
    }
  },
  { passive: false }
);
function mapNav(e) {
  const r = $('map').getBoundingClientRect();
  view.navigate((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r.width / r.height);
}
$('map').onpointerdown = (e) => {
  $('map').setPointerCapture(e.pointerId);
  mapNav(e);
};
$('map').onpointermove = (e) => {
  if (e.buttons) mapNav(e);
};
const hotkeys = {
  KeyM: 'atlas',
  KeyJ: 'chapter',
  KeyU: 'goals',
  KeyQ: 'turn -1',
  KeyE: 'turn 1',
  KeyF: 'tour',
  KeyC: 'tool copy',
  KeyV: 'paste',
  KeyZ: 'undo',
  KeyB: 'panel all',
  KeyI: 'panel inventory',
  KeyP: 'panel rates',
  KeyO: 'panel orders',
  KeyT: 'panel tech',
  KeyG: 'grid',
  KeyH: 'home',
  Slash: 'panel help',
  KeyX: 'tool remove',
  KeyR: 'rotate',
  Space: 'speed 0',
  Equal: 'zoom 1',
  Minus: 'zoom -1',
};
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    e.preventDefault();
    return close();
  }
  if (
    (ui.modal === 'atlas' && e.code === 'KeyM') ||
    (ui.modal === 'goals' && e.code === 'KeyU') ||
    (ui.modal === 'story' && e.code === 'KeyJ') ||
    (ui.modal === 'tech' && e.code === 'KeyT')
  )
    return close();
  if (flight.movie) return;
  if (flight.tour) {
    if (e.code === 'KeyF') return cinematic(null);
    keys.add(e.code);
    return;
  }
  if (e.target.matches('input,select') || e.altKey || e.repeat) return;
  if (e.ctrlKey || e.metaKey) {
    if (!ui.modal && ['KeyC', 'KeyV', 'KeyZ'].includes(e.code)) {
      e.preventDefault();
      run(...hotkeys[e.code].split(' '));
    }
    return;
  }
  if (ui.modal) return;
  keys.add(e.code);
  const digit = Number(e.code.replace('Digit', ''));
  if (digit >= 1 && digit <= 9) return choose(slots[digit - 1]);
  if (hotkeys[e.code]) {
    e.preventDefault();
    run(...hotkeys[e.code].split(' '));
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => {
  keys.clear();
  drag = pinch = null;
  pointers.clear();
  canvas.classList.remove('dragging');
});
window.addEventListener('resize', () => {
  view.resize();
  hideHint();
  preview();
});
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  if (document.hidden) save();
});
const since = new Map();
function diagnose() {
  const blocked = [];
  for (const [k, b] of Object.entries(s.buildings)) {
    const state = status(s, b);
    const stalled =
      /^(Нет |Не подходит|Выход занят|Подключите|Ждёт сырьё|Получатель|Встречное|Вход только|Это выход|Подайте|Туннель без)/.test(
        state
      );
    if (!stalled) since.delete(k);
    else if (!since.has(k)) since.set(k, s.t);
    else if (s.t - since.get(k) >= 4) blocked.push([k, state]);
  }
  ui.stalls = blocked;
}
let last = performance.now(),
  acc = 0,
  display = 0,
  samples = [];
function frame(now) {
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.22));
  if (prefs.eco && dt < 0.032) {
    requestAnimationFrame(frame);
    return;
  }
  last = now;
  let dx = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
  let dy = (keys.has('KeyS') || keys.has('ArrowDown')) - (keys.has('KeyW') || keys.has('ArrowUp'));
  if (dx || dy) {
    view.pan(dx * dt * 510, dy * dt * 510);
    hover = null;
    hideHint();
    preview();
  }
  if ((!ui.modal || ui.modal === 'goals') && !flight.movie && !document.hidden) acc += dt * ui.speed;
  while (acc >= 1 / 30) {
    step(s, 1 / 30);
    acc -= 1 / 30;
  }
  if (!samples.length || s.t - samples.at(-1).time >= 1) {
    diagnose();
    samples.push({ time: s.t, counts: { ...s.crafted } });
    while (samples.length > 1 && s.t - samples[1].time >= 60) samples.shift();
    const length = s.t - samples[0].time;
    if (length > 1)
      for (let id in s.crafted)
        ui.rate[id] = Math.round(((s.crafted[id] - samples[0].counts[id]) * 60) / length);
  }
  view.draw(s, dt);
  display += dt;
  if (flight.movie) {
    const t = flight.clock;
    $('counter').textContent = s.won
      ? t < 3
        ? 'ЛИРА · СТАРТ'
        : t < 8
          ? 'ПЕРЕХОД'
          : 'ЛИРА · ПРИБЫТИЕ'
      : t < 3
        ? 'T − 0' + Math.ceil(3 - t)
        : 'T + 0' + Math.floor(t - 3);
    if (t >= 12) cinematic(null);
  }
  if (display > 0.115) {
    display = 0;
    refresh(ui);
    if (ui.modal === 'goals') updateMilestone(ui);
    view.minimap($('map'), s);
    const available = meetsStage(s);
    if (!stageReady && available && !flight.movie) {
      toast(
        s.stage === 14
          ? 'Флот готов к прыжку'
          : s.stage === 6
            ? 'Ракета готова к запуску'
            : 'Поставка готова. Выберите главную цель в разделе развития.'
      );
      if (ctx) tone('success');
    }
    stageReady = available;
    const canDeliver = s.stage > 0 && s.stock[order(s).item] >= order(s).count;
    if (canDeliver && !orderReady && !flight.movie) toast('Детали готовы. Отправьте заказ.');
    orderReady = canDeliver;
  }
  requestAnimationFrame(frame);
}
initHUD();
objective(s);
renderTools(ui);
updateSettings();
sync();
view.draw(s, 0);
$('loading').hidden = true;
document.body.dataset.ready = '1';
if (new URLSearchParams(location.search).has('goals')) pinned(false);
if (recovery) toast('Повреждённое сохранение отложено. Начата новая игра.', true);
if (!storage) save();
setInterval(save, 10000);
last = performance.now();
requestAnimationFrame(frame);
