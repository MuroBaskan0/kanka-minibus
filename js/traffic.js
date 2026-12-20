'use strict';
// ---------------------------------------------------------------------------
// Akan trafik: şerit takibi, kavşakta sıra, ışıklar, korna/selektör tepkisi
// ---------------------------------------------------------------------------
// araç tipleri: gövde profili (bel hattı, kaput, bagaj) + cam kabin (alt/üst z aralıkları)
const CTYPES = [
  { k: 'sedan', len: 4.6, w: 1.8, h: 1.45, wt: 30, belt: 0.95, hood: 0.86, trunk: 0.93, gb: [-1.35, 1.05], gt: [-0.85, 0.3], wr: 0.31 },
  { k: 'hatch', len: 4.05, w: 1.76, h: 1.5, wt: 24, belt: 0.95, hood: 0.86, trunk: 0.95, gb: [-1.9, 0.95], gt: [-1.72, 0.22], wr: 0.3, hatch: true },
  { k: 'taxi', len: 4.6, w: 1.8, h: 1.48, wt: 18, belt: 0.95, hood: 0.86, trunk: 0.93, gb: [-1.35, 1.05], gt: [-0.85, 0.3], wr: 0.31 },
  { k: 'suv', len: 4.5, w: 1.86, h: 1.7, wt: 12, belt: 1.08, hood: 1.0, trunk: 1.08, gb: [-2.1, 1.05], gt: [-2.0, 0.42], wr: 0.36, hatch: true },
  { k: 'van', len: 4.4, w: 1.84, h: 1.86, wt: 12, belt: 1.05, hood: 0.98, trunk: 1.05, gb: [-2.15, 1.15], gt: [-2.15, 0.55], wr: 0.32, hatch: true, panel: true },
  { k: 'bus', len: 12, w: 2.5, h: 3.1, wt: 5, belt: 1.25, hood: 1.25, trunk: 1.25, gb: [-5.95, 5.98], gt: [-5.95, 5.9], wr: 0.5, bus: true }
];
// İstanbul trafiği gibi: çoğu beyaz/gri/gümüş, arada renkli
const CAR_COLORS = [[0xf2f2f0, 26], [0xd8dadc, 14], [0xa9aeb3, 14], [0x6d7378, 8], [0x2a2c30, 7], [0xb3261e, 7], [0x2d5fa8, 7], [0x8a1c2b, 4], [0xd8cdb4, 5], [0x5c7a8c, 4], [0x3f6b45, 3], [0xe07a1f, 2], [0x7b8f2a, 1]];
const CM = {
  geo: new Map(), mats: new Map(),
  init() {
    if (this.detail) return;
    this.detail = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.35 });
    this.wheelM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 });
    this.tailOff = new THREE.MeshStandardMaterial({ color: LIN(0x6a0d0d), emissive: LIN(0xff1a0a), emissiveIntensity: 0.25, roughness: 0.3 });
    this.tailOn = new THREE.MeshStandardMaterial({ color: LIN(0x8a0d0d), emissive: LIN(0xff1a0a), emissiveIntensity: 3.0, roughness: 0.3 });
    this.blinkOff = new THREE.MeshStandardMaterial({ color: LIN(0xb86a10), emissive: LIN(0xff8a00), emissiveIntensity: 0.05, roughness: 0.3 });
    this.blinkOn = new THREE.MeshStandardMaterial({ color: LIN(0xffa020), emissive: LIN(0xff9a10), emissiveIntensity: 3.5, roughness: 0.3 });
    this.headM = new THREE.MeshStandardMaterial({ color: LIN(0xffffff), emissive: LIN(0xfff0d0), emissiveIntensity: 0.25, roughness: 0.15 });
    const bt = cTex(64, 128, (x) => { const g = x.createRadialGradient(32, 104, 2, 32, 70, 70); g.addColorStop(0, 'rgba(255,240,205,1)'); g.addColorStop(0.5, 'rgba(255,232,190,.35)'); g.addColorStop(1, 'rgba(255,225,180,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(32, 66, 31, 62, 0, 0, 7); x.fill(); });
    this.beam = new THREE.MeshBasicMaterial({ map: bt, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); this.beam.visible = false;
    this.beamG = new THREE.PlaneGeometry(4.2, 13, 1, 4); this.beamG.rotateX(-Math.PI / 2); this.beamG.rotateY(Math.PI); this.beamG.translate(0, 0.09, 6.6);
    this.taxiSign = new THREE.MeshStandardMaterial({ color: LIN(0xffffff), emissive: LIN(0xffe680), emissiveIntensity: 0.6 });
  },
  paint(h) { let m = this.mats.get(h); if (!m) { m = new THREE.MeshStandardMaterial({ color: LIN(h), roughness: 0.2, metalness: 0.3 }); this.mats.set(h, m); } return m; }
};
// geometri birleştirme (her parçaya renk)
function mergeG(parts) {
  const P = [], N = [], C = [];
  for (const { g, c, m } of parts) {
    const q = (g.index ? g.toNonIndexed() : g.clone()); if (m) q.applyMatrix4(m);
    if (!q.attributes.normal) q.computeVertexNormals();
    const p = q.attributes.position.array, n = q.attributes.normal.array, col = c ? vcol(c) : [1, 1, 1];
    const own = !c && q.attributes.color ? q.attributes.color.array : null;
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); if (own) C.push(own[i], own[i + 1], own[i + 2]); else C.push(col[0], col[1], col[2]); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  out.computeBoundingSphere();
  return out;
}
const M4 = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(sx || 1, sy || 1, sz || 1));
function carGeos(t) {
  if (CM.geo.has(t.k)) return CM.geo.get(t.k);
  const L = t.len, Wd = t.w, H = t.h, wr = t.wr, ar = wr + 0.07;
  const wz = t.bus ? L / 2 - 2.4 : L / 2 - 0.85, wzr = t.bus ? -(L / 2 - 3.0) : -wz;
  const box = new THREE.BoxGeometry(1, 1, 1);
  // alt gövde: yan profil -> extrude (yuvarlatılmış kenarlar)
  const s = new THREE.Shape(), z0 = -L / 2, z1 = L / 2, yb = 0.26;
  s.moveTo(z0 + 0.12, yb);
  s.lineTo(wzr - ar, yb); s.absarc(wzr, yb + 0.06, ar, Math.PI, 0, true);
  s.lineTo(wz - ar, yb); s.absarc(wz, yb + 0.06, ar, Math.PI, 0, true);
  s.lineTo(z1 - 0.12, yb); s.quadraticCurveTo(z1, yb, z1, yb + 0.15);
  if (t.bus) { s.lineTo(z1, t.belt); }
  else { s.lineTo(z1, t.hood - 0.2); s.quadraticCurveTo(z1, t.hood - 0.02, z1 - 0.35, t.hood); s.lineTo(t.gb[1], t.belt); }
  s.lineTo(t.gb[0], t.belt);
  if (t.bus || t.hatch) s.lineTo(z0, t.belt - 0.02);
  else { s.lineTo(z0 + 0.3, t.trunk); s.quadraticCurveTo(z0, t.trunk - 0.02, z0, t.trunk - 0.25); }
  s.lineTo(z0, yb + 0.15); s.quadraticCurveTo(z0, yb, z0 + 0.12, yb);
  const bw = Wd - 0.12;
  const body = new THREE.ExtrudeGeometry(s, { depth: bw, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 8 });
  body.rotateY(-Math.PI / 2); body.translate(bw / 2, 0, 0);
  // kabin: cam yamuk + tavan + direkler
  const gs = new THREE.Shape();
  gs.moveTo(t.gb[0], t.belt - 0.02); gs.lineTo(t.gb[1], t.belt - 0.02); gs.lineTo(t.gt[1], H - 0.05); gs.lineTo(t.gt[0], H - 0.05); gs.lineTo(t.gb[0], t.belt - 0.02);
  const gw = Wd - 0.16;
  const glass = new THREE.ExtrudeGeometry(gs, { depth: gw, bevelEnabled: false });
  glass.rotateY(-Math.PI / 2); glass.translate(gw / 2, 0, 0);
  const paintParts = [{ g: body }];
  const roofL = t.gt[1] - t.gt[0] + 0.1;
  paintParts.push({ g: box, m: M4(0, H - 0.02, (t.gt[0] + t.gt[1]) / 2, 0, 0, 0, Wd - 0.12, 0.07, roofL) });
  const pil = (za, zb, w) => { const dz = zb - za, dy = H - t.belt, l = Math.hypot(dz, dy); paintParts.push({ g: box, m: M4(0, (t.belt + H) / 2, (za + zb) / 2, Math.atan2(dz, dy), 0, 0, Wd - 0.13, l, w) }); };
  pil(t.gb[1], t.gt[1], 0.1); pil(t.gb[0], t.gt[0], t.hatch ? 0.16 : 0.12);
  if (!t.bus) pil((t.gb[0] + t.gb[1]) / 2 - 0.1, (t.gt[0] + t.gt[1]) / 2 - 0.1, 0.12);
  else for (let z = -4.5; z < 5.5; z += 1.5) paintParts.push({ g: box, m: M4(0, (t.belt + H) / 2, z, 0, 0, 0, Wd - 0.13, H - t.belt, 0.12) });
  if (t.panel) paintParts.push({ g: box, m: M4(0, (t.belt + H) / 2, -1.2, 0, 0, 0, Wd - 0.13, H - t.belt - 0.02, 1.8) });
  for (const sx of [-1, 1]) if (!t.bus) paintParts.push({ g: box, m: M4(sx * (Wd / 2 + 0.06), t.belt + 0.12, t.gb[1] - 0.15, 0, 0, 0, 0.14, 0.12, 0.2) });
  const paint = smoothN(mergeG(paintParts), 36);
  // detaylar: cam, tampon, ızgara, farlar, plaka, eşik
  const dp = [{ g: glass, c: 0x2a3640 }];
  const yB = 0.42;
  dp.push({ g: box, c: 0x2b2d30, m: M4(0, yB, z1 + 0.02, 0, 0, 0, Wd - 0.02, 0.22, 0.14) });
  dp.push({ g: box, c: 0x2b2d30, m: M4(0, yB, z0 - 0.02, 0, 0, 0, Wd - 0.02, 0.22, 0.14) });
  dp.push({ g: box, c: 0x1c1e20, m: M4(0, 0.3, 0, 0, 0, 0, Wd + 0.005, 0.1, L - 2 * wr - 1.0) });
  const yH = t.bus ? 0.75 : t.hood - 0.14;
  dp.push({ g: box, c: 0x15171a, m: M4(0, yH - 0.08, z1 + 0.035, 0, 0, 0, Wd * 0.38, 0.16, 0.04) });
  for (const sx of [-1, 1]) dp.push({ g: box, c: 0xeef2f4, m: M4(sx * (Wd / 2 - 0.27), yH, z1 + 0.035, 0, 0, 0, 0.36, 0.12, 0.05) });
  dp.push({ g: box, c: 0xf4f4f4, m: M4(0, yB + 0.02, z1 + 0.1, 0, 0, 0, 0.5, 0.11, 0.02) });
  dp.push({ g: box, c: 0xf4f4f4, m: M4(0, yB + 0.24, z0 - 0.05, 0, 0, 0, 0.5, 0.11, 0.02) });
  for (const sx of [-1, 1]) if (!t.bus) dp.push({ g: box, c: 0x1a1a1a, m: M4(sx * (Wd / 2 + 0.11), t.belt + 0.12, t.gb[1] - 0.1, 0, 0, 0, 0.03, 0.1, 0.16) });
  if (!t.bus) for (const sx of [-1, 1]) { // kapı derzleri + kollar
    const x = sx * (Wd / 2 + 0.001), md = (t.gb[0] + t.gb[1]) / 2 - 0.1; for (const z of [md, t.gb[1] - 0.12, Math.max(t.gb[0] + 0.45, wzr + ar + 0.1)]) dp.push({ g: box, c: 0x0c0d0f, m: M4(x, (0.42 + t.belt) / 2, z, 0, 0, 0, 0.008, t.belt - 0.5, 0.014) });
    for (const z of [md + 0.14, md - 0.72]) dp.push({ g: box, c: 0x2a2d30, m: M4(x + sx * 0.012, t.belt - 0.13, z, 0, 0, 0, 0.025, 0.03, 0.15) });
  }
  const detail = mergeG(dp);
  const heads = mergeG([-1, 1].map(sx => ({ g: box, m: M4(sx * (Wd / 2 - 0.27), yH, z1 + 0.05, 0, 0, 0, 0.3, 0.09, 0.04) })));
  // stop lambaları + sinyaller
  const yT = t.bus ? 1.0 : Math.min(t.trunk, t.belt) - 0.14;
  const tails = mergeG([-1, 1].map(sx => ({ g: box, m: M4(sx * (Wd / 2 - 0.2), yT, z0 - 0.025, 0, 0, 0, 0.34, 0.14, 0.05) })));
  const blink = (sx) => mergeG([{ g: box, m: M4(sx * (Wd / 2 - 0.06), yH, z1 + 0.03, 0, 0, 0, 0.1, 0.1, 0.05) }, { g: box, m: M4(sx * (Wd / 2 - 0.06), yT, z0 - 0.03, 0, 0, 0, 0.1, 0.12, 0.05) }, { g: box, m: M4(sx * (Wd / 2 + 0.03), yB + 0.15, wz - ar - 0.15, 0, 0, 0, 0.03, 0.05, 0.12) }]);
  // aks: iki lastik + jant
  const tire = new THREE.CylinderGeometry(wr, wr, 0.22, 22); tire.rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(wr * 0.62, wr * 0.62, 0.02, 10); rim.rotateZ(Math.PI / 2);
  const hub = new THREE.BoxGeometry(0.02, wr * 1.1, 0.07);
  const axP = [];
  for (const sx of [-1, 1]) {
    const x = sx * (Wd / 2 - 0.14);
    axP.push({ g: tire, c: 0x161616, m: M4(x, 0, 0) });
    axP.push({ g: rim, c: t.bus ? 0x9aa0a6 : U.pick([0xb8bec4, 0x8d949a, 0x2a2c2e]), m: M4(x + sx * 0.11, 0, 0) });
    for (let k = 0; k < 3; k++) axP.push({ g: hub, c: 0x3a3d40, m: M4(x + sx * 0.122, 0, 0, k * Math.PI / 3, 0, 0) });
  }
  const axle = mergeG(axP);
  const res = { paint, detail, heads, z1, tails, bL: blink(1), bR: blink(-1), axle, wz, wzr, wr };
  CM.geo.set(t.k, res);
  return res;
}

function buildCar(t, color) {
  CM.init();
  const G0 = carGeos(t);
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const body = new THREE.Group(); g.add(body);
  const p = new THREE.Mesh(G0.paint, CM.paint(color)); p.castShadow = true; p.receiveShadow = true; body.add(p);
  body.add(new THREE.Mesh(G0.detail, CM.detail));
  body.add(new THREE.Mesh(G0.heads, CM.headM)); { const bm = new THREE.Mesh(CM.beamG, CM.beam); bm.position.z = G0.z1; g.add(bm); }
  const tail = new THREE.Mesh(G0.tails, CM.tailOff); body.add(tail);
  const bL = new THREE.Mesh(G0.bL, CM.blinkOff), bR = new THREE.Mesh(G0.bR, CM.blinkOff); body.add(bL); body.add(bR);
  if (t.k === 'taxi') { const ts = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.17, 0.26), CM.taxiSign); ts.position.set(0, t.h + 0.1, (t.gt[0] + t.gt[1]) / 2); body.add(ts); }
  const axF = new THREE.Mesh(G0.axle, CM.wheelM), axR = new THREE.Mesh(G0.axle, CM.wheelM);
  axF.position.set(0, G0.wr, G0.wz); axR.position.set(0, G0.wr, G0.wzr); g.add(axF); g.add(axR);
  return { g, body, tails: [tail], bL, bR, axF, axR, wr: G0.wr };
}

