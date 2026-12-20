'use strict';
// ---------------------------------------------------------------------------
// Ana oyun: döngü, giriş, kamera, sefer/saat sistemi, arayüz
// ---------------------------------------------------------------------------
const SAVE_KEY = 'kankaMinibus_v1';
const COLORS = [
  { id: 'turkuaz', name: 'Turkuaz', hex: 0x13a6a0, price: 0 },
  { id: 'beyaz', name: 'Beyaz', hex: 0xeef0f0, price: 600 },
  { id: 'sari', name: 'Sarı', hex: 0xf2c21b, price: 600 },
  { id: 'lacivert', name: 'Lacivert', hex: 0x1d2f5e, price: 900 },
  { id: 'bordo', name: 'Bordo', hex: 0x7a1a2a, price: 900 },
  { id: 'siyah', name: 'Siyah', hex: 0x0d0f12, price: 1100 },
  { id: 'gumus', name: 'Gümüş', hex: 0xa9b0b6, price: 800 },
  { id: 'yesil', name: 'Yeşil', hex: 0x1d5a3a, price: 900 },
  { id: 'kirmizi', name: 'Kırmızı', hex: 0xb3141c, price: 900 },
  { id: 'turuncu', name: 'Turuncu', hex: 0xe8641a, price: 900 },
  { id: 'mavi', name: 'Mavi', hex: 0x1f5fc0, price: 900 },
  { id: 'bebek', name: 'Bebek mavisi', hex: 0x8ec5e8, price: 800 },
  { id: 'mor', name: 'Mor', hex: 0x5a2a9a, price: 1100 },
  { id: 'pembe', name: 'Pembe', hex: 0xe85a9c, price: 1100 },
  { id: 'krem', name: 'Krem', hex: 0xe6d8b4, price: 700 },
  { id: 'kahve', name: 'Kahve', hex: 0x4a2c1a, price: 900 },
  { id: 'fistik', name: 'Fıstık yeşili', hex: 0x8fc43a, price: 1000 },
  { id: 'altin', name: 'Altın', hex: 0xb98a2c, price: 2000 }
];
const HORNS = [
  { id: 'standart', name: 'Standart', price: 0 },
  { id: 'titrek', name: 'Titrek röle (Bosch/Hella çan)', price: 0 },
  { id: 'salyangoz', name: 'Salyangoz', price: 250 },
  { id: 'roleli', name: 'Röleli üçlü', price: 450 },
  { id: 'havali', name: 'Havalı tır', price: 1200 },
  { id: 'otobus', name: 'Otobüs havalı', price: 1100 },
  { id: 'tren', name: 'Tren kornası', price: 1800 },
  { id: 'gemi', name: 'Vapur düdüğü', price: 1500 },
  { id: 'melodi', name: 'Melodili', price: 700 },
  { id: 'merdiven', name: 'Merdiven havalı', price: 900 },
  { id: 'kukaracha', name: 'Kukaracha', price: 1000 }
];
const STRONG = ['titrek', 'havali', 'otobus', 'tren', 'gemi', 'kukaracha', 'merdiven'];
const TIMES = [['Sabah', 7.5], ['Öğle', 12.5], ['Akşamüstü', 17.5], ['Gün batımı', 19.4], ['Gece', 22]];
const $ = id => document.getElementById(id);

const G = {
  state: 'loading', time: 0, clock: 7 * 3600 + 29 * 60, camMode: 0, keys: {}, trip: null, proj: null,
  bubbles: [], mapZoom: 0.42, hornT: 0, honks: [], crashCd: 0, uiT: 0, camYaw: 0,
  look: 0, lookP: 0, mYaw: 0, mPitch: 0, mDown: false, mx: 0, my: 0,
  addMoney(v) { this.save.money += v; ON.earn += v; }, adm: {},
  rate(v) { this.save.rating = U.clamp(this.save.rating + v, 1, 5); },
  toast(text, cls) {
    const box = $('toasts'); const d = document.createElement('div'); d.className = 'toast ' + (cls || 'info'); d.textContent = PHONE ? Phone.tx(text) : text;
    box.appendChild(d); while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => d.remove(), 3400);
  },
  say(obj, text, dur) {
    if (this.bubbles.length > 6) { const b = this.bubbles.shift(); b.el.remove(); }
    const el = document.createElement('div'); el.className = 'bub'; el.textContent = text; $('bubbles').appendChild(el);
    this.bubbles.push({ obj, el, t: dur || 2.4 });
  },
  aiHonk(c, text) {
    let pan = 0;
    if (typeof camera !== 'undefined' && camera) { const e = camera.matrixWorld.elements, dx = c.x - camera.position.x, dz = c.z - camera.position.z, d = Math.hypot(dx, dz) || 1; pan = (dx * e[0] + dz * e[2]) / d; }
    Sound.aiHonk(Math.hypot(c.x - this.van.x, c.z - this.van.z), pan * 0.8);if (text && Math.random() < 0.8) this.say(c, text); }
};

function loadSave() {
  const def = { mods: {}, ownedMods: [], tMode: 'cevir', tSens: 100, quality: PHONE ? 'orta' : 'yuksek', money: 500, rating: 4.5, color: 'turkuaz', owned: ['turkuaz'], damage: 0, trips: 0, carried: 0, manual: false, horn: 'titrek', ownedHorns: ['standart', 'titrek'], fovOut: 62, fovIn: 78, camDist: 13, vol: 85, mode: 'hat', custom: [], place: 0, startT: 7.5 };
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s) { Object.assign(def, s); if (!def.ownedHorns.includes('titrek')) { def.ownedHorns.push('titrek'); def.horn = 'titrek'; } return def; } } catch (e) { }
  return def;
}
function persist() { try { G.save.damage = G.van.damage; if (G.van.odo) G.save.odo = Math.round(G.van.odo * 10) / 10; localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch (e) { } }

function reloadGame() { persist(); $('loading').classList.remove('hidden'); setTimeout(() => location.reload(), 60); }

// ---------- kurulum ----------
let renderer, scene, camera, sun, van, traffic, people;
function init() {
  G.save = loadSave();
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); GFX.init(renderer);
  camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.15, CITY.far || 4500);
  DAY.init(scene, renderer); sun = DAY.sun; G.clock = G.save.startT * 3600 - 60; if (ON.on) ON.time();

  W.build(scene, renderer); if (PHONE) W.viewR = 700;
  const col = COLORS.find(c => c.id === G.save.color) || COLORS[0];
  van = G.van = new Van(scene, col.hex);
  van.damage = G.save.damage || 0;
  van.manual = !!G.save.manual;
  Mods.apply(); resetVanAtTerminal(1);
  if (ON.on) ON.seed(ON.s.code + 'park'); traffic = G.traffic = new Traffic(scene); traffic.init(PHONE ? 50 : 80, van);
  if (ON.on) ON.unseed(); applyQuality();
  people = G.people = new People(scene);
  if (W.mode === 'hat') newTrip(1, ON.on ? ON.tripDep(100) : G.save.startT * 3600); else { G.trip = null; W.stops = []; }
  DAY.set(G.clock, true);
  buildMinimap();
  bindUI(); Mods.bind(); if (PHONE) Phone.init(); PhoneLink.init(); ON.init(); Foot.init(); CP.init(); Yt.init();
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; G.viewOff = false; camera.clearViewOffset(); camera.updateProjectionMatrix(); });
  setTimeout(() => $('help').classList.add('hidden'), 45000);
  $('loading').classList.add('hidden');
  showMenu();
  requestAnimationFrame(frame);
}

