import { cells, cliffs, deposits, ores, regions, regionTiles } from './world.js';
import { ITEMS, RAW_STAGE, isFluid } from './sim.js';
import { svg } from './glyphs.js';
import { icon } from './items.js';

const resources = [
  'iron',
  'copper',
  'quartz',
  'coal',
  'bauxite',
  'water',
  'oil',
  'sulfur',
  'lithium',
  'titanium',
  'iridium',
];
const shortName = (id) => ({ iron: 'Железо', copper: 'Медь' })[id] || ITEMS[id].name;
const number = (i) => String(i + 1).padStart(2, '0');
const cellsFree = (count) => {
  const suffix =
    count % 100 >= 11 && count % 100 <= 14
      ? 'свободных клеток'
      : count % 10 === 1
        ? 'свободная клетка'
        : [2, 3, 4].includes(count % 10)
          ? 'свободные клетки'
          : 'свободных клеток';
  return count + ' ' + suffix;
};
const coords = (p) => `X ${Math.round(p.x)} · Z ${Math.round(p.z)}`;
const position = (p) => p.x + ',' + p.z;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const jump = (p, label, cls, title) =>
  `<button data-act="jump ${position(p)}" class="atlas-${cls}" title="${title}" aria-label="${title}">${label}</button>`;

// The terrain is immutable. Occupancy is sampled when the modal opens.
const zones = regions.map((r, i) => ({ ...r, i, tiles: [], beds: deposits.filter((d) => d.region === i) }));
for (const k of cells) {
  const [x, z] = k.split(',').map(Number);
  const area = zones[regionTiles[k] || 0];
  const field = !!area.open && Math.max(Math.abs(x - area.x), Math.abs(z - area.z)) < area.open / 2;
  area.tiles.push({ x, z, k, field, rock: cliffs.has(k), ore: ores[k] });
}
function occupancy(zone, buildings) {
  let free = 0,
    open = 0;
  for (const tile of zone.tiles) {
    if (tile.rock || buildings[tile.k]) continue;
    free++;
    if (tile.field) open++;
  }
  return { free, open };
}

function directory(selected, counts) {
  return zones
    .map((zone, i) => {
      const square = zone.open ? `<em>${zone.open} × ${zone.open}</em>` : '';
      return `<div class="atlas-row${selected === zone ? ' atlas-active' : ''}">
      <button class="atlas-place" data-act="mapRegion ${i}" aria-pressed="${selected === zone}">
        <b style="--swatch:${zone.map}">${number(i)}</b>
        <span>${zone.name}<small>Свободно ${counts[i].free} ${square}</small></span>
      </button>
      ${jump(zone, svg('navigation', 16), 'go', 'Перелететь на остров «' + zone.name + '»')}
    </div>`;
    })
    .join('');
}

function results(matches) {
  return matches
    .map((d) => {
      const zone = zones[d.region];
      return jump(
        d,
        `<b style="--swatch:${zone.map}">${number(zone.i)}</b>
      <span>${zone.name}<small>${coords(d)}</small></span>${svg('navigation', 16)}`,
        'bed',
        'Перелететь к залежи «' + ITEMS[d.id].name + '» · ' + coords(d)
      );
    })
    .join('');
}

function details(zone, count, point) {
  const targets = resources
    .map((id) => {
      const local = zone.beds.filter((d) => d.id === id);
      if (!local.length) return '';
      const target = local.sort((a, b) => distance(point, a) - distance(point, b))[0];
      return jump(
        target,
        icon(id) + local.length,
        'resource',
        ITEMS[id].name + ' · Перелететь к ближайшей залежи на острове · ' + coords(target)
      );
    })
    .join('');
  const area = zone.open
    ? `<span>Площадка ${zone.open} × ${zone.open} · свободно ${count.open} из ${zone.open ** 2}</span>`
    : `<span>${cellsFree(count.free)}</span>`;
  return `<div class="atlas-summary">
      <div><h3>${zone.name}</h3><div class="atlas-area">${area}</div></div>
      ${jump(zone, svg('navigation', 15) + 'К центру', 'travel', 'Перелететь в центр · ' + coords(zone))}
      <div class="atlas-links"><span>К залежам</span>${targets}</div>
    </div>`;
}

