'use strict';
// ---------------------------------------------------------------------------
// Polis çevirmesi: yol kenarında ekip otosu, dubalar, DUR levhası; bazen geçirir, bazen durdurup evrak bakar
// ---------------------------------------------------------------------------
const Cev = {
  cur: null, t: 70,
  // ---------- yer seçimi ----------
  // A = yol ortasında bir nokta {x, z, dx, dz, hw}; u: ileri, o: sağa metre
  side(A, u, o) { return { x: A.x + A.dx * u - A.dz * o, z: A.z + A.dz * u + A.dx * o, dx: A.dx, dz: A.dz }; },
  // sağ şerit yol, kaldırım boş ve yan sokaksız mı (böylece düz yol da garanti)
  ok(A) {
    if (!(A.hw >= 3)) return 0; if (W.mode === 'hat' && W.stops.some(st => { const q = Route.at(st.s); return Math.hypot(q.x - A.x, q.z - A.z) < 42; })) return 0;
    for (const u of [-19, -10, 0, 10]) { const q = this.side(A, u, A.hw - 1.3); if (W.roadD(q.x, q.z) > -0.5) return 0; }
    const bos = (u, o, r) => { const q = this.side(A, u, o), d = W.roadD(q.x, q.z); if (d < 0.35 || d > 1.7 || W.bldDist(q.x, q.z) < r) return false; for (const c of W.col.at(q.x, q.z)) if (W.hitTest(c, q.x, q.z, r - 0.35)) return false; return true; };
    for (const u of [6.8, 9, 11.2]) if (!bos(u, A.hw + 1, 1.3)) return 0; if (!bos(-19, A.hw + 0.75, 0.7) || !bos(0, A.hw + 0.5, 0.5)) return 0;
    return [13.4, 15.4, 17.4].every(u => bos(u, A.hw + 1, 1.3)) ? 2 : 1;
  },
  find() {
    let iyi = null; const dene = (p, hw) => { const A = { x: p.x, z: p.z, dx: p.dx, dz: p.dz, hw }, k = this.ok(A); if (k) { A.iki = k === 2; if (!iyi || A.iki && !iyi.iki) iyi = A; } return k === 2; };
    if (G.trip) {
      if (!G.trip.departed || G.trip.arrived || !G.proj || G.proj.dist > 30) return null;
      for (let d = 170; d < 430; d += 6) { const s = G.proj.s + d; if (s > Route.total - 60) break; const p = Route.at(s); if (dene(p, p.hw)) break; }
      return iyi;
    }
    const b = W.laneNear(van.x, van.z, van.yaw); if (!b) return null; let l = b.l, d = l.L - b.s;
    for (let k = 0; k < 40 && d < 450; k++) {
      const e = l.d1, n = l.next.filter(q => q.to.es.length > 1).sort((p, q) => q.d0.dx * e.dx + q.d0.dz * e.dz - p.d0.dx * e.dx - p.d0.dz * e.dz)[0]; if (!n) break; l = n;
      if (!l.e.park) for (let s = 2; s < l.L - 2; s += 6) if (d + s > 170 && dene(l.at(s), l.hw)) return iyi;
      d += l.L;
    }
    return iyi;
  },
  guest(e) { const n = e.slice(1, 6).map(Number); if (this.cur || G.save.cev === false || n.length !== 5 || !n.every(Number.isFinite) || Math.abs(Math.hypot(n[2], n[3]) - 1) > 0.05 || n[4] < 2 || n[4] > 15 || Math.hypot(n[0] - van.x, n[1] - van.z) > 900) return; this.build({ x: n[0], z: n[1], dx: n[2], dz: n[3], hw: n[4], iki: !!e[6] }); },
  // ---------- modeller ----------
  mats() {
    if (this.M) return this.M; const E = (c) => new THREE.MeshStandardMaterial({ color: LIN(c), emissive: LIN(c), emissiveIntensity: 0.3, roughness: 0.25 });
    const tex = (w, h, f) => new THREE.MeshStandardMaterial({ map: cTex(w, h, f), roughness: 0.5 });
    const yaz = (bg, fg, t, f) => (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h / 2 + 2); };
    const cone = mergeG([{ g: new THREE.ConeGeometry(0.15, 0.62, 18), c: 0xe8541a, m: M4(0, 0.35, 0) }, { g: new THREE.CylinderGeometry(0.073, 0.108, 0.14, 18), c: 0xf4f4f0, m: M4(0, 0.36, 0) }, { g: new THREE.BoxGeometry(0.38, 0.05, 0.38), c: 0x1a1b1d, m: M4(0, 0.025, 0) }]);
    const vest = mergeG([{ g: new THREE.CylinderGeometry(0.222, 0.196, 0.5, 16), c: 0xc8e020, m: M4(0, 0.02, 0, 0, 0, 0, 1, 1, 0.68) }, { g: new THREE.CylinderGeometry(0.217, 0.213, 0.045, 16), c: 0xe8ecef, m: M4(0, -0.03, 0, 0, 0, 0, 1.02, 1, 0.71) }, { g: new THREE.CylinderGeometry(0.208, 0.204, 0.045, 16), c: 0xe8ecef, m: M4(0, -0.15, 0, 0, 0, 0, 1.02, 1, 0.71) }]);
    const cap = mergeG([{ g: new THREE.CylinderGeometry(0.15, 0.118, 0.07, 22), c: 0xf2f3f4, m: M4(0, 0.045, 0) }, { g: new THREE.CylinderGeometry(0.121, 0.121, 0.035, 22), c: 0x141b2e }, { g: new THREE.CylinderGeometry(0.1, 0.1, 0.012, 18), c: 0x0c0d10, m: M4(0, -0.012, 0.075, 0.25) }, { g: new THREE.BoxGeometry(0.03, 0.035, 0.01), c: 0xd8aa30, m: M4(0, 0.04, 0.138) }]);
    const paddle = mergeG([{ g: new THREE.CylinderGeometry(0.013, 0.013, 0.34, 8), c: 0x1a1b1d, m: M4(0, -0.17, 0) }, { g: new THREE.CylinderGeometry(0.165, 0.165, 0.012, 26), c: 0xc4161c, m: M4(0, -0.48, 0, Math.PI / 2) }]);
    return this.M = {
      red: E(0xff1818), blue: E(0x1850ff), cone, vest, cap, paddle, box: new THREE.BoxGeometry(1, 1, 1), vc: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
      stripe: tex(1024, 64, (x, w, h) => { yaz('#1438a8', '#ffffff', 'POLİS      TRAFİK', 'bold 50px Segoe UI, Arial')(x, w, h); x.fillStyle = '#d01820'; x.fillRect(0, h - 8, w, 8); }),
      hood: tex(256, 80, yaz('#f2f2f0', '#1438a8', 'POLİS', 'bold 66px Segoe UI, Arial')), dur: new THREE.MeshBasicMaterial({ map: cTex(128, 128, (x, w, h) => { x.fillStyle = '#c4161c'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 50px Segoe UI, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('DUR', w / 2, h / 2); }) }),
      sign: tex(512, 320, (x, w, h) => { x.fillStyle = '#1438a8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 10; x.strokeRect(12, 12, w - 24, h - 24); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 104px Segoe UI, Arial'; x.fillText('POLİS', w / 2, 108); x.fillStyle = '#ffd23f'; x.font = 'bold 58px Segoe UI, Arial'; x.fillText('KONTROL', w / 2, 226); })
    };
  },
  cop() {
    const M = this.mats(), p = new Person(scene), g = p.g, k = g.children.slice(); if (k[7]) g.remove(k[7]); const nv = pmat(0x18223c), sh = pmat(0x24365e);
    p.legL.material = p.legR.material = nv; k[2].material = p.armL.material = p.armR.material = sh; k[4].material = pmat(0x1c1511); k[4].scale.set(1, 1, 1); g.scale.setScalar(1.03);
    const v = new THREE.Mesh(M.vest, M.vc); v.position.y = 1.17; v.castShadow = true; const c = new THREE.Mesh(M.cap, M.vc); c.position.set(0, 1.715, 0); g.add(v, c); return p;
  },
  put(g, q, y) { const L = 1.8, a = terrainH(q.x + q.dx * L, q.z + q.dz * L), b = terrainH(q.x - q.dx * L, q.z - q.dz * L); g.rotation.order = 'YXZ'; g.position.set(q.x, (a + b) / 2 + y, q.z); g.rotation.set(-Math.atan2(a - b, 2 * L), Math.atan2(q.dx, q.dz), 0); scene.add(g); return g; },
  // polis arabası: şeritli beyaz sedan, tepe lambası
  ekip() {
    const M = this.mats(), T = CTYPES[0], m = buildCar(T, 0xf2f2f0), b = m.body, w = T.w / 2 + 0.006; for (const sd of [1, -1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 0.2), M.stripe); q.position.set(sd * w, 0.8, 0); q.rotation.y = sd * Math.PI / 2; b.add(q); } { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.3), M.hood); q.position.set(0, 0.925, 1.5); q.rotation.set(-Math.PI / 2 + 0.07, 0, Math.PI); b.add(q); }
    const bg = new THREE.Mesh(rbox(1.2, 0.05, 0.26, 0.02), CM.headM); bg.position.set(0, 1.47, -0.28); b.add(bg); for (const [x, t] of [[0.32, M.red], [-0.32, M.blue]]) { const q = new THREE.Mesh(rbox(0.52, 0.11, 0.22, 0.03), t); q.position.set(x, 1.54, -0.28); b.add(q); } return { m, g: m.g };
  },
  // kovalamaca başlayınca kenardaki ekip otosu yerinden kalkar
  ekipGitti() { const c = this.cur; if (!c) return; scene.remove(c.objs[0]); c.circ = c.circ.filter(q => !q.polis); c.p2.g.visible = false; },
  build(A) {
    const M = this.mats(), c = this.cur = { A, st: 'var', age: 0, objs: [], cones: [], circ: [], vmax: 0 }, hw = A.hw, at = (u, o) => this.side(A, u, o);
    // ekip otosu
    { const m = this.ekip(), q = at(9, hw + 1); this.put(m.g, q, 0.14); c.objs.push(m.g); for (const u of [7.7, 9, 10.3]) { const a = at(u, hw + 1); c.circ.push({ x: a.x, z: a.z, r: 0.92, polis: true }); } }
    // daha önce çevrilmiş araç ve ikinci memur
    if (A.iki) { const t = U.pick([CTYPES[0], CTYPES[1], CTYPES[4]]), m = buildCar(t, carColor(t)); this.put(m.g, at(15.4, hw + 1), 0.14); c.objs.push(m.g); for (const u of [14.2, 15.4, 16.6]) { const a = at(u, hw + 1); c.circ.push({ x: a.x, z: a.z, r: 0.92 }); } }
    { const a = at(12.4, hw + 1.1); c.p2 = this.cop(); c.p2.setPos(a.x, a.z); c.p2.face(a.dx, a.dz); c.p2.armL.rotation.x = c.p2.armR.rotation.x = -1.1; }
    for (const u of [-15, -11, -7, -3]) { const q = at(u, hw + 0.05), m = new THREE.Mesh(M.cone, M.vc); m.castShadow = true; m.position.set(q.x, terrainH(q.x, q.z) + 0.1, q.z); scene.add(m); c.objs.push(m); c.cones.push({ m, x: q.x, z: q.z, t: 0 }); }
    { const q = at(-19, hw + 0.75), g = new THREE.Group(), f = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.69), M.sign), b = new THREE.Mesh(M.box, M.vc); f.position.set(0, 1.12, -0.03); f.rotation.y = Math.PI; b.scale.set(1.14, 0.73, 0.04); b.position.y = 1.12; g.add(f, b); for (const x of [0.45, -0.45]) { const t = new THREE.Mesh(M.box, CM.headM); t.scale.set(0.04, 0.8, 0.04); t.position.set(x, 0.4, 0.02); g.add(t); } g.traverse(o => { o.castShadow = true; }); this.put(g, q, 0.1); c.objs.push(g); }
    const q = at(0, hw + 0.25), p = c.p = this.cop(); c.post = q; p.setPos(q.x, q.z); p.face(-q.dx, -q.dz); const pd = new THREE.Group(); pd.add(new THREE.Mesh(M.paddle, M.vc)); for (const z of [0.0075, -0.0075]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.135, 24), M.dur); d.position.set(0, -0.48, z); d.rotation.set(0, z < 0 ? Math.PI : 0, Math.PI); pd.add(d); } pd.position.set(0, -0.6, 0.02); p.armR.add(pd); c.pd = pd;
  },
  clear() { const c = this.cur; if (!c) return; for (const o of c.objs) scene.remove(o); c.p.remove(); c.p2.remove(); this.panel(null); this.cur = null; this.t = U.rand(170, 300); },

  // ---------- konuşma ----------
  panel(h) { const e = $('cev'); if (h === this.ph) return; this.ph = h; e.classList.toggle('hidden', !h); if (h) { e.innerHTML = h; for (const b of e.querySelectorAll('button')) b.onclick = () => this.pick(+b.dataset.n); } },
  key(e) { const c = this.cur, n = { Digit1: 1, Numpad1: 1, Digit2: 2, Numpad2: 2 }[e.code]; if (!c || c.st !== 'sor' || !n) return false; this.pick(n); return true; },
  suc() {
    const c = this.cur, L = [], g = k => Mods.get(k); if (c.smax > CP.LIMIT) L.push([`Yüksek sesle müzik (${Math.round(c.smax)} dB)`, c.smax > 100 ? 900 : 500]);
    if (c.vmax > 15.3) L.push(['Kontrol noktasına hızlı giriş', 400]); if (van.damage > 45) L.push(['Bakımsız araç', 300]); if (van.passengers.length > 20) L.push(['Fazla yolcu', 350]);
    if (g('tepe') === 'var') L.push(['İzinsiz çakar lamba', 400]); if (['koyu', 'limo'].includes(g('film'))) L.push(['Koyu cam filmi', 250]); if (['cift', 'dort'].includes(g('egzoz'))) L.push(['Gürültülü egzoz', 250]); return L;
  },
  pick(n) {
    const c = this.cur; if (!c || c.st !== 'sor') return; c.L = this.suc(); c.rica = n === 2; c.st = 'bak'; c.w = 3; this.panel(null);
    G.say(van, n === 2 ? U.pick(['Amirim ekmek parası, idare et', 'Amirim yolcum var, görmezden gel']) : U.pick(['Buyur amirim, ehliyet ruhsat', 'Evraklar tamam amirim'])); G.say(c.p, n === 2 && c.L.length ? 'Bir bakalım hele…' : 'Bakıyorum, bekle kaptan');
  },
  sonuc() {
    const c = this.cur, L = c.L, top = L.reduce((a, q) => a + q[1], 0);
    if (!L.length) { G.say(c.p, U.pick(['Evraklar tamam, hayırlı yolculuklar kaptan', 'Tertemiz maşallah, devam et']), 3.5); G.rate(0.05); G.toast('Kontrol temiz ✓ kaptan puanı arttı', 'good'); }
    else {
      for (const q of L) G.toast(`${q[0]}: ${q[1]}₺`, 'info'); let t = top, why = 'Trafik cezası';
      if (c.rica) { if (Math.random() < 0.35 + (G.save.rating - 4) * 0.3) { t = Math.round(top / 2); why = 'Memur idare etti, yarım ceza'; G.say(c.p, 'Bu seferlik yarısını yazdım, düzelt şunları', 3.5); } else { t = top + 100; why = 'Ricayı kabul etmedi, ceza'; G.say(c.p, 'Kanun kanundur kaptan!', 3.5); } } else G.say(c.p, 'Cezanı yazdım, bunları düzelt kaptan', 3.5);
      fine(t, why);
    }
    this.gitti(); c.st = 'don'; c.yol = null;
  },
  // kontrolde geçen süre yolcu saatine yazılmasın
  gitti() { const c = this.cur, t = G.trip; if (t && c.t0 !== undefined) { const d = G.clock - c.t0; for (let i = t.idx; i < t.planned.length; i++) t.planned[i] += d; } c.t0 = undefined; },
  kacti() { const c = this.cur; this.gitti(); this.panel(null); G.say(c.p, U.pick(['Hop! Nereye kaptan?! Peşine düşün!', 'Kaçıyor! Merkez, beyaz minibüs kaçıyor!', 'Dur! Duuur!']).replace('beyaz ', ''), 3.5); c.st = 'don'; c.yol = null; const q = this.side(c.A, 9, c.A.hw + 1); Kova.start(q, this.suc()); },

  // ---------- her kare ----------
  update(dt) {
    if (!this.cur) {
      if (G.save.cev === false || Kova.on || Kova.cars.length) return; if (Math.abs(van.vx) > 1) this.t -= dt; if (this.t > 0) return;
      const b = this.find(); if (!b) { this.t = 6; return; } this.build(b); ON.ev(['q', ...[b.x, b.z, b.dx, b.dz, b.hw].map(v => Math.round(v * 1e4) / 1e4), b.iki ? 1 : 0]);
    }
    const c = this.cur, M = this.M, p = c.p, P = c.post, dx = van.x - P.x, dz = van.z - P.z, fd = dx * P.dx + dz * P.dz, la = dx * -P.dz + dz * P.dx, D = Math.hypot(dx, dz), same = van.fwd.x * P.dx + van.fwd.z * P.dz > 0.5;
    c.age += dt; if (D < 130) c.seen = true; if (c.seen && D > 190 || c.age > 260 && D > 110 || D > 950) { this.clear(); return; }
    { const t = G.time % 0.8, k = 1 + DAY.night * 2; M.red.emissiveIntensity = t < 0.09 || t > 0.16 && t < 0.25 ? 5 * k : 0.2; M.blue.emissiveIntensity = t > 0.4 && t < 0.49 || t > 0.56 && t < 0.65 ? 6 * k : 0.2; }
    for (const q of c.cones) { if (!q.t) { for (const o of [-2.9, -1, 0.9, 2.9]) if (Math.hypot(van.x + van.fwd.x * o - q.x, van.z + van.fwd.z * o - q.z) < 1.15 && Math.abs(van.vx) > 0.5) { q.t = 0.01; q.vx = van.fwd.x * van.vx * 0.9 + (q.x - van.x) * 0.5; q.vz = van.fwd.z * van.vx * 0.9 + (q.z - van.z) * 0.5; if (Sound.ctx) Sound.thump(210, 0.12, 0.25); if (!c.dev) { c.dev = true; G.say(p, 'Dubayı devirdin kaptan!'); } break; } } else if (q.t < 0.7) { q.t += dt; const f = 1 - q.t / 0.7; q.x += q.vx * f * dt; q.z += q.vz * f * dt; q.m.position.set(q.x, terrainH(q.x, q.z) + 0.16 + Math.sin(q.t / 0.7 * Math.PI) * 0.35, q.z); q.m.rotation.set(Math.min(1.45, q.t * 6), q.t * 3, 0); } }
    const near = Math.abs(la) < c.A.hw * 2 + 4 && same, v = Math.abs(van.vx), kal = (on) => { if (on !== p.hail) { p.setHail(on); p.armR.rotation.z = 0; } };
    // minibüs üstüne gelirse kenara sıçra
    if (['var', 'dur', 'gec'].includes(c.st)) { const l = -van.fwd.z * (P.x - van.x) + van.fwd.x * (P.z - van.z), f = van.fwd.x * (P.x - van.x) + van.fwd.z * (P.z - van.z), kac = v > 1 && f > -3 && f < 7 && Math.abs(l) < 1.6; c.kac = U.clamp((c.kac || 0) + (kac ? 5 : -1.2) * dt, 0, 1.4); p.setPos(P.x - P.dz * c.kac, P.z + P.dx * c.kac); if (kac && !c.kk) { c.kk = true; G.say(p, 'Yavaş be kaptan!'); } }
    const sesli = CP.db(); if (near && fd > -60 && fd < 11 && ['var', 'dur', 'gel', 'sor'].includes(c.st)) c.smax = Math.max(c.smax || 0, sesli);
    if (c.st === 'var') {
      p.anim(dt, false); if (near && fd > -110 && fd < -20 && !c.w0) { c.w0 = true; G.toast(CP.db() > CP.LIMIT ? 'İleride polis çevirmesi var, müziği kıs!' : 'İleride polis çevirmesi var, yavaşla', 'info'); }

      if (near && fd > -60 && fd < -5) { c.st = sesli > CP.LIMIT || Math.random() < 0.7 ? 'dur' : 'gec'; if (c.st === 'dur') { Sound.duduk(); G.say(p, sesli > CP.LIMIT ? 'Bu ne gürültü! Sağa çek!' : 'Sağa çek kaptan!', 3); if (van.passengers.length) setTimeout(() => G.say(van, U.pick(['Çevirme var kaptan!', 'Ayaktakiler eğilsin!', 'Kemerler takılsın!'])), 900); } else G.say(p, 'Geç kaptan, geç geç!', 3); }
    } else if (c.st === 'gec') { kal(false); p.phase += dt * 6; p.armL.rotation.x = -1.5; p.armL.rotation.y = Math.sin(p.phase) * 0.7; if (fd > 8 || fd < -90) { p.armL.rotation.y = 0; c.st = 'bitti'; } }
    else if (c.st === 'dur') {
      kal(true); p.armR.rotation.x = -2.75; p.armR.rotation.z = -0.1 + Math.sin(G.time * 5) * 0.12; if (near && fd > -40) c.vmax = Math.max(c.vmax, v);
      if (fd > 13 && D < 60 && near) { kal(false); this.kacti(); } else if (D > 70) { kal(false); this.kacti(); }
      else if (van.stopped() && fd > -20 && fd < 11 && near) { kal(false); c.st = 'gel'; c.yol = null; c.t0 = G.clock; }
    } else if (c.st === 'gel' || c.st === 'sor' || c.st === 'bak') {
      const f = van.fwd, r = van.right, at = (a, b) => ({ x: van.x + f.x * a + r.x * b, z: van.z + f.z * a + r.z * b });
      if (v > 1.2) { this.kacti(); return; } if (D > 45) { c.st = 'bitti'; this.panel(null); return; }
      if (c.st === 'gel') {
        if (!c.yol) c.yol = [at(4.3, 1.5), at(4.3, -1.5), at(1.15, -1.62)];
        if (p.walkTo(c.yol[0].x, c.yol[0].z, 2.6, dt)) { c.yol.shift(); if (!c.yol.length) { c.st = 'sor'; p.face(r.x, r.z); p.anim(dt, false); G.say(p, sesli > CP.LIMIT ? 'Kapat şu müziği! Ehliyet ruhsat' : c.smax > CP.LIMIT ? 'Düğün arabası mı bu kaptan? Ehliyet ruhsat' : U.pick(['Kolay gelsin kaptan, ehliyet ruhsat', 'Hayırlı işler, evrakları alayım']), 4); } }
      } else if (c.st === 'sor') this.panel(`<b>Polis kontrolü</b><button data-n="1"><kbd>1</kbd> Ehliyet ve ruhsatı ver</button><button data-n="2"><kbd>2</kbd> “Amirim idare et” de, belki ceza yarıya iner</button><small>Gaza basarsan polis peşine düşer</small>`);
      else { c.w -= dt; p.armL.rotation.x = p.armR.rotation.x = -1.15; if (c.w <= 0) { p.armL.rotation.x = p.armR.rotation.x = 0; this.sonuc(); } }
    } else if (c.st === 'don') {
      if (!c.yol) { c.yol = [{ x: p.x - P.dz * -1.2, z: p.z + P.dx * -1.2 }, P]; c.w = 2.2; } c.w -= dt; if (c.w > 0) p.anim(dt, false);
      else if (D < 30 && v < 1) { const f = van.fwd, r = van.right; if (!c.ar) { c.ar = [{ x: van.x + f.x * 4.4 - r.x * 1.6, z: van.z + f.z * 4.4 - r.z * 1.6 }, { x: van.x + f.x * 4.4 + r.x * 1.6, z: van.z + f.z * 4.4 + r.z * 1.6 }]; } if (c.ar.length) { if (p.walkTo(c.ar[0].x, c.ar[0].z, 1.8, dt)) c.ar.shift(); } else if (p.walkTo(P.x, P.z, 1.8, dt)) c.st = 'bitti'; }
      else if (Math.hypot(p.x - van.x, p.z - van.z) > 4.6 || c.ar && !c.ar.length) { if (p.walkTo(P.x, P.z, 1.8, dt)) c.st = 'bitti'; } else p.anim(dt, false);
    } else { p.face(-P.dx, -P.dz); p.anim(dt, false); }
  },
  warn() { const c = this.cur; return c && c.st === 'dur' ? 'Polis durduruyor! Sağa yanaş ve dur' : c && c.st === 'gel' ? 'Memur geliyor, bekle' : c && c.st === 'bak' ? 'Evraklara bakılıyor…' : ''; },
  collide(v) {
    const c = this.cur; if (!c) return 0; let imp = 0; const f = v.fwd;
    for (const q of c.circ) { if (Math.abs(q.x - v.x) > 7 || Math.abs(q.z - v.z) > 7) continue; for (const o of [-2.9, -1, 0.9, 2.3]) { const dx = v.x + f.x * o - q.x, dz = v.z + f.z * o - q.z, d = Math.hypot(dx, dz), R = 1.02 + q.r; if (d >= R || d < 1e-4) continue; const i = v.push(dx / d, dz / d, R - d); imp = Math.max(imp, i); if (i > 2 && q.polis && !c.vur) { c.vur = true; fine(500, 'Ekip otosuna çarptın'); } } }
    return imp;
  },
  // trafik de kontrol noktasında yavaşlar
  slow(c, v0) { const q = this.cur; if (!q) return v0; const A = q.A, x = c.x - A.x, z = c.z - A.z, f = x * A.dx + z * A.dz; return f > -45 && f < 18 && Math.abs(x * -A.dz + z * A.dx) < A.hw && c.dx * A.dx + c.dz * A.dz > 0.7 ? Math.min(v0, 5.5) : v0; },
  map(x, P, z) { Kova.map(x, P, z); const c = this.cur; if (!c) return; const [a, b] = P(c.post.x, c.post.z); x.fillStyle = G.time % 0.8 < 0.4 ? '#e02020' : '#1850ff'; x.strokeStyle = '#fff'; x.lineWidth = 2 / z; x.beginPath(); x.arc(a, b, 7 / z, 0, 7); x.fill(); x.stroke(); }
};