// gidiş (1) ve dönüş (-1) gerçekte farklı sokaklardan; minibüsü o yönün ilk durağına koyar
function resetVanAtTerminal(dir) {
  Kova.clear(); Kova.tr.length = 0;
  if (W.mode === 'gez') { const q = Editor.PLACES[ON.on ? ON.s.place : G.save.place] || Editor.PLACES[0], b = W.laneNear(q[1], q[2]), l = b.l, o = l.hw - 1.5; if (ON.on) b.p = l.at(U.clamp(b.s + ON.s.slot * 10.5, 2, l.L - 2)); van.place(b.p.x - b.p.dz * o, b.p.z + b.p.dx * o, Math.atan2(b.p.dx, b.p.dz)); G.camYaw = van.yaw; return; }
  Route.use(dir);
  const p = Route.at(W.stops[0].s - 22 + (ON.on ? ON.s.slot * 10.5 : 0)), d = { x: p.dx, z: p.dz }, r = { x: -d.z, z: d.x };
  const lat = p.hw - 1.5;
  van.place(p.x + r.x * lat, p.z + r.z * lat, Math.atan2(d.x, d.z));
  G.camYaw = van.yaw;
}

// ---------- sefer ----------
function newTrip(dir, depart) {
  Route.use(dir); G.proj = null;
  const stops = W.stops.slice();
  const s0 = stops[0].s;
  const planned = stops.map((st, k) => depart + Math.abs(st.s - s0) / 7.2 + 25 * k);
  G.trip = { dir: 1, way: dir, stops, planned, idx: 0, departed: false, depart, fares: 0, bonus: 0, fines: 0, carried: 0, onTime: 0, evaluated: 0, results: [], arrived: false, done: false, dmg0: van.damage, rating0: G.save.rating };
  people.resetForTrip(G.trip);
}
function evalStop(t, k, dl, dep) {
  const name = t.stops[k].name;
  t.evaluated++;
  if (Math.abs(dl) <= 60) { t.onTime++; G.addMoney(15); t.bonus += 15; G.toast(`${name}: ${dep ? 'kalkış ' : ''}zamanında ✓ +15₺`, 'good'); G.rate(0.03); }
  else if (dl > 0) { G.rate(-Math.min(0.3, 0.05 * dl / 60)); G.toast(`${name}: ${U.mmss(dl)} geç`, 'bad'); }
  else { if (dep) G.rate(-0.05); G.toast(`${name}: ${U.mmss(dl)} erken${dep ? ' kalktın' : ''}`, 'info'); }
}
function tripUpdate(dt, proj) {
  const t = G.trip; if (!t) return;
  const dir = t.dir, vs = proj.s, n = t.stops.length;
  if (!t.departed) {
    if ((vs - t.stops[0].s) * dir > 25 && proj.dist < 40) { t.departed = true; evalStop(t, 0, G.clock - t.planned[0], true); t.idx = 1; }
  } else if (t.idx < n - 1) {
    const st = t.stops[t.idx];
    if ((vs - st.s) * dir > 15 && proj.dist < 45) {
      evalStop(t, t.idx, G.clock - t.planned[t.idx], false);
      const left = people.waitingAt(t.idx);
      if (left > 0 && van.passengers.length < van.capacity) { G.rate(-0.05 * left); G.toast(`Durakta ${left} yolcu bıraktın`, 'bad'); }
      t.idx++;
    }
  } else if (!t.arrived) {
    const st = t.stops[n - 1];
    if (Math.abs(vs - st.s) < 30 && proj.dist < 20 && van.stopped()) {
      t.arrived = true; evalStop(t, n - 1, G.clock - t.planned[n - 1], false);
      G.toast('Son durak! Kapıyı aç (F), yolcular insin', 'info');
    }
  } else if (!t.done && van.passengers.length === 0 && !Foot.on) {
    t.doneT = (t.doneT || 0) + dt;
    if (t.doneT > 1.5) { t.done = true; ON.trips++; ON.ev(['t', t.fares + t.bonus - t.fines]); showSummary(); }
  }
}
function fine(v, why) { if (G.adm.ceza) { G.toast(`${why}: admin, ceza yok`, 'info'); return; } G.addMoney(-v); if (G.trip) G.trip.fines += v; G.toast(`${why} −${v}₺`, 'bad'); const f = $('flashfx'); f.style.transition = 'none'; f.style.opacity = 0.7; requestAnimationFrame(() => { f.style.transition = 'opacity .5s'; f.style.opacity = 0; }); }