export function atlas(ui) {
  const selected = zones[ui.region] || zones[0],
    filter = ui.ore,
    point = ui.point || selected;
  const counts = zones.map((zone) => occupancy(zone, ui.s.buildings));
  const matches = deposits
    .filter((d) => d.id === filter)
    .sort((a, b) => distance(point, a) - distance(point, b));
  const filters = resources
    .map(
      (id) =>
        `<button data-act="mapOre ${id}" title="${ITEMS[id].name}" aria-pressed="${id === filter}">${icon(id)}${shortName(id)}</button>`
    )
    .join('');
  const fields = zones
    .filter((z) => z.open)
    .sort((a, b) => counts[b.i].open - counts[a.i].open || distance(a, point) - distance(b, point));
  const next = fields[(fields.indexOf(selected) + 1) % fields.length];
  const note =
    (RAW_STAGE[filter] || 0) > ui.s.stage
      ? 'Добыча с этапа ' + (RAW_STAGE[filter] + 1)
      : isFluid(filter)
        ? 'Для добычи нужен насос'
        : 'Для добычи нужен бур';
  const guide = filter
    ? `<div class="atlas-key">${icon(filter)}<span>${note}</span></div>`
    : `<button class="atlas-key" data-act="mapRegion ${next.i}" title="Выбрать площадку · ${next.name}">
      ${svg('scan', 18)}<span>Площадки ${next.open} × ${next.open}</span>${svg('chevron-right', 15)}
    </button>`;
  return `<div class="panel-top">${svg('map', 22)}<h2>Карта архипелага</h2>
      <span class="atlas-meta">${zones.length} островов · ${deposits.length} залежей</span>
      <button class="close" data-act="close" aria-label="Закрыть">${svg('x', 20)}</button>
    </div>
    <div class="atlas-filters" role="group" aria-label="Поиск сырья">
      <button data-act="mapOre all" aria-pressed="${!filter}">${svg('earth', 19)}Все</button>${filters}
    </div>
    <div class="atlas-main">
      <div class="atlas-plot">
        <canvas aria-label="Перелёт по карте. Выберите точку или воспользуйтесь списком островов."></canvas>
        <button class="atlas-jump" hidden></button>
        ${guide}
        <div class="atlas-pos">${svg('crosshair', 15)}<span>${coords(point)}</span></div>
      </div>
      ${details(selected, counts[selected.i], point)}
      <aside class="atlas-list">
        <div class="atlas-caption">${filter ? ITEMS[filter].name + ' · ' + matches.length : 'Острова'}<span>${filter ? 'Ближайшие сверху' : 'Свободные клетки'}</span></div>
        <div class="atlas-scroll">${filter ? results(matches) : directory(selected, counts)}</div>
      </aside>
    </div>`;
}

const gold = '#ffbf36',
  aqua = '#80ffdc',
  navy = '#101c2a';
// Match the camera's compass and the minimap, including quarter-turns.
function projection(width, height, quarter) {
  const angle = 0.6155 + (quarter * Math.PI) / 2,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const sx = Math.min((width - 18) / 154, (height - 18) / 102);
  const sy = Math.min((height - 18) / 154, sx * 0.82);
  const project = ({ x, z }) => [width / 2 + (x * c - z * s) * sx, height / 2 + (x * s + z * c) * sy];
  const inverse = (u, v) => {
    const a = (u - width / 2) / sx,
      b = (v - height / 2) / sy;
    return { x: Math.round(a * c + b * s), z: Math.round(b * c - a * s) };
  };
  return { sx, sy, project, inverse, matrix: [sx * c, sy * s, -sx * s, sy * c, width / 2, height / 2] };
}