let CAR_ID = 0;
const carColor = (t) => t.k === 'taxi' ? 0xf2c200 : t.k === 'bus' ? U.pick([0x1d6fb8, 0x2a9d8f, 0xe8e8e4]) : U.pickW(CAR_COLORS.map(([c, wt]) => ({ c, wt }))).c;
// Her araç bir yönlü şeridi (W.lanes) izler: l = şerit, s = şerit üstünde mesafe
class Car {
  constructor(scene) {
    this.id = CAR_ID++;
    this.t = U.pickW(CTYPES);
    const m = buildCar(this.t, carColor(this.t)); this.g = m.g; this.m = m; this.tails = m.tails; scene.add(this.g);
    this.len = this.t.len;
    // sürücü karakteri: 0 = sakin/yavaş, 1 = agresif
    this.agg = Math.random() < 0.12 ? U.rand(0, 0.15) : Math.random() < 0.2 ? U.rand(0.8, 1) : U.rand(0.25, 0.7);
    this.drv = 0.86 + this.agg * 0.3;
    this.blink = 0; this.laneBlink = 0; this.pitchV = 0; this.rollV = 0; this.prevYaw = 0; this.acc = 0; this.spin = 0;
    this.v = 0; this.x = 0; this.z = 0; this.y = 0; this.dx = 0; this.dz = 1; this.l = null;
    this.rushed = 0; this.yieldT = 0; this.waitDelay = 0; this.stuck = 0; this.ghost = 0; this.hit = 0;
    this.blockedP = 0; this.honkCd = 0; this.brakeOn = false;
  }
  place(l, s, lane) {
    this.l = l; this.mode = 'lane'; this.s = s; this.lane = lane === undefined ? U.randInt(0, l.n - 1) : Math.min(lane, l.n - 1);
    this.off = this.offT = this.offG = W.laneOff(l, this.lane); this.gx = null; this.N2 = this.T2 = this.byp = null; this.com = false; this.dg = 0; this.boxT = this.rev = this.revT = this.go = 0; this.gap = this.hold = this.holdD = 1e9; this.vl = 0; this.vk = 99; this.byPlayer = false;
    this.chooseNext(); this.v = this.v0() * 0.6; this.acc = 0; this.laneDelay = 0; this.laneBlink = 0; this.stuck = 0; this.ghost = 0; this.lastSt = null; this.waitDelay = 0; this.hit = 0;
    this.calcPos();
  }
  v0() { const c = this.l.e.c; return (c <= 2 ? 13.6 : c === 3 ? 12.6 : c === 4 ? 10.5 : this.l.hw > 3 ? 8.2 : 6.8) * this.drv * (this.t.k === 'bus' ? 0.85 : 1); }
  // bir şeritten sonra hangi şeride gidileceği; ok verilirse yalnız uygun dönüşler
  pick(l, ok) {
    let o = l.next; if (this.t.k === 'bus') { const av = o.filter(q => q.e.av); if (av.length) o = av; }
    const d = l.d1, inf = q => ({ q, dot: q.d0.dx * d.dx + q.d0.dz * d.dz, cr: d.dx * q.d0.dz - d.dz * q.d0.dx });
    let a = o.map(inf); if (ok) a = a.filter(ok); if (!a.length) return null;
    // ana yolda kalma eğilimi: düz devam eden ve büyük yol daha olası; ters yöne dönüş ve çıkmaz nadir
    for (const n of a) n.wt = (n.dot > 0.8 ? 5 : n.dot < -0.6 ? 0.05 : 1) * [1, 1, 5, 4, 2.5, 1, 0.6, 0.8][n.q.e.c] * (n.q.to.es.length < 2 ? 0.08 : 1);
    return U.pickW(a);
  }
  chooseNext(ok) {
    const n = !ok && this.N2 || this.pick(this.l, ok); if (ok && !n) return false;
    this.T1 = ok ? null : this.T2 || null; this.N2 = this.T2 = null;
    if (!n) { this.next = null; this.turnDot = 1; this.turnCr = 0; return false; }
    this.next = n.q; this.turnDot = n.dot; this.turnCr = n.cr; return true;
  }
  // kavşak içi yay: 10 parçalı, uzunluğa göre
  mkTurn(l, off, lane, n, dot, cr) {
    const a = l.d1, b = n.d0, idx = n.n < 2 ? 0 : cr > 0.5 ? 1 : cr < -0.5 ? 0 : l.n > 1 ? lane : this.id % 2, off2 = W.laneOff(n, idx);
    const P0 = { x: a.x - a.dz * off, z: a.z + a.dx * off }, P2 = { x: b.x - b.dz * off2, z: b.z + b.dx * off2 }, D = Math.hypot(P2.x - P0.x, P2.z - P0.z); let P1;
    if (Math.abs(cr) > 0.25) { const qx = P2.x - P0.x, qz = P2.z - P0.z, t = (qx * b.dz - qz * b.dx) / cr; if (t > 0.1 && t < D * 1.2) P1 = { x: P0.x + a.dx * t, z: P0.z + a.dz * t }; }
    if (!P1) P1 = dot > 0 ? { x: (P0.x + P2.x) / 2, z: (P0.z + P2.z) / 2 } : { x: (P0.x + P2.x) / 2 + a.dx * 5, z: (P0.z + P2.z) / 2 + a.dz * 5 };
    const p = [P0], cum = [0]; for (let i = 1; i <= 10; i++) { const q = Car.bez(P0, P1, P2, i / 10); cum.push(cum[i - 1] + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z)); p.push(q); }
    return { p, cum, len: Math.max(cum[10], 0.5), idx, off2 };
  }
  static bez(a, b, c, t) { const u = 1 - t; return { x: u * u * a.x + 2 * u * t * b.x + t * t * c.x, z: u * u * a.z + 2 * u * t * b.z + t * t * c.z }; }
  static on(T, s) { let i = 1; while (i < 10 && T.cum[i] < s) i++; const a = T.p[i - 1], b = T.p[i], t = U.clamp((s - T.cum[i - 1]) / ((T.cum[i] - T.cum[i - 1]) || 1), 0, 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; }
  static side(l, s, off) { const p = l.at(s); return { x: p.x - p.dz * off, z: p.z + p.dx * off }; }
  // önündeki iki kavşağın yayını hazır tut
  plan() {
    if (this.mode === 'lane' && this.next && !this.T1) this.T1 = this.mkTurn(this.l, this.offT, this.lane, this.next, this.turnDot, this.turnCr);
    const T = this.mode === 'lane' ? this.T1 : this.turn; if (T && this.next && !this.N2) { this.N2 = this.pick(this.next); if (this.N2) this.T2 = this.mkTurn(this.next, T.off2, T.idx, this.N2.q, this.N2.dot, this.N2.cr); }
  }
  // izleyeceği yolun d metre ilerisi (yol biterse null); dolanırken yana kaydırılmış
  ahead(d) {
    const p = this.base(d); if (!p || !this.byp && Math.abs(this.dg) < 0.02) return p; const q = this.base(d + 0.6), r = q ? p : this.base(Math.max(0, d - 0.6)), e = q || p, dx = e.x - r.x, dz = e.z - r.z, l = Math.hypot(dx, dz) || 1;
    const m = Math.min(0.8, 1.6 / Math.max(this.v, 0.1)), b = this.byp; let s = this.dg; if (b) { s += U.clamp(b.sh - s, -m * d, m * d); if (d > b.d) s -= U.clamp(s, -m * (d - b.d), m * (d - b.d)); } else s -= U.clamp(s, -m * d, m * d);
    return { x: p.x - dz / l * s, z: p.z + dx / l * s };
  }
  base(d) {
    let s = this.s + d, T;
    if (this.mode === 'lane') {
      if (s <= this.l.L) { const m = Math.min(0.5, 1.3 / Math.max(this.v, 0.1)) * d; return Car.side(this.l, s, this.off + U.clamp(this.offG - this.off, -m, m)); }
      s -= this.l.L; T = this.T1;
    } else T = this.turn;
    if (!T || !this.next) return null; if (s <= T.len) return Car.on(T, s); s -= T.len;
    if (s <= this.next.L) return Car.side(this.next, s, T.off2); s -= this.next.L; const U2 = this.T2;
    if (!U2) return null; if (s <= U2.len) return Car.on(U2, s); s -= U2.len; return s <= this.N2.q.L ? Car.side(this.N2.q, s, U2.off2) : null;
  }
  // yol örnekleri: 2 m arayla nokta + yön, viraj hız sınırı
  trace() {
    this.plan(); const X = this.px || (this.px = new Float32Array(32)), Z = this.pz || (this.pz = new Float32Array(32)), DX = this.ux || (this.ux = new Float32Array(32)), DZ = this.uz || (this.uz = new Float32Array(32));
    const m = Math.min(31, Math.ceil((U.clamp(this.v * 3 + 16, 24, 44) + this.len / 2) / 2)); let n = 0; for (; n <= m; n++) { const p = this.ahead(n * 2); if (!p) break; X[n] = p.x; Z[n] = p.z; } this.pn = n;
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz); if (l > 1e-3) { DX[i] = dx / l; DZ[i] = dz / l; } else { DX[i] = i ? DX[i - 1] : this.dx; DZ[i] = i ? DZ[i - 1] : this.dz; } }
    let vk = 99; const al = this.t.k === 'bus' ? 1.5 : 1.9 + this.agg; for (let i = 1; i + 2 < n; i++) { const a = Math.abs(DX[i - 1] * DZ[i + 2] - DZ[i - 1] * DX[i + 2]), back = DX[i - 1] * DX[i + 2] + DZ[i - 1] * DZ[i + 2] < 0, k = (back ? 2 - a : a) / 6; if (k > 0.012) vk = Math.min(vk, Math.sqrt(al / k + 3.2 * Math.max(0, i * 2 - 2))); } this.vk = Math.max(vk, 2.2);
  }
  beginTurn() { this.plan(); const T = this.T1; if (Math.abs(this.off - this.offT) > 0.1) { this.T1 = this.mkTurn(this.l, this.off, this.lane, this.next, this.turnDot, this.turnCr); if (T && this.T1.idx !== T.idx) this.N2 = this.T2 = null; } this.turn = this.T1; this.mode = 'turn'; }
  endTurn() { const T = this.turn; this.l = this.next; this.mode = 'lane'; this.lane = T.idx; this.off = this.offT = this.offG = T.off2; this.lastSt = null; this.waitDelay = 0; this.boxT = 0; this.rp = false; this.com = this.l.L < 14 && this.l.to.es.length > 2; this.chooseNext(); }
  // merkez yolun üstünde kalır, burun arka aksı peşinden sürükler: yön hiç zıplamaz, dururken dönmez
  calcPos() {
    const p = this.ahead(0), k = this.len * 0.3; this.x = p.x; this.z = p.z;
    if (this.gx === null || Math.hypot(p.x - this.gx, p.z - this.gz) > k + 4) { const q = this.mode === 'lane' ? this.l.at(this.s) : this; this.dx = q.dx; this.dz = q.dz; }
    else { const dx = p.x - this.gx, dz = p.z - this.gz, l = Math.hypot(dx, dz); if (l > 1e-3) { this.dx = dx / l; this.dz = dz / l; } }
    this.gx = p.x - this.dx * k; this.gz = p.z - this.dz * k;
  }
  sync(dt, t) {
    dt = dt || 0;
    const hf = terrainH(this.x + this.dx * this.len * 0.4, this.z + this.dz * this.len * 0.4), hb = terrainH(this.x - this.dx * this.len * 0.4, this.z - this.dz * this.len * 0.4);
    this.y = (hf + hb) / 2 + 0.03;
    const yaw = Math.atan2(this.dx, this.dz);
    this.g.position.set(this.x, this.y, this.z); this.g.rotation.set(-Math.atan2(hf - hb, this.len * 0.8), yaw, 0);
    const br = this.brakeOn; if (br !== this.tailState) { this.tailState = br; for (const q of this.tails) q.material = br ? CM.tailOn : CM.tailOff; }
    if (dt > 0) {
      const yr = U.angDiff(this.prevYaw, yaw) / dt; this.prevYaw = yaw;
      const k = 1 - Math.exp(-dt * 5), soft = this.t.k === 'bus' ? 0.6 : 1;
      this.pitchV = U.lerp(this.pitchV, U.clamp(-this.acc * 0.009 * soft, -0.03, 0.05), k);
      this.rollV = U.lerp(this.rollV, U.clamp(yr * this.v * 0.012 * soft, -0.05, 0.05), k);
      this.m.body.rotation.set(this.pitchV, 0, this.rollV);
      this.spin += this.v / this.m.wr * dt; this.m.axF.rotation.x = this.m.axR.rotation.x = this.spin;
      const on = this.blink !== 0 && Math.floor((t || 0) * 2.6 + this.id * 0.37) % 2 === 0, l = on && this.blink > 0, r = on && this.blink < 0;
      if (l !== this.bLs) { this.bLs = l; this.m.bL.material = l ? CM.blinkOn : CM.blinkOff; }
      if (r !== this.bRs) { this.bRs = r; this.m.bR.material = r ? CM.blinkOn : CM.blinkOff; }
    }
  }
}

