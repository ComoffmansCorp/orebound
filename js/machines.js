import * as THREE from '../vendor/three.module.min.js';

// Geometry is baked once per design. Each moving assembly only needs one
// lit mesh and, where present, one unlit mesh for the LEDs and hot surfaces.
const shells = new THREE.MeshLambertMaterial({ vertexColors: true });
const lamps = new THREE.MeshBasicMaterial({ vertexColors: true });
const designs = new Map();
const pi = Math.PI,
  tau = pi * 2,
  sides = [-1, 1];
const ink = 0x101b2c,
  rubber = 0x1e2b3c,
  steel = 0x40536b,
  edge = 0x8094ac,
  chrome = 0xc3d2db;
const ivory = 0xe9f0e9,
  gold = 0xffb20a,
  yellow = 0xffcb25,
  ochre = 0xcc6004,
  coral = 0xf4421d;
const teal = 0x14bebe,
  violet = 0x9861fa,
  lime = 0x8ac825;
const glow = (c) => 0x1000000 | c;
const ice = glow(0xd0ffff),
  cyan = glow(0x24edff),
  blue = glow(0x008df5);
const amber = glow(0xffb30c),
  red = glow(0xff4728),
  green = glow(0x6fff85);

function compile(draw, position = [0, 0, 0], tick = null) {
  const buffers = [
      { p: [], c: [] },
      { p: [], c: [] },
    ],
    children = [];
  let transform = new THREE.Matrix4();

  function at([x, y, z], [rx, ry, rz], drawLocal) {
    const parent = transform;
    const frame = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
    frame.setPosition(x, y, z);
    transform = new THREE.Matrix4().multiplyMatrices(parent, frame);
    drawLocal();
    transform = parent;
  }

  function radial(n, r, h, drawLocal, phase = 0) {
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n + phase;
      at([r * Math.sin(a), h, r * Math.cos(a)], [0, a, 0], () => drawLocal(i));
    }
  }

  function part(offset, animate, drawPart) {
    children.push(compile(drawPart, offset, animate));
  }

  function point(x, y, z) {
    return new THREE.Vector3(x, y, z).applyMatrix4(transform);
  }

  // Counterclockwise cross-sections as seen from below. Darker lower edges
  // make contact shadows legible even when the icon spans only a few pixels.
  function loft(color, sections, cap = true) {
    const emissive = color > 0xffffff;
    const base = new THREE.Color(color & 0xffffff);
    const { p, c } = buffers[+emissive];
    function triangle(a, b, d, shade = 1) {
      const k = emissive ? 1 : shade;
      for (const v of [a, b, d]) {
        p.push(v.x, v.y, v.z);
        c.push(base.r * k, base.g * k, base.b * k);
      }
    }
    const last = sections.length - 1,
      n = sections[0].length;
    if (cap) {
      const lo = sections[0],
        hi = sections[last];
      for (let j = 2; j < n; j++) {
        triangle(lo[0], lo[j - 1], lo[j], 0.62);
        triangle(hi[0], hi[j], hi[j - 1]);
      }
    }
    for (let j = 0; j < last; j++) {
      const lo = sections[j],
        hi = sections[j + 1];
      const shade = last === 3 ? [0.57, 0.95, 1.14][j] : 0.97;
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        triangle(lo[i], hi[i], hi[next], shade);
        triangle(lo[i], hi[next], lo[next], shade);
      }
    }
  }

  function box(color, x, y, z, w, h, d, cut = 0, bevel = 0) {
    const b = Math.min(bevel, 0.42 * h, 0.36 * w, 0.36 * d);
    function ring(yy, inset) {
      const X = w * 0.5 - inset,
        Z = d * 0.5 - inset;
      const t = Math.min(cut - inset * 0.55, X * 0.98, Z * 0.98);
      const points = cut
        ? [
            [-X + t, -Z],
            [X - t, -Z],
            [X, -Z + t],
            [X, Z - t],
            [X - t, Z],
            [-X + t, Z],
            [-X, Z - t],
            [-X, -Z + t],
          ]
        : [
            [-X, -Z],
            [X, -Z],
            [X, Z],
            [-X, Z],
          ];
      return points.map(([u, v]) => point(x + u, y + yy, z + v));
    }
    loft(
      color,
      b
        ? [ring(-h / 2, b), ring(-h / 2 + b, 0), ring(h / 2 - b, 0), ring(h / 2, b)]
        : [ring(-h / 2, 0), ring(h / 2, 0)]
    );
  }

  function lathe(color, x, y, z, profile, n, cap) {
    const sections = profile.map(([r, dy]) =>
      Array.from({ length: n }, (_, i) => {
        const a = ((i + 0.5) * tau) / n;
        return point(x + r * Math.cos(a), y + dy, z + r * Math.sin(a));
      })
    );
    loft(color, sections, cap);
  }

  function cyl(color, x, y, z, r, h, top = r, n = 12, b = 0) {
    const B = Math.min(b, h * 0.42, r * 0.7, top * 0.7);
    lathe(
      color,
      x,
      y,
      z,
      B
        ? [
            [r - B, -h / 2],
            [r, -h / 2 + B],
            [top, h / 2 - B],
            [top - B, h / 2],
          ]
        : [
            [r, -h / 2],
            [top, h / 2],
          ],
      n,
      true
    );
  }

  function ring(color, x, y, z, r, thickness, h, n = 20) {
    const a = r - thickness;
    lathe(
      color,
      x,
      y,
      z,
      [
        [r, -h / 2],
        [r, h / 2],
        [a, h / 2],
        [a, -h / 2],
        [r, -h / 2],
      ],
      n,
      false
    );
  }

  function pipe(color, p1, p2, r, n = 8) {
    const v = new THREE.Vector3(...p2).sub(new THREE.Vector3(...p1));
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize());
    const frame = new THREE.Matrix4().makeRotationFromQuaternion(q);
    frame.setPosition(...p1.map((x, i) => (x + p2[i]) / 2));
    const parent = transform;
    transform = new THREE.Matrix4().multiplyMatrices(parent, frame);
    cyl(color, 0, 0, 0, r, v.length(), r, n);
    transform = parent;
  }

  function hazard(x, y, z, count = 3, w = 0.07, h = 0.042) {
    box(ink, x, y, z, w * (count + 0.45), 0.013, h);
    for (let j = 0; j < count; j++) {
      at([x + w * (j - (count - 1) * 0.5), y + 0.008, z], [0, -0.45, 0], () => {
        box(yellow, 0, 0, 0, w * 0.5, 0.007, h * 0.94);
      });
    }
  }

  // Every factory port lines up with the conveyor's running surface.
  function port(color, inset = 0.493, light = cyan) {
    box(rubber, inset - 0.095, 0.208, 0, 0.187, 0.31, 0.525, 0.028, 0.019);
    box(ink, inset - 0.012, 0.216, 0, 0.022, 0.2, 0.386);
    box(steel, inset - 0.028, 0.117, 0, 0.084, 0.047, 0.45, 0.012, 0.008);
    box(color, inset - 0.043, 0.35, 0, 0.097, 0.063, 0.52, 0.021, 0.011);
    for (const s of sides) {
      box(color, inset - 0.032, 0.235, s * 0.227, 0.069, 0.226, 0.069, 0.01, 0.007);
      box(light, inset + 0.004, 0.289, s * 0.227, 0.01, 0.05, 0.035);
    }
  }

  function base(color, ports = 1) {
    box(ink, 0, 0.055, 0, 0.908, 0.105, 0.908, 0.121, 0.014);
    box(steel, 0, 0.121, 0, 0.875, 0.11, 0.875, 0.124, 0.018);
    box(rubber, 0, 0.191, 0, 0.773, 0.146, 0.773, 0.096, 0.018);
    radial(
      4,
      0.51,
      0.092,
      () => {
        box(rubber, 0, 0, 0, 0.19, 0.175, 0.176, 0.027, 0.02);
        box(color, 0, 0.07, 0, 0.17, 0.062, 0.157, 0.028, 0.012);
        cyl(steel, 0, 0.104, 0.026, 0.034, 0.012, 0.034, 6);
      },
      pi / 4
    );
    for (let i = 0; i < ports; i++) at([0, 0, 0], [0, (i * tau) / ports, 0], () => port(color));
  }

  function grille(x, y, z, n = 5, w = 0.19, d = 0.18) {
    box(ink, x, y, z, w, 0.017, d, 0.013);
    for (let j = 0; j < n; j++) {
      box(steel, x, y + 0.012, z + ((j + 0.5) / n - 0.5) * d, w * 0.83, 0.016, (d * 0.45) / n);
    }
  }

  draw({ at, radial, part, box, cyl, ring, pipe, hazard, port, base, grille, lathe });
  const meshes = [];
  buffers.forEach(({ p, c }, i) => {
    if (!p.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    geometry.computeVertexNormals();
    meshes.push({ geometry, material: i ? lamps : shells });
  });
  return { position, tick, meshes, children };
}

