import * as T from '../vendor/three.module.min.js';
import { Flight } from './flight.js';
import { landscape } from './terrain.js';
import { model, incoming, path, parcel } from './transport.js';
import { smoke } from './machines.js';
import { BUILDINGS, DIR, active, cargo, ITEMS } from './sim.js';
import { cells, cliffs, ores, random, regionTiles, regions, MAP_LIMIT } from './world.js';

const PI = Math.PI,
  clamp = (n, a, b) => Math.max(a, Math.min(n, b)),
  yaw = 0.6155,
  elevation = 0.765;
const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
const front = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
const up = new T.Vector3(0, 1, 0);
const vec = front.clone().multiplyScalar(Math.cos(elevation)).addScaledVector(up, Math.sin(elevation));
const sunPos = new T.Vector3(-6, 10, 3.8);
const span = 2 * MAP_LIMIT;
function lights(scene) {
  scene.add(new T.HemisphereLight(0xe4f3ff, 0xaabbd3, 1.76));
  const sun = new T.DirectionalLight(0xffefd7, 2.52);
  sun.position.copy(sunPos);
  scene.add(sun, sun.target);
  const edge = new T.DirectionalLight(0xa6cfff, 0.57);
  edge.position.set(1, 2, -4);
  scene.add(edge);
  return sun;
}
function texture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  if (kind === 'arrow') {
    ctx.fillStyle = '#ffcb3e';
    ctx.strokeStyle = '#211c15';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(7, 44);
    ctx.lineTo(61, 44);
    ctx.lineTo(61, 15);
    ctx.lineTo(121, 64);
    ctx.lineTo(61, 113);
    ctx.lineTo(61, 84);
    ctx.lineTo(7, 84);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  } else {
    let gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(0.4, '#ffffff8e');
    gradient.addColorStop(1, '#ffffff00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
const floor = new T.PlaneGeometry(1, 1);
function plane(mat, x, y, z, size = 1) {
  const m = new T.Mesh(floor, mat);
  m.position.set(x, y, z);
  m.rotation.x = -PI / 2;
  m.scale.setScalar(size);
  return m;
}
function marker() {
  let g = new T.Group();
  const barMat = new T.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1,
    depthTest: false,
    depthWrite: false,
  });
  const tile = plane(
    new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.18,
      depthTest: false,
      depthWrite: false,
    }),
    0,
    0.01,
    0
  );
  g.add(tile);
  for (let dx of [-1, 1])
    for (let dz of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        let m = plane(barMat, dx * (i ? 0.37 : 0.484), 0.015, dz * (i ? 0.484 : 0.37));
        m.scale.set(i ? 0.253 : 0.032, i ? 0.032 : 0.253, 1);
        m.renderOrder = 10;
        g.add(m);
      }
    }
  g.userData.setColor = (c) => {
    tile.material.color.set(c);
    barMat.color.set(c);
  };
  return g;
}
function portraits(renderer) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  lights(scene);
  let result = {};
  renderer.setSize(196, 164, false);
  for (let type in BUILDINGS) {
    const group = model(type, 0);
    group.userData.tick?.(1, true);
    scene.add(group);
    const box = new T.Box3().setFromObject(group),
      center = box.getCenter(new T.Vector3());
    camera.position.copy(center).add(new T.Vector3(5, 5.1, 7));
    camera.lookAt(center);
    camera.updateMatrixWorld();
    // Fit the projected geometry rather than fitting its axis-aligned box.
    let max = new T.Box3(),
      v = new T.Vector3();
    group.traverse((o) => {
      if (!o.geometry) return;
      const p = o.geometry.getAttribute('position');
      for (let j = 0; j < p.count; j++)
        max.expandByPoint(
          v.fromBufferAttribute(p, j).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
        );
    });
    let dim = max.getSize(new T.Vector3()),
      p = max.getCenter(new T.Vector3()),
      d = Math.max(dim.x, (dim.y * 196) / 164) * 0.53;
    camera.left = p.x - d;
    camera.right = p.x + d;
    camera.top = p.y + (d * 164) / 196;
    camera.bottom = p.y - (d * 164) / 196;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    result[type] = renderer.domElement.toDataURL();
    scene.remove(group);
  }
  return result;
}
const fixed = ['solar', 'lab', 'depot', 'reactor', 'hub', 'bridge'];
export class FactoryView {
  constructor(canvas) {
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    }));
    this.pictures = portraits(renderer);
    this.canvas = canvas;
    this.scene = new T.Scene();
    this.scene.background = new T.Color('#092537');
    this.sun = lights(this.scene);
    this.sky = this.scene.children.find((m) => m.isHemisphereLight);
    this.sun.castShadow = true;
    const shadow = this.sun.shadow;
    shadow.mapSize.set(2048, 2048);
    Object.assign(shadow.camera, { near: 0.1, far: 48, left: -12, right: 12, bottom: -12, top: 12 });
    shadow.bias = -0.0002;
    shadow.normalBias = 0.014;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    this.ground = landscape(this.scene);
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 140);
    this.target = new T.Vector3();
    this.pivot = new T.Vector3();
    this.zoom = 1;
    this.placed = {};
    this.built = [];
    this.visibleTiles = [];
    this.parcels = [];
    this.ghost = new T.Group();
    this.scene.add(this.ghost);
    this.marquee = marker();
    this.marquee.visible = false;
    this.marquee.userData.setColor('#74d6ff');
    this.scene.add(this.marquee);
    this.cursor = marker();
    this.cursor.visible = false;
    this.scene.add(this.cursor);
    this.fxTex = texture('radial');
    this.contactMat = new T.MeshBasicMaterial({
      color: 0x030916,
      map: this.fxTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.arrowMat = new T.MeshBasicMaterial({
      map: texture('arrow'),
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.fxMaterials = {};
    this.effects = [];
    this.air = [];
    const rng = random(129);
    for (let j = 0; j < 85; j++) {
      const m = this.sprite(j % 5 ? '#8bf6ec' : '#ffce87', 0.025 + rng() * 0.048, true);
      this.air.push({ m, x: (rng() - 0.5) * 18, z: (rng() - 0.5) * 18, y: rng() * 1.8, f: rng() * 5 });
    }
    this.flight = new Flight(this);
    this.resize();
  }
  sprite(color, size, additive = false) {
    const key = color + additive;
    const material = (this.fxMaterials[key] ??= new T.SpriteMaterial({
      map: this.fxTex,
      color,
      transparent: true,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
      depthWrite: false,
      opacity: additive ? 0.81 : 0.38,
    }));
    const m = new T.Sprite(material);
    m.scale.setScalar(size);
    this.scene.add(m);
    return m;
  }
  burst(x, z, color = '#ffc64d', n = 12) {
    for (let j = 0; j < n; j++) {
      const a = (PI * 2 * j) / n,
        spd = 0.47 + Math.random() * 1.6;
      const m = this.sprite(color, 0.125, true);
      m.position.set(x, 0.31, z);
      this.effects.push({
        m,
        v: new T.Vector3(Math.sin(a) * spd, 1 + Math.random() * 2, Math.cos(a) * spd),
        time: 0,
      });
    }
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    this.renderer.setPixelRatio(this.eco ? Math.min(devicePixelRatio, 1) : Math.min(devicePixelRatio, 1.8));
    this.renderer.setSize(w, h, false);
    this.width = w;
    this.height = h;
    this.move(0, 0);
  }
  turn(n) {
    this.quarter = ((this.quarter || 0) + n + 4) % 4;
    const a = yaw + (this.quarter * PI) / 2;
    right.set(Math.cos(a), 0, -Math.sin(a));
    front.set(Math.sin(a), 0, Math.cos(a));
    vec.copy(front).multiplyScalar(Math.cos(elevation)).addScaledVector(up, Math.sin(elevation));
    this.basemap = null;
    this.move(0, 0);
    document.documentElement.style.setProperty('--turn', this.quarter * 90 + 'deg');
  }
  home() {
    this.quarter = 0;
    this.turn(0);
    this.zoom = 1;
    this.target.set(0, 0, 0);
    this.move(0, 0);
  }
  move(dx, dz) {
    this.target.x = clamp(this.target.x + dx, -MAP_LIMIT, MAP_LIMIT);
    this.target.z = clamp(this.target.z + dz, -MAP_LIMIT, MAP_LIMIT);
    const { width: w, height: h, camera } = this;
    this.scale = this.zoom * Math.min(Math.max(53, w / 14.45), Math.max(52, h / 8.38));
    this.pivot.copy(this.target).addScaledVector(front, w < 660 ? -0.28 : h < 820 ? -0.24 : 0.07);
    camera.position.copy(this.pivot).addScaledVector(vec, 58);
    camera.lookAt(this.pivot);
    camera.right = (w * 0.5) / this.scale;
    camera.left = -camera.right;
    camera.top = (h * 0.5) / this.scale;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.radius = Math.max(9, Math.ceil((Math.hypot(w, h / Math.sin(elevation)) / this.scale) * 0.5) + 3);
    this.refreshRange();
  }
  // Keep the simulation and its scene graph independent. Routes on another
  // island still run, but their models, shadows and moving cargo cost no frames.
  refreshRange(force = false) {
    const center = this.flight.movie?.root?.position ?? this.target;
    const x = Math.round(center.x),
      z = Math.round(center.z);
    const extent = this.flight.tour ? 45 : this.flight.movie ? 36 : this.radius;
    if (!force && this.rangeX === x && this.rangeZ === z && this.extent === extent) return;
    this.rangeX = x;
    this.rangeZ = z;
    if (this.ground.reveal(x, z, extent + 1)) this.renderer.shadowMap.needsUpdate = true;
    this.visibleTiles.length = 0;
    for (const p of this.built) {
      if ((p.b.x - x) ** 2 + (p.b.z - z) ** 2 <= (extent + 3) ** 2) {
        if (!p.layer.parent) this.scene.add(p.layer);
        this.visibleTiles.push(p);
      } else if (p.layer.parent) p.layer.removeFromParent();
    }
    if (this.sun.target.position.distanceTo(center) > 2 || this.extent !== extent) {
      this.extent = extent;
      this.sun.target.position.copy(center);
      this.sun.position.copy(center).addScaledVector(sunPos, Math.max(3, extent * 0.109));
      const c = this.sun.shadow.camera;
      Object.assign(c, { left: -extent, right: extent, bottom: -extent, top: extent, far: 125 });
      c.updateProjectionMatrix();
      this.renderer.shadowMap.needsUpdate = true;
    }
  }
  offset(dx, dy) {
    return new T.Vector3()
      .addScaledVector(right, dx / this.scale)
      .addScaledVector(front, dy / (this.scale * Math.sin(elevation)));
  }
  pan(dx, dy) {
    if (this.flight?.tour) {
      const a = this.flight.angle;
      this.move((dx * Math.cos(a) + dy * Math.sin(a)) * 0.008, (dy * Math.cos(a) - dx * Math.sin(a)) * 0.008);
      return;
    }
    let v = this.offset(dx, dy);
    this.move(v.x, v.z);
  }
  hit(x, y, round = true) {
    const p = this.offset(x - this.width / 2, y - this.height / 2).add(this.pivot);
    return round ? { x: Math.round(p.x), z: Math.round(p.z) } : p;
  }
  pick(x, y) {
    // When inspecting, hit the visible housing rather than the floor behind it.
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((x * 2) / this.width - 1, 1 - (y * 2) / this.height), this.camera);
    const ground = this.hit(x, y);
    const nearby = this.visibleTiles.filter(
      (p) => Math.abs(p.b.x - ground.x) <= 2 && Math.abs(p.b.z - ground.z) <= 3
    );
    const hit = ray.intersectObjects(
      nearby.map((p) => p.group),
      true
    )[0];
    if (hit) {
      let node = hit.object;
      while (node && !node.userData.tile) node = node.parent;
      if (node) return node.userData.tile;
    }
    return ground;
  }
  zoomAt(f, x = this.width / 2, y = this.height / 2) {
    if (this.flight.tour) return this.flight.zoom(1 / f);
    let before = this.hit(x, y, false);
    this.zoom = clamp(this.zoom * f, 0.5, 2.24);
    this.move(0, 0);
    let after = this.hit(x, y, false);
    this.move(before.x - after.x, before.z - after.z);
  }
  sync(s) {
    for (const [k, p] of Object.entries(this.placed)) {
      const b = s.buildings[k];
      if (
        b &&
        b === p.b &&
        p.dir === b.dir &&
        (!['pipe', 'belt'].includes(b.type) || incoming(s, b) === p.from)
      )
        continue;
      p.layer.removeFromParent();
      delete this.placed[k];
    }
    this.ground.occupy(s.buildings);
    for (const [k, b] of Object.entries(s.buildings)) {
      if (this.placed[k]) continue;
      const { x, z, type, dir } = b,
        from = ['belt', 'pipe'].includes(type) ? incoming(s, b) : dir;
      const group = model(type, dir, from);
      group.userData.tile = { x, z };
      group.position.set(x, 0, z);
      group.updateMatrixWorld(true);
      const ao = plane(this.contactMat, x, 0.016, z, type === 'hub' ? 3.15 : type === 'belt' ? 1.5 : 1.88);
      const [vx, vz] = DIR[dir];
      const arrow = plane(this.arrowMat, x + vx * 0.56, 0.23, z + vz * 0.56, 0.41);
      arrow.rotation.order = 'YXZ';
      arrow.rotation.y = (-dir * PI) / 2;
      arrow.visible = false;
      arrow.renderOrder = 21;
      const clouds = [],
        vent = smoke(type);
      let origin;
      if (vent) {
        origin = new T.Vector3(...vent).applyMatrix4(group.matrixWorld);
        for (let i = 0; i < 6; i++) clouds.push(this.sprite('#c4ced7', 0.18));
        const m = this.sprite('#ff7224', 1.14, true);
        clouds.push(m);
        m.position.set(x, 0.68, z);
      } else if (type === 'hub') {
        const m = this.sprite('#2eaaff', 1.25, true);
        clouds.push(m);
        m.position.set(x, 1.15, z);
      }
      const layer = new T.Group();
      layer.add(ao, group, arrow, ...clouds);
      this.placed[k] = { layer, group, b, from, dir, ao, arrow, clouds, origin };
    }
    const hub = this.placed['0,-1'];
    if (hub) {
      const compact = DIR.some(([x, z]) => {
        const b = s.buildings[x + ',' + (z - 1)];
        return b && b.type !== 'belt';
      });
      const scale = compact ? 0.65 : 1;
      hub.group.scale.setScalar(scale);
      hub.clouds[0].position.y = 1.15 * scale;
      hub.ao.scale.setScalar(3.15 * scale);
      hub.group.updateMatrixWorld(true);
    }
    this.built = Object.values(this.placed);
    this.refreshRange(true);
    this.renderer.shadowMap.needsUpdate = true;
  }
  selection(a, b) {
    this.marquee.visible = Boolean(a);
    if (!a) return;
    b ??= a;
    this.marquee.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
    this.marquee.scale.set(1 + Math.abs(a.x - b.x), 1, 1 + Math.abs(a.z - b.z));
  }
  preview(plans, error, focus, building = false, showGrid = true) {
    const id = plans.map((p) => p.type + p.dir + p.x + ',' + p.z).join('|') + !!error;
    this.ground.grid.material.opacity = building ? 0.34 : showGrid ? 0.09 : 0;
    this.cursor.visible = !!focus;
    if (focus) {
      this.cursor.position.set(focus.x, 0, focus.z);
      this.cursor.userData.setColor(error ? '#ff665c' : building ? '#5cffe3' : '#ffda67');
    }
    for (const p of this.built) {
      p.arrow.visible = !fixed.includes(p.b.type) && (building || (focus?.x === p.b.x && focus?.z === p.b.z));
    }
    if (id === this.prev) return;
    this.prev = id;
    this.ghost.clear();
    if (!this.tint)
      this.tint = [0x4afad8, 0xff6457].map(
        (c) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.29, depthWrite: false })
      );
    for (const { type, x, z, dir } of plans) {
      if (!type || type === 'remove') continue;
      const m = model(type, dir);
      m.traverse((o) => {
        if (o.isMesh) {
          o.material = this.tint[+!!error];
          o.castShadow = false;
        }
      });
      m.position.set(x, 0.028, z);
      this.ghost.add(m);
      if (!fixed.includes(type)) {
        const [dx, dz] = DIR[dir],
          ar = plane(this.arrowMat, x + 0.62 * dx, 0.48, z + 0.62 * dz, 0.69);
        ar.rotation.order = 'YXZ';
        ar.rotation.y = (-dir * PI) / 2;
        ar.renderOrder = 30;
        this.ghost.add(ar);
      }
    }
  }
  draw(s, dt) {
    const t = s.t;
    this.refreshRange();
    let i = 0;
    for (const p of this.visibleTiles) {
      const { group, b, origin, clouds } = p,
        run = active(s, b);
      group.userData.tick?.(t, run);
      if (origin) {
        for (let j = 0; j < 6; j++) {
          let m = clouds[j],
            f = (t * 0.64 + j / 6 + b.x * 0.71 + MAP_LIMIT) % 1;
          m.visible = run && !this.eco;
          m.position.copy(origin);
          m.position.x += f * f * 0.59 + Math.sin(4 * f + t * 1.6) * f * 0.12;
          m.position.y += f * 1.28;
          m.scale.setScalar((0.19 + f * 0.42) * Math.min(1, 4 - 4 * f));
        }
        clouds[6].visible = run;
      }
      for (const q of cargo(s, b)) {
        const [x, z, dx, dz] = path(q.from, q.dir, q.t);
        let m = this.parcels[i];
        if (!m || m.name !== q.item) {
          if (m) this.scene.remove(m);
          m = parcel(q.item);
          this.parcels[i] = m;
          m.name = q.item;
          this.scene.add(m);
        }
        m.visible = true;
        m.rotation.y = q.item.startsWith('part') ? 0 : -Math.atan2(dz, dx);
        m.position.set(
          b.x + x,
          b.type === 'pipe'
            ? 0.36
            : b.type === 'bridge' && q.dir % 2
              ? 0.17 + 0.36 * Math.sin(q.t * PI)
              : ['sorter', 'splitter'].includes(b.type)
                ? 0.28
                : 0.168,
          b.z + z
        );
        i++;
      }
    }
    for (; i < this.parcels.length; i++) this.parcels[i].visible = false;
    for (const { m, x, z, y, f } of this.air) {
      m.visible = !this.eco;
      m.position.set(
        this.target.x + x + Math.sin(t * 0.2 + f) * 0.51,
        y + Math.sin(t * 0.7 + z) * 0.34,
        this.target.z + z + Math.sin(t * 0.15 + f) * 0.47
      );
    }
    this.effects = this.effects.filter((p) => {
      p.time += dt;
      p.m.position.addScaledVector(p.v, dt);
      p.v.y -= dt * 5;
      p.m.scale.setScalar(0.143 * (1 - p.time));
      if (p.time < 0.92) return true;
      this.scene.remove(p.m);
      return false;
    });
    this.ground.sea.material.uniforms.uTime.value = t;
    this.ground.sea.material.uniforms.haze.value = this.flight.tour ? 1 : 0;
    this.renderer.render(this.scene, this.flight.draw(s, dt));
  }
  minimap(c, s) {
    const ctx = c.getContext('2d'),
      w = c.width,
      h = c.height,
      scale = w / span,
      vertical = h / span;
    const map = (x, z) => [
      w / 2 + (x * right.x + z * right.z) * scale,
      h / 2 + (x * front.x + z * front.z) * vertical,
    ];
    if (!this.basemap || this.basemap.width !== w || this.basemap.height !== h) {
      this.basemap = document.createElement('canvas');
      this.basemap.width = w;
      this.basemap.height = h;
      const bg = this.basemap.getContext('2d');
      bg.fillStyle = '#0c2431';
      bg.fillRect(0, 0, w, h);
      for (const k of cells) {
        const [x, z] = k.split(',').map(Number),
          [u, v] = map(x, z);
        bg.fillStyle = cliffs.has(k) ? '#1b2b35' : regions[regionTiles[k] || 0].map;
        bg.fillRect(u - scale * 0.68, v - vertical * 0.68, scale * 1.36, vertical * 1.36);
      }
      for (const [k, res] of Object.entries(ores)) {
        let [u, v] = map(...k.split(',').map(Number));
        bg.fillStyle = ITEMS[res]?.color || '#eee';
        bg.beginPath();
        bg.arc(u, v, scale * 0.59, 0, PI * 2);
        bg.fill();
      }
    }
    ctx.drawImage(this.basemap, 0, 0);
    for (const { x, z, type } of Object.values(s.buildings)) {
      const [u, v] = map(x, z);
      ctx.fillStyle = type === 'hub' ? 'white' : '#ffc341';
      ctx.fillRect(u - 1.65, v - 1.65, 3.3, 3.3);
    }
    const [u, v] = map(this.pivot.x, this.pivot.z),
      a = (this.width / this.scale) * scale,
      b = ((this.height / this.scale) * vertical) / Math.sin(elevation);
    ctx.strokeStyle = '#e2f5fc';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(u - a / 2, v - b / 2, a, b);
    ctx.fillStyle = '#e2f5fc18';
    ctx.fillRect(u - a / 2, v - b / 2, a, b);
  }
  navigate(x, y) {
    const pos = right
      .clone()
      .multiplyScalar((x - 0.5) * span)
      .addScaledVector(front, (y - 0.5) * span);
    this.target.copy(pos);
    this.move(0, 0);
  }
}
