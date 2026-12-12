import { stencils } from './items.js';
import * as T from '../vendor/three.module.min.js';
import { machine } from './machines.js';
import { DIR, ITEMS } from './sim.js';

const PI = Math.PI,
  material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const templates = new Map();
export function path(from, dir, t) {
  const [a, b] = DIR[from],
    [c, d] = DIR[dir];
  if (from === dir || (a === -c && b === -d)) return [c * (t - 0.5), d * (t - 0.5), c, d];
  let u = (t * PI) / 2,
    s = Math.sin(u),
    v = Math.cos(u);
  return [
    a * 0.5 * (s - 1) + c * 0.5 * (1 - v),
    b * 0.5 * (s - 1) + d * 0.5 * (1 - v),
    a * v + c * s,
    b * v + d * s,
  ];
}
function transport(type, from, dir) {
  const positions = [],
    colors = [];
  function tri(a, b, c, color) {
    positions.push(...a, ...b, ...c);
    const col = new T.Color(color);
    for (let j = 0; j < 3; j++) colors.push(col.r, col.g, col.b);
  }
  function quad(a, b, c, d, s) {
    tri(a, b, c, s);
    tri(a, c, d, s);
  }
  function paint(geo, color, x, y, z) {
    geo.translate(x, y, z);
    const g = geo.index ? geo.toNonIndexed() : geo,
      p = g.getAttribute('position');
    positions.push(...p.array);
    const c = new T.Color(color);
    for (let i = 0; i < p.count; i++) colors.push(c.r, c.g, c.b);
    if (g !== geo) g.dispose();
    geo.dispose();
  }
  function box(x, y, z, w, h, d, c) {
    paint(new T.BoxGeometry(w, h, d), c, x, y, z);
  }
  const dark = '#142237',
    sun = '#ffb91e',
    sil = '#91a5b6';
  function ribbon(lo, hi, offset) {
    function p(t, w, y) {
      const [x, z, dx, dz] = path(lo, hi, t);
      return [x - dz * w, y + offset * Math.sin(Math.PI * t), z + dx * w];
    }
    function rail(t0, t1, z0, z1, h, top, c) {
      const a = p(t0, z0, h),
        b = p(t0, z1, h),
        d = p(t1, z0, h),
        e = p(t1, z1, h);
      const f = p(t0, z0, top),
        g = p(t0, z1, top),
        j = p(t1, z0, top),
        k = p(t1, z1, top);
      quad(f, g, k, j, c);
      quad(a, f, j, d, c);
      quad(b, g, k, e, c);
      quad(a, b, g, f, c);
      quad(d, e, k, j, c);
    }
    for (let i = 0; i < 8; i++) {
      const l = i / 8,
        r = (i + 1) / 8;
      rail(l, r, -0.315, 0.315, 0.042, 0.127, dark);
      rail(l + 0.008, r - 0.008, -0.239, 0.239, 0.126, 0.159, '#394859');
      for (const s of [-1, 1]) {
        rail(l, r, 0.242 * s, 0.315 * s, 0.11, 0.203, i === 1 || i === 6 ? sun : '#667889');
        rail(l, r, 0.243 * s, 0.265 * s, 0.202, 0.209, i === 1 || i === 6 ? '#ffde65' : sil);
      }
    }
    for (const s of [-1, 1]) {
      quad(
        p(0.31, s * 0.151, 0.166),
        p(0.48, s * 0.151, 0.166),
        p(0.7, 0, 0.166),
        p(0.53, 0, 0.166),
        '#ffd043'
      );
    }
  }
  if (type === 'pipe') {
    const ring = (t, r, j) => {
      const [x, z, dx, dz] = path(from, dir, t),
        a = (j * PI) / 5;
      return [x - r * dz * Math.cos(a), 0.228 + r * Math.sin(a), z + r * dx * Math.cos(a)];
    };
    for (let j = 0; j < 10; j++)
      for (let i = 0; i < 10; i++) {
        const t0 = i / 10,
          t1 = t0 + 0.1,
          r = i === 1 || i === 8 ? 0.212 : 0.168;
        const c = r > 0.2 ? '#f3a927' : j === 2 ? '#49ffd5' : j === 4 ? '#264656' : '#5790ab';
        quad(ring(t0, r, j), ring(t1, r, j), ring(t1, r, j + 1), ring(t0, r, j + 1), c);
        if (r > 0.2)
          for (const t of [t0, t1])
            quad(ring(t, r, j), ring(t, r, j + 1), ring(t, 0.168, j + 1), ring(t, 0.168, j), '#344c62');
      }
    const [x, z, dx, dz] = path(from, dir, 0.5);
    box(x, 0.068, z, 0.48, 0.12, 0.48, dark);
    tri(
      [x + 0.18 * dx, 0.41, z + 0.18 * dz],
      [x - 0.125 * dx - dz * 0.106, 0.41, z - 0.125 * dz + dx * 0.106],
      [x - 0.125 * dx + dz * 0.106, 0.41, z - 0.125 * dz - dx * 0.106],
      '#d2fff9'
    );
  }
  if (type === 'belt') ribbon(from, dir, 0);
  if (type === 'bridge') {
    ribbon(0, 0, 0);
    ribbon(1, 1, 0.36);
  }
  if (type === 'tunnel') {
    ribbon(0, 0, 0);
    for (const z of [-0.35, 0.35]) {
      box(0, 0.27, z, 0.73, 0.5, 0.122, dark);
      box(0, 0.33, z, 0.5, 0.42, 0.158, '#ffaa11');
      box(-0.3, 0.39, z, 0.13, 0.36, 0.15, sil);
      box(0.3, 0.39, z, 0.13, 0.36, 0.15, sil);
    }
    box(0, 0.579, 0, 0.81, 0.096, 0.89, '#57657e');
    box(0, 0.639, 0, 0.699, 0.045, 0.81, dark);
    for (const x of [-0.23, 0, 0.23])
      for (const s of [-1, 1]) {
        quad(
          [x - 0.09, 0.67, s * 0.221],
          [x + 0.015, 0.67, s * 0.221],
          [x + 0.145, 0.67, 0],
          [x + 0.038, 0.67, 0],
          '#ffb432'
        );
      }
    for (const x of [-0.4, 0.4]) box(x, 0.556, 0, 0.035, 0.035, 0.42, '#50ffe0');
  }
  if (type === 'loader' || type === 'splitter' || type === 'sorter') {
    box(0, 0.09, 0, 0.88, 0.18, 0.88, dark);
    box(0, 0.18, 0, 0.805, 0.07, 0.805, '#64798c');
    paint(new T.CylinderGeometry(0.358, 0.36, 0.065, 16), dark, 0, 0.241, 0);
    for (let s of [-1, 1])
      for (let t of [-1, 1]) {
        box(
          s * 0.354,
          0.213,
          t * 0.35,
          0.136,
          0.105,
          0.15,
          type === 'loader' ? '#45eac3' : type === 'sorter' ? '#cf79ff' : sun
        );
        box(s * 0.354, 0.27, t * 0.35, 0.053, 0.012, 0.05, dark);
      }
    if (type === 'sorter') {
      paint(new T.CylinderGeometry(0.132, 0.172, 0.12, 8), '#8349d3', 0, 0.32, 0);
      paint(new T.CylinderGeometry(0.089, 0.089, 0.065, 8), '#f8c9ff', 0, 0.4, 0);
      for (const s of [-1, 1]) box(-0.26, 0.33, s * 0.3, 0.16, 0.28, 0.09, '#b2a1e1');
    }
    if (type === 'loader') {
      box(-0.12, 0.346, 0, 0.41, 0.19, 0.54, '#2cb399');
      box(-0.14, 0.47, 0, 0.42, 0.065, 0.58, '#bdf9f9');
      box(-0.14, 0.51, 0, 0.245, 0.023, 0.34, dark);
      for (let j = -1; j < 2; j++) box(-0.14, 0.526, j * 0.093, 0.192, 0.02, 0.038, '#42f2cd');
    }
    for (const [x, z] of type === 'loader' ? [DIR[0]] : DIR.slice(0, 2).concat([DIR[3]])) {
      tri(
        [0.4 * x, 0.28, 0.4 * z],
        [0.16 * x + 0.115 * z, 0.28, 0.16 * z - 0.115 * x],
        [0.16 * x - 0.115 * z, 0.28, 0.16 * z + 0.115 * x],
        sun
      );
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, material);
  mesh.castShadow = mesh.receiveShadow = true;
  if (['splitter', 'loader', 'sorter', 'tunnel'].includes(type)) mesh.rotation.y = (-dir * PI) / 2;
  return mesh;
}
export function model(type, dir = 0, from = dir) {
  if (!['belt', 'pipe', 'loader', 'bridge', 'splitter', 'sorter', 'tunnel'].includes(type))
    return machine(type, dir);
  let k = type + dir + from;
  if (!templates.has(k)) templates.set(k, transport(type, from, dir));
  return templates.get(k).clone();
}
export function incoming(s, b) {
  for (const d of [b.dir, (b.dir + 1) % 4, (b.dir + 3) % 4]) {
    const [a, c] = DIR[d],
      other = s.buildings[b.x - a + ',' + (b.z - c)];
    if (
      other &&
      (b.type === 'pipe') === (other.type === 'pipe' || other.type === 'pump') &&
      ((other.dir === d && !['hub', 'solar', 'lab', 'depot', 'reactor'].includes(other.type)) ||
        other.type === 'bridge' ||
        (other.type === 'splitter' && (other.dir + 2) % 4 !== d))
    )
      return d;
  }
  return b.dir;
}
export function parcel(id) {
  if (templates.has(id)) return templates.get(id).clone();
  const group = new T.Group();
  function add(geo, x, y, z, c) {
    let m = new T.Mesh(geo, new T.MeshLambertMaterial({ color: c }));
    m.position.set(x, y, z);
    m.castShadow = true;
    group.add(m);
    return m;
  }
  const color = ITEMS[id].color;
  if (id.startsWith('part')) {
    const { dir, shape } = ITEMS[id];
    const polygon = new T.Shape(
      stencils[shape].map(([x, y]) => new T.Vector2((x - 24) * 0.008, (24 - y) * 0.008))
    );
    const geometry = new T.ExtrudeGeometry(polygon, {
      depth: 0.052,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 1,
    });
    geometry.rotateX(-PI / 2);
    geometry.rotateY((-dir * PI) / 2);
    add(geometry, 0, 0.02, 0, color);
  } else if (id === 'water' || id === 'oil') {
    add(new T.IcosahedronGeometry(0.088, 1), 0, 0.068, 0, id === 'water' ? '#69e7ff' : '#bc70ff');
  } else if (
    ['iron', 'copper', 'quartz', 'coal', 'lithium', 'titanium', 'sulfur', 'bauxite', 'iridium'].includes(id)
  ) {
    add(new T.DodecahedronGeometry(0.143), -0.047, 0.115, 0.014, color);
    add(new T.IcosahedronGeometry(0.115), 0.067, 0.105, 0.039, color);
    add(new T.IcosahedronGeometry(0.094), 0.015, 0.15, -0.06, color);
  } else if (id === 'wire') {
    for (let j = -1; j < 2; j++)
      add(new T.TorusGeometry(0.102, 0.046, 5, 10), 0, 0.136, j * 0.079, j ? '#ee712b' : '#ffb545');
  } else {
    add(new T.BoxGeometry(0.32, 0.08, 0.23), 0, 0.048, 0, color);
    add(new T.BoxGeometry(0.29, 0.06, 0.22), 0, 0.119, 0, color);
    add(new T.BoxGeometry(0.056, 0.16, 0.238), 0, 0.081, 0, id === 'plate' ? '#718ead' : '#e39329');
  }
  templates.set(id, group);
  return group.clone();
}