// ---------- ayarlar ----------
function applyQuality() {
  const hi = G.save.quality !== 'orta'; GFX.hi = hi;
  renderer.setPixelRatio(PHONE ? Phone.pr : Math.min(window.devicePixelRatio, hi ? 1.5 : 1));
  renderer.setSize(innerWidth, innerHeight);
  const ms = (hi ? 4096 : 2048) / (PHONE ? 2 : 1);
  if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  if (Sound.out) Sound.out.gain.value = G.save.vol / 100;
}
function setGearbox(manual) {
  G.save.manual = manual; van.manual = manual;
  van.mg = 1; van.gear = 1; van.rev = false; van.shiftT = 0;
  persist();
}
function renderSettings() {
  const s = G.save;
  const html = `
    <span>Şanzıman</span><div class="seg"><button data-gb="0" class="${s.manual ? '' : 'on'}">Otomatik</button><button data-gb="1" class="${s.manual ? 'on' : ''}">${PHONE ? 'Manuel' : 'Manuel (fare ile)'}</button></div>
    <span>Dış kamera açısı</span><input type="range" min="45" max="95" data-k="fovOut" value="${s.fovOut}"><span class="v">${s.fovOut}°</span>
    <span>İç kamera açısı</span><input type="range" min="60" max="110" data-k="fovIn" value="${s.fovIn}"><span class="v">${s.fovIn}°</span>
    <span>Kamera mesafesi</span><input type="range" min="8" max="24" data-k="camDist" value="${s.camDist}"><span class="v">${s.camDist} m</span>
    <span>Polis çevirmesi</span><div class="seg"><button data-cv="1" class="${s.cev === false ? '' : 'on'}">Açık</button><button data-cv="0" class="${s.cev === false ? 'on' : ''}">Kapalı</button></div>
    <span>Ses</span><input type="range" min="0" max="100" data-k="vol" value="${s.vol}"><span class="v">%${s.vol}</span>
    <span>Grafik</span><div class="seg"><button data-q="yuksek" class="${s.quality !== 'orta' ? 'on' : ''}">Yüksek</button><button data-q="orta" class="${s.quality === 'orta' ? 'on' : ''}">Orta (hızlı)</button></div>${PHONE ? `<span>Direksiyon</span><div class="seg">${[['cevir', 'Çevir'], ['ok', 'Ok tuşları'], ['kaydir', 'Kaydır']].map(([k, n]) => `<button data-tm="${k}" class="${s.tMode === k ? 'on' : ''}">${n}</button>`).join('')}</div><span>Direksiyon hassasiyeti</span><input type="range" min="50" max="160" step="5" data-k="tSens" value="${s.tSens}"><span class="v">%${s.tSens}</span>` : ''}`;
  for (const id of ['setM', 'setP']) {
    const el = $(id); if (!el) continue;
    el.innerHTML = html;
    for (const b of el.querySelectorAll('[data-gb]')) b.onclick = () => { setGearbox(b.dataset.gb === '1'); renderSettings(); renderMenu(); };
    for (const b of el.querySelectorAll('[data-cv]')) b.onclick = () => { s.cev = b.dataset.cv === '1'; if (!s.cev) { Cev.clear(); Kova.clear(); } persist(); renderSettings(); };
    for (const b of el.querySelectorAll('[data-q]')) b.onclick = () => { s.quality = b.dataset.q; applyQuality(); persist(); renderSettings(); };
    for (const b of el.querySelectorAll('[data-tm]')) b.onclick = () => { s.tMode = b.dataset.tm; Phone.mode(); persist(); renderSettings(); };
    for (const r of el.querySelectorAll('input[type=range]')) r.oninput = () => {
      s[r.dataset.k] = +r.value; r.nextElementSibling.textContent = r.dataset.k === 'vol' || r.dataset.k === 'tSens' ? '%' + r.value : r.dataset.k === 'camDist' ? r.value + ' m' : r.value + '°';
      applyQuality(); persist();
    };
  }
  $('mGearbox').textContent = s.manual ? '6 ileri manuel' : '7 ileri otomatik';
}
function doShift(d) {
  if (!van.manual || G.state !== 'drive' || Foot.on) return;
  const r = van.shift(d);
  if (r === 'grind') { Sound.grind(); G.toast(d > 0 ? 'Geri giderken ileri vites takılmaz, önce dur' : 'Giderken geri vites takılmaz, önce dur', 'bad'); }
  else if (r === 'over') { Sound.grind(); G.toast('Bu hızda o vites motoru patlatır!', 'bad'); }
  else { Sound.shift(); const g = $('gear'); g.classList.remove('shift'); void g.offsetWidth; g.classList.add('shift'); }
}

