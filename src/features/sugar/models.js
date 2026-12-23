// โมเดลสินค้าปั้นด้วยโค้ดจากรูปหน้าร้าน ฉลากเขียนขึ้นใหม่ ไม่ได้ใช้ไฟล์โลโก้ของแบรนด์
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ---------- วัสดุและรูปทรง ---------- */
export const matte = (color, rough = .5) => new THREE.MeshStandardMaterial({ color, roughness: rough });
export const gloss = (color, rough = .22, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 1, clearcoatRoughness: .12, ...extra });
const metal = (color, rough = .24) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: .82, clearcoat: .6, clearcoatRoughness: .15 });
const glass = (color, opacity = .32, rough = .06) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, transparent: true, opacity, clearcoat: 1, depthWrite: false });
export function turned(r, h, b = .06) { // ทรงกระบอกขอบมน ฐานอยู่ที่ y=0
  const p = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push(new THREE.Vector2(r - b + Math.sin(a) * b, b - Math.cos(a) * b)); }
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push(new THREE.Vector2(r - b + Math.cos(a) * b, h - b + Math.sin(a) * b)); }
  p.push(new THREE.Vector2(0, h)); return new THREE.LatheGeometry(p, 64);
}
const lathe = (pts) => new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), 56);
const block = (w, h, d, r = .05) => { const g = new RoundedBoxGeometry(w, h, d, 5, r); g.translate(0, h / 2, 0); return g; };
export function mesh(geo, mat, y = 0, x = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !mat.transparent; m.receiveShadow = true; return m; }
const group = (...l) => { const g = new THREE.Group(); g.add(...l); return g; };

/* ---------- ฉลาก ---------- */
const SANS = 'Montserrat, "SV Thai", sans-serif', SERIF = 'Georgia, serif', SOFT = 'Georgia, serif', KR = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
function paper(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const word = (g, s, x, y, size, color, font = SANS, weight = 600, align = 'center') => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };
const sticker = (map, rough = .45) => new THREE.MeshStandardMaterial({ map, transparent: true, roughness: rough, depthWrite: false });
function wrap(r, h, y, arc, draw, flat = 1) { // ฉลากโค้งรอบขวด หันหน้าไปทาง +z
  const W = 640, geo = new THREE.CylinderGeometry(r, r, h, 48, 1, true, -arc / 2, arc); geo.scale(1, 1, flat);
  const m = new THREE.Mesh(geo, sticker(paper(W, Math.round(W * h / (r * arc)), draw))); m.position.y = y + h / 2; m.renderOrder = 3; return m;
}
function flatLabel(w, h, y, z, draw, x = 0) { const W = 480, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sticker(paper(W, Math.round(W * h / w), draw))); m.position.set(x, y, z); m.renderOrder = 3; return m; }
const sideways = (text, color, font, size, turn = -1) => (g, w, h) => { g.translate(w / 2, h / 2); g.rotate(turn * Math.PI / 2); word(g, text, 0, 0, size, color, font, font === SERIF ? 700 : 400); };

