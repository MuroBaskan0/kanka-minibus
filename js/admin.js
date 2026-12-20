'use strict';
// ---------------------------------------------------------------------------
// Admin menüsü (F2). Bu dosya yalnız oyun sahibinin kopyasında bulunur; arkadaş paketine konmaz.
// ---------------------------------------------------------------------------
const Admin = {
  open: false, who: 'ben', amt: 10000,
  init() {
    const e = this.el = document.createElement('div'); e.id = 'admin'; e.className = 'modal hidden'; document.body.appendChild(e); e.onclick = q => { if (q.target === e) this.show(false); };
    const b = document.createElement('button'); b.className = 'sec'; b.id = 'admBtn'; b.textContent = '👑 Admin'; b.onclick = () => this.show(true); $('startBtn').parentElement.appendChild(b);
    addEventListener('keydown', k => { if (k.code === 'F2' && !k.repeat && (this.open || ['drive', 'menu', 'pause'].includes(G.state) && !G.gar)) { k.preventDefault(); k.stopImmediatePropagation(); this.show(!this.open); } else if (this.open && k.code !== 'F11') { k.stopPropagation(); if (k.code === 'Escape') { k.preventDefault(); this.show(false); } } }, true);
  },
  show(b) {
    if (b === this.open) return; this.open = b; this.el.classList.toggle('hidden', !b);
    if (b) { this.st = G.state; if (this.st === 'drive') { pause(true); $('pause').classList.add('hidden'); } this.msg = ''; this.render(); } else { if (document.activeElement) document.activeElement.blur(); persist(); if (this.st === 'drive') pause(false); else if (this.st === 'menu') renderMenu(); }
  },
  // para: kendine doğrudan, odadaki arkadaşa şifreli oda kanalından
  para(v) {
    v = Math.round(v); if (!Number.isFinite(v) || !v) { this.msg = 'Önce bir miktar yaz'; return; }
    const L = this.who === 'hepsi' ? [...ON.peers.values()] : [ON.peers.get(this.who)].filter(Boolean); if (this.who === 'ben' || this.who === 'hepsi') G.save.money = U.clamp(G.save.money + v, -1e9, 1e12); if (this.who !== 'ben') for (const p of L) ON.ev(['a', p.id, v]);
    this.msg = this.who === 'ben' ? `${v < 0 ? 'Kasandan' : 'Kasana'} ${U.money(Math.abs(v))} ${v < 0 ? 'alındı' : 'basıldı'}` : `${this.who === 'hepsi' ? 'Herkese' : (L[0] ? L[0].name : 'Oyuncu') + ' adlı oyuncuya'} ${U.money(v)} gönderildi`; persist();
  },
  isin(x, z, dx, dz, hw) { const o = hw - 1.5; van.place(x - dz * o, z + dx * o, Math.atan2(dx, dz)); G.camYaw = van.yaw; G.proj = null; if (G.trip) G.proj = Route.project(van.x, van.z); traffic.nearT = 0; },
  render() {
    const e = this.el, P = [...ON.peers.values()], A = G.adm = G.adm || {}, t = G.trip, ds = this.st === 'drive'; if (this.who !== 'ben' && this.who !== 'hepsi' && !ON.peers.has(this.who)) this.who = 'ben';
    e.innerHTML = `<div class="box"><div class="gtop"><h2>Admin menüsü</h2><span class="big">${U.money(G.save.money)}</span></div>
      <h3>Para bas</h3><div class="chips" id="aWho"></div>
      <div class="onrow"><input id="aAmt" type="text" inputmode="numeric" maxlength="12" aria-label="Miktar"><button id="aGive">Bas</button><button id="aTake" class="sec">Al</button></div>
      <div class="chips" id="aQ">${[1000, 10000, 100000, 1000000].map(v => `<button class="chip" data-v="${v}">${U.money(v)}</button>`).join('')}</div>
      <h3>Araç ve kaptan</h3><div class="chips"><button class="chip" data-a="tamir">Tamir et</button><button class="chip" data-a="puan">Puanı 5 yap</button><button class="chip" data-a="parca">Bütün parçaları ve kornaları aç</button></div>
      <div class="chips"><button class="chip ${A.ceza ? 'on' : ''}" data-a="ceza">Ceza yazılmasın</button><button class="chip ${A.hasar ? 'on' : ''}" data-a="hasar">Hasar almasın</button></div>
      <h3>Dünya</h3><div class="chips">${ds ? `<button class="chip" data-a="cev">Çevirme çıkar</button><button class="chip" data-a="kov">Polisi peşime tak</button>${t && !t.arrived ? '<button class="chip" data-a="durak">Sonraki durağa ışınlan</button>' : ''}` : ''}${ON.on ? '' : [['Sabah', 8], ['Öğle', 13], ['Akşam', 19.4], ['Gece', 23]].map(q => `<button class="chip" data-h="${q[1]}">${q[0]}</button>`).join('')}</div>
      <div class="chips" id="aGo"></div><div id="aMsg" role="status"></div><div class="row"><button id="aX">Kapat</button><span class="lbl">F2 ile aç kapat</span></div></div>`;
    const who = [['ben', 'Kendime'], ...P.map(p => [p.id, p.name]), ...(P.length ? [['hepsi', 'Herkese']] : [])]; for (const [id, n] of who) { const b = document.createElement('button'); b.className = 'chip' + (id === this.who ? ' on' : ''); b.textContent = n; b.onclick = () => { this.who = id; this.render(); }; $('aWho').appendChild(b); }
    if (!P.length) { const s = document.createElement('span'); s.className = 'lbl'; s.textContent = 'Arkadaşların odaya girince burada çıkar'; $('aWho').appendChild(s); }
    if (ds) for (const p of P) if (p.s) { const b = document.createElement('button'); b.className = 'chip'; b.textContent = p.name + ' yanına ışınlan'; b.onclick = () => { const q = W.laneNear(p.van.x - p.van.fwd.x * 14, p.van.z - p.van.fwd.z * 14, p.van.yaw); if (q) this.isin(q.p.x, q.p.z, q.p.dx, q.p.dz, q.l.hw); this.show(false); }; $('aGo').appendChild(b); }
    const i = $('aAmt'); i.value = this.amt; i.oninput = () => { i.value = i.value.replace(/\D/g, ''); this.amt = +i.value; }; const ver = v => { this.para(v); this.render(); }; i.onkeydown = k => { if (k.key === 'Enter') ver(this.amt); }; $('aGive').onclick = () => ver(this.amt); $('aTake').onclick = () => ver(-this.amt); $('aTake').classList.toggle('hidden', this.who !== 'ben');
    for (const b of $('aQ').children) b.onclick = () => { this.amt = +b.dataset.v; ver(this.amt); };
    for (const b of e.querySelectorAll('[data-h]')) b.onclick = () => { const d = +b.dataset.h * 3600, s0 = G.clock; G.clock = Math.floor(G.clock / 86400) * 86400 + d; if (t) { const k = G.clock - s0; t.depart += k; for (let j = 0; j < t.planned.length; j++) t.planned[j] += k; } DAY.set(G.clock, true); this.msg = 'Saat ' + U.hhmm(G.clock); this.render(); };
    for (const b of e.querySelectorAll('[data-a]')) b.onclick = () => this.act(b.dataset.a); $('aX').onclick = () => this.show(false); $('aMsg').textContent = this.msg;
  },
  act(a) {
    const s = G.save, A = G.adm;
    if (a === 'tamir') { van.damage = 0; this.msg = 'Minibüs sıfır gibi'; } else if (a === 'puan') { s.rating = 5; this.msg = 'Kaptan puanı 5'; }
    else if (a === 'parca') { s.ownedMods = [...new Set([...(s.ownedMods || []), ...MODS.filter(m => m.k !== 'boya').flatMap(m => m.opts.filter(o => o[2] > 0).map(o => m.k + ':' + o[0]))])]; s.owned = COLORS.map(c => c.id); s.ownedHorns = HORNS.map(h => h.id); this.msg = 'Her şey senin, garajdan tak'; }
    else if (a === 'ceza' || a === 'hasar') { A[a] = !A[a]; this.msg = (a === 'ceza' ? 'Cezalar ' : 'Hasar ') + (A[a] ? 'kapalı' : 'açık'); }
    else if (a === 'cev') { if (s.cev === false) this.msg = 'Çevirme ayarlardan kapalı, önce onu aç'; else { Cev.clear(); Cev.t = 0; this.show(false); G.toast('İleride uygun bir yere çevirme kurulacak', 'info'); return; } }
    else if (a === 'kov') { this.show(false); Kova.start(null, []); return; }
    else if (a === 'durak') { const t = G.trip, q = Route.at(Math.max(0, t.stops[Math.min(t.idx, t.stops.length - 1)].s - 20)); this.isin(q.x, q.z, q.dx, q.dz, q.hw); this.show(false); return; }
    persist(); this.render();
  }
};
Admin.init();