class Traffic {
  constructor(scene) { this.scene = scene; this.cars = []; this.near = []; this.nearT = 0; }
  init(n, van) {
    this.buildParked(); this.fitLanes(); this.refreshNear(van);
    for (let i = 0; i < n; i++) { if (ON.on) ON.seed(ON.s.code + i); const c = new Car(this.scene); this.cars.push(c); if (!this.trySpawn(c, van, true)) this.trySpawn(c, van, true, true); c.sync(); }
    // otoyolda akan araçlar (süs)
    this.via = [];
    const D = W.decoPaths, TL = D.reduce((a, d) => a + d.L, 0);
    for (let i = 0; i < (TL ? 46 : 0); i++) {
      const t = U.pickW(CTYPES.filter(q => q.k !== 'taxi')), m = buildCar(t, carColor(t)); this.scene.add(m.g);
      const d = U.pickW(D.map(q => ({ q, wt: q.L }))).q;
      this.via.push({ m, d, off: U.pick([-0.5, 0.5]) * d.hw, s: U.rand(0, d.L), v: U.rand(17, 25) * (t.k === 'bus' ? 0.8 : 1), spin: 0 });
    }
  }
  // minibüsün çevresindeki şeritler (araç doğurmak için)
  refreshNear(van) { this.near = W.lanes.filter(l => l.L > 12 && Math.hypot(l.mx - van.x, l.mz - van.z) < 520).map(l => ({ l, wt: l.L * [1, 1, 5, 4.5, 2.6, 0.8, 0.4, 0.6][l.e.c] * (l.e.route ? 1.5 : 1) })); }
  trySpawn(c, van, initial, any) {
    if (!this.near.length) return false;
    for (let tries = 0; tries < (any ? 250 : 25); tries++) {
      const l = U.pickW(this.near).l, s = U.rand(3, l.L - 3), p = l.at(s), d = Math.hypot(p.x - van.x, p.z - van.z);
      if (any ? d < 25 : initial ? (d < 35 || d > 440) : (d < 190 || d > 460)) continue;
      if (c.t.k === 'bus' && !l.e.av) continue; if (ON.on && !initial && ON.near(p.x, p.z, 150)) continue;
      if (this.cars.some(o => o !== c && o.l && Math.hypot(o.x - p.x, o.z - p.z) < 13)) continue;
      c.place(l, s); return true;
    }
    if (!c.l) c.place(U.pick(this.near).l, 2);
    return false;
  }
  // ara sokaklarda park etmiş arabalar (bölge bölge birleşik model)
  buildParked() {
    const types = CTYPES.filter(t => t.k !== 'bus'), cells = new Map(); let n = 0;
    for (const e of W.edges) {
      if (e.c < 4 || e.hw < 3 || e.L < 25 || n > 420) continue;
      const m = W.polyAt(e, e.L / 2); if (W.rd(m.x, m.z) > 170 || W.mode === 'gez' && n > 380) continue;
      if (e.route || (!e.ow && e.hw < 3.1)) continue; // hat caddelerinde park yok
      const sg = Math.random() < 0.5 && !e.ow ? -1 : 1;
      e.park = sg; if (e.ow) for (const l of [e.fwd, e.bwd]) if (l) l.n = 1;
      for (let s = e.na.hs + 7; s < e.L - e.nb.hs - 10;) {
        const t = U.pickW(types), p = W.polyAt(e, s + t.len / 2), q = W.polyAt(e, s);
        if (Math.random() < 0.5 && p.dx * q.dx + p.dz * q.dz > 0.995 && !(e.route && [1, -1].some(d => Route.all[d].stops.some(o => { const a = W.polyAt(Route.all[d], o.s); return Math.hypot(a.x - p.x, a.z - p.z) < 26; })))) {
          const l = sg * (e.hw - t.w / 2 - 0.05), x = p.x - p.dz * l, z = p.z + p.dx * l, yaw = Math.atan2(p.dx * sg, p.dz * sg);
          if (W.bldDist(x, z) > 1.3 && W.roadD(x, z, e) > 2) {
            const h1 = terrainH(x + p.dx * sg * 1.5, z + p.dz * sg * 1.5), h0 = terrainH(x - p.dx * sg * 1.5, z - p.dz * sg * 1.5), G0 = carGeos(t), eu = new THREE.Euler(-Math.atan2(h1 - h0, 3), yaw, 0, 'YXZ');
            const M = new THREE.Matrix4().compose(new THREE.Vector3(x, (h0 + h1) / 2 + 0.03, z), new THREE.Quaternion().setFromEuler(eu), new THREE.Vector3(1, 1, 1)), k = Math.floor(x / 250) + '_' + Math.floor(z / 250);
            if (!cells.has(k)) cells.set(k, []); const parts = cells.get(k);
            parts.push({ g: G0.paint, c: carColor(t), m: M }, { g: G0.detail, m: M }); for (const az of [G0.wz, G0.wzr]) parts.push({ g: G0.axle, m: M.clone().multiply(new THREE.Matrix4().makeTranslation(0, G0.wr, az)) });
            for (const o of [-t.len * 0.28, t.len * 0.28]) W.addCircle(x + Math.sin(yaw) * o, z + Math.cos(yaw) * o, t.w / 2 - 0.05); n++;
          }
        }
        s += t.len + U.rand(1.3, 5);
      }
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.25 });
    for (const [k, parts] of cells) { const mesh = new THREE.Mesh(mergeG(parts), mat); mesh.castShadow = mesh.receiveShadow = true; const c = W.chunks.get(k); (c ? c.g : this.scene).add(mesh); }
    this.parkedN = n;
  }
  updateVia(dt, van) {
    for (const c of this.via) {
      c.s += c.v * dt; if (c.s > c.d.L) c.s -= c.d.L;
      const p = W.polyAt(c.d, c.s), a = c.d.pts[p.k], b = c.d.pts[p.k + 1], y = U.lerp(a.y, b.y, (c.s - c.d.cum[p.k]) / ((c.d.cum[p.k + 1] - c.d.cum[p.k]) || 1));
      const x = p.x - p.dz * c.off, z = p.z + p.dx * c.off; c.m.g.visible = Math.abs(x - van.x) < 700 && Math.abs(z - van.z) < 700; if (!c.m.g.visible) continue;
      c.m.g.position.set(x, y, z); c.m.g.rotation.set(-Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)), Math.atan2(p.dx, p.dz), 0);
      c.spin += c.v / c.m.wr * dt; c.m.axF.rotation.x = c.m.axR.rotation.x = c.spin;
    }
  }
  // yan yana geçen tek yönlü yollarda şeritleri komşu yola taşırmadan yerleştir
  fitLanes() {
    const h = new Hash(24);
    for (const e of W.edges) for (let k = 0; k + 1 < e.pts.length; k++) { const a = e.pts[k], b = e.pts[k + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; h.add(Math.min(a.x, b.x) - 14, Math.min(a.z, b.z) - 14, Math.max(a.x, b.x) + 14, Math.max(a.z, b.z) + 14, { e, a, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, l }); }
    for (const e of W.edges) {
      if (!e.ow || e.link || !e.fwd) continue; let L = 99, R = 99;
      for (let s = 12; s < e.L - 12; s += 8) { const p = W.polyAt(e, s); for (const q of h.at(p.x, p.z)) { if (q.e === e || Math.abs(q.dx * p.dx + q.dz * p.dz) < 0.93) continue; const t = U.clamp((p.x - q.a.x) * q.dx + (p.z - q.a.z) * q.dz, 0, q.l), x = q.a.x + q.dx * t - p.x, z = q.a.z + q.dz * t - p.z, d = Math.hypot(x, z); if (d > 1) { if (x * -p.dz + z * p.dx < 0) L = Math.min(L, d); else R = Math.min(R, d); } } }
      const a = Math.min(e.hw, L / 2), b = Math.min(e.hw, R / 2), l = e.fwd; if (a > e.hw - 0.1 && b > e.hw - 0.1) continue;
      if (a + b < 5.7) l.n = 1; l.oA = -a; l.oB = b;
    }
    const base = W.laneOff; W.laneOff = (l, i) => l.oB === undefined || l.e.park ? base(l, i) : l.n === 1 ? (l.oA + l.oB) / 2 : l.oA + (l.oA * -1 + l.oB) * (i ? 0.75 : 0.25);
  }
  // ---------- sürücü aklı (saniyede ~15 kez): önündeki araç, ışık, kavşakta sıra ----------
  think(PL, t) {
    const all = this.cars;
    for (const o of PL) { o.w = o.len < 1 ? 0.6 : 2.1; const n = o.len < 1 || o.v < 1 ? 1 : Math.min(20, 1 + Math.ceil((o.len / 2 + o.v * 2.5) / 2)); o.px = []; o.pz = []; o.ux = []; o.uz = []; o.pn = n; for (let i = 0; i < n; i++) { o.px.push(o.x + o.dx * i * 2); o.pz.push(o.z + o.dz * i * 2); o.ux.push(o.dx); o.uz.push(o.dz); } o.key = 500; o.holdD = 1e9; }
    for (const c of all) {
      c.w = c.t.w; c.trace(); if (c.hit > 0) { c.pn = 1; c.holdD = 0; c.key = -1; continue; }
      const l = c.l, ln = c.mode === 'lane'; c.jct = ln && !!c.next && l.to.es.length > 2; c.dl = ln ? l.L - c.s - c.len / 2 - (l.sig ? 4.6 : 0.4) : -9;
      c.hold = 1e9; if (!ln) c.com = true; else if (!c.jct) c.com = false;
      // ışık
      if (ln && l.sig && !c.com) {
        const st = W.lightState(l.sig, l.ax, t), d = c.dl; if (d > -1.5) {
          if (st === 'G' && c.lastSt && c.lastSt !== 'G' && c.v < 1 && d < 30) c.waitDelay = U.rand(0.3, 1.1) + (Math.random() < 0.1 ? U.rand(1, 3) : 0); c.lastSt = st;
          if (st === 'R' ? c.v * c.v / 14 < d + 2 : c.waitDelay > 0 || (st === 'Y' && d > c.v * c.v / 8)) c.hold = Math.max(d, 0);
        }
      }
      if (ln && !c.next) c.hold = Math.min(c.hold, l.L - c.s - c.len / 2);
      c.blk = null; c.key = c.revT > 0 ? 1 : (c.com || c.byp ? 1000 : 0) + (8 - l.e.c) * 10 + (c.turnDot > 0.75 ? 6 : c.turnCr < 0 ? 0 : 3) + Math.min(c.stuck, 20) * 4 + (c.rushed > 0 ? 15 : 0) - c.id * 0.01;
    }
    // önündeki gövdeler: gideceği yol boyunca ara
    for (const c of all) {
      if (c.hit > 0) continue; c.gap = 1e9; c.vl = 0; c.lead = null; const i0 = Math.floor(c.len / 4), n = c.pn;
      const look = (o) => {
        const ox = o.x - c.x, oz = o.z - c.z; if (Math.abs(ox) > 48 || Math.abs(oz) > 48 || ox * c.dx + oz * c.dz <= 0 && ox * c.ux[Math.min(4, n - 1)] + oz * c.uz[Math.min(4, n - 1)] <= 0) return; if (c.byp && o.id === c.byp.o.id && o.v < 0.5) return;
        for (let i = Math.min(i0, n - 1); i < n; i++) {
          const rx = o.x - c.px[i], rz = o.z - c.pz[i], ux = c.ux[i], uz = c.uz[i], dd = ux * o.dx + uz * o.dz, cr = Math.abs(ux * o.dz - uz * o.dx), lon = rx * ux + rz * uz, el = Math.abs(dd) * o.len / 2 + cr * o.w / 2; if (lon > el + 1.6) continue; if (lon < -el - 0.5) continue;
          if (Math.abs(rx * -uz + rz * ux) > c.w / 2 + cr * o.len / 2 + Math.abs(dd) * o.w / 2 + (dd < -0.5 ? 0.05 : c.byp ? 0.1 : 0.22)) continue;
          const g = i * 2 + lon - el - c.len / 2; if (!o.player && dd < -0.5 && o.v > 1 && g > 4) return; // karşıdan gelen geçip gidecek
          if (Math.abs(dd) < 0.7 && o.v > 2 && g / Math.max(c.v, 1) > 1.5 + (o.len + 2) / o.v) return; // önümüzden geçip gidecek
          const vl = Math.max(0, o.v * dd); if (g - c.gap < (vl - c.vl) * -1.5 || c.gap > 1e8) { c.gap = g; c.vl = vl; c.lead = o; } return;
        }
      };
      for (const o of PL) look(o); for (const o of all) if (o !== c && (c.ghost <= 0 || o.dx * c.dx + o.dz * c.dz > 0.6)) look(o);
      // kavşağın çıkışı doluysa içine girip ortada kalma
      if (c.jct && !c.com && c.lead && !c.lead.player && !(c.lead.hit > 0) && c.vl < 1.5 && c.gap > c.dl && c.dl > -0.3) {
        const inn = (l) => l.L + (c.T2 ? c.T2.len : 0), need = c.dl + c.T1.len + (c.next.L < 14 ? inn(c.next) : 0) + c.len + 1; if (c.gap < need && c.boxT < (c.l.sig ? 25 : 10)) { c.hold = Math.min(c.hold, Math.max(c.dl, 0)); c.box = true; } else c.box = false;
      } else c.box = false;
      c.holdD = Math.min(c.hold, c.vl < 0.5 ? c.gap : 1e9);
    }
    // yolları kesişenler: kim önce geçecek
    const tt = (c, d) => { if (d <= 0) return 0; const v = Math.max(0, c.v), a = v > 9 ? 0.4 : 1.5; return (-v + Math.sqrt(v * v + 2 * a * d)) / a; };
    const pair = (a, b) => {
      const R = (a.pn + b.pn) * 2 + 3; if (Math.abs(a.x - b.x) > R || Math.abs(a.z - b.z) > R) return; const r = (a.w + b.w) / 2 + 0.3, r2 = r * r; let i0 = -1, i1 = 0, j0 = 99, j1 = 0, md = 0;
      for (let i = 0; i < a.pn; i++) { const x = a.px[i], z = a.pz[i]; for (let j = 0; j < b.pn; j++) { const dx = b.px[j] - x, dz = b.pz[j] - z, q = dx * dx + dz * dz; if (q > 900) { j += 8; continue; } if (q > r2) continue; const h = a.ux[i] * b.ux[j] + a.uz[i] * b.uz[j]; if (h < -0.8 && q > (r - 0.28) * (r - 0.28)) continue; if (i0 < 0) { i0 = i; md = h; } i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; } }
      if (i0 <= 0 || j0 === 0) return; // biri zaten diğerinin yolunda: takip mesafesi halleder
      const fa = i0 * 2 - a.len / 2 - b.w / 2 - 0.8, fb = j0 * 2 - b.len / 2 - a.w / 2 - 0.8; if (fa <= 0 && fb <= 0) return;
      let y, w, fy, fw, ey, ew; const mg = md > 0.7, ea = mg ? i0 * 2 + a.len : i1 * 2 + a.len / 2 + 1, eb = mg ? j0 * 2 + b.len : j1 * 2 + b.len / 2 + 1;
      if (fa <= 0 ? false : fb <= 0 ? true : a.key < b.key) { y = a; w = b; fy = fa; fw = fb; ey = ea; ew = eb; } else { y = b; w = a; fy = fb; fw = fa; ey = eb; ew = ea; }
      if (y.player || y.ghost > 0 || w.ghost > 0 || y.go > 0 || w.holdD + 0.5 < fw && (!w.com || y.com)) return;
      if (tt(y, ey) + (y.rushed > 0 ? 0.3 : 1.3 - y.agg * 0.7) < tt(w, fw)) return; // rahatça önünden geçer
      if (w.v > 1 && tt(w, ew) + 0.6 < fy / Math.max(y.v, 1)) return; // o geçene kadar biz varmayız
      let h = Math.max(fy, 0); if (y.jct && !y.com && y.dl > -0.4 && h > y.dl - 0.5) h = Math.max(y.dl, 0);
      if (!y.com && h < y.v * y.v / 15 - 0.5) return; if (h < y.hold) { y.hold = h; y.blk = w; y.hp = !!w.player; }
    };
    for (const c of all) c.hp = false;
    for (let i = 0; i < all.length; i++) { const a = all[i]; if (a.hit > 0) continue; for (let j = i + 1; j < all.length; j++) if (all[j].hit <= 0) pair(a, all[j]); for (const o of PL) if (o.pn > 1) pair(a, o); }
    this.unlock();
    for (const c of all) if (c.hit <= 0 && c.jct && !c.com && c.dl < Math.max(0.3, c.v * c.v / 9) && c.hold > c.dl + 0.1) c.com = true;
  }
  // birbirini bekleyen halka oluştuysa çöz: sırası gelen geçer, burun burunaysa biri geri çıkar
  unlock() {
    const bl = c => c.hold < c.gap ? c.blk : c.gap < 4.5 ? c.lead : null;
    for (const c of this.cars) {
      if (c.stuck < 2 || c.hit > 0 || c.rev > 0 || c.go > 0 || c.revT > 0) continue; const ch = [c]; let q = bl(c);
      while (q && q !== c && !q.player && q.hit <= 0 && q.v < 0.3 && ch.length < 8 && !ch.includes(q)) { ch.push(q); q = bl(q); } if (q !== c || ch.some(a => a.rev > 0 || a.go > 0)) continue;
      ch.sort((a, b) => b.key - a.key); const h = ch.find(a => a.hold < a.gap); if (h) { h.go = 3; continue; }
      const r = ch.reverse().find(a => this.rear(a)); if (r) { r.rev = 3.5; r.revT = 6; }
    }
  }
  rear(c) { if (c.s < 0.5) return false; const bx = c.x - c.dx * (c.len / 2 + 1), bz = c.z - c.dz * (c.len / 2 + 1); for (const o of [...this.cars, { x: van.x, z: van.z, dx: van.fwd.x, dz: van.fwd.z, len: 7.2, t: { w: 2.1 } }]) { if (o === c) continue; const x = bx - o.x, z = bz - o.z; if (Math.abs(x * o.dx + z * o.dz) < o.len / 2 + 0.9 && Math.abs(x * -o.dz + z * o.dx) < o.t.w / 2 + 0.9) return false; } return true; }
  update(dt, van, t) {
    const f = van.fwd; this.updateVia(dt, van);
    this.nearT -= dt; if (this.nearT <= 0) { this.nearT = 2; this.refreshNear(van); W.cull(van.x, van.z); } if (ON.follow) { ON.cars(dt, t); return; }
    const P = { x: van.x, z: van.z, dx: f.x, dz: f.z, v: van.vx, len: 7.2, player: true, id: -1 }, all = this.cars, PL = ON.on ? [P, ...ON.obst()] : [P]; PL.push(...Kova.obst()); if (Foot.on) PL.push(Foot.obst());
    this.tk = (this.tk || 0) - dt; if (this.tk <= 0) { this.tk = 0.066; this.think(PL, t); }
    for (const c of all) {
      const dv = Math.hypot(c.x - van.x, c.z - van.z);
      if (c.empty && c.hit < 3) { if (!(c.by ? c.by.foot && ON.peers.has(c.by.id) : Foot.on)) c.empty = false; else if (dv > 90 && !c.by) { c.empty = false; c.hit = 0; } else c.hit = 5; } if (!c.empty) c.by = null;
      if (c.hit > 0) { c.hit -= dt; c.v = 0; c.acc = 0; c.brakeOn = true; c.sync(); continue; }
      c.go = Math.max(0, c.go - dt); c.revT = Math.max(0, c.revT - dt);
      if (c.rev > 0) { const m = Math.min(1.4 * dt, c.s); if (m <= 0 || !this.rear(c)) c.rev = 0; else { c.rev -= m; c.s -= m; c.v = 0; c.acc = 0; c.brakeOn = false; c.calcPos(); c.sync(dt, t); continue; } }
      const l = c.l, ln = c.mode === 'lane', rem = ln ? l.L - c.s : 0, narrow = !l.ow && l.hw < 3.2, red = ln && l.sig && rem < 60, byPlayer = c.hp && c.hold < c.gap || !!(c.lead && c.lead.player && c.gap <= c.hold);
      c.waitDelay = Math.max(0, c.waitDelay - dt); c.boxT = c.box && c.v < 0.5 ? c.boxT + dt : c.box ? c.boxT : 0;
      let v0 = Math.min(c.v0(), c.vk); // virajda yavaşla
      if (c.jct && !l.sig && l.e.c > 3 && !c.com) { let big = false; for (const e of l.to.es) if (e.c < l.e.c) big = true; if (big) v0 = Math.min(v0, Math.sqrt(12 + 4 * Math.max(0, c.dl))); } // tali yoldan ana yola çıkarken yavaşla
      if (narrow && dv < 25 && (van.x - c.x) * c.dx + (van.z - c.z) * c.dz > 0) v0 *= 0.5; // dar sokakta minibüsle karşılaşınca yavaşla
      if (c.rushed > 0) v0 *= 1.2; if (c.yieldT > 0) v0 *= 0.45; if (c.byp) v0 = Math.min(v0, 3); v0 = Cev.slow(c, v0);
      const ag = c.agg, bus = c.t.k === 'bus', A = (c.rushed > 0 ? 2.8 : 1.3 + ag * 1.2) * (bus ? 0.6 : 1), Bd = 2.4 + ag * 1.2, T = c.rushed > 0 ? 0.8 : 1.6 - ag * 0.7, s0 = 1.6 + (1 - ag) * 1.0;
      const free = c.v > v0 ? -Math.min(3, (c.v - v0) * 1.6) : A * (1 - Math.pow(c.v / Math.max(v0, 0.1), 4)); let acc = free;
      const idm = (g, vl, s) => A * (1 - Math.pow(c.v / Math.max(v0, c.v, 0.1), 4) - ((s + Math.max(0, c.v * T * (s < 1 ? 0.35 : 1) + c.v * (c.v - vl) / (2 * Math.sqrt(A * Bd)))) / Math.max(g, 0.1)) ** 2);
      if (c.gap < 1e8) acc = Math.min(acc, idm(c.gap, c.vl, s0)); if (c.hold < 1e8) acc = Math.min(acc, c.hold < 0.35 ? -4 : idm(c.hold + 0.5, 0, 0.5));
      acc = U.clamp(acc, -8, A); c.acc += U.clamp(acc - c.acc, -16 * dt, 5 * dt); if (acc < -4) c.acc = Math.min(c.acc, acc);
      c.v = Math.max(0, c.v + c.acc * dt); if (c.v === 0 && c.acc < 0) c.acc = 0;
      if (c.gap < 1e8) c.gap -= (c.v - c.vl) * dt; if (c.hold < 1e8) c.hold = Math.max(0, c.hold - c.v * dt); c.dl -= c.v * dt;
      c.brakeOn = c.acc < -0.6 || c.v < 0.3;
      this.lanes(c, dt, rem, PL, byPlayer); this.dodge(c, dt, PL);
      let bl = 0; if (c.turnDot < 0.6 && ((ln && rem < 40) || (!ln && c.s < c.turn.len * 0.6))) bl = c.turnCr > 0 ? -1 : 1;
      if (c.laneBlink > 0) bl = c.laneSide; if (c.byp) bl = 1; if (c.yieldT > 0 && l.n < 2) bl = -1; c.blink = bl;
      // minibüse yol ver / dar sokakta karşılaşınca sağa yanaş; yana kayma yalnız ilerlerken
      const meet = narrow && dv < 22 ? 0.3 : 0, side = c.byp ? 0 : c.yieldT > 0 && l.n < 2 ? 0.45 : meet, lr = Math.max(side ? 0.12 : 0, Math.min(c.v * 0.5, 1.3)) * dt;
      c.offG = Math.min(c.offT + side, Math.max(c.offT, l.hw - c.t.w / 2)); if (ln) c.off += U.clamp(c.offG - c.off, -lr, lr);
      c.s += c.v * dt;
      if (ln && c.s >= l.L) { if (c.next) { c.s -= l.L; c.beginTurn(); } else { c.s = l.L; c.v = 0; } }
      else if (!ln && c.s >= c.turn.len) { c.s -= c.turn.len; c.endTurn(); }
      c.calcPos();
      c.rushed = Math.max(0, c.rushed - dt); c.ghost = Math.max(0, c.ghost - dt); if (c.yieldT > 0) c.yieldT -= dt; c.honkCd = Math.max(0, c.honkCd - dt);
      if (c.v < 0.3) c.stuck += dt; else if (c.v > 1.5) c.stuck = 0;
      if (byPlayer && c.v < 0.5 && c.gap < 10) { c.blockedP += dt; if (c.blockedP > 4 && c.honkCd <= 0) { c.honkCd = U.rand(5, 9); G.aiHonk(c, narrow ? U.pick(['Bu sokak dar kaptan, çek biraz!', 'Yol ver be!', 'Hadi abi!']) : U.pick(['Çeksene şunu kaptan!', 'Yürü be kardeşim!', 'Durak burası mı?!', 'Hadi abi!'])); } }
      else c.blockedP = 0;
      // son çare: uzaktaysa başka yere al, yakındaysa uzun süre bekleyip sıyrıl
      if (c.stuck > 30 && !byPlayer && !red && c.ghost <= 0 && !(c.lead && c.lead.empty)) c.ghost = 3;
      if (dv > 520 || (c.stuck > 14 && !red && dv > 120) || (c.stuck > 40 && dv > 120) || (!c.next && dv > 120)) if (!ON.on || !ON.near(c.x, c.z, 170)) this.trySpawn(c, van, false);
      c.sync(dt, t);
    }
  }
  // şerit değiştirme ve duran aracın yanından dolanma
  lanes(c, dt, rem, PL, byPlayer) {
    const l = c.l; c.laneBlink = Math.max(0, c.laneBlink - dt); if (c.mode !== 'lane' || c.byp) { c.passWait = 0; return; }
    if (l.n > 1) {
      const need = c.turnDot > 0.6 ? -1 : c.turnCr > 0.5 ? 1 : c.turnCr < -0.5 ? 0 : -1, wrong = need >= 0 && need !== c.lane && rem < 90;
      const slow = c.lead && c.gap < 26 && c.vl < c.v0() * 0.6 && rem > 35 && !(need === c.lane && rem < 90 && !byPlayer && !(c.lead.hit > 0)) && !(l.sig && rem < 45 && !byPlayer);
      if (!(c.laneDelay > 0) && Math.abs(c.off - c.offT) < 0.3 && (wrong && rem > 14 || slow)) { c.passWait = (c.passWait || 0) + dt * (wrong ? 2 : 0.6 + c.agg); if (c.passWait > 1.6) { const nl = c.lane ? 0 : 1; c.passWait = 0.6; if (this.laneFree(c, nl)) { c.laneBlink = 2.6; c.laneSide = nl ? -1 : 1; c.laneDelay = 0.9; c.laneTo = nl; } } } else if (!wrong) c.passWait = 0;
      if (c.laneDelay > 0) { c.laneDelay -= dt; if (c.laneDelay <= 0 && this.laneFree(c, c.laneTo)) { c.lane = c.laneTo; c.offT = W.laneOff(l, c.lane); c.T1 = c.N2 = c.T2 = null; } }
      // yanlış şeritte kaldıysa karşıya kesme, o şeridin gittiği yöne devam et
      if (wrong && rem < 26 && !c.rp && !c.com) { c.rp = true; c.chooseNext(n => n.dot > 0.6 || (c.lane ? n.cr > 0.3 : n.cr < -0.3) && n.dot > -0.5); }
    }
  }
  // duran minibüsün / boş arabanın yanından, karşısı boşsa dolan (şerit, dönüş, kavşak fark etmez)
  dodge(c, dt, PL) {
    if (c.byp) { const b = c.byp, p = b.o.player && PL.find(q => q.id === b.o.id); b.d -= c.v * dt; if (b.d <= 0 || p && p.v > 2 && b.d > b.len) { c.byp = null; c.bypT = 0; } }
    const tg = c.byp ? c.byp.sh : 0, m = Math.min(c.v * 0.8, 1.6) * dt; c.dg += U.clamp(tg - c.dg, -m, m); if (c.byp) return;
    const o = c.lead; if (!(o && c.v < 0.6 && c.gap < 9 && (o.player ? Math.abs(o.v) < 0.3 : o.hit > 1 || o.empty))) { c.bypT = 0; return; }
    c.bypT = (c.bypT || 0) + dt; if (c.bypT < 3.5 - c.agg * 2) return; c.bypT = 1;
    let k = 0, kd = 1e9; for (let i = 0; i < c.pn; i++) { const q = (o.x - c.px[i]) ** 2 + (o.z - c.pz[i]) ** 2; if (q < kd) { kd = q; k = i; } }
    const ux = c.ux[k], uz = c.uz[k], cr = Math.abs(ux * o.dz - uz * o.dx), dd = Math.abs(ux * o.dx + uz * o.dz), la = (o.x - c.px[k]) * -uz + (o.z - c.pz[k]) * ux, ex = cr * o.len / 2 + dd * (o.w || o.t.w) / 2 + c.w / 2 + 0.45, el = dd * o.len / 2 + cr * 1.05;
    for (const sh of [la - ex, la + ex]) {
      if (Math.abs(sh) > 5.5) continue; let ok = true; const i1 = Math.min(c.pn - 1, k + Math.ceil(el / 2));
      for (let i = Math.max(0, k - Math.ceil(el / 2)); i <= i1 && ok; i++) if (W.roadD(c.px[i] - c.uz[i] * sh, c.pz[i] + c.ux[i] * sh) > -c.w / 2 + 0.35) ok = false; if (!ok) continue;
      const bad = (q) => { if (q === c || q.id === o.id) return false; const x = q.x - c.x, z = q.z - c.z, d = x * ux + z * uz, h = q.dx * ux + q.dz * uz, l = x * -uz + z * ux; return d > -3 && d < (h < -0.3 ? 45 : k * 2 + el + c.len + 2) && Math.abs(l) < 6 && (h < -0.3 ? q.v > 0.5 || d < k * 2 + 12 : Math.abs(l - sh) < (q.t ? q.t.w : 2.1) / 2 + c.w / 2 + 0.3); };
      if (this.cars.some(bad) || PL.some(bad)) continue; c.byp = { o, sh, len: k * 2 + el, d: k * 2 + el + c.len / 2 + 1 }; return;
    }
  }  laneFree(c, lane) { const x0 = W.laneOff(c.l, lane), p = c.l.at(c.s), x = p.x - p.dz * x0, z = p.z + p.dx * x0; for (const o of [...this.cars, van]) { if (o === c) continue; const ux = o === van ? van.fwd.x : o.dx, uz = o === van ? van.fwd.z : o.dz, rx = o.x - x, rz = o.z - z, d = rx * p.dx + rz * p.dz; if (Math.abs(d) > 45 || Math.abs(rx * -p.dz + rz * p.dx) > 1.9 || ux * p.dx + uz * p.dz < 0.3) continue; const v = o === van ? van.vx : o.v, L = (c.len + (o === van ? 7.2 : o.len)) / 2; if (d > 0 ? d < L + 2 + Math.max(0, c.v - v) * 1.5 : -d < L + 2 + Math.max(0, v - c.v) * 2.2) return false; } return true; }
  // önümüzdeki araçlar: korna / selektör tepkisi
  ahead(van, maxD) {
    const f = van.fwd, r = van.right, res = [];
    for (const c of this.cars) { const ox = c.x - van.x, oz = c.z - van.z, fd = ox * f.x + oz * f.z; if (fd < 2 || fd > maxD || Math.abs(ox * r.x + oz * r.z) > 5 || c.dx * f.x + c.dz * f.z < 0.5) continue; res.push({ c, fd }); }
    return res.sort((a, b) => a.fd - b.fd);
  }
  pullOver(c, quick) { if (c.mode === 'lane' && c.l.n > 1 && c.lane === 0 && this.laneFree(c, 1)) { c.laneBlink = 1.5; c.laneSide = -1; c.laneDelay = quick ? 0.2 : 0.05; c.laneTo = 1; } else c.yieldT = 4.5; }
  honk(van, strong, net) {
    const list = this.ahead(van, strong ? 70 : 45);
    list.forEach(({ c }, i) => {
      const atRed = c.mode === 'lane' && c.l.sig && W.lightState(c.l.sig, c.l.ax, G.time) === 'R';
      c.waitDelay = 0; c.rushed = strong ? 9 : 6; if (strong && i < 2) this.pullOver(c, true);
      if (!net && i === 0 && Math.random() < (strong ? 0.85 : 0.55)) {
        if (atRed && c.v < 0.5) G.say(c, U.pick(['Kırmızı yanıyor abi!', 'Uçayım mı?!']));
        else if (strong) G.say(c, U.pick(['Tır mı geliyor be?!', 'Ödüm koptu!', 'Gemi kornası mı o?!', 'Tamam abi kaçtım!']));
        else G.say(c, U.pick(['Tamam abi, gidiyoruz!', 'Sakin ol kaptan!', 'Ne kornası be!', 'Tamam tamam!']));
      }
    });
    return list.length;
  }
  flash(van, net) { this.ahead(van, 60).slice(0, 2).forEach(({ c }, i) => { this.pullOver(c); if (!net && i === 0 && Math.random() < 0.5) G.say(c, U.pick(['Buyur geç kaptan', 'Pardon abi', 'Geç geç!'])); }); }
  collideVan(van) {
    const f = van.fwd, offs = [-2.9, -1.0, 0.9, 2.3]; let imp = 0;
    for (const c of this.cars) {
      if (Math.abs(c.x - van.x) > 12 || Math.abs(c.z - van.z) > 12) continue;
      const n = Math.max(2, Math.round(c.len / 2.2)), rc = c.t.w / 2 + 0.02;
      for (let k = 0; k < n; k++) {
        const o = -c.len / 2 + rc + (c.len - 2 * rc) * k / (n - 1), ccx = c.x + c.dx * o, ccz = c.z + c.dz * o;
        for (const vo of offs) {
          const dx = van.x + f.x * vo - ccx, dz = van.z + f.z * vo - ccz, dd = Math.hypot(dx, dz), rs = 1.02 + rc; if (dd >= rs || dd < 1e-4) continue;
          const i = van.push(dx / dd, dz / dd, rs - dd);
          if (i > 0.5) { if (c.hit <= 0 && i > 2) G.aiHonk(c, U.pick(['Ne yapıyorsun be!', 'Kör müsün kaptan!', 'Arabamı çizdin!'])); if (ON.follow && c.hit <= 0) ON.ev(['i', this.cars.indexOf(c)]); c.hit = 2.5; }
          imp = Math.max(imp, i);
        }
      }
    }
    return imp;
  }
}