// ---------- giriş ----------
const K = c => !Foot.on && !!G.keys[c];
function bindUI() {
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' && e.target.type === 'text') return;
    if (ON.on && e.code === 'Enter' && G.state === 'drive') { e.preventDefault(); ON.openChat(); return; }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'F1', 'Tab'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    G.keys[e.code] = true;
    if (e.code === 'F11') { e.preventDefault(); if (window.chrome && chrome.webview) chrome.webview.postMessage('fullscreen'); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') { if (G.state === 'drive') pause(true); else if (G.state === 'pause') pause(false); return; }
    if (G.state !== 'drive') return;
    if (Cev.key(e) || Foot.key(e) || CP.key(e)) return;
    if (e.code === 'KeyH') { Sound.horn(true); hornReact(); G.hornT = 0; }
    if (e.code === 'KeyL') { van.flash = 0.35; traffic.flash(van); ON.ev(['f']); setTimeout(() => { van.flash = 0.3; }, 450); }
    if (e.code === 'KeyF') {
      if (Math.abs(van.vx) < 4.2 || van.doorTarget === 1) { van.doorTarget = van.doorTarget ? 0 : 1; Sound.door(); }
      else G.toast('Kapı için yavaşla', 'info');
    }
    if (e.code === 'KeyC') { if (CP.zoom) { CP.cam0 = 1; CP.setZoom(false); } else G.camMode = (G.camMode + 1) % 3; }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') doShift(1);
    if (e.code === 'ControlLeft' || e.code === 'ControlRight') doShift(-1);
    if (e.code === 'KeyG') { setGearbox(!van.manual); G.toast(van.manual ? 'Manuel vites: fare sol tık = vites yükselt, sağ tık = düşür' : 'Otomatik vites', 'info'); }
    if (e.code === 'KeyM') G.mapZoom = G.mapZoom > 0.3 ? 0.2 : 0.42;
    if (e.code === 'F1') $('help').classList.toggle('hidden');
    if (e.code === 'KeyR') { if (Kova.on) G.toast('Polis peşindeyken çekici gelmez', 'bad'); else rescue(); }
    if (e.code === 'KeyN' && !G.trip && !ON.on) { G.clock += 3600; G.toast('Saat ' + U.hhmm(G.clock), 'info'); }
  });
  addEventListener('keyup', e => { G.keys[e.code] = false; if (e.code === 'KeyH') Sound.horn(false); });
  addEventListener('blur', () => { G.keys = {}; Sound.horn(false); G.mDown = false; });
  // fare ile etrafa bakma: sol/sağ tuş basılı sürükle; bırakınca kamera yavaşça geri döner
  const cv = $('c');
  cv.addEventListener('mousedown', e => {
    if (G.state !== 'drive' || Foot.on) return;
    if (van.manual && e.button !== 1) { doShift(e.button === 0 ? 1 : -1); return; }
    if (e.button === 1) e.preventDefault();
    G.mDown = true; G.mx = e.clientX; G.my = e.clientY;
  });
  cv.addEventListener('wheel', e => { if (G.state === 'drive' && van.manual) { e.preventDefault(); doShift(e.deltaY < 0 ? 1 : -1); } }, { passive: false });
  addEventListener('mouseup', () => { G.mDown = false; });
  addEventListener('mousemove', e => {
    if (!G.mDown) return;
    G.mYaw = U.clamp(G.mYaw - (e.clientX - G.mx) * 0.006, -Math.PI, Math.PI);
    G.mPitch = U.clamp(G.mPitch - (e.clientY - G.my) * 0.004, -0.5, 0.6);
    G.mx = e.clientX; G.my = e.clientY;
  });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  $('startBtn').onclick = () => { Sound.init(); Sound.setHorn(G.save.horn); applyQuality(); startDrive(); };
  $('keysBtn').onclick = () => $('keysBox').classList.toggle('hidden');
  $('resumeBtn').onclick = () => pause(false);
  $('garageBtn').onclick = () => { $('pause').classList.add('hidden'); showMenu(); };
  $('nextTripBtn').onclick = () => nextTrip(Math.ceil((G.clock + 100) / 60) * 60, true);
  $('sumGarageBtn').onclick = () => nextTrip(Math.ceil((G.clock + 100) / 60) * 60, false);
  $('drawBtn').onclick = () => Editor.open();
}
// dönüş seferi: seçilen kalkış saatine 1 dk kala durakta hazır
function nextTrip(dep, go) {
  $('summary').classList.add('hidden'); const w = -G.trip.way; if (ON.on) dep = Math.max(dep, ON.tripDep(40)); else G.clock = Math.max(G.clock, dep - 100); DAY.set(G.clock, true);
  resetVanAtTerminal(w); newTrip(w, dep); traffic.nearT = 0; buildMinimap(); if (go) G.state = 'drive'; else showMenu();
}
function hornReact() {
  const now = G.time;
  G.honks = G.honks.filter(t => now - t < 6); G.honks.push(now);
  traffic.honk(van, STRONG.includes(G.save.horn)); ON.ev(['k', STRONG.includes(G.save.horn) ? 1 : 0]); people.onHorn(van);
  if (G.honks.length > 5) { G.honks = []; G.rate(-0.05); const a = traffic.ahead(van, 40)[0]; if (a) { G.aiHonk(a.c, U.pick(['Sakin ol kaptan!', 'Yeter be!', 'Ne bu acele?!'])); } G.toast('Çok korna çaldın, millet sinirlendi', 'bad'); }
}
function rescue() {
  if (!G.trip) { const b = W.laneNear(van.x, van.z, van.yaw), o = b.l.hw - 1.5; van.place(b.p.x - b.p.dz * o, b.p.z + b.p.dx * o, Math.atan2(b.p.dx, b.p.dz)); G.camYaw = van.yaw; G.toast('Yola geri kondun', 'info'); return; }
  const p = G.proj || Route.project(van.x, van.z);
  const dir = G.trip ? G.trip.dir : 1;
  const a = Route.at(p.s), d = { x: a.dx * dir, z: a.dz * dir }, r = { x: -d.z, z: d.x };
  const lat = a.hw - 1.5;
  van.place(a.x + r.x * lat, a.z + r.z * lat, Math.atan2(d.x, d.z));
  G.camYaw = van.yaw; G.addMoney(-50); G.toast('Çekici çağrıldı −50₺', 'info');
}
function pause(on) {
  if (on) { G.state = 'pause'; Foot.unlock(); renderSettings(); $('pause').classList.remove('hidden'); Sound.engine(800, 0, false); Sound.horn(false); }
  else { G.state = 'drive'; $('pause').classList.add('hidden'); if (Foot.on) Foot.lock(); }
}
function startDrive() {
  $('menu').classList.add('hidden'); $('hud').classList.remove('hidden');
  G.state = 'drive'; G.camYaw = van.yaw; if (ON.on && G.trip && !G.trip.departed && !van.passengers.length && G.clock > G.trip.planned[0] - 30) newTrip(G.trip.way, ON.tripDep(60));
  if (!G.trip) G.toast('Serbest gezme: istediğin yere sür. N tuşu saati ilerletir', 'info');
  else if (!G.trip.departed) G.toast(`${G.trip.stops[0].name} → ${G.trip.stops[G.trip.stops.length - 1].name} · kalkış ${U.hhmm(G.trip.planned[0])}`, 'info');
}
function showMenu() {
  Foot.enter(true); G.state = 'menu'; persist();
  $('hud').classList.add('hidden'); $('menu').classList.remove('hidden');
  Sound.engine(800, 0, false);
  renderMenu(); renderSettings();
}
function renderMenu() {
  const s = G.save;
  $('mMoney').textContent = U.money(s.money);
  { const q = van.pf.t; $('mMotor').textContent = `2.1 dizel · ${Math.round(163 * q)} bg · ${Math.round(360 * q)} Nm`; }
  $('mRating').textContent = '★ ' + s.rating.toFixed(1);
  $('mTrips').textContent = `${s.trips} sefer · ${s.carried} yolcu`;
  $('startBtn').textContent = W.mode === 'gez' ? 'Gezmeye başla' : G.trip && (G.trip.departed || van.passengers.length) ? 'Sefere devam' : 'Sefere başla';
  $('horns').innerHTML = HORNS.map(h => {
    const own = s.ownedHorns.includes(h.id);
    return `<button class="sw ${s.horn === h.id ? 'on' : ''}" data-id="${h.id}">📯 ${h.name}<br>${own ? (s.horn === h.id ? 'Takılı' : 'Senin') : U.money(h.price)}</button>`;
  }).join('');
  for (const b of $('horns').querySelectorAll('.sw')) b.onclick = () => {
    const h = HORNS.find(x => x.id === b.dataset.id);
    if (!s.ownedHorns.includes(h.id)) { if (s.money < h.price) { b.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 200); return; } s.money -= h.price; s.ownedHorns.push(h.id); }
    s.horn = h.id; Sound.init(); Sound.setHorn(h.id); persist(); renderMenu();
    Sound.horn(true); clearTimeout(G.hornTest); G.hornTest = setTimeout(() => Sound.horn(false), STRONG.includes(h.id) ? 1100 : 600);
  };
  const gez = W.mode === 'gez';
  for (const b of $('cities').querySelectorAll('button')) { b.classList.toggle('on', b.dataset.c === CITY.id); b.onclick = () => { if (b.dataset.c === CITY.id) return; const by = s.byCity = s.byCity || {}; by[CITY.id] = { line: s.line, place: s.place }; const o = by[b.dataset.c] || {}; s.city = b.dataset.c; s.line = o.line || 'A'; s.place = o.place || 0; reloadGame(); }; }
  $('lineSub').textContent = gez ? 'Serbest gezme: ' + (Editor.PLACES[s.place] || Editor.PLACES[0])[0] : W.LINE.name + ' hattı';
  for (const b of $('modes').querySelectorAll('button')) { b.classList.toggle('on', b.dataset.m === W.mode); b.onclick = () => { if (b.dataset.m === W.mode) return; s.mode = b.dataset.m; reloadGame(); }; }
  $('linesBox').classList.toggle('hidden', gez); $('placesBox').classList.toggle('hidden', !gez);
  $('lines').innerHTML = Object.entries(W.LINES).map(([id, L]) => `<div class="ln"><button data-id="${id}" class="${id === W.lineId ? 'on' : ''}"><b></b><span></span></button>${L.custom ? `<button class="del" data-del="${id}" title="Rotayı sil" aria-label="Rotayı sil">✕</button>` : ''}</div>`).join('');
  for (const b of $('lines').querySelectorAll('[data-id]')) { const L = W.LINES[b.dataset.id]; b.children[0].textContent = (L.custom ? '✏️ ' : '') + L.name; b.children[1].textContent = L.desc; b.onclick = () => { if (b.dataset.id === W.lineId) return; s.line = b.dataset.id; reloadGame(); }; }
  for (const b of $('lines').querySelectorAll('[data-del]')) b.onclick = () => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sil?'; setTimeout(() => { delete b.dataset.sure; b.textContent = '✕'; }, 2500); return; }
    const id = b.dataset.del; s.custom = s.custom.filter(c => c.id !== id); if (s.line === id) { s.line = 'A'; reloadGame(); } else { delete W.LINES[id]; persist(); renderMenu(); }
  };
  const chips = (el, L, cur, fn) => { $(el).innerHTML = L.map((t, i) => `<button class="chip ${i === cur ? 'on' : ''}" data-i="${i}">${t}</button>`).join(''); for (const b of $(el).children) b.onclick = () => { fn(+b.dataset.i); persist(); renderMenu(); }; };
  chips('places', Editor.PLACES.map(p => p[0]), s.place, i => { s.place = i; resetVanAtTerminal(1); traffic.nearT = 0; });
  const busy = ON.on || G.trip && (G.trip.departed || van.passengers.length); $('timeBox').classList.toggle('hidden', !!busy);
  chips('times', TIMES.map(([n, h]) => `${n} ${U.hhmm(h * 3600)}`), TIMES.findIndex(t => t[1] === s.startT), i => { s.startT = TIMES[i][1]; G.clock = s.startT * 3600 - 60; DAY.set(G.clock, true); if (G.trip) newTrip(G.trip.way, s.startT * 3600); });
  const rr = $('repairRow');
  if (van.damage > 0.5) {
    const cost = Math.round(van.damage * 15);
    rr.innerHTML = `<span>Hasar %${Math.round(van.damage)}</span><button class="sec" id="repBtn">Tamir et (${U.money(cost)})</button>`;
    $('repBtn').onclick = () => { if (s.money < cost) return; s.money -= cost; van.damage = 0; persist(); renderMenu(); };
  } else rr.innerHTML = '<span class="lbl">Araç tertemiz, hasar yok</span>';
}
function showSummary() {
  Foot.enter(true); const t = G.trip; G.state = 'summary';
  G.save.trips++; G.save.carried += t.carried; persist();
  Sound.engine(800, 0, false);
  const net = t.fares + t.bonus - t.fines;
  $('sumTitle').textContent = `${t.stops[0].name} → ${t.stops[t.stops.length - 1].name} tamam`;
  const rows = [
    ['Taşınan yolcu', t.carried], ['Bilet geliri', U.money(t.fares)], ['Dakiklik bonusu', U.money(t.bonus)], ['Cezalar', '−' + U.money(t.fines)],
    ['Net kazanç', U.money(net)], ['Zamanında duraklar', `${t.onTime} / ${t.evaluated}`], ['Yeni hasar', '%' + Math.round(van.damage - t.dmg0)], ['Kaptan puanı', '★ ' + G.save.rating.toFixed(1)], ['Kasa', U.money(G.save.money)]
  ];
  $('sumRows').innerHTML = rows.map(([a, b]) => `<div class="srow"><span>${a}</span><b>${b}</b></div>`).join('');
  const d0 = Math.ceil((G.clock + 100) / 60) * 60; $('nextTripBtn').textContent = `Dönüş seferi · ${U.hhmm(d0)}`;
  $('sumTimes').innerHTML = [4, 8, 12, 20, 30].map(m => `<button class="chip" data-t="${d0 + m * 60}">${U.hhmm(d0 + m * 60)}</button>`).join(''); for (const b of $('sumTimes').children) b.onclick = () => nextTrip(+b.dataset.t, true);
  $('summary').classList.remove('hidden');
}

