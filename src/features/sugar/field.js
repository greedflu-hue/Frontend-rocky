// เนินน้ำตาลก้อนหน้าเข้าสู่ระบบ คลื่น สี และเงาคำนวณบน GPU ทั้งหมด เพื่อให้ลื่นบนการ์ดจอในตัว
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const NX = 52, NZ = 34;
// ต้องตรงกับ wave() ใน shader เพราะสินค้าลอยตามคลื่นเดียวกัน
export const wave = (x, z, t) => Math.sin(x * .19 + t * .32) * 1.25 + Math.sin(z * .27 - t * .24 + x * .08) * 1.15 + Math.sin((x + z) * .11 + t * .15) * .8;

function cube() { // ตัดด้านล่างและด้านหลังที่กล้องไม่มีวันเห็น
  const g = new RoundedBoxGeometry(.93, 6, .93, 1, .09), n = g.attributes.normal, p = g.attributes.position, pos = [], nor = [];
  for (let i = 0; i < p.count; i += 3) {
    let low = 0, back = 0; for (let j = i; j < i + 3; j++) { if (p.getY(j) < -2.9) low++; if (n.getZ(j) < -.6) back++; }
    if (low === 3 || back === 3) continue;
    for (let j = i; j < i + 3; j++) { pos.push(p.getX(j), p.getY(j) - 3, p.getZ(j)); nor.push(n.getX(j), n.getY(j), n.getZ(j)); }
  }
  g.dispose(); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return mergeVertices(o);
}

export function sugarField(grain, colors, riders) {
  const src = cube(), geo = new THREE.InstancedBufferGeometry(); geo.index = src.index; geo.setAttribute('position', src.attributes.position); geo.setAttribute('normal', src.attributes.normal);
  const cell = new THREE.InstancedBufferAttribute(new Float32Array(NX * NZ * 2), 2); geo.setAttribute('cell', cell);
  const uniforms = { t: { value: 0 }, press: { value: 0 }, hit: { value: new THREE.Vector2(99, 99) }, grain: { value: grain }, rider: { value: riders.map(() => new THREE.Vector4()) }, wine: { value: colors.WINE }, red: { value: colors.RED }, pink: { value: colors.PINK }, white: { value: colors.WHITE } };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: `
uniform float t, press; uniform vec2 hit; uniform vec3 wine, red, pink, white;
attribute vec2 cell; varying vec3 vN, vP; varying float vLeft, vFront; varying vec3 vC;
float top(vec2 c) { vec2 d = c - hit; return sin(c.x * .19 + t * .32) * 1.25 + sin(c.y * .27 - t * .24 + c.x * .08) * 1.15 + sin((c.x + c.y) * .11 + t * .15) * .8 + press * 1.7 * exp(-dot(d, d) / 9.); }
void main() {
  float y = top(cell), k = (y + 3.) / 6.;
  vC = mix(wine, red, clamp(k * 2.2, 0., 1.)); vC = mix(vC, pink, clamp((k - .48) * 2.6, 0., 1.)); vC = mix(vC, white, clamp((k - .8) * 5., 0., 1.));
  vN = normal; vP = position + vec3(cell.x, y, cell.y);
  vLeft = top(cell - vec2(1., 0.)); vFront = cell.y > 10.5 ? -9. : top(cell + vec2(0., 1.)); // แถวหน้าสุดไม่มีก้อนบัง
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, fragmentShader: `
uniform sampler2D grain; uniform vec4 rider[${riders.length}];
varying vec3 vN, vP; varying float vLeft, vFront; varying vec3 vC;
const vec3 L = vec3(-.647, .739, .185);
void main() {
  vec3 n = normalize(vN);
  vec2 uv = n.y > .6 ? vP.xz : (abs(n.x) > .6 ? vP.zy : vP.xy);
  float g = texture2D(grain, uv * .8).r - .73;
  float fx = fract(vP.x + .5);
  float sun = max(dot(n, L), 0.);
  if (vFront > -8. || n.z < .5) sun *= 1. - smoothstep(-.03, .07, vLeft - vP.y - (fx - .035) * 1.14); // เงาจากก้อนทางซ้าย
  for (int i = 0; i < ${riders.length}; i++) { // เงาของสินค้า
    vec4 r = rider[i]; vec2 dir = vec2(-.875, .25), d = r.xy - vP.xz;
    float u = clamp(dot(d, dir) / .828, 0., max(r.z - vP.y, 0.));
    sun *= smoothstep(r.w * .8, r.w * 1.12, length(dir * u - d));
  }
  float side = 1. - smoothstep(.5, .9, n.y);
  float deep = side * smoothstep(-.1, 1.2, (n.z > .5 ? vFront : vLeft) - vP.y);
  float sky = mix(.34, .62, n.y * .5 + .5) * (1. - deep * .85);
  vec3 c = vC * (sky + sun * vec3(1., .93, .87) * .98) * (1. + g * .22) + vec3(.022) * (sky + sun);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  const v = new THREE.Vector3();
  return { mesh, uniforms,
    cull(cam) { // เก็บเฉพาะก้อนที่อยู่ในจอ เรียงจากใกล้ไปไกลเพื่อไม่วาดซ้อน
      cam.updateMatrixWorld(); cam.updateProjectionMatrix(); let n = 0;
      for (let b = NZ - 1; b >= 0; b--) for (let a = 0; a < NX; a++) {
        const x = a - NX / 2, z = b - NZ + 12, seen = [-5, -2.5, 0, 2.5, 5].some((y) => { v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); if (v.z > -1) return false; v.applyMatrix4(cam.projectionMatrix); return Math.abs(v.x) < 1.12 && Math.abs(v.y) < 1.2; });
        if (seen) cell.setXY(n++, x, z);
      }
      geo.instanceCount = n; cell.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); } };
}