function hub({ at, radial, box, cyl, ring, port, pipe, hazard, part }) {
  box(ink, 0, 0.083, 0, 1.69, 0.16, 1.69, 0.34, 0.028);
  box(steel, 0, 0.179, 0, 1.635, 0.144, 1.635, 0.3, 0.026);
  box(rubber, 0, 0.317, 0, 1.486, 0.269, 1.486, 0.308, 0.038);
  box(ivory, 0, 0.425, 0, 1.504, 0.158, 1.504, 0.331, 0.033);
  radial(4, 0, 0, () => {
    port(gold, 0.866);
    box(ink, 0.729, 0.398, 0, 0.092, 0.079, 0.52, 0.02);
    box(cyan, 0.779, 0.398, 0, 0.01, 0.025, 0.365);
    box(rubber, 0.656, 0.528, 0, 0.175, 0.065, 0.492, 0.025, 0.012);
    hazard(0, 0.569, 0.658, 5, 0.075, 0.069);
  });
  radial(
    4,
    0.801,
    0,
    () => {
      box(rubber, 0, 0.108, 0, 0.427, 0.212, 0.352, 0.059, 0.029);
      box(ochre, 0, 0.291, 0, 0.386, 0.267, 0.317, 0.055, 0.024);
      box(gold, 0, 0.446, -0.011, 0.406, 0.314, 0.341, 0.068, 0.025);
      box(ink, 0, 0.443, 0.163, 0.241, 0.119, 0.022);
      box(cyan, 0, 0.456, 0.178, 0.161, 0.032, 0.011);
      box(ivory, 0, 0.618, -0.045, 0.339, 0.099, 0.302, 0.044, 0.024);
      for (const s of sides) cyl(steel, s * 0.104, 0.672, 0.026, 0.027, 0.014, 0.027, 6);
      at([0, 0.647, -0.21], [0.55, 0, 0], () => {
        box(steel, 0, 0, 0, 0.26, 0.137, 0.407, 0.031, 0.021);
        box(yellow, 0, 0.05, 0, 0.22, 0.123, 0.36, 0.038, 0.019);
        box(ochre, 0, 0.115, 0, 0.051, 0.009, 0.265);
      });
    },
    pi / 4
  );

  // The command deck's continuous blue window is visible between the pylons.
  cyl(ink, 0, 0.568, 0, 0.622, 0.221, 0.622, 16, 0.029);
  cyl(blue, 0, 0.617, 0, 0.612, 0.137, 0.579, 16);
  cyl(cyan, 0, 0.662, 0, 0.598, 0.034, 0.595, 16);
  radial(16, 0.597, 0.618, () => box(steel, 0, 0, 0, 0.028, 0.163, 0.055), pi / 16);
  cyl(ivory, 0, 0.749, 0, 0.654, 0.144, 0.585, 16, 0.024);
  ring(steel, 0, 0.829, 0, 0.548, 0.107, 0.041, 16);
  ring(gold, 0, 0.842, 0, 0.522, 0.081, 0.05, 16);
  cyl(ink, 0, 0.89, 0, 0.435, 0.123, 0.395, 16, 0.018);
  ring(cyan, 0, 0.955, 0, 0.389, 0.034, 0.027);
  cyl(blue, 0, 1.134, 0, 0.285, 0.412, 0.285, 16);
  cyl(cyan, 0, 1.146, 0, 0.291, 0.31, 0.291, 16);
  radial(8, 0.292, 1.151, () => box(ice, 0, 0, 0, 0.044, 0.301, 0.014));
  radial(
    4,
    0.352,
    1.143,
    () => {
      box(rubber, 0, 0, 0, 0.157, 0.462, 0.119, 0.025, 0.019);
      box(ivory, 0, 0.003, 0.049, 0.112, 0.371, 0.086, 0.014, 0.015);
      box(gold, 0, 0.113, 0.063, 0.129, 0.124, 0.081, 0.016, 0.009);
    },
    pi / 4
  );
  cyl(steel, 0, 1.363, 0, 0.425, 0.112, 0.425, 16, 0.018);
  cyl(ivory, 0, 1.434, 0, 0.447, 0.113, 0.352, 16, 0.021);
  cyl(ink, 0, 1.5, 0, 0.321, 0.047, 0.316, 16);
  ring(cyan, 0, 1.527, 0, 0.286, 0.054, 0.03);
  cyl(blue, 0, 1.528, 0, 0.19, 0.052, 0.168, 16);
  cyl(ice, 0, 1.568, 0, 0.125, 0.043, 0.082, 12);

  part(
    [0, 1.15, 0],
    (g, t) => {
      g.rotation.y = t * 0.38;
    },
    ({ ring, radial, box }) => {
      ring(cyan, 0, 0, 0, 0.49, 0.022, 0.022, 32);
      radial(4, 0.478, 0, () => {
        box(ink, 0, 0, 0, 0.191, 0.067, 0.062, 0.018, 0.01);
        box(ice, 0, 0, 0.031, 0.123, 0.033, 0.015);
      });
    }
  );

  // Twin antenna masts, offset to keep the roof silhouette asymmetric.
  for (const [x, z, height] of [
    [-0.605, 0.16, 1.728],
    [-0.612, -0.011, 1.32],
  ]) {
    cyl(steel, x, 0.783, z, 0.091, 0.501, 0.065, 8, 0.014);
    cyl(gold, x, 1.013, z, 0.078, 0.073, 0.078, 8);
    pipe(chrome, [x, 1.038, z], [x, height, z], 0.019);
    cyl(ink, x, height - 0.051, z, 0.04, 0.058, 0.04, 8);
    cyl(red, x, height, z, 0.037, 0.06, 0.025, 8);
  }
}

function miner({ at, base, box, cyl, pipe, grille, part, hazard }) {
  base(gold);
  box(ochre, 0.007, 0.268, 0, 0.76, 0.213, 0.748, 0.073, 0.021);
  box(gold, 0.02, 0.375, 0, 0.724, 0.129, 0.716, 0.073, 0.019);
  cyl(ink, 0.066, 0.451, 0, 0.298, 0.065, 0.298, 12, 0.013);
  cyl(steel, 0.066, 0.49, 0, 0.248, 0.041, 0.248, 12);
  cyl(ink, 0.066, 0.515, 0, 0.182, 0.027, 0.182, 12);
  for (const s of sides) {
    const z = s * 0.318;
    box(steel, -0.163, 0.421, z, 0.356, 0.213, 0.148, 0.029, 0.019);
    at([-0.201, 0.653, z], [0, 0, -0.31], () => {
      box(rubber, 0, 0, 0, 0.145, 0.539, 0.115, 0.025, 0.015);
      box(yellow, -0.04, 0, 0, 0.099, 0.468, 0.134, 0.021, 0.013);
    });
    pipe(chrome, [0.218, 0.401, z], [-0.036, 0.881, z], 0.033);
    pipe(steel, [0.218, 0.408, z], [0.071, 0.69, z], 0.054);
    pipe(gold, [0.202, 0.442, z], [0.096, 0.642, z], 0.058);
    pipe(ink, [-0.108, 0.872, z], [-0.108, 0.872, z + s * 0.068], 0.092);
    pipe(chrome, [-0.108, 0.872, z + s * 0.068], [-0.108, 0.872, z + s * 0.078], 0.052, 6);
    box(rubber, 0.214, 0.448, z, 0.17, 0.133, 0.123, 0.022, 0.013);
    box(amber, 0.218, 0.518, z, 0.093, 0.017, 0.05);
  }
  box(rubber, -0.303, 0.568, 0, 0.221, 0.289, 0.472, 0.036, 0.023);
  box(gold, -0.318, 0.686, 0, 0.244, 0.152, 0.486, 0.032, 0.022);
  at([-0.339, 0.765, 0], [0, pi / 2, 0], () => grille(0, 0, 0, 4, 0.33, 0.138));
  box(steel, -0.023, 0.891, 0, 0.254, 0.18, 0.64, 0.029, 0.026);
  box(gold, -0.028, 0.972, 0, 0.259, 0.115, 0.581, 0.04, 0.019);
  hazard(-0.044, 1.035, 0, 3, 0.061, 0.116);
  box(ink, 0.104, 0.933, 0, 0.033, 0.115, 0.388);
  box(ice, 0.125, 0.956, 0, 0.019, 0.039, 0.266);
  // A motor head and a rotating fluted bit with alternating steel teeth.
  part(
    [0.128, 0.666, 0],
    (g, t, active) => {
      g.position.y = 0.666 + (active ? 0.048 * Math.sin(t * 5.2) : 0);
      g.rotation.y = active ? t * 3.4 : 0;
    },
    ({ cyl, radial, box }) => {
      cyl(ink, 0, 0.075, 0, 0.157, 0.17, 0.157, 12, 0.02);
      cyl(yellow, 0, 0.064, 0, 0.172, 0.089, 0.172, 12, 0.016);
      cyl(steel, 0, -0.066, 0, 0.088, 0.177, 0.113, 10);
      for (let j = 0; j < 3; j++) {
        const r = 0.14 - j * 0.021,
          y = -0.034 - j * 0.061;
        cyl(chrome, 0, y, 0, r * 0.63, 0.049, r, 10);
        radial(3, r * 0.89, y, () => box(edge, 0, 0, 0, 0.055, 0.041, 0.058), j * 0.72);
      }
      cyl(rubber, 0, -0.201, 0, 0.017, 0.105, 0.097, 8);
    }
  );
}

