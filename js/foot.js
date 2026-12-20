'use strict';
// ---------------------------------------------------------------------------
// Minibüsten inip yürüme ve kavga: X in/bin, sol tık yumruk, sağ tık tekme.
// Dayak yiyen kimi kaçar kimi karşılık verir; kimse ölmez, yere düşen kalkıp kaçar.
// ---------------------------------------------------------------------------
const Foot = {
  on: false, x: 0, z: 0, y: 0, yaw: 0, cy: 0, cp: 0.12, hp: 100, hitT: 0, cd: 0, down: 0, side: 0, acts: 0, kos: [], me: null, pend: null, wasLock: false,

  key(e) {
    const k = e.code;
    if (k === 'KeyX') { if (this.on) this.enter(); else this.exit(); return true; }
    if (this.on && k === 'KeyF') this.pull();
    return this.on && k !== 'KeyM' && k !== 'F1';
  },
  avatar() {
    const p = new Person(scene), w = pmat(0xf2f2ee), b = pmat(0x1c2a44), g = p.g; g.children[0].material = g.children[1].material = b; g.children[2].material = w; p.armL.material = p.armR.material = w; g.children[4].material = pmat(0x1a1410); g.children[4].scale.set(1, 1, 1);
    while (g.children.length > 7) g.remove(g.children[7]); g.scale.set(1.04, 1.04, 1.04); g.rotation.order = 'YXZ'; return p;
  },
  exit() {
    if (Math.abs(van.vx) > 2.2) { G.toast('İnmek için önce dur', 'info'); return; }
    const f = van.fwd, r = van.right; let ok = null;
    for (const [s, a] of [[-1.75, 1.2], [1.75, 1.2], [0, 4.6], [0, -5]]) { const x = van.x + r.x * s + f.x * a, z = van.z + r.z * s + f.z * a; if (!this.block(x, z)) { ok = [x, z, s]; break; } }
    if (!ok) { G.toast('Burada kapı açılmıyor, biraz ilerle', 'info'); return; }
    this.x = ok[0]; this.z = ok[1]; this.y = terrainH(this.x, this.z) + 0.1; this.yaw = this.cy = van.yaw; this.cp = 0.12; this.hp = 100; this.down = 0; this.cd = 0.3; this.sh = 0; this.cd2 = undefined; this.pend = null; this.on = true;
    if (!this.me) this.me = this.avatar(); this.me.g.visible = true; this.me.g.rotation.x = 0; this.me.setPos(this.x, this.z); van.setInside(false); van.m.driver.visible = false; van.vx = van.vy = van.r = 0; Sound.horn(false); Sound.door(true);
    document.body.classList.add('foot'); this.lock(); G.toast('İndin. Sol tık yumruk, sağ tık tekme, X ile geri bin', 'info');
  },
  enter(force) {
    if (!this.on) return; if (!force) { if (this.down > 0) return; if (this.vanD(this.x, this.z) > 3.2) { G.toast('Binmek için minibüse yaklaş', 'info'); return; } Sound.door(false); }
    this.on = false; this.me.g.visible = false; van.m.driver.visible = true; G.camYaw = van.yaw; document.body.classList.remove('foot'); this.unlock();
    for (const p of people.ps) if (p.state === 'dayak' && p.m === 'fight') this.mode(p, 'flee', 5);
    for (const c of traffic.cars) if (c.empty) this.park(c, 2);
  },
  lock() { const c = $('c'); try { const q = c.requestPointerLock && c.requestPointerLock(); if (q && q.catch) q.catch(() => { }); } catch (e) { } },
  unlock() { this.wasLock = false; if (document.pointerLockElement) document.exitPointerLock(); },

  init() {
    const cv = $('c');
    cv.addEventListener('mousedown', e => { if (!this.on || G.state !== 'drive') return; e.preventDefault(); if (!document.pointerLockElement) this.lock(); if (e.button !== 1) this.attack(e.button === 2); });
    addEventListener('mousemove', e => { if (!this.on || G.state !== 'drive') return; this.cy -= U.clamp(e.movementX, -200, 200) * 0.0026; this.cp = U.clamp(this.cp + U.clamp(e.movementY, -200, 200) * 0.002, -0.35, 0.9); });
    // Esc fareyi serbest bırakır: aynı anda oyunu da durdur
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) this.wasLock = true; else if (this.wasLock) { this.wasLock = false; if (this.on && G.state === 'drive') pause(true); } });
  },

  // ---------- çarpışma ----------
  vanD(x, z) { const f = van.fwd, dx = x - van.x, dz = z - van.z, a = dx * f.x + dz * f.z + 0.3, b = dx * f.z - dz * f.x; return Math.hypot(Math.max(0, Math.abs(a) - 3.65), Math.max(0, Math.abs(b) - 1.02)); },
  block(x, z) { if (terrainH(x, z) < 1) return true; for (const o of W.col.at(x, z)) if (W.hitTest(o, x, z, 0.35)) return true; return false; },
  // kutu içindeyse yandan dışarı iter; çarptıysa true
  box(o, cx, cz, dx, dz, hl, hw) { const ax = o.x - cx, az = o.z - cz, a = ax * dx + az * dz, b = ax * -dz + az * dx, pa = hl + 0.32 - Math.abs(a), pb = hw + 0.32 - Math.abs(b); if (pa <= 0 || pb <= 0) return false; if (pb < pa) { const s = b < 0 ? -pb : pb; o.x += -dz * s; o.z += dx * s; } else { const s = a < 0 ? -pa : pa; o.x += dx * s; o.z += dz * s; } return true; },
  solid(o) { for (let i = 0; i < 2; i++) for (const q of W.col.at(o.x, o.z)) { const h = W.hitTest(q, o.x, o.z, 0.35); if (h) { o.x += h.nx * h.pen; o.z += h.nz * h.pen; } } const f = van.fwd; this.box(o, van.x - f.x * 0.3, van.z - f.z * 0.3, f.x, f.z, 3.65, 1.02); },

  // ---------- araçtan çekip indirme (F) ----------
  // yakında çekilecek biri: minibüsün sürgülü kapısı ya da durmuş bir arabanın şoförü
  target() {
    if (van.passengers.length) { const d = van.doorPoint(); if (Math.hypot(d.x - this.x, d.z - this.z) < 2.6) return { van: true }; }
    let b = null; for (const c of traffic.cars) { if (c.empty || Math.abs(c.x - this.x) > 9 || Math.abs(c.z - this.z) > 9) continue; const ox = this.x - c.x, oz = this.z - c.z, a = Math.max(0, Math.abs(ox * c.dx + oz * c.dz) - c.len / 2), s = Math.max(0, Math.abs(ox * -c.dz + oz * c.dx) - c.t.w / 2), d = Math.hypot(a, s); if (d < 1.5 && (!b || d < b.d)) b = { c, d }; }
    return b;
  },
  pull() {
    if (this.down > 0 || this.cd > 0) return; const t = this.target();
    if (!t) { G.toast(van.passengers.length && this.vanD(this.x, this.z) < 3 ? 'Yolcu indirmek için sağdaki sürgülü kapıya geç' : 'Yakında indirecek kimse yok', 'info'); return; }
    let x, z, dx, dz, say;
    if (t.van) {
      const d = van.doorPoint(), r = van.right; x = d.x; z = d.z; dx = r.x; dz = r.z; van.passengers.pop(); if (!van.doorTarget) { van.doorTarget = 1; Sound.door(true); }
      say = ['Kaptan ne yapıyorsun!', 'Paramı verdim ben!', 'Bırak kolumu be!', 'İnmiyorum lan!']; G.toast('Yolcuyu indirdin', 'info');
    } else {
      const c = t.c; if (c.v > 1.5) { G.toast('Araba gidiyor, önüne geçip durdur', 'info'); return; }
      // şoför kapısı solda; kapalıysa sağdan
      for (const s of [1, -1]) { dx = c.dz * s; dz = -c.dx * s; x = c.x + dx * (c.t.w / 2 + 0.55) + c.dx * 0.3; z = c.z + dz * (c.t.w / 2 + 0.55) + c.dz * 0.3; if (!this.block(x, z) && this.vanD(x, z) > 0.3) break; }
      this.park(c, 45); Sound.thump(150, 0.1, 0.3); say = ['Ne yapıyorsun lan!', 'Arabamı bırak!', 'Manyak mısın sen!', 'Çek elini kapımdan!']; G.toast('Şoförü indirdin', 'info');
    }
    this.cd = 0.5; this.yaw = this.cy = Math.atan2(x - this.x, z - this.z); this.me.act = { k: 1, t: 0, d: 0.4 };
    const p = people.add('wait', x, z, -dx, -dz, {}); this.hurt(p, dx, dz, 0, true); p.brave = Math.random() < (t.van ? 0.4 : 0.65); G.say(p, U.pick(say));
    // bazen içeriden biri de arkadaşını korumaya iner
    if (t.van && van.passengers.length && Math.random() < 0.25) { van.passengers.pop(); const q = people.add('wait', x + van.fwd.x * 0.7, z + van.fwd.z * 0.7, dx, dz, {}); this.hurt(q, dx, dz, 0, true); q.brave = true; G.say(q, 'Bırak adamı, gel bana!'); }
  },
  // boş kalan araba yerinde bekler; kaptan minibüse binince yoluna gider
  park(c, sec) { c.empty = sec > 5; c.hit = sec; if (ON.follow) ON.ev(['o', traffic.cars.indexOf(c), sec]); },

  // ---------- oyuncu ----------
  attack(kick) {
    if (!this.on || this.cd > 0 || this.down > 0) return; this.side ^= 1; this.acts = (this.acts + 1) % 1000; this.cd = kick ? 0.7 : 0.36; this.me.act = { k: kick ? 2 : this.side, t: 0, d: kick ? 0.45 : 0.3 }; this.kick = kick;
    this.yaw = this.cy; this.pend = { t: kick ? 0.16 : 0.1, kick }; Sound.noiseHit(0.13, 0.06, 1300, 600);
  },
  strike(kick) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), R = kick ? 1.85 : 1.6; let b = null;
    for (const p of people.ps) { if (p.dead || p.state === 'toVan' || p.state === 'dayak' && p.m === 'down') continue; const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz); if (d < R && (d < 0.4 || (dx * s + dz * c) / d > 0.45) && (!b || d < b.d)) b = { p, d }; }
    if (b) { this.punch(); this.hurt(b.p, s, c, kick ? 2 : 1, true); return; }
    for (const q of traffic.cars) { const o = { x: this.x + s * 0.9, z: this.z + c * 0.9 }; if (Math.abs(q.x - o.x) < 8 && Math.abs(q.z - o.z) < 8 && this.box(o, q.x, q.z, q.dx, q.dz, q.len / 2, q.t.w / 2)) { Sound.thump(160, 0.12, 0.3); G.aiHonk(q, U.pick(['Arabaya vurma lan!', 'Manyak mısın be!', 'Boyayı çizdin!'])); return; } }
  },
  punch() { if (!Sound.ctx) return; Sound.thump(U.rand(95, 130), 0.14, 0.5); Sound.noiseHit(0.07, 0.3, U.rand(700, 1100), null, null, 0.8); },
  damage(v, fx, fz) {
    if (this.down > 0) return; this.hp -= v; this.hitT = 5; const f = $('flashfx'); f.style.transition = 'none'; f.style.background = '#c01818'; f.style.opacity = 0.35; setTimeout(() => { f.style.transition = 'opacity .4s'; f.style.opacity = 0; setTimeout(() => { f.style.background = ''; }, 450); }, 40);
    const o = { x: this.x + fx * 0.25, z: this.z + fz * 0.25 }; this.solid(o); this.x = o.x; this.z = o.z; if (this.hp <= 0) { this.hp = 0; this.down = 3.2; this.pend = null; }
  },
  ko() { // dayağı yiyen kaptan
    this.down = 0; this.enter(true); G.addMoney(-150); G.toast('Dayağı yedin! Hastane masrafı −150₺', 'bad');
  },
  update(dt) {
    if (!this.on) return; const m = this.me, P = G.keys; this.cd -= dt; this.cy += ((P.KeyQ ? 1 : 0) - (P.KeyE ? 1 : 0)) * 2.4 * dt; van.vx = van.vy = van.r = 0;
    if ((this.hitT -= dt) < 0) this.hp = Math.min(100, this.hp + dt * 7);
    if (this.down > 0) { this.down -= dt; m.g.rotation.x = U.lerp(m.g.rotation.x, -1.5, 1 - Math.exp(-dt * 9)); m.g.position.y = this.y + 0.12; if (this.down <= 0) this.ko(); return; }
    m.g.rotation.x = 0; const u = (P.KeyW || P.ArrowUp ? 1 : 0) - (P.KeyS || P.ArrowDown ? 1 : 0), r = (P.KeyD || P.ArrowRight ? 1 : 0) - (P.KeyA || P.ArrowLeft ? 1 : 0), L = Math.hypot(u, r), run = P.ShiftLeft || P.ShiftRight, s = Math.sin(this.cy), c = Math.cos(this.cy);
    if (L) {
      const dx = (s * u - c * r) / L, dz = (c * u + s * r) / L, v = (run ? 6 : 3) * (m.act ? 0.35 : 1), o = { x: this.x + dx * v * dt, z: this.z + dz * v * dt }; if (!m.act) this.yaw += U.angDiff(this.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * 14));
      if (terrainH(o.x, o.z) > 1 && Math.hypot(o.x - van.x, o.z - van.z) < 200) { this.x = o.x; this.z = o.z; } else if (!(this.farT > G.time)) { this.farT = G.time + 4; G.toast(terrainH(o.x, o.z) > 1 ? 'Minibüsten çok uzaklaştın' : 'Deniz soğuk, girme', 'info'); }
    }
    this.solid(this); if (!(this.x === this.x)) { this.enter(true); return; }
    for (const q of traffic.cars) if (Math.abs(q.x - this.x) < 9 && Math.abs(q.z - this.z) < 9 && this.box(this, q.x, q.z, q.dx, q.dz, q.len / 2, q.t.w / 2) && q.v > 3) { this.punch(); this.damage(q.v * 6, q.dx, q.dz); G.aiHonk(q, 'Önüne baksana!'); q.hit = 1.5; }
    const ty = terrainH(this.x, this.z) + (W.roadD(this.x, this.z) > 0 ? 0.16 : 0.04); this.y = U.lerp(this.y, ty, 1 - Math.exp(-dt * 18));
    m.x = this.x; m.z = this.z; m.g.position.set(this.x, this.y, this.z); m.g.rotation.y = this.yaw; m.anim(dt * (run ? 1.7 : 1.25), L > 0); this.pose(m, dt);
    if (this.pend && (this.pend.t -= dt) <= 0) { const k = this.pend.kick; this.pend = null; this.strike(k); }
  },
  // yumruk/tekme duruşu (NPC, oyuncu ve online arkadaşlar ortak)
  pose(p, dt) {
    const a = p.act; if (!a) { p.armL.rotation.z = p.armR.rotation.z = 0; return; } a.t += dt; const k = Math.sin(Math.min(1, a.t / a.d) * Math.PI);
    if (a.k === 2) { p.legR.rotation.x = -1.35 * k; p.armL.rotation.x = p.armR.rotation.x = -0.5 * k; } else { const A = a.k ? p.armR : p.armL, B = a.k ? p.armL : p.armR; A.rotation.x = -1.65 * k; A.rotation.z = (a.k ? 0.25 : -0.25) * k; B.rotation.x = -0.9 * k; }
    if (a.t >= a.d) p.act = null;
  },

  // ---------- dövülenler ----------
  mode(p, m, t) { p.m = m; p.mt = t; },
  hurt(p, dx, dz, dmg, mine, hp) {
    if (p.state !== 'dayak') {
      p.state = 'dayak'; p.setHail(false); p.hp = U.randInt(2, 4); p.brave = Math.random() < 0.45; p.acd = 0.6; p.g.rotation.order = 'YXZ'; p.hid = p.nid; p.nid = undefined; p.foreign = false; if (mine) { G.rate(-0.04); this.crowd(p); }
    }
    if (hp !== undefined) p.hp = hp + dmg; p.hp -= dmg; if (mine && p.hid) ON.ev(['v', p.hid, +dx.toFixed(2), +dz.toFixed(2), dmg, p.hp]); p.kx = dx; p.kz = dz; p.face(-dx, -dz); p.act = null;
    if (p.hp <= 0) {
      this.mode(p, 'down', U.rand(4, 7)); p.brave = false; if (!mine) return; G.rate(-0.05); G.save.dayak = (G.save.dayak || 0) + 1; G.toast(`Yere serdin! (${G.save.dayak})`, 'info');
      this.kos = this.kos.filter(t => G.time - t < 60); this.kos.push(G.time); if (this.kos.length >= 4) { this.kos = []; fine(400, 'Polis: kavga cezası'); }
    } else { this.mode(p, 'stun', 0.4); if (dmg && Math.random() < 0.6) G.say(p, p.brave ? U.pick(['Lan sen kime vuruyorsun!', 'Gel buraya kaptan!', 'Şimdi görürsün!']) : U.pick(['Ahh! Ne yaptım ben?', 'Dur abi dur!', 'İmdat!'])); }
  },
  // etraftakiler: kimi kaçar, en çok iki kişi araya girer
  crowd(v) {
    let f = 0; for (const p of people.ps) if (p.state === 'dayak' && p.m === 'fight') f++;
    for (const p of people.ps) {
      if (p === v || !['walk', 'wait', 'hail', 'leave'].includes(p.state) || Math.hypot(p.x - v.x, p.z - v.z) > 11) continue; const r = Math.random();
      if (r < 0.12 && f < 2 && !p.nid) { f++; p.state = 'dayak'; p.hp = U.randInt(2, 4); p.brave = true; p.acd = 0.8; p.g.rotation.order = 'YXZ'; p.setHail(false); this.mode(p, 'fight', 18); G.say(p, U.pick(['Ayıp ayıp, bırak adamı!', 'Ne oluyor lan orada!'])); }
      else if (r < 0.3) G.say(p, U.pick(['Polis çağırın!', 'Kaptan delirdi!', 'Yapma kaptan!']));
    }
  },
  npc(p, dt) {
    p.mt -= dt; const dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz) || 1;
    const go = (x, z, v) => { const o = { x: p.x + x * v * dt, z: p.z + z * v * dt }; this.solid(o); p.setPos(o.x, o.z); };
    if (p.m === 'stun') { go(p.kx, p.kz, 1.6 * Math.max(0, p.mt / 0.4)); p.anim(dt, false); p.g.rotation.x = -0.3 * Math.max(0, p.mt / 0.4); if (p.mt <= 0) this.mode(p, p.brave && this.on ? 'fight' : 'flee', p.brave ? 18 : 12); return; }
    if (p.m === 'down') { const t = p.mt > 0.7 ? -1.5 : -1.5 * Math.max(0, p.mt / 0.7); if (p.g.rotation.x > -1.2 && p.mt > 0.7) go(p.kx, p.kz, 1.8); p.anim(dt, false); p.g.rotation.x = U.lerp(p.g.rotation.x, t, 1 - Math.exp(-dt * 10)); p.g.position.y = terrainH(p.x, p.z) + 0.16 + 0.12 * Math.min(1, -p.g.rotation.x); if (p.mt <= 0) { p.hp = 1; this.mode(p, 'flee', 12); if (Math.random() < 0.6) G.say(p, U.pick(['Tamam abi tamam!', 'Şikayet edeceğim seni!', 'Ahh belim!'])); } return; }
    p.g.rotation.x = 0;
    if (p.m === 'fight') {
      if (!this.on || p.mt <= 0 || d > 30) { this.mode(p, 'flee', 10); return; } p.acd -= dt; p.face(dx, dz);
      if (d > 1.15) { go(dx / d, dz / d, 3.2); p.anim(dt * 1.3, true); } else { if (d < 0.85) { const q = d < 0.05 ? p.id0 = p.id0 || Math.random() * 6.28 : Math.atan2(-dx, -dz); go(Math.sin(q), Math.cos(q), 2.5); } p.anim(dt, false); }
      if (p.sw !== undefined) { p.sw -= dt; if (p.sw <= 0) { p.sw = undefined; if (d < 1.6 && this.down <= 0) { this.punch(); this.damage(U.rand(6, 11), -dx / d, -dz / d); if (this.down > 0) G.say(p, U.pick(['Al sana!', 'Bir daha yapma kaptan!'])); } } }
      else if (d < 1.35 && p.acd <= 0 && this.down <= 0) { p.acd = U.rand(0.9, 1.6); p.act = { k: U.randInt(0, 1), t: 0, d: 0.42 }; p.sw = 0.2; }
      this.pose(p, dt); return;
    }
    // kaçış: kaptandan uzağa, önü kapalıysa yana dön
    if (p.fa === undefined) p.fa = Math.atan2(-dx, -dz); if (d > 1) p.fa += U.angDiff(p.fa, Math.atan2(-dx, -dz)) * Math.min(1, dt * 0.6);
    if (W.bldDist(p.x + Math.sin(p.fa) * 1.6, p.z + Math.cos(p.fa) * 1.6) < 0.5) p.fa += dt * 5; const s = Math.sin(p.fa), c = Math.cos(p.fa); go(s, c, 4.4); p.face(s, c); p.anim(dt * 1.6, true); p.armL.rotation.z = p.armR.rotation.z = 0;
    if (d > 70 || p.mt < -6 || (p.mt <= 0 && d > 25) || terrainH(p.x, p.z) < 1) p.dead = true;
  },

  // ---------- kamera ----------
  cam(dt) {
    if (G.viewOff) { G.viewOff = false; camera.clearViewOffset(); }
    const s = Math.sin(this.cy), c = Math.cos(this.cy), cp = Math.cos(this.cp), so = this.sh = U.lerp(this.sh || 0, this.vanD(this.x - c * 0.65, this.z + s * 0.65) < 0.5 ? -0.5 : 0.65, 1 - Math.exp(-dt * 8)), hx = this.x - c * so, hz = this.z + s * so, hy = this.y + 1.7; let d = 4;
    for (let q = 0.5; q <= 4; q += 0.3) if (W.bldDist(hx - s * cp * q, hz - c * cp * q) < 0.3 || hy + Math.sin(this.cp) * q < van.y + 3.1 && this.vanD(hx - s * cp * q, hz - c * cp * q) < 0.25) { d = Math.max(0.5, q - 0.3); break; }
    this.cd2 = this.cd2 === undefined || d < this.cd2 ? d : U.lerp(this.cd2, d, 1 - Math.exp(-dt * 5)); d = this.cd2; const px = hx - s * cp * d, pz = hz - c * cp * d;
    camera.position.set(px, Math.max(hy + Math.sin(this.cp) * d, terrainH(px, pz) + 0.35), pz); camera.lookAt(hx + s * 4 * cp, hy - Math.sin(this.cp) * 4, hz + c * 4 * cp); if (camera.fov !== 62) { camera.fov = 62; camera.updateProjectionMatrix(); }
  },
  hud() { $('hpBar').firstElementChild.style.width = this.hp + '%'; const t = this.down > 0 ? null : this.target(); $('fHint').textContent = !t ? '' : t.van ? `F: yolcuyu indir (${van.passengers.length} kişi içeride)` : 'F: şoförü indir'; },
  obst() { return { x: this.x, z: this.z, dx: Math.sin(this.yaw), dz: Math.cos(this.yaw), v: 0, len: 0.8, player: true, id: -9 }; },

  // ---------- online: arkadaşın yaya hâli ----------
  st() { return this.on ? [1, +this.x.toFixed(2), +this.z.toFixed(2), +this.yaw.toFixed(2), this.acts, this.kick ? 1 : 0, this.down > 0 ? 1 : 0] : [0, 0, 0, 0, 0, 0, 0]; },
  peer(p, dt) {
    const s = p.s, on = s.length >= 18 && s[11] === 1; p.van.m.driver.visible = !on; if (!on) { if (p.av) p.av.g.visible = false; p.foot = false; return; }
    const a = p.av || (p.av = this.avatar()), first = !p.foot; p.foot = true; a.g.visible = true; if (first || Math.hypot(a.x - s[12], a.z - s[13]) > 8) { a.setPos(s[12], s[13]); p.acts = s[15]; }
    const k = 1 - Math.exp(-dt * 9), ox = a.x, oz = a.z; a.setPos(U.lerp(a.x, s[12], k), U.lerp(a.z, s[13], k)); if (W.roadD(a.x, a.z) <= 0) a.g.position.y -= 0.12; a.g.rotation.y += U.angDiff(a.g.rotation.y, s[14]) * k; const v = Math.hypot(a.x - ox, a.z - oz) / Math.max(dt, 1e-3);
    if (s[15] !== p.acts) { p.acts = s[15]; a.act = { k: s[16] ? 2 : s[15] & 1, t: 0, d: s[16] ? 0.45 : 0.3 }; } a.anim(dt * (v > 4 ? 1.7 : 1.25), v > 0.5); this.pose(a, dt); a.g.rotation.x = U.lerp(a.g.rotation.x, s[17] ? -1.5 : 0, k);
  }
};
