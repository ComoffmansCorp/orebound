// Fixed deposits keep the starter routes and saves reproducible.
export const SIZE = 23;
export const MAP_LIMIT = 85;
export function random(seed = 24112) {
  let x = seed;
  const next = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
  next.state = () => x;
  return next;
}
export const ores = {},
  cells = new Set(),
  cliffs = new Set();
const rng = random(8386);
const key = (x, z) => x + ',' + z;
for (let x = -SIZE; x <= SIZE; x++)
  for (let z = -SIZE; z <= SIZE; z++) {
    const r = Math.hypot(x, z),
      a = Math.atan2(z, x);
    const shore = 21 + 1.6 * Math.cos(5 * a) + Math.sin(a * 8) + rng() * 2;
    const pool =
      Math.hypot((x + 6) * 0.82, z + 5) < 2.78 + rng() * 0.52 ||
      Math.hypot((x - 8) * 0.82, z - 2) < 2.37 + rng() * 0.69 ||
      Math.hypot(x + 2, (z - 11) * 0.76) < 2.09 + rng() * 0.7 ||
      Math.hypot(x - 4, (z + 12) * 0.77) < 2.49 + rng() * 0.56;
    if (r < shore && !pool) cells.add(key(x, z));
  }
const patches = [
  ['iron', -5, 2, 1.56],
  ['copper', 4, -4, 1.67],
  ['quartz', -1, 5, 1.25],
  ['iron', 5, 1, 1.2],
  ['copper', -7, -1, 1.73],
  ['quartz', -2, -6, 1.58],
  ['iron', -7, 7, 2.1],
  ['iron', 1, -10, 1.9],
  ['copper', 6, 7, 2.1],
  ['quartz', 10, -3, 1.38],
  ['quartz', -11, 4, 1.7],
  ['copper', -5, -10, 1.52],
  ['iron', -12, -6, 1.85],
  ['quartz', -6, 13, 1.9],
  ['copper', 1, 16, 2.4],
  ['iron', 9, 13, 1.8],
  ['copper', 15, 4, 1.8],
  ['quartz', 16, -5, 1.85],
  ['iron', 10, -11, 2],
  ['quartz', -9, -14, 2],
  ['iron', -15, 7, 2.25],
  ['copper', -16, -5, 1.8],
  ['copper', 0, -17, 1.62],
  ['quartz', 5, 10, 1.2],
];
for (const [id, X, Z, R] of patches)
  for (let x = X - 3; x <= X + 3; x++)
    for (let z = Z - 3; z <= Z + 3; z++) {
      if (cells.has(key(x, z)) && Math.hypot(x - X, z - Z) < R + rng() * 0.6 - 0.27) ores[key(x, z)] = id;
    }
const ridges = [
  [-4, -3, 1.4],
  [-7, 5, 1.43],
  [1, -7, 1.33],
  [8, -1, 1.53],
  [3, 6, 1.43],
  [-3, 7, 1.26],
  [-8, -5, 2],
  [-14, -1, 2.6],
  [11, 8, 2],
  [-6, 17, 1.87],
  [-11, 10, 2.4],
  [-4, -16, 1.83],
  [8, -16, 1.49],
  [14, -9, 2.26],
  [14, 1, 1.65],
];
for (const k of cells) {
  let [x, z] = k.split(',').map(Number);
  if (!ores[k] && ridges.some(([a, b, r]) => Math.hypot(x - a, z - b) < r - 0.46 + rng() * 0.66))
    cliffs.add(k);
}
export const starter = [];
function add(type, x, z, dir = 0) {
  starter.push({ type, x, z, dir });
  cliffs.delete(key(x, z));
  if (type !== 'miner') delete ores[key(x, z)];
}
add('hub', 0, -1);
add('solar', -3, 0);
add('solar', -3, -1);
add('miner', -4, 2);
ores['-4,2'] = 'iron';
add('belt', -3, 2);
add('belt', -2, 2);
add('smelter', -1, 2);
add('belt', 0, 2, 3);
add('belt', 0, 1, 3);
add('belt', 0, 0, 3);
add('miner', 4, -3, 1);
ores['4,-3'] = 'copper';
add('belt', 4, -2, 1);
add('belt', 4, -1, 2);
add('smelter', 3, -1, 2);
add('belt', 2, -1, 2);
add('belt', 1, -1, 2);
export function obstruction(x, z) {
  const k = key(x, z);
  if (!cells.has(k)) return 'Здесь вода. Нужна твёрдая поверхность';
  if (cliffs.has(k)) return 'Здесь скала. Выберите свободное место';
  return null;
}

