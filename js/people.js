'use strict';
// ---------------------------------------------------------------------------
// Yolcular: duraktakiler, yoldan el kaldıranlar, yürüyenler, binen/inen
// ---------------------------------------------------------------------------
const FARE_FULL = 40, FARE_STU = 28;
const PG = {};
function pgeo() {
  if (PG.leg) return PG;
  const S = new THREE.SphereGeometry(1, 14, 10), C = new THREE.CylinderGeometry(1, 0.85, 1, 12), sh = 0x1c1c1e;
  const part = (L) => { const g = mergeG(L.map(q => ({ g: q[0], c: q[2] || 0xffffff, m: q[1] }))); g.computeBoundingSphere(); return g; };
  PG.leg = part([[C, M4(0, -0.4, 0, 0, 0, 0, 0.085, 0.82, 0.092)], [rbox(0.1, 0.08, 0.27, 0.03), M4(0, -0.81, 0.05), sh]]);
  PG.torso = part([[C, M4(0, 0, 0, 0, 0, 0, 0.205, 0.56, 0.13)], [S, M4(0, 0.27, 0, 0, 0, 0, 0.225, 0.095, 0.13)], [S, M4(0, -0.27, 0, 0, 0, 0, 0.18, 0.09, 0.13)]]);
  PG.arm = part([[C, M4(0, -0.2, 0, 0, 0, 0, 0.055, 0.42, 0.058)], [C, M4(0, -0.47, 0.01, 0, 0, 0, 0.042, 0.2, 0.044), 0xd9a781], [S, M4(0, -0.6, 0.01, 0, 0, 0, 0.042, 0.06, 0.035), 0xd9a781]]);
  PG.head = part([[S, M4(0, 0.01, 0, 0, 0, 0, 0.098, 0.128, 0.108)], [C, M4(0, -0.13, -0.005, 0, 0, 0, 0.052, 0.1, 0.052)], [S, M4(0, -0.005, 0.105, 0, 0, 0, 0.016, 0.022, 0.02)]]);
  PG.hair = new THREE.SphereGeometry(0.117, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
  PG.bag = part([[rbox(0.3, 0.32, 0.14, 0.04), M4(0, 0, 0)]]); { const n = PG.hair.attributes.position.count, w = new Float32Array(n * 3).fill(1); PG.hair.setAttribute('color', new THREE.BufferAttribute(w, 3)); }
  return PG;
}
const PMAT = new Map();
function pmat(h) { let m = PMAT.get(h); if (!m) { m = new THREE.MeshStandardMaterial({ color: LIN(h), roughness: 0.9, vertexColors: true }); PMAT.set(h, m); } return m; }
const SHIRTS = [0x2e5d8c, 0x9b2d2d, 0x3e6b47, 0xd8d2c4, 0x444a52, 0x7a4f8c, 0xc98a2b, 0x1f1f1f, 0xb8c4cc, 0x8c5a3c, 0x5b7fa6];
const PANTS = [0x22262b, 0x2f3d55, 0x4a4036, 0x1b1b1b, 0x5a5f66, 0x3a2f2a];
const SKIN = [0xf1c9a5, 0xe0ac80, 0xc68f62, 0x9b6b45];
const HAIR = [0x2b1d14, 0x3b2a1e, 0x111111, 0x6b4a2b, 0x9a9a9a];

class Person {
  constructor(scene) {
    const G_ = pgeo(); this.scene = scene;
    const g = this.g = new THREE.Group();
    const pants = pmat(U.pick(PANTS)), shirt = pmat(U.pick(SHIRTS)), skin = pmat(U.pick(SKIN));
    this.legL = new THREE.Mesh(G_.leg, pants); this.legL.position.set(0.1, 0.86, 0);
    this.legR = new THREE.Mesh(G_.leg, pants); this.legR.position.set(-0.1, 0.86, 0);
    const torso = new THREE.Mesh(G_.torso, shirt); torso.position.y = 1.17; torso.castShadow = true;
    const head = new THREE.Mesh(G_.head, skin); head.position.y = 1.62;
    const scarf = Math.random() < 0.22;
    const hair = new THREE.Mesh(G_.hair, pmat(scarf ? U.pick([0xb03a48, 0x2f5f8a, 0x6d4c8c, 0xd8c7a8]) : U.pick(HAIR))); hair.position.set(0, 1.645, -0.012); if (scarf) hair.scale.set(1.12, 1.25, 1.12);
    this.armL = new THREE.Mesh(G_.arm, shirt); this.armL.position.set(0.28, 1.45, 0);
    this.armR = new THREE.Mesh(G_.arm, shirt); this.armR.position.set(-0.28, 1.45, 0);
    g.add(this.legL, this.legR, torso, head, hair, this.armL, this.armR);
    if (Math.random() < 0.3) { const bag = new THREE.Mesh(G_.bag, pmat(U.pick([0x3b2a1e, 0x1f1f1f, 0x8c2d2d]))); bag.position.set(0.32, 0.95, 0); g.add(bag); }
    const s = U.rand(0.92, 1.06); g.scale.set(s, s, s);
    scene.add(g);
    this.x = 0; this.z = 0; this.phase = Math.random() * 6; this.hail = false; this.t = 0;
  }
  setPos(x, z) { this.x = x; this.z = z; this.g.position.set(x, terrainH(x, z) + 0.16, z); }
  face(dx, dz) { this.g.rotation.y = Math.atan2(dx, dz); }
  setHail(on) { this.hail = on; this.armR.rotation.x = on ? -2.75 : 0; this.armR.rotation.z = on ? -0.2 : 0; }
  anim(dt, moving) {
    if (moving) { this.phase += dt * 7; const a = Math.sin(this.phase) * 0.5; this.legL.rotation.x = a; this.legR.rotation.x = -a; this.armL.rotation.x = -a * 0.7; if (!this.hail) this.armR.rotation.x = a * 0.7; }
    else { this.legL.rotation.x = this.legR.rotation.x = 0; this.armL.rotation.x = 0; if (!this.hail) this.armR.rotation.x = 0; if (this.hail) { this.phase += dt * 5; this.armR.rotation.z = -0.2 + Math.sin(this.phase) * 0.25; } }
  }
  walkTo(tx, tz, sp, dt) {
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { this.anim(dt, false); return true; }
    const st = Math.min(d, sp * dt);
    this.setPos(this.x + dx / d * st, this.z + dz / d * st); this.face(dx, dz); this.anim(dt, true);
    return d <= sp * dt + 0.01;
  }
  remove() { this.scene.remove(this.g); }
}

const BOARD_LINES = ['Bir tam uzatır mısınız?', 'Kaptan, bir öğrenci!', 'Selamünaleyküm kaptan', 'Arkaya bir tam!', 'Para üstü kalsın abi', (Route.way > 0 ? W.LINE.term[1] : W.LINE.term[0]) + ' yolu mu?', 'Biraz ilerleyin arkadaşlar!'];

W.trDest = () => Route.way > 0 ? W.LINE.term[1] : W.LINE.term[0];
W.lanesNear = (van) => { const N = G.traffic ? G.traffic.near : []; return N.length ? [U.pick(N).l, U.pick(N).l, U.pick(N).l].sort((a, b) => Math.hypot(a.mx - van.x, a.mz - van.z) - Math.hypot(b.mx - van.x, b.mz - van.z)).slice(0, 1) : [null]; };
class People {
  constructor(scene) { this.scene = scene; this.ps = []; this.alT = 0.5; this.hailT = 6; this.doorWarnT = 0; this.walkT = 0; }
  sidePos(s, dir, lat) {
    const p = Route.at(s), dx = p.dx * dir, dz = p.dz * dir, rx = -dz, rz = dx;
    // lat: yol kenarından uzaklık; bina içine düşerse yola yaklaştır
    for (let k = 0; k < 4; k++) { const l = p.hw + lat, x = p.x + rx * l, z = p.z + rz * l; if (W.bldDist(x, z) > 0.35 && W.roadD(x, z) > 0.1 || k === 3) return { x, z, fx: -rx, fz: -rz }; lat = Math.max(0.3, lat * 0.55); }
  }
  add(kind, x, z, fx, fz, extra) {
    const p = new Person(this.scene);
    p.kind = kind; p.state = kind; p.setPos(x, z); p.face(fx, fz);
    if (extra) Object.assign(p, extra);
    if (kind === 'hail') p.setHail(true);
    if (ON.on && (kind === 'wait' || kind === 'hail') && !p.nid) { p.nid = ON.s.id + ':' + ON.pid++; p.way = Route.way; ON.ev(ON.pmsg(p)); }
    this.ps.push(p); return p;
  }
  resetForTrip(trip) {
    this.ps = this.ps.filter(p => { if (p.state === 'wait' || p.state === 'hail' || p.state === 'toVan') { if (p.foreign) return true; if (p.nid) ON.ev(['d', p.nid]); p.remove(); return false; } return true; });
    trip.stops.forEach((st, k) => {
      st.spawnT = U.rand(6, 20);
      if (k === trip.stops.length - 1) return;
      const n = (k === 0 ? U.randInt(8, 12) : U.randInt(3, 7)) - (ON.on ? this.waitingAt(k) : 0);
      for (let i = 0; i < n; i++) this.spawnStop(st, trip, k);
    });
  }
  spawnStop(st, trip, k) {
    const narrow = !Route.at(st.s).av;
    const q = this.sidePos(st.s + U.rand(-5.5, 5.5), trip.dir, narrow ? U.rand(0.5, 1.4) : U.rand(0.7, 1.9));
    this.add('wait', q.x, q.z, q.fx + U.rand(-0.5, 0.5), q.fz + U.rand(-0.5, 0.5), { stopK: k });
  }
  waitingAt(k) { let n = 0; for (const p of this.ps) if (p.state === 'wait' && p.stopK === k && (!p.nid || p.way === Route.way)) n++; return n; }
  onHorn(van) {
    if (!G.trip) { const p = this.ps.find(q => q.state === 'walk' && Math.hypot(q.x - van.x, q.z - van.z) < 35); if (p && Math.random() < 0.4) G.say(p, U.pick(['Selam kaptan!', 'Hayırlı işler!', 'Korna güzelmiş!'])); return; }
    for (const p of this.ps) {
      if (p.kind !== 'walk' || p.state !== 'walk') continue;
      const d = Math.hypot(p.x - van.x, p.z - van.z);
      if (d < 40 && Math.random() < 0.45) { p.state = 'hail'; p.setHail(true); p.face(van.x - p.x, van.z - p.z); if (Math.random() < 0.6) G.say(p, U.pick(['Kaptan! ' + W.trDest() + '?', 'Dur dur!', W.trDest() + ' mı?'])); }
    }
  }
  update(dt, dtg, van, trip, proj) {
    if (!trip) { trip = People.FREE; proj = People.NOP; }
    const dir = trip.dir, vs = proj.s;
    // duraklara yolcu gelir
    trip.stops.forEach((st, k) => {
      if (k === trip.stops.length - 1 || k < trip.idx || (k === 0 && trip.departed)) return;
      st.spawnT -= dtg;
      if (st.spawnT <= 0) { st.spawnT = U.rand(7, 18); if (this.waitingAt(k) < 12) { this.spawnStop(st, trip, k); if (Math.random() < 0.35) this.spawnStop(st, trip, k); } }
    });
    // yolda el kaldıranlar
    this.hailT -= dtg;
    if (this.hailT <= 0 && trip.departed && !trip.arrived) {
      this.hailT = U.rand(5, 12);
      let nh = 0; for (const p of this.ps) if (p.kind === 'hail' && p.state === 'hail') nh++;
      const s = vs + dir * U.rand(110, 300);
      if (nh < 6 && s > 30 && s < Route.total - 30 && !W.stops.some(st => Math.abs(st.s - s) < 45)) {
        // bazen 2-3 kişilik grup el kaldırır
        const grp = Math.random() < 0.3 ? U.randInt(2, 3) : 1;
        for (let g = 0; g < grp; g++) {
          const q = this.sidePos(s + g * 1.1, dir, U.rand(0.4, 0.9));
          const p = this.add('hail', q.x, q.z, q.fx, q.fz); p.s = s + g * 1.1;
        }
      }
    }
    // dekor yürüyenler
    this.walkT -= dt;
    if (this.walkT <= 0) {
      this.walkT = 0.4;
      let nw = 0; for (const p of this.ps) if (p.kind === 'walk') nw++;
      if (nw < 34) {
        const l = U.pick(W.lanesNear(van)); if (l && l.e.sw > 0) {
          const s = U.rand(1, l.L - 1), p0 = l.at(s), dn = Math.hypot(p0.x - van.x, p0.z - van.z), lat = l.hw + U.rand(0.4, Math.max(0.5, l.e.sw - 0.4)), x = p0.x - p0.dz * lat, z = p0.z + p0.dx * lat;
          if (dn > 35 && dn < 230 && W.bldDist(x, z) > 0.3 && W.roadD(x, z) > 0.2) {
            const p = this.add('walk', x, z, p0.dx, p0.dz); p.l = l; p.ls = s; p.lat = lat; p.wd = Math.random() < 0.5 ? 1 : -1; p.life = U.rand(25, 60); p.sp = U.rand(1.1, 1.5);
          }
        }
      }
    }
    // durumlar
    const door = van.doorPoint(), canBoard = van.stopped() && van.door > 0.95 && !Foot.on;
    let free = van.capacity - van.passengers.length; for (const p of this.ps) if (p.state === 'toVan') free--;
    for (const p of this.ps) {
      if (p.state === 'dayak') { Foot.npc(p, dt); continue; }
      const dd = Math.hypot(p.x - door.x, p.z - door.z);
      if ((p.state === 'wait' || p.state === 'hail') && canBoard && free > 0 && dd < 16 && (!p.nid || p.way === Route.way && !(p.claim > G.time))) { if (p.nid) ON.ev(['w', p.nid]); p.prev = p.state; p.state = 'toVan'; p.setHail(false); free--; }
      if (p.state === 'toVan') {
        if (!canBoard) { p.state = p.prev; if (p.prev === 'hail') p.setHail(true); p.anim(dt, false); continue; }
        if (p.walkTo(door.x, door.z, 1.9, dt) || Math.hypot(p.x - door.x, p.z - door.z) < 0.5) this.board(p, van, trip, proj);
      } else if (p.state === 'leave') {
        p.t += dt; if (p.walkTo(p.tx, p.tz, 1.3, dt) || p.t > 12) p.dead = true;
      } else if (p.state === 'walk') {
        p.life -= dt; p.ls += p.wd * p.sp * dt; const q = p.l.at(p.ls); p.setPos(q.x - q.dz * p.lat, q.z + q.dx * p.lat); p.face(q.dx * p.wd, q.dz * p.wd); p.anim(dt, true); if (p.ls < 1 || p.ls > p.l.L - 1) p.wd *= -1; if (W.bldDist(p.x, p.z) < 0.2) p.dead = true;
        if (p.life < 0 || Math.hypot(p.x - van.x, p.z - van.z) > 260) p.dead = true;
      } else if (p.state === 'hail' || p.state === 'wait') {
        p.anim(dt, false);
        if (p.state === 'hail' && !p.said && dd < 45 && Math.abs(van.vx) > 2) { p.said = true; if (Math.random() < 0.6) G.say(p, U.pick(['Kaptan!', W.trDest() + '?', 'Müsait misin?', W.trDest() + '?', 'Yer var mı abi?'])); }
      }
      // temizlik
      if (p.foreign || p.dead) continue; // baskasinin yolcusunu sahibi yonetir
      if (p.state === 'wait' && p.stopK < trip.idx && dd > 180) p.dead = true;
      if (p.state === 'hail' && p.kind === 'hail' && ((p.s - vs) * dir < -70 || dd > 420)) p.dead = true;
      if (p.state === 'hail' && p.kind === 'walk' && dd > 120) p.dead = true;
    }
    this.ps = this.ps.filter(p => { if (p.dead) { if (p.nid && !p.foreign && !p.took && (p.state === 'wait' || p.state === 'hail')) ON.ev(['d', p.nid]); p.remove(); return false; } return true; });
    // inenler
    if (van.stopped() && van.door > 0.95) {
      this.alT -= dt;
      if (this.alT <= 0) {
        const i = van.passengers.findIndex(q => { const a = (q.dest - vs) * dir; return trip.arrived || (proj.dist < 30 && a < 35 && (a > -70 || q.missed)); });
        if (i >= 0) { const q = van.passengers.splice(i, 1)[0]; this.alight(van, q); this.alT = 0.75; }
      }
    } else this.alT = 0.4;
    // inecek var uyarıları
    for (const q of van.passengers) {
      const a = (q.dest - vs) * dir;
      if (!q.notified && a < 120 && a > 0 && proj.dist < 40) {
        // aynı yerde inecekleri tek uyarıda topla
        const grp = van.passengers.filter(o => !o.notified && Math.abs(o.dest - q.dest) < 40);
        for (const o of grp) o.notified = true;
        const n = grp.length;
        G.toast(q.isStop ? `${q.label} durağında ${n > 1 ? n + ' kişi' : ''} inecek var` : `Müsait bir yerde ${n > 1 ? n + ' kişi' : ''} inecek var!`, 'info');
        G.say(van, q.isStop ? 'Durakta inecek var!' : 'Kaptan müsait bir yerde!');
      }
      if (!q.missed && a < -70 && !trip.arrived) {
        q.missed = true; q.dest = vs + dir * 20; q.label = 'Hemen'; q.isStop = false;
        G.rate(-0.15); G.toast('Kaptan geçtik ya! (puan düştü)', 'bad'); G.say(van, 'Kaptan geçtik!!');
      }
    }
    // kapı açık seyir
    this.doorWarnT -= dt;
    if (van.door > 0.5 && Math.abs(van.vx) > 4.2 && this.doorWarnT <= 0) { this.doorWarnT = 5; G.rate(-0.03); G.toast('Kapı açık gidiyorsun! (F)', 'bad'); }
  }
  board(p, van, trip, proj) {
    p.dead = true; ON.carried++; if (p.nid) { p.took = true; ON.ev(['b', p.nid]); }
    const dir = trip.dir, vs = proj.s, last = trip.stops[trip.stops.length - 1];
    const ahead = trip.stops.filter((st, k) => k > 0 && (st.s - vs) * dir > 70);
    let dest, label, isStop = false;
    if (ahead.length && Math.random() < 0.55) { const st = U.pick(ahead); dest = st.s; label = st.name; isStop = true; }
    else {
      const span = Math.abs(last.s - vs) - 40;
      if (span > 130) { dest = vs + dir * U.rand(110, span); label = 'Müsait bir yerde'; }
      else { dest = last.s; label = last.name; isStop = true; }
    }
    const student = Math.random() < 0.3, fare = student ? FARE_STU : FARE_FULL;
    van.passengers.push({ dest, label, isStop, fare, notified: false, missed: false });
    G.addMoney(fare); trip.fares += fare; trip.carried++;
    Sound.ding();
    G.toast(`${student ? 'Öğrenci' : 'Tam'} +${fare}₺ · ${label}${van.passengers.length > 16 ? ' (ayakta)' : ''}`, 'good');
    if (van.passengers.length === 17) G.say(van, 'Biraz ilerleyin arkadaşlar, arka boş!');
    if (Math.random() < 0.35) G.say(van, U.pick(BOARD_LINES));
  }
  alight(van, q) {
    const d = van.doorPoint(), r = van.right, f = van.fwd;
    const p = this.add('leave', d.x, d.z, r.x, r.z);
    p.tx = d.x + r.x * 5 + f.x * U.rand(-8, 8); p.tz = d.z + r.z * 5 + f.z * U.rand(-8, 8); p.t = 0;
    G.rate(0.02);
    if (Math.random() < 0.3) G.say(p, U.pick(['Sağ ol kaptan', 'Eyvallah', 'Hayırlı işler']));
  }
}
People.FREE = { dir: 1, stops: [], idx: 0, departed: false }; People.NOP = { s: 0, dist: 999 };