/* ---------- ทรงที่ใช้ร่วมกัน ---------- */
function tube({ cap, capR = .4, capH = .42, capMat, body, size = 1.55, flare = .28, crimp, draw }) { // หลอดบีบ ตั้งบนฝา
  const geo = new THREE.CylinderGeometry(.47, .47, size, 72, 26, true), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = Math.max(0, p.getY(i) / size + .5); p.setX(i, p.getX(i) * (1 + t * flare)); p.setZ(i, p.getZ(i) * (1 - Math.pow(t, 1.4) * .95)); }
  geo.computeVertexNormals();
  const map = paper(1280, Math.round(1280 * size / 2.95), (g, w, h) => { g.fillStyle = body; g.fillRect(0, 0, w, h); draw(g, w, h); }); map.wrapS = THREE.RepeatWrapping; map.offset.x = .5;
  const top = capH + size - .02;
  return group(mesh(turned(capR, capH, .05), capMat || gloss(cap)), mesh(new THREE.CylinderGeometry(.47, capR * .96, .06, 56), matte(body, .4), capH + .01), mesh(geo, new THREE.MeshPhysicalMaterial({ map, roughness: .38, clearcoat: .5, side: THREE.DoubleSide }), capH + size / 2 + .02), mesh(new RoundedBoxGeometry(.94 * (1 + flare), .15, .06, 3, .02), matte(crimp || body, .4), top + .04));
}
function eqqual({ liquid, deep, cap, ink, line, name, last }) { // ขวดหยดทรงแบน เนื้อประกาย
  const fluid = paper(256, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, liquid); q.addColorStop(.75, liquid); q.addColorStop(1, deep); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .4})`; g.fillRect(Math.random() * w, Math.random() * h * .8, 1.5, 1.5); } });
  const F = .62, body = turned(.8, 1.5, .34), glassy = turned(.84, 1.56, .36); body.scale(1, 1, F); glassy.scale(1, 1, F);
  const g = group(mesh(body, gloss('#ffffff', .16, { map: fluid }), .04), mesh(glassy, glass(liquid, .2)),
    wrap(.85, .98, .3, 1.75, (c, w, h) => { word(c, 'EQQUAL', w / 2, h * .1, 78, '#fff'); word(c, 'BERRY', w / 2, h * .25, 78, '#fff'); word(c, line, w / 2, h * .42, 34, '#fff', SANS, 500); word(c, name, w / 2, h * .58, name.length > 9 ? 66 : 82, ink, SOFT, 400); word(c, last, w / 2, h * .74, 66, ink, SOFT, 400); word(c, 'Serum', w / 2, h * .92, 46, '#fff', SANS, 400); }, F),
    mesh(turned(.36, .48, .05), gloss(cap, .3), 1.5), mesh(lathe([[0, 0], [.21, 0], [.2, .1], [.17, .22], [.175, .42], [.13, .55], [.06, .61], [0, .62]]), matte(cap, .42), 1.95));
  g.scale.setScalar(.86); return g;
}
function lakaTint(tint, shell, cap, capMat) { // ขวดเหลี่ยมมน ฝาตัดเฉียง
  const lid = block(.6, .86, .56, .2), p = lid.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > .4) p.setY(i, p.getY(i) - (p.getX(i) + .3) * .22 * (p.getY(i) - .4) / .46); lid.computeVertexNormals();
  return group(mesh(lathe([[0, 0], [.17, .01], [.23, .06], [.26, .3], [.3, 1.05], [.3, 1.1], [0, 1.1]]), gloss(tint, .2), .16), mesh(block(.82, 1.36, .72, .1), glass(shell, .4, .3)), flatLabel(.24, .66, .62, .375, sideways('Laka', '#f6cfae', SOFT, 330)),
    mesh(turned(.24, .1, .02), gloss(cap), 1.33), mesh(lid, capMat || matte(cap, .38), 1.4));
}
function dintoStick({ body, cap, ink, tint, fade, h = 1.15, top = .98 }) { // แท่งเหลี่ยม สีไล่จากบนลงล่าง
  const map = paper(64, 256, (g, w, H) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, fade[0]); q.addColorStop(.42, fade[0]); q.addColorStop(1, fade[1]); g.fillStyle = q; g.fillRect(0, 0, w, H); });
  return group(mesh(block(.4, h * .72, .4, .04), gloss(tint, .15), .12), mesh(block(.64, h, .64, .025), new THREE.MeshPhysicalMaterial({ map, transparent: true, roughness: .1, clearcoat: 1, depthWrite: false })), flatLabel(.42, .98, .56, .33, sideways('Dinto', ink, SERIF, 350, 1), .05), mesh(block(.645, top, .645, .025), gloss(cap, .16), h + .015));
}
const jarText = (lines) => (g, w, h) => lines.forEach(([s, y, size, c, weight]) => word(g, s, w / 2, h * y, size, c, SANS, weight || 600));
const hills = (g, w, y, list) => { for (const [x, r, c] of list) { g.fillStyle = c; g.beginPath(); g.moveTo(w * x - r * 1.5, y); g.quadraticCurveTo(w * x - r * .7, y - r * 1.5, w * x - r * .1, y - r * 1.35); g.quadraticCurveTo(w * x + r * .6, y - r * 1.2, w * x + r * 1.5, y); g.fill(); } };

/* ---------- สินค้าแต่ละชิ้น ---------- */
const V = '#5b2a9d', NAVY = '#1f4f94';
export const make = {
  // BIOHEAL BOH
  lift: () => group(mesh(turned(.88, .4, .12), gloss('#f7f3fb', .16)), mesh(turned(.875, .62, .05), metal('#6a35b0'), .3), mesh(turned(.9, .05, .02), metal('#d8c7f2', .12), .9), mesh(turned(.89, .62, .1), metal(V, .2), .94),
    wrap(.884, .52, .36, 1.9, jarText([['PROBIODERM', .34, 80, '#fff'], ['3D Lifting Cream', .72, 58, '#eadcff', 500]])), wrap(.886, .2, .08, 1.1, jarText([['BOH', .5, 100, '#8d86a0']]))),
  remodel: () => group(mesh(turned(.44, 1.22, .08), metal('#a98bd6', .28)), mesh(turned(.4, .06, .01), metal('#e9defa', .1), 1.2), mesh(turned(.335, .92, .04), metal('#b79ce0', .22), 1.25), wrap(.444, .8, .24, 2, jarText([['PROBIODERM', .13, 86, '#fff'], ['Collagen Remodeling', .26, 50, '#fff', 500], ['Serum', .36, 50, '#fff', 500], ['BOH', .85, 84, '#fff']]))),
  balm: () => group(mesh(turned(.86, .28, .1), glass('#a986c9', .6)), mesh(turned(.82, .5, .14), gloss('#e58e9f', .2), .08), mesh(turned(.87, .82, .27), gloss('#ead9e8', .24), .6), wrap(.876, .4, .14, 1.9, jarText([['PROBIODERM', .34, 80, '#fff'], ['Collagen Volume Lip Balm', .76, 52, '#fff', 500]]))),
  mist: () => { const g = group(mesh(turned(.34, 1.72, .07), gloss('#fbfdfc', .2)), mesh(turned(.342, .5, .06), gloss('#dfe7e4', .1), .0), mesh(turned(.345, .24, .03), gloss('#1b7a4f', .28), 1.7), mesh(turned(.16, .24, .03), gloss('#fff'), 1.94), mesh(turned(.34, .66, .06), glass('#dbe9ee', .34), 1.9), wrap(.348, 1.5, .1, 2, jarText([['PANTHECELL', .08, 88, '#1b6b48'], ['Repair Cica', .15, 52, '#4b5a54', 500], ['Cream Mist', .19, 52, '#4b5a54', 500], ['BOH', .93, 86, '#1b6b48']]))); g.scale.setScalar(.82); return g; },
  // Round Lab
  dokdo: () => group(mesh(turned(.52, 1.18, .12), gloss('#bfe2f6', .08), .05), mesh(turned(.58, 1.55, .16), glass('#cfeafa', .42)), mesh(turned(.23, .12, .02), glass('#d9effb', .7), 1.53), mesh(turned(.27, .44, .05), gloss('#eaf5fb', .3), 1.62),
    wrap(.586, 1.12, .2, 2.3, (g, w, h) => { ['독', '도', '토', '너'].forEach((s, k) => word(g, s, w * .42, h * (.08 + k * .1), 44, '#2b3f57', KR, 600)); ['1', '0', '2', '5'].forEach((s, k) => word(g, s, w * .55, h * (.07 + k * .1), 40, '#2b3f57')); word(g, 'ROUND LAB', w / 2, h * .56, 48, '#23395a', SANS, 700); word(g, '1025 DOKDO TONER', w / 2, h * .64, 34, '#23395a', SANS, 500); hills(g, w, h * .84, [[.34, 46, '#2f69a8'], [.52, 30, '#6ea5d3'], [.67, 38, NAVY]]); g.fillStyle = '#a7d4ee'; g.fillRect(0, h * .84, w, h * .16); })),
  birch: () => tube({ cap: '#fbfcfd', capR: .36, body: '#fbfcfd', draw: (g, w, h) => { word(g, '자작나무', w / 2, h * .47, 50, NAVY, KR, 700); word(g, '수분 선크림', w / 2, h * .58, 50, NAVY, KR, 700); word(g, 'BIRCH MOISTURIZING', w / 2, h * .69, 28, '#3b5a86', SANS, 600); word(g, 'SUNSCREEN', w / 2, h * .75, 28, '#3b5a86', SANS, 600); g.fillStyle = '#2465ae'; g.fillRect(0, h * .82, w, h * .045); g.fillRect(0, h * .9, w, h * .1); g.fillStyle = '#2465ae'; for (let i = 0; i < 26; i++) g.fillRect(w * .5 + Math.sin(i * 5.3) * 170, h * (.08 + (i % 9) * .03), 10 + i % 4 * 7, 6); g.fillStyle = '#e06a4d'; g.beginPath(); g.arc(w * .57, h * .3, 13, 0, 7); g.fill(); } }),
  soybean: () => tube({ cap: '#d9704a', capR: .37, body: '#fbf7f2', crimp: '#d9704a', draw: (g, w, h) => { g.fillStyle = '#e07b52'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * .36); g.lineTo(0, h * .44); g.fill(); g.fillStyle = '#2f4fa0'; g.beginPath(); g.moveTo(w * .5, h * .4); g.lineTo(w * .62, h * .08); g.lineTo(w * .74, h * .385); g.fill(); for (let i = 0; i < 46; i++) { g.fillStyle = i % 4 ? '#2a2322' : '#f6e8d5'; g.beginPath(); g.ellipse(w * .44 + Math.sin(i * 2.4) * 120, h * .28 + Math.cos(i * 3.7) * 52, 13, 9, i, 0, 7); g.fill(); } word(g, '검은콩 판테놀 크림', w / 2, h * .58, 44, '#3a2b28', KR, 700); word(g, 'SOYBEAN PANTHENOL', w / 2, h * .7, 34, '#3a2b28', SANS, 600); word(g, 'CREAM', w / 2, h * .78, 34, '#3a2b28', SANS, 600); } }),
  birchpad: () => group(mesh(turned(.9, .98, .1), gloss('#f7fafc', .25)), mesh(turned(.92, .3, .05), gloss('#edf3f7', .35), .94), wrap(.906, .74, .12, 2.5, (g, w, h) => { word(g, '자작나무 수분 패드', w / 2, h * .24, 44, NAVY, KR, 700); word(g, 'BIRCH JUICE MOISTURIZING PAD', w / 2, h * .42, 25, '#3b5a86', SANS, 600); hills(g, w, h * .96, [[.12, 44, '#8fbfe2'], [.3, 32, '#2465ae'], [.76, 50, '#2465ae'], [.92, 36, '#8fbfe2']]); g.fillStyle = '#2465ae'; g.fillRect(0, h * .92, w, h * .08); })),
  // Celimax
  noni: () => group(mesh(turned(.42, .98, .06), gloss('#7fb64a', .1), .07), mesh(turned(.48, 1.18, .07), glass('#dff0cf', .34)), mesh(turned(.3, .07, .01), gloss('#fff'), 1.17), mesh(turned(.335, .84, .04), gloss('#fcfdfb', .3), 1.22), wrap(.486, .98, .1, 1.9, (g, w, h) => { word(g, 'NONI AMPOULE', 40, h * .1, 68, '#fff', SANS, 500, 'left'); word(g, 'CALMING + RADIANCE', 40, h * .2, 42, '#fff', SANS, 500, 'left'); g.fillStyle = '#ffffffb0'; g.fillRect(40, h * .27, w - 80, 3); word(g, 'celimax', 40, h * .92, 84, '#fff', SANS, 600, 'left'); })),
  bha: () => group(mesh(turned(.86, 1.16, .07), gloss('#b9cfae', .34)), mesh(turned(.87, .38, .05), gloss('#dbe4cd', .4), 1.17), wrap(.866, .96, .1, 1.9, (g, w, h) => { word(g, 'JI WOO GAE', w / 2, h * .12, 52, '#fff', SANS, 500); word(g, 'HEARTLEAF BHA PEELING PAD', w / 2, h * .23, 38, '#fff', SANS, 500); g.fillStyle = '#ffffffb0'; g.fillRect(20, h * .42, w - 40, 3); word(g, 'celimax', 24, h * .9, 76, '#fff', SANS, 600, 'left'); })),
  barrier: () => tube({ capMat: glass('#e8ebee', .62), capR: .25, capH: .5, body: '#a7aeb5', size: 1.6, flare: .3, crimp: '#969ea6', draw: (g, w, h) => { word(g, 'DUAL BARRIER', w * .38, h * .15, 36, '#fff', SANS, 600, 'left'); word(g, 'SKIN WEARABLE CREAM', w * .38, h * .22, 30, '#fff', SANS, 500, 'left'); g.fillStyle = '#ffffffb0'; g.fillRect(w * .36, h * .28, w * .28, 3); word(g, 'celimax', w * .41, h * .86, 56, '#fff', SANS, 600, 'left'); } }),
  stick: () => group(mesh(block(1.12, 1.68, .62, .16), gloss('#f4a9b3', .3), .06), mesh(new THREE.BoxGeometry(1.124, .014, .5), matte('#d98895', .6), 1.24), mesh(new THREE.BoxGeometry(.9, .014, .626), matte('#d98895', .6), 1.24), mesh(block(.5, .16, .5, .04), gloss('#e58d9b', .35), 0), flatLabel(.86, .86, .74, .316, (g, w, h) => { word(g, 'celimax', w / 2, h * .16, 104, '#fff'); word(g, 'OIL CONTROL', 30, h * .52, 50, '#fff', SANS, 500, 'left'); word(g, 'MATTIFYING SUN STICK', 30, h * .63, 36, '#fff', SANS, 500, 'left'); g.fillStyle = '#ffffffb0'; g.fillRect(30, h * .7, w - 60, 3); word(g, '50+', 30, h * .85, 88, '#fff', SANS, 400, 'left'); })),
  // Laka
  fruity: () => lakaTint('#b04a5e', '#e9e6e2', '#e8b98a'),
  jelling: () => lakaTint('#bd4f55', '#eb9c90', '#f0a48c', glass('#eda28c', .78)),
  glow: () => { const cap = group(mesh(block(.62, .98, .6, .14), glass('#e9eef0', .36))); cap.position.set(.62, 0, .1); const tip = turned(.2, .42, .05), q = tip.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > .2) q.setY(i, q.getY(i) - (q.getX(i) + .2) * .3); tip.computeVertexNormals();
    const g = group(mesh(turned(.29, 1.18, .05), gloss('#eab592', .26), .06), mesh(block(.7, 1.32, .66, .14), glass('#f2efec', .3)), mesh(turned(.29, .13, .02), metal('#e8dcd8', .16), 1.3), mesh(turned(.23, .52, .02), metal('#efe6e2', .14), 1.42), mesh(tip, matte('#bb5e50', .3), 1.92), flatLabel(.24, .62, .66, .345, sideways('Laka', '#c98d62', SOFT, 330)), cap); g.children.forEach((m) => { m.position.x -= .3; }); g.scale.setScalar(.94); return g; },
  silk: () => { const oval = (r, h, b) => { const q = turned(r, h, b); q.scale(1, 1, .6); return q; }, face = group(mesh(oval(1, .24, .1), gloss('#f7f3f0', .28)), mesh(oval(.76, .03, .01), gloss('#e9d9d4', .4), .225), mesh(oval(.72, .05, .02), matte('#e2758a', .78), .225), mesh(oval(1, .1, .05), glass('#ffffff', .16), .24));
    const t = new THREE.Mesh(new THREE.PlaneGeometry(.62, .2), sticker(paper(480, 155, (g, w, h) => word(g, 'Laka', w / 2, h / 2, 130, '#fff', SOFT, 400)))); t.rotation.x = -Math.PI / 2; t.position.set(0, .345, .4); t.renderOrder = 4; face.add(t);
    face.rotation.x = 1.12; face.position.set(0, .6, 0); return group(face, mesh(block(.7, .14, .5, .05), gloss('#f7f3f0', .3), 0, 0, -.06)); },
  // Dinto
  blur: () => dintoStick({ cap: '#0c0a0b', ink: '#efc9cb', tint: '#8f2f43', fade: ['rgba(10,8,9,.98)', 'rgba(222,196,198,.28)'] }),
  mirror: () => { const a = dintoStick({ cap: '#fbfbfb', ink: '#e8504a', tint: '#ea6a62', fade: ['rgba(255,255,255,.97)', 'rgba(255,236,234,.24)'] }), b = group(mesh(block(.56, .92, .56, .025), gloss('#fbfbfb', .2)), mesh(turned(.045, .74, .01), glass('#e6d9d8', .8), .92), mesh(turned(.075, .36, .06), gloss('#d9535a', .2), 1.6)); a.position.x = -.4; b.position.set(.42, 0, .1); return group(a, b); },
  wendy: () => compact({ w: 1.62, h: 1.5, lid: gloss('#0e0c0d', .16), pans: (g) => { const d = turned(.56, .06, .02); d.rotateX(Math.PI / 2); g.add(mesh(d, matte('#ef7f88', .8), .72, 0, .1)); }, mark: true }),
  shadow: () => compact({ w: 1.9, h: 1.26, lid: glass('#efe9ee', .72, .3), pans: (g) => ['#e7b3a8', '#c58f8c', '#bd6f69', '#574640', '#a9636a', '#c0604f'].forEach((c, i) => g.add(mesh(new RoundedBoxGeometry(.5, .46, .06, 3, .02), matte(c, i % 2 ? .45 : .8), .92 - Math.floor(i / 3) * .54, (i % 3 - 1) * .56, .13))), text: 'Dinto' }),
  // EQQUALBERRY
  vita: () => eqqual({ liquid: '#f6c61c', deep: '#e3a10a', cap: '#dd1f2b', ink: '#d9202b', line: 'GLOW FILTER', name: 'VITAMIN', last: 'illuminating' }),
  baku: () => eqqual({ liquid: '#8d6cc6', deep: '#5f3ea6', cap: '#d11f86', ink: '#f39bd0', line: 'DEEP CERA', name: 'BAKUCHIOL', last: 'Plumping' }),
  nad: () => eqqual({ liquid: '#ee6f93', deep: '#cf3f6c', cap: '#e02a68', ink: '#1f86c9', line: 'LUSH BLUSH', name: 'NAD+ PEPTIDE', last: 'Boosting' }),
  pool: () => group(mesh(turned(.56, 1.5, .1), glass('#e9eff1', .7, .25)), mesh(turned(.33, .5, .05), gloss('#fafbfb', .35), 1.5), wrap(.566, 1.14, .14, 4.2, (g, w, h) => { g.fillStyle = '#f7f8f8'; g.fillRect(0, 0, w, h); const x = w * .39; g.fillStyle = '#169152'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 92, 0); g.lineTo(x + 84, 30); g.lineTo(x + 8, 30); g.fill(); word(g, 'EQQUALBERRY', x, h * .31, 24, '#253a7c', SANS, 600, 'left'); g.fillStyle = '#253a7c'; g.fillRect(x, h * .4, 152, 2); word(g, 'SWIMMING', x, h * .5, 27, '#253a7c', SOFT, 400, 'left'); word(g, 'POOL', x, h * .62, 27, '#253a7c', SOFT, 400, 'left'); word(g, 'TONER', x, h * .74, 14, '#253a7c', SANS, 500, 'left'); g.fillRect(x, h * .9, 152, 2); })),
  // Shugar: ร้าน ไม่ใช่สินค้า
  bag: () => { const geo = new THREE.BoxGeometry(1.4, 1.5, .66, 1, 1, 1); geo.translate(0, .75, 0); const loop = (z) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-.32, 0], [-.3, .3], [-.14, .5], [.14, .5], [.3, .3], [.32, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 40, .032, 10), matte('#fff4ef', .6), 1.42, 0, z);
    return group(mesh(geo, matte('#c41e26', .55)), mesh(new THREE.BoxGeometry(1.3, .02, .56), matte('#6f0f15', .9), 1.495), loop(.3), loop(-.3), flatLabel(1, .9, .74, .336, (g, w, h) => { word(g, 'SHU', w / 2, h * .32, 190, '#fff', 'Georgia, serif', 700); word(g, 'GAR', w / 2, h * .7, 190, '#fff', 'Georgia, serif', 700); })); },
};
function compact({ w, h, lid, pans, mark, text }) { // ตลับเปิดฝา ตั้งเอียงให้เห็นเนื้อ
  const g = new THREE.Group(), box = new RoundedBoxGeometry(w, h, .2, 4, .05); box.translate(0, h / 2, 0); g.add(mesh(box, gloss('#141112', .2))); pans(g);
  const top = new RoundedBoxGeometry(w * 1.01, .12, h * .92, 4, .04); top.translate(0, .06, -h * .46); const l = group(mesh(top, lid)); l.position.set(0, h, .1); l.rotation.x = -.18; g.add(l);
  if (mark) { const r = new THREE.Mesh(new THREE.TorusGeometry(.12, .014, 10, 40), metal('#efe7e4', .15)); r.rotation.x = Math.PI / 2; r.position.set(0, .13, -h * .3); l.add(r); }
  if (text) { const t = new THREE.Mesh(new THREE.PlaneGeometry(.9, .3), sticker(paper(480, 160, (c, a, b) => word(c, text, a / 2, b / 2, 130, '#6d6068', SERIF, 700)))); t.rotation.x = -Math.PI / 2; t.position.set(0, .125, -h * .4); t.renderOrder = 4; l.add(t); }
  g.rotation.x = -.16; g.position.z = .1; return group(g);
}

/* ---------- หุ่นกลางสำหรับแบรนด์ที่ยังไม่มีโมเดลสินค้าจริง: ทรงทั่วไป เขียนชื่อแบรนด์ ---------- */
const fitted = (g, text, x, y, max, size, color, weight = 700) => { g.font = `${weight} ${size}px ${SANS}`; const w = g.measureText(text).width; word(g, text, x, y, w > max ? size * max / w : size, color, SANS, weight); };
const named = (name, color, size = 120) => (g, w, h) => fitted(g, name, w / 2, h / 2, w * .92, size, color);
const plain = [
  (n) => group(mesh(turned(.86, .72, .14), gloss('#fbf4f2', .16)), mesh(turned(.88, .46, .08), metal('#d9a58e', .2), .73), wrap(.866, .44, .14, 1.9, named(n, '#5e0d14', 110))),
  (n) => tube({ cap: '#c41e26', capR: .37, body: '#fff7f4', crimp: '#c41e26', draw: (g, w, h) => { fitted(g, n, w / 2, h * .56, w * .3, 70, '#5e0d14'); g.fillStyle = '#c41e26'; g.fillRect(0, h * .84, w, h * .16); } }),
  (n) => { const g = group(mesh(turned(.5, 1.22, .12), gloss('#e8737a', .12), .04), mesh(turned(.55, 1.3, .14), glass('#f8c9c7', .3)), mesh(turned(.24, .4, .04), gloss('#fffaf8', .3), 1.3), mesh(lathe([[0, 0], [.19, 0], [.18, .1], [.15, .4], [.1, .54], [0, .6]]), matte('#5e0d14', .4), 1.7), wrap(.556, .5, .42, 2, named(n, '#fff', 110))); return g; },
  (n) => group(mesh(block(.62, 1, .62, .05), gloss('#2a1015', .16)), mesh(turned(.24, .3, .02), metal('#e7c3a8', .18), 1), mesh(lathe([[0, 0], [.2, 0], [.2, .34], [.16, .52], [.05, .62], [0, .62]]), gloss('#c41e26', .32), 1.28), flatLabel(.5, .9, .05, .318, (g, w, h) => { g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); fitted(g, n, 0, 0, h * .9, 150, '#f5cfc6'); })),
  (n) => compact({ w: 1.6, h: 1.4, lid: gloss('#b3141d', .16), pans: (g) => { const d = turned(.52, .06, .02); d.rotateX(Math.PI / 2); g.add(mesh(d, matte('#f0b7a4', .8), .74, 0, .1)); g.add(flatLabel(1.1, .16, .1, .108, named(n, '#f8d5d3', 60))); } }),
];
/** หุ่นกลางของแบรนด์ หมุนเวียน 5 ทรงตามลำดับ */
export const plainProduct = (order, name) => plain[order % plain.length](name);