function circle(ctx, x, y, r, color, stroke, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (color) {
    ctx.fillStyle = color;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function terrain(ctx, ui, map) {
  ctx.save();
  ctx.transform(...map.matrix);
  ctx.beginPath();
  for (let n = -160; n <= 160; n += 8) {
    ctx.moveTo(-160, n);
    ctx.lineTo(160, n);
    ctx.moveTo(n, -160);
    ctx.lineTo(n, 160);
  }
  ctx.strokeStyle = '#6997bb20';
  ctx.lineWidth = 0.85 / map.sx;
  ctx.stroke();
  for (const zone of zones) {
    const active = zone.i === ui.region && !ui.ore;
    const edge = active ? gold : '#518ca2';
    const margin = (active ? 2.75 : 1.55) / map.sx;
    ctx.fillStyle = edge;
    for (const { x, z } of zone.tiles)
      ctx.fillRect(x - 0.5 - margin, z - 0.5 - margin, 1 + 2 * margin, 1 + 2 * margin);
    ctx.fillStyle = zone.map;
    const pad = 0.55 / map.sx;
    for (const { x, z } of zone.tiles) ctx.fillRect(x - 0.5 - pad, z - 0.5 - pad, 1 + 2 * pad, 1 + 2 * pad);
    for (const { x, z, rock, ore, field } of zone.tiles) {
      if (rock) ctx.fillStyle = '#132738cc';
      else if (ore) ctx.fillStyle = ui.ore ? '#0c182b99' : ITEMS[ore].color;
      else if (field) continue;
      else if ((x * 41 + z * 79) % 7 === 0) ctx.fillStyle = '#d3eeff19';
      else continue;
      ctx.fillRect(x - 0.53, z - 0.53, 1.06, 1.06);
    }
    if (zone.open) {
      const { x, z, open } = zone;
      ctx.fillStyle = '#0a1a2948';
      ctx.fillRect(x - open / 2, z - open / 2, open, open);
      ctx.lineWidth = 1.5 / map.sx;
      ctx.setLineDash([6 / map.sx, 4 / map.sx]);
      ctx.strokeStyle = aqua;
      ctx.strokeRect(x - open / 2, z - open / 2, open, open);
      ctx.setLineDash([]);
    }
  }
  for (const b of Object.values(ui.s.buildings)) {
    ctx.fillStyle = b.type === 'hub' ? 'white' : gold;
    ctx.fillRect(b.x - 0.57, b.z - 0.57, 1.14, 1.14);
  }
  ctx.restore();
}

function paint(canvas, ui) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const ctx = canvas.getContext('2d'),
    dpr = Math.max(1.5, Math.min(3, window.devicePixelRatio));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.scale(dpr, dpr);
  const map = projection(w, h, ui.view?.quarter || 0);
  terrain(ctx, ui, map);
  const r = Math.max(7, Math.min(map.sy * 3.15, 13));
  if (ui.ore) {
    ctx.fillStyle = '#06132277';
    ctx.fillRect(0, 0, w, h);
    for (const d of deposits.filter((d) => d.id === ui.ore)) {
      const [x, y] = map.project(d),
        color = ITEMS[d.id].color;
      circle(ctx, x, y, r + 3, '#ecfaff15', '#e8faff91');
      circle(ctx, x, y, r * 0.67, color, '#fff', 1.8);
    }
  } else {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.max(8, Math.round(r * 0.96))}px Onest, sans-serif`;
    for (const zone of zones) {
      const [x, y] = map.project(zone),
        selected = zone.i === ui.region;
      circle(ctx, x, y, r + 1, '#0c1a34b3', '#0e1e2c', 2);
      circle(ctx, x, y, r, selected ? gold : navy, selected ? '#fff5b4' : '#c6ebff', 1.5);
      ctx.fillStyle = selected ? navy : '#fff';
      ctx.fillText(number(zone.i), x, y + 0.6);
    }
  }
  if (ui.point) {
    const [u, v] = map.project(ui.point),
      a = r + 6;
    ctx.beginPath();
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        ctx.moveTo(u + dx * a, v + dy * a * 0.46);
        ctx.lineTo(u + dx * a, v + dy * a);
        ctx.lineTo(u + dx * a * 0.46, v + dy * a);
      }
    ctx.strokeStyle = navy;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  return map;
}

let watcher;
export function drawAtlas(ui) {
  const plot = document.querySelector('#modal .atlas-plot');
  if (!plot) return;
  const canvas = plot.querySelector('canvas'),
    button = plot.querySelector('.atlas-jump');
  const pos = plot.querySelector('.atlas-pos span'),
    origin = pos.textContent;
  const selected = document.querySelector('#modal .atlas-active');
  if (selected) selected.scrollIntoView({ block: 'nearest' });
  let map = paint(canvas, ui);
  watcher?.disconnect();
  let width = canvas.clientWidth,
    height = canvas.clientHeight;
  watcher = new ResizeObserver((_, observer) => {
    if (!canvas.isConnected || !canvas.clientWidth) {
      observer.disconnect();
      if (watcher === observer) watcher = undefined;
      return;
    }
    if (width === canvas.clientWidth && height === canvas.clientHeight) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    map = paint(canvas, ui);
  });
  watcher.observe(canvas);
  function target(e) {
    if (!map) return null;
    const rect = canvas.getBoundingClientRect(),
      u = e.clientX - rect.left,
      v = e.clientY - rect.top;
    if (ui.ore) {
      let closest = null,
        best = 18;
      for (const d of deposits)
        if (d.id === ui.ore) {
          const [x, y] = map.project(d),
            dist = Math.hypot(x - u, y - v);
          if (dist < best) {
            closest = d;
            best = dist;
          }
        }
      if (closest) return closest;
    }
    const point = map.inverse(u, v);
    return cells.has(position(point)) ? point : null;
  }
  function hover(point) {
    canvas.style.cursor = point ? 'crosshair' : 'default';
    if (!point) {
      pos.textContent = origin;
      return;
    }
    const id = position(point),
      ore = ores[id],
      zone = zones[regionTiles[id] || 0];
    pos.textContent = zone.name + (ore ? ' · ' + ITEMS[ore].name : '') + ' · ' + coords(point);
  }
  canvas.onpointermove = (e) => hover(target(e));
  canvas.onpointerleave = () => hover(null);
  canvas.onclick = (e) => {
    const point = target(e);
    if (!point) return;
    button.dataset.act = 'jump ' + position(point);
    button.click();
  };
}
