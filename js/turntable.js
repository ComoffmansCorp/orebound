import * as T from '../vendor/three.module.min.js';
import { model } from './transport.js';

// A single private WebGL canvas survives panel rebuilds. The visible canvas
// receives only a transparent frame, never the main world's renderer state.
let studio;
let current;
const elevation = 0.552;
const fits = new Map();

function getStudio() {
  if (studio !== undefined) return studio;
  try {
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setClearColor(0, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
    const key = new T.DirectionalLight(0xffefd4, 2.67);
    key.position.set(-4, 7, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 16 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.008;
    const rim = new T.DirectionalLight(0x71cbff, 1.21);
    rim.position.set(3, 4, -5);
    scene.add(new T.HemisphereLight(0xe4f6ff, 0x9ab3e2, 1.75), key, rim);
    studio = { renderer, scene, camera };
  } catch {
    studio = null;
  }
  return studio;
}

// Find the full swept silhouette, including moving parts. This keeps the
// projection stable through a 360° turn even for asymmetric machinery.
function fit(type, group) {
  if (fits.has(type)) return fits.get(type);
  let bottom = Infinity,
    top = -Infinity,
    radius = 0;
  const point = new T.Vector3(),
    s = Math.sin(elevation),
    c = Math.cos(elevation);
  for (const time of [0, 0.54, 1.64]) {
    group.userData.tick?.(time, true);
    group.updateMatrixWorld(true);
    group.traverse((mesh) => {
      const p = mesh.geometry?.attributes.position;
      if (!p) return;
      for (let i = 0; i < p.count; i++) {
        point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
        const r = Math.hypot(point.x, point.z);
        radius = Math.max(radius, r);
        bottom = Math.min(bottom, point.y * c - r * s);
        top = Math.max(top, point.y * c + r * s);
      }
    });
  }
  const bounds = { radius, height: top - bottom, center: (top + bottom) / 2 / c };
  fits.set(type, bounds);
  return bounds;
}

export function stopPreview() {
  if (!current) return;
  const p = current;
  current = null;
  cancelAnimationFrame(p.frame);
  p.listeners.abort();
  if (p.drag && p.canvas.hasPointerCapture?.(p.drag.id)) p.canvas.releasePointerCapture(p.drag.id);
  p.canvas.style.touchAction = p.touch;
  p.canvas.style.cursor = p.cursor;
  if (p.fallbackStyle !== undefined) p.canvas.style.background = p.fallbackStyle;
  if (p.image) p.image.onload = null;
  p.group?.removeFromParent();
  // Models share their geometry and materials with the factory. Only discard
  // the previous preview's draw list; keep the context and its assets alive.
  studio?.renderer.renderLists.dispose();
}

export function previewBuilding(canvas, type, view) {
  if (current && current.canvas === canvas && current.type === type) return;
  stopPreview();
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const p = (current = {
    canvas,
    type,
    frame: 0,
    listeners: new AbortController(),
    touch: canvas.style.touchAction,
    cursor: canvas.style.cursor,
  });
  const source = view?.pictures?.[type];
  const fallback = () => {
    if (current !== p || p.image) return;
    cancelAnimationFrame(p.frame);
    p.listeners.abort();
    canvas.style.touchAction = p.touch;
    canvas.style.cursor = p.cursor;
    if (!source) return;
    if (!ctx) {
      p.fallbackStyle = canvas.style.background;
      canvas.style.background = 'center / contain no-repeat url("' + source + '")';
      return;
    }
    const image = (p.image = new Image());
    image.onload = () => {
      if (current !== p) return;
      const w = canvas.clientWidth || canvas.width,
        h = canvas.clientHeight || canvas.height;
      const factor = 0.96 * Math.min(w / image.width, h / image.height);
      const u = (image.width * factor * canvas.width) / w,
        v = (image.height * factor * canvas.height) / h;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, (canvas.width - u) / 2, (canvas.height - v) / 2, u, v);
    };
    image.src = source;
  };
  if (!ctx || !getStudio()) return fallback();
  const { scene, renderer, camera } = studio;
  let bounds;
  try {
    p.group = model(type);
    bounds = fit(type, p.group);
    scene.add(p.group);
  } catch {
    return fallback();
  }

  const options = { signal: p.listeners.signal };
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';
  let angle = -0.68,
    time = 0,
    last = 0,
    hold = 0;
  let connected = canvas.isConnected;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const on = (event, listener) => canvas.addEventListener(event, listener, options);
  on('pointerdown', (e) => {
    if (p.drag || e.button !== 0) return;
    e.preventDefault();
    p.drag = { id: e.pointerId, x: e.clientX };
    canvas.setPointerCapture?.(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });
  on('pointermove', (e) => {
    if (e.pointerId !== p.drag?.id) return;
    angle += ((e.clientX - p.drag.x) * Math.PI * 2) / Math.max(120, canvas.clientWidth);
    p.drag.x = e.clientX;
  });
  function release(e) {
    if (e.pointerId !== p.drag?.id) return;
    p.drag = null;
    canvas.style.cursor = 'grab';
    hold = performance.now() + 760;
  }
  on('pointerup', release);
  on('pointercancel', release);
  on('lostpointercapture', release);

  // Respect an intrinsically sized canvas. Its CSS box would otherwise grow
  // on every frame on a Retina screen as the drawing buffer is enlarged.
  const intrinsic =
    !canvas.style.width &&
    !canvas.style.height &&
    canvas.clientWidth === canvas.width &&
    canvas.clientHeight === canvas.height;
  let frozen;
  function paint(now) {
    if (current !== p) return;
    if (connected && !canvas.isConnected) return stopPreview();
    connected ||= canvas.isConnected;
    p.frame = requestAnimationFrame(paint);
    if (document.hidden || (now - last < (p.drag ? 12 : view?.eco ? 48 : 30) && last)) return;
    const w = canvas.clientWidth || canvas.width,
      h = canvas.clientHeight || canvas.height;
    if (!w || !h || (connected && !canvas.getClientRects().length)) return;
    if (reduced) {
      const state = w + ',' + h + ',' + angle;
      if (state === frozen) return;
      frozen = state;
    }
    const dt = last ? Math.min(0.08, (now - last) / 1000) : 0;
    last = now;
    if (!reduced) {
      if (!p.drag && now > hold) angle += dt * 0.295;
      time += dt;
    }
    try {
      if (renderer.getContext().isContextLost()) return fallback();
      const ratio = Math.min(view?.eco ? 1 : 2, window.devicePixelRatio || 1, 900 / Math.max(w, h));
      const width = Math.max(1, Math.round(w * ratio)),
        height = Math.max(1, Math.round(h * ratio));
      if (renderer.domElement.width !== width || renderer.domElement.height !== height)
        renderer.setSize(width, height, false);
      if (!intrinsic) {
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
      }
      const aspect = w / h,
        half = Math.max(bounds.radius / aspect, bounds.height * 0.5) * 1.092;
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      camera.position.set(0, bounds.center + 6 * Math.sin(elevation), 6 * Math.cos(elevation));
      camera.lookAt(0, bounds.center, 0);
      camera.updateProjectionMatrix();
      p.group.rotation.y = angle;
      p.group.userData.tick?.(time, true);
      renderer.render(scene, camera);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(renderer.domElement, 0, 0, canvas.width, canvas.height);
    } catch {
      fallback();
    }
  }
  paint(performance.now());
}
