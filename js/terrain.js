import * as T from '../vendor/three.module.min.js';
import { random, ores, cells, cliffs, regionTiles, regions, MAP_LIMIT } from './world.js';

const TAU = Math.PI * 2;
const rockColors = {
  iron: ['#27658a', '#31c6f7', '#acf9ff'],
  copper: ['#a64c27', '#ff8832', '#ffe298'],
  coal: ['#10151c', '#344254', '#8b98a9'],
  bauxite: ['#722f1b', '#d94127', '#ffb67c'],
  sulfur: ['#8c5a15', '#ffe12e', '#fffacf'],
  lithium: ['#207246', '#30e481', '#ceffbd'],
  titanium: ['#457291', '#c9dded', '#ffffff'],
  iridium: ['#7c2173', '#ec42bc', '#ffe0f4'],
  water: ['#1340a4', '#3396ff', '#acfbff'],
  oil: ['#211c37', '#343452', '#d294ff'],
  quartz: ['#613da1', '#b66aff', '#ffd1ff'],
};
const cache = new Map();
function shade(c, a = 1) {
  if (typeof c === 'string') {
    if (!cache.has(c)) cache.set(c, new T.Color(c));
    c = cache.get(c);
  }
  return new T.Color(c.r * a, c.g * a, c.b * a);
}
// Geometry is batched by chunk. Small stones, grass blades and crystal faces
// share a vertex-colour material rather than thousands of scene objects.
const stoneMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const floorMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
class Batch {
  p = [];
  c = [];
  tri(a, b, c, s, t = s, u = s) {
    this.p.push(...a, ...b, ...c);
    this.c.push(s.r, s.g, s.b, t.r, t.g, t.b, u.r, u.g, u.b);
  }
  quad(a, b, c, d, s, t = s) {
    this.tri(a, b, c, s, s, t);
    this.tri(a, c, d, s, t, t);
  }
  mesh(material = stoneMat) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, material);
    m.castShadow = material === stoneMat;
    m.receiveShadow = true;
    return m;
  }
}
function ring(x, y, z, r, n, a, rng, jitter = 0, ratio = 1) {
  return Array.from({ length: n }, (_, i) => {
    const angle = a + (i * TAU) / n,
      w = r * (1 + jitter * (rng() - 0.5));
    return [x + w * Math.cos(angle), y, z + ratio * w * Math.sin(angle)];
  });
}
function form(batch, rings, palette, rng) {
  const n = rings[0].length;
  for (let j = 1; j < rings.length; j++) {
    const low = rings[j - 1],
      hi = rings[j];
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n,
        tone = 0.76 + 0.38 * rng();
      batch.quad(low[k], low[i], hi[i], hi[k], shade(palette[j - 1], tone), shade(palette[j], tone));
    }
  }
  let top = rings.at(-1),
    c = shade(palette.at(-1), 1.08);
  for (let j = 2; j < n; j++) batch.tri(top[0], top[j], top[j - 1], c);
}
function rock(batch, x, z, r, h, rng, large = false) {
  let a = rng() * TAU,
    n = large ? 6 : 5;
  let pal = large ? ['#172633', '#23313e', '#304452', '#476271'] : ['#223440', '#485f68', '#536873'];
  const light = 0.63 + rng() * 0.55;
  const rings = large
    ? [
        [1, -0.28],
        [1, 0.5],
        [0.93, 0.91],
        [0.76, 1],
      ]
    : [
        [1, -0.1],
        [0.85, 0.56],
        [0.54, 1],
      ];
  form(
    batch,
    rings.map(([ra, ha]) => ring(x, h * ha, z, ra * r, n, a, rng, 0.32, 0.88)),
    pal.map((c) => shade(c, light)),
    rng
  );
}
function crystal(batch, x, z, r, h, pal, rng) {
  const a = rng() * TAU,
    dx = Math.sin(a) * h * 0.36,
    dz = Math.cos(a) * h * 0.36;
  const layers = [
    [1, -0.014],
    [0.9, h * 0.68],
    [0.73, h * 0.78],
    [0.08, h],
  ];
  form(
    batch,
    layers.map(([ra, y]) => ring(x + (dx * y) / h, y, z + (dz * y) / h, r * ra, 5, a, rng, 0.15)),
    [pal[0], pal[1], shade(pal[1], 1.28), pal[2]],
    rng
  );
}
function sprout(batch, x, z, rng, sz, pink) {
  const n = 4 + Math.floor(rng() * 6),
    ht = sz * (0.1 + 0.19 * rng()),
    col = pink ? '#ff8b67' : rng() < 0.35 ? '#77dcc0' : '#3aa8a6';
  for (let i = 0; i < n; i++) {
    let a = (i * TAU) / n,
      dx = Math.cos(a) * ht,
      dz = Math.sin(a) * ht,
      h = ht * (0.5 + 0.7 * rng());
    let mx = x + dx * 0.44,
      mz = z + dz * 0.44;
    let tip = [x + dx * 0.61, h, z + dz * 0.61],
      l = [mx - dz * 0.17, h * 0.5, mz + dx * 0.17],
      r = [mx + dz * 0.17, h * 0.5, mz - dx * 0.17];
    batch.tri([x, 0, z], l, r, shade('#173444'), shade(col, 0.48), shade(col, 0.28));
    batch.tri(r, l, tip, shade(col, 0.28), shade(col, 0.48), shade(col, 1.35));
  }
}
function deposit(id, rng) {
  const batch = new Batch(),
    pal = rockColors[id];
  if (id === 'water' || id === 'oil') {
    const tone = id === 'water' ? '#86eaff' : '#b57bdf';
    form(
      batch,
      [
        ring(0, -0.015, 0, 0.62, 9, 0, rng, 0.15),
        ring(0, 0.039, 0, 0.49, 9, 0, rng, 0.21),
        ring(0, 0.065, 0, 0.38, 9, 0, rng, 0.14),
      ],
      [pal[0], tone, pal[1]],
      rng
    );
    for (let j = 0; j < 7; j++) {
      const x = rng() * 0.69 - 0.345,
        z = rng() * 0.66 - 0.33,
        r = 0.026 + rng() * 0.041;
      form(
        batch,
        [ring(x, 0.059, z, r, 6, 0, rng), ring(x, 0.07 + r, z, r * 0.62, 6, 0, rng)],
        [pal[1], pal[2]],
        rng
      );
    }
    return batch.mesh();
  }
  for (let i = 0; i < 19; i++) {
    let x = (rng() - 0.5) * 0.88,
      z = (rng() - 0.5) * 0.88,
      r = 0.05 + 0.13 * rng();
    form(
      batch,
      [ring(x, -0.01, z, r, 5, 0, rng, 0.6), ring(x, r * 0.54, z, r * 0.65, 5, 0, rng, 0.32)],
      [pal[0], shade(pal[1], 0.2 + rng() * 0.45)],
      rng
    );
  }
  const size = 0.55 + 0.65 * rng();
  for (let i = 0; i < 9; i++) {
    let x = (rng() - 0.5) * 0.8,
      z = (rng() - 0.5) * 0.8;
    let r = i === 0 ? 0.175 : 0.053 + rng() * 0.075;
    crystal(batch, x, z, r, (0.12 + 2.6 * r * rng() + r) * size, pal, rng);
  }
  return batch.mesh();
}
function terrainTile(x, z, ground, batch, rng, low = false) {
  const k = x + ',' + z,
    ore = ores[k],
    cliff = cliffs.has(k);
  const shore = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ].some(([vx, vz]) => !cells.has(x + vx + ',' + (z + vz)));
  let moisture = (Math.sin(x * 0.81 - z * 0.43) + Math.sin(z * 1.6) + Math.cos(x * 1.8 + z * 1.2)) / 6 + 0.5;
  let climate = shade('#37404f').lerp(shade('#3f6064'), moisture);
  if (regionTiles[k]) climate.lerp(shade(regions[regionTiles[k]].floor), 0.61 + 0.28 * moisture);
  if (shore) climate.lerp(shade('#206973'), 0.48);
  if (ore) climate.lerp(shade(rockColors[ore][0]), 0.48);
  if (cliff) climate.multiplyScalar(0.48);
  const g = shade(climate, 0.94 + 0.12 * rng()),
    x0 = x - 0.5,
    x1 = x + 0.5,
    z0 = z - 0.5,
    z1 = z + 0.5;
  // Irregular triangulation and scattered mineral flakes, all flat for building.
  const corners = [
    [x0, 0, z0],
    [x0, 0, z1],
    [x1, 0, z1],
    [x1, 0, z0],
  ];
  const mid = [x + rng() * 0.6 - 0.3, 0, z + rng() * 0.6 - 0.3];
  for (let i = 0; i < 4; i++) {
    const a = corners[i],
      b = corners[(i + 1) % 4];
    ground.tri(
      a,
      b,
      mid,
      shade(g, 0.88 + 0.2 * rng()),
      shade(g, 0.92 + 0.16 * rng()),
      shade(g, 0.91 + 0.2 * rng())
    );
    if (shore) batch.quad([a[0], -0.66, a[2]], [b[0], -0.66, b[2]], b, a, shade('#153046'), shade('#396473'));
  }
  // The distant ring of the panorama only needs ground and major silhouettes.
  if (low) {
    if (cliff) rock(batch, x, z, 0.59, 1.04, rng, true);
    return;
  }
  const region = regions[regionTiles[k]];
  const plain = region?.open && Math.max(Math.abs(x - region.x), Math.abs(z - region.z)) < region.open / 2;
  for (let i = 0; i < (plain ? 9 : region ? 14 : 28); i++) {
    let X = x0 + rng(),
      Z = z0 + rng(),
      r = 0.006 + 0.027 * rng() ** 2;
    let c = shade(g, rng() > 0.45 ? 0.58 : 1.55);
    ground.tri([X - r, 0.001, Z], [X, 0.001, Z + r], [X + r, 0.001, Z - r * 0.3], c);
  }
  if (plain) return;
  if (cliff) {
    rock(batch, x, z, 0.59, 0.56 + rng() * 0.94, rng, true);
    for (let i = 0; i < 6; i++)
      rock(
        batch,
        x + 0.42 * Math.cos(i),
        z + 0.42 * Math.sin(i),
        0.19 + 0.23 * rng(),
        0.13 + 0.61 * rng(),
        rng,
        true
      );
  }
  let growth = shore || cliff || moisture > 0.69 || rng() < 0.09;
  for (let i = 0, n = growth ? 11 : 3; i < n; i++) {
    let X = x0 + rng(),
      Z = z0 + rng(),
      r = 0.014 + rng() ** 2 * (growth ? 0.118 : 0.053);
    rock(batch, X, Z, r, r * (rng() * 0.7 + 0.27), rng);
  }
  if (!ore && growth) {
    let cx = x + 0.88 * (rng() - 0.5),
      cz = z + 0.88 * (rng() - 0.5),
      pink = rng() < 0.15;
    for (let i = 0; i < 6; i++)
      sprout(
        batch,
        cx + (rng() - 0.5) * 0.54,
        cz + (rng() - 0.5) * 0.53,
        rng,
        rng() * (shore ? 1.52 : 1.02) + 0.15,
        pink
      );
  }
}
export function landscape(scene) {
  const chunks = new Map(),
    deposits = {},
    rng = random(729);
  let occupied = {};
  const depositsByType = {};
  for (const id of Object.keys(rockColors)) {
    const gen = ['iron', 'copper', 'quartz'].includes(id) ? rng : random(id.charCodeAt(1) * 23 + id.length);
    depositsByType[id] = Array.from({ length: 6 }, () => deposit(id, gen));
  }
  // Keep the original central island's random stream, including its tufts
  // and individual crystals. Retain the seed for rebuilding an evicted tile.
  for (const k of cells) {
    const [x, z] = k.split(',').map(Number);
    const ix = Math.floor(x / 5),
      iz = Math.floor(z / 5);
    const id = ix + ',' + iz + ':' + (regionTiles[k] ?? 0);
    let chunk = chunks.get(id);
    if (!chunk) {
      chunk = { cx: ix * 5 + 2, cz: iz * 5 + 2, tiles: [], ores: [], seed: 63 + x * 691 + z * 277 };
      chunks.set(id, chunk);
    }
    if (!regionTiles[k]) {
      chunk.tiles.push([x, z, rng.state()]);
      chunk.first ??= [new Batch(), new Batch()];
      terrainTile(x, z, ...chunk.first, rng);
    } else {
      chunk.tiles.push([x, z]);
    }
    if (ores[k]) {
      chunk.ores.push({
        k,
        x,
        z,
        prefab: depositsByType[ores[k]][Math.floor(rng() * 6)],
        angle: rng() * TAU,
      });
    }
  }
  function load(chunk, low) {
    const [ground, detail] = chunk.first ?? [new Batch(), new Batch()];
    if (!chunk.first) {
      const gen = random(chunk.seed);
      for (const [x, z, seed] of chunk.tiles)
        terrainTile(x, z, ground, detail, seed === undefined ? gen : random(seed), low);
    }
    const group = (chunk.group = new T.Group());
    group.add(ground.mesh(floorMat));
    if (detail.p.length) group.add(detail.mesh());
    for (const { k, x, z, prefab, angle } of chunk.ores) {
      const m = prefab.clone();
      m.position.set(x, 0, z);
      m.rotation.y = angle;
      m.visible = !occupied[k];
      deposits[k] = m;
      group.add(m);
    }
    chunk.low = low;
    scene.add(group);
  }
  function unload(chunk) {
    chunk.group.removeFromParent();
    // The ore models and materials remain shared across all islands.
    for (const { k } of chunk.ores) {
      deposits[k].removeFromParent();
      delete deposits[k];
    }
    for (const m of chunk.group.children) m.geometry.dispose();
    chunk.group = null;
  }
  function occupy(buildings) {
    occupied = buildings;
    for (const [k, m] of Object.entries(deposits)) m.visible = !occupied[k];
  }
  // A five-cell margin covers partial chunks. The extra outer band prevents
  // rebuilding the same chunk repeatedly when panning back and forth.
  function reveal(cx, cz, d) {
    let changed = false;
    for (const chunk of chunks.values()) {
      const dist = (chunk.cx - cx) ** 2 + (chunk.cz - cz) ** 2;
      const visible = dist <= (d + 5) ** 2;
      const low = d > 24 && dist > (chunk.low ? 21 : 25) ** 2;
      if (chunk.group && ((!visible && dist > (d + 10) ** 2) || (visible && chunk.low !== low))) {
        unload(chunk);
        changed = true;
      }
      if (visible && !chunk.group) {
        load(chunk, low);
        changed = true;
      }
      chunk.first = null;
      if (chunk.group && chunk.group.visible !== visible) {
        chunk.group.visible = visible;
        changed = true;
      }
    }
    return changed;
  }
  reveal(0, 0, 16);
  const sea = new T.Mesh(
    new T.PlaneGeometry(2 * (MAP_LIMIT + 155), 2 * (MAP_LIMIT + 155)),
    new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, haze: { value: 0 } },
      vertexShader: `
    varying vec2 xz;
    varying vec3 eyePosition;
    void main(){
      xz=position.xy;
      vec4 mv=modelViewMatrix*vec4(position,1.);
      eyePosition=mv.xyz;
      gl_Position=projectionMatrix*mv;
    }`,
      fragmentShader: `
    varying vec2 xz;
    uniform float uTime,haze;
    varying vec3 eyePosition;
    void main(){
      vec2 p=xz;
      float w=sin(p.x*3.+sin(p.y*11.+uTime)*.58+uTime*.5)+sin(p.y*16.+sin(p.x*5.-uTime*.6)*.6);
      float v=.5+.24*w;
      vec3 c=mix(vec3(.002,.021,.051),vec3(.008,.139,.174),v);
      c+=smoothstep(.936,.982,v)*vec3(.02,.26,.23);
      c=mix(c,vec3(.184,.316,.44),haze*smoothstep(10.,49.,length(eyePosition)));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
    })
  );
  sea.rotation.x = -Math.PI * 0.5;
  sea.position.y = -0.32;
  scene.add(sea);
  const span = 2 * MAP_LIMIT + 1;
  const grid = new T.GridHelper(span, span, 0xace3fe, 0xace3fe);
  grid.position.y = 0.008;
  grid.material.transparent = true;
  grid.material.opacity = 0.085;
  grid.material.depthWrite = false;
  scene.add(grid);
  return { deposits, grid, sea, reveal, occupy };
}
