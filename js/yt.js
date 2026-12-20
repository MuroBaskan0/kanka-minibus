'use strict';
// ---------------------------------------------------------------------------
// YouTube linkiyle müzik (YouTube'un kendi oynatıcısı) ve arkadaşların araçlarından gelen müzik.
// Odaya ses gönderilmez: yalnız "hangi parça, kaçıncı saniye, ne kadar açık" bilgisi gider; herkes parçayı kendi bilgisayarında açar.
// ---------------------------------------------------------------------------
class Vid {
  // linkten 11 harfli video kimliği
  static id(t) {
    t = String(t || '').trim(); if (/^[\w-]{11}$/.test(t)) return t; let u; try { u = new URL(/^https?:/i.test(t) ? t : 'https://' + t); } catch (e) { return null; }
    const h = u.hostname.replace(/^(www|m|music)\./, ''); let v = null; if (h === 'youtu.be') v = u.pathname.slice(1, 12); else if (h === 'youtube.com' || h === 'youtube-nocookie.com') { v = u.searchParams.get('v'); if (!v) { const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/); v = m && m[1]; } } return v && /^[\w-]{11}$/.test(v) ? v : null;
  }
  static api() {
    return Vid.ap || (Vid.ap = new Promise((ok, no) => { const s = document.createElement('script'), t = setTimeout(() => s.onerror(), 12000); window.onYouTubeIframeAPIReady = () => { clearTimeout(t); ok(window.YT); }; s.onerror = () => { clearTimeout(t); Vid.ap = null; s.remove(); no(new Error('internet')); }; s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s); }));
  }
  constructor(ad, cb) { this.cb = cb || {}; this.v = 50; this.want = false; this.st = -1; this.box = document.createElement('div'); this.box.className = 'vid'; this.ust = document.createElement('div'); this.ust.className = 'vidt'; this.ust.textContent = ad; const d = document.createElement('div'); this.box.append(this.ust, d); this.d = d; $('vids').appendChild(this.box); }
  async open(id, pos, play) {
    this.id = id; this.want = play; this.pos0 = pos || 0; this.hazir = false; let Y; try { Y = await Vid.api(); } catch (e) { if (!this.oldu && this.cb.err) this.cb.err('net'); return; } if (this.oldu) return; if (this.p) { this.hazir = !!this.p.loadVideoById; if (this.hazir) this.yukle(); return; }
    this.p = new Y.Player(this.d, { width: '100%', height: '100%', videoId: this.id, playerVars: { autoplay: this.want ? 1 : 0, start: Math.floor(this.pos0), playsinline: 1, rel: 0, origin: location.origin }, events: {
      onReady: () => { if (this.oldu) return; this.hazir = true; const i = this.p.getIframe(); i.tabIndex = -1; i.title = 'YouTube oynatıcı'; this.p.setVolume(this.v); if (this.want) this.p.playVideo(); if (this.cb.ready) this.cb.ready(); },
      onStateChange: e => { this.st = e.data; if (this.oldu) return; if (e.data === 1 || e.data === 5) this.ad(); if (e.data === 1) this.pos0 = 0; if (e.data === 1 && !this.want) this.kendi(true); else if (e.data === 2 && this.want) this.kendi(false); if (e.data === 0 && this.cb.end) this.cb.end(); },
      // 5: oynatıcının geçici hatası, kaldığı yerden yeniden dene
      onError: e => { if (this.oldu) return; if (e.data === 5 && (this.dene = (this.dene || 0) + 1) < 4) { setTimeout(() => { if (!this.oldu) { if (this.st !== 1) this.yukle(); } }, 600); return; } if (this.cb.err) this.cb.err(e.data); }, onAutoplayBlocked: () => { if (this.cb.blok) this.cb.blok(); }
    } });
  }
  yukle() { const o = { videoId: this.id, startSeconds: this.pos0 }; if (this.want) this.p.loadVideoById(o); else this.p.cueVideoById(o); }
  // oynatıcının kendi düğmesine basılırsa
  kendi(b) { if (this.cb.kendi) { this.want = b; this.cb.kendi(b); } }
  ad() { const q = this.p.getVideoData && this.p.getVideoData(); if (q && q.title && this.cb.ad && q.video_id === this.id) this.cb.ad(q.title, q.author, this.p.getDuration()); }
  play() { this.want = true; if (this.hazir) this.p.playVideo(); }
  pause() { this.want = false; if (this.hazir) this.p.pauseVideo(); }
  seek(s) { this.pos0 = s; if (this.hazir) this.p.seekTo(s, true); }
  vol(v) { v = Math.round(U.clamp(v, 0, 100)); if (v === this.v) return; this.v = v; if (this.hazir) this.p.setVolume(v); }
  get pos() { const t = this.hazir && this.p.getCurrentTime && this.p.getCurrentTime() || this.pos0; if (this.st === 1 && t > 1) this.pos0 = t; return t; }
  get dur() { return this.hazir && this.p.getDuration && this.p.getDuration() || 0; }
  kill() { this.oldu = true; try { if (this.p && this.p.destroy) this.p.destroy(); } catch (e) { } this.box.remove(); }
}

