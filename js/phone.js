'use strict';
// ---------------------------------------------------------------------------
// Telefon sürümü: dokunmatik kontroller, telefon ekranı, çözünürlüğü hıza göre ayarlama.
// Bilgisayarda PHONE false olur ve buradaki hiçbir şey çalışmaz (en alttaki kare kod penceresi hariç).
// ---------------------------------------------------------------------------
const IN_APP = !!(window.chrome && chrome.webview);
const PHONE = !IN_APP && (/[?&]telefon=1/.test(location.search) || (navigator.maxTouchPoints > 0 && matchMedia('(pointer:coarse)').matches));
if (PHONE) document.documentElement.classList.add('phone');

// ana ekrana eklenen sürüm: oyunun bütün dosyaları telefona kaydedilir, sonra internetsiz açılır (sw.js yalnız sitede bulunur)
if (!IN_APP && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) addEventListener('load', () => {
  navigator.serviceWorker.addEventListener('message', e => { if (e.data !== 'hazir') return; let ilk = true; try { ilk = !localStorage.getItem('kmCevrimdisi'); localStorage.setItem('kmCevrimdisi', '1'); } catch (x) { } if (ilk && typeof G !== 'undefined' && G.toast) G.toast('Oyun telefona indirildi, artık internetsiz açılır', 'good'); });
  navigator.serviceWorker.register('sw.js').catch(() => { });
});
const Phone = {
  steer: 0, pr: Math.min(window.devicePixelRatio || 1, 1.5), prMax: Math.min(window.devicePixelRatio || 1, 1.5), n: 0, sum: 0,
  tx: s => s.replace(/ ?\(F\)/g, '').replace('N tuşu saati ilerletir', '"Saat" düğmesi saati ilerletir').replace('N: saati ilerlet · Esc: durdur', 'İyi gezmeler kaptan')
    .replace('Manuel vites: fare sol tık = vites yükselt, sağ tık = düşür', 'Manuel vites: + ve − düğmeleri').replace(/ tıkla/g, ' dokun').replace('tıklamaya', 'dokunmaya'),
  key(code, down) { dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code })); },

  init() {
    const $ = id => document.getElementById(id), d = document, box = d.createElement('div'); box.id = 'touch';
    const B = (id, code, label) => `<button id="${id}" data-c="${code}" type="button">${label}</button>`;
    const spoke = r => `<path d="M50 50 L88 46 A38 38 0 0 1 87 58 L50 57Z" transform="rotate(${r} 50 50)"/>`;
    box.innerHTML = `<div id="tWheel" role="slider" aria-label="Direksiyon"><svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a5058"/><stop offset=".5" stop-color="#1d2024"/><stop offset="1" stop-color="#34393f"/></linearGradient></defs><circle cx="50" cy="50" r="43" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="12.5"/><circle cx="50" cy="50" r="43" fill="none" stroke="url(#wg)" stroke-width="10.5"/><circle cx="50" cy="50" r="38.8" fill="none" stroke="#9aa3ab" stroke-width=".7" stroke-dasharray="1.6 1.8"/><g fill="#2a2e33" stroke="rgba(255,255,255,.55)" stroke-width=".8">${spoke(0)}<path d="M50 50 L12 46 A38 38 0 0 0 13 58 L50 57Z"/><path d="M42 55 L45 88 A38 38 0 0 0 55 88 L58 55Z"/></g><circle cx="50" cy="51" r="15" fill="#23272b" stroke="rgba(255,255,255,.6)" stroke-width="1"/><circle cx="50" cy="51" r="6" fill="none" stroke="#c9d0d6" stroke-width="1.4"/><path d="M45 2.6 A48 48 0 0 1 55 2.6 L54 11.6 A39 39 0 0 0 46 11.6Z" fill="#ffd23f"/></svg></div>
      <div id="tArr">${B('tL', 'ArrowLeft', '◀')}${B('tR', 'ArrowRight', '▶')}</div>
      <div id="tSmall">${B('tBack', 'KeyV', 'Arka')}${B('tWait', 'KeyT', 'Bekle')}${B('tHour', 'KeyN', 'Saat')}${B('tRes', 'KeyR', 'Kurtar')}</div>
      <div id="tTop">${B('tPause', 'Escape', '❚❚')}${B('tCam', 'KeyC', 'Kamera')}</div>
      <div id="tAct">${B('tDoor', 'KeyF', 'Kapı')}${B('tFlash', 'KeyL', 'Selektör')}${B('tHorn', 'KeyH', 'Korna')}</div>
      <div id="tGear">${B('tUp', 'ShiftLeft', '+')}${B('tDown', 'ControlLeft', '−')}</div>
      ${B('tBrake', 'KeyS', 'FREN')}${B('tGas', 'KeyW', 'GAZ')}`;
    $('hud').appendChild(box);
    const turn = d.createElement('div'); turn.id = 'turn'; turn.innerHTML = '<b>Telefonu yan çevir</b><span>Dönmüyorsa Denetim Merkezi\'nden dönüş kilidini kapat</span>'; d.body.appendChild(turn);

    for (const b of box.querySelectorAll('button')) {
      const c = b.dataset.c, up = () => { if (!b._on) return; b._on = false; b.classList.remove('dn'); if (b.id === 'tL' || b.id === 'tR') this.arr = this.arr === (b.id === 'tL' ? 1 : -1) ? 0 : this.arr; else this.key(c, false); };
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); if (b._on) return; try { b.setPointerCapture(e.pointerId); } catch (x) { }
        if (b.id === 'tRes' && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = '50₺?'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Kurtar'; }, 2500); return; }
        b._on = true; b.classList.add('dn'); if (b.id === 'tL' || b.id === 'tR') this.arr = b.id === 'tL' ? 1 : -1; else this.key(c, true);
      });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up);
    }
    // direksiyon: gerçek simit gibi parmağın etrafında döner; "kaydır" kipinde sağa sola çekilir
    const w = $('tWheel'); this.svg = w.firstChild; let id = null, px = 0, py = 0;
    w.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; px = e.clientX; py = e.clientY; this.held = true; try { w.setPointerCapture(id); } catch (x) { } });
    w.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; const r = w.getBoundingClientRect(), R = r.width / 2, dx = e.clientX - px, dy = e.clientY - py, ax = px - r.left - R, ay = py - r.top - r.height / 2; px = e.clientX; py = e.clientY;
      const da = G.save.tMode === 'kaydir' ? dx / (R * 1.15) : (ax * dy - ay * dx) / Math.max(ax * ax + ay * ay, R * R * 0.2); // ortaya yakın tutunca zıplamasın
      this.ang = U.clamp(this.ang + da * 57.3, -this.maxAng(), this.maxAng());
    });
    const rel = e => { if (e.pointerId === id) { id = null; this.held = false; } };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) w.addEventListener(n, rel);
    this.mode(); this.release = () => { id = null; this.held = false; this.ang = this.arr = this.steer = 0; for (const b of box.querySelectorAll('button')) { b._on = false; b.classList.remove('dn'); } G.keys = {}; G.mDown = false; Sound.horn(false); };

    // boş ekranda sürükle: etrafa bak
    const cv = $('c'); let lt = null;
    cv.addEventListener('touchstart', e => { e.preventDefault(); if (G.state !== 'drive' || lt !== null) return; const t = e.changedTouches[0]; lt = t.identifier; G.mDown = true; G.mx = t.clientX; G.my = t.clientY; }, { passive: false });
    cv.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === lt) { G.mYaw = U.clamp(G.mYaw - (t.clientX - G.mx) * 0.009, -Math.PI, Math.PI); G.mPitch = U.clamp(G.mPitch - (t.clientY - G.my) * 0.005, -0.5, 0.6); G.mx = t.clientX; G.my = t.clientY; } }, { passive: false });
    const le = e => { for (const t of e.changedTouches) if (t.identifier === lt) { lt = null; G.mDown = false; } }; cv.addEventListener('touchend', le); cv.addEventListener('touchcancel', le);
    $('mini').addEventListener('pointerdown', e => { e.preventDefault(); this.key('KeyM', true); this.key('KeyM', false); });

    // Safari'nin yakınlaştırma / metin seçme hareketleri oyuna karışmasın
    for (const n of ['gesturestart', 'contextmenu', 'dblclick']) d.addEventListener(n, e => e.preventDefault());
    box.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    // ses: iPhone'da dokunmadan başlamaz, arama gelince de durur
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (x) { }
    addEventListener('pointerup', () => { if (Sound.ctx && Sound.ctx.state !== 'running') Sound.ctx.resume(); });
    d.addEventListener('visibilitychange', () => { if (!d.hidden) return; this.release(); if (G.state === 'drive') pause(true); else persist(); });
    addEventListener('pagehide', () => persist());
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); persist(); const l = $('loading'); l.textContent = 'Telefon oyunu durdurdu. Devam etmek için dokun'; l.classList.remove('hidden'); l.onclick = () => location.reload(); });

    $('keysBtn').classList.add('hidden'); $('help').classList.add('hidden');
    this.editor($('edMap'));
  },
  ang: 0, arr: 0, held: false, ak: 0,
  maxAng: () => 125 * 100 / (G.save.tSens || 100),
  mode() { document.documentElement.classList.toggle('oklu', G.save.tMode === 'ok'); this.ang = this.arr = this.ak = 0; },
  // her karede: simit bırakılınca yumuşakça ortalanır, ok tuşları kademeli döndürür; sonuç +1 sol, -1 sağ
  step(dt) {
    if (G.save.tMode === 'ok') { const g = (G.save.tSens || 100) / 100, t = this.arr; this.ak += U.clamp(t - this.ak, -dt * (t ? 1.9 * g : 4.5), dt * (t ? 1.9 * g : 4.5)); this.steer = this.ak; return this.steer; }
    if (!this.held) { this.ang *= Math.exp(-dt * (4 + Math.min(6, Math.abs(van.vx) * 0.6))); if (Math.abs(this.ang) < 0.4) this.ang = 0; }
    const v = this.ang / this.maxAng(); this.steer = -Math.sign(v) * Math.pow(Math.abs(v), 1.3) || 0; this.svg.style.transform = `rotate(${this.ang.toFixed(1)}deg)`; return this.steer;
  },
  // rota çizimi: dokun = nokta, sürükle = kaydır, iki parmak = yakınlaştır
  editor(cv) {
    let t0 = null; const pos = t => { const r = cv.getBoundingClientRect(); return [t.clientX - r.left, t.clientY - r.top]; }, E = Editor;
    const two = e => { const a = pos(e.touches[0]), b = pos(e.touches[1]); return { m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; };
    cv.addEventListener('touchstart', e => { e.preventDefault(); if (e.touches.length === 1) t0 = { p: pos(e.touches[0]), cx: E.cx, cz: E.cz, mv: false }; else if (e.touches.length === 2) { const q = two(e); t0 = { pinch: true, d: q.d, k: E.k, w: E.toW(...q.m) }; } }, { passive: false });
    cv.addEventListener('touchmove', e => {
      e.preventDefault(); if (!t0) return;
      if (t0.pinch) { if (e.touches.length < 2) return; const q = two(e); E.k = U.clamp(t0.k * q.d / t0.d, 0.06, 2.5); const b = E.toW(...q.m); E.cx += t0.w[0] - b[0]; E.cz += t0.w[1] - b[1]; E.draw(); return; }
      const p = pos(e.touches[0]), dx = p[0] - t0.p[0], dy = p[1] - t0.p[1]; if (Math.hypot(dx, dy) > 9) t0.mv = true; if (t0.mv) { E.cx = t0.cx - dx / E.k; E.cz = t0.cz - dy / E.k; E.draw(); }
    }, { passive: false });
    cv.addEventListener('touchend', e => { e.preventDefault(); const t = t0; if (e.touches.length) { t0 = { pinch: true, d: 1, k: E.k, w: [0, 0] }; return; } t0 = null; if (t && !t.pinch && !t.mv) E.addAt(...t.p); }, { passive: false });
    cv.addEventListener('touchcancel', () => { t0 = null; });
  },
  hud() {
    const c = document.documentElement.classList; c.toggle('manual', !!van.manual); c.toggle('gez', !G.trip);
  },
  // akıcı kalsın diye çözünürlüğü ayarlar; düşürmek işe yaramıyorsa (ör. düşük güç modu 30 kare) geri alır
  tick(ms) {
    if (G.state !== 'drive' || ms > 250 || this.lock) { this.n = this.sum = 0; return; }
    this.sum += ms; if (++this.n < 100) return; const a = this.sum / this.n; this.n = this.sum = 0;
    if (this.was && a > this.was.a * 0.93) { this.pr = this.was.pr; this.was = null; this.lock = true; applyQuality(); return; }
    this.was = null;
    if (a > 27 && this.pr > 0.8) { this.was = { a, pr: this.pr }; this.pr = Math.max(0.75, this.pr - 0.25); applyQuality(); }
  }
};