function smelter({ at, base, box, cyl, ring, radial, pipe, part }) {
  base(ochre);
  const x = 0.069,
    z = 0.047;
  box(steel, 0, 0.328, 0, 0.739, 0.289, 0.718, 0.119, 0.032);
  cyl(ink, x, 0.475, z, 0.379, 0.313, 0.349, 12, 0.028);
  cyl(red, x, 0.464, z, 0.368, 0.086, 0.364, 12);
  at([x, 0, z], [0, 0, 0], () => {
    radial(8, 0.34, 0.473, (i) => {
      box(i % 2 ? ochre : 0xf57107, 0, 0, 0, 0.18, 0.316, 0.113, 0.028, 0.021);
      box(ink, 0, 0.005, 0.056, 0.098, 0.16, 0.018);
      box(amber, 0, 0.009, 0.069, 0.042, 0.101, 0.012);
      box(gold, 0, 0.14, 0.013, 0.149, 0.061, 0.109, 0.016, 0.01);
    });
  });
  cyl(steel, x, 0.658, z, 0.353, 0.107, 0.329, 12, 0.018);
  ring(ink, x, 0.721, z, 0.322, 0.111, 0.068, 12);
  ring(ochre, x, 0.755, z, 0.311, 0.069, 0.033, 12);
  ring(red, x, 0.749, z, 0.237, 0.044, 0.033, 16);
  cyl(amber, x, 0.744, z, 0.2, 0.024, 0.2, 16);
  part(
    [x, 0.756, z],
    (g, t, active) => {
      g.rotation.y = t * 1.7;
      g.scale.y = active ? 1 + 0.17 * Math.sin(13 * t) + 0.12 * Math.sin(24 * t) : 0.22;
    },
    ({ cyl, radial }) => {
      cyl(glow(0xffe737), 0, 0.022, 0, 0.157, 0.06, 0.078, 10);
      radial(3, 0.09, 0.024, (i) => {
        cyl(glow(i === 1 ? 0xff9835 : 0xffef6a), 0, 0.026, 0, 0.047, 0.086 + i * 0.026, 0.002, 5);
      });
      cyl(glow(0xfffbc3), 0, 0.083, 0, 0.065, 0.11, 0.005, 7);
    }
  );

  for (const [px, pz, h, r] of [
    [-0.265, -0.244, 0.981, 0.117],
    [-0.352, 0.058, 0.85, 0.085],
  ]) {
    cyl(ink, px, (h + 0.32) / 2, pz, r, h - 0.32, r * 0.812, 10);
    cyl(steel, px, h - 0.235, pz, r * 0.987, 0.302, r * 0.88, 10);
    for (const y of [h - 0.22, h - 0.102]) cyl(coral, px, y, pz, r * 1.016, 0.057, r * 0.982, 10);
    cyl(rubber, px, h - 0.042, pz, r * 1.03, 0.069, r * 1.03, 10, 0.011);
    ring(edge, px, h - 0.011, pz, r * 1.02, r * 0.23, 0.022, 10);
    cyl(ink, px, h - 0.016, pz, r * 0.755, 0.014, r * 0.755, 10);
  }
  pipe(ochre, [-0.355, 0.359, 0.23], [-0.355, 0.628, 0.23], 0.055);
  pipe(gold, [-0.355, 0.618, 0.23], [-0.167, 0.618, 0.23], 0.054);
}

function solar({ at, base, box, cyl, pipe }) {
  base(gold, 0);
  cyl(ink, 0, 0.268, 0, 0.226, 0.149, 0.19, 10, 0.018);
  cyl(gold, 0, 0.351, 0, 0.179, 0.062, 0.157, 10);
  pipe(steel, [-0.34, 0.468, 0], [0.34, 0.468, 0], 0.083);
  for (const s of sides) {
    box(ink, s * 0.282, 0.27, 0.273, 0.173, 0.224, 0.165, 0.025, 0.019);
    box(gold, s * 0.282, 0.322, 0.273, 0.182, 0.116, 0.169, 0.018, 0.012);
    box(green, s * 0.282, 0.319, 0.364, 0.088, 0.026, 0.012);
    pipe(chrome, [s * 0.26, 0.291, -0.228], [s * 0.26, 0.627, -0.211], 0.032);
  }
  at([0, 0.549, 0], [0.404, 0, 0], () => {
    box(rubber, 0, 0, 0, 0.94, 0.108, 0.863, 0.034, 0.016);
    box(chrome, 0, 0.047, 0, 0.945, 0.052, 0.865, 0.026, 0.009);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 5; j++) {
        const x = (i - 2.5) * 0.148,
          z = (j - 2) * 0.161;
        const shade = [0x2252c2, 0x183991, 0x275cd5, 0x326de1][(i + j * 3) % 4];
        box(shade, x, 0.078, z, 0.14, 0.025, 0.151, 0.012);
        box(0x448af3, x, 0.093, z, 0.008, 0.006, 0.136);
      }
    for (const x of sides)
      for (const z of sides) box(gold, x * 0.419, 0.073, z * 0.398, 0.111, 0.069, 0.085, 0.014, 0.007);
    box(ivory, 0, 0.082, 0, 0.027, 0.038, 0.853);
    box(ink, 0, 0.009, 0.438, 0.263, 0.077, 0.016);
    box(cyan, 0, 0.015, 0.451, 0.19, 0.024, 0.012);
  });
}

function assembler({ base, box, cyl, at, grille, part, hazard }) {
  base(teal);
  box(teal, 0, 0.337, 0, 0.743, 0.26, 0.765, 0.068, 0.027);
  box(ink, 0, 0.464, 0, 0.723, 0.099, 0.743, 0.063, 0.017);
  box(steel, 0, 0.509, 0, 0.645, 0.043, 0.679, 0.035);
  cyl(ink, 0.088, 0.54, 0.04, 0.206, 0.047, 0.206, 10);
  cyl(cyan, 0.088, 0.569, 0.04, 0.153, 0.022, 0.153, 12);
  cyl(steel, 0.088, 0.591, 0.04, 0.126, 0.041, 0.126, 8);
  box(ink, 0.088, 0.619, 0.04, 0.137, 0.061, 0.147, 0.011, 0.007);
  box(cyan, 0.088, 0.655, 0.04, 0.069, 0.012, 0.077);
  for (const s of sides) {
    const z = 0.366 * s;
    box(ivory, -0.136, 0.433, z, 0.509, 0.311, 0.129, 0.032, 0.022);
    box(teal, 0.191, 0.404, z, 0.154, 0.269, 0.129, 0.025, 0.016);
    box(ink, -0.124, 0.447, z + s * 0.067, 0.285, 0.095, 0.013);
    box(cyan, -0.114, 0.462, z + s * 0.077, 0.213, 0.033, 0.012);
    at([-0.141, 0.593, z], [0, pi / 2, 0], () => grille(0, 0, 0, 4, 0.077, 0.237));
  }
  hazard(0.325, 0.522, 0, 2, 0.049, 0.185);
  cyl(steel, -0.217, 0.578, -0.082, 0.139, 0.118, 0.139, 10, 0.012);
  part(
    [-0.217, 0.645, -0.082],
    (g, t, active) => {
      g.rotation.y = active ? -0.34 + 0.59 * Math.sin(1.75 * t) : -0.39;
      g.position.y = 0.645 + (active ? 0.055 * Math.sin(t * 3.5) : 0);
    },
    ({ at, box, cyl, pipe }) => {
      cyl(ink, 0, 0.04, 0, 0.112, 0.12, 0.112, 10, 0.013);
      at([0.049, 0.171, 0], [0, 0, -0.368], () => {
        box(ochre, 0, 0, 0, 0.127, 0.289, 0.16, 0.015, 0.012);
        box(gold, 0, 0.032, 0, 0.14, 0.211, 0.174, 0.017, 0.013);
      });
      box(gold, 0.213, 0.285, 0, 0.337, 0.104, 0.143, 0.03, 0.017);
      box(rubber, 0.285, 0.337, 0, 0.132, 0.029, 0.052);
      pipe(ink, [0.125, 0.287, -0.109], [0.125, 0.287, 0.109], 0.09, 10);
      for (const s of sides) pipe(chrome, [0.125, 0.287, 0.11 * s], [0.125, 0.287, 0.122 * s], 0.051, 8);
      cyl(rubber, 0.37, 0.229, 0, 0.074, 0.189, 0.074, 10, 0.009);
      cyl(teal, 0.37, 0.197, 0, 0.076, 0.067, 0.076, 10);
      cyl(ice, 0.37, 0.122, 0, 0.021, 0.052, 0.044, 8);
    }
  );
}

