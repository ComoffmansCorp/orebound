import * as T from '../vendor/three.module.min.js';
import { Ark } from './ark.js';
import { Launch } from './launch.js';
const PI = Math.PI,
  clamp = (x, a, b) => Math.max(a, Math.min(x, b));
function scout() {
  const m = new T.Group(),
    fans = [];
  function box(x, y, z, w, h, d, color, lit = false) {
    const material = lit ? new T.MeshBasicMaterial({ color }) : new T.MeshLambertMaterial({ color });
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    m.add(mesh);
    return mesh;
  }
  box(0, 0.01, 0, 0.27, 0.12, 0.17, 0x203347);
  box(0, 0.084, 0, 0.235, 0.05, 0.15, 0xffb620);
  box(-0.04, 0.115, 0, 0.064, 0.017, 0.089, 0x27323c);
  box(0.14, 0.02, 0, 0.026, 0.057, 0.118, 0x4af5ff, true);
  box(0.1, -0.068, 0, 0.078, 0.042, 0.098, 0x151f2c);
  for (const z of [-1, 1]) {
    box(0, -0.015, 0.15 * z, 0.21, 0.057, 0.156, 0x44576d);
    box(0.012, 0.024, 0.2 * z, 0.147, 0.089, 0.092, 0xf4f7fb);
    box(0, 0.077, 0.2 * z, 0.064, 0.042, 0.072, 0x192f38);
    box(0, -0.028, 0.2 * z, 0.088, 0.022, 0.063, 0x38f5ff, true);
    fans.push(box(0, 0.107, 0.2 * z, 0.29, 0.012, 0.026, 0x89b2cd));
  }
  m.userData.tick = (t) =>
    fans.forEach((f, i) => {
      f.rotation.y = t * (i ? 20 : -20);
    });
  return m;
}
export class Flight {
  constructor(view) {
    this.view = view;
    this.camera = new T.PerspectiveCamera(45, 1, 0.05, 300);
    this.fleet = [scout(), scout(), scout()];
    view.scene.add(...this.fleet);
    this.clock = 0;
  }
  launch(final = false) {
    this.stopTour();
    const pad = Object.values(this.view.placed).find((p) => p.b.type === (final ? 'dock' : 'launchpad'));
    this.pad = pad;
    if (pad) pad.group.visible = false;
    const { x, z } = pad?.b || { x: 0, z: -3 };
    this.view.target.set(x, 0, z);
    this.view.move(0, 0);
    this.view.ground.reveal(x, z, 24);
    const Sequence = final ? Ark : Launch;
    this.movie = new Sequence(this.view.scene, x, z);
    this.clock = 0;
  }
  finish() {
    this.movie?.dispose();
    this.movie = null;
    if (this.pad) this.pad.group.visible = true;
    this.pad = null;
  }
  startTour() {
    this.tour = true;
    this.angle = 0.69;
    this.pitch = 0.46;
    this.distance = 7;
    this.auto = true;
    this.view.scene.fog = new T.FogExp2(0x7798b1, 0.035);
  }
  stopTour() {
    this.tour = false;
    this.view.scene.fog = null;
  }
  orbit(dx, dy) {
    this.auto = false;
    this.angle -= dx * 0.006;
    this.pitch = clamp(this.pitch + dy * 0.005, 0.19, 1.42);
  }
  zoom(n) {
    this.distance = clamp(this.distance * n, 2.1, 19);
  }
  draw(s, dt) {
    const { view, camera } = this,
      t = s.t;
    const night = view.cycle ? clamp(-Math.cos((t * PI) / 138) * 1.6 + 0.1, 0, 1) : 0;
    view.night = night;
    const sunset = Math.sin(night * PI);
    view.sun.color.setRGB(
      1 - 0.56 * night,
      0.865 - 0.45 * night - 0.27 * sunset,
      0.68 + 0.31 * night - 0.27 * sunset
    );
    view.sun.intensity = 2.52 - 1.42 * night;
    view.sky.intensity = 1.76 - 1.01 * night;
    this.fleet.forEach((m, i) => {
      m.visible = !view.eco && s.stage >= i * 2 && !this.movie;
      if (!m.visible) return;
      const v = t * 0.23 + i * 3.1,
        r = 3.35 + i * 1.72;
      m.position.set(Math.sin(v) * r, 1.78 + 0.21 * Math.sin(v * 4) + i * 0.3, Math.cos(v) * r * 0.83);
      m.rotation.set(-0.14, v, 0.04 * Math.sin(v * 3));
      m.userData.tick(t);
    });
    if (!this.movie && !this.tour) return view.camera;
    camera.aspect = view.width / view.height;
    camera.updateProjectionMatrix();
    if (this.movie) {
      this.clock += dt;
      const { position, target } = this.movie.update(Math.min(12, this.clock));
      camera.position.copy(position);
      camera.lookAt(target);
    } else {
      if (this.auto) this.angle += dt * 0.106;
      const focus = view.target.clone();
      focus.y = 0.37;
      const h = Math.cos(this.pitch) * this.distance;
      camera.position.set(
        focus.x + Math.sin(this.angle) * h,
        focus.y + Math.sin(this.pitch) * this.distance,
        focus.z + Math.cos(this.angle) * h
      );
      camera.lookAt(focus);
    }
    return camera;
  }
}
