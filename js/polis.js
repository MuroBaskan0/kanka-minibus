'use strict';
// ---------------------------------------------------------------------------
// Polis kovalamacası: çevirmeden kaçınca ekip otoları peşe düşer.
// Ekipler minibüsün geçtiği izi sürer (böylece hep yolda kalırlar); durursan yakalanırsın,
// görüşten çıkıp uzak kalırsan izini kaybettirirsin. Online: herkes kendi peşindeki ekipleri odaya bildirir.
// ---------------------------------------------------------------------------
const Kova = {
  on: false, cars: [], tr: [], S: 0, ph: '', sndT: 0,
  // ---------- iz ----------
  iz() {
    const T = this.tr, b = T[T.length - 1]; if (!b) { T.push({ x: van.x, z: van.z, s: this.S }); return; }
    const d = Math.hypot(van.x - b.x, van.z - b.z); if (d < 1.2) return;
    if (d > 25) { if (this.on) this.clear(); T.length = 0; T.push({ x: van.x, z: van.z, s: this.S }); return; } // ışınlanma, çekici
    this.S += d; T.push({ x: van.x, z: van.z, s: this.S }); while (T.length > 2 && T[1].s < this.S - 320) T.shift();
  },
  at(s) {
    const T = this.tr, n = T.length; if (s <= T[0].s || n < 2) return T[0]; if (s >= this.S) return T[n - 1]; let a = 0, b = n - 1; while (b - a > 1) { const m = a + b >> 1; if (T[m].s <= s) a = m; else b = m; }
    const p = T[a], q = T[b], t = (s - p.s) / (q.s - p.s || 1); return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t };
  },
  dir(s) { const a = this.at(s - 1.5), b = this.at(s + 1.5), x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z); return l > 0.1 ? { x: x / l, z: z / l } : { x: van.fwd.x, z: van.fwd.z }; },
  // arada bina var mı
  goruyor(x, z) { const dx = van.x - x, dz = van.z - z, d = Math.hypot(dx, dz); if (d > 130) return false; for (let k = 8; k < d - 5; k += 5) if (W.bldDist(x + dx * k / d, z + dz * k / d) < -0.2) return false; return true; },

  // ---------- başla / bitir ----------
  // q: çevirmedeki ekip otosunun yeri (yoksa arkadan gelir); L: çevirmede yazılacak cezalar
  start(q, L) {
    if (this.on) return; if (!this.tr.length) this.iz(); this.on = true; this.t = 0; this.kacT = 0; this.yakT = 0; this.L = L || []; this.gor = true; this.d = 20; this.yayT = 0; this.sesT = 4; this.hak = 0; this.bas = q || null; this.yeni = q ? 2 : 0.5; this.st = 'kov'; this.n = 0;
    G.toast('Polis peşine düştü!', 'bad'); if (van.passengers.length) G.say(van, U.pick(['Kaptan ne yapıyorsun?!', 'Durdur şunu, ineceğim!', 'Bas kaptan bas!']), 3);
  },
  ekle(q) {
    const g = Cev.ekip(), m = g.m, c = { m, g: g.g, v: 0, off: 0, offT: 0, i: this.cars.length, spin: 0, tak: 0, takT: 0, hata: 0, kaza: 0, acc: 0 };
    if (q) { let b = this.tr[0], bd = 1e9; for (const p of this.tr) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < bd) { bd = d; b = p; } } c.u = b.s; const d = this.dir(c.u); c.off = (q.x - b.x) * -d.z + (q.z - b.z) * d.x; c.off = U.clamp(c.off, -6, 6); }
    else c.v = U.clamp(van.vx, 0, 16), c.u = Math.max(this.tr[0].s, this.S - (this.cars.length ? 95 : 70));
    const p = this.yer(c); c.x = p.x; c.z = p.z; const d = this.dir(c.u); c.yaw = Math.atan2(d.x, d.z); c.gx = c.x - d.x * 1.4; c.gz = c.z - d.z * 1.4; scene.add(c.g); this.cars.push(c); this.n++; this.sync(c, 0); return c;
  },
  yer(c) { const p = this.at(c.u), d = this.dir(c.u); return { x: p.x - d.z * c.off, z: p.z + d.x * c.off }; },
  clear() { for (const c of this.cars) scene.remove(c.g); this.cars.length = 0; if (this.p) { this.p.remove(); this.p = null; } if (this.on) Cev.t = U.rand(200, 330); this.on = false; this.bar(null); this.yolla(true); },
  tamam(yaz) { this.on = false; this.bar(null); Cev.t = U.rand(200, 330); this.git = 0; if (yaz) G.toast(yaz, 'good'); },

  // ---------- her kare ----------
  update(dt) {
    this.iz(); if (!this.on && !this.cars.length) return; this.t += dt; this.isik();
    if (!this.on) { // iş bitti: ekipler gözden uzaklaşınca kalksın
      this.git += dt; for (const c of this.cars) { c.v = Math.max(0, c.v - 6 * dt); c.u = Math.min(c.u + c.v * dt, this.S - 8); this.sur(c, dt); } if (this.p) this.p.walkTo(this.px.x, this.px.z, 1.8, dt); if (this.cars.every(c => Math.hypot(c.x - van.x, c.z - van.z) > 90) || this.git > 60) this.clear(); else this.yolla(); return;
    }
    if (this.st === 'kov') this.kov(dt); else this.yak(dt); if (this.on) this.yolla();
  },
  isik() { const M = Cev.mats(), t = G.time % 0.8, k = 1 + DAY.night * 2; M.red.emissiveIntensity = t < 0.09 || t > 0.16 && t < 0.25 ? 5 * k : 0.2; M.blue.emissiveIntensity = t > 0.4 && t < 0.49 || t > 0.56 && t < 0.65 ? 6 * k : 0.2; },
  kov(dt) {
    // ekip katılması: ilki hemen, sonra takviye
    this.yeni -= dt; if (this.yeni <= 0) {
      const q = this.bas, d = q ? Math.hypot(q.x - van.x, q.z - van.z) : 99;
      if (!this.n && q && d < 15 && this.t < 8) this.yeni = 0.2; else if (this.n < 3) { this.ekle(q); this.bas = null; if (q) Cev.ekipGitti(); this.yeni = this.n === 1 ? 22 : 30; if (this.n > 1) G.toast(`Takviye geldi: ${this.n} ekip peşinde`, 'bad'); }
    }
    let dm = 1e9, gor = false; this.lt = (this.lt || 0) - dt; const bak = this.lt <= 0; if (bak) this.lt = 0.25;
    for (const c of this.cars) { if (c.kaza) { c.v = Math.max(0, c.v - 9 * dt); this.sur(c, dt); continue; } this.ai(c, dt); c.d = Math.hypot(c.x - van.x, c.z - van.z); if (bak) c.gor = this.goruyor(c.x, c.z); if (c.gor) gor = true; dm = Math.min(dm, c.d); }
    if (!this.cars.length) { this.bar('Polis peşine düşüyor', 0, 'kac'); if (this.bas && this.t > 25) this.tamam(); return; }
    if (bak) this.gor = gor; this.d = dm;
    // izini kaybettir: gözden çıkıp uzak kal
    const uzak = dm > 115 || !this.gor && dm > 55; this.kacT = U.clamp(this.kacT + (uzak ? dt : -dt * 2), 0, 12);
    if (this.kacT >= 12) { G.rate(-0.1); this.tamam('Polisi atlattın! Ceza yok'); if (van.passengers.length) G.say(van, U.pick(['Helal olsun kaptan!', 'Bir daha sana binmem!', 'Film gibiydi be!']), 3); return; }
    // yakalanma: yanında ekip varken dur
    const yav = Math.abs(van.vx) < 1.3 && dm < 15; this.yakT = Math.max(0, this.yakT + (yav ? dt : -dt * 1.5)); if (this.yakT >= 2.6) { this.yakala(); return; }
    this.yayT -= dt; if (this.yayT <= 0 && !ON.follow) { this.yayT = 0.6; this.yolAc(); }
    this.sesT -= dt; if (this.sesT <= 0) { this.sesT = U.rand(7, 13); const c = this.cars.find(q => !q.kaza && q.d < 60); if (c) G.say(this.ag(c), U.pick(['Minibüs, sağa çek!', 'Durun, polis!', 'Kaptan kenara yanaş!', 'Kaçma kaptan, plakan belli!']), 3); else if (van.passengers.length) G.say(van, U.pick(['Kaptan yavaş, düşeceğiz!', 'Hâlâ arkadalar!', 'Ara sokağa gir kaptan!'])); }
    if (this.yakT > 0.3) this.bar('Yakalanıyorsun, gaza bas!', this.yakT / 2.6, 'yak'); else if (uzak) this.bar('İzini kaybettiriyorsun', this.kacT / 12, 'kac'); else this.bar(`Polis peşinde · ${Math.round(dm / 5) * 5} m`, this.kacT / 12, 'kac');
  },
  ag(c) { return { get x() { return c.x; }, get z() { return c.z; }, g: c.g }; },
  // önlerindeki ve minibüsün önündeki araçlar sirene yol verir
  yolAc() { for (const v of [van, ...this.cars.filter(c => !c.kaza).map(c => ({ x: c.x, z: c.z, fwd: { x: Math.sin(c.yaw), z: Math.cos(c.yaw) }, right: { x: -Math.cos(c.yaw), z: Math.sin(c.yaw) } }))]) for (const { c } of traffic.ahead(v, 45).slice(0, 3)) { c.waitDelay = 0; if (!(c.yieldT > 0) && !(c.laneDelay > 0)) traffic.pullOver(c, true); } },
  ai(c, dt) {
    const gap = this.S - c.u, sir = this.cars.filter(q => !q.kaza).indexOf(c), V = Math.max(0, van.vx), want = (sir === 0 && c.offT ? 1 : 8.5) + sir * 8.5;
    // viraj hızı: 25 m ilerisine kadar dönüşe bak
    let vk = 99; for (let k = 3; k < 27 && k < gap; k += 4) { const a = this.dir(c.u + k), b = this.dir(c.u + k + 5), s = Math.abs(a.x * b.z - a.z * b.x), back = a.x * b.x + a.z * b.z < 0, kr = (back ? 2 - s : s) / 5; if (kr > 0.015) vk = Math.min(vk, Math.sqrt(5.2 / kr + 5 * Math.max(0, k - 3))); }
    if (vk < 9 && !c.vir) { c.vir = true; if (Math.random() < 0.3) c.hata = 1.4; } else if (vk > 14) c.vir = false; // bazen dönüşü geniş alır
    c.hata = Math.max(0, c.hata - dt); let vm = Math.min(this.gor ? 23 + this.n * 1.5 : 19, Math.max(vk, 4)); if (c.hata > 0) vm = Math.min(vm, 4.5);
    let vt = U.clamp(V + (gap - want) * 0.55, 0, vm); if (c.d < 8.5 && !c.offT) vt = Math.min(vt, V); if (gap < want * 0.6) vt = Math.min(vt, V * 0.8);
    // önündeki araç: yanından geç, olmuyorsa yavaşla; uzun sürerse aradan sıyrıl
    const f = { x: Math.sin(c.yaw), z: Math.cos(c.yaw) }; let engel = null, ed = 1e9; for (const o of [...traffic.cars, ...this.cars.filter(q => q.kaza)]) { const x = o.x - c.x, z = o.z - c.z; if (Math.abs(x) > 30 || Math.abs(z) > 30) continue; const a = x * f.x + z * f.z - (o.len || 4.6) / 2 - 2.3, l = x * -f.z + z * f.x; if (a > -4 && a < 4 + c.v * 1.2 && Math.abs(l) < 2.1 && a < ed) { ed = a; engel = o; c.el = l; } }
    for (const o of this.cars) if (o !== c && !o.kaza && o.u > c.u) { const x = o.x - c.x, z = o.z - c.z, a = x * f.x + z * f.z, l = x * -f.z + z * f.x; if (a > 0 && a < 4 + c.v * 0.5 && Math.abs(l) < 1.8) vt = Math.min(vt, o.v * 0.8); }
    const bos = (o, k) => { const p = this.at(c.u + k), d = this.dir(c.u + k), x = p.x - d.z * o, z = p.z + d.x * o; if (W.roadD(x, z) > -0.95) return false; for (const q of traffic.cars) if (q !== engel && Math.abs(q.x - x) < 7 && Math.abs(q.z - z) < 7 && Math.hypot(q.x - x, q.z - z) < 4.2) return false; return true; };
    c.kt = (c.kt || 0) - dt; if (c.kt <= 0) {
      c.kt = 0.35; let o = 0;
      if (engel) { for (const s of [c.off - 2.2, c.off + 2.2, -2.2, 2.2]) if (Math.abs(s) < 5 && Math.abs(s - c.off - c.el) > 1.9 && bos(s, 4) && bos(s, 9)) { o = s; break; } }
      else if (sir === 0 && V > 4 && gap < 20) { const s0 = c.offT || (c.i % 2 ? 2.35 : -2.35); for (const s of [s0, -s0]) if (Math.abs(s) > 2 && bos(U.clamp(s, -2.35, 2.35), 2) && bos(U.clamp(s, -2.35, 2.35), 8)) { o = U.clamp(s, -2.35, 2.35); break; } } // minibüsün yanına çık
      c.offT = o;
    }
    if (engel) { c.tak += dt; if (c.tak < 1.6) vt = Math.min(vt, Math.max(0, engel.v + (ed - 1) * 1.2)); } else c.tak = Math.max(0, c.tak - dt * 2);
    const a = U.clamp((vt - c.v) * 2.5, -8, c.v < 12 ? 4.2 : 2.6); c.acc = a; c.v = Math.max(0, c.v + a * dt);
    const m = Math.min(0.4 + c.v * 0.28, 2.6) * dt; c.off += U.clamp(c.offT - c.off, -m, m); c.u = Math.min(c.u + c.v * dt, this.S + 0.5);
    // yandan sıkıştırma
    if (c.offT && Math.abs(c.off - c.offT) < 0.3 && gap < 5 && V > 6) { c.sik = (c.sik || 0) + dt; if (c.sik > 4) { c.sik = 0; const s = Math.sign(c.off); if (bos(c.off, 3)) { van.vy += s * 0.9; if (Sound.ctx) Sound.thump(120, 0.2, 0.4); if (van.passengers.length) G.say(van, U.pick(['Ayy çarptılar!', 'Sıkıştırıyorlar kaptan!'])); } } } else c.sik = 0;
    this.sur(c, dt);
  },
  // çekici izi: arka aks burnun peşinden gelir, yön hiç zıplamaz
  sur(c, dt) {
    const p = c.kaza ? c : this.yer(c); c.x = p.x; c.z = p.z; const dx = c.x - c.gx, dz = c.z - c.gz, l = Math.hypot(dx, dz); if (l > 0.05) { c.yaw = Math.atan2(dx / l, dz / l); } c.gx = c.x - Math.sin(c.yaw) * 1.4; c.gz = c.z - Math.cos(c.yaw) * 1.4; this.sync(c, dt);
  },
  sync(c, dt) {
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), a = terrainH(c.x + s * 1.8, c.z + k * 1.8), b = terrainH(c.x - s * 1.8, c.z - k * 1.8); c.y = (a + b) / 2 + 0.03; c.g.rotation.order = 'YXZ'; c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(-Math.atan2(a - b, 3.6), c.yaw, 0);
    if (dt > 0) { const w = U.angDiff(c.py === undefined ? c.yaw : c.py, c.yaw) / dt, q = 1 - Math.exp(-dt * 6), B = c.m.body.rotation; B.x = U.lerp(B.x, U.clamp(-c.acc * 0.009, -0.03, 0.05), q); B.z = U.lerp(B.z, U.clamp(w * c.v * 0.012, -0.06, 0.06), q); c.spin += c.v / c.m.wr * dt; c.m.axF.rotation.x = c.m.axR.rotation.x = c.spin; } c.py = c.yaw; const br = c.acc < -1 || c.v < 0.3; if (br !== c.br) { c.br = br; for (const t of c.m.tails) t.material = br ? CM.tailOn : CM.tailOff; }
  },

  // ---------- yakalandın ----------
  yakala() {
    this.st = 'yak'; this.t0 = G.clock; this.w = 2.4; this.yt = 0; const c = this.cars.filter(q => !q.kaza).sort((a, b) => a.d - b.d)[0], s = Math.sin(c.yaw), k = Math.cos(c.yaw), x = c.x + k * 1.3, z = c.z - s * 1.3, p = this.p || (this.p = Cev.cop()); this.px = { x, z }; p.setPos(x, z);
    const f = van.fwd, r = van.right, at = (a, b) => ({ x: van.x + f.x * a + r.x * b, z: van.z + f.z * a + r.z * b }), la = (x - van.x) * r.x + (z - van.z) * r.z; this.yol = la > 0 ? [at(-4.6, 1.6), at(-4.6, -1.7), at(1.15, -1.65)] : [at(1.15, -1.65)]; G.say(p, 'Kontağı kapat kaptan!', 3); G.toast('Yakalandın! Memur geliyor', 'bad'); if (Sound.ctx) Sound.duduk();
  },
  yak(dt) {
    const p = this.p, f = van.fwd, r = van.right; this.yt += dt; for (const c of this.cars) { c.v = Math.max(0, c.v - 8 * dt); if (c.v) c.u += c.v * dt; c.acc = -2; this.sur(c, dt); }
    if (Math.abs(van.vx) > 1.6) { this.st = 'kov'; this.yakT = 0; this.kacT = 0; this.hak++; this.cezaArt = (this.cezaArt || 0) + 500; p.remove(); this.p = null; this.shift(); G.toast('Yine kaçtın! Ceza büyüyor', 'bad'); return; }
    this.bar('Memur geliyor, bekle', 1, 'yak');
    if (this.yol.length) { if (p.walkTo(this.yol[0].x, this.yol[0].z, 3, dt) || this.yt > 14) this.yol.shift(); if (!this.yol.length) { p.setPos(van.x + f.x * 1.15 - r.x * 1.65, van.z + f.z * 1.15 - r.z * 1.65); p.face(r.x, r.z); p.anim(dt, false); G.say(p, U.pick(['Nereye kaçıyorsun kaptan?!', 'Film mi çeviriyoruz kaptan?']), 3); } return; }
    this.w -= dt; p.armL.rotation.x = p.armR.rotation.x = -1.15; if (this.w > 0) return; p.armL.rotation.x = p.armR.rotation.x = 0;
    for (const q of this.L) G.toast(`${q[0]}: ${q[1]}₺`, 'info'); const top = 1000 + this.n * 500 + (this.cezaArt || 0) + this.L.reduce((a, q) => a + q[1], 0); this.cezaArt = 0; fine(top, 'Polisten kaçma'); G.rate(-0.35); G.say(p, 'Cezan hayırlı olsun, bir daha yapma!', 3.5); this.shift(); this.tamam();
  },
  // memur beklenirken geçen süre yolcu saatine yazılmasın
  shift() { const t = G.trip, d = G.clock - this.t0; if (t) for (let i = t.idx; i < t.planned.length; i++) t.planned[i] += d; },

  // ---------- çarpışma, trafik, harita, yazı ----------
  collide(v) {
    let imp = 0; const f = v.fwd; for (const c of this.cars) {
      if (Math.abs(c.x - v.x) > 9 || Math.abs(c.z - v.z) > 9) continue; const s = Math.sin(c.yaw), k = Math.cos(c.yaw);
      for (const o of [-1.35, 0, 1.35]) for (const q of [-2.9, -1, 0.9, 2.3]) { const dx = v.x + f.x * q - c.x - s * o, dz = v.z + f.z * q - c.z - k * o, d = Math.hypot(dx, dz); if (d >= 1.94 || d < 1e-4) continue; const n = { x: dx / d, z: dz / d }, rel = (s * c.v) * n.x + (k * c.v) * n.z; if (rel > 0 && this.st === 'kov') c.v = Math.min(c.v, Math.max(0, v.vx)); const i = v.push(n.x, n.z, 1.94 - d); imp = Math.max(imp, i); if (i > 6.5 && !c.kaza && this.on) { c.kaza = 1; this.yeni = Math.min(this.yeni, 4); G.toast('Ekip otosu yolda kaldı!', 'info'); this.cezaArt = (this.cezaArt || 0) + 750; } }
    } return imp;
  },
  obst() { return this.cars.map(c => ({ x: c.x, z: c.z, dx: Math.sin(c.yaw), dz: Math.cos(c.yaw), v: c.v, len: 4.6, player: true, id: -50 - c.i })); },
  hepsi() { const L = this.cars.slice(); for (const p of ON.peers.values()) if (p.pol) L.push(...p.pol.c); return L; },
  map(x, P, z) { for (const c of this.hepsi()) { const [a, b] = P(c.x, c.z); x.fillStyle = (G.time + c.i * 0.2) % 0.6 < 0.3 ? '#e02020' : '#1850ff'; x.strokeStyle = '#fff'; x.lineWidth = 2 / z; x.beginPath(); x.arc(a, b, 6 / z, 0, 7); x.fill(); x.stroke(); } },
  bar(t, k, c) { const e = $('kova'), h = t ? t + c : ''; if (h !== this.ph) { this.ph = h; e.className = t ? 'panel ' + c : 'hidden'; if (t) e.firstElementChild.textContent = t; } if (t) e.lastElementChild.firstElementChild.style.width = Math.round(k * 100) + '%'; },

  // ---------- siren: en yakın ekip ----------
  ses(dt) {
    const c = Sound.ctx; if (!c) return; let b = null, bd = 260; if (G.state === 'drive' || ON.on && G.state !== 'menu') for (const q of this.hepsi()) { if (q.kaza) continue; const d = Math.hypot(q.x - camera.position.x, q.z - camera.position.z); if (d < bd) { bd = d; b = q; } }
    if (!this.on && b && this.cars.includes(b)) b = null; let N = this.N; if (!N) { if (!b) return; N = this.N = {}; N.o = c.createOscillator(); N.o.type = 'sawtooth'; N.o2 = c.createOscillator(); N.o2.type = 'square'; N.l = c.createOscillator(); N.l.type = 'triangle'; N.lg = c.createGain(); N.lg.gain.value = 390; N.l.connect(N.lg); for (const o of [N.o, N.o2]) { o.frequency.value = 980; N.lg.connect(o.frequency); } N.o2.detune.value = 7; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1250; f.Q.value = 0.8; N.g = c.createGain(); N.g.gain.value = 0; N.p = c.createStereoPanner(); const m = c.createGain(); m.gain.value = 0.4; N.o2.connect(m); m.connect(f); N.o.connect(f); f.connect(N.g); N.g.connect(N.p); N.p.connect(Sound.master); for (const o of [N.o, N.o2, N.l]) o.start(); }
    const t = c.currentTime; N.g.gain.setTargetAtTime(b ? 0.17 / (1 + Math.pow(bd / 26, 1.5)) : 0, t, 0.12); if (!b) return; N.l.frequency.setTargetAtTime(G.time % 11 < 7 ? 0.32 : 3.1, t, 0.05); const e = camera.matrixWorld.elements; N.p.pan.setTargetAtTime(U.clamp(((b.x - camera.position.x) * e[0] + (b.z - camera.position.z) * e[2]) / (bd || 1) * 0.7, -0.8, 0.8), t, 0.1);
  },

  // ---------- online ----------
  yolla(son) { if (!ON.on || !ON.peers.size) return; const n = performance.now(); if (!son && n - this.sndT < 200) return; this.sndT = n; ON.ev(['r', ...this.cars.flatMap(c => [Math.round(c.x * 10), Math.round(c.z * 10), Math.round(c.yaw * 100), Math.round(c.v * 10)])]); },
  gelen(p, e) {
    const n = e.slice(1, 13).map(Number), k = n.length >> 2; if (!n.every(Number.isFinite) || n.some(v => Math.abs(v) > 3e5)) return; const P = p.pol || (p.pol = { c: [] }); P.at = performance.now(); while (P.c.length > k) scene.remove(P.c.pop().g);
    for (let i = 0; i < k; i++) { let c = P.c[i]; const [x, z, y, v] = [n[i * 4] / 10, n[i * 4 + 1] / 10, n[i * 4 + 2] / 100, n[i * 4 + 3] / 10]; if (!c) { const g = Cev.ekip(); c = P.c[i] = { m: g.m, g: g.g, i, x, z, yaw: y, v, spin: 0, acc: 0 }; scene.add(c.g); } c.tx = x; c.tz = z; c.ty = y; c.acc = U.clamp((v - c.v) * 4, -6, 4); c.v = U.clamp(v, 0, 45); }
  },
  uzak(dt) {
    let var_ = false; for (const p of ON.peers.values()) { const P = p.pol; if (!P) continue; if (performance.now() - P.at > 2500) { this.birak(p); continue; } var_ = true; const q = 1 - Math.exp(-dt * 9); for (const c of P.c) { const s = Math.sin(c.ty), k = Math.cos(c.ty); c.tx += s * c.v * dt; c.tz += k * c.v * dt; if (Math.hypot(c.tx - c.x, c.tz - c.z) > 15) { c.x = c.tx; c.z = c.tz; } c.x += (c.tx - c.x) * q; c.z += (c.tz - c.z) * q; c.yaw += U.angDiff(c.yaw, c.ty) * q; this.sync(c, dt); } } if (var_ && !this.cars.length) this.isik();
  },
  birak(p) { if (p.pol) { for (const c of p.pol.c) scene.remove(c.g); p.pol = null; } },
  tick(dt) { if (ON.on) this.uzak(dt); this.ses(dt); }
};