function depot({ base, box, radial, cyl, at, hazard }) {
  base(gold, 4);
  box(steel, 0, 0.353, 0, 0.73, 0.23, 0.73, 0.058, 0.018);
  box(ivory, 0, 0.47, 0, 0.809, 0.173, 0.809, 0.097, 0.026);
  radial(4, 0.383, 0.498, () => {
    box(rubber, 0, 0, 0.021, 0.36, 0.076, 0.027);
    box(green, 0, 0.008, 0.037, 0.253, 0.03, 0.012);
  });
  radial(
    4,
    0.438,
    0.413,
    () => {
      box(ochre, 0, 0, 0, 0.188, 0.321, 0.17, 0.029, 0.012);
      box(gold, 0, 0.091, 0, 0.203, 0.212, 0.188, 0.032, 0.019);
      cyl(steel, 0, 0.204, 0.022, 0.035, 0.017, 0.035, 6);
    },
    pi / 4
  );
  box(steel, 0, 0.563, 0, 0.537, 0.069, 0.537, 0.064, 0.017);
  box(ink, 0, 0.597, 0, 0.475, 0.034, 0.475, 0.042);
  box(green, 0, 0.624, -0.068, 0.073, 0.023, 0.24);
  for (const s of sides) {
    at([s * 0.061, 0.625, 0.063], [0, -s * 0.794, 0], () => box(green, 0, 0, 0, 0.059, 0.022, 0.217));
    hazard(0, 0.563, s * 0.329, 4, 0.075, 0.052);
    box(gold, s * 0.318, 0.57, 0, 0.049, 0.039, 0.334, 0.012, 0.008);
  }
}

function lab({ base, cyl, box, radial, part, ring, lathe }) {
  base(teal, 0);
  box(ivory, 0, 0.327, 0, 0.747, 0.282, 0.747, 0.128, 0.03);
  radial(4, 0.372, 0.315, () => {
    box(ink, 0, 0, 0, 0.393, 0.142, 0.03, 0.011);
    for (let i = -1; i <= 1; i++) box(cyan, i * 0.101, 0.023, 0.016, 0.079, 0.047, 0.012);
  });
  box(steel, 0, 0.468, 0, 0.719, 0.083, 0.719, 0.123, 0.018);
  radial(
    4,
    0.407,
    0.447,
    () => {
      box(teal, 0, -0.075, 0, 0.239, 0.237, 0.161, 0.032, 0.017);
      box(ivory, 0, 0.053, 0, 0.187, 0.117, 0.137, 0.029, 0.015);
      box(green, 0, 0.112, 0, 0.085, 0.014, 0.042);
    },
    pi / 4
  );

  cyl(ink, 0, 0.54, 0, 0.326, 0.124, 0.301, 16, 0.017);
  ring(ice, 0, 0.599, 0, 0.274, 0.038, 0.019, 20);
  // Translucent-looking stepped glass, with an opaque body for clean sorting.
  lathe(
    0x0788aa,
    0,
    0.808,
    0,
    [
      [0.114, -0.224],
      [0.212, -0.153],
      [0.263, -0.063],
      [0.271, 0.012],
    ],
    16,
    true
  );
  lathe(
    cyan,
    0,
    0.808,
    0,
    [
      [0.27, 0.005],
      [0.259, 0.09],
      [0.211, 0.162],
      [0.128, 0.223],
    ],
    16,
    true
  );
  cyl(ivory, 0, 1.048, 0, 0.151, 0.093, 0.15, 12, 0.012);
  cyl(steel, 0, 1.101, 0, 0.113, 0.034, 0.113, 12);
  cyl(ice, 0, 1.122, 0, 0.073, 0.019, 0.073, 12);
  part(
    [0, 0.823, 0],
    (g, t, active) => {
      g.rotation.y = active ? t * 1.53 : 0.4;
    },
    ({ at, ring, cyl }) => {
      at([0, 0, 0], [0.476, 0, 0.38], () => {
        ring(steel, 0, 0, 0, 0.352, 0.034, 0.044, 24);
        ring(ice, 0, 0, 0, 0.357, 0.009, 0.021, 24);
        for (const s of sides) {
          cyl(teal, s * 0.339, 0, 0, 0.062, 0.083, 0.062, 8, 0.014);
          cyl(ice, s * 0.339, 0.047, 0, 0.036, 0.014, 0.036, 8);
        }
      });
    }
  );
}

function processor({ base, box, part, at, grille }) {
  const pulse = glow(0xf6a7ff);
  base(violet);
  box(violet, 0, 0.364, 0, 0.728, 0.306, 0.733, 0.081, 0.027);
  box(rubber, 0, 0.487, 0, 0.769, 0.158, 0.727, 0.08, 0.019);
  box(steel, 0, 0.576, 0, 0.689, 0.077, 0.69, 0.061, 0.014);
  for (const s of sides) {
    box(ivory, -0.056, 0.476, s * 0.347, 0.586, 0.291, 0.133, 0.037, 0.021);
    box(rubber, -0.045, 0.45, s * 0.413, 0.328, 0.093, 0.021);
    for (let j = 0; j < 4; j++) box(pulse, -0.157 + j * 0.07, 0.45, s * 0.427, 0.035, 0.049, 0.011);
    at([-0.034, 0.626, s * 0.346], [0, pi / 2, 0], () => grille(0, 0, 0, 6, 0.086, 0.34));
    box(steel, -0.274, 0.707, s * 0.237, 0.168, 0.363, 0.156, 0.025, 0.014);
    box(violet, -0.274, 0.797, s * 0.236, 0.175, 0.184, 0.174, 0.031, 0.011);
    box(pulse, -0.274, 0.888, s * 0.236, 0.122, 0.021, 0.079);
  }
  box(ink, -0.317, 0.764, 0, 0.104, 0.167, 0.381, 0.012);
  box(violet, -0.307, 0.847, 0, 0.117, 0.056, 0.385, 0.011);
  box(glow(0xb156ff), -0.254, 0.776, 0, 0.011, 0.036, 0.314);
  box(0x431977, 0.09, 0.63, 0, 0.43, 0.042, 0.435, 0.047);
  box(glow(0xb554ff), 0.09, 0.656, 0, 0.316, 0.012, 0.318, 0.018);
  // Levitate the active processor just over its contact bed.
  part(
    [0.09, 0.712, 0],
    (g, t, active) => {
      g.position.y = 0.712 + (active ? 0.048 + 0.034 * Math.sin(t * 4.3) : 0);
    },
    ({ box, radial }) => {
      box(ink, 0, 0, 0, 0.288, 0.089, 0.288, 0.018, 0.009);
      radial(4, 0.149, 0, () => {
        for (let j = -1; j <= 1; j++) box(yellow, j * 0.079, 0, 0, 0.037, 0.053, 0.077);
      });
      box(violet, 0, 0.053, 0, 0.218, 0.048, 0.218, 0.012, 0.009);
      box(pulse, 0, 0.082, 0, 0.133, 0.014, 0.133);
      box(glow(0xffffff), 0, 0.092, 0, 0.07, 0.009, 0.07);
    }
  );
}

function reactor({ base, box, cyl, ring, radial, part, lathe, pipe }) {
  const plasma = glow(0xcfff36);
  base(lime, 0);
  cyl(ink, 0, 0.316, 0, 0.423, 0.216, 0.429, 12, 0.026);
  cyl(steel, 0, 0.423, 0, 0.421, 0.089, 0.411, 12, 0.011);
  cyl(lime, 0, 0.541, 0, 0.368, 0.197, 0.327, 16, 0.017);
  lathe(
    ivory,
    0,
    0.646,
    0,
    [
      [0.302, -0.063],
      [0.319, 0.008],
      [0.417, 0.217],
      [0.417, 0.294],
    ],
    16,
    true
  );
  ring(steel, 0, 0.914, 0, 0.424, 0.155, 0.078, 16);
  ring(lime, 0, 0.966, 0, 0.418, 0.086, 0.067, 16);
  ring(rubber, 0, 0.978, 0, 0.323, 0.082, 0.062, 16);
  cyl(ink, 0, 0.973, 0, 0.247, 0.038, 0.247, 16);
  cyl(green, 0, 0.992, 0, 0.21, 0.019, 0.21, 16);
  radial(
    8,
    0.352,
    0.273,
    () => {
      box(steel, 0, 0.138, 0, 0.138, 0.42, 0.154, 0.027, 0.02);
      box(ink, 0, 0.11, 0.08, 0.106, 0.251, 0.04, 0.011);
      box(plasma, 0, 0.13, 0.106, 0.048, 0.16, 0.018);
      box(lime, 0, 0.292, 0, 0.13, 0.078, 0.164, 0.015, 0.013);
      pipe(steel, [0, 0.287, 0], [0, 0.581, 0.039], 0.036);
    },
    pi / 8
  );
  part(
    [0, 1.013, 0],
    (g, t, active) => {
      g.rotation.y = active ? t * 2.35 : 0;
    },
    ({ radial, cyl, box }) => {
      radial(6, 0.13, 0, () => box(steel, 0, 0, 0, 0.064, 0.022, 0.153));
      cyl(ink, 0, 0.009, 0, 0.12, 0.064, 0.097, 12, 0.008);
      cyl(plasma, 0, 0.048, 0, 0.077, 0.023, 0.061, 12);
    }
  );
}

