'use strict';
// ---------------------------------------------------------------------------
// Araç ekranı (CarPlay düzeni) + müzik çalar + ses sistemi
// Ekran 1024x600 bir tuvale çizilir, araçtaki ekrana kaplanır; fare ışını ekrana değince tuval noktasına çevrilir.
// Şarkılar: oyuncunun kendi dosyaları (tarayıcı veritabanında, bilgisayardan çıkmaz) ve oyunda üretilen hazır parçalar.
// ---------------------------------------------------------------------------
const SES = { stok: { n: '2 hoparlör', db: 0, g: 0.85, hp: 105, sub: 0, top: 1 }, dolgun: { n: '4 hoparlör + amfi', db: 4, g: 1.1, hp: 60, sub: 0.35, top: 0.5 }, sub: { n: 'Subwoofer', db: 8, g: 1.3, hp: 32, sub: 1, top: 0.2 }, konser: { n: 'Konser sistemi', db: 12, g: 1.6, hp: 24, sub: 1.5, top: 0.1 } };
const CP = {
  LIMIT: 88, app: 'dash', zoom: false, kz: 0, reg: [], list: [], cur: null, scr: 0, mz: 1, t: 0, kick: 0, pasT: 10, mouse: null, act: null, demoT: 0,
  HAZIR: [{ id: 'h1', name: 'Gece Seferi', artist: 'Kanka FM', kind: 'damar' }, { id: 'h2', name: 'Dokuz Sekiz', artist: 'Kanka FM', kind: 'roman' }, { id: 'h3', name: 'Cam Titreten', artist: 'Kanka FM', kind: 'bas' }, { id: 'h4', name: 'Halay Başı', artist: 'Kanka FM', kind: 'halay' }],
  get o() { return G.save.cp || (G.save.cp = { vol: 10, bas: 2, mid: 0, tiz: 0, sub: 6, shuf: false, rep: false }); },
  get sys() { return SES[Mods.get('ses')] || SES.stok; },
  get on() { return !!this.cur && (this.cur.yt ? !!this.vid && this.vid.want : !!this.el && !this.el.paused); },
  // çalan kaynak: dosya/hazır parça (el) ya da YouTube oynatıcısı (vid)
  get pos() { return this.cur ? this.cur.yt ? this.vid ? this.vid.pos : 0 : this.el ? this.el.currentTime : 0 : 0; },
  get len() { const r = this.cur; if (!r) return 0; const d = r.yt ? this.vid ? this.vid.dur : 0 : this.el ? this.el.duration : 0; return Number.isFinite(d) && d || r.dur || 0; },
  sar(s) { if (this.cur.yt) { if (this.vid) this.vid.seek(s); } else this.el.currentTime = s; },
  cal(b) { if (this.cur && this.cur.yt) { if (this.vid) { if (b) this.vid.play(); else this.vid.pause(); } } else if (b) this.el.play().catch(() => { }); else this.el.pause(); },
  ortak() { this.chain(); return this.N.lim; },
  all() { return this.list.concat(this.HAZIR); },
  // direksiyondaki kaptanın kulağındaki ses düzeyi
  db() { return this.on && this.o.vol > 0 && G.state === 'drive' ? 50 + this.o.vol * 1.7 + this.sys.db : 0; },

  // ---------- şarkı deposu ----------
  idb() { return this.dbp || (this.dbp = new Promise((ok, no) => { const r = indexedDB.open('kankaMuzik', 1); r.onupgradeneeded = () => r.result.createObjectStore('m', { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })); },
  async tx(mode, f) { const d = await this.idb(); return new Promise((ok, no) => { const t = d.transaction('m', mode), r = f(t.objectStore('m')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); },
  async init() {
    this.file = document.createElement('input'); this.file.type = 'file'; this.file.multiple = true; this.file.accept = 'audio/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac'; this.file.onchange = () => { const L = [...this.file.files]; this.file.value = ''; this.add(L); };
    this.bind(); this.card(); this.acildi = this.tx('readonly', s => s.getAll()).then(L => { this.list = L; }, console.error); await this.acildi; this.card();
  },
  card() { const e = $('mzInfo'); if (e) e.textContent = this.list.length ? `${this.list.length} şarkın yüklü. Araçta K tuşuyla ekranı aç` : 'Bilgisayarındaki şarkıları seç, araçta çalsın. Araçta K tuşuyla ekranı aç'; },
  async add(files) {
    let n = 0, bad = 0, first = null;
    for (const f of files) {
      try {
        const g = await this.tag(f).catch(() => ({})), dur = await this.dur(f), nm = f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim(), k = nm.split(' - ');
        const r = { name: (g.name || (k.length > 1 ? k.slice(1).join(' - ') : nm)).slice(0, 90), artist: (g.artist || (k.length > 1 ? k[0] : 'Benim müziğim')).slice(0, 60), dur, blob: f.slice(0, f.size, f.type), cov: g.cov || null };
        r.id = await this.tx('readwrite', s => s.add(r)); this.list.push(r); first = first || r; n++;
      } catch (e) { console.warn(f.name, e && e.message); bad++; }
    }
    this.card(); this.t = 0; if (n) { G.toast(`${n} şarkı eklendi`, 'good'); if (G.state === 'drive' || G.state === 'pause') this.play(first); } if (bad) G.toast(`${bad} dosya açılamadı`, 'bad');
  },
  dur(f) { return new Promise((ok, no) => { const a = new Audio(), u = URL.createObjectURL(f), end = (e) => { clearTimeout(t); a.onloadedmetadata = a.onerror = null; a.removeAttribute('src'); URL.revokeObjectURL(u); e ? no(new Error(e)) : 0; }, t = setTimeout(() => end('zaman'), 10000); a.preload = 'metadata'; a.onloadedmetadata = () => { const d = a.duration; end(); ok(Number.isFinite(d) ? d : 0); }; a.onerror = () => end('çalınamıyor'); a.src = u; }); },
  // MP3 etiketi: şarkı adı, sanatçı, kapak
  async tag(f) {
    const h = new Uint8Array(await f.slice(0, 10).arrayBuffer()), o = {}; if (h[0] !== 73 || h[1] !== 68 || h[2] !== 51) return o;
    const ss = (a, i) => (a[i] & 127) << 21 | (a[i + 1] & 127) << 14 | (a[i + 2] & 127) << 7 | a[i + 3] & 127, v = h[3], b = new Uint8Array(await f.slice(10, 10 + Math.min(ss(h, 6), 6e6)).arrayBuffer()), H = v === 2 ? 6 : 10;
    const txt = (a, e) => new TextDecoder(['windows-1254', 'utf-16', 'utf-16be', 'utf-8'][e] || 'utf-8').decode(a).replace(/\0.*$/s, '').trim();
    for (let i = 0; i + H < b.length;) {
      const id = String.fromCharCode(...b.slice(i, i + (v === 2 ? 3 : 4))); if (!/^[A-Z0-9]{3,4}$/.test(id)) break;
      const n = v === 2 ? b[i + 3] << 16 | b[i + 4] << 8 | b[i + 5] : v === 4 ? ss(b, i + 4) : (b[i + 4] << 24 | b[i + 5] << 16 | b[i + 6] << 8 | b[i + 7]) >>> 0, d = b.subarray(i + H, i + H + n); i += H + n; if (!n || d.length < 2) continue;
      if (id === 'TIT2' || id === 'TT2') o.name = txt(d.subarray(1), d[0]); else if (id === 'TPE1' || id === 'TP1') o.artist = txt(d.subarray(1), d[0]);
      else if ((id === 'APIC' || id === 'PIC') && !o.cov) {
        let j = 1; if (v === 2) j = 4; else { while (j < d.length && d[j]) j++; j++; } j++; if (d[0] === 1 || d[0] === 2) { while (j + 1 < d.length && (d[j] || d[j + 1])) j += 2; j += 2; } else { while (j < d.length && d[j]) j++; j++; }
        try { const im = await createImageBitmap(new Blob([d.slice(j)])), c = document.createElement('canvas'); c.width = c.height = 300; const s = Math.min(im.width, im.height); c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 300, 300); o.cov = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85)); } catch (e) { }
      }
    }
    return o;
  },
  async del(r) { if (this.cur === r) this.stop(); this.list = this.list.filter(q => q !== r); this.card(); this.t = 0; await this.tx('readwrite', s => s.delete(r.id)).catch(console.error); },

  // ---------- ses zinciri ----------
  // ekolayzer -> hoparlör sınırı (küçük hoparlör bas veremez, zorlanınca cızırdar) + ayrı subwoofer -> araç gövdesi -> sınırlayıcı
  chain() {
    Sound.init(); const c = Sound.ctx; if (!c) return false; if (this.N) return true;
    const bq = (t, f, q) => { const n = c.createBiquadFilter(); n.type = t; n.frequency.value = f; if (q) n.Q.value = q; return n; }, ga = v => { const n = c.createGain(); n.gain.value = v; return n; }, N = this.N = {};
    this.el = new Audio(); this.el.onended = () => this.next(1, true); this.el.onerror = () => { if (this.cur && this.el.getAttribute('src')) { G.toast('Bu şarkı çalınamadı', 'bad'); this.stop(); } };
    N.src = c.createMediaElementSource(this.el); N.lo = bq('lowshelf', 120); N.mid = bq('peaking', 1000, 0.7); N.hi = bq('highshelf', 5500); N.vol = ga(0); N.hp = bq('highpass', 100, 0.7); N.drv = ga(1); N.ws = c.createWaveShaper(); N.back = ga(1);
    { const v = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1; v[i] = Math.abs(x) < 0.6 ? x : Math.sign(x) * (0.6 + 0.4 * Math.tanh((Math.abs(x) - 0.6) / 0.4)); } N.ws.curve = v; N.ws.oversample = '2x'; }
    N.s1 = bq('lowpass', 110, 0.6); N.sg = ga(0); N.cab = bq('lowpass', 20000, 0.4); N.out = ga(1); N.lim = c.createDynamicsCompressor(); N.lim.threshold.value = -5; N.lim.knee.value = 4; N.lim.ratio.value = 16; N.lim.attack.value = 0.003; N.lim.release.value = 0.12;
    N.an = c.createAnalyser(); N.an.fftSize = 1024; N.an.smoothingTimeConstant = 0.7; N.fq = new Uint8Array(512);
    N.src.connect(N.lo); N.lo.connect(N.mid); N.mid.connect(N.hi); N.hi.connect(N.an); N.hi.connect(N.vol); N.vol.connect(N.hp); N.hp.connect(N.drv); N.drv.connect(N.ws); N.ws.connect(N.back); N.back.connect(N.cab); N.vol.connect(N.s1); N.s1.connect(N.sg); N.sg.connect(N.cab); N.cab.connect(N.out); N.out.connect(N.lim); N.son = ga(0.92); N.lim.connect(N.son); N.son.connect(c.destination);
    return true;
  },
  async play(r) {
    if (!r || !this.chain()) return; const k = this.tok = (this.tok || 0) + 1; this.cur = r; this.el.pause(); this.t = 0; this.held = false;
    if (r.yt) {
      this.want = true; if (!this.vid) this.vid = new Vid('YouTube', { end: () => this.next(1, true), kendi: b => { this.want = b; this.held = false; this.t = 0; }, ad: (a, k2, d) => { if (this.cur && this.cur.yt) Yt.bilgi(this.cur, a, k2, d); }, blok: () => G.toast('Çalması için videoya bir kez tıkla', 'info'), err: k2 => { G.toast(Yt.HATA[k2] || 'Bu video çalınamadı', 'bad'); this.stop(); } }); this.vid.open(r.yt, 0, true); return;
    }
    if (this.vid) { this.vid.kill(); this.vid = null; }
    let b = r.blob; if (!b) { this.yuk = true; try { b = r.blob = await this.hazir(r); } catch (e) { console.error(e); } this.yuk = false; if (k !== this.tok) return; if (!b) return this.stop(); }
    if (this.url) URL.revokeObjectURL(this.url); this.el.src = this.url = URL.createObjectURL(b); this.want = true;
    this.el.play().catch(e => { if (e.name !== 'AbortError') console.warn('müzik', e.message); }); this.t = 0;
  },
  stop() { this.tok = (this.tok || 0) + 1; this.want = false; this.cur = null; if (this.vid) { this.vid.kill(); this.vid = null; } if (this.el) { this.el.pause(); this.el.removeAttribute('src'); } this.t = 0; },
  toggle() { if (this.yuk) return; if (!this.cur) return this.play(this.all()[0]); Sound.init(); this.want = !this.on; this.cal(this.want); this.t = 0; },
  next(d, auto) {
    const L = this.all(), o = this.o, i = L.indexOf(this.cur); if (auto && o.rep && this.cur) { this.sar(0); this.cal(true); return; }
    if (d < 0 && this.pos > 4) { this.sar(0); return; }
    let j = (i + d + L.length) % L.length; if (o.shuf && L.length > 1) do j = U.randInt(0, L.length - 1); while (j === i); this.play(L[j]);
  },
  setVol(v) { this.o.vol = U.clamp(Math.round(v), 0, 30); this.t = 0; this.volT = G.time; clearTimeout(this.sv); this.sv = setTimeout(persist, 600); },
  // garajda ses sistemini dinlet
  demo() { if (!this.on) { this.dem = true; this.play(this.HAZIR[2]); } this.demoT = 9; },

  tick(dt) {
    const N = this.N; this.kz += ((this.zoom && G.state === 'drive' ? 1 : 0) - this.kz) * (1 - Math.exp(-dt * 8)); if (this.kz < 0.001) this.kz = 0;
    if (this.zoom && (Foot.on || G.camMode !== 1 || Cev.cur && Cev.cur.st === 'sor')) this.setZoom(false);
    if (N) {
      const c = Sound.ctx, t = c.currentTime, o = this.o, S = this.sys, gar = !!G.gar, dr = G.state === 'drive' || G.state === 'pause' || G.state === 'summary';
      if (gar && this.demoT > 0) { this.demoT -= dt; if (this.demoT <= 0 && this.dem) { this.dem = false; this.stop(); } } else if (!gar && this.dem) { this.dem = false; this.stop(); }
      if (this.cur && !this.yuk && this.want) { const ok = dr || gar && this.demoT > 0; if (!ok && this.on) { this.cal(false); this.held = true; } else if (ok && this.held) { this.held = false; this.cal(true); } }
      const set = (p, v, k) => p.setTargetAtTime(v, t, k || 0.05), vol = gar ? Math.max(o.vol, 16) : o.vol, v = Math.pow(vol / 30, 1.1) * S.g * G.save.vol / 100;
      set(N.lo.gain, o.bas * 1.5); set(N.mid.gain, o.mid * 1.5); set(N.hi.gain, o.tiz * 1.5); set(N.hp.frequency, S.hp);
      // küçük hoparlörü sonuna kadar açınca patlama
      const zor = 1 + Math.max(0, vol - 21) / 9 * S.top * 3.2; set(N.drv.gain, zor); set(N.back.gain, 1 / Math.pow(zor, 0.85)); set(N.sg.gain, S.sub * o.sub / 6 * 0.5); set(N.vol.gain, v * (G.state === 'pause' ? 0.35 : 1));
      const ic = gar || G.camMode === 1 && !Foot.on, d = Math.hypot(camera.position.x - van.x, camera.position.z - van.z), ac = van.door; set(N.cab.frequency, ic ? 20000 : 380 + ac * 5200, 0.1); set(N.out.gain, ic ? 1 : (0.75 + ac * 0.35) / (1 + Math.pow(Math.max(0, d - 4) / 13, 1.5)), 0.1);
      if (this.vid) this.vid.vol(100 * Math.pow(vol / 30, 1.1) * Math.min(1, S.g * 0.8) * G.save.vol / 100 * (G.state === 'pause' ? 0.35 : 1) * (ic ? 1 : (0.5 + ac * 0.4) / (1 + Math.pow(Math.max(0, d - 4) / 13, 1.5))));
      let k = 0; if (this.on) { N.an.getByteFrequencyData(N.fq); k = (N.fq[1] + N.fq[2]) / 510; } const pw = this.on ? U.clamp((vol - 8) / 22, 0, 1) * (0.25 + S.sub * 0.6) : 0; this.kick = U.lerp(this.kick, k * k * pw, 1 - Math.exp(-dt * 30));
      // yolcular
      if (G.state === 'drive' && van.passengers.length && this.db() > 94) { this.pasT -= dt; if (this.pasT <= 0) { this.pasT = U.rand(13, 22); if (Math.random() < 0.6) { G.say(van, U.pick(['Kaptan kıs şunu biraz!', 'Kulağım gitti kaptan!', 'Telefonla konuşuyorum ya!', 'Düğün mü var kaptan?'])); G.rate(-0.04); } else G.say(van, U.pick(['Aç kaptan aç!', 'Müzik güzelmiş kaptan', 'Ohh, işte bu!'])); } }
    }
    if (G.state !== 'drive' && G.state !== 'pause') return; this.t -= dt; if (this.t > 0 || G.camMode !== 1 || Foot.on) return; this.t = this.act || this.zoom && (this.on || this.hov) ? 0.05 : this.on ? 0.12 : 0.25; this.paint();
  },

  // ---------- fare ve tuşlar ----------
  setZoom(b) {
    if (b === this.zoom) return; if (b) { this.cam0 = G.camMode; G.camMode = 1; G.mYaw = G.mPitch = 0; } else { if (G.camMode === 1 && this.cam0 !== undefined) G.camMode = this.cam0; this.cam0 = undefined; }
    this.zoom = b; this.t = 0; document.body.classList.toggle('cpz', b);
  },
  key(e) {
    if (Foot.on) return false; const c = e.code;
    if (c === 'KeyK') this.setZoom(!this.zoom); else if (c === 'KeyJ') this.toggle(); else if (c === 'KeyO' || c === 'KeyI') { this.setVol(this.o.vol + (c === 'KeyO' ? 2 : -2)); if (G.camMode !== 1) G.toast(`Ses ${this.o.vol}`, 'info'); } else return false; return true;
  },
  ray(e) {
    if (G.state !== 'drive' || G.camMode !== 1 || Foot.on || PHONE && !e.isTrusted) return null; const R = this.rc || (this.rc = new THREE.Raycaster()), h = R.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, camera) || R.intersectObject(van.m.scr)[0]; return h ? { x: h.uv.x * 1024, y: (1 - h.uv.y) * 600 } : null;
  },
  bind() {
    const cv = $('c'), at = p => { for (let i = this.reg.length - 1; i >= 0; i--) { const r = this.reg[i]; if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return r; } return null; };
    cv.addEventListener('mousedown', e => { const p = this.ray(e); if (!p) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.button !== 0) return; const r = at(p); this.act = { r, p, m: 0, s0: this.scr }; if (r && r.drag) r.drag(p); this.mouse = p; this.t = 0; }, true);
    addEventListener('mousemove', e => {
      const p = this.ray(e), a = this.act, h = !!p; if (h !== !!this.hov) { this.hov = h; if (!h) this.t = 0; } this.mouse = p; if (h || a) cv.style.cursor = p && at(p) ? 'pointer' : ''; else if (cv.style.cursor) cv.style.cursor = '';
      if (a && p) { a.m = Math.max(a.m, Math.hypot(p.x - a.p.x, p.y - a.p.y)); if (a.r && a.r.drag) a.r.drag(p); else if (this.app === 'music' && a.m > 10) this.scr = a.s0 - (p.y - a.p.y); this.t = Math.min(this.t, 0.02); }
    });
    addEventListener('mouseup', () => { const a = this.act; if (!a) return; this.act = null; this.t = 0; if (a.r && a.r.fn && a.m < 14) a.r.fn(); });
    cv.addEventListener('wheel', e => { const p = this.ray(e); if (!p) return; e.stopImmediatePropagation(); e.preventDefault(); if (this.app === 'music') this.scr += e.deltaY * 0.7; else if (this.app === 'map' || this.app === 'dash' && p.x < 690) this.mz = U.clamp(this.mz * (e.deltaY < 0 ? 1.2 : 1 / 1.2), 0.35, 3); else this.setVol(this.o.vol + (e.deltaY < 0 ? 1 : -1)); this.t = 0; }, { capture: true, passive: false });
    $('mzAdd').onclick = () => { Sound.init(); this.file.click(); };
  },

  // ---------- çizim ----------
  paint() { van.m.drawScreen(x => { try { this.draw(x); } catch (e) { if (!this.err) { this.err = true; console.error(e); } } }); },
  still(x) { x.fillStyle = '#0b1020'; x.fillRect(0, 0, 1024, 600); x.fillStyle = '#fff'; x.font = 'bold 60px Segoe UI, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Kanka Minibüs', 512, 300); },
  rr(x, X, Y, w, h, r) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); },
  box(x, X, Y, w, h, r, c) { this.rr(x, X, Y, w, h, r); x.fillStyle = c; x.fill(); },
  txt(x, t, X, Y, s, c, o) { o = o || {}; x.font = `${o.w || 600} ${s}px Segoe UI, Arial`; x.fillStyle = c || '#fff'; x.textAlign = o.a || 'left'; x.textBaseline = 'middle'; t = String(t); if (o.max && x.measureText(t).width > o.max) { while (t.length > 1 && x.measureText(t + '…').width > o.max) t = t.slice(0, -1); t = t.trimEnd() + '…'; } x.fillText(t, X, Y); },
  btn(X, Y, w, h, fn, drag) { this.reg.push({ x: X, y: Y, w, h, fn, drag }); const m = this.mouse; return !!m && m.x >= X && m.x <= X + w && m.y >= Y && m.y <= Y + h; },
  pill(x, X, Y, w, h, t, fn, on) { const hv = this.btn(X, Y, w, h, fn); this.box(x, X, Y, w, h, 16, on ? '#0a84ff' : hv ? 'rgba(255,255,255,.26)' : 'rgba(255,255,255,.14)'); this.txt(x, t, X + w / 2, Y + h / 2 + 1, 24, '#fff', { a: 'center', max: w - 16 }); },
  ico(x, k, X, Y, s) {
    const C = { map: ['#5fd06a', '#2f9be8'], music: ['#ff5a6e', '#f02d4b'], now: ['#ff8a5a', '#e0304f'], ses: ['#4a4e57', '#1c1e23'], sefer: ['#ffb340', '#f07f1a'], arac: ['#4aa8ff', '#1560d8'] }[k], g = x.createLinearGradient(X, Y, X, Y + s); g.addColorStop(0, C[0]); g.addColorStop(1, C[1]); this.box(x, X, Y, s, s, s * 0.23, g);
    x.save(); x.translate(X + s / 2, Y + s / 2); x.scale(s / 100, s / 100); x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 7; x.lineCap = x.lineJoin = 'round'; x.beginPath();
    if (k === 'map') { x.moveTo(0, -30); x.lineTo(24, 28); x.lineTo(0, 15); x.lineTo(-24, 28); x.closePath(); x.fill(); }
    else if (k === 'music') this.note(x, 0, 0, 1);
    else if (k === 'now') { for (const [i, h] of [[-27, 18], [-9, 38], [9, 26], [27, 12]]) { x.moveTo(i, -h); x.lineTo(i, h); } x.stroke(); }
    else if (k === 'ses') { for (const [i, h] of [[-24, 10], [0, -14], [24, 4]]) { x.moveTo(i, -30); x.lineTo(i, 30); } x.lineWidth = 5; x.stroke(); for (const [i, h] of [[-24, 10], [0, -14], [24, 4]]) { x.beginPath(); x.arc(i, h, 9, 0, 7); x.fill(); } }
    else if (k === 'sefer') { x.arc(-20, 22, 8, 0, 7); x.fill(); x.beginPath(); x.arc(20, -22, 8, 0, 7); x.fill(); x.beginPath(); x.moveTo(-8, 22); x.bezierCurveTo(40, 22, -40, -22, 8, -22); x.stroke(); }
    else { this.rr(x, -24, -32, 48, 58, 9); x.fill(); x.fillStyle = C[1]; x.fillRect(-18, -22, 36, 22); x.beginPath(); x.arc(-13, 14, 5, 0, 7); x.arc(13, 14, 5, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(-20, 26, 10, 9); x.fillRect(10, 26, 10, 9); }
    x.restore();
  },
  note(x, X, Y, k) { x.save(); x.translate(X, Y); x.scale(k, k); x.beginPath(); x.ellipse(-16, 23, 11, 8.5, -0.35, 0, 7); x.ellipse(19, 16, 11, 8.5, -0.35, 0, 7); x.fill(); x.beginPath(); x.moveTo(-8, 22); x.lineTo(-8, -22); x.lineTo(27, -30); x.lineTo(27, 15); x.lineWidth = 6; x.stroke(); x.beginPath(); x.moveTo(-8, -22); x.lineTo(27, -30); x.lineTo(27, -17); x.lineTo(-8, -9); x.fill(); x.restore(); },
  cover(x, r, X, Y, s) {
    x.save(); this.rr(x, X, Y, s, s, s * 0.08); x.clip(); if (r && r.yt && !r.img && !r.imgL) { r.imgL = true; const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => { const c = document.createElement('canvas'), q = Math.min(i.width, i.height) * 0.75; c.width = c.height = 300; c.getContext('2d').drawImage(i, (i.width - q) / 2, (i.height - q) / 2, q, q, 0, 0, 300, 300); r.img = c; this.t = 0; }; i.src = `https://i.ytimg.com/vi/${r.yt}/hqdefault.jpg`; } if (r && r.cov && !r.img && !r.imgL) { r.imgL = true; createImageBitmap(r.cov).then(i => { r.img = i; this.t = 0; }).catch(() => { }); }
    if (r && r.img) x.drawImage(r.img, X, Y, s, s); else { let h = 0; for (const c of r ? r.name : 'x') h = (h * 31 + c.charCodeAt(0)) % 360; const g = x.createLinearGradient(X, Y, X + s, Y + s); g.addColorStop(0, r ? `hsl(${h} 60% 48%)` : '#3a3f4c'); g.addColorStop(1, r ? `hsl(${(h + 50) % 360} 65% 24%)` : '#20232c'); x.fillStyle = g; x.fillRect(X, Y, s, s); x.fillStyle = x.strokeStyle = 'rgba(255,255,255,.85)'; this.note(x, X + s / 2, Y + s / 2, s / 130); } x.restore();
  },
  ctrl(x, cx, cy, k) {
    const tri = (X, Y, s, d) => { x.beginPath(); x.moveTo(X - d * s * 0.5, Y - s * 0.62); x.lineTo(X + d * s * 0.6, Y); x.lineTo(X - d * s * 0.5, Y + s * 0.62); x.closePath(); x.fill(); };
    for (const d of [-1, 1]) { const X = cx + d * 92 * k, h = this.btn(X - 38 * k, cy - 38 * k, 76 * k, 76 * k, () => this.next(d)); x.fillStyle = h ? '#fff' : '#d4d8e0'; tri(X - d * 9 * k, cy, 25 * k, d); tri(X + d * 12 * k, cy, 25 * k, d); }
    const h = this.btn(cx - 44 * k, cy - 44 * k, 88 * k, 88 * k, () => this.toggle()); x.fillStyle = h ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.1)'; x.beginPath(); x.arc(cx, cy, 44 * k, 0, 7); x.fill(); x.fillStyle = '#fff';
    if (this.yuk) { x.strokeStyle = '#fff'; x.lineWidth = 5 * k; const a = performance.now() / 160; x.beginPath(); x.arc(cx, cy, 20 * k, a, a + 4.4); x.stroke(); } else if (this.on) { x.fillRect(cx - 16 * k, cy - 20 * k, 11 * k, 40 * k); x.fillRect(cx + 5 * k, cy - 20 * k, 11 * k, 40 * k); } else tri(cx + 3 * k, cy, 36 * k, 1);
  },
  slider(x, X, Y, w, v, a, b, f, c) { const k = U.clamp((v - a) / (b - a), 0, 1), z = a < 0 ? -a / (b - a) : 0; this.btn(X - 14, Y - 26, w + 28, 52, null, p => f(a + U.clamp((p.x - X) / w, 0, 1) * (b - a))); this.box(x, X, Y - 5, w, 10, 5, 'rgba(255,255,255,.2)'); const l = Math.min(k, z), r = Math.max(k, z); if (r - l > 0.005) this.box(x, X + w * l, Y - 5, w * (r - l), 10, 5, c || '#fff'); x.fillStyle = '#fff'; x.beginPath(); x.arc(X + w * k, Y, 15, 0, 7); x.fill(); },
  mmss(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },

  draw(x) {
    this.reg = []; const g = x.createLinearGradient(0, 0, 1024, 600); g.addColorStop(0, '#16325a'); g.addColorStop(0.55, '#2a2350'); g.addColorStop(1, '#4b1f45'); x.fillStyle = g; x.fillRect(0, 0, 1024, 600);
    this[{ dash: 'sDash', grid: 'sGrid', map: 'sMap', music: 'sMusic', now: 'sNow', ses: 'sSes', sefer: 'sSefer', arac: 'sArac' }[this.app]](x);
    // yan çubuk
    x.fillStyle = 'rgba(6,8,14,.94)'; x.fillRect(0, 0, 104, 600); this.txt(x, U.hhmm(G.clock), 52, 38, 30, '#fff', { a: 'center', w: 700 }); x.fillStyle = '#fff'; for (let i = 0; i < 4; i++) x.fillRect(25 + i * 8, 76 - i * 4, 5, 6 + i * 4); this.txt(x, '5G', 75, 73, 19, '#fff', { a: 'center' });
    [['map', 112], ['music', 206], ['ses', 300], ['sefer', 394]].forEach(([k, y]) => { const a = this.app === k || k === 'music' && this.app === 'now'; if (a) this.box(x, 0, y + 14, 5, 44, 2.5, '#fff'); this.btn(8, y - 6, 88, 86, () => this.go(k)); this.ico(x, k, 16, y, 72); });
    const hv = this.btn(8, 498, 88, 94, () => this.go(this.app === 'dash' ? 'grid' : 'dash')); this.box(x, 22, 516, 60, 60, 16, hv ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.14)'); if (this.app === 'dash') for (let i = 0; i < 9; i++) this.box(x, 34 + i % 3 * 14, 528 + (i / 3 | 0) * 14, 9, 9, 3, '#fff'); else { this.box(x, 34, 530, 20, 32, 4, '#fff'); this.box(x, 58, 530, 13, 14, 4, '#fff'); this.box(x, 58, 548, 13, 14, 4, '#fff'); }
    // ses göstergesi
    if (G.time - (this.volT === undefined ? -9 : this.volT) < 1.6 && this.app !== 'now' && this.app !== 'ses') { this.box(x, 364, 20, 400, 62, 31, 'rgba(10,12,20,.92)'); this.txt(x, 'Ses', 392, 52, 24); this.box(x, 448, 47, 230, 10, 5, 'rgba(255,255,255,.25)'); if (this.o.vol) this.box(x, 448, 47, 230 * this.o.vol / 30, 10, 5, '#fff'); this.txt(x, this.o.vol, 740, 52, 26, '#fff', { a: 'right', w: 700 }); }
    if (this.act && this.mouse) { x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(this.mouse.x, this.mouse.y, 24, 0, 7); x.fill(); }
  },
  go(k) { this.app = k; this.sil = null; this.t = 0; },

  // --- harita ---
  turn() {
    if (!G.trip || !G.proj) return null; const s = G.proj.s; for (let d = 5; d < 600; d += 10) { const a = Route.at(s + d); if (s + d + 32 > Route.total) break; const b = Route.at(s + d + 32), c = a.dx * b.dx + a.dz * b.dz; if (c < 0.72) return { d: d + 12, r: b.dx * -a.dz + b.dz * a.dx > 0 ? 1 : -1 }; } return null;
  },
  road(e) { return e._bb || (e._bb = e.pts.reduce((b, p) => [Math.min(b[0], p.x), Math.min(b[1], p.z), Math.max(b[2], p.x), Math.max(b[3], p.z)], [1e9, 1e9, -1e9, -1e9])); },
  harita(x, X, Y, w, h, r, ay) {
    const nt = DAY.night > 0.3, z = this.mz * 1.7, cx = X + w / 2, cy = Y + h * ay, R = Math.hypot(w, h) / z; x.save(); this.rr(x, X, Y, w, h, r); x.clip(); x.fillStyle = nt ? '#1b2433' : '#e9e4d6'; x.fillRect(X, Y, w, h); x.translate(cx, cy); x.rotate(van.yaw + Math.PI); x.scale(z, z); x.translate(-van.x, -van.z);
    const M = MAP; if (mapCanvas) { const a = Math.max(0, (van.x - R - M.minX) * M.sc), b = Math.max(0, (van.z - R - M.minZ) * M.sc), c = Math.min(M.w, (van.x + R - M.minX) * M.sc) - a, d = Math.min(M.h, (van.z + R - M.minZ) * M.sc) - b; if (c > 1 && d > 1) x.drawImage(mapCanvas, a, b, c, d, a / M.sc + M.minX, b / M.sc + M.minZ, c / M.sc, d / M.sc); } if (nt) { x.fillStyle = 'rgba(14,22,38,.8)'; x.fillRect(van.x - R, van.z - R, R * 2, R * 2); }
    x.lineCap = x.lineJoin = 'round'; const near = W.edges.filter(e => { const b = this.road(e); return b[2] > van.x - R && b[0] < van.x + R && b[3] > van.z - R && b[1] < van.z + R; });
    for (const av of [false, true]) { x.strokeStyle = nt ? (av ? '#6d6238' : '#46536a') : av ? '#ffd879' : '#ffffff'; for (const e of near) { if (!!e.av !== av) continue; x.lineWidth = Math.max(e.hw * 2, 5 / z); x.beginPath(); for (const p of e.pts) x.lineTo(p.x, p.z); x.stroke(); } }
    if (W.mode === 'hat') { x.beginPath(); for (const p of Route.pts) x.lineTo(p.x, p.z); x.strokeStyle = '#0b4fb3'; x.lineWidth = 13 / z; x.stroke(); x.strokeStyle = '#2f8dff'; x.lineWidth = 8 / z; x.stroke(); for (const st of W.stops) { const a = Route.at(st.s); x.fillStyle = '#fff'; x.strokeStyle = '#0b4fb3'; x.lineWidth = 3 / z; x.beginPath(); x.arc(a.x, a.z, 8 / z, 0, 7); x.fill(); x.stroke(); } }
    if (Cev.cur && Cev.cur.st === 'var') { x.fillStyle = '#e02020'; x.strokeStyle = '#fff'; x.lineWidth = 3 / z; x.beginPath(); x.arc(Cev.cur.post.x, Cev.cur.post.z, 10 / z, 0, 7); x.fill(); x.stroke(); }
    x.restore(); x.save(); x.translate(cx, cy); x.fillStyle = '#0a84ff'; x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -24); x.lineTo(18, 20); x.lineTo(0, 10); x.lineTo(-18, 20); x.closePath(); x.fill(); x.stroke(); x.restore();
  },
  nextStop() { const t = G.trip; if (!t || !G.proj) return null; const i = Math.min(t.idx, t.stops.length - 1), s = t.stops[i]; return { n: s.name, m: Math.max(0, Math.round((s.s - G.proj.s) / 10) * 10), p: U.hhmm(t.planned[i]), last: i === t.stops.length - 1, dep: t.departed }; },
  arrow(x, X, Y, s, r) { x.save(); x.translate(X, Y); x.scale(s * r, s); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 0.2; x.lineJoin = x.lineCap = 'round'; x.beginPath(); x.moveTo(-0.3, 0.5); x.lineTo(-0.3, -0.05); x.quadraticCurveTo(-0.3, -0.2, -0.12, -0.2); x.lineTo(0.15, -0.2); x.stroke(); x.beginPath(); x.moveTo(0.15, -0.52); x.lineTo(0.52, -0.2); x.lineTo(0.15, 0.12); x.closePath(); x.fill(); x.restore(); },
  banner(x, X, Y, w) { const q = this.turn(), n = this.nextStop(), st = $('street').textContent; this.box(x, X, Y, w, 86, 20, 'rgba(18,24,36,.93)'); if (q && n.dep) { this.arrow(x, X + 46, Y + 43, 50, q.r); this.txt(x, q.d < 30 ? 'Şimdi' : Math.round(q.d / 10) * 10 + ' m', X + 88, Y + 28, 30, '#fff', { w: 700 }); this.txt(x, q.r > 0 ? 'Sağa dön' : 'Sola dön', X + 88, Y + 60, 22, '#c8d2e2'); } else { this.txt(x, st || (n ? 'Ara sokak' : CITY.name), X + 22, Y + 30, 28, '#fff', { w: 700, max: w - 40 }); this.txt(x, n ? 'Düz devam et' : 'Serbest gezme', X + 22, Y + 61, 21, '#c8d2e2'); } },
  sMap(x) {
    this.harita(x, 104, 0, 920, 600, 0, 0.64); this.banner(x, 120, 16, 340); const n = this.nextStop(); if (n) { this.box(x, 120, 500, 480, 84, 20, 'rgba(18,24,36,.93)'); this.txt(x, n.n, 142, 528, 28, '#fff', { w: 700, max: 440 }); this.txt(x, `${n.m} m · plan ${n.p}`, 142, 560, 22, '#9fe3a6'); }
    for (const [t, y, k] of [['+', 16, 1.35], ['−', 100, 1 / 1.35]]) { const h = this.btn(936, y, 72, 72, () => { this.mz = U.clamp(this.mz * k, 0.35, 3); }); this.box(x, 936, y, 72, 72, 18, h ? 'rgba(60,72,96,.95)' : 'rgba(18,24,36,.93)'); this.txt(x, t, 972, y + 34, 46, '#fff', { a: 'center' }); }
    if (this.cur) { this.box(x, 616, 500, 392, 84, 20, 'rgba(18,24,36,.93)'); this.cover(x, this.cur, 628, 512, 60); this.txt(x, this.cur.name, 702, 541, 22, '#fff', { max: 130 }); this.btn(616, 500, 220, 84, () => this.go('now')); this.ctrl(x, 918, 542, 0.62); }
  },
  sDash(x) {
    this.btn(120, 16, 560, 568, () => this.go('map')); this.harita(x, 120, 16, 560, 568, 26, 0.66); this.banner(x, 136, 32, 330);
    const c = 'rgba(16,20,32,.72)'; this.box(x, 696, 16, 312, 336, 26, c); this.btn(696, 16, 312, 220, () => this.go(this.cur ? 'now' : 'music')); this.cover(x, this.cur, 716, 36, 120); this.txt(x, this.cur ? this.cur.name : 'Müzik', 716, 186, 27, '#fff', { w: 700, max: 272 }); this.txt(x, this.yuk ? 'Yükleniyor…' : this.cur ? this.cur.artist : 'Çalmak için dokun', 716, 220, 21, '#b4bccb', { max: 272 }); this.bars(x, 856, 48, 132, 96, 9); this.ctrl(x, 852, 292, 0.8);
    this.box(x, 696, 368, 312, 216, 26, c); this.btn(696, 368, 312, 216, () => this.go('sefer')); const n = this.nextStop(); this.txt(x, n ? n.dep ? n.last ? 'Son durak' : 'Sonraki durak' : 'Kalkış durağı' : 'Bulunduğun yer', 716, 402, 21, '#b4bccb'); this.txt(x, n ? n.n : $('street').textContent || 'Ara sokak', 716, 442, 30, '#fff', { w: 700, max: 272 }); this.txt(x, n ? `${n.m} m` : 'Serbest gezme', 716, 494, 34, '#9fe3a6', { w: 700 }); this.txt(x, n ? `Plan ${n.p} · ${van.passengers.length} yolcu` : `${van.passengers.length} yolcu`, 716, 546, 22, '#b4bccb');
  },
  sGrid(x) { [['map', 'Haritalar'], ['music', 'Müzik'], ['now', 'Şimdi Çalıyor'], ['ses', 'Ses Sistemi'], ['sefer', 'Sefer'], ['arac', 'Araç']].forEach(([k, n], i) => { const X = 190 + i % 3 * 270, Y = 60 + (i / 3 | 0) * 260; const h = this.btn(X - 30, Y - 14, 200, 220, () => this.go(k)), s = h ? 146 : 138; this.ico(x, k, X + 70 - s / 2, Y + 69 - s / 2, s); this.txt(x, n, X + 70, Y + 176, 25, '#fff', { a: 'center' }); }); },

  // --- müzik ---
  bars(x, X, Y, w, h, n) { const N = this.N; for (let i = 0; i < n; i++) { let v = 0; if (this.on) { const a = Math.floor(Math.pow(i / n, 1.8) * 200) + 1; v = this.cur.yt ? this.vid.st === 1 ? 0.25 + 0.55 * Math.abs(Math.sin(G.time * (3 + i * 0.7) + i * 1.9)) * (1 - i / n * 0.5) : 0 : Math.max(N.fq[a], N.fq[a + 1]) / 255; } const H = Math.max(5, v * h); this.box(x, X + i * w / n, Y + h - H, w / n * 0.62, H, 3, i / n < 0.35 ? '#ff5a6e' : '#ff9a5a'); } },
  sMusic(x) {
    const L = this.list, rows = []; if (L.length) { rows.push('Benim müziklerim'); rows.push(...L); } rows.push('Hazır parçalar'); rows.push(...this.HAZIR); let H = 0; for (const r of rows) H += typeof r === 'string' ? 50 : 82; this.scr = U.clamp(this.scr, 0, Math.max(0, H - 494));
    x.fillStyle = 'rgba(10,12,20,.6)'; x.fillRect(104, 0, 920, 600); x.save(); x.beginPath(); x.rect(104, 96, 920, 504); x.clip(); let y = 100 - this.scr;
    for (const r of rows) {
      if (typeof r === 'string') { this.txt(x, r, 134, y + 26, 21, '#aab3c4'); y += 50; continue; } if (y > 600) break; if (y > 14) {
        const a = this.cur === r, top = Math.max(96, y), vis = Math.min(600, y + 76) - top; if (vis > 8) { const h = this.btn(120, top, 888, vis, () => a && !this.yuk ? this.go('now') : this.play(r)); if (a || h) this.box(x, 120, y, 888, 76, 16, a ? 'rgba(255,80,110,.28)' : 'rgba(255,255,255,.1)'); } this.cover(x, r, 130, y + 8, 60); this.txt(x, r.name, 208, y + 27, 26, '#fff', { max: 560 }); this.txt(x, r.artist, 208, y + 56, 20, '#aab3c4', { max: 560 }); if (a) this.bars(x, 800, y + 20, 60, 36, 4); else if (r.dur) this.txt(x, this.mmss(r.dur), 870, y + 38, 21, '#aab3c4', { a: 'right' });
        if (!r.kind && vis > 30) { const sure = this.sil === r; this.btn(892, top, 116, vis, () => { if (sure) { this.sil = null; this.del(r); } else this.sil = r; }); this.txt(x, sure ? 'Sil?' : '✕', 950, y + 38, sure ? 24 : 26, sure ? '#ff6b6b' : '#8f98a9', { a: 'center' }); }
      } y += 82;
    } x.restore(); this.txt(x, 'Müzik', 134, 52, 38, '#fff', { w: 700 }); this.pill(x, 770, 20, 234, 62, '+ Müzik ekle', () => this.file.click()); this.pill(x, 516, 20, 240, 62, '+ YouTube linki', () => Yt.ac(true)); if (H > 494) this.box(x, 1014, 100 + this.scr / H * 494, 5, 494 * 494 / H, 2.5, 'rgba(255,255,255,.35)');
  },
  sNow(x) {
    const r = this.cur, d = this.len, t = this.pos, o = this.o; x.fillStyle = 'rgba(10,12,20,.55)'; x.fillRect(104, 0, 920, 600); this.cover(x, r, 144, 60, 300);
    this.txt(x, r ? r.name : 'Çalan bir şey yok', 484, 100, 38, '#fff', { w: 700, max: 500 }); this.txt(x, this.yuk ? 'Yükleniyor…' : r ? r.artist : 'Müzik listesinden bir şarkı seç', 484, 148, 26, '#b4bccb', { max: 500 }); this.slider(x, 484, 208, 496, d ? t / d : 0, 0, 1, v => { if (d && !this.yuk) this.sar(v * d * 0.999); }, '#ff5a6e'); this.txt(x, this.mmss(t), 484, 244, 20, '#b4bccb'); this.txt(x, '-' + this.mmss(d - t), 980, 244, 20, '#b4bccb', { a: 'right' }); this.ctrl(x, 732, 318, 1.15);
    this.pill(x, 144, 384, 144, 54, 'Karıştır', () => { o.shuf = !o.shuf; persist(); }, o.shuf); this.pill(x, 300, 384, 144, 54, 'Tekrarla', () => { o.rep = !o.rep; persist(); }, o.rep); this.pill(x, 836, 384, 144, 54, 'Liste', () => this.go('music'));
    this.bars(x, 484, 384, 330, 54, 22); this.txt(x, 'Ses', 144, 510, 26); this.slider(x, 220, 510, 660, o.vol, 0, 30, v => this.setVol(v)); this.txt(x, o.vol, 980, 510, 32, '#fff', { a: 'right', w: 700 });
  },
  sSes(x) {
    const o = this.o, S = this.sys, db = this.on ? 50 + o.vol * 1.7 + S.db : 0, ust = db > this.LIMIT; x.fillStyle = 'rgba(10,12,20,.6)'; x.fillRect(104, 0, 920, 600); this.txt(x, 'Ses Sistemi', 134, 48, 36, '#fff', { w: 700 }); this.txt(x, 'Takılı: ' + S.n, 1000, 48, 24, '#b4bccb', { a: 'right' });
    const k = (n, v) => { o[n] = Math.round(v); clearTimeout(this.sv); this.sv = setTimeout(persist, 600); };
    [['Ses', o.vol, 0, 30, v => this.setVol(v)], ['Bas', o.bas, -6, 6, v => k('bas', v)], ['Orta', o.mid, -6, 6, v => k('mid', v)], ['Tiz', o.tiz, -6, 6, v => k('tiz', v)], ['Sub', o.sub, 0, 10, v => k('sub', v)]].forEach(([n, v, a, b, f], i) => { const y = 122 + i * 62, ytb = i > 0 && this.cur && this.cur.yt, yok = ytb || n === 'Sub' && !S.sub; this.txt(x, n, 134, y, 25, yok ? '#7c8596' : '#fff'); if (yok) this.txt(x, ytb ? i === 1 ? 'YouTube çalarken yalnız ses ayarı çalışır' : '—' : 'Garajdan ses sistemi tak', 230, y, 22, '#7c8596'); else { this.slider(x, 230, y, 420, v, a, b, f, i ? '#0a84ff' : '#fff'); this.txt(x, a < 0 && v > 0 ? '+' + v : v, 724, y, 25, '#fff', { a: 'right' }); } });
    [['Düz', 0, 0, 0], ['Bas', 6, -1, 2], ['Vokal', -2, 4, 2], ['Parti', 5, 1, 4]].forEach(([n, a, b, c], i) => this.pill(x, 770 + i % 2 * 120, 96 + (i / 2 | 0) * 72, 110, 60, n, () => { k('bas', a); k('mid', b); k('tiz', c); }, o.bas === a && o.mid === b && o.tiz === c)); this.bars(x, 770, 256, 230, 126, 14);
    const X = 134, w = 866, p = d => U.clamp((d - 50) / 65, 0, 1) * w; this.box(x, X, 470, w, 26, 13, 'rgba(255,255,255,.16)'); if (db) this.box(x, X, 470, Math.max(26, p(db)), 26, 13, ust ? '#ff453a' : '#30d158'); x.fillStyle = '#fff'; x.fillRect(X + p(this.LIMIT) - 2, 460, 4, 46);
    this.txt(x, db ? Math.round(db) + ' dB' : 'Sessiz', X, 436, 32, ust ? '#ff7b70' : '#fff', { w: 700 }); this.txt(x, `Sınır ${this.LIMIT} dB`, X + p(this.LIMIT), 528, 21, '#b4bccb', { a: 'center' }); this.txt(x, ust ? 'Çevirmeye böyle girersen ceza yersin' : 'Polis çevirmesi için uygun', 1000, 436, 23, ust ? '#ff9b92' : '#9fe3a6', { a: 'right' });
  },

  // --- sefer ve araç ---
  sSefer(x) {
    x.fillStyle = 'rgba(10,12,20,.6)'; x.fillRect(104, 0, 920, 600); const t = G.trip; this.txt(x, t ? `${t.stops[0].name} → ${t.stops[t.stops.length - 1].name}` : 'Serbest gezme', 134, 50, 32, '#fff', { w: 700, max: 660 }); this.txt(x, `${van.passengers.length}/${van.capacity} yolcu`, 1000, 50, 25, '#ffd23f', { a: 'right' }); if (!t) { this.txt(x, 'Hat seferinde duraklar ve saatler burada görünür', 134, 130, 25, '#b4bccb'); return; }
    const n = t.stops.length, a = U.clamp(t.idx - 2, 0, Math.max(0, n - 7)); x.strokeStyle = '#2f8dff'; x.lineWidth = 6; const m = Math.min(7, n - a); x.beginPath(); x.moveTo(152, 126); x.lineTo(152, 126 + (m - 1) * 70); x.stroke();
    for (let i = 0; i < m; i++) { const j = a + i, y = 126 + i * 70, gec = j < t.idx, su = j === t.idx; if (su) this.box(x, 176, y - 32, 828, 64, 16, 'rgba(10,132,255,.35)'); x.fillStyle = gec ? '#2f8dff' : '#fff'; x.strokeStyle = '#2f8dff'; x.lineWidth = 5; x.beginPath(); x.arc(152, y, su ? 14 : 10, 0, 7); x.fill(); x.stroke(); this.txt(x, t.stops[j].name, 194, y, 27, gec ? '#8f98a9' : '#fff', { max: 560 }); this.txt(x, gec ? 'geçildi' : U.hhmm(t.planned[j]), 984, y, 26, gec ? '#8f98a9' : '#9fe3a6', { a: 'right' }); }
  },
  sArac(x) {
    x.fillStyle = 'rgba(10,12,20,.6)'; x.fillRect(104, 0, 920, 600); this.txt(x, 'Araç', 134, 50, 36, '#fff', { w: 700 }); const K = [['Hız', Math.round(Math.abs(van.vx) * 3.6) + ' km/sa'], ['Devir', Math.round(van.rpm / 50) * 50 + ' d/dk'], ['Hasar', '%' + Math.round(van.damage)], ['Güç', Math.round(163 * van.pf.t) + ' bg'], ['Kilometre', Math.floor((van.odo || 0) / 1000 > 100 ? (van.odo || 0) / 1000 : van.odo || 0).toLocaleString('tr-TR')], ['Kaptan puanı', '★ ' + G.save.rating.toFixed(1)]]; K[4][1] = G.save.trips + ' sefer'; K[4][0] = 'Biten sefer';
    K.forEach(([a, b], i) => { const X = 134 + i % 3 * 292, Y = 100 + (i / 3 | 0) * 150; this.box(x, X, Y, 276, 134, 22, 'rgba(255,255,255,.1)'); this.txt(x, a, X + 22, Y + 38, 22, '#b4bccb'); this.txt(x, b, X + 22, Y + 88, 36, '#fff', { w: 700, max: 240 }); });
    this.pill(x, 134, 426, 276, 84, van.doorTarget ? 'Kapıyı kapat' : 'Kapıyı aç', () => { if (Math.abs(van.vx) < 4.2 || van.doorTarget) { van.doorTarget = van.doorTarget ? 0 : 1; Sound.door(); } else G.toast('Kapı için yavaşla', 'info'); }, !!van.doorTarget); this.pill(x, 426, 426, 276, 84, van.manual ? 'Vites: manuel' : 'Vites: otomatik', () => setGearbox(!van.manual)); this.pill(x, 718, 426, 276, 84, 'Selektör', () => { van.flash = 0.35; traffic.flash(van); ON.ev(['f']); });
  },

  // ---------- hazır parçalar: oyunda sentezlenir ----------
  async synth(r) {
    const sr = 44100, k = r.kind, T = { damar: 60 / 78, roman: 60 / 250, bas: 60 / 142, halay: 60 / 116 }[k], bar = k === 'roman' ? 9 * T : 4 * T, nb = { damar: 24, roman: 32, bas: 36, halay: 32 }[k], len = nb * bar + 2, c = new OfflineAudioContext(2, Math.ceil(sr * len), sr); let sd = { damar: 11, roman: 29, bas: 7, halay: 43 }[k]; const R = () => { sd = sd * 16807 % 2147483647; return sd / 2147483647; };
    const G1 = (v, d) => { const g = c.createGain(); g.gain.value = v; g.connect(d || c.destination); return g; }, F = (t, f, q, d) => { const b = c.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; b.connect(d); return b; }, nz = c.createBuffer(1, sr, sr); { const d = nz.getChannelData(0); for (let i = 0; i < sr; i++) d[i] = R() * 2 - 1; }
    const out = G1(0.8), cv = c.createConvolver(), ir = c.createBuffer(2, sr * 1.4, sr); for (const h of [0, 1]) { const d = ir.getChannelData(h); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * Math.exp(-i / sr / 0.28); } cv.buffer = ir; cv.connect(G1(0.16, out)); const wet = G1(1, out); wet.connect(cv);
    const hz = n => 440 * Math.pow(2, (n - 69) / 12), env = (g, t, a, v, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + d); }, vur = (t, f0, f1, d, v, fd) => { const o = c.createOscillator(), g = G1(0, out); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + (fd || 0.07)); env(g, t, 0.002, v, d); o.connect(g); o.start(t); o.stop(t + d + 0.02); }, his = (t, ty, f, q, d, v, w) => { const s = c.createBufferSource(), g = G1(0, w ? wet : out), b = F(ty, f, q, g); s.buffer = nz; env(g, t, 0.001, v, d); s.connect(b); s.start(t, R() * 0.7); s.stop(t + d + 0.02); };
    const dum = (t, v) => { vur(t, 170, 72, 0.3, 0.75 * v); his(t, 'bandpass', 500, 1, 0.03, 0.25 * v); }, tek = (t, v) => { his(t, 'bandpass', 3100, 2.2, 0.06, 0.75 * v, 1); vur(t, 620, 430, 0.05, 0.2 * v); }, kick = (t, v) => { vur(t, 160, 46, 0.3, 0.95 * v); his(t, 'highpass', 3000, 0.7, 0.01, 0.2 * v); }, hat = (t, v, d) => his(t, 'highpass', 8500, 0.7, d || 0.04, 0.22 * v), clap = (t, v) => { for (const e of [0, 0.012, 0.026]) his(t + e, 'bandpass', 1500, 1.1, e > 0.02 ? 0.2 : 0.03, 0.6 * v, 1); };
    const tel = (n, t, d, v, ty, cut) => { for (const x of [-5, 5]) { const o = c.createOscillator(), g = G1(0, wet), b = F('lowpass', cut, 0.6, g); o.type = ty; o.frequency.value = hz(n); o.detune.value = x; env(g, t, 0.006, v, d); o.connect(b); o.start(t); o.stop(t + d + 0.05); } }, yay = (n, t, d, v) => { for (const x of [-9, 0, 9]) { const o = c.createOscillator(), g = G1(0, wet), b = F('lowpass', 1500, 0.5, g); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = x; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.25); g.gain.setValueAtTime(v, t + d - 0.1); g.gain.linearRampToValueAtTime(0, t + d + 0.25); o.connect(b); o.start(t); o.stop(t + d + 0.3); } };
    const bass = (n, t, d, v) => { const o = c.createOscillator(), g = G1(0, out), b = F('lowpass', 420, 0.8, g); o.type = 'triangle'; o.frequency.value = hz(n); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.setTargetAtTime(v * 0.45, t + 0.02, 0.12); g.gain.setTargetAtTime(0, t + d * 0.9, 0.03); o.connect(b); o.start(t); o.stop(t + d + 0.2); };
    // tek nefesli / yaylı ses: perdeler kayarak bağlanır, uzun notalar titrer
    const lead = (N, ty, cut, v, vib) => { const g = G1(0, wet), b = F('lowpass', cut, 1.1, F('peaking', cut * 0.45, 1.2, g)), os = [0, 7].map(x => { const o = c.createOscillator(); o.type = ty; o.detune.value = x; o.connect(b); o.start(0); o.stop(len); return o; }), l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.7; lg.gain.value = 0; l.connect(lg); for (const o of os) lg.connect(o.detune); l.start(0); l.stop(len); for (const [n, t, d] of N) { for (const o of os) o.frequency.setTargetAtTime(hz(n), t, 0.013); g.gain.setTargetAtTime(v, t, 0.012); g.gain.setTargetAtTime(v * 0.75, t + 0.08, 0.1); g.gain.setTargetAtTime(0, t + d * 0.93, 0.02); lg.gain.setTargetAtTime(0, t, 0.02); if (d > 0.3) lg.gain.setTargetAtTime(vib, t + 0.16, 0.1); } };
    const HZ = [0, 1, 4, 5, 7, 8, 10], MN = [0, 2, 3, 5, 7, 8, 10], deg = (S, b, i) => b + S[(i % 7 + 7) % 7] + 12 * Math.floor(i / 7);
    // motif: ritim kalıbı + gamda küçük adımlar, son nota karar sesine iner
    const mot = (rit, a, son) => { let i = a, t = 0; const o = []; rit.forEach((d, j) => { if (d < 0) { t -= d; return; } if (j === rit.length - 1) i = son; o.push([i, t, d]); t += d; i += [-1, 1, -1, 1, -2, 2, 0][Math.floor(R() * 7)]; i = U.clamp(i, -1, 9); }); return o; };
    const ez = (S, b, ms, sira, bars, from, sc) => { const o = []; sira.forEach((m, j) => { for (const [i, t, d] of ms[m]) o.push([deg(S, b, i), from + j * bars * bar + t * sc, d * sc]); }); return o; };
    if (k === 'damar') {
      const A = [[50, 53, 57], [55, 58, 62], [57, 61, 64], [50, 53, 57]], ms = [mot([1.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 2], 4, 4), mot([0.5, 0.5, 0.5, 0.5, 1, 1, 1.5, 0.5, 2], 7, 3), mot([1, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 2], 5, 0)];
      for (let b = 0; b < nb; b++) { const t = b * bar, ch = A[b % 4]; for (const n of ch) yay(n, t, bar, 0.028); if (b > 1) { bass(ch[0] - 12, t, T * 1.4, 0.5); bass(ch[0] - 12, t + T * 1.5, T * 0.5, 0.35); bass(ch[2] - 12, t + T * 2, T * 1.8, 0.42); for (const [p, f, v] of [[0, dum, 1], [0.5, tek, 0.5], [1, tek, 0.8], [1.5, dum, 0.6], [2, dum, 1], [2.5, tek, 0.35], [3, tek, 0.9], [3.5, tek, 0.4], [3.75, tek, 0.35]]) f(t + p * T, v * 0.75); } ch.forEach((n, j) => { for (let q = 0; q < 2; q++) tel(n + 12, t + (j + q * 4) * T / 2, 0.9, 0.05, 'triangle', 2600); }); }
      lead(ez(HZ, 62, ms, [0, 1, 0, 2, 1, 0, 2, 0, 1, 2], 2, 4 * bar, T), 'sawtooth', 2300, 0.17, 26);
    } else if (k === 'roman') {
      const ms = [mot([1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3], 4, 2), mot([2, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3], 7, 4), mot([1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3], 5, 0)];
      for (let b = 0; b < nb; b++) { const t = b * bar, kk = b % 4 === 2 ? 5 : b % 4 === 3 ? 1 : 0; for (const [p, f, v] of [[0, dum, 1], [1, tek, 0.35], [2, tek, 0.9], [3, tek, 0.35], [4, dum, 0.9], [5, tek, 0.35], [6, tek, 1], [7, tek, 0.8], [8, tek, 0.55]]) f(t + p * T, v * 0.85); for (const p of [0, 2, 4, 6]) bass(38 + kk, t + p * T, T * (p === 6 ? 2.6 : 1.6), 0.5); for (const p of [1, 3, 5, 7, 8]) for (const n of [62, 66, 69]) tel(n + kk, t + p * T, 0.13, 0.05, 'sawtooth', 2100); }
      lead(ez(HZ, 62, ms, [0, 0, 1, 2, 0, 1, 1, 2, 0, 0, 1, 2, 1, 2], 2, 4 * bar, T), 'square', 1900, 0.15, 20);
    } else if (k === 'halay') {
      const ms = [mot([0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 2], 4, 4), mot([1, 0.5, 0.5, 1, 0.5, 0.5, 0.5, 0.5, 1, 2], 7, 3), mot([0.5, 0.5, 1, 0.5, 0.5, 1, 0.5, 0.5, 1, 2], 3, 0)];
      for (let b = 0; b < nb; b++) { const t = b * bar; for (let q = 0; q < 4; q++) { kick(t + q * T, q % 2 ? 0.7 : 0.95); tek(t + (q + 0.5) * T, 0.7); tek(t + (q + 0.75) * T, 0.45); hat(t + (q + 0.5) * T, 0.8); if (q % 2) clap(t + q * T, 0.5); bass(b % 4 === 3 && q > 1 ? 43 : 45 - 0, t + q * T, T * 0.45, 0.5); bass(45, t + (q + 0.5) * T, T * 0.4, 0.38); } }
      lead(ez(MN, 69, ms, [0, 0, 1, 2, 0, 1, 1, 2, 0, 0, 1, 2, 1, 2], 2, 4 * bar, T), 'sawtooth', 3300, 0.13, 22);
    } else {
      const P = [33, 33, 36, 31], ar = [0, 7, 12, 15, 12, 7, 10, 7];
      for (let b = 0; b < nb; b++) { const t = b * bar, n = P[(b >> 1) % 4], dr = b >= 4 && b % 16 !== 3; for (let q = 0; q < 8; q++) tel(n + 36 + ar[q], t + q * T / 2, 0.5, b < 4 ? 0.1 : 0.06, 'triangle', 3000); if (!dr) continue;
        const s808 = (p, d, m) => { const o = c.createOscillator(), g = G1(0, out), w = c.createWaveShaper(), u = new Float32Array(257); for (let i = 0; i < 257; i++) u[i] = Math.tanh((i / 128 - 1) * 1.7); w.curve = u; const s = t + p * T; o.frequency.setValueAtTime(hz(n + 12), s); o.frequency.exponentialRampToValueAtTime(hz(n), s + 0.05); if (m) o.frequency.setTargetAtTime(hz(n + m), s + d * T * 0.6, 0.05); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.85, s + 0.004); g.gain.setTargetAtTime(0, s + d * T * 0.75, 0.09); o.connect(w); w.connect(g); o.start(s); o.stop(s + d * T + 0.5); kick(s, 0.6); }; s808(0, 1.4); s808(1.5, 0.45); s808(b % 2 ? 2.5 : 2.75, 1.1, b % 4 === 3 ? 5 : 0); clap(t + 2 * T, 0.95); for (let q = 0; q < 8; q++) hat(t + q * T / 2, q % 2 ? 0.6 : 0.9); if (b % 2) for (let q = 0; q < 6; q++) hat(t + 3 * T + q * T / 6, 0.5 + q * 0.07, 0.025); hat(t + 1.5 * T, 0.8, 0.22); }
    }
    return this.wav(await c.startRendering(), r);
  },
  // hazır parça muzik klasöründen gelir; dosya yoksa oyunda yeniden üretilir (yavaş)
  async hazir(r) { try { const q = await fetch(`muzik/${r.id}.webm`); if (q.ok) return this.wav(await Sound.ctx.decodeAudioData(await q.arrayBuffer()), r); } catch (e) { console.warn(e); } return this.synth(r); },
  wav(b, r) {
    const sr = b.sampleRate, len = b.duration, L = b.getChannelData(0), Q = b.getChannelData(b.numberOfChannels > 1 ? 1 : 0), n = L.length; let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(Q[i])); m = 30000 / (m || 1); const a = new Int16Array(22 + n * 2); new Uint32Array(a.buffer, 0, 11).set([0x46464952, 36 + n * 4, 0x45564157, 0x20746d66, 16, 0x00020001, sr, sr * 4, 0x00100004, 0x61746164, n * 4]); for (let i = 0; i < n; i++) { a[22 + i * 2] = L[i] * m; a[23 + i * 2] = Q[i] * m; } r.dur = len; return new Blob([a], { type: 'audio/wav' });
  }
};