// ---------- bilgisayar: "Telefonda oyna" penceresi ----------
const PhoneLink = {
  init() {
    if (!IN_APP) return; const $ = id => document.getElementById(id); $('phoneBtn').classList.remove('hidden');
    $('phoneBtn').onclick = () => { $('phoneBox').classList.remove('hidden'); $('phUrl').textContent = 'Hazırlanıyor…'; $('phQr').classList.add('hidden'); chrome.webview.postMessage('telefon:ac'); };
    $('phClose').onclick = () => $('phoneBox').classList.add('hidden');
    $('phStop').onclick = () => { chrome.webview.postMessage('telefon:kapat'); $('phoneBox').classList.add('hidden'); $('phoneBtn').textContent = '📱 Telefonda oyna'; };
    chrome.webview.addEventListener('message', e => {
      const m = String(e.data); if (m.startsWith('hata:')) { $('phUrl').textContent = m.slice(5); return; } if (!m.startsWith('adres:')) return;
      const u = m.slice(6); $('phUrl').textContent = u; this.draw($('phQr'), u); $('phQr').classList.remove('hidden'); $('phoneBtn').textContent = '📱 Telefon erişimi açık';
    });
  },
  draw(cv, text) { const M = this.qr(text), n = M.length, s = 8; cv.width = cv.height = (n + 8) * s; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#000'; M.forEach((r, j) => r.forEach((v, i) => { if (v) x.fillRect((i + 4) * s, (j + 4) * s, s, s); })); },
  // kare kod: sürüm 3, düzey L, maske 0 (en çok 53 karakter)
  qr(text) {
    const D = new TextEncoder().encode(text), N = 29, CAP = 55, EC = 15; if (D.length > 53) throw new Error('adres uzun');
    const bits = []; const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >> i & 1); };
    put(4, 4); put(D.length, 8); for (const b of D) put(b, 8); put(0, Math.min(4, CAP * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 0xec; cw.length < CAP; p ^= 0xec ^ 0x11) cw.push(p);
    const mul = (a, b) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >> 7) * 0x11d); z ^= (b >> i & 1) * a; } return z; };
    const g = new Array(EC).fill(0); g[EC - 1] = 1; for (let i = 0, r = 1; i < EC; i++, r = mul(r, 2)) for (let j = 0; j < EC; j++) { g[j] = mul(g[j], r); if (j + 1 < EC) g[j] ^= g[j + 1]; }
    const ec = new Array(EC).fill(0); for (const b of cw) { const f = b ^ ec.shift(); ec.push(0); g.forEach((c, i) => { ec[i] ^= mul(c, f); }); }
    const all = cw.concat(ec), M = Array.from({ length: N }, () => new Array(N).fill(0)), F = M.map(r => r.slice()), set = (x, y, v) => { M[y][x] = v ? 1 : 0; F[y][x] = 1; };
    for (let i = 0; i < N; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && x < N && y >= 0 && y < N) set(x, y, d !== 2 && d !== 4); }
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(22 + dx, 22 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    const d = 1 << 3; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537); const f = (d << 10 | r) ^ 0x5412, fb = i => f >> i & 1;
    for (let i = 0; i <= 5; i++) set(8, i, fb(i)); set(8, 7, fb(6)); set(8, 8, fb(7)); set(7, 8, fb(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, fb(i));
    for (let i = 0; i < 8; i++) set(N - 1 - i, 8, fb(i)); for (let i = 8; i < 15; i++) set(8, N - 15 + i, fb(i)); set(8, N - 8, 1);
    let k = 0; for (let R = N - 1; R >= 1; R -= 2) { if (R === 6) R = 5; for (let v = 0; v < N; v++) for (let j = 0; j < 2; j++) { const x = R - j, y = ((R + 1) & 2) === 0 ? N - 1 - v : v; if (F[y][x]) continue; const b = k < all.length * 8 ? all[k >> 3] >> (7 - (k & 7)) & 1 : 0; k++; M[y][x] = b ^ ((x + y) % 2 === 0 ? 1 : 0); } }
    return M;
  }
};
