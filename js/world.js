// Fixed deposits keep the starter routes and saves reproducible.
export const SIZE = 23;
export function random(seed = 24112) {
  let x = seed;
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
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
