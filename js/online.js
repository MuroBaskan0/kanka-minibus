'use strict';
// ---------------------------------------------------------------------------
// Online: oda kodu ile internetten birlikte sürme.
// Taşıma: herkese açık MQTT aktarıcısı (wss). Odadaki her şey oda kodundan türetilen anahtarla şifreli gider.
// Oda kuranın bilgisayarı sunucu değildir; saat ortak, trafiği o çevredeki en eski oyuncu yürütür.
// Bu dosya yol ağından önce yüklenir: oda varsa hattı ve rastgelelik tohumunu belirler (herkeste aynı şehir).
// ---------------------------------------------------------------------------
const ON = {
  V: 2, MAX: 4, AB: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
  BROKERS: ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'],
  s: null, on: false, peers: new Map(), T: 0, seq: 0, evq: [], earn: 0, carried: 0, trips: 0, rank: 0, follow: null, pid: 0, sndT: 0, helT: 0, trfT: 0, lastPump: 0, hornOn: false,

  // ---------- küçük yardımcılar ----------
  clean(v, n) { return String(v === undefined || v === null ? '' : v).replace(/[<>&"'`\u0000-\u001f]/g, '').slice(0, n).trim(); },
  num(v, a, b, d) { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; },
  rnd(n) { const a = crypto.getRandomValues(new Uint8Array(n)); return Array.from(a, v => this.AB[v % this.AB.length]).join(''); },
  real: Math.random,
  seed(str) { let a = 2166136261; for (const c of String(str)) a = Math.imul(a ^ c.charCodeAt(0), 16777619); Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
  unseed() { Math.random = this.real; },
  save() { sessionStorage.setItem('kmOnline', JSON.stringify(this.s)); },
  line(c) {
    if (!c || typeof c !== 'object' || !Array.isArray(c.via) || !Array.isArray(c.term)) return null;
    const via = c.via.slice(0, 14).map(p => [this.num(p && p[0], -3000, 12000, 0), this.num(p && p[1], -6000, 6000, 0)]); if (via.length < 2) return null;
    return { city: c.city === 'bursa' ? 'bursa' : 'ist', id: 'R' + String(c.id).replace(/\D/g, '').slice(0, 16), name: this.clean(c.name, 40) || 'Rota', term: [this.clean(c.term[0], 40) || 'Durak', this.clean(c.term[1], 40) || 'Durak 2'], via, km: this.clean(c.km, 8) };
  },

  // ---------- şifreli bağlantı ----------
  async keys(code) {
    const e = new TextEncoder(), m = await crypto.subtle.importKey('raw', e.encode(code), 'PBKDF2', false, ['deriveBits']);
    const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('minibus-oda-v1'), iterations: 150000 }, m, 384));
    return { topic: 'mbs1/' + Array.from(b.slice(32), v => v.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']) };
  },
  // MQTT 3.1.1 istemcisi (yalnız QoS 0). Bağlanınca {send, close} döner
  connect(code, onMsg, onDown) {
    return this.keys(code).then(K => new Promise((ok, no) => {
      const url = this.BROKERS[this.AB.indexOf(code[0])]; if (!url) return no(new Error('kod'));
      const ws = new WebSocket(url, 'mqtt'), E = new TextEncoder(), D = new TextDecoder(); ws.binaryType = 'arraybuffer';
      let buf = new Uint8Array(0), up = false, dead = false, ping = 0, out = Promise.resolve(), inn = Promise.resolve();
      const str = s => { const b = E.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
      const pkt = (h, ...parts) => { let n = 0; for (const p of parts) n += p.length; const L = []; let v = n; do { let d = v % 128; v = v / 128 | 0; if (v) d |= 128; L.push(d); } while (v); const o = new Uint8Array(1 + L.length + n); o[0] = h; o.set(L, 1); let i = 1 + L.length; for (const p of parts) { o.set(p, i); i += p.length; } if (ws.readyState === 1) ws.send(o); };
      const top = str(K.topic), fail = (m) => { if (dead) return; dead = true; clearInterval(ping); clearTimeout(tm); try { ws.close(); } catch (e) { } if (up) onDown && onDown(); else no(new Error(m)); };
      const tm = setTimeout(() => fail('zaman'), 9000);
      const api = {
        // sıra bozulmasın diye şifreleme zincirle yürür
        send(o) { out = out.then(async () => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, K.key, E.encode(JSON.stringify(o)))); pkt(0x30, top, iv, c); }).catch(() => { }); return out; },
        close() { dead = true; clearInterval(ping); out.then(() => { pkt(0xE0); ws.close(); }); },
        get lag() { return ws.bufferedAmount; }
      };
      ws.onopen = () => pkt(0x10, str('MQTT'), [4, 2, 0, 120], str('mb' + ON.rnd(16)));
      ws.onerror = ws.onclose = () => fail('baglanti');
      ws.onmessage = ev => {
        const a = new Uint8Array(ev.data), q = new Uint8Array(buf.length + a.length); q.set(buf); q.set(a, buf.length); buf = q;
        for (; ;) {
          let n = 0, m = 1, i = 1, d; if (buf.length < 2) return;
          do { if (i >= buf.length) return; d = buf[i++]; n += (d & 127) * m; m *= 128; } while (d & 128 && i < 5);
          if (n > 300000) return fail('paket'); if (buf.length < i + n) return;
          const h = buf[0] >> 4, b = buf.slice(i, i + n); buf = buf.slice(i + n);
          if (h === 2) { if (b[1]) return fail('red'); pkt(0x82, [0, 1], top, [0]); }
          else if (h === 9) { if (b[2] === 128) return fail('red'); up = true; clearTimeout(tm); ping = setInterval(() => pkt(0xC0), 30000); ok(api); }
          else if (h === 3) { const t = (b[0] << 8 | b[1]) + 2, p = b.slice(t); if (p.length < 29) continue; inn = inn.then(async () => { const c = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.slice(0, 12) }, K.key, p.slice(12)); if (!dead) onMsg(JSON.parse(D.decode(c))); }).catch(() => { }); }
        }
      };
    }));
  },

  // ---------- menü: oda kur / katıl / çık ----------
  async create() {
    const s = G.save; this.stat('Oda kuruluyor…'); this.busy(true);
    for (let i = 0; i < this.BROKERS.length; i++) {
      const code = this.AB[i] + this.rnd(6);
      try { const n = await this.connect(code, () => { }); n.close(); } catch (e) { continue; }
      const c = W.LINE.custom ? this.line((s.custom || []).find(q => q.id === W.lineId)) : null;
      this.go({ code, slot: 0, j: 0, c0: s.startT * 3600 - 60, epoch: Date.now(), city: CITY.id, mode: W.mode, line: c ? c.id : W.lineId, custom: c ? [c] : [], place: s.place }); return;
    }
    this.busy(false); this.stat('İnternete bağlanılamadı. Bağlantını kontrol edip tekrar dene', true);
  },
  async join() {
    const code = $('onCode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 7) { this.stat('Oda kodu 7 harf ve rakamdan oluşur', true); return; }
    this.stat('Oda aranıyor…'); this.busy(true); let net, room = null; const ids = new Set(), slots = new Set();
    try {
      net = await this.connect(code, m => { if (!m || !m.i) return; ids.add(m.i); if (m.h) slots.add(m.h.sl); if (m.h && !room) { room = { h: m.h, epoch: Date.now() - this.num(m.T, 0, 1e7, 0) * 1000 }; } });
      for (let k = 0; k < 4 && !room; k++) { net.send({ q: 1 }); await new Promise(r => setTimeout(r, 900)); }
      if (room) await new Promise(r => setTimeout(r, 900));
    } catch (e) { if (net) net.close(); this.busy(false); this.stat(e.message === 'kod' ? 'Böyle bir oda yok, kodu kontrol et' : 'İnternete bağlanılamadı, tekrar dene', true); return; }
    net.close(); this.busy(false);
    if (!room) return this.stat('Oda bulunamadı. Kodu kontrol et, odada en az bir kişi olmalı', true);
    if (room.h.v !== this.V) return this.stat('Oyun sürümleriniz farklı. İkiniz de en son sürümü açın', true);
    if (ids.size >= this.MAX) return this.stat(`Oda dolu (en çok ${this.MAX} kişi)`, true);
    const r = room.h.r || {}, c = this.line(r.c), line = c ? c.id : 'ABCDEFGHIJ'.includes(r.line) && r.line.length === 1 ? r.line : 'A';
    let slot = 0; while (slots.has(slot)) slot++;
    this.go({ code, slot, j: (Date.now() - room.epoch) / 1000, c0: this.num(r.c0, 0, 1e6, 27000), epoch: room.epoch, city: r.city === 'bursa' ? 'bursa' : 'ist', mode: r.mode === 'gez' ? 'gez' : 'hat', line, custom: c ? [c] : [], place: this.num(r.place, 0, 11, 0) | 0 });
  },
  go(s) { s.id = this.rnd(8); this.s = s; this.save(); reloadGame(); },
  leave() { if (this.net) { this.net.send({ i: this.s.id, x: 1 }); this.net.close(); } this.net = null; sessionStorage.removeItem('kmOnline'); reloadGame(); },
  busy(b) { for (const k of ['onMake', 'onJoin']) $(k).disabled = b; },
  stat(t, bad) { const e = $('onStat'); e.textContent = t; e.className = 'lbl' + (bad ? ' late' : ''); },
  name() { return this.clean(G.save.onName, 14) || 'Kaptan'; },

  // ---------- oyun içi kurulum (init sonunda) ----------
  init() {
    const on = this.on; $('onOff').classList.toggle('hidden', on); $('onOn').classList.toggle('hidden', !on); $('onCard').classList.toggle('hidden', PHONE); if (PHONE) return;
    const nm = $('onName'); nm.value = G.save.onName || ''; nm.oninput = () => { G.save.onName = this.clean(nm.value, 14); persist(); };
    $('onMake').onclick = () => this.create(); $('onJoin').onclick = () => this.join(); $('onCode').onkeydown = e => { if (e.key === 'Enter') this.join(); };
    if (!on) return;
    document.body.classList.add('online'); $('onRoom').textContent = this.s.code; $('onCopy').onclick = () => { navigator.clipboard.writeText(this.s.code).then(() => { $('onCopy').textContent = 'Kopyalandı'; setTimeout(() => { $('onCopy').textContent = 'Kopyala'; }, 1500); }).catch(() => { }); }; $('onLeave').onclick = () => this.leave();
    const ch = $('chat'); ch.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { const t = this.clean(ch.value, 80); if (t) { this.ev(['c', t]); G.say(van, t); this.log(this.name() + ': ' + t); } } if (e.key === 'Enter' || e.key === 'Escape') { ch.value = ''; ch.classList.add('hidden'); ch.blur(); } };
    // korna açılıp kapanınca diğerlerine de bildir
    const h0 = Sound.horn; Sound.horn = (b) => { h0.call(Sound, b); b = b && G.state === 'drive'; if (b !== this.hornOn) { this.hornOn = b; this.ev(['h', b ? 1 : 0]); } };
    setInterval(() => { if (performance.now() - this.lastPump > 900) { this.time(); this.pump(); } }, 1000); // pencere küçükken de odada kal
    this.dial(); this.ui();
  },
  async dial() {
    this.state = 'bağlanıyor'; this.ui();
    try { this.net = await this.connect(this.s.code, m => this.recv(m), () => { this.net = null; this.state = 'koptu'; this.ui(); G.toast('Oda bağlantısı koptu, yeniden bağlanılıyor', 'bad'); setTimeout(() => this.dial(), 2000); }); }
    catch (e) { this.state = 'bağlanamadı'; this.ui(); setTimeout(() => this.dial(), 5000); return; }
    this.state = 'bağlı'; this.net.send({ q: 1 }); this.hello(); this.ui(); this.snap();
  },
  time() { this.T = (Date.now() - this.s.epoch) / 1000; G.time = this.T; G.clock = this.s.c0 + this.T; },
  tripDep(lead) { return Math.ceil((this.s.c0 + (Date.now() - this.s.epoch) / 1000 + lead) / 60) * 60; },

  // ---------- gönderme ----------
  look() { const s = G.save; return { mods: s.mods || {}, color: s.color, plate: s.plate, back: s.back, horn: s.horn }; },
  hello() {
    this.helT = 2.5; if (!this.net) return; const s = this.s;
    this.net.send({ i: s.id, T: this.T, h: { v: this.V, n: this.name(), j: s.j, sl: s.slot, l: this.look(), e: Math.round(this.earn), c: this.carried, t: this.trips, r: { city: CITY.id, mode: s.mode, line: W.lineId, c: s.custom[0] || null, c0: s.c0, place: s.place } } });
  },
  ev(e) { if (this.on && this.peers.size) this.evq.push(e); },
  st() { const v = van; return [+v.x.toFixed(2), +v.z.toFixed(2), +v.yaw.toFixed(3), +v.vx.toFixed(2), +v.r.toFixed(3), +v.steer.toFixed(2), (v.doorTarget ? 1 : 0) | (v.brk > 0 ? 2 : 0) | (v.hand ? 4 : 0) | (v.rev ? 8 : 0) | (v.flash > 0 ? 16 : 0) | (G.state !== 'drive' ? 32 : 0), v.passengers.length, +v.rpm.toFixed(0), +v.vy.toFixed(2), Route.way || 1, ...Foot.st()]; },
  pump() {
    const now = performance.now(), dt = Math.min(2, (now - this.lastPump) / 1000); this.lastPump = now;
    for (const [id, p] of this.peers) if (now - p.seen > 15000) this.drop(id, 'bağlantısı koptu');
    if (!this.net) return; this.helT -= dt; if (this.helT <= 0) this.hello();
    if (!this.peers.size) { this.evq.length = 0; return; }
    this.sndT -= dt; this.trfT -= dt; const urgent = this.evq.length > 0;
    if (this.sndT <= 0 || (urgent && this.sndT < 0.06)) {
      const s = this.st(), k = s.join(); if (urgent || k !== this.lastSt || now - this.lastStT > 1000) { this.lastSt = k; this.lastStT = now; this.net.send({ i: this.s.id, T: +this.T.toFixed(3), n: ++this.seq, s, e: this.evq.splice(0, 80) }); }
      this.sndT = this.evq.length ? 0 : 0.1;
    }
    // trafiği yürüten: yakınında kendinden sonra gelmiş oyuncu varsa araç yerlerini gönderir
    if (this.trfT <= 0 && !this.follow && this.net.lag < 60000) {
      this.trfT = 0.2; let any = false;
      for (const p of this.peers.values()) { const d = p.s ? Math.hypot(p.van.x - van.x, p.van.z - van.z) : 1e9; p.serve = p.order > this.rank && d < (p.serve ? 450 : 380); if (p.serve) any = true; }
      if (any && now - (this.frameT || 0) < 500) this.net.send({ i: this.s.id, T: +this.T.toFixed(3), c: traffic.cars.map(c => [Math.round(c.x * 10), Math.round(c.z * 10), Math.round(Math.atan2(c.dx, c.dz) * 100), Math.round(c.v * 10), (c.brakeOn ? 1 : 0) | (c.blink > 0 ? 2 : 0) | (c.blink < 0 ? 4 : 0)]) });
    }
  },
  // katılma sırası
  cmp(a, b) { return a.j - b.j || (a.id < b.id ? -1 : 1); },
  snap() { if (!this.on || !this.net || !people) return; const L = people.ps.filter(p => p.nid && !p.foreign && (p.state === 'wait' || p.state === 'hail')); for (let i = 0; i < L.length; i += 60) this.net.send({ i: this.s.id, e: L.slice(i, i + 60).map(p => this.pmsg(p)) }); },
  pmsg(p) { return ['p', p.nid, p.kind === 'hail' ? 1 : 0, +p.x.toFixed(1), +p.z.toFixed(1), +p.g.rotation.y.toFixed(2), p.way, p.stopK === undefined ? -1 : p.stopK, p.s === undefined ? -1 : Math.round(p.s)]; },

  // ---------- alma ----------
  recv(m) {
    if (!m || typeof m !== 'object') return;
    if (m.q) { if (performance.now() - (this.ansT || 0) > 300) { this.ansT = performance.now(); this.hello(); } return; }
    const id = String(m.i || ''); if (!/^[A-Z0-9]{8}$/.test(id) || id === this.s.id) return;
    if (m.x) { this.drop(id, 'odadan çıktı'); return; }
    let p = this.peers.get(id);
    if (m.h) { if (!p) p = this.add(id, m.h); if (p) this.info(p, m.h); }
    if (!p) return; p.seen = performance.now();
    const T = +m.T; if (Number.isFinite(T)) { const d = T - (Date.now() - this.s.epoch) / 1000; if (d > 0.01 && d < 8) { this.s.epoch -= d * 1000; this.save(); } } // saat: en az gecikmeli mesaja göre eşitle
    if (Array.isArray(m.s) && m.n > (p.n || 0)) { p.n = m.n; const s = m.s.map(Number); if (s.length >= 11 && s.every(Number.isFinite)) this.state1(p, s, T); }
    if (Array.isArray(m.c) && p.order !== undefined) { p.cars = m.c; p.carT = T; p.carAt = performance.now(); p.carNew = true; }
    if (Array.isArray(m.e)) for (const e of m.e) if (Array.isArray(e)) try { this.event(p, e); } catch (q) { console.error(q); }
  },
  add(id, h) {
    if (this.peers.size >= this.MAX - 1 || h.v !== this.V) return null;
    const v = new Van(scene, 0xeef0f0), M = v.m; M.g.remove(M.spot, M.spot.target); M.drawCluster = () => { }; v.gear = 1; v.setInside(false); M.g.visible = false;
    const mods = Object.create(Mods); mods.parts = []; mods.mats = null; mods.tk = null; mods.pv = null; mods.vn = v; mods.sv = { mods: {}, color: 'beyaz' };
    const el = document.createElement('div'); el.className = 'ptag'; $('bubbles').appendChild(el);
    const p = { id, van: v, mods, el, j: this.num(h.j, 0, 1e7, 0), seen: performance.now(), earn: 0, carried: 0, trips: 0, name: '' }; this.peers.set(id, p); this.reorder(); this.info(p, h);
    G.toast(`${p.name} odaya katıldı`, 'good'); this.hello(); this.snap(); this.ui(); return p;
  },
  info(p, h) {
    const n = this.clean(h.n, 14) || 'Kaptan'; if (n !== p.name) { p.name = n; p.el.textContent = n; } p.earn = this.num(h.e, -1e7, 1e7, 0); p.carried = this.num(h.c, 0, 1e6, 0); p.trips = this.num(h.t, 0, 1e5, 0);
    const l = h.l || {}, k = JSON.stringify(l).slice(0, 3000); if (k !== p.lk) { p.lk = k; const o = {}; for (const q of MODS) if (l.mods && typeof l.mods[q.k] === 'string') o[q.k] = l.mods[q.k]; p.mods.sv = { mods: o, color: String(l.color), plate: this.clean(l.plate, 11), back: l.back === undefined ? undefined : this.clean(l.back, 24) }; p.horn = Sound.HORNS[l.horn] ? l.horn : 'standart'; p.mods.apply(); p.van.m.glass.opacity = p.van.m.film[0]; }
    this.ui();
  },
  // sıra: odaya erken gelen önde. Sıra numarası kalkış yerini ve trafiği kimin yürüttüğünü belirler
  reorder() { const L = [{ j: this.s.j, id: this.s.id }, ...this.peers.values()].sort(this.cmp); L.forEach((q, i) => { if (q.id === this.s.id) this.rank = i; else q.order = i; }); },
  drop(id, why) {
    const p = this.peers.get(id); if (!p) return; this.peers.delete(id); this.hornStop(p); Kova.birak(p); Yt.kes(p); p.el.remove(); scene.remove(p.van.m.g); if (p.av) p.av.remove();
    const seen = new Set(); p.van.m.g.traverse(o => { if (o.material && !seen.has(o.material)) { seen.add(o.material); if (o.material.map && o.material.map.isCanvasTexture && o.material !== CM.beam) o.material.map.dispose(); } }); for (const m of p.van.m.mirrors) m.rt.dispose();
    for (const q of people.ps) if (q.foreign && q.nid.startsWith(id)) this.adopt(q);
    if (this.follow === p) this.unfollow(); this.reorder(); G.toast(`${p.name} ${why}`, 'info'); this.ui();
  },
  // sahibi giden/uzaklaşan yolcu: bana yakınsa bende kalır, değilse silinir
  adopt(q) { if (Math.hypot(q.x - van.x, q.z - van.z) < 200 && (q.state === 'wait' || q.state === 'hail' || q.state === 'toVan')) q.foreign = false; else q.dead = true; },
  state1(p, s, T) {
    const first = !p.s; p.s = s; p.sT = Number.isFinite(T) ? T : this.T; const v = p.van; p.away = !!(s[6] & 32); p.way = s[10];
    v.doorTarget = s[6] & 1; if ((s[6] & 1) !== p.door) { if (!first && Math.hypot(v.x - van.x, v.z - van.z) < 35) Sound.door(!!(s[6] & 1)); p.door = s[6] & 1; }
    v.brk = s[6] & 2 ? 1 : 0; v.hand = !!(s[6] & 4); v.rev = !!(s[6] & 8); if (s[6] & 16) v.flash = 0.3; v.passengers.length = U.clamp(s[7] | 0, 0, 24); v.rpm = U.clamp(s[8], 700, 4700);
    if (first) { v.x = s[0]; v.z = s[1]; v.yaw = s[2]; v.m.g.visible = true; }
  },
  event(p, e) {
    const k = e[0];
    if (k === 'p') {
      const nid = String(e[1]); if (!/^[A-Z0-9]{8}:\d+$/.test(nid) || people.ps.length > 400 || people.ps.some(q => q.nid === nid)) return; const [x, z, r, way, sk, s] = e.slice(3).map(Number); if (![x, z, r, way, sk, s].every(Number.isFinite)) return;
      const ex = { nid, foreign: true, way }; if (sk >= 0) ex.stopK = sk; if (s >= 0) ex.s = s; people.add(e[2] ? 'hail' : 'wait', x, z, Math.sin(r), Math.cos(r), ex);
    } else if (k === 'b' || k === 'd' || k === 'w') {
      const q = people.ps.find(o => o.nid === e[1]); if (!q) return;
      if (k === 'b') { q.dead = true; } // başkası bindirdi
      else if (k === 'd') { if (q.foreign) this.adopt(q); }
      else if (q.state === 'toVan') { if (p.order < this.rank) { q.state = q.prev; q.claim = this.T + 6; if (q.prev === 'hail') q.setHail(true); } }
      else q.claim = this.T + 6; // yolcu onun minibüsüne yürüyor
    } else if (k === 'v') { const q = people.ps.find(o => o.nid === e[1] || o.hid === e[1]); if (q && !q.dead) Foot.hurt(q, this.num(e[2], -1, 1, 0), this.num(e[3], -1, 1, 1), this.num(e[4], 0, 9, 1), false, e[5] === undefined ? undefined : this.num(e[5], -9, 9, 0)); }
    else if (k === 'o') { const c = p.serve && traffic.cars[e[1] | 0]; if (c && Math.hypot(c.x - p.van.x, c.z - p.van.z) < 230) { c.hit = this.num(e[2], 0, 45, 2); c.empty = c.hit > 5; c.by = p; } }
    else if (k === 'h') { if (e[1]) this.hornStart(p); else this.hornStop(p); }
    else if (k === 'k') { if (p.serve) { traffic.honk(p.van, !!e[1], true); } }
    else if (k === 'q') Cev.guest(e);
    else if (k === 'r') Kova.gelen(p, e);
    else if (k === 'z') Yt.gelen(p, e);
    else if (k === 'a' && e[1] === this.s.id) { const v = Math.round(this.num(e[2], 0, 1e9, 0)); if (v > 0) { G.save.money += v; persist(); G.toast(`${p.name} sana ${U.money(v)} gönderdi`, 'good'); if (Sound.ctx) Sound.ding(); if (G.state === 'menu') renderMenu(); } }
    else if (k === 'f') { p.van.flash = 0.35; if (p.serve) traffic.flash(p.van, true); }
    else if (k === 'i') { const c = p.serve && traffic.cars[e[1] | 0]; if (c && Math.hypot(c.x - p.van.x, c.z - p.van.z) < 20) c.hit = 2.5; }
    else if (k === 'c') { const t = this.clean(e[1], 80); if (t) { G.say(p.van, t, 5); this.log(p.name + ': ' + t); } }
    else if (k === 't') { G.toast(`${p.name} seferi bitirdi · ${U.money(this.num(e[1], -1e6, 1e6, 0))}`, 'info'); }
  },

  // ---------- her kare ----------
  tick(dt) {
    this.frameT = performance.now();
    for (const p of this.peers.values()) {
      if (!p.s) continue; const v = p.van, s = p.s, age = U.clamp(this.T - p.sT, 0, 0.7), far = Math.hypot(s[0] - van.x, s[1] - van.z);
      // gecikmeyi kapat: son bilinen hız ve dönüşle şu anki yeri tahmin et
      const yaw = s[2] + s[4] * age, my = s[2] + s[4] * age / 2, tx = s[0] + (Math.sin(my) * s[3] + Math.cos(my) * s[9]) * age, tz = s[1] + (Math.cos(my) * s[3] - Math.sin(my) * s[9]) * age;
      if (Math.hypot(tx - v.x, tz - v.z) > 12 || far > 900) { v.x = tx; v.z = tz; v.yaw = yaw; }
      else { const go = this.T - p.sT < 0.7 ? dt : 0, k = 1 - Math.exp(-dt * 7); v.x += (Math.sin(v.yaw) * s[3] + Math.cos(v.yaw) * s[9]) * go; v.z += (Math.cos(v.yaw) * s[3] - Math.sin(v.yaw) * s[9]) * go; v.yaw += s[4] * go; v.x += (tx - v.x) * k; v.z += (tz - v.z) * k; v.yaw += U.angDiff(v.yaw, yaw) * k; }
      v.axS = U.lerp(v.axS, U.clamp((s[3] - v.vx) / 0.1, -8, 8), 0.08); v.vx = U.lerp(v.vx, s[3], 1 - Math.exp(-dt * 10)); v.vy = s[9]; v.r = s[4]; v.ayS = U.lerp(v.ayS, U.clamp(s[3] * s[4], -10, 10), 0.08); v.steer += (s[5] - v.steer) * (1 - Math.exp(-dt * 12));
      const vis = far < 1000; v.m.g.visible = vis; if (vis) { v.syncMesh(dt); Foot.peer(p, dt); } else { v.y = terrainH(v.x, v.z); }
      this.hornTick(p);
    }
    // trafik: benden önce gelmiş birinin araçları yakınımdaysa onlara uy
    let L = null; for (const p of this.peers.values()) if (p.order < this.rank && p.carAt && this.frameT - p.carAt < 1500 && p.s && Math.hypot(p.van.x - van.x, p.van.z - van.z) < 460 && (!L || p.order < L.order)) L = p;
    if (L !== this.follow) { if (!L) this.unfollow(); else this.follow = L; }
    this.pump(); this.uiT = (this.uiT || 0) - dt; if (this.uiT <= 0) { this.uiT = 0.5; this.hud(); }
  },
  // takip ederken araçlar sahibinden gelen yere yumuşakça gider
  cars(dt, t) {
    const L = this.follow, C = traffic.cars, age = U.clamp(this.T - L.carT, 0, 0.8), k = 1 - Math.exp(-dt * 8);
    for (let i = 0; i < C.length; i++) {
      const c = C[i], q = L.cars[i]; if (!Array.isArray(q) || !q.every(Number.isFinite)) continue; const yaw = q[2] / 100, v = q[3] / 10, sx = Math.sin(yaw), sz = Math.cos(yaw), x = q[0] / 10 + sx * v * age, z = q[1] / 10 + sz * v * age;
      if (Math.hypot(x - c.x, z - c.z) > 12) { c.x = x; c.z = z; c.dx = sx; c.dz = sz; c.prevYaw = yaw; }
      else { c.x += c.dx * v * dt; c.z += c.dz * v * dt; c.x += (x - c.x) * k; c.z += (z - c.z) * k; const y0 = Math.atan2(c.dx, c.dz), y1 = y0 + U.angDiff(y0, yaw) * k; c.dx = Math.sin(y1); c.dz = Math.cos(y1); }
      c.acc = U.lerp(c.acc, U.clamp((v - c.v) / 0.2, -8, 4), k); c.v = U.lerp(c.v, v, k); c.brakeOn = !!(q[4] & 1); c.blink = q[4] & 2 ? 1 : q[4] & 4 ? -1 : 0; if (c.hit > 0) c.hit -= dt; c.sync(dt, t);
    }
  },
  // ayrılınca araçları oldukları yerden kendim yürütürüm
  unfollow() {
    this.follow = null; for (const c of traffic.cars) { const v = c.v, b = W.laneNear(c.x, c.z, Math.atan2(c.dx, c.dz)); if (!b || b.d > 9) { traffic.trySpawn(c, van, false); continue; } const l = b.l, o = (c.x - b.p.x) * -b.p.dz + (c.z - b.p.z) * b.p.dx; c.place(l, b.s + U.clamp((c.x - b.p.x) * b.p.dx + (c.z - b.p.z) * b.p.dz, -3, 3), l.n > 1 ? (Math.abs(o - W.laneOff(l, 0)) < Math.abs(o - W.laneOff(l, 1)) ? 0 : 1) : 0); c.v = v; c.off = U.clamp(o, -4, 8); c.calcPos(); }
  },
  // trafiğin gördüğü diğer minibüsler
  obst() { const o = []; let i = -2; for (const p of this.peers.values()) if (p.s && !p.away) { const f = p.van.fwd; o.push({ x: p.van.x, z: p.van.z, dx: f.x, dz: f.z, v: p.van.vx, len: 7.2, player: true, id: i-- }); if (p.foot) o.push({ x: p.av.x, z: p.av.z, dx: 0, dz: 1, v: 0, len: 0.8, player: true, id: i-- }); } return o; },
  near(x, z, d) { for (const p of this.peers.values()) if (p.s && Math.hypot(p.van.x - x, p.van.z - z) < d) return true; return false; },
  collide(v) {
    const f = v.fwd, O = [-2.9, -1.0, 0.9, 2.3]; let imp = 0;
    for (const p of this.peers.values()) {
      const w = p.van; if (!p.s || p.away || Math.hypot(w.x - v.x, w.z - v.z) > 9) continue; const g = w.fwd, l = { x: Math.cos(v.yaw), z: -Math.sin(v.yaw) }, wl = { x: Math.cos(w.yaw), z: -Math.sin(w.yaw) };
      const Vx = g.x * w.vx + wl.x * w.vy, Vz = g.z * w.vx + wl.z * w.vy, a = Vx * f.x + Vz * f.z, b = Vx * l.x + Vz * l.z; v.vx -= a; v.vy -= b; // bağıl hızla çarpış
      for (const o of O) for (const q of O) { const dx = v.x + f.x * o - w.x - g.x * q, dz = v.z + f.z * o - w.z - g.z * q, d = Math.hypot(dx, dz); if (d < 2.06 && d > 1e-4) imp = Math.max(imp, v.push(dx / d, dz / d, (2.06 - d) * 0.5)); }
      v.vx += a; v.vy += b;
    }
    return imp;
  },

  // ---------- diğerlerinin kornası ----------
  hornVol(p) { const d = Math.hypot(p.van.x - camera.position.x, p.van.z - camera.position.z); return d > 220 ? 0 : 1 / (1 + (d / 16) ** 1.6); },
  hornStart(p) {
    const c = Sound.ctx; if (!c || !p.s) return; this.hornStop(p); const H = Sound.HORNS[p.horn || 'standart'], vol = this.hornVol(p); if (vol <= 0) return; const t = c.currentTime;
    if (H.mel) { let u = t + 0.02; for (const [f, d] of H.mel) { if (f) Sound.hornChain([f, f * 1.26], Sound.master, 0, u, d, 0.5 * vol, H.k); u += d; } return; }
    const out = c.createGain(); out.gain.value = vol; out.connect(Sound.master); const g = Sound.hornChain(H.f, out, 0, undefined, undefined, undefined, H.k); g.gain.linearRampToValueAtTime(H.vol, t + H.att); let lfo = null;
    if (H.trem) { const a = c.createGain(); g.disconnect(); g.connect(a); a.connect(out); a.gain.value = 0.55; lfo = c.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 9.8; const d = c.createGain(); d.gain.value = 0.42; lfo.connect(d); d.connect(a.gain); lfo.start(); }
    p.hg = { g, out, lfo, rel: H.rel, t0: performance.now() };
  },
  hornTick(p) { if (!p.hg) return; if (performance.now() - p.hg.t0 > 8000) this.hornStop(p); else p.hg.out.gain.setTargetAtTime(this.hornVol(p), Sound.ctx.currentTime, 0.08); },
  hornStop(p) { const q = p.hg; if (!q) return; p.hg = null; const t = Sound.ctx.currentTime; q.g.gain.cancelScheduledValues(t); q.g.gain.setValueAtTime(q.g.gain.value, t); q.g.gain.linearRampToValueAtTime(0, t + q.rel); for (const o of q.g._oscs) o.stop(t + q.rel + 0.05); if (q.lfo) q.lfo.stop(t + q.rel + 0.05); setTimeout(() => q.out.disconnect(), 1200); },

  // ---------- ekran ----------
  tags() {
    const hw = innerWidth / 2, hh = innerHeight / 2;
    for (const p of this.peers.values()) {
      const e = p.el; if (!p.s || G.gar) { e.style.display = 'none'; continue; } const d = Math.hypot(p.van.x - camera.position.x, p.van.z - camera.position.z); if (p.foot) tmpV.copy(p.av.g.position).setY(p.av.g.position.y + 2.1); else tmpV.set(p.van.x, p.van.y + 3.3, p.van.z); tmpV.project(camera);
      if (d > 600 || tmpV.z > 1 || Math.abs(tmpV.x) > 1.05 || Math.abs(tmpV.y) > 1.05) { e.style.display = 'none'; continue; }
      e.style.display = ''; e.style.left = tmpV.x * hw + hw + 'px'; e.style.top = -tmpV.y * hh + hh + 'px'; const t = p.name + (p.away ? ' · beklemede' : d > 60 ? ` · ${Math.round(d / 10) * 10} m` : ''); if (t !== p.tt) { p.tt = t; e.textContent = t; }
    }
  },
  map(x, P, z) { for (const p of this.peers.values()) if (p.s) { const [a, b] = P(p.van.x, p.van.z), f = p.van.fwd, k = 1 / z; x.save(); x.translate(a, b); x.rotate(Math.atan2(f.x, -f.z)); x.fillStyle = '#e83a8c'; x.strokeStyle = '#fff'; x.lineWidth = 2 * k; x.beginPath(); x.moveTo(0, -10 * k); x.lineTo(7 * k, 8 * k); x.lineTo(0, 4 * k); x.lineTo(-7 * k, 8 * k); x.closePath(); x.fill(); x.stroke(); x.restore(); } },
  rows() { return [{ name: this.name() + ' (sen)', earn: this.earn, carried: this.carried, me: 1 }, ...this.peers.values()].sort((a, b) => b.earn - a.earn); },
  fill(el) { el.textContent = ''; this.rows().forEach((r, i) => { const d = document.createElement('div'); if (r.me) d.className = 'me'; for (const t of [`${i + 1}. ${r.name}`, `${r.carried} yolcu`, U.money(r.earn)]) { const s = document.createElement('span'); s.textContent = t; d.appendChild(s); } el.appendChild(d); }); },
  hud() { if (G.state === 'drive') this.fill($('onHud')); else if (G.state === 'menu') this.ui(); },
  ui() { if (!this.on) return; $('onStat2').textContent = this.state !== 'bağlı' ? `Odaya ${this.state}…` : this.peers.size ? `Odada ${this.peers.size + 1} kişi var` : 'Odada tek sen varsın. Kodu arkadaşına gönder'; this.fill($('onList')); },
  log(t) { G.toast('💬 ' + t, 'info'); },
  openChat() { const c = $('chat'); G.keys = {}; Sound.horn(false); Foot.unlock(); c.classList.remove('hidden'); c.focus(); }
};
try { ON.s = JSON.parse(sessionStorage.getItem('kmOnline')); } catch (e) { }
ON.on = !!(ON.s && ON.s.code && ON.s.id) && !PHONE;
if (ON.on) ON.seed(ON.s.code);
