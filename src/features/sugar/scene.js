// ฉาก 3D ทั้งหมดใช้ renderer ตัวเดียว ย้าย canvas ไปตามหน้าที่เปิดอยู่
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { make, mesh, plainProduct } from './models.js';
import { sugarField, wave } from './field.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RED = new THREE.Color('#c41e26'), WHITE = new THREE.Color('#fffaf8'), PINK = new THREE.Color('#f2a9ab'), WINE = new THREE.Color('#7d1018');
const ease = (a, b, dt, k = 7) => calm ? b : a + (b - a) * (1 - Math.exp(-dt * k));
const rand = (seed) => { const x = Math.sin(seed * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- วัสดุและรูปทรง ---------- */
function grain() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), d = g.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = 120 + Math.random() * 135; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const grainMap = grain();
const sugar = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: .62, bumpMap: grainMap, bumpScale: 1.6, sheen: .5, sheenRoughness: .4, sheenColor: new THREE.Color('#ffffff') });
/* ---------- เวที ---------- */
export class Stage {
  constructor() {
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02;
    r.setPixelRatio(this.sharp());
    this.env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture;
    this.canvas = r.domElement; this.canvas.className = 'gl'; this.canvas.setAttribute('aria-hidden', 'true');
    this.pointer = new THREE.Vector2(9, 9); this.ray = new THREE.Raycaster(); this.jobs = new Map(); this.rest = 0; this.sweets = []; this.shades = []; this.dirty = 1; this.modes = {};
    this.models = {}; // ปั้นเมื่อใช้ครั้งแรก
    this.size = new ResizeObserver(() => this.fit()); this.seen = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.dirty = 1; });
    this.bind(); this.last = performance.now(); r.setAnimationLoop((t) => this.tick(t));
  }
  /* เปลี่ยนขนาดผืนผ้าใบหนึ่งครั้งค้างได้ราว 100ms จึงจองไว้เท่าหน้าต่าง แล้วแต่ละหน้าวาดเฉพาะมุมซ้ายบนเท่าที่ใช้ (ส่วนเกินถูก host ตัดทิ้ง) */
  resize(ratio) {
    const c = this.canvas, r = this.r, W = Math.max(this.w, innerWidth), H = Math.max(this.h, innerHeight), has = c.width / ratio, tall = c.height / ratio;
    const fresh = ratio !== r.getPixelRatio() || has < this.w || tall < this.h || has > W * 1.4 || tall > H * 1.4;
    if (fresh) { r.setDrawingBufferSize(W, H, ratio); c.style.width = `${c.width / ratio}px`; c.style.height = `${c.height / ratio}px`; }
    r.setViewport(0, c.height / ratio - this.h, this.w, this.h); this.dirty = 1; return fresh;
  }
  /* วัสดุที่ใช้ซ้ำข้ามฉาก ถ้าทิ้งแล้วสร้างใหม่ การ์ดจอต้องแปล shader ใหม่ทุกครั้งที่เปลี่ยนหน้า */
  sweet(i, color) { const m = this.sweets[i] ??= sugar(WHITE.clone()); m.color.copy(color); return m; }
  shade(i, color, opacity) { const m = this.shades[i] ??= new THREE.ShadowMaterial(); m.color.set(color); m.opacity = opacity; return m; }
  sharp() { return Math.min(devicePixelRatio, 2); }
  model(id) { return this.models[id] ??= (() => { const g = new THREE.Group(); const [kind, order, name] = id.split('|'); g.add(kind === 'plain' ? plainProduct(+order, name) : make[id]()); return g; })(); }
  borrow(id, work) { const item = this.model(id), home = item.parent, keep = [item.position.clone(), item.rotation.clone(), item.scale.clone()]; work(item); home ? home.add(item) : item.removeFromParent(); item.position.copy(keep[0]); item.rotation.copy(keep[1]); item.scale.copy(keep[2]); }
  base(fov = 28, shadow = 9) {
    const scene = new THREE.Scene(); scene.environment = this.env; scene.environmentIntensity = .62;
    const cam = new THREE.PerspectiveCamera(fov, 1, .1, 200), sun = new THREE.DirectionalLight('#fff3ea', 2.5);
    sun.position.set(-6, 12, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 50 });
    scene.add(sun, sun.target); return { scene, cam, sun };
  }
  floor(scene, opacity = .2) { const f = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), this.shade(0, '#7a1c22', opacity)); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; f.own = true; scene.add(f); }
  mount(host, mode, opts = {}) {
    this.unmount(); this.host = host; host.prepend(this.canvas); this.visible = true;
    this.mode = this['make_' + mode](opts); const full = this.sharp(); this.ratio = full; this.rest = performance.now() + 1500; this.tuning = { gaps: [], warm: true, now: full, floor: full > 1 ? Math.max(1, full * .6) : full * .85, miss: 0 }; this.size.observe(host); this.seen.observe(host); this.fit(); return this.mode;
  }
  unmount() { this.size.disconnect(); this.seen.disconnect(); this.mode?.dispose?.(); this.mode?.scene.traverse((o) => { if (o.isLight) o.dispose(); if (o.own) o.geometry.dispose(); }); this.mode = null; this.host = null; this.canvas.remove(); this.pointer.set(9, 9); }
  fit() {
    if (!this.host) return; const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.w = w; this.h = h; const fresh = this.resize(this.ratio), c = this.mode.cam; c.aspect = w / h; this.mode.fit?.(w, h); c.updateProjectionMatrix(); this.dirty = 1;
    if (fresh && this.mode.still) this.r.render(this.mode.scene, c); // เปลี่ยนขนาดแล้วภาพหาย วาดทันทีไม่ให้กะพริบ
  }
  bind() {
    const c = this.canvas, at = (e) => { this.touch = e.pointerType === 'touch'; const b = c.getBoundingClientRect(); this.pointer.set((e.clientX - b.left) / this.w * 2 - 1, 1 - (e.clientY - b.top) / this.h * 2); this.dirty = 1; };
    let down = null;
    addEventListener('pointermove', (e) => { if (!this.host) return; if (down) { this.mode?.drag?.(e.clientX - down.px, e.clientY - down.py); down.px = e.clientX; down.py = e.clientY; } if (e.target === c || this.mode?.wide) at(e); });
    c.addEventListener('pointerleave', () => { this.pointer.set(9, 9); this.dirty = 1; });
    c.addEventListener('pointerdown', (e) => { at(e); down = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY }; });
    addEventListener('pointercancel', () => { down = null; });
    addEventListener('pointerup', (e) => { if (!down) return; const dx = e.clientX - down.x, tap = Math.hypot(dx, e.clientY - down.y) < 6; down = null; if (tap) this.mode?.tap?.(); else this.mode?.swipe?.(dx); });
  }
  tick(t) {
    const gap = t - this.last, dt = Math.min(.05, gap / 1000); this.last = t;
    if (this.jobs.size && !this.drawing && t > this.rest && !this.mode?.hold && !this.mode?.busy) void this.draw(this.jobs.keys().next().value); // รูปย่อรอจนหน้าเข้าที่แล้ว ไม่ให้กระตุก
    if (!this.mode || !this.visible) return;
    if (this.mode.hold) this.tune(gap);
    const moving = this.mode.step(dt, t / 1000);
    if (moving || this.dirty) { this.r.render(this.mode.scene, this.mode.cam); this.dirty = 0; }
  }
  /* ยังไม่ถึง 120fps ให้ลองลดความละเอียด ถ้าลดแล้วไม่เร็วขึ้น (เช่นจอ 60Hz) คืนค่าเดิม */
  tune(gap) {
    const q = this.tuning; if (!q || q.done || gap > 200) return; q.gaps.push(gap); if (q.gaps.length < 40) return;
    const ms = q.gaps.sort((a, b) => a - b)[20]; q.gaps = [];
    if (q.warm) { q.warm = false; return; }
    const size = (r) => { q.now = this.ratio = r; this.resize(r); };
    if (ms < 9) { q.done = true; return; }
    if (!q.best || ms < q.best * .88) { q.best = ms; q.keep = q.now; q.miss = 0; } else if (++q.miss === 2) { size(q.keep); q.done = true; return; }
    const next = Math.max(q.floor, q.now * .84); if (next === q.now) { size(q.keep); q.done = true; } else size(next);
  }
  screen(v) { const p = v.clone().project(this.mode.cam); return [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.h]; }

  /* หน้าเข้าสู่ระบบ: เนินน้ำตาลก้อน */
  make_field() {
    const { scene, cam, sun } = this.base(34, 24); sun.position.set(-14, 16, 4); sun.castShadow = false; scene.environmentIntensity = .5;
    const hit = new THREE.Vector3(99, 0, 99), aim = hit.clone(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const riders = [['vita', 8, 1, -.3], ['dokdo', -2, 3, .25], ['bag', -5.5, -3, .3], ['fruity', 3, 6, -.2]].map(([id, x, z, ry]) => { const g = this.model(id); g.position.set(0, 0, 0); g.scale.setScalar(1.75); scene.add(g); return { g, x, z, ry }; });
    const field = sugarField(grainMap, { WINE, RED, PINK, WHITE }, riders), U = field.uniforms; scene.add(field.mesh);
    // ความสูงและรัศมีของสินค้า ใช้คำนวณเงา
    riders.forEach((q) => { const s = new THREE.Box3().setFromObject(q.g).getSize(new THREE.Vector3()); q.h = s.y; q.r = Math.min(s.x, s.z) * .5; });
    let press = 0;
    const lift = (x, z) => press * 1.7 * Math.exp(-((x - hit.x) ** 2 + (z - hit.z) ** 2) / 9);
    return { scene, cam, wide: true, hold: true, fit: (w, h) => { const tall = w / h < 1; cam.position.set(tall ? 0 : 2, 9.5, tall ? 27 : 23); cam.lookAt(tall ? 0 : 2, tall ? 2.6 : 3.6, 0); field.cull(cam); },
      step: (dt, t) => {
        if (calm) t = 3;
        this.ray.setFromCamera(this.pointer, cam); const on = Math.abs(this.pointer.x) <= 1 && this.ray.ray.intersectPlane(plane, aim);
        press = ease(press, on ? 1 : 0, dt, 4); if (on) hit.lerp(aim, hit.x === 99 ? 1 : 1 - Math.exp(-dt * 6));
        U.t.value = t; U.press.value = press; U.hit.value.set(hit.x, hit.z);
        riders.forEach((r, i) => { const y = wave(r.x, r.z, t) + lift(r.x, r.z); U.rider.value[i].set(r.x, r.z, y + r.h, r.r); r.g.position.y = y + .05; r.g.position.x = r.x; r.g.position.z = r.z; r.g.rotation.set((wave(r.x, r.z + 1, t) - wave(r.x, r.z - 1, t)) * .12, r.ry, (wave(r.x - 1, r.z, t) - wave(r.x + 1, r.z, t)) * -.12); });
        return !calm;
      }, dispose: () => { riders.forEach((q) => { q.g.removeFromParent(); q.g.rotation.set(0, 0, 0); }); field.dispose(); } };
  }

  /* หน้าแรก: ความสูงของกองน้ำตาลคือค่าจริงของแบรนด์ */
  make_shelf({ brands, value, unit, selected, onPick, onFrame }) {
    const { scene, cam } = this.base(24, 14); this.floor(scene);
    const H = .62, GAP = 1.95, WIDE = brands.length * GAP + 3.75, geo = new RoundedBoxGeometry(1.24, .6, 1.24, 4, .085); geo.translate(0, .3, 0);
    const box = new THREE.BoxGeometry(1.8, 1, 1.8); box.translate(0, .5, 0);
    const towers = brands.map((b, n) => {
      const g = new THREE.Group(), mat = this.sweet(n, WHITE), cubes = Array.from({ length: 11 }, (_, i) => { const c = mesh(geo, mat); c.rotation.y = (rand(n * 20 + i) - .5) * .16; c.position.x = (rand(n * 33 + i) - .5) * .05; g.add(c); return c; });
      const item = this.model(b.model); item.rotation.set(0, 0, 0); item.position.set(0, 0, 0); item.scale.setScalar(.86); g.add(item);
      const hit = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ visible: false })); hit.userData.id = b.id; g.add(hit); scene.add(g);
      return { b, g, mat, cubes, item, hit, n: 0, goal: 0, x: 0, gx: 0, spin: 0, hop: 0, red: 0 };
    });
    let sel = selected, shift = 0, narrow = false, first = true, lookX = 0, hover = null, D = 30, edge = 0;
    const M = { scene, cam, towers,
      set(value, unit) { [...towers].sort((a, b) => value(a.b) - value(b.b)).forEach((t, i) => { t.goal = value(t.b) / unit; t.gx = (i - (towers.length - 1) / 2) * GAP; t.rank = i; if (first) t.x = t.gx; }); first = false; },
      select(id) { sel = id; const t = towers.find((q) => q.b.id === id); if (!calm) t.spin = Math.PI * 2; },
      move(d) { const t = towers.find((q) => q.b.id === sel), n = towers.find((q) => q.rank === t.rank + d); if (n) onPick(n.b.id); },
      fit: (w, h) => { narrow = w / h < 1.25; const T = Math.tan(cam.fov * Math.PI / 360), H0 = narrow ? 10.2 : 10.4; edge = Math.max(0, WIDE / 2 - .9 - H0 * w / h / 2); D = Math.max(H0 / 2 / T, narrow ? 0 : WIDE / 2 / (T * w / h)); this.dirty = 1; },
      tap: () => { const id = pick(); if (id) onPick(id); }, swipe: (dx) => { if (narrow) M.move(dx < 0 ? 1 : -1); },
      step: (dt) => {
        const id = pick(); if (id !== hover) { hover = id; this.canvas.style.cursor = id ? 'pointer' : ''; }
        let busy = 0; const go = (a, b, k) => { const v = ease(a, b, dt, k); if (Math.abs(v - b) < .0006) return b; busy = 1; return v; };
        for (const t of towers) {
          t.n = go(t.n, t.goal, 3.4 + t.rank * .12); t.x = go(t.x, t.gx, 4); t.spin = go(t.spin, 0, 3); t.hop = go(t.hop, hover === t.b.id ? .22 : 0, 10); t.red = go(t.red, sel === t.b.id ? 1 : 0, 8);
          t.g.position.x = t.x; t.g.position.z = Math.min(2.4, Math.abs(t.x - t.gx)) * (t.rank % 2 ? .7 : -.7);
          t.cubes.forEach((c, i) => { const s = Math.min(1, t.n - i); c.visible = s > .02; c.scale.y = Math.max(.02, s); c.position.y = i * H; });
          t.item.position.y = t.n * H + t.hop; t.item.rotation.y = t.spin + (t.x * -.045); t.hit.scale.y = t.n * H + 2; t.mat.color.copy(WHITE).lerp(RED, t.red);
        }
        const s = towers.find((t) => t.b.id === sel);
        shift = go(shift, narrow ? Math.max(-edge, Math.min(edge, s.gx)) : s.gx * .035, 5); lookX = go(lookX, narrow || this.pointer.x > 1 ? 0 : this.pointer.x * .7, 4);
        cam.position.set(shift + lookX, narrow ? 5.6 : 5.9, D); cam.lookAt(shift, narrow ? 3.4 : 4.15, 0); cam.updateMatrixWorld();
        if (busy || this.dirty) onFrame(towers.map((t) => ({ id: t.b.id, at: this.screen(new THREE.Vector3(t.x, 0, t.g.position.z + .75)) })));
        return busy;
      }, dispose: () => { geo.dispose(); box.dispose(); towers.forEach((t) => { t.hit.material.dispose(); t.item.removeFromParent(); }); this.canvas.style.cursor = ''; } };
    const pick = () => { if (Math.abs(this.pointer.x) > 1) return null; this.ray.setFromCamera(this.pointer, cam); return this.ray.intersectObjects(towers.map((t) => t.hit))[0]?.object.userData.id ?? null; };
    M.set(value, unit); return M;
  }

  /* หน้าแบรนด์และหน้าเปรียบเทียบ: ลากเพื่อหมุนสินค้า */
  make_viewer({ ids, red = 0 }) {
    const { scene, cam } = this.base(22, 9); this.floor(scene, .24);
    const geo = new RoundedBoxGeometry(1.75, .5, 1.75, 5, .1); geo.translate(0, .25, 0);
    const items = ids.map((id, i) => { const g = new THREE.Group(), item = this.model(id), slab = mesh(geo, this.sweet(i, i === red ? RED : WHITE)); item.rotation.set(0, .34, 0); item.position.set(0, .5, 0); item.scale.setScalar(1); g.add(slab, item); scene.add(g); return { g, item }; });
    let turn = calm ? -.3 : -1.5, goal = -.3, tilt = 0, pop = 1;
    return { scene, cam, drag: (dx, dy) => { goal += dx * .012; tilt = Math.max(-.25, Math.min(.7, tilt + dy * .005)); this.dirty = 1; }, swap: (id) => { const q = items[0]; q.item.removeFromParent(); q.item = this.model(id); q.item.rotation.set(0, .34, 0); q.item.position.set(0, .5, 0); q.g.add(q.item); goal = -.3; turn = calm ? goal : -1.5; pop = calm ? 1 : .55; tilt = 0; this.dirty = 1; },
      fit: (w, h) => { const T = Math.tan(cam.fov * Math.PI / 360), n = ids.length, D = Math.max(3.7 / 2 / T, n * 2.5 / 2 / (T * w / h)), W = 2 * D * T * w / h; cam.position.z = D; items.forEach((q, i) => { q.g.position.x = ((i + .5) / n - .5) * W; }); },
      step: (dt) => { turn = ease(turn, goal, dt, 4); pop = ease(pop, 1, dt, 7); items.forEach((q) => { q.g.rotation.y = turn; q.item.scale.setScalar(pop); }); const D = cam.position.z, a = .2 + tilt; cam.position.y = 1.35 + Math.sin(a) * D * .9; cam.lookAt(0, 1.22, 0); return Math.abs(turn - goal) > .0006; },
      dispose: () => { items.forEach((q) => q.item.removeFromParent()); geo.dispose(); } };
  }

  /* หน้า Our Brand: ชั้นวางให้เลือกแบรนด์ แล้วสินค้าที่เลือกบินไปยืนในหน้าแบรนด์ ฉากเดียวกันตลอดจึงไม่มีรอยต่อ
     k = 0 คือชั้นวาง, k = 1 คือหน้าแบรนด์ (มุมกล้องเดียวกับ make_viewer ในกรอบของ slot) */
  make_roster({ brands, selected, open, model, slot, onSelect, onOpen, onFrame }) {
    const { scene, cam, sun } = this.base(22, 11), T = Math.tan(cam.fov * Math.PI / 360), GAP = 2.2, WIDE = brands.length * GAP + 1.2, mid = (brands.length - 1) / 2;
    const plane = (i, own) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), this.shade(i, '#3d2a30', 0)); f.receiveShadow = f.own = true; Object.assign(f.position, own); scene.add(f); return f; };
    const wall = plane(0, {}), ground = plane(1, {}); wall.position.set(0, 30, -1.55); /* เงาบนผนังจบที่ระดับชั้น */ ground.rotation.x = -Math.PI / 2;
    const geo = new RoundedBoxGeometry(1.75, .5, 1.75, 5, .1); geo.translate(0, .25, 0);
    const plank = new RoundedBoxGeometry(WIDE, .36, 2.9, 5, .1), tone = new THREE.Color(), board = mesh(plank, this.sweet(brands.length, WHITE)); board.position.set(0, -.18, 0); board.castShadow = false; scene.add(board);
    const box = new THREE.BoxGeometry(GAP * .96, 3.4, 1.9); box.translate(0, 1.5, 0);
    const spots = brands.map((b, i) => {
      const g = new THREE.Group(), slab = mesh(geo, this.sweet(i, WHITE)), hit = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ visible: false })); hit.userData.id = b.id; g.add(slab, hit); scene.add(g);
      return { b, i, g, slab, hit, block: new THREE.Color(b.block ?? RED), shelf: new THREE.Color(b.shelf ?? WHITE), item: null, a: 0, hop: 0, spin: 0, x: (i - mid) * GAP };
    });
    const put = (q, id) => { if (q.id === id) return; q.item?.removeFromParent(); q.id = id; q.item = this.model(id); q.item.position.set(0, 0, 0); q.item.rotation.set(0, 0, 0); q.g.add(q.item); };
    spots.forEach((q) => put(q, q.b.model));
    const find = (id) => spots.find((q) => q.b.id === id), mix = (a, b, v) => a + (b - a) * v, smooth = (v) => v * v * v * (v * (v * 6 - 15) + 10), clamp = (v) => Math.max(0, Math.min(1, v));
    let sel = find(selected) ?? spots[0], shown = open ? find(open) : null, goal = shown ? 1 : 0, k = goal, age = calm || shown ? 9 : 0, clock = 0, pan = null, look = 0, turn = calm || !shown ? -.3 : -1.5, spun = -.3, tilt = 0, pop = calm || !shown ? 1 : .55;
    if (shown) { sel = shown; put(shown, model); } sel.a = 1; tone.copy(sel.shelf);
    let W = 1, H = 1, shelfH = 1, view = null;
    const from = new THREE.Vector3(), aim = new THREE.Vector3(), eye = new THREE.Vector3(), at = new THREE.Vector3();
    const measure = () => {
      W = this.w; H = this.h; if (!goal) shelfH = H;
      const a = goal && slot(); if (!a) return; const r = a.getBoundingClientRect(), o = this.canvas.getBoundingClientRect(); view = { x: o.left - r.left, y: o.top - r.top, w: r.width, h: r.height };
    };
    const place = () => {
      const K = smooth(k), full = shelfH > 1 ? shelfH : Math.min(H, 760), units = W < 700 ? 4.6 : Math.min(WIDE, W / 62), tall = Math.max(full < 700 ? 7.4 : 6.4, units / (W / full)), D = tall / 2 / T, room = Math.max(0, (WIDE - tall * W / full) / 2), to = Math.max(-room, Math.min(room, sel.x));
      M.to = to; if (pan == null) pan = to;
      from.set(pan + look, tall * .2 + D * .13, D); aim.set(pan, tall * .2, 0);
      const v = view ?? { x: 0, y: 0, w: W, h: full }, D2 = Math.max(3.7 / 2 / T, 2.5 / 2 / (T * v.w / v.h));
      eye.set(0, 1.35 + Math.sin(.2 + tilt) * D2 * .9, D2); at.set(0, 1.22, 0);
      cam.position.lerpVectors(from, eye, K); cam.lookAt(aim.lerp(at, K));
      // ป้ายชื่อใต้ชั้นต้องอยู่เหนือคำอธิบายด้านล่างเสมอ จอเตี้ยจึงยกทั้งชั้นขึ้น
      const a = Math.atan(.13), dy = -.4 - tall * .2 - D * .13, dz = D - 1.45, label = (1 - (dy * Math.cos(a) + dz * Math.sin(a)) / ((dz * Math.cos(a) - dy * Math.sin(a)) * T)) / 2 * full;
      const lift = Math.max(0, label + 40 + (W <= 760 ? 172 : innerHeight <= 768 ? 112 : 158) - full) * (1 - K);
      const fw = mix(W, v.w, K), fh = mix(full, v.h, K); cam.aspect = fw / fh; cam.setViewOffset(fw, fh, v.x * K, v.y * K + lift, W, H); cam.updateMatrixWorld();
      sun.position.x = mix(pan, 0, K) - 6; sun.target.position.x = mix(pan, 0, K);
      wall.material.opacity = .13 * (1 - K); wall.visible = K < 1; ground.material.opacity = .24 * clamp(K * 2 - 1); ground.visible = K > .5;
      board.position.y = -.18 - K * K * 9; board.visible = K < .99;
      for (const q of spots) {
        const mine = q === shown, far = q.i - sel.i, drop = clamp((age - .1 - q.i * .07) / .55), fall = (1 - drop) ** 2 * 6, land = Math.sin(clamp((age - .6 - q.i * .07) / .3) * Math.PI) * -.06;
        const grow = mix(.92, 1.24, q.a), high = mix(.28, 1, q.a), sway = q.a * Math.sin(clock * .9) * .3 + q.spin;
        let x = q.x + Math.sign(far) * .26, y = 0, z = q.a * .35; q.g.visible = true;
        if (mine) { x = mix(x, 0, K); z = mix(z, 0, K); y = Math.sin(K * Math.PI) * .5; q.g.rotation.y = turn * K; q.slab.scale.y = mix(high, 1, K); q.item.scale.setScalar(mix(grow, 1, K) * pop); q.item.rotation.y = mix(sway, .34, K) + K * Math.PI * 2; q.item.position.y = .5 * q.slab.scale.y + q.hop * (1 - K); }
        else { const out = clamp(K * 1.5 - Math.abs(q.i - (shown?.i ?? 0)) * .06); y = -out * out * 9; x += Math.sign(q.i - (shown?.i ?? 0)) * out * 1.6; q.g.visible = out < 1; q.g.rotation.y = out * (q.i % 2 ? .7 : -.7); q.slab.scale.y = high; q.item.scale.setScalar(grow); q.item.rotation.y = sway; q.item.position.y = .5 * high + fall + land + q.hop; }
        q.g.position.set(x, y, z); q.slab.material.color.copy(tone).lerp(q.block, mine ? Math.max(q.a, K) : q.a);
      }
    };
    const M = { scene, cam, still: true, get busy() { return k !== goal || age < 2; },
      select(id) { const q = find(id); if (!q || q === sel) return; sel = q; if (!calm) { q.spin = -Math.PI * 2; q.up = 0; } this.dirty = 1; },
      open: (id, next) => {
        const q = id ? find(id) : null;
        if (q) { const same = q === shown && goal; if (q.id !== next) { put(q, next); if (same && !calm) { pop = .55; turn = -1.5; } } if (shown && shown !== q) { put(shown, shown.b.model); if (k) pop = calm ? 1 : .55; } if (!same) { spun = turn = -.3; tilt = 0; } shown = sel = q; if (same) spun = -.3; goal = 1; }
        else { if (shown) put(shown, shown.b.model); goal = 0; }
        if (calm) k = goal; this.canvas.style.cursor = goal ? 'grab' : ''; this.fit();
      },
      fit: () => { measure(); place(); },
      drag: (dx, dy) => { if (!goal) return; spun += dx * .012; tilt = Math.max(-.25, Math.min(.7, tilt + dy * .005)); this.dirty = 1; },
      tap: () => { const id = k ? null : pick(); if (!id) return; if (this.touch && id !== sel.b.id) onSelect(id); else onOpen(id); },
      swipe: (dx) => { if (goal || !this.touch) return; const q = spots[sel.i + (dx < 0 ? 1 : -1)]; if (q) onSelect(q.b.id); },
      step: (dt) => {
        clock += dt; age += dt; if (k !== goal) k = goal ? Math.min(1, k + dt / 1.05) : Math.max(0, k - dt / .95);
        if (!k && !goal) { shown = null; if (!this.touch) { const id = pick(); this.canvas.style.cursor = id ? 'pointer' : ''; if (id && id !== sel.b.id) onSelect(id); } }
        pan = ease(pan, M.to, dt, 5); look = ease(look, k || this.touch || this.pointer.x > 1 ? 0 : this.pointer.x * .9, dt, 4);
        turn = ease(turn, spun, dt, 4); pop = ease(pop, 1, dt, 7);
        for (const q of spots) { q.a = ease(q.a, q === sel ? 1 : 0, dt, 8); q.spin = ease(q.spin, 0, dt, 4.5); if (q.up != null) { q.up += dt / .5; q.hop = Math.sin(clamp(q.up) * Math.PI) * .45; if (q.up >= 1) { q.up = null; q.hop = 0; } } }
        tone.lerp(sel.shelf, calm ? 1 : 1 - Math.exp(-dt * 6)); board.material.color.copy(tone);
        place(); if (k < 1) onFrame(spots.map((q) => ({ id: q.b.id, at: this.screen(from.set(q.x + Math.sign(q.i - sel.i) * .26, -.4, 1.45)) })));
        return k < 1 ? !calm || Math.abs(pan - M.to) > .001 : Math.abs(turn - spun) > .0006 || pop < .999;
      },
      dispose: () => { spots.forEach((q) => { q.item.removeFromParent(); q.hit.material.dispose(); }); geo.dispose(); box.dispose(); plank.dispose(); this.canvas.style.cursor = ''; } };
    const pick = () => { if (Math.abs(this.pointer.x) > 1) return null; this.ray.setFromCamera(this.pointer, cam); return this.ray.intersectObjects(spots.map((q) => q.hit))[0]?.object.userData.id ?? null; };
    if (shown) this.canvas.style.cursor = 'grab';
    return M;
  }

  /* รูปย่อของสินค้า คืนฟังก์ชันสำหรับเลิกรอ รูปที่ไม่มีใครรอแล้วจะไม่ถูกวาด */
  packshot(id, done) {
    const waiting = this.jobs.get(id) ?? new Set(); waiting.add(done); this.jobs.set(id, waiting);
    return () => { waiting.delete(done); if (!waiting.size && this.jobs.get(id) === waiting) this.jobs.delete(id); };
  }
  /* วาดลงแผ่นแยกขนาดเล็ก ไม่แตะผืนผ้าใบหลัก และรอการ์ดจอทำเสร็จโดยไม่หยุดหน้าเว็บ */
  async draw(id) {
    const S = 360, r = this.r, waiting = this.jobs.get(id); this.drawing = true;
    try {
      const { scene, cam, sheet } = this.booth ??= (() => {
        const b = this.base(22, 4); b.sun.shadow.mapSize.set(1024, 1024); b.cam.position.set(0, 2, 6.8); b.cam.lookAt(0, .98, 0);
        const sheet = new THREE.WebGLRenderTarget(S, S, { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' }); sheet.isXRRenderTarget = true; // ให้สีและ shader ตรงกับที่วาดบนจอ ถ้าไม่ระบุ RGBA8 การลบรอยหยักจะคัดลอกไม่ได้และรูปว่างเปล่า
        return { ...b, sheet };
      })();
      this.borrow(id, (item) => { item.position.set(0, 0, 0); item.rotation.set(0, -.35, 0); item.scale.setScalar(.92); scene.add(item); r.setRenderTarget(sheet); r.render(scene, cam); r.setRenderTarget(null); });
      const raw = await r.readRenderTargetPixelsAsync(sheet, 0, 0, S, S, new Uint8Array(S * S * 4)), c = document.createElement('canvas'); c.width = c.height = S;
      const g = c.getContext('2d'), out = g.createImageData(S, S), d = out.data;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = ((S - 1 - y) * S + x) * 4, o = (y * S + x) * 4, a = raw[i + 3]; if (a) { const k = 255 / a; d[o] = raw[i] * k; d[o + 1] = raw[i + 1] * k; d[o + 2] = raw[i + 2] * k; d[o + 3] = a; } }
      g.putImageData(out, 0, 0);
      const blob = await new Promise((ok) => c.toBlob(ok)); if (blob) { const url = URL.createObjectURL(blob); waiting.forEach((done) => done(url)); }
    } catch (error) { console.warn('packshot', id, error); }
    if (this.jobs.get(id) === waiting) this.jobs.delete(id); this.drawing = false; this.rest = performance.now() + 60;
  }
}