// ---------- mini harita ----------
let mapCanvas, MAP = { sc: 0.5, minX: 0, minZ: 0, w: 0, h: 0 };
function buildMinimap() {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const n of W.nodes) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); z0 = Math.min(z0, n.z); z1 = Math.max(z1, n.z); }
  MAP.minX = x0 - 250; MAP.minZ = z0 - 250; const wx = x1 - x0 + 500, wz = z1 - z0 + 500;
  const sc = MAP.sc = Math.min(0.5, (PHONE ? 2000 : 4000) / Math.max(wx, wz)); MAP.w = Math.ceil(wx * sc); MAP.h = Math.ceil(wz * sc);
  mapCanvas = document.createElement('canvas'); mapCanvas.width = MAP.w; mapCanvas.height = MAP.h;
  const x = mapCanvas.getContext('2d'), X = v => (v - MAP.minX) * sc, Z = v => (v - MAP.minZ) * sc;
  x.fillStyle = '#ece6d6'; x.fillRect(0, 0, MAP.w, MAP.h);
  x.fillStyle = '#b9d39a'; for (const g of W.greens) { x.beginPath(); for (let i = 0; i < g.P.length; i += 2) x.lineTo(X(g.P[i]), Z(g.P[i + 1])); x.fill(); }
  x.fillStyle = '#79b2d9'; for (let px = 0; px < MAP.w; px += 4) for (let pz = 0; pz < MAP.h; pz += 4) if (terrainH(px / sc + MAP.minX, pz / sc + MAP.minZ) < 0.5) x.fillRect(px, pz, 4, 4);
  x.fillStyle = '#cfc5b1'; for (const b of W.blds) { x.beginPath(); for (const p of b.pts) x.lineTo(X(p.x), Z(p.z)); x.fill(); }
  x.lineCap = x.lineJoin = 'round';
  const line = (P) => { x.beginPath(); for (const p of P) x.lineTo(X(p.x), Z(p.z)); x.stroke(); };
  for (const pass of [0, 1]) for (const av of [false, true]) for (const e of W.edges) {
    if (!!e.av !== av) continue;
    x.strokeStyle = pass === 0 ? (av ? '#c98a12' : '#b9b2a2') : (av ? '#ffd166' : '#ffffff'); x.lineWidth = e.hw * 2 * sc * 1.3 + (pass === 0 ? 2.2 : 0); line(e.pts);
  }
  x.strokeStyle = 'rgba(29,111,220,.6)'; x.lineWidth = 4; if (W.mode === 'hat') line(Route.pts);
  for (const [w, c] of [[9, '#8f8a80'], [6, '#f0a070']]) { x.strokeStyle = c; x.lineWidth = w * sc * 1.6; for (const d of W.decoPaths) line(d.pts); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '11px Segoe UI Emoji, Segoe UI, Arial'; for (const b of W.blds) if (b.kd === 1 && b.A > 300) x.fillText('🕌', X(b.cx), Z(b.cz));
  x.font = '22px Segoe UI Emoji, Segoe UI, Arial'; x.fillText('🕌', X(4645), Z(-915));
}
function drawMinimap() {
  const cv = $('mini'), x = cv.getContext('2d'), S = cv.width, z = G.mapZoom / MAP.sc;
  x.save(); x.clearRect(0, 0, S, S);
  x.beginPath(); x.arc(S / 2, S / 2, S / 2, 0, 7); x.clip();
  x.fillStyle = '#d8d3c4'; x.fillRect(0, 0, S, S);
  const f = Foot.on ? { x: Math.sin(Foot.cy), z: Math.cos(Foot.cy) } : van.fwd, ang = -Math.PI / 2 - Math.atan2(f.z, f.x);
  x.translate(S / 2, S / 2 + 30); x.rotate(ang); x.scale(z, z);
  const px = ((Foot.on ? Foot.x : van.x) - MAP.minX) * MAP.sc, pz = ((Foot.on ? Foot.z : van.z) - MAP.minZ) * MAP.sc;
  x.translate(-px, -pz);
  x.drawImage(mapCanvas, 0, 0);
  const P = (wx, wz) => [(wx - MAP.minX) * MAP.sc, (wz - MAP.minZ) * MAP.sc];
  x.fillStyle = '#555c63';
  for (const c of traffic.cars) { const [a, b] = P(c.x, c.z); x.fillRect(a - 1.5, b - 1.5, 3, 3); }
  for (const p of people.ps) {
    if (p.state !== 'hail' && p.state !== 'wait') continue;
    const [a, b] = P(p.x, p.z); x.fillStyle = p.state === 'hail' ? '#18a34a' : '#2a6fdb'; x.beginPath(); x.arc(a, b, 3.2 / z * 1.4, 0, 7); x.fill();
  }
  x.fillStyle = '#e8402a';
  for (const q of van.passengers) { const a = Route.at(q.dest), [u, v] = P(a.x, a.z); x.beginPath(); x.arc(u, v, 3 / z * 1.6, 0, 7); x.fill(); }
  if (G.trip && G.trip.idx < G.trip.stops.length) {
    const st = G.trip.stops[Math.min(G.trip.idx, G.trip.stops.length - 1)], a = Route.at(st.s), [u, v] = P(a.x, a.z);
    x.strokeStyle = '#ffd23f'; x.lineWidth = 3 / z; x.beginPath(); x.arc(u, v, 11 / z, 0, 7); x.stroke();
  }
  if (Foot.on) { const [a, b] = P(van.x, van.z); x.fillStyle = '#13a6a0'; x.strokeStyle = '#fff'; x.lineWidth = 2 / z; x.beginPath(); x.rect(a - 6 / z, b - 6 / z, 12 / z, 12 / z); x.fill(); x.stroke(); }
  Cev.map(x, P, z); if (ON.on) ON.map(x, P, z);
  const T = x.getTransform();
  x.restore();
  // durak noktaları ve isimleri (yazı hep düz dursun)
  x.save(); x.beginPath(); x.arc(S / 2, S / 2, S / 2, 0, 7); x.clip();
  x.font = 'bold 11px Segoe UI, Arial'; x.textAlign = 'left'; x.textBaseline = 'middle';
  const nextIdx = G.trip ? G.trip.stops[Math.min(G.trip.idx, G.trip.stops.length - 1)] : null;
  for (const st of W.stops) {
    const a = Route.at(st.s), [mx, mz] = P(a.x, a.z), p = T.transformPoint(new DOMPoint(mx, mz));
    if (p.x < -40 || p.x > S + 40 || p.y < -20 || p.y > S + 20) continue;
    x.fillStyle = '#1d4f9c'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(p.x, p.y, 5, 0, 7); x.fill(); x.stroke();
    const nm = st.name, w = x.measureText(nm).width;
    x.fillStyle = st === nextIdx ? 'rgba(255,210,63,.95)' : 'rgba(20,30,45,.78)'; x.fillRect(p.x + 8, p.y - 8, w + 8, 16);
    x.fillStyle = st === nextIdx ? '#1a1a1a' : '#fff'; x.fillText(nm, p.x + 12, p.y);
  }
  // pusula: kuzey
  const r0 = S / 2 - 12;
  const nd = { x: Math.cos(-Math.PI / 2 + ang), y: Math.sin(-Math.PI / 2 + ang) };
  x.fillStyle = '#e74c3c'; x.font = 'bold 13px Segoe UI, Arial'; x.textAlign = 'center';
  x.fillText('K', S / 2 + nd.x * r0, S / 2 + nd.y * r0);
  x.restore();
  // oyuncu oku
  x.save(); x.translate(S / 2, S / 2 + 30); x.fillStyle = '#13a6a0'; x.strokeStyle = '#fff'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(0, -10); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.closePath(); x.fill(); x.stroke(); x.restore();
}