// Outlying territories use their own seed so the base island never shifts
// underneath a save from the first edition.
export const regions = [
  { name: 'Центральное плато', x: 0, z: 0, floor: '#3f6064', map: '#34515b' },
  { name: 'Охряные карьеры', x: -26, z: -26, floor: '#80513c', map: '#87583f' },
  { name: 'Солёные топи', x: 26, z: -26, floor: '#205e5f', map: '#236c66' },
  { name: 'Ледяной разлом', x: 26, z: 26, floor: '#5b708d', map: '#506685' },
  { name: 'Аметистовая гряда', x: -26, z: 26, floor: '#5c496e', map: '#695779' },
];
export const regionTiles = {};
export function regionAt(x, z) {
  const k = key(Math.round(x), Math.round(z));
  if (cells.has(k)) return regionTiles[k] ?? 0;
  // When the camera is over open water, use the closest district's name.
  let index = 0,
    dist = Infinity;
  for (let i = 0; i < regions.length; i++) {
    const r = regions[i],
      d = (x - r.x) ** 2 + (z - r.z) ** 2;
    if (d < dist) {
      dist = d;
      index = i;
    }
  }
  return index;
}
const fields = [
  [
    ['coal', -7, -3],
    ['bauxite', -1, -7],
    ['water', 4, -5],
    ['coal', 8, 2],
    ['water', -5, 3],
    ['bauxite', -1, 6],
    ['oil', 5, 7],
    ['sulfur', -8, 1],
  ],
  [
    ['oil', -7, -4],
    ['water', -2, -7],
    ['sulfur', 4, -6],
    ['lithium', 7, 0],
    ['water', 2, 3],
    ['oil', -4, 5],
    ['coal', 6, 7],
    ['bauxite', -8, 2],
  ],
  [
    ['titanium', -6, -6],
    ['water', 0, -7],
    ['lithium', 6, -4],
    ['sulfur', -7, 1],
    ['iridium', -4, 7],
    ['water', 2, 6],
    ['titanium', 8, 2],
    ['coal', -2, 2],
  ],
  [
    ['iridium', -6, -5],
    ['coal', -1, -7],
    ['titanium', 5, -5],
    ['oil', 8, 0],
    ['iridium', 5, 6],
    ['lithium', -2, 7],
    ['water', -6, 3],
    ['sulfur', -1, 0],
  ],
];
export const deposits = patches.map(([id, x, z]) => ({ id, x, z, region: 0 }));
const far = random(5335);
for (let i = 1; i < regions.length; i++) {
  const { x: cx, z: cz } = regions[i];
  for (let dx = -14; dx <= 14; dx++)
    for (let dz = -14; dz <= 14; dz++) {
      const a = Math.atan2(dz, dx),
        r = Math.hypot(dx, dz);
      if (r > 12.85 + 1.23 * Math.sin(a * 4 + i) + 0.93 * far()) continue;
      const k = key(cx + dx, cz + dz);
      if (cells.has(k)) continue;
      cells.add(k);
      regionTiles[k] = i;
      if (
        (r > 10.9 && far() < 0.22) ||
        ((dx === 2 || dx === 3) && dz >= -2 && dz <= 0) ||
        ((dz === 2 || dz === 1) && dx >= -10 && dx <= -9)
      )
        cliffs.add(k);
    }
  for (const [id, X, Z] of fields[i - 1]) {
    const x = cx + X,
      z = cz + Z;
    deposits.push({ id, x, z, region: i });
    for (let dx = -2; dx <= 2; dx++)
      for (let dz = -2; dz <= 2; dz++) {
        const k = key(x + dx, z + dz);
        if (!cells.has(k) || Math.hypot(dx, dz) > 1.55 + far() * 0.56) continue;
        ores[k] = id;
        cliffs.delete(k);
      }
  }
}

