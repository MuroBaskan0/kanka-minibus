'use strict';
// ---------------------------------------------------------------------------
// Kendi rotanı çiz: haritaya tıkla, yol gerçek sokaklardan kendiliğinden bulunur
// ---------------------------------------------------------------------------
const Editor = {
  PLACES: CITY.PLACES,
  open() {
    this.via = []; this.paths = null; this.cv = $('edMap'); $('editor').classList.remove('hidden'); $('edName').value = 'Rota ' + ((G.save.custom || []).length + 1);
    this.resize(); this.k = Math.min(this.cv.width / CITY.view[2], this.cv.height / CITY.view[3]); this.cx = CITY.view[0]; this.cz = CITY.view[1]; this.msg('Başlangıç noktasına tıkla'); this.bind(); this.prep(); this.draw();
  },
  close() { $('editor').classList.add('hidden'); },
  msg(t, bad) { const e = $('edMsg'); e.textContent = PHONE ? Phone.tx(t) : t; e.className = bad ? 'late' : ''; },
  resize() { const r = this.cv.getBoundingClientRect(); this.cv.width = Math.max(300, r.width | 0); this.cv.height = Math.max(200, r.height | 0); },
  prep() {
    if (this.P) return;
    this.P = [new Path2D(), new Path2D(), new Path2D()]; this.D = new Path2D(); this.Gr = new Path2D();
    for (const e of RG.E) { const p = this.P[e.c <= 3 ? 0 : e.c === 4 ? 1 : 2]; e.pts.forEach((q, i) => i ? p.lineTo(q.x, q.z) : p.moveTo(q.x, q.z)); }
    for (const w of RG.deco) w.ix.forEach((i, k) => k ? this.D.lineTo(RG.N[i].x, RG.N[i].z) : this.D.moveTo(RG.N[i].x, RG.N[i].z));
    for (const g of W.greens) { for (let i = 0; i < g.P.length; i += 2) i ? this.Gr.lineTo(g.P[i], g.P[i + 1]) : this.Gr.moveTo(g.P[0], g.P[1]); this.Gr.closePath(); }
    // deniz: arazi yüksekliğinden küçük resim
    const T = W.terr, c = this.sea = document.createElement('canvas'); c.width = T.NX; c.height = T.NZ; const x = c.getContext('2d'), d = x.createImageData(T.NX, T.NZ);
    for (let i = 0; i < T.NX * T.NZ; i++) { const s = T.HG[i] < 0.8, q = i * 4; d.data[q] = s ? 121 : 236; d.data[q + 1] = s ? 178 : 230; d.data[q + 2] = s ? 217 : 214; d.data[q + 3] = 255; } x.putImageData(d, 0, 0);
  },
  toW(px, py) { return [(px - this.cv.width / 2) / this.k + this.cx, (py - this.cv.height / 2) / this.k + this.cz]; },
  toS(x, z) { return [(x - this.cx) * this.k + this.cv.width / 2, (z - this.cz) * this.k + this.cv.height / 2]; },
  draw() {
    const x = this.cv.getContext('2d'), k = this.k, w = this.cv.width, h = this.cv.height, T = W.terr;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = CITY.ist ? '#79b2d9' : '#ece6d6'; x.fillRect(0, 0, w, h);
    x.setTransform(k, 0, 0, k, w / 2 - this.cx * k, h / 2 - this.cz * k); x.imageSmoothingEnabled = true; x.drawImage(this.sea, T.X0 - T.CS / 2, T.Z0 - T.CS / 2, T.NX * T.CS, T.NZ * T.CS);
    x.fillStyle = '#bcd6a0'; x.fill(this.Gr); x.lineCap = x.lineJoin = 'round';
    const L = (p, c, a) => { x.strokeStyle = c; x.lineWidth = Math.max(a, 1 / k); x.stroke(p); };
    L(this.P[2], '#c9c1b0', 9); L(this.P[2], '#fff', 6.5); L(this.P[1], '#c9b98a', 14); L(this.P[1], '#fff6d8', 10); L(this.P[0], '#c98a12', 21); L(this.P[0], '#ffd166', 16); L(this.D, '#e0885a', 18);
    if (this.paths) for (const [R, c, a] of [[this.paths[1], 'rgba(214,64,48,.75)', 6.5], [this.paths[0], 'rgba(20,110,230,.95)', 5]]) { x.strokeStyle = c; x.lineWidth = a / k; x.beginPath(); R.pts.forEach((p, i) => i ? x.lineTo(p.x, p.z) : x.moveTo(p.x, p.z)); x.stroke(); }
    x.setTransform(1, 0, 0, 1, 0, 0); x.textBaseline = 'middle'; x.textAlign = 'center';
    const used = [], text = (t, px, py, f, bg) => { x.font = f; const tw = x.measureText(t).width + 8; if (px < -50 || px > w + 50 || py < -20 || py > h + 20 || used.some(u => Math.abs(u[0] - px) < (u[2] + tw) / 2 && Math.abs(u[1] - py) < 17)) return; used.push([px, py, tw]); x.fillStyle = bg; x.fillRect(px - tw / 2, py - 9, tw, 18); x.fillStyle = '#fff'; x.fillText(t, px, py); };
    for (const [n, a, b] of this.PLACES) { const s = this.toS(a, b); text(n, s[0], s[1] - 16, 'bold 13px Segoe UI, Arial', 'rgba(18,60,120,.9)'); }
    if (k > 0.22) for (const [n, a, b] of MAPDATA.stops) { const s = this.toS(a / 10, b / 10); if (s[0] < 0 || s[0] > w || s[1] < 0 || s[1] > h) continue; x.fillStyle = '#1d4f9c'; x.beginPath(); x.arc(s[0], s[1], 3.5, 0, 7); x.fill(); text(n, s[0], s[1] + 14, '11px Segoe UI, Arial', 'rgba(20,30,45,.72)'); }
    this.via.forEach(([a, b], i) => { const s = this.toS(a, b); x.fillStyle = i === 0 ? '#1f9d55' : i === this.via.length - 1 ? '#d6402f' : '#146ee6'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(s[0], s[1], 11, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.font = 'bold 12px Segoe UI, Arial'; x.fillText(i + 1, s[0], s[1] + 0.5); });
  },
  calc() {
    this.paths = null; const ok = $('edSave'); ok.disabled = true;
    if (this.via.length < 2) { this.msg(this.via.length ? 'Şimdi gideceğin yere tıkla' : 'Başlangıç noktasına tıkla'); return true; }
    const L = { via: this.via, custom: true, draft: true }, a = W.buildRoute(L, 1), b = W.buildRoute(L, -1);
    if (a.bad || b.bad || a.pts.length < 2 || b.pts.length < 2) return false;
    this.paths = [a, b]; const km = v => (v / 1000).toFixed(1).replace('.', ',') + ' km';
    if (Math.min(a.total, b.total) < 400) this.msg('Rota çok kısa, biraz daha uzat', true);
    else { ok.disabled = false; this.msg(`Gidiş ${km(a.total)} (mavi) · dönüş ${km(b.total)} (kırmızı) · yaklaşık ${Math.round(a.total / 7.2 / 60 + a.total / 360 * 0.4)} dk. Uzatmak için tıklamaya devam et`); }
    return true;
  },
  addAt(px, py) {
    const [x, z] = this.toW(px, py), n = W.nodeNear(x, z, 7), p = n >= 0 && RG.N[n];
    if (!p || Math.hypot(p.x - x, p.z - z) > 220) { this.msg('Burada yol yok, bir sokağa tıkla', true); return; }
    if (this.via.length >= 14) { this.msg('En çok 14 nokta olur', true); return; }
    const l = this.via[this.via.length - 1]; if (l && Math.hypot(l[0] - p.x, l[1] - p.z) < 25) return;
    this.via.push([Math.round(p.x), Math.round(p.z)]);
    if (!this.calc()) { this.via.pop(); this.calc(); this.msg('Oraya minibüsle gidip dönülemiyor, başka bir sokak seç', true); }
    this.draw();
  },
  bind() {
    if (this.bound) return; this.bound = true; const c = this.cv; let dn = null;
    const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('mousedown', e => { const p = pos(e); dn = { p, cx: this.cx, cz: this.cz, mv: false }; });
    addEventListener('mousemove', e => { if (!dn) return; const p = pos(e), dx = p[0] - dn.p[0], dy = p[1] - dn.p[1]; if (Math.hypot(dx, dy) > 5) dn.mv = true; if (dn.mv) { this.cx = dn.cx - dx / this.k; this.cz = dn.cz - dy / this.k; this.draw(); } });
    addEventListener('mouseup', e => { if (!dn) return; const d = dn; dn = null; if (!d.mv && e.button === 0) this.addAt(...d.p); });
    c.addEventListener('wheel', e => { e.preventDefault(); const p = pos(e), a = this.toW(...p); this.k = U.clamp(this.k * Math.exp(-e.deltaY * 0.0015), 0.06, 2.5); const b = this.toW(...p); this.cx += a[0] - b[0]; this.cz += a[1] - b[1]; this.draw(); }, { passive: false });
    c.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('resize', () => { if (!$('editor').classList.contains('hidden')) { this.resize(); this.draw(); } });
    $('edUndo').onclick = () => { this.via.pop(); this.calc(); this.draw(); }; $('edClear').onclick = () => { this.via = []; this.calc(); this.draw(); }; $('edClose').onclick = () => this.close(); $('edSave').onclick = () => this.save();
  },
  // uç noktanın adı: yakındaki gerçek durak, yoksa sokak
  nameAt([x, z]) {
    let b = null; for (const [n, a, c] of MAPDATA.stops) { const d = Math.hypot(a / 10 - x, c / 10 - z); if (!b || d < b.d) b = { n, d }; } if (b && b.d < 250) return b.n;
    const S = RG.inc.get(W.nodeNear(x, z, 7)); for (const e of S || []) if (e.n >= 0) return MAPDATA.names[e.n]; return b ? b.n : 'Durak';
  },
  save() {
    if (!this.paths) return; const s = G.save, t = [this.nameAt(this.via[0]), this.nameAt(this.via[this.via.length - 1])]; if (t[0] === t[1]) t[1] += ' 2';
    const r = { id: 'R' + Date.now(), city: CITY.id, name: ($('edName').value.trim() || 'Rotam').slice(0, 40), term: t, via: this.via, km: (this.paths[0].total / 1000).toFixed(1).replace('.', ',') };
    s.custom = (s.custom || []).concat(r); s.line = r.id; s.mode = 'hat'; reloadGame();
  }
};