// ---------- kamera ----------
const tmpV = new THREE.Vector3(), tmpL = new THREE.Vector3();
function camUpdate(dt) {
  if (G.gar) { Mods.cam(dt); return; }
  if (G.state === 'menu') {
    G.camYaw += dt * 0.12;
    const a = G.camYaw;
    camera.position.set(van.x + Math.sin(a) * 14, van.y + 3.2, van.z + Math.cos(a) * 14);
    camera.lookAt(van.x, van.y + 1.4, van.z);
    if (!G.viewOff) { G.viewOff = true; camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.14, 0, innerWidth, innerHeight); }
    return;
  }
  if (Foot.on) { Foot.cam(dt); return; }
  if (G.viewOff) { G.viewOff = false; camera.clearViewOffset(); }
  // sağa/sola bakma: Q sol, E sağ, V arka, fare sürükle
  let lk = 0;
  if (G.state === 'drive') { if (K('KeyQ')) lk += 1.45; if (K('KeyE')) lk -= 1.45; if (K('KeyV')) lk = Math.PI; }
  if (!G.mDown) { const d = 1 - Math.exp(-dt * 2.2); G.mYaw -= G.mYaw * d; G.mPitch -= G.mPitch * d; }
  G.look += U.angDiff(G.look, lk) * (1 - Math.exp(-dt * 9));
  const look = G.look + G.mYaw;
  G.camYaw += U.angDiff(G.camYaw, van.yaw) * (1 - Math.exp(-dt * 3.2));
  van.setInside(G.camMode === 1 && G.state !== 'menu');
  if (G.camMode === 1) {
    van.m.g.updateMatrixWorld();
    // sürücü kafası: ivmede geriye/öne, virajda yana yatar, motor titreşimi
    G.head = G.head || { x: 0, y: 0, z: 0 };
    const hk = 1 - Math.exp(-dt * 4);
    G.head.z += (U.clamp(-van.axS * 0.012, -0.08, 0.06) - G.head.z) * hk;
    G.head.x += (U.clamp(-van.ayS * 0.01, -0.07, 0.07) - G.head.x) * hk;
    const vib = (van.rpm < 1000 ? 0.0025 : 0.001) + Math.abs(van.vx) * 0.00012;
    const bx = Math.sin(G.time * 61) * vib, by = Math.sin(G.time * 47 + 1) * vib;
    const kz = CP.kz, sars = CP.kick * Math.sin(G.time * 190) * 0.0035; // basın camı, kaptanı titretmesi
    tmpV.set(0.5 + Math.sin(look) * 0.1 + G.head.x + bx, 2.06 + by + sars, 0.5 + Math.abs(Math.sin(look)) * 0.08 + G.head.z);
    tmpL.set(0.5 + Math.sin(look) * 20, 0.75 + G.mPitch * 20, 0.5 + Math.cos(look) * 20);
    // ekrana eğilme (K)
    if (kz) { tmpL.sub(tmpV).normalize(); tmpV.x += (0.03 - tmpV.x) * kz; tmpV.y += (1.735 + by + sars - tmpV.y) * kz; tmpV.z += (1.14 - tmpV.z) * kz; const gx = -0.035 - 0.03 + Math.sin(look) * 0.6, gy = 1.64 - 1.735 + G.mPitch * 0.5, gz = 0.47; tmpL.x += (gx * 2 - tmpL.x) * kz; tmpL.y += (gy * 2 - tmpL.y) * kz; tmpL.z += (gz * 2 - tmpL.z) * kz; tmpL.multiplyScalar(20).add(tmpV); }
    van.m.body.localToWorld(tmpV); van.m.body.localToWorld(tmpL);
    camera.position.copy(tmpV); camera.lookAt(tmpL);
    { const fv = U.lerp(G.save.fovIn, 52, kz); if (camera.fov !== fv) { camera.fov = fv; camera.updateProjectionMatrix(); } }
    return;
  }
  const cy = G.camYaw + look, f = { x: Math.sin(cy), z: Math.cos(cy) };
  const cd = G.save.camDist || 13;
  const back2 = G.camMode === 0 ? cd : cd * 1.6, up = (G.camMode === 0 ? cd * 0.36 : cd * 0.85) - G.mPitch * 8;
  const tx = van.x - f.x * back2, tz = van.z - f.z * back2;
  const ty = Math.max(van.y + up, terrainH(tx, tz) + 1.8);
  const k = 1 - Math.exp(-dt * (Math.abs(lk) > 0 || G.mDown ? 14 : 6));
  camera.position.x += (tx - camera.position.x) * k; camera.position.z += (tz - camera.position.z) * k; camera.position.y += (ty - camera.position.y) * k;
  camera.lookAt(van.x + f.x * 5, van.y + 1.7, van.z + f.z * 5);
  const fov = (G.save.fovOut || 62) - 2 + U.clamp(Math.abs(van.vx) * 0.25, 0, 10);
  if (Math.abs(camera.fov - fov) > 0.1) { camera.fov = U.lerp(camera.fov, fov, k); camera.updateProjectionMatrix(); }
}