function launchpad({ base, box, cyl, ring, hazard, pipe, part }) {
  base(coral);
  box(steel, 0, 0.33, 0, 0.784, 0.231, 0.784, 0.067, 0.017);
  box(rubber, 0, 0.439, 0, 0.846, 0.09, 0.846, 0.066, 0.013);
  ring(ivory, 0, 0.492, 0, 0.356, 0.025, 0.014, 20);
  for (const s of sides) hazard(0, 0.49, s * 0.363, 4, 0.061, 0.043);
  for (const s of sides) {
    box(steel, -0.327, 0.784, s * 0.092, 0.067, 0.726, 0.061);
    for (let i = 0; i < 3; i++) {
      const y = 0.526 + i * 0.188;
      pipe(chrome, [-0.327, y, 0.092 * s], [-0.327, y + 0.188, -0.092 * s], 0.015, 6);
    }
    box(coral, -0.327, 0.532, s * 0.092, 0.117, 0.118, 0.117, 0.021, 0.012);
  }
  box(coral, -0.327, 1.151, 0, 0.122, 0.139, 0.287, 0.021, 0.012);
  box(steel, -0.204, 1.102, 0, 0.179, 0.077, 0.087);
  cyl(red, -0.327, 1.253, 0.074, 0.039, 0.072, 0.036, 8);
  for (const s of sides) {
    cyl(ink, 0.031, 0.588, s * 0.206, 0.083, 0.159, 0.05, 10);
    cyl(chrome, 0.031, 0.768, s * 0.206, 0.076, 0.341, 0.076, 10, 0.012);
    cyl(coral, 0.031, 0.991, s * 0.206, 0.078, 0.147, 0.009, 10);
    cyl(ochre, 0.031, 0.686, s * 0.206, 0.08, 0.053, 0.08, 10);
  }
  cyl(steel, 0.031, 0.586, 0, 0.159, 0.198, 0.091, 12);
  cyl(coral, 0.031, 0.701, 0, 0.139, 0.116, 0.153, 12);
  cyl(ivory, 0.031, 0.924, 0, 0.153, 0.353, 0.153, 12);
  cyl(ink, 0.031, 1.078, 0, 0.154, 0.057, 0.154, 12);
  cyl(cyan, 0.031, 1.088, 0, 0.159, 0.027, 0.159, 12);
  cyl(ivory, 0.031, 1.157, 0, 0.153, 0.104, 0.125, 12);
  cyl(coral, 0.031, 1.314, 0, 0.126, 0.21, 0.014, 12);
  part(
    [0.031, 0.54, 0],
    (g, t, active) => {
      g.visible = active;
      g.scale.y = 0.7 + 0.31 * Math.sin(t * 25);
    },
    ({ cyl }) => cyl(amber, 0, 0.005, 0, 0.164, 0.052, 0.121, 10)
  );
}

// Profile machines share a flat bed, three steel intake bays and a painted outlet.
function fixture({ base, at, port, box }, color) {
  base(color);
  for (let i = 1; i < 4; i++) at([0, 0, 0], [0, (i * pi) / 2, 0], () => port(steel, 0.488, amber));
  box(steel, 0, 0.332, 0, 0.768, 0.119, 0.768, 0.07, 0.015);
  box(rubber, 0, 0.402, 0, 0.807, 0.063, 0.804, 0.062, 0.013);
}

function cutter(tools) {
  const { box, cyl, at, hazard, part } = tools;
  const enamel = 0xe52e28;
  fixture(tools, enamel);
  box(edge, 0.016, 0.454, 0, 0.571, 0.069, 0.468, 0.036, 0.012);
  box(chrome, 0.057, 0.502, 0, 0.392, 0.037, 0.313, 0.023, 0.009);
  box(steel, 0.057, 0.525, 0, 0.207, 0.016, 0.185, 0.021);
  for (const s of sides) {
    const z = 0.316 * s;
    box(steel, -0.078, 0.657, z, 0.233, 0.497, 0.151, 0.032, 0.016);
    box(enamel, -0.108, 0.686, z, 0.159, 0.467, 0.186, 0.027, 0.014);
    box(ink, -0.105, 0.671, z + s * 0.095, 0.076, 0.258, 0.019);
    box(amber, -0.104, 0.697, z + s * 0.108, 0.028, 0.157, 0.01);
    cyl(chrome, 0.091, 0.682, z, 0.04, 0.45, 0.04, 8);
    cyl(rubber, 0.091, 0.493, z, 0.067, 0.117, 0.067, 8, 0.014);
    box(gold, 0.271, 0.456, z, 0.129, 0.072, 0.126, 0.018, 0.008);
  }
  box(ochre, -0.018, 0.884, 0, 0.384, 0.111, 0.754, 0.049, 0.015);
  box(enamel, -0.018, 0.953, 0, 0.401, 0.151, 0.788, 0.051, 0.021);
  cyl(ink, 0.031, 1.04, 0, 0.151, 0.071, 0.151, 12, 0.014);
  cyl(chrome, 0.031, 1.083, 0, 0.105, 0.04, 0.105, 8, 0.008);
  for (const s of sides) {
    cyl(rubber, -0.091, 1.033, 0.308 * s, 0.045, 0.02, 0.045, 6);
    box(ivory, 0.041, 1.032, 0.256 * s, 0.121, 0.011, 0.078);
  }
  at([0.189, 0.957, 0], [pi / 2, pi / 2, 0], () => hazard(0, 0, 0, 5, 0.078, 0.073));
  part(
    [0.041, 0.74, 0],
    (g, t, active) => {
      const stroke = active ? Math.pow(0.5 - 0.5 * Math.cos(t * 6.2), 2) : 0;
      g.position.y = 0.74 - 0.123 * stroke;
    },
    ({ box, cyl }) => {
      cyl(chrome, 0, 0.114, 0, 0.093, 0.233, 0.093, 10);
      box(ink, 0, 0.006, 0, 0.347, 0.094, 0.468, 0.025, 0.012);
      box(gold, 0.008, 0.021, 0, 0.361, 0.064, 0.466, 0.016, 0.008);
      box(chrome, 0.005, -0.059, 0, 0.286, 0.054, 0.264, 0.039, 0.009);
    }
  );
}

function turner(tools) {
  const { ring, cyl, at, box, part } = tools;
  const cobalt = 0x2189fa;
  fixture(tools, cobalt);
  cyl(steel, 0, 0.462, 0, 0.406, 0.115, 0.406, 20, 0.014);
  ring(cobalt, 0, 0.525, 0, 0.419, 0.068, 0.083, 24);
  cyl(ink, 0, 0.549, 0, 0.358, 0.046, 0.358, 24);
  ring(chrome, 0, 0.572, 0, 0.401, 0.023, 0.014, 24);
  for (const s of sides)
    for (const z of sides) cyl(cobalt, 0.319 * s, 0.467, 0.319 * z, 0.061, 0.079, 0.06, 8, 0.012);
  // The illuminated arrow stays fixed while the workpiece indexes by 90°.
  const start = 0.25 * pi,
    end = 1.77 * pi;
  for (let i = 0; i < 24; i++) {
    const a = start + ((end - start) * (i + 0.5)) / 24;
    at([0.263 * Math.cos(a), 0.584, 0.263 * Math.sin(a)], [0, -a, 0], () => {
      box(cyan, 0, 0, 0, 0.058, 0.018, 0.061);
    });
  }
  at([0.264 * Math.cos(end), 0.595, 0.264 * Math.sin(end)], [0, -end - pi / 6, 0], () => {
    cyl(cyan, 0, 0, 0, 0.103, 0.015, 0.103, 3);
  });
  part(
    [0, 0.592, 0],
    (g, t, active) => {
      const index = t * 1.12,
        f = Math.min(1, (index - Math.floor(index)) * 2);
      g.rotation.y = active ? (-(Math.floor(index) + f * f * (3 - 2 * f)) * pi) / 2 : 0;
    },
    ({ box, cyl }) => {
      cyl(steel, 0, 0.012, 0, 0.151, 0.073, 0.151, 12, 0.012);
      box(ivory, 0, 0.058, 0, 0.205, 0.048, 0.207, 0.031, 0.009);
      box(gold, -0.037, 0.09, 0, 0.078, 0.023, 0.144, 0.011);
      box(gold, 0.029, 0.09, 0.04, 0.069, 0.023, 0.064, 0.01);
    }
  );
}