// Keep the first five islands byte-for-byte stable. The four outer plateaux
// have independent seeds, so adjusting a distant coastline never shifts a save.
const plateaux = [
  { name: 'Полярная равнина', x: 0, z: -56, floor: '#507b87', map: '#548696', open: 33 },
  { name: 'Пепельный массив', x: 56, z: 0, floor: '#5c516a', map: '#665972', open: 33 },
  { name: 'Янтарное плато', x: 0, z: 56, floor: '#91673e', map: '#a57847', open: 33 },
  { name: 'Малахитовая долина', x: -56, z: 0, floor: '#3c7155', map: '#41815c', open: 33 },
];
const industry = [
  ['water', 'lithium', 'titanium', 'iridium', 'titanium', 'coal', 'lithium', 'water', 'titanium', 'bauxite'],
  ['coal', 'titanium', 'iridium', 'water', 'coal', 'iridium', 'titanium', 'bauxite', 'coal', 'iridium'],
  ['bauxite', 'water', 'sulfur', 'oil', 'coal', 'bauxite', 'oil', 'sulfur', 'water', 'coal'],
  ['oil', 'water', 'lithium', 'sulfur', 'oil', 'lithium', 'water', 'bauxite', 'sulfur', 'oil'],
];
const beds = [
  [-21, -7],
  [-21, 0],
  [-21, 7],
  [-8, -21],
  [0, -21],
  [9, -21],
  [20, -13],
  [22, -4],
  [22, 4],
  [20, 13],
  [9, 21],
  [0, 21],
  [-8, 21],
];
for (const [i, r] of plateaux.entries()) {
  const region = regions.push(r) - 1;
  const seed = random(12471 + i * 591);
  const dx = Math.sign(r.x),
    dz = Math.sign(r.z);
  // u points away from the original colony. The near shore holds basic ores.
  const point = (u, v) => [r.x + dx * u - dz * v, r.z + dz * u + dx * v];
  const half = (r.open - 1) / 2;
  for (let u = -27; u <= 27; u++)
    for (let v = -27; v <= 27; v++) {
      const [x, z] = point(u, v);
      const a = Math.atan2(v, u);
      const d = Math.hypot((u - 1) ** 2, (v * 1.042) ** 2);
      const radius = 25.3 + 0.74 * Math.cos(5 * a + i) + 0.63 * Math.sin(9 * a - i) + 0.94 * (seed() - 0.5);
      if (d > radius ** 2) continue;
      const k = key(x, z),
        open = Math.max(Math.abs(u), Math.abs(v)) <= half;
      // Preserve a channel around the old islands, including the two inner
      // corners of each open square. A tunnel can span the narrow straits.
      if (u < 0 && !open) {
        let blocked = false;
        for (let sx = -2; sx <= 2 && !blocked; sx++)
          for (let sz = -2; sz <= 2; sz++) {
            const area = regionTiles[key(x + sx, z + sz)];
            if (area && area < 5) {
              blocked = true;
              break;
            }
          }
        if (blocked) continue;
      }
      cells.add(k);
      regionTiles[k] = region;
      if (!open && d > (radius - 2.1) ** 2 && seed() < 0.18) cliffs.add(k);
    }
  const types = ['iron', 'copper', 'quartz', ...industry[i]];
  for (const [j, [u, v]] of beds.entries()) {
    const [x, z] = point(u, v),
      id = types[j];
    deposits.push({ id, x, z, region });
    const along = u >= 20 || u < -16;
    for (let du = -3; du <= 3; du++)
      for (let dv = -3; dv <= 3; dv++) {
        if (Math.max(Math.abs(u + du), Math.abs(v + dv)) <= half) continue;
        const k = key(...point(u + du, v + dv));
        const distance = along ? Math.hypot(du, dv * 0.77) : Math.hypot(du * 0.77, dv);
        if (regionTiles[k] !== region || distance > 2.1 + seed() * 0.63) continue;
        ores[k] = id;
        cliffs.delete(k);
      }
  }
}