const Yt = {
  init() {
    const pen = $('ytPen'), inp = $('ytIn'); $('ytAdd').onclick = $('ytOk').onclick = null; $('ytAdd').onclick = () => this.ac(true); $('ytOk').onclick = () => this.ekle(inp.value); $('ytX').onclick = () => this.ac(false);
    inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') this.ekle(inp.value); else if (e.key === 'Escape') this.ac(false); }; pen.onmousedown = e => { if (e.target === pen) this.ac(false); };
    // oyun açıkken Ctrl+V: kopyalanan link doğrudan çalar
    addEventListener('paste', e => { if (e.target && e.target.tagName === 'INPUT' || Foot.on) return; const t = e.clipboardData && e.clipboardData.getData('text'); if (/youtu\.?be/i.test(t || '') && Vid.id(t)) { e.preventDefault(); this.ekle(t); } });
    // videoya tıklanınca klavye oyunda kalsın
    addEventListener('blur', () => setTimeout(() => { const a = document.activeElement; if (a && a.tagName === 'IFRAME') { a.blur(); window.focus(); } }, 250));
  },
  ac(b) { $('ytPen').classList.toggle('hidden', !b); $('ytHata').textContent = ''; if (b) { G.keys = {}; Sound.horn(false); $('ytIn').value = ''; $('ytIn').focus(); } else $('ytIn').blur(); },
  async ekle(t) {
    const id = Vid.id(t); if (!id) { const h = 'Bu bir YouTube video linki değil. Videonun linkini kopyalayıp yapıştır'; if ($('ytPen').classList.contains('hidden')) G.toast(h, 'bad'); else $('ytHata').textContent = h; return; }
    this.ac(false); Sound.init(); await CP.acildi; let r = CP.list.find(q => q.yt === id); if (!r) { r = { yt: id, name: 'YouTube videosu', artist: 'YouTube', dur: 0, cov: null }; try { r.id = await CP.tx('readwrite', s => s.add(r)); } catch (e) { console.error(e); } CP.list.unshift(r); CP.card(); }
    if (G.state === 'drive' || G.state === 'pause') CP.play(r); else G.toast('Link eklendi, araçta çal', 'good');
  },
  // ad ve süre oynatıcıdan öğrenilir, listeye yazılır
  bilgi(r, ad, kanal, dur) { ad = String(ad).slice(0, 90); kanal = String(kanal || 'YouTube').slice(0, 60); if (r.name === ad && Math.abs((r.dur || 0) - dur) < 2) return; r.name = ad; r.artist = kanal; r.dur = dur || 0; CP.t = 0; if (r.id !== undefined) { const q = { id: r.id, yt: r.yt, name: r.name, artist: r.artist, dur: r.dur, cov: r.cov }; CP.tx('readwrite', s => s.put(q)).catch(console.error); } },
  HATA: { 100: 'Bu video silinmiş ya da gizli', 101: 'Bu videonun sahibi başka yerde çalmasına izin vermiyor, başka link dene', 150: 'Bu videonun sahibi başka yerde çalmasına izin vermiyor, başka link dene', net: 'YouTube açılamadı, internetini kontrol et' },

  // ---------- odaya bildir ----------
  // ['z', tür (y: YouTube, h: hazır parça, yok: 0), parça, başlangıç (oda saati), çalıyor, ses, sistem]
  yolla(dt) {
    if (!ON.on || !ON.peers.size) { this.sonK = null; return; } this.yt = (this.yt || 0) - dt; const r = CP.cur, o = CP.o, tur = !r || !CP.on ? 0 : r.yt ? 'y' : r.kind ? 'h' : 0, id = tur ? r.yt || r.id : '', k = [tur, id, o.vol, Mods.get('ses'), ON.peers.size].join(), t0 = tur ? +(ON.T - CP.pos).toFixed(2) : 0;
    if (tur === 'y' && CP.vid.st !== 1) return; const kay = tur && Math.abs(t0 - (this.sonT || 0)) > 1.2; if (k === this.sonK && !kay && this.yt > 0) return; if (k === this.sonK && this.yt > 4.6) return; this.sonK = k; this.sonT = t0; this.yt = tur ? 5 : 20; ON.ev(tur ? ['z', tur, id, t0, o.vol, Mods.get('ses')] : ['z', 0]);
    if (r && CP.on && !tur && !this.uyar) { this.uyar = true; G.toast('Kendi dosyalarını arkadaşların duyamaz, YouTube linki aç', 'info'); }
  },
  gelen(p, e) {
    const tur = e[1]; if (!tur) { p.mz = null; return; } const id = String(e[2]), t0 = +e[3]; if (tur === 'y' ? !/^[\w-]{11}$/.test(id) : tur !== 'h' || !CP.HAZIR.some(h => h.id === id) || !Number.isFinite(t0)) return; if (!Number.isFinite(t0)) return;
    p.mz = { tur, id, t0, vol: ON.num(e[4], 0, 30, 0), S: SES[e[5]] || SES.stok, at: performance.now() };
  },
  // ---------- arkadaşların müziği ----------
  tick(dt) {
    this.yolla(dt); if (!ON.on) return; const acik = G.state === 'drive' || G.state === 'pause' || G.state === 'summary'; let yt = 0; const L = [...ON.peers.values()];
    for (const p of L) { if (p.mz && performance.now() - p.mz.at > 16000) p.mz = null; p.mzD = p.mz && p.s && acik && p.mz.vol > 0 ? Math.hypot(p.van.x - camera.position.x, p.van.z - camera.position.z) : 1e9; }
    L.sort((a, b) => a.mzD - b.mzD);
    for (const p of L) {
      const m = p.mz, men = m ? (70 + m.S.db * 5) * (0.5 + m.vol / 60) : 0, duy = m && p.mzD < (p.cal ? men * 1.25 : men) && (m.tur !== 'y' || yt++ < 2), key = duy ? m.tur + m.id : '';
      if (p.cal && p.cal.key !== key) this.kes(p); if (!duy) continue; if (!p.cal) this.baslat(p, m, key); const C = p.cal, d = p.mzD, ic = G.camMode === 1 && !Foot.on ? 0.5 + van.door * 0.35 : 1, ac = p.van.door, kis = U.clamp(1 - (d - men * 0.6) / (men * 0.6), 0, 1), v = Math.pow(m.vol / 30, 1.1) * (0.7 + ac * 0.3) * ic * kis / (1 + Math.pow(Math.max(0, d - 4) / (13 + m.S.db), 1.4)) * (CP.on ? 0.55 : 1) * (G.state === 'pause' ? 0.4 : 1) * G.save.vol / 100;
      const hedef = ON.T - m.t0; C.esT = (C.esT || 0) - dt;
      if (C.vid) { C.vid.vol(v * 100 * Math.min(1, m.S.g * 0.8)); if (C.vid.st === 1 && C.esT <= 0) { C.esT = 3; const f = hedef - C.vid.pos; if (Math.abs(f) > 1.6 && (C.say = (C.say || 0) + 1) < 12) { C.vid.seek(Math.max(0, hedef + 0.4)); C.esT = 8; } } }
      else if (C.el && C.el.duration) { const t = Sound.ctx.currentTime; C.g.gain.setTargetAtTime(v * m.S.g * 0.9, t, 0.1); C.f.frequency.setTargetAtTime(420 + ac * 5200, t, 0.1); if (C.esT <= 0) { C.esT = 2; if (hedef >= C.el.duration - 0.2) C.el.pause(); else { if (Math.abs(hedef - C.el.currentTime) > 0.5) C.el.currentTime = Math.max(0, hedef); if (C.el.paused) C.el.play().catch(() => { }); } } }
    }
  },
  baslat(p, m, key) {
    const C = p.cal = { key };
    if (m.tur === 'y') { C.vid = new Vid(p.name + ' çalıyor', { err: () => { C.vid.box.remove(); } }); C.vid.v = 0; C.vid.open(m.id, Math.max(0, ON.T - m.t0), true); return; }
    const c = Sound.ctx; if (!c) { p.cal = null; return; } const r = CP.HAZIR.find(h => h.id === m.id); (async () => { const b = r.blob || (r.blob = await CP.hazir(r)); if (p.cal !== C) return; C.url = URL.createObjectURL(b); const el = new Audio(C.url), s = c.createMediaElementSource(el); C.f = c.createBiquadFilter(); C.f.type = 'lowpass'; C.f.frequency.value = 420; C.g = c.createGain(); C.g.gain.value = 0; s.connect(C.f); C.f.connect(C.g); C.g.connect(CP.ortak()); C.el = el; })().catch(console.error);
  },
  kes(p) { const C = p.cal; if (!C) return; p.cal = null; if (C.vid) C.vid.kill(); if (C.el) { C.el.pause(); C.el.removeAttribute('src'); C.g.disconnect(); } if (C.url) URL.revokeObjectURL(C.url); }
};