function painter(tools) {
  const { box, cyl, part } = tools;
  const rose = 0xe63c9f;
  fixture(tools, rose);
  box(ivory, 0.112, 0.459, 0, 0.523, 0.065, 0.647, 0.04, 0.015);
  box(ink, 0.112, 0.499, 0, 0.384, 0.036, 0.481, 0.024, 0.006);
  for (const s of sides) {
    const z = s * 0.328;
    box(rose, 0.122, 0.641, z, 0.147, 0.419, 0.116, 0.026, 0.015);
    box(chrome, 0.12, 0.646, z + s * 0.059, 0.042, 0.216, 0.013);
  }
  // Three pigment reservoirs feeding a travelling spray carriage.
  const pigments = [0x17cdef, rose, yellow];
  for (let i = 0; i < 3; i++) {
    const z = (i - 1) * 0.243,
      color = pigments[i];
    cyl(rubber, -0.264, 0.499, z, 0.122, 0.149, 0.12, 10, 0.012);
    cyl(color, -0.264, 0.704, z, 0.103, 0.313, 0.103, 12, 0.011);
    cyl(ivory, -0.264, 0.848, z, 0.116, 0.069, 0.109, 10, 0.01);
    cyl(color, -0.264, 0.899, z, 0.082, 0.041, 0.067, 10, 0.011);
    box(color, 0.112, 0.524, (i - 1) * 0.142, 0.3, 0.018, 0.129, 0.013);
  }
  box(steel, 0.119, 0.837, 0, 0.106, 0.085, 0.734, 0.017, 0.007);
  box(chrome, 0.12, 0.882, 0, 0.052, 0.025, 0.673);
  part(
    [0.123, 0.797, 0],
    (g, t, active) => {
      g.position.z = active ? 0.207 * Math.sin(3.2 * t) : -0.12;
    },
    ({ box, cyl }) => {
      box(rubber, 0, 0.026, 0, 0.177, 0.176, 0.157, 0.019, 0.012);
      box(ivory, 0, 0.068, 0, 0.202, 0.122, 0.169, 0.025, 0.011);
      box(rose, 0, 0.134, 0, 0.123, 0.021, 0.089, 0.009);
      cyl(rose, 0, -0.071, 0, 0.08, 0.102, 0.08, 10, 0.011);
      cyl(steel, 0, -0.14, 0, 0.034, 0.064, 0.067, 8);
    }
  );
  part(
    [0.123, 0.578, 0],
    (g, t, active) => {
      g.visible = active;
      g.position.z = 0.207 * Math.sin(3.2 * t);
    },
    ({ cyl }) => cyl(glow(0xffa4ef), 0, 0, 0, 0.049, 0.092, 0.008, 7)
  );
}

// A lower, simpler chassis for the large production lines. Three identical
// steel bays take inputs, the painted bay and its blue lights mark the output.
function processBed({ box, radial }, paint) {
  box(ink, 0, 0.114, 0, 0.893, 0.221, 0.893, 0.124);
  box(steel, 0, 0.283, 0, 0.824, 0.174, 0.824, 0.071);
  box(rubber, 0, 0.37, 0, 0.842, 0.07, 0.842, 0.069, 0.012);
  radial(
    4,
    0.513,
    0.106,
    () => {
      box(rubber, 0, 0, 0, 0.197, 0.193, 0.162, 0.026);
      box(paint, 0, 0.093, 0, 0.172, 0.06, 0.134, 0.021);
      box(steel, 0, 0.126, 0.012, 0.054, 0.017, 0.048);
    },
    pi / 4
  );
  radial(4, 0.445, 0.22, (i) => {
    const color = i === 1 ? paint : steel;
    box(ink, 0, 0, 0, 0.454, 0.206, 0.076);
    box(edge, 0, -0.106, 0, 0.416, 0.038, 0.092);
    box(color, 0, 0.126, 0, 0.528, 0.062, 0.1, 0.018);
    for (const s of sides) {
      box(color, s * 0.225, 0, 0, 0.067, 0.228, 0.094);
      box(i === 1 ? ice : amber, s * 0.225, 0.051, 0.05, 0.034, 0.057, 0.009);
    }
  });
}

function pump(tools) {
  const { box, pipe, cyl, part, grille } = tools;
  const ocean = 0x1487d4;
  processBed(tools, ocean);
  // An A-frame supports a walking beam. Its polished rod follows the
  // attachment point in both axes while the lower end remains in the sleeve.
  box(ocean, -0.244, 0.514, 0, 0.291, 0.222, 0.57, 0.047, 0.021);
  grille(-0.262, 0.631, 0, 5, 0.171, 0.282);
  for (const s of sides) {
    const z = s * 0.158;
    pipe(steel, [-0.193, 0.476, z], [0.01, 0.941, z], 0.05, 6);
    pipe(ocean, [0.188, 0.427, z], [0.01, 0.941, z], 0.054, 6);
    box(chrome, 0.19, 0.452, z, 0.11, 0.08, 0.134);
    pipe(rubber, [-0.242, 0.532, s * 0.245], [-0.242, 0.532, s * 0.328], 0.103, 10);
    pipe(yellow, [-0.242, 0.532, s * 0.33], [-0.242, 0.532, s * 0.35], 0.061, 8);
  }
  pipe(ink, [0.01, 0.953, -0.221], [0.01, 0.953, 0.221], 0.077, 10);
  for (const s of sides) pipe(chrome, [0.01, 0.953, s * 0.218], [0.01, 0.953, s * 0.232], 0.05, 6);
  cyl(steel, 0.32, 0.479, 0, 0.094, 0.154, 0.094, 8);
  cyl(ocean, 0.32, 0.546, 0, 0.091, 0.065, 0.091, 8);
  cyl(ink, 0.32, 0.588, 0, 0.064, 0.043, 0.064, 8);
  pipe(edge, [0.32, 0.481, 0.024], [0.32, 0.481, 0.269], 0.034, 6);
  pipe(edge, [0.332, 0.481, 0.26], [-0.127, 0.481, 0.26], 0.033, 6);
  box(steel, 0.053, 0.452, 0.26, 0.067, 0.136, 0.092);
  box(cyan, 0.055, 0.528, 0.26, 0.043, 0.013, 0.043);
  const angle = (t, active) => (active ? 0.323 * Math.sin(2.94 * t) : -0.135);
  part(
    [0.01, 0.953, 0],
    (g, t, active) => {
      g.rotation.z = angle(t, active);
    },
    ({ at, box, pipe, hazard }) => {
      box(ochre, -0.037, 0, 0, 0.715, 0.121, 0.189, 0.022, 0.012);
      box(yellow, -0.037, 0.048, 0, 0.733, 0.072, 0.198, 0.021, 0.011);
      hazard(-0.146, 0.089, 0, 4, 0.075, 0.119);
      box(rubber, -0.317, -0.085, 0, 0.117, 0.127, 0.218, 0.019);
      box(steel, 0.326, 0, 0, 0.106, 0.284, 0.221, 0.032, 0.01);
      at([0.375, -0.015, 0], [0, 0, 0.099], () => {
        box(gold, 0, 0, 0, 0.1, 0.327, 0.251, 0.023, 0.014);
      });
      pipe(ink, [0.329, -0.036, -0.127], [0.329, -0.036, 0.127], 0.047, 8);
    }
  );
  part(
    [0.321, 0.537, 0],
    (g, t, active) => {
      const a = angle(t, active);
      g.position.x = 0.01 + 0.309 * Math.cos(a);
      g.scale.y = 0.416 + 0.309 * Math.sin(a);
    },
    ({ cyl }) => cyl(chrome, 0, 0.5, 0, 0.026, 1, 0.026, 8)
  );
}

function kiln(tools) {
  const { box, cyl, at, part, ring, hazard } = tools;
  const clay = 0xe45125;
  processBed(tools, clay);
  // Rotary refractory drum. The open mouth faces the outbound conveyor.
  box(clay, -0.287, 0.582, 0, 0.213, 0.368, 0.575, 0.038, 0.022);
  box(ink, -0.397, 0.589, 0.041, 0.019, 0.182, 0.302);
  for (let i = -1; i <= 1; i++) box(steel, -0.412, 0.593 + i * 0.051, 0.041, 0.02, 0.025, 0.27);
  for (const s of sides) {
    box(steel, 0.069, 0.467, s * 0.25, 0.453, 0.115, 0.141, 0.02);
    hazard(0.099, 0.532, s * 0.283, 4, 0.067, 0.065);
  }
  cyl(ink, -0.29, 0.831, -0.26, 0.092, 0.427, 0.081, 8);
  for (const y of [0.839, 0.968]) cyl(chrome, -0.29, y, -0.26, 0.095, 0.051, 0.09, 8);
  ring(steel, -0.29, 1.053, -0.26, 0.086, 0.029, 0.035, 8);
  cyl(amber, -0.29, 1.059, -0.26, 0.046, 0.017, 0.046, 8);
  at([0.032, 0.732, 0.023], [0, 0, -pi / 2], () => {
    cyl(rubber, 0, 0, 0, 0.271, 0.649, 0.271, 12);
    for (const s of sides) ring(edge, 0, s * 0.241, 0, 0.304, 0.044, 0.061, 12);
    ring(clay, 0, 0.319, 0, 0.283, 0.085, 0.064, 12);
    ring(ink, 0, 0.349, 0, 0.233, 0.038, 0.044, 12);
    cyl(red, 0, 0.336, 0, 0.196, 0.041, 0.196, 12);
    cyl(amber, 0, 0.362, 0, 0.146, 0.014, 0.146, 12);
    cyl(glow(0xfff89e), 0, 0.373, 0, 0.086, 0.015, 0.086, 10);
  });
  part(
    [0.032, 0.732, 0.023],
    (g, t, active) => {
      g.rotation.x = active ? t * 1.52 : 0.45;
    },
    ({ at, radial, box }) => {
      at([0, 0, 0], [0, 0, -pi / 2], () => {
        radial(8, 0.268, 0, () => {
          box(clay, 0, 0, 0, 0.191, 0.396, 0.043, 0.019);
          box(ochre, 0, 0, 0.019, 0.121, 0.315, 0.019);
          box(amber, 0, 0, 0.033, 0.052, 0.25, 0.014);
        });
      });
    }
  );
}

