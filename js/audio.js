'use strict';
// ---------------------------------------------------------------------------
// Sesler (dosyasız, sentez): 4 silindir dizel motor döngüsü, turbo, yol/rüzgar,
// lastik sürtünmesi, gerçekçi çift tonlu korna, kapı, para, şehir ambiyansı, martı
// ---------------------------------------------------------------------------
const Sound = {
  ctx: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.ctx;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(c.destination);
    this.out = c.createGain(); this.out.gain.value = 0.9; this.out.connect(comp);
    // kabin filtresi: içeriden dış sesler boğuk gelir
    this.cabin = c.createBiquadFilter(); this.cabin.type = 'lowpass'; this.cabin.frequency.value = 18000; this.cabin.connect(this.out);
    this.master = this.cabin;
    // yankı: bina aralarında (dar sokak) güçlü, açık yokuşta zayıf
    this.rev = c.createConvolver(); this.rev.buffer = this.impulse(1.7);
    this.revSend = c.createGain(); this.revSend.gain.value = 0.2;
    const revLp = c.createBiquadFilter(); revLp.type = 'lowpass'; revLp.frequency.value = 3800;
    this.revOut = c.createGain(); this.revOut.gain.value = 0.55;
    this.revSend.connect(revLp); revLp.connect(this.rev); this.rev.connect(this.revOut); this.revOut.connect(this.out);
    this.cabin.connect(this.revSend);
    this.env = 0.25;
    this.white = this.noiseBuf(2, 'white'); this.brown = this.noiseBuf(4, 'brown');
    // motor: tek bir yanma döngüsü tamponu, devirle birlikte hızlandırılır
    this.R0 = 900;
    const eb = this.engineBuf(this.R0, false);
    this.eng = c.createBufferSource(); this.eng.buffer = eb; this.eng.loop = true;
    this.eF = c.createBiquadFilter(); this.eF.type = 'lowpass'; this.eF.frequency.value = 700; this.eF.Q.value = 0.8;
    this.eG = c.createGain(); this.eG.gain.value = 0;
    this.eng.connect(this.eF); this.eF.connect(this.eG); this.eG.connect(this.out); this.eng.start();
    // yüksek devir katmanı: ayrı kaydedilmiş sert döngü; devir yükseldikçe ona geçilir (tek tamponu aşırı hızlandırmaktan doğan yapay ses olmaz)
    this.R1 = 2300;
    this.engH = c.createBufferSource(); this.engH.buffer = this.engineBuf(this.R1, true); this.engH.loop = true;
    this.eHF = c.createBiquadFilter(); this.eHF.type = 'lowpass'; this.eHF.frequency.value = 1500; this.eHF.Q.value = 0.7;
    this.eHG = c.createGain(); this.eHG.gain.value = 0;
    this.engH.connect(this.eHF); this.eHF.connect(this.eHG); this.eHG.connect(this.out); this.engH.start();
    this.eG.connect(this.revSend); this.eHG.connect(this.revSend);
    // mekanik dizel tıkırtısı
    this.eng2 = c.createBufferSource(); this.eng2.buffer = eb; this.eng2.loop = true;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1700;
    this.e2G = c.createGain(); this.e2G.gain.value = 0;
    this.eng2.connect(hp); hp.connect(this.e2G); this.e2G.connect(this.out); this.eng2.start();
    // turbo ıslığı
    this.tb = c.createOscillator(); this.tb.type = 'sine';
    this.tbG = c.createGain(); this.tbG.gain.value = 0; this.tb.connect(this.tbG); this.tbG.connect(this.out); this.tb.start();
    // yol + rüzgar, lastik, ambiyans
    [this.road, this.roadF, this.roadG] = this.loopNoise(this.brown, 'lowpass', 200);
    [this.wind, this.windF, this.windG] = this.loopNoise(this.white, 'bandpass', 500); this.windF.Q.value = 0.4;
    [this.skid, this.skidF, this.skidG] = this.loopNoise(this.white, 'bandpass', 1100); this.skidF.Q.value = 9;
    [this.amb, this.ambF, this.ambG] = this.loopNoise(this.brown, 'lowpass', 450);
    this.ambG.gain.value = 0.06;
    this.hornG = null; this.hornOn = false;
    this.ambT = 5;
    // motor gövde basşı (ateşleme frekansı)
    this.sub = c.createOscillator(); this.sub.type = 'sine'; this.subG = c.createGain(); this.subG.gain.value = 0;
    this.sub.connect(this.subG); this.subG.connect(this.out); this.sub.start();
    // fren gıcırtısı
    this.sq = c.createOscillator(); this.sq.type = 'triangle'; this.sq.frequency.value = 2900;
    const sqv = c.createOscillator(), sqvg = c.createGain(); sqv.frequency.value = 7; sqvg.gain.value = 60; sqv.connect(sqvg); sqvg.connect(this.sq.frequency); sqv.start();
    this.sqG = c.createGain(); this.sqG.gain.value = 0; this.sq.connect(this.sqG); this.sqG.connect(this.master); this.sq.start();
    // geri vites uyarısı
    this.bp = c.createOscillator(); this.bp.type = 'square'; this.bp.frequency.value = 1150;
    this.bpG = c.createGain(); this.bpG.gain.value = 0; const bpf = c.createBiquadFilter(); bpf.type = 'lowpass'; bpf.frequency.value = 2500;
    this.bp.connect(bpf); bpf.connect(this.bpG); this.bpG.connect(this.master); this.bp.start();
    // çevredeki araçların motor/lastik sesi (en yakın 3 araç)
    this.cars = [];
    for (let i = 0; i < 3; i++) {
      const s = c.createBufferSource(); s.buffer = this.brown; s.loop = true; s.playbackRate.value = 0.8 + i * 0.15;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 40; const og = c.createGain(); og.gain.value = 0.25;
      const of = c.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 180;
      const g = c.createGain(); g.gain.value = 0;
      const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
      s.connect(f); f.connect(g); o.connect(of); of.connect(og); og.connect(g); g.connect(p); p.connect(this.master);
      s.start(); o.start();
      this.cars.push({ f, o, g, p });
    }
    this.beepT = 0; this.exInit();
  },
  noiseBuf(sec, kind) {
    const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  },
  impulse(sec) {
    const c = this.ctx, n = Math.round(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < n; i++) {
        const t = i / c.sampleRate;
        // erken yansımalar (bina cepheleri) + sönen kuyruk
        const er = (i % Math.round(c.sampleRate * (0.019 + ch * 0.004)) < 3) ? 0.5 * Math.exp(-t / 0.08) : 0;
        d[i] = ((Math.random() * 2 - 1) * Math.exp(-t / (sec * 0.22)) * 0.6 + er) * (t < 0.008 ? t / 0.008 : 1);
      }
    }
    return b;
  },
  loopNoise(buf, type, f) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = buf; s.loop = true;
    s.playbackRate.value = U.rand(0.9, 1.1);
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
    const g = c.createGain(); g.gain.value = 0;
    s.connect(fl); fl.connect(g); g.connect(this.master); s.start();
    return [s, fl, g];
  },
  // 2 krank turu = 8 yanma; her silindir biraz farklı (dizelin "tok tok" karakteri)
  engineBuf(R, hard) {
    const c = this.ctx, sr = c.sampleRate, P = sr / (R / 60 * 2), nF = 8, N = Math.round(P * nF);
    const b = c.createBuffer(1, N, sr), d = b.getChannelData(0);
    const cyl = [1, 0.8, 0.93, 0.76];
    for (let k = 0; k < nF; k++) {
      const t0 = Math.round(k * P), a = cyl[k % 4] * U.rand(0.92, 1.08), len = Math.round(sr * (hard ? 0.03 : 0.07));
      let hpv = 0, prev = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr, w = Math.random() * 2 - 1;
        hpv = 0.65 * (hpv + w - prev); prev = w;
        const thump = Math.sin(2 * Math.PI * (hard ? 70 : 46) * t) * Math.exp(-t / (hard ? 0.008 : 0.016));
        const body = Math.sin(2 * Math.PI * 105 * t + 1.5 * Math.sin(2 * Math.PI * 31 * t)) * Math.exp(-t / 0.009) * 0.55;
        const knock = hpv * Math.exp(-t / 0.0022) * (hard ? 0.45 : 0.7);
        const rasp = w * Math.exp(-t / (hard ? 0.006 : 0.013)) * (hard ? 0.35 : 0.2);
        d[(t0 + i) % N] += a * (thump + body + knock + rasp);
      }
    }
    let m = 0; for (let i = 0; i < N; i++) m = Math.max(m, Math.abs(d[i]));
    for (let i = 0; i < N; i++) d[i] /= m;
    return b;
  },
  // ---------- egzoz ----------
  // Basınç darbeleri -> boru yankısı (geri beslemeli gecikme: borunun ucundan dönen ters dalga) -> susturucu tınısı -> hafif doyma -> ağız filtresi
  EGZ: {
    stok: { g: 0.2, lo: 5, mid: 0, hi: -4, fb: 0.3, d: 1, cut: 360, pop: 0 },
    tek: { g: 0.3, lo: 7, mid: 4, hi: 0, fb: 0.42, d: 1.5, cut: 620, pop: 0.25 },
    cift: { g: 0.36, lo: 9, mid: 5, hi: 2, fb: 0.5, d: 1.9, cut: 800, pop: 0.6 },
    dort: { g: 0.41, lo: 10, mid: 7, hi: 4, fb: 0.56, d: 2.4, cut: 1050, pop: 1 }
  },
  exBuf(R) {
    const c = this.ctx, sr = c.sampleRate, P = sr / (R / 60 * 2), nF = 48, N = Math.round(P * nF), b = c.createBuffer(1, N, sr), d = b.getChannelData(0), cy = [1, 0.74, 0.92, 0.66], tr = 0.0017 * Math.sqrt(900 / R);
    for (let k = 0; k < nF; k++) {
      const t0 = Math.round((k + U.rand(-0.012, 0.012)) * P) + N, a = cy[k % 4] * U.rand(0.94, 1.06), len = Math.round(sr * 0.045); let lp = 0;
      for (let i = 0; i < len; i++) { const t = i / sr, x = t / tr; lp += (Math.random() * 2 - 1 - lp) * 0.25; d[(t0 + i) % N] += a * (x * Math.exp(1 - x) - 0.42 * (t / (tr * 3.2)) * Math.exp(1 - t / (tr * 3.2)) + lp * 0.22 * Math.exp(-t / 0.006)); }
    }
    let m = 0, e = 0; for (let i = 0; i < N; i++) m += d[i]; m /= N; for (let i = 0; i < N; i++) { d[i] -= m; e += d[i] * d[i]; } e = 0.28 / Math.sqrt(e / N); for (let i = 0; i < N; i++) d[i] *= e; return b;
  },
  exInit() {
    const c = this.ctx, E = this.ex = { src: [] }, bq = (t, f, q) => { const n = c.createBiquadFilter(); n.type = t; n.frequency.value = f; n.Q.value = q; return n; };
    E.sum = c.createGain(); for (const R of [900, 2300]) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.exBuf(R); s.loop = true; g.gain.value = 0; s.connect(g); g.connect(E.sum); s.start(); E.src.push({ s, g, R }); }
    E.dl = c.createDelay(0.05); E.dl.delayTime.value = 0.0118; E.fl = bq('lowpass', 900, 0.5); E.fb = c.createGain(); E.fb.gain.value = -0.3; E.sum.connect(E.dl); E.dl.connect(E.fl); E.fl.connect(E.fb); E.fb.connect(E.sum);
    E.hp = bq('highpass', 34, 0.7); E.lo = bq('peaking', 88, 0.9); E.mid = bq('peaking', 215, 1.1); E.hi = bq('peaking', 560, 1.2); E.drv = c.createGain(); E.ws = c.createWaveShaper(); { const cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * 2.2 + 0.18) - Math.tanh(0.18); } E.ws.curve = cv; E.ws.oversample = '2x'; }
    E.f = bq('lowpass', 400, 0.6); E.f2 = bq('lowpass', 900, 0.5); E.g = c.createGain(); E.g.gain.value = 0; let q = E.sum; for (const n of [E.hp, E.lo, E.mid, E.hi, E.drv, E.ws, E.f, E.f2, E.g]) { q.connect(n); q = n; } E.g.connect(this.out); E.g.connect(this.revSend); E.id = ''; E.thr = 0; E.cd = 0;
  },
  // gazı bırakınca boruda kalan yakıtın patlaması
  pat(v, when) {
    const c = this.ctx, E = this.ex, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.white; f.type = 'bandpass'; f.frequency.value = U.rand(220, 520); f.Q.value = 0.8; g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(v, when + 0.0015); g.gain.exponentialRampToValueAtTime(0.001, when + U.rand(0.03, 0.07)); s.connect(f); f.connect(g); g.connect(E.sum); s.start(when, Math.random()); s.stop(when + 0.09);
  },
  exUpdate(v, dt, t, rpm, load, xf, lim) {
    const E = this.ex, id = this.EGZ[v.m.exP] ? v.m.exP : 'stok', K = this.EGZ[id]; if (id !== E.id) { E.id = id; E.lo.gain.value = K.lo; E.mid.gain.value = K.mid; E.hi.gain.value = K.hi; E.fb.gain.value = -K.fb; E.drv.gain.value = K.d; }
    for (const q of E.src) q.s.playbackRate.setTargetAtTime(rpm / q.R, t, 0.03); E.src[0].g.gain.setTargetAtTime(Math.cos(xf * Math.PI / 2), t, 0.05); E.src[1].g.gain.setTargetAtTime(Math.sin(xf * Math.PI / 2), t, 0.05);
    const ic = this.inside ? 0.62 : 1, fr = K.cut * (0.6 + load * 1.15 + rpm / 4000 * 0.8) * ic; E.f.frequency.setTargetAtTime(fr, t, 0.07); E.f2.frequency.setTargetAtTime(fr * 2.2, t, 0.07);
    E.g.gain.setTargetAtTime(K.g * (0.5 + load * 0.5 + rpm / 4000 * 0.3) * lim * (this.inside ? 0.75 : 1), t, v.limiter ? 0.004 : 0.06);
    // gaz kesilince: patlama + turbo tahliyesi
    E.cd -= dt; const kes = E.thr > 0.6 && load < 0.4; E.thr = load; if (kes && rpm > 1900 && E.cd <= 0) {
      E.cd = 0.5; const sh = v.shiftT > 0, n = K.pop > 0 ? sh ? U.randInt(1, 2) : Math.round(U.rand(2, 4) + K.pop * 4) : 0; let w = t + 0.05; for (let i = 0; i < n; i++) { this.pat(K.pop * U.rand(0.5, 1.5) * (1 - i / n * 0.5), w); w += U.rand(0.04, 0.13); }
      if (v.pf && v.pf.t >= 1.3) this.noiseHit(0.32, this.inside ? 0.07 : 0.045, 3400, 1300, t + 0.02, 1.1);
    }
  },
  duduk() {
    if (!this.ctx) return; const c = this.ctx; for (const [w, d] of [[0, 0.16], [0.24, 0.5]]) for (const f of [2780, 2960]) { const t = c.currentTime + w, o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.frequency.value = f; l.frequency.value = 34; lg.gain.value = 110; l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.02); g.gain.setValueAtTime(0.06, t + d - 0.04); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g); g.connect(this.master); o.start(t); l.start(t); o.stop(t + d); l.stop(t + d); }
  },
  siren() {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 0.7; o.frequency.setValueAtTime(560, t); for (let k = 0; k < 3; k++) { o.frequency.linearRampToValueAtTime(1380, t + k * 0.8 + 0.4); o.frequency.linearRampToValueAtTime(560, t + k * 0.8 + 0.8); } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.05); g.gain.setValueAtTime(0.13, t + 2); g.gain.linearRampToValueAtTime(0, t + 2.4); o.connect(f); f.connect(g); g.connect(this.master); o.start(t); o.stop(t + 2.45);
  },
  // ---------- kornalar ----------
  // Gerçek değerler: çift tonlu araç kornası 400/500 Hz ya da 420/500 Hz, kamyon havalısı 125-180 Hz, tren kornası 311-622 Hz akor.
  // Ses rengi: diskli kornada enerji 2-4 kHz'de toplanır (keskin), salyangoz/borulu kornada 800-2000 Hz'de (dolgun), havalıda 300-1500 Hz'de (kalın).
  RENK: {
    // Bosch/Hella çan: enerjinin çoğu 3,0-3,5 kHz'de çınlar (örnek kayıttan ölçüldü)
    can: (f) => 1.0 * Math.exp(-(((f - 3210) / 230) ** 2)) + 0.14 * Math.exp(-(((f - 345) / 160) ** 2)) + 0.1 * Math.exp(-(((f - 1800) / 350) ** 2)) + 0.03,
    disk: (f) => 0.5 * Math.exp(-(((f - 700) / 600) ** 2)) + 1.0 * Math.exp(-(((f - 2500) / 800) ** 2)) + 0.75 * Math.exp(-(((f - 3500) / 600) ** 2)) + 0.22,
    boru: (f) => 1.0 * Math.exp(-(((f - 600) / 480) ** 2)) + 0.95 * Math.exp(-(((f - 1500) / 620) ** 2)) + 0.35 * Math.exp(-(((f - 2700) / 700) ** 2)) + 0.08,
    hava: (f) => 1.0 * Math.exp(-(((f - 260) / 230) ** 2)) + 1.0 * Math.exp(-(((f - 750) / 420) ** 2)) + 0.5 * Math.exp(-(((f - 1500) / 600) ** 2)) + 0.05,
    gemi: (f) => 1.2 * Math.exp(-(((f - 170) / 170) ** 2)) + 0.7 * Math.exp(-(((f - 480) / 300) ** 2)) + 0.14 * Math.exp(-(((f - 1100) / 500) ** 2))
  },
  wave(kind, f) {
    this.wc = this.wc || new Map(); const k = kind + Math.round(f / 12), c = this.ctx; let w = this.wc.get(k); if (w && w.ctx === c) return w.w;
    const n = Math.min(80, Math.floor(9000 / f)), re = new Float32Array(n + 1), im = new Float32Array(n + 1), R = this.RENK[kind];
    for (let i = 1; i <= n; i++) { const fr = i * f, a = R(fr) / Math.pow(i, 0.25) * (fr > 5500 ? Math.exp(-(fr - 5500) / 1400) : 1) * (0.8 + 0.4 * Math.abs(Math.sin(i * 12.9))), ph = i * i * 0.37; re[i] = a * Math.cos(ph); im[i] = a * Math.sin(ph); }
    w = { ctx: c, w: c.createPeriodicWave(re, im) }; this.wc.set(k, w); return w.w;
  },
  // freqs: borular; kind: ses rengi. when verilirse kendiliğinden çalıp biter, verilmezse horn() açıp kapatır
  hornChain(freqs, dest, pan, when, dur, vol, kind) {
    const c = this.ctx, g = c.createGain(), mix = c.createGain(), ws = c.createWaveShaper(), cv = new Float32Array(1024), oscs = []; kind = kind || 'disk'; g.gain.value = 0; mix.gain.value = 1.15 / Math.sqrt(freqs.length);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * 1.5) / Math.tanh(1.5); } ws.curve = cv; ws.oversample = '2x';
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = Math.min(...freqs) * 0.55; mix.connect(ws); ws.connect(hp); hp.connect(g);
    freqs.forEach((f, i) => {
      // her boru iki hafif farklı kaynaktan: gerçekteki gibi canlı, vuruşlu ses
      for (const [dt, a] of [[0, 0.75], [kind === 'disk' ? 1.1 : kind === 'can' ? 0.25 : 0.6, 0.35]]) { const o = c.createOscillator(), og = c.createGain(); o.setPeriodicWave(this.wave(kind, f)); o._f = f + dt * (i % 2 ? -1 : 1) + U.rand(-0.4, 0.4); o._i = i; o.frequency.value = o._f; og.gain.value = a; o.connect(og); og.connect(mix); oscs.push(o); }
    });
    // küçük basınç dalgalanması
    const ln = c.createBufferSource(), lf = c.createBiquadFilter(), lg = c.createGain(); ln.buffer = this.brown; ln.loop = true; lf.type = 'lowpass'; lf.frequency.value = 14; lg.gain.value = kind === 'disk' ? 14 : 30; ln.connect(lf); lf.connect(lg); for (const o of oscs) lg.connect(o.detune); oscs.push(ln);
    let out = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = U.clamp(pan, -1, 1); g.connect(p); out = p; }
    out.connect(dest); g._oscs = oscs;
    if (when === undefined) for (const o of oscs) o.start();
    else { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + 0.012); g.gain.setValueAtTime(vol, Math.max(when + 0.013, when + dur - 0.03)); g.gain.linearRampToValueAtTime(0, when + dur); for (const o of oscs) { o.start(when); o.stop(when + dur + 0.05); } }
    return g;
  },
  honkOnce(freqs, dur, vol, pan, delay, kind) { if (!this.ctx) return; this.hornChain(freqs, this.master, pan, this.ctx.currentTime + (delay || 0), dur, vol, kind); },
  HORNS: {
    standart: { f: [400, 500], k: 'disk', vol: 0.36, att: 0.012, rel: 0.03 },
    salyangoz: { f: [420, 500], k: 'boru', vol: 0.5, att: 0.02, rel: 0.05 },
    // titrek röle: iki çan korna birlikte, röle saniyede ~10 kez düzensiz kesip bırakır
    titrek: { f: [306, 374], k: 'can', vol: 0.4, att: 0.006, rel: 0.03, trem: true },
    roleli: { f: [340, 415, 500], k: 'boru', vol: 0.58, att: 0.008, rel: 0.04 },
    havali: { f: [147, 175, 220], k: 'hava', vol: 0.62, att: 0.07, rel: 0.2, air: true },
    otobus: { f: [196, 247, 294, 392], k: 'hava', vol: 0.6, att: 0.06, rel: 0.18, air: true },
    tren: { f: [311, 370, 415, 494, 622], k: 'boru', vol: 0.64, att: 0.1, rel: 0.3, air: true },
    gemi: { f: [82, 110, 138], k: 'gemi', vol: 0.68, att: 0.2, rel: 0.45, air: true },
    melodi: { mel: [[659, 0.12], [784, 0.12], [988, 0.12], [784, 0.12], [880, 0.24], [0, 0.06], [880, 0.1], [988, 0.1], [1175, 0.3]], k: 'boru' },
    merdiven: { mel: [[392, 0.1], [494, 0.1], [587, 0.1], [784, 0.2], [587, 0.1], [784, 0.42]], k: 'hava' },
    kukaracha: { mel: [[349, 0.13], [349, 0.13], [349, 0.13], [466, 0.26], [587, 0.26], [0, 0.05], [349, 0.13], [349, 0.13], [349, 0.13], [466, 0.26], [587, 0.4]], k: 'hava' }
  },
  hornType: 'standart',
  setHorn(type) {
    this.hornType = this.HORNS[type] ? type : 'standart'; if (!this.ctx) return;
    if (this.hornG) { try { for (const o of this.hornG._oscs) o.stop(); this.hornG.disconnect(); } catch (e) { } this.hornG = null; }
    const H = this.HORNS[this.hornType]; if (H.f) this.hornG = this.hornChain(H.f, H.trem ? this.tremNode() : this.master, 0, undefined, undefined, undefined, H.k); this.hornOn = false;
  },
  // röle kapısı: kabin filtresine girmez, yoksa çan tınısı içeride kaybolur
  tremNode() {
    if (this.trG && this.trG.context === this.ctx) return this.trG;
    const c = this.ctx, sr = c.sampleRate; this.trG = c.createGain(); this.trG.gain.value = 0; this.trG.connect(this.out); this.trG.connect(this.revSend);
    const n = sr * 6, b = this.trBuf = c.createBuffer(1, n, sr), d = b.getChannelData(0); let i = 0, y = 0;
    while (i < n) {
      const per = U.rand(0.088, 0.116), on = per * U.rand(0.5, 0.64), a = U.rand(0.8, 1), low = U.rand(0.08, 0.2), m = Math.round(per * sr);
      for (let k = 0; k < m && i < n; k++, i++) { const t = k / sr, tg = t < on ? a : low; y += (tg - y) * (1 - Math.exp(-1 / (sr * (t < on ? 0.004 : 0.009)))); d[i] = y; }
    }
    return this.trG;
  },
  tremStart(t, P) {
    const c = this.ctx; this.tremStop(t); const s = this.trS = c.createBufferSource(), dg = c.createGain(); s.buffer = this.trBuf; s.loop = true;
    s.connect(this.trG.gain); dg.gain.value = 45; s.connect(dg); for (const o of P) dg.connect(o.detune); // çekiliyken 313/383 Hz, kapanırken perde hafif düşer
    s.start(t);
  },
  tremStop(t) { if (this.trS) { try { this.trS.stop(t); } catch (e) { } this.trS = null; } },
  horn(on) {
    if (!this.ctx) return; const t = this.ctx.currentTime, H = this.HORNS[this.hornType];
    if (H.mel) { if (on && !(this.melEnd > t)) this.melody(H); return; }
    if (!this.hornG) this.setHorn(this.hornType); if (on === this.hornOn) return; this.hornOn = on;
    const g = this.hornG.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    const P = this.hornG._oscs.filter(o => o._f);
    if (on) {
      if (H.trem) this.tremStart(t, P);
      g.linearRampToValueAtTime(H.vol * 0.75, t + H.att); g.linearRampToValueAtTime(H.vol, t + H.att + 0.12);
      // havalıda basınç dolarken perde yükselir, borular sırayla açılır; röleli/diskte küçük "tık"
      for (const o of P) { const s = H.air ? 0.82 : 0.965, d = H.air ? 0.1 + o._i * 0.025 : 0.02; o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(o._f * s, t); o.frequency.exponentialRampToValueAtTime(o._f, t + d); }
      if (H.air) this.noiseHit(0.16, 0.08, 2200, 1200, t, 1.2); else this.noiseHit(0.02, 0.06, 1800, null, t, 2);
    } else {
      g.linearRampToValueAtTime(0, t + H.rel); if (H.trem) this.tremStop(t + H.rel + 0.01);
      for (const o of P) { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(o._f, t); o.frequency.linearRampToValueAtTime(o._f * (H.air ? 0.86 : 0.98), t + H.rel); }
      if (H.air) this.noiseHit(0.5, 0.07, 4500, 2600, t + 0.05, 0.7); // pışşş
    }
  },
  melody(H) { let tt = this.ctx.currentTime + 0.01; for (const [f, d] of H.mel) { if (f) this.hornChain([f, f * 1.26], this.master, 0, tt, d, 0.5, H.k); tt += d; } this.melEnd = tt; },
  aiHonk(dist, pan) {
    if (!this.ctx) return;
    const v = 0.34 * (1 - dist / 120); if (v < 0.01) return;
    const [f, k] = U.pick([[[400, 500], 'disk'], [[420, 500], 'boru'], [[350, 420], 'disk'], [[340, 415], 'boru'], [[430], 'disk'], [[300, 500], 'disk']]);
    this.honkOnce(f, U.rand(0.18, 0.45), v, pan, 0, k);
    if (Math.random() < 0.45) this.honkOnce(f, U.rand(0.15, 0.3), v, pan, 0.32, k);
  },
  update(v, dt, active) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (!active) { for (const g of [this.eG, this.eHG, this.e2G, this.tbG, this.roadG, this.windG, this.skidG, this.subG, this.sqG, this.bpG, this.ex.g, ...this.cars.map(q => q.g)]) g.gain.setTargetAtTime(0, t, 0.1); return; }
    // kabin içi / dışı
    this.cabin.frequency.setTargetAtTime(this.inside ? 2600 : 18000, t, 0.15);
    // ateşleme bası
    this.sub.frequency.setTargetAtTime(v.rpm / 60 * 2, t, 0.03);
    this.subG.gain.setTargetAtTime((this.inside ? 0.1 : 0.04) * (0.5 + v.thr * 0.6), t, 0.08);
    // devir kesici: motor sesi kesik kesik
    // fren gıcırtısı (durmak üzereyken)
    const sqk = v.brk > 0 && Math.abs(v.vx) > 0.4 && Math.abs(v.vx) < 3.5 ? 0.025 : 0;
    this.sqG.gain.setTargetAtTime(sqk, t, 0.06);
    // geri vites uyarısı
    if (v.rev && Math.abs(v.vx) > 0.05 || (v.rev && v.thr > 0)) { this.beepT += dt; this.bpG.gain.setTargetAtTime(this.beepT % 1 < 0.5 ? 0.05 : 0, t, 0.005); } else { this.beepT = 0; this.bpG.gain.setTargetAtTime(0, t, 0.01); }
    // çevre araçları
    if (this.carList) {
      const near = this.carList.slice().sort((a, b) => a.d - b.d).slice(0, 3);
      this.cars.forEach((q, i) => {
        const c = near[i];
        if (!c) { q.g.gain.setTargetAtTime(0, t, 0.2); return; }
        const big = c.c.t.k === 'bus' ? 1.8 : c.c.t.k === 'van' ? 1.2 : 1;
        q.g.gain.setTargetAtTime(Math.max(0, 1 - c.d / 45) ** 2 * 0.22 * big * (0.4 + Math.min(c.c.v, 14) / 14), t, 0.1);
        q.f.frequency.setTargetAtTime(250 + c.c.v * 40, t, 0.1);
        q.o.frequency.setTargetAtTime((c.c.t.k === 'bus' ? 28 : 38) + c.c.v * 4 + Math.max(0, c.c.acc) * 8, t, 0.1);
        if (q.p.pan) q.p.pan.setTargetAtTime(U.clamp(c.pan, -1, 1), t, 0.05);
      });
    }
    const rpm = v.rpm, sp = Math.abs(v.vx), load = v.thr * (v.shiftT > 0 ? 0.25 : 1);
    const pr = rpm / this.R0;
    this.eng.playbackRate.setTargetAtTime(pr, t, 0.03); this.eng2.playbackRate.setTargetAtTime(pr, t, 0.03);
    this.engH.playbackRate.setTargetAtTime(rpm / this.R1, t, 0.03); this.eHF.frequency.setTargetAtTime(900 + rpm * 0.5 + load * 2200, t, 0.06);
    const xf = U.clamp((rpm - 1300) / 1500, 0, 1), gLo = Math.cos(xf * Math.PI / 2), gHi = Math.sin(xf * Math.PI / 2);
    this.eF.frequency.setTargetAtTime(320 + rpm * 0.35 + load * 1900, t, 0.06);
    const lim = v.limiter ? (Math.sin(t * 115) > 0 ? 1 : 0.2) : 1;
    const eAmp = (0.24 + load * 0.28 + rpm / 4000 * 0.1) * lim * (this.inside ? 1.15 : 1) * 0.85; this.exUpdate(v, dt, t, rpm, load, xf, lim);
    this.eG.gain.setTargetAtTime(eAmp * gLo, t, v.limiter ? 0.004 : 0.06); this.eHG.gain.setTargetAtTime(eAmp * gHi * 0.85, t, v.limiter ? 0.004 : 0.06);
    // yankı miktarı: ortam (dar sokak/cadde/açık) + kabin içi daha az
    this.revSend.gain.setTargetAtTime(this.env * (this.inside ? 0.45 : 1), t, 0.5);
    this.e2G.gain.setTargetAtTime(0.035 + load * 0.05, t, 0.08);
    this.tb.frequency.setTargetAtTime(800 + rpm * 0.95, t, 0.12);
    this.tbG.gain.setTargetAtTime(Math.max(0, (rpm - 1500) / 2500) * load * 0.022, t, 0.15);
    this.roadF.frequency.setTargetAtTime(140 + sp * 22, t, 0.2); this.roadG.gain.setTargetAtTime(Math.min(0.4, sp * 0.014), t, 0.2);
    this.windF.frequency.setTargetAtTime(300 + sp * 18, t, 0.3); this.windG.gain.setTargetAtTime(Math.max(0, sp - 12) * 0.006, t, 0.3);
    const slip = Math.abs(v.vy) + (v.hand ? sp * 0.25 : 0) + (v.brk > 0 && sp > 9 ? 0.5 : 0);
    this.skidG.gain.setTargetAtTime(U.clamp((slip - 1.3) * 0.07, 0, 0.14), t, 0.05);
    this.skidF.frequency.setTargetAtTime(850 + sp * 14, t, 0.1);
    this.ambT -= dt;
    if (this.ambT <= 0) {
      this.ambT = U.rand(6, 16);
      if (v.x > 700 && Math.random() < 0.8) this.birds();
      else if (CITY.ist && v.x < 170 && Math.random() < 0.6) this.gull();
      else this.honkOnce(U.pick([[330, 415], [370, 466], [440, 554]]), U.rand(0.15, 0.4), 0.035, U.rand(-0.9, 0.9));
    }
  },
  engine(rpm, thr, on) { if (!on) this.update(null, 0, false); },
  birds() {
    const c = this.ctx, t0 = c.currentTime + 0.05, pan = U.rand(-0.9, 0.9), f0 = U.rand(2600, 4200), n = U.randInt(3, 7);
    for (let k = 0; k < n; k++) {
      const t = t0 + k * U.rand(0.08, 0.16), o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null;
      o.type = 'sine'; o.frequency.setValueAtTime(f0 * U.rand(0.9, 1.1), t); o.frequency.exponentialRampToValueAtTime(f0 * U.rand(1.2, 1.6), t + 0.06);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.02, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      o.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(this.master); } else g.connect(this.master);
      o.start(t); o.stop(t + 0.08);
    }
  },
  gull() {
    const c = this.ctx, t0 = c.currentTime, pan = U.rand(-0.8, 0.8);
    for (let k = 0; k < 3; k++) {
      const t = t0 + k * U.rand(0.28, 0.4), o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null;
      o.type = 'triangle'; o.frequency.setValueAtTime(1900, t); o.frequency.exponentialRampToValueAtTime(1150, t + 0.25);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      o.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(this.master); } else g.connect(this.master);
      o.start(t); o.stop(t + 0.3);
    }
  },
  ding() {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    [[2093, 0], [2637, 0.07], [3136, 0.14]].forEach(([fr, dl]) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = fr;
      g.gain.setValueAtTime(0.0001, t + dl); g.gain.exponentialRampToValueAtTime(0.07, t + dl + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dl + 0.4);
      o.connect(g); g.connect(this.master); o.start(t + dl); o.stop(t + dl + 0.45);
    });
  },
  noiseHit(dur, vol, freq, sweep, when, q) {
    if (!this.ctx) return; const c = this.ctx, t = when || c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.white;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); if (sweep) f.frequency.linearRampToValueAtTime(sweep, t + dur); f.Q.value = q || 1.2;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur);
  },
  thump(freq, dur, vol, when) {
    const c = this.ctx, t = when || c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur);
  },
  door(open) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.noiseHit(0.75, 0.12, 260, 520, t, 2.5);        // ray üzerinde kayma
    this.noiseHit(0.5, 0.05, 2400, 1800, t + 0.1, 3);   // makara cızırtısı
    this.thump(open ? 90 : 120, 0.18, 0.35, t + 0.72);   // dayanma "tak"
    this.noiseHit(0.08, 0.15, 1500, null, t + 0.72, 1);
  },
  // vites geçişi: mekanik "tık-tak"
  shift() {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.noiseHit(0.05, 0.12, 2600, null, t, 3); this.thump(180, 0.06, 0.12, t + 0.01);
    this.noiseHit(0.06, 0.08, 1800, null, t + 0.09, 3);
  },
  // vites dişlisi sürtmesi
  grind() {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(320, t); o.frequency.linearRampToValueAtTime(260, t + 0.45);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 38; lg.gain.value = 120; lfo.connect(lg); lg.connect(o.frequency);
    f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 1.5;
    g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(f); f.connect(g); g.connect(this.master); o.start(t); lfo.start(t); o.stop(t + 0.5); lfo.stop(t + 0.5);
    this.noiseHit(0.45, 0.1, 3000, 2000, t, 2);
  },
  crash(k) {
    if (!this.ctx) return; const v = U.clamp(k, 0.15, 0.8);
    this.thump(70, 0.3, v, null); this.noiseHit(0.45, v * 0.7, 400); this.noiseHit(0.3, v * 0.5, 2200);
    if (k > 0.35) this.noiseHit(0.6, v * 0.25, 5000, 3000, this.ctx.currentTime + 0.05, 4);
  }
};