// ---------- arayüz ----------
function hudUpdate() {
  const s = G.save, t = G.trip || People.FREE; if (Foot.on) Foot.hud();
  $('money').textContent = U.money(s.money);
  $('rating').textContent = '★ ' + s.rating.toFixed(1) + ' kaptan puanı';
  $('clock').textContent = U.hhmm(G.clock) + (G.clockRate > 1 ? '  ⏩' : '');
  $('kmh').textContent = Math.round(Math.abs(van.vx) * 3.6);
  if (van.manual) {
    $('gear').textContent = van.mg === -1 ? 'R' : van.mg === 0 ? 'N' : String(van.mg);
    $('gearMode').textContent = 'MANUEL' + (van.slip && van.thr > 0 && van.mg >= 3 ? ' · vites yüksek!' : '');
    $('gear').classList.toggle('lim', van.rpm > 3900);
  } else {
    $('gear').textContent = van.rev ? 'R' : (Math.abs(van.vx) < 0.3 && van.thr === 0 ? 'D' : 'D' + van.gear);
    $('gearMode').textContent = 'OTOMATİK'; $('gear').classList.remove('lim');
  }
  $('rpmbar').firstChild.style.width = U.clamp(van.rpm / 4200 * 100, 0, 100) + '%';
  { const nr = W.nearRoad(van.x, van.z); $('street').textContent = nr.e && nr.d < 4 && nr.e.n >= 0 ? MAPDATA.names[nr.e.n] : ''; }
  $('dmg').textContent = van.damage > 0.5 ? `Hasar %${Math.round(van.damage)}` : '';
  $('pcount').textContent = `${van.passengers.length}/${van.capacity}`;
  $('door').textContent = 'Kapı: ' + (van.door > 0.95 ? 'açık' : van.door < 0.05 ? 'kapalı' : '…');
  if (!G.trip) { $('alight').innerHTML = ''; $('nsLbl').textContent = 'Serbest gezme'; $('nextStop').textContent = $('street').textContent || CITY.name; if (PHONE) Phone.hud(); $('sched').textContent = PHONE ? 'Serbest sürüş' : 'N: saati ilerlet · Esc: durdur'; $('warn').textContent = Cev.warn(); return; }
  const vs = G.proj.s;
  const list = van.passengers.slice().sort((a, b) => (a.dest - vs) * t.dir - (b.dest - vs) * t.dir).slice(0, 3);
  $('alight').innerHTML = list.map(q => { const m = Math.round((q.dest - vs) * t.dir); return `<div>↓ ${q.label} · ${m > 0 ? m + ' m' : 'şimdi'}</div>`; }).join('');
  const ns = $('nextStop'), sc = $('sched'), lb = $('nsLbl');
  if (!t.departed) {
    const rem = t.planned[0] - G.clock;
    lb.textContent = 'Kalkış durağı'; ns.textContent = t.stops[0].name;
    sc.innerHTML = rem > 0 ? `Kalkış ${U.hhmm(t.planned[0])} · <span class="ok">${U.mmss(rem)} kaldı</span>` : `Kalkış ${U.hhmm(t.planned[0])} · <span class="late">${U.mmss(rem)} gecikti</span>`;
  } else if (!t.arrived) {
    const k = Math.min(t.idx, t.stops.length - 1), st = t.stops[k];
    const eta = G.clock + Math.max(0, (st.s - vs) * t.dir) / 7.2, dl = eta - t.planned[k];
    lb.textContent = k === t.stops.length - 1 ? 'Son durak' : 'Sonraki durak';
    ns.textContent = st.name;
    const cls = Math.abs(dl) <= 60 ? 'ok' : dl > 0 ? 'late' : 'early', txt = Math.abs(dl) <= 60 ? 'zamanında' : dl > 0 ? U.mmss(dl) + ' geç' : U.mmss(dl) + ' erken';
    sc.innerHTML = `Plan ${U.hhmm(t.planned[k])} · ${Math.round(Math.max(0, (st.s - vs) * t.dir))} m · <span class="${cls}">${txt}</span>`;
  } else { lb.textContent = 'Son durak'; ns.textContent = t.stops[t.stops.length - 1].name; sc.textContent = 'Kapıyı aç, yolcuları indir'; }
  let w = Cev.warn();
  if (w) ; else if (G.proj.dist > 45) w = 'Hattın dışındasın<br><span style="font-size:15px">Ara sokaktan kestirme olur, duraklara dönmeyi unutma</span>';
  else if (Math.abs(van.vx) < 0.3 && van.door < 0.05) {
    if (people.ps.some(p => (p.state === 'wait' || p.state === 'hail') && Math.hypot(p.x - van.doorPoint().x, p.z - van.doorPoint().z) < 16)) w = 'Yolcu var! Kapıyı aç (F)';
    else if (van.passengers.some(q => { const a = (q.dest - vs) * t.dir; return a < 35 && (a > -70 || q.missed); }) && G.proj.dist < 30) w = 'İnecek var! Kapıyı aç (F)';
  }
  $('warn').innerHTML = PHONE ? Phone.tx(w) : w; if (PHONE) Phone.hud();
}
function bubblesUpdate(dt) {
  const hw = innerWidth / 2, hh = innerHeight / 2;
  G.bubbles = G.bubbles.filter(b => {
    b.t -= dt; if (b.t <= 0) { b.el.remove(); return false; }
    const o = b.obj;
    if (o.top) { const p = o.top(); tmpV.set(p.x, p.y, p.z); }
    else if (o.t && o.t.h) tmpV.set(o.x, o.y + o.t.h + 0.9, o.z);
    else tmpV.set(o.x, (o.g ? o.g.position.y : terrainH(o.x, o.z)) + 2.2, o.z);
    tmpV.project(camera);
    if (tmpV.z > 1 || Math.abs(tmpV.x) > 1.1 || Math.abs(tmpV.y) > 1.1) { b.el.style.display = 'none'; return true; }
    b.el.style.display = ''; b.el.style.left = (tmpV.x * hw + hw) + 'px'; b.el.style.top = (-tmpV.y * hh + hh) + 'px';
    return true;
  });
}