function refinery(tools) {
  const { box, at, cyl, lathe, pipe, hazard, part } = tools;
  processBed(tools, gold);
  // Insulated distillation column beside the two fraction tanks.
  const x = -0.241,
    z = -0.203;
  cyl(steel, x, 0.775, z, 0.141, 0.756, 0.125, 12);
  cyl(ivory, x, 0.826, z, 0.127, 0.596, 0.116, 12);
  for (const y of [0.563, 0.815, 1.072]) {
    cyl(gold, x, y, z, 0.171, 0.058, 0.171, 12);
    cyl(ink, x, y - 0.029, z, 0.147, 0.027, 0.147, 12);
  }
  cyl(steel, x, 1.144, z, 0.109, 0.123, 0.059, 10);
  cyl(coral, x, 1.193, z, 0.066, 0.044, 0.065, 8);
  part(
    [x, 1.216, z],
    (g, t, active) => {
      g.visible = active;
      g.scale.y = 0.91 + 0.2 * Math.sin(15 * t) + 0.12 * Math.cos(23 * t);
    },
    ({ cyl }) => {
      cyl(amber, 0, 0.042, 0, 0.034, 0.084, 0.063, 7);
      cyl(glow(0xffed96), 0, 0.116, 0, 0.063, 0.071, 0.007, 7);
    }
  );
  for (const [x, z, height] of [
    [-0.186, 0.184, 0.396],
    [0.192, -0.151, 0.518],
  ]) {
    cyl(rubber, x, 0.459, z, 0.19, 0.117, 0.181, 12);
    lathe(
      chrome,
      x,
      0.495,
      z,
      [
        [0.172, 0],
        [0.172, height - 0.091],
        [0.132, height - 0.039],
        [0.079, height - 0.022],
      ],
      12,
      true
    );
    cyl(steel, x, 0.495 + height, z, 0.081, 0.055, 0.073, 10);
    cyl(ochre, x, 0.561, z, 0.175, 0.094, 0.175, 12);
    cyl(yellow, x, 0.61, z, 0.175, 0.049, 0.175, 12);
    cyl(steel, x, 0.434 + height, z, 0.172, 0.028, 0.172, 12);
  }
  pipe(gold, [-0.193, 0.907, 0.186], [-0.193, 0.907, -0.241], 0.034);
  pipe(gold, [0.193, 1.025, -0.153], [-0.217, 1.025, -0.153], 0.037);
  pipe(edge, [0.328, 0.502, 0.258], [0.328, 0.89, 0.258], 0.044);
  pipe(edge, [0.328, 0.88, 0.258], [0.328, 0.88, -0.139], 0.044);
  box(steel, 0.179, 0.561, 0.228, 0.271, 0.303, 0.276, 0.035, 0.018);
  box(gold, 0.168, 0.703, 0.221, 0.257, 0.069, 0.268, 0.024, 0.012);
  hazard(0.169, 0.743, 0.233, 3, 0.064, 0.108);
  at([0.157, 0.555, 0.375], [pi / 2, 0, 0], () => {
    at([0, 0, 0], [0, pi / 6, 0], () => {
      cyl(ink, 0, 0, 0, 0.127, 0.018, 0.127, 3);
      cyl(yellow, 0, 0.011, 0, 0.106, 0.011, 0.106, 3);
    });
    box(ink, 0, 0.022, -0.021, 0.02, 0.014, 0.061);
    box(ink, 0, 0.022, 0.028, 0.022, 0.013, 0.018);
  });
}

function chemical(tools) {
  const { at, box, cyl, lathe, ring, pipe, part, grille } = tools;
  const acid = 0x38d983;
  processBed(tools, acid);
  const cx = 0.081,
    cz = 0.066;
  grille(-0.262, 0.418, -0.254, 4, 0.189, 0.161);
  pipe(edge, [-0.294, 0.491, 0.102], [-0.294, 0.491, 0.297], 0.033, 6);
  pipe(edge, [-0.302, 0.491, 0.295], [0.079, 0.491, 0.295], 0.033, 6);
  cyl(steel, cx, 0.487, cz, 0.289, 0.188, 0.264, 12, 0.019);
  cyl(ink, cx, 0.566, cz, 0.296, 0.074, 0.283, 12);
  lathe(
    0x079657,
    cx,
    0.598,
    cz,
    [
      [0.243, 0],
      [0.273, 0.069],
      [0.273, 0.203],
    ],
    12,
    true
  );
  lathe(
    green,
    cx,
    0.792,
    cz,
    [
      [0.274, 0],
      [0.268, 0.065],
      [0.185, 0.109],
    ],
    12,
    true
  );
  ring(ice, cx, 0.811, cz, 0.275, 0.023, 0.016, 12);
  cyl(ivory, cx, 0.912, cz, 0.239, 0.094, 0.193, 12, 0.013);
  cyl(steel, cx, 0.976, cz, 0.143, 0.049, 0.143, 12);
  cyl(ink, cx, 1.002, cz, 0.097, 0.012, 0.097, 12);
  for (const s of sides) {
    const x = s === 1 ? -0.296 : 0.068,
      z = s === 1 ? 0.069 : -0.296;
    cyl(violet, x, 0.611, z, 0.099, 0.399, 0.099, 10, 0.012);
    cyl(ivory, x, 0.691, z, 0.104, 0.074, 0.105, 10);
    cyl(steel, x, 0.838, z, 0.097, 0.093, 0.058, 10);
    pipe(chrome, [x, 0.865, z], [x, 1.007, z], 0.029);
    pipe(chrome, [x, 0.999, z], [cx, 0.999, cz], 0.03);
  }
  at([cx, 0.748, cz], [0, 0.418, 0], () => {
    for (const s of sides) {
      box(ivory, s * 0.264, 0, 0, 0.089, 0.364, 0.103, 0.015, 0.008);
      box(steel, s * 0.276, -0.027, 0, 0.092, 0.139, 0.118, 0.015);
    }
  });
  // A single batched flow of illuminated bubbles circulates in the tank.
  part(
    [cx, 0.698, cz],
    (g, t, active) => {
      g.rotation.y = active ? t * 1.58 : 0;
      g.position.y = 0.698 + (active ? 0.024 * Math.sin(t * 5) : 0);
    },
    ({ radial, cyl }) => {
      radial(9, 0.265, 0, (i) => {
        const r = i % 2 ? 0.017 : 0.029;
        cyl(i % 2 ? ice : green, 0, 0.054 * Math.cos(i * 2.35), 0, r, r * 1.53, r * 0.85, 6);
      });
      cyl(green, 0, 0.354, 0, 0.071, 0.048, 0.067, 8);
    }
  );
}

function foundry(tools) {
  const { box, pipe, part, hazard } = tools;
  const vermilion = 0xf75d14;
  processBed(tools, vermilion);
  box(edge, 0.271, 0.457, 0, 0.239, 0.113, 0.532, 0.021, 0.009);
  box(ink, 0.271, 0.514, 0, 0.19, 0.029, 0.462, 0.021);
  box(red, 0.271, 0.526, 0, 0.141, 0.016, 0.393, 0.019);
  box(amber, 0.271, 0.536, 0, 0.09, 0.013, 0.278, 0.011);
  box(ink, -0.367, 0.44, 0, 0.081, 0.078, 0.426);
  for (let i = -2; i <= 2; i++) box(red, -0.371, 0.482, i * 0.084, 0.054, 0.013, 0.038);
  for (const s of sides) {
    const z = s * 0.32;
    box(ochre, -0.12, 0.573, z, 0.309, 0.346, 0.13, 0.021);
    box(gold, -0.12, 0.75, z, 0.236, 0.227, 0.139, 0.028, 0.014);
    pipe(steel, [-0.117, 0.765, s * 0.21], [-0.117, 0.765, s * 0.395], 0.097, 10);
    pipe(chrome, [-0.117, 0.765, s * 0.392], [-0.117, 0.765, s * 0.42], 0.053, 6);
    hazard(-0.119, 0.868, z, 3, 0.064, 0.069);
  }
  // The pouring lip and the falling stream share the same hinge angle.
  const tilt = (t, active) =>
    active ? -0.074 - 0.78 * Math.pow(0.5 + 0.5 * Math.sin(2.81 * t), 1.6) : -0.074;
  part(
    [-0.117, 0.765, 0],
    (g, t, active) => {
      g.rotation.z = tilt(t, active);
    },
    ({ cyl, box, ring }) => {
      cyl(ink, 0, 0, 0, 0.196, 0.393, 0.282, 12, 0.015);
      cyl(steel, 0, -0.127, 0, 0.222, 0.073, 0.237, 12);
      ring(vermilion, 0, 0.127, 0, 0.288, 0.038, 0.106, 12);
      ring(edge, 0, 0.189, 0, 0.296, 0.049, 0.047, 12);
      cyl(red, 0, 0.201, 0, 0.248, 0.017, 0.248, 12);
      cyl(amber, 0, 0.215, 0, 0.202, 0.019, 0.202, 12);
      cyl(glow(0xfff9a5), 0, 0.228, 0, 0.13, 0.013, 0.13, 10);
      box(steel, 0.27, 0.198, 0, 0.121, 0.061, 0.142);
      box(amber, 0.268, 0.232, 0, 0.137, 0.019, 0.091);
    }
  );
  part(
    [0.26, 0.533, 0],
    (g, t, active) => {
      const a = tilt(t, active);
      g.visible = a < -0.458;
      g.position.x = -0.117 + 0.326 * Math.cos(a) - 0.232 * Math.sin(a);
      g.scale.y = 0.232 + 0.326 * Math.sin(a) + 0.232 * Math.cos(a);
    },
    ({ cyl }) => cyl(glow(0xffed69), 0, 0.499, 0, 0.021, 1, 0.046, 7)
  );
}