// ---------- döngü ----------
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = U.clamp((now - last) / 1000 || 0.016, 0, 0.05); if (PHONE) Phone.tick(now - last); last = now;
  if (ON.on) ON.time(); else G.time += dt;
  try {
    if (G.state === 'drive') drive(dt);
    else if (G.state === 'menu' || ON.on) { W.update(dt, G.time); traffic.update(dt, van, G.time); van.syncMesh(dt); }
  if (ON.on) ON.tick(dt); } catch (e) { console.error(e); }
  camUpdate(dt); if (ON.on) ON.tags();
  DAY.set(G.gar ? (G.gar.gece ? 22 : 11) * 3600 : G.clock); DAY.mat.uniforms.time.value = G.time; if (Foot.on) DAY.follow(Foot.x, Foot.y, Foot.z, camera); else DAY.follow(van.x, van.y, van.z, camera);
  bubblesUpdate(dt); CP.tick(dt); try { Kova.tick(dt); Yt.tick(dt); } catch (e) { console.error(e); }
  GFX.render(scene, camera, G.time);
}
function drive(dt) {
  const inp = { up: K('KeyW') || K('ArrowUp'), down: K('KeyS') || K('ArrowDown'), left: K('KeyA') || K('ArrowLeft'), right: K('KeyD') || K('ArrowRight') }; if (PHONE) { const ps = Phone.step(dt); if (!inp.left && !inp.right) inp.steer = ps; }
  van.hand = Foot.on || K('Space');
  van.update(dt, inp); Foot.update(dt); Cev.update(dt); Kova.update(dt);
  const imp = Math.max(van.collide(), traffic.collideVan(van), Cev.collide(van), Kova.collide(van), ON.on ? ON.collide(van) : 0);
  G.crashCd -= dt;
  if (imp > 2.2 && G.crashCd <= 0) {
    G.crashCd = 0.6;
    const dmg = G.adm.hasar ? 0 : Math.min(25, (imp - 1.5) * 3.2) * van.pf.d; van.damage = Math.min(100, van.damage + dmg);
    Sound.crash(imp / 12);
    G.toast(`Çarptın! Hasar %${Math.round(van.damage)}`, 'bad');
    if (van.passengers.length) { G.rate(-0.1); G.say(van, U.pick(['Kaptan yavaş!', 'Ayy!', 'Abi dikkat et!'])); }
  }
  G.clockRate = (K('KeyT') && van.stopped() && !ON.on) ? 12 : 1;
  const dtg = dt * G.clockRate;
  if (!ON.on) G.clock += dtg;
  W.update(dt, G.time);
  traffic.update(dt, van, G.time);
  if (G.trip) G.proj = Route.project(van.x, van.z, G.proj ? G.proj.s : undefined);
  people.update(dt, dtg, van, G.trip, G.proj);
  tripUpdate(dt, G.proj);
  // kırmızı ışık
  for (const C of W.lit) for (const l of C.appr) {
    const q = l.at(l.L - 4.6), dx = van.x + van.fwd.x * 2.5 - q.x, dz = van.z + van.fwd.z * 2.5 - q.z, fd = dx * q.dx + dz * q.dz, la = Math.abs(dx * -q.dz + dz * q.dx);
    const was = l.vanFd; l.vanFd = la < l.hw + 1 && Math.abs(fd) < 6 && van.fwd.x * q.dx + van.fwd.z * q.dz > 0.6 ? fd : undefined;
    if (was !== undefined && l.vanFd !== undefined && was < 0 && fd >= 0 && (l.ow || dx * -q.dz + dz * q.dx > -0.5) && van.vx > 3 && W.lightState(C, l.ax, G.time) === 'R') fine(250, 'Kırmızı ışık cezası');
  }
  // haritanın dışına / denize çıkma
  if (W.rd(van.x, van.z) > 420 || terrainH(van.x, van.z) < 0.6) { if (G.trip) G.proj = Route.project(van.x, van.z); rescue(); }
  // basılı korna -> tekrar tepki
  if (K('KeyH')) { G.hornT += dt; if (G.hornT > 1.2) { G.hornT = 0; traffic.honk(van); } }
  Sound.inside = G.camMode === 1 && !Foot.on;
  // ortam yankısı: dar mahalle sokağında yüksek, açık yokuşta düşük
  { const nr = W.nearRoad(van.x, van.z), b = W.bldDist(van.x - van.fwd.z * 4, van.z + van.fwd.x * 4); Sound.env = nr.e && nr.e.hw < 4 && b < 7 ? 0.5 : b < 8 ? 0.28 : 0.1; }
  if (Sound.ctx) {
    const e = camera.matrixWorld.elements, list = [];
    for (const c of traffic.cars) { const dx = c.x - camera.position.x, dz = c.z - camera.position.z, d = Math.hypot(dx, dz); if (d < 50) list.push({ c, d, pan: (dx * e[0] + dz * e[2]) / (d || 1) }); }
    Sound.carList = list;
  }
  Sound.update(van, dt, true);
  G.uiT -= dt;
  if (G.uiT <= 0) { G.uiT = 0.1; hudUpdate(); drawMinimap(); }
}

init();