function matrix(tools) {
  const { box, cyl, part, grille } = tools;
  const lilac = 0x9567e7;
  processBed(tools, lilac);
  box(ivory, 0, 0.487, 0, 0.756, 0.219, 0.723, 0.06, 0.023);
  box(steel, 0, 0.598, 0, 0.639, 0.057, 0.59, 0.041, 0.011);
  box(ink, 0, 0.631, 0, 0.549, 0.048, 0.547, 0.048);
  cyl(0x106d71, 0, 0.661, 0, 0.249, 0.036, 0.249, 12);
  for (const s of sides) {
    const z = s * 0.321;
    box(steel, s * 0.38, 0.503, 0, 0.019, 0.095, 0.349);
    box(ice, s * 0.393, 0.508, 0, 0.009, 0.034, 0.221);
    box(ivory, 0, 0.667, z, 0.734, 0.312, 0.164, 0.029, 0.018);
    box(steel, 0, 0.697, z + s * 0.082, 0.486, 0.119, 0.021);
    box(cyan, 0, 0.711, z + s * 0.098, 0.377, 0.036, 0.012);
    box(lilac, -0.277, 0.718, z, 0.151, 0.332, 0.184, 0.018, 0.014);
    box(ink, 0.049, 0.829, z, 0.476, 0.017, 0.066);
    box(chrome, 0.049, 0.841, z, 0.462, 0.014, 0.019);
    for (const side of sides) {
      box(yellow, 0.131 * s, 0.688, 0.046 * side, 0.103, 0.017, 0.017);
      box(chrome, 0.047 * side, 0.688, 0.129 * s, 0.012, 0.017, 0.092);
      box(ice, 0.147 * s, 0.689, 0.084 * side, 0.027, 0.016, 0.029);
    }
  }
  box(teal, 0, 0.692, 0, 0.181, 0.039, 0.181, 0.014);
  box(ice, 0, 0.716, 0, 0.113, 0.013, 0.112);
  box(steel, -0.315, 0.736, 0, 0.123, 0.148, 0.561, 0.021);
  grille(-0.308, 0.819, 0, 6, 0.086, 0.317);
  part(
    [0, 0.863, 0],
    (g, t, active) => {
      g.position.x = active ? 0.199 * Math.sin(t * 3.88) : -0.108;
    },
    ({ box }) => {
      box(lilac, 0, 0, 0, 0.096, 0.073, 0.771, 0.015, 0.009);
      box(ivory, 0, 0.019, 0, 0.137, 0.112, 0.192, 0.019, 0.01);
      box(steel, 0, 0.075, 0, 0.071, 0.016, 0.111);
      box(ice, 0, -0.094, 0, 0.014, 0.129, 0.474);
      box(cyan, 0, -0.162, 0, 0.037, 0.014, 0.482);
    }
  );
}

function dock(tools) {
  const { box, cyl, pipe, ring, part, hazard } = tools;
  processBed(tools, yellow);
  box(ivory, 0, 0.477, 0, 0.807, 0.179, 0.814, 0.099, 0.022);
  box(ink, 0, 0.562, 0, 0.727, 0.097, 0.713, 0.082, 0.017);
  ring(blue, 0, 0.613, 0, 0.309, 0.049, 0.022, 20);
  ring(cyan, 0, 0.626, 0, 0.261, 0.031, 0.023, 20);
  cyl(steel, 0, 0.622, 0, 0.177, 0.054, 0.164, 12);
  cyl(cyan, 0, 0.652, 0, 0.119, 0.021, 0.119, 12);
  for (const s of sides) {
    const z = s * 0.362;
    box(ink, 0.405 * s, 0.479, 0, 0.018, 0.091, 0.433);
    for (let i = -1; i <= 1; i++) box(cyan, 0.418 * s, 0.486, 0.119 * i, 0.009, 0.034, 0.071);
    box(steel, -0.268, 0.716, z, 0.131, 0.528, 0.119, 0.014);
    box(gold, -0.268, 0.866, z, 0.159, 0.219, 0.147, 0.027, 0.013);
    box(ink, -0.268, 0.875, z + s * 0.074, 0.089, 0.131, 0.012);
    box(ice, -0.268, 0.88, z + s * 0.082, 0.031, 0.099, 0.009);
    cyl(chrome, -0.268, 1.056, z, 0.018, 0.209, 0.018, 8);
    cyl(red, -0.268, 1.169, z, 0.032, 0.051, 0.024, 8);
    box(steel, 0.228, 0.618, z, 0.129, 0.215, 0.114, 0.019);
    box(gold, 0.228, 0.727, z, 0.149, 0.061, 0.128, 0.018, 0.008);
    box(cyan, 0.228, 0.763, z, 0.084, 0.021, 0.068);
    pipe(edge, [-0.262, 0.789, z], [0.231, 0.54, z], 0.025, 6);
    hazard(0.028, 0.58, z, 4, 0.054, 0.054);
  }
  // An orbital habitat suspended over an induction cradle. The hull, two
  // engine nacelles and their service collar bob together as one rigid body.
  part(
    [0, 0.971, 0],
    (g, t, active) => {
      g.position.y = 0.971 + (active ? 0.044 * Math.sin(t * 2.07) : 0);
      g.rotation.z = active ? 0.066 + 0.041 * Math.cos(t * 2.07) : 0.066;
    },
    ({ box, at, cyl, ring, lathe, radial }) => {
      at([0, 0, 0], [0, 0, -pi / 2], () => {
        lathe(
          ivory,
          0,
          0,
          0,
          [
            [0.119, -0.314],
            [0.17, -0.162],
            [0.17, 0.145],
            [0.148, 0.271],
            [0.052, 0.432],
          ],
          12,
          true
        );
        cyl(ink, 0, 0.201, 0, 0.168, 0.081, 0.159, 12);
        cyl(cyan, 0, 0.208, 0, 0.167, 0.029, 0.165, 12);
        cyl(gold, 0, 0.387, 0, 0.093, 0.115, 0.022, 10);
        cyl(steel, 0, -0.336, 0, 0.133, 0.085, 0.109, 12);
        cyl(blue, 0, -0.39, 0, 0.091, 0.044, 0.118, 12);
        cyl(ice, 0, -0.421, 0, 0.063, 0.029, 0.067, 10);
        ring(gold, 0, -0.113, 0, 0.257, 0.063, 0.083, 16);
        ring(ice, 0, -0.089, 0, 0.262, 0.015, 0.018, 16);
        radial(6, 0.194, -0.113, () => box(steel, 0, 0, 0, 0.068, 0.096, 0.107));
      });
      for (const s of sides) {
        const z = s * 0.232;
        box(steel, 0.034, -0.04, 0.177 * s, 0.221, 0.077, 0.139, 0.015);
        box(ivory, 0.047, -0.032, z, 0.444, 0.133, 0.134, 0.039, 0.017);
        box(gold, -0.122, -0.031, z, 0.127, 0.136, 0.14, 0.026, 0.014);
        box(ink, 0.179, -0.029, z, 0.054, 0.138, 0.144);
        box(cyan, 0.052, 0.039, z, 0.103, 0.015, 0.067);
        box(blue, -0.21, -0.032, z, 0.059, 0.095, 0.098, 0.017);
        box(ice, -0.244, -0.032, z, 0.037, 0.052, 0.056);
      }
      cyl(ink, 0.067, 0.152, 0, 0.112, 0.072, 0.106, 12);
      cyl(blue, 0.067, 0.208, 0, 0.101, 0.063, 0.087, 12);
      cyl(ice, 0.067, 0.251, 0, 0.086, 0.031, 0.047, 12);
    }
  );
}

const models = {
  hub,
  miner,
  smelter,
  solar,
  assembler,
  depot,
  lab,
  processor,
  reactor,
  launchpad,
  cutter,
  turner,
  painter,
  pump,
  kiln,
  refinery,
  chemical,
  foundry,
  matrix,
  dock,
};

export function machine(type, dir = 0) {
  if (!designs.has(type)) designs.set(type, compile(models[type]));
  const animators = [];
  function instantiate(model) {
    const group = new THREE.Group();
    group.position.fromArray(model.position);
    if (model.tick) animators.push((time, active) => model.tick(group, time, active));
    for (const { geometry, material } of model.meshes) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = material === shells;
      mesh.receiveShadow = material === shells;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    for (const child of model.children) group.add(instantiate(child));
    return group;
  }
  const group = instantiate(designs.get(type));
  group.name = type;
  group.rotation.y = (-dir * pi) / 2;
  group.userData.tick = (time, active = true) => {
    for (const animate of animators) animate(time, active);
  };
  group.userData.tick(0, false);
  return group;
}

export function smoke(type) {
  return type === 'smelter' ? [-0.265, 0.981, -0.244] : null;
}
