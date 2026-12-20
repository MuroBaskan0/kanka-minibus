'use strict';
// ---------------------------------------------------------------------------
// Gerçek yol ağı: OpenStreetMap verisinden (mapdata.js) düğüm/kenar grafı, hatlar, arazi.
// Koordinat: metre, x doğu, -z kuzey. (0,0) = Üsküdar Meydanı.
// Harita verisi © OpenStreetMap katkıda bulunanlar (ODbL)
// ---------------------------------------------------------------------------
const W = { HW_AV: 4.4, SW: 2.4, lit: [], ferries: [], polys: [] };

// ---------- hatlar (geçiş noktaları gerçek koordinatlardan) ----------
// via: [x, z] noktaları; güzergâh bunların arasından gerçek yollarla, tek yönlere uyularak bulunur
W.LINES = CITY.LINES;
W.SAVE = (() => { try { return JSON.parse(localStorage.getItem('kankaMinibus_v1')) || {}; } catch (e) { return {}; } })();
if (ON.on) Object.assign(W.SAVE, { mode: ON.s.mode, line: ON.s.line, custom: ON.s.custom }); // odadaki ortak hat (kayda yazilmaz)
// oyuncunun çizdiği rotalar
for (const c of W.SAVE.custom || []) if ((c.city || 'ist') === CITY.id) W.LINES[c.id] = { name: c.name, ends: c.term.map(s => s.toLocaleUpperCase('tr')), term: c.term, desc: c.km + ' km · kendi rotan', via: c.via, gap: 360, custom: true };
W.mode = W.SAVE.mode === 'gez' ? 'gez' : 'hat';
W.lineId = W.mode === 'hat' && W.LINES[W.SAVE.line] ? W.SAVE.line : 'A';
W.LINE = W.LINES[W.lineId];

// ---------- ham graf ----------
const RG = { N: [], E: [], inc: new Map() };
{
  const nd = MAPDATA.nodes; for (let i = 0; i < nd.length; i += 2) RG.N.push({ x: nd[i] / 10, z: nd[i + 1] / 10 });
  const defHw = (c, link, ow, ln) => {
    if (link) return 3.5;
    if (c <= 1) return ln >= 3 ? 5.6 : 4.2;
    if (ow) return c <= 3 ? (ln >= 3 ? 6.6 : ln === 1 ? 4.0 : 5.0) : c === 4 ? 4.4 : c === 6 ? 3.3 : 3.8;
    return c === 2 ? (ln >= 4 ? 8.4 : 6.8) : c === 3 ? (ln >= 4 ? 8 : 6.6) : c === 4 ? 5.9 : c === 6 ? 3.8 : 4.6;
  };
  const use = new Map();
  const ways = MAPDATA.ways.map(w => ({ c: w[0], link: w[1], n: w[2], ow: w[3], ln: w[4], st: w[5], ly: w[6], priv: w[7], ix: w[8] }));
  // süs yollar (otoyol) ve sürülebilir yollar ayrı; tüneller çizilmez
  RG.deco = ways.filter(w => w.c <= 1 && w.st !== 2 && w.ly >= 0);
  const drv = ways.filter(w => w.c >= 2 && w.st !== 2 && !w.priv && w.ix.length > 1);
  for (const w of drv) w.ix.forEach((i, k) => use.set(i, (use.get(i) || 0) + (k === 0 || k === w.ix.length - 1 ? 2 : 1)));
  // uçları paylaşılan noktalar kavşak; tek kullanılan ara noktalar şekil noktası
  for (const w of drv) {
    let s = 0;
    for (let k = 1; k < w.ix.length; k++) {
      if (k < w.ix.length - 1 && use.get(w.ix[k]) < 2) continue;
      const ix = w.ix.slice(s, k + 1); s = k;
      if (ix.length === 2 && ix[0] === ix[1]) continue;
      RG.E.push({ a: ix[0], b: ix[ix.length - 1], ix, c: w.c, link: w.link, ow: w.ow, n: w.n, st: w.st, ly: w.ly, hw: defHw(w.c, w.link, w.ow, w.ln) });
    }
  }
  const inc = RG.inc, add = (n, e) => { if (!inc.has(n)) inc.set(n, new Set()); inc.get(n).add(e); };
  for (const e of RG.E) { add(e.a, e); add(e.b, e); }
  // iki kenarlı ara düğümleri birleştir (aynı tür yol devam ediyorsa)
  for (const [n, S] of inc) {
    if (S.size !== 2) continue;
    const [p, q] = [...S]; if (p.a === p.b || q.a === q.b || p.c !== q.c || p.ow !== q.ow || p.link !== q.link || Math.abs(p.hw - q.hw) > 1.1 || p.ly !== q.ly) continue;
    let A = p, B = q;
    if (p.ow) { if (p.b === n && q.a === n) { A = p; B = q; } else if (q.b === n && p.a === n) { A = q; B = p; } else continue; }
    const ia = A.b === n ? A.ix : A.ix.slice().reverse(), ib = B.a === n ? B.ix : B.ix.slice().reverse();
    if (ia[0] === ib[ib.length - 1]) continue;
    const e = { a: ia[0], b: ib[ib.length - 1], ix: ia.concat(ib.slice(1)), c: A.c, link: A.link, ow: A.ow, n: A.ix.length >= B.ix.length ? A.n : B.n, st: Math.max(A.st, B.st), ly: A.ly, hw: Math.min(A.hw, B.hw) };
    if (e.n < 0) e.n = Math.max(A.n, B.n);
    A.dead = B.dead = true; inc.delete(n);
    for (const o of [A, B]) for (const m of [o.a, o.b]) if (inc.has(m)) inc.get(m).delete(o);
    add(e.a, e); add(e.b, e); RG.E.push(e);
  }
  RG.E = RG.E.filter(e => !e.dead);
  // köşeleri yuvarla
  const round = (P) => {
    const out = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1], l1 = Math.hypot(b.x - a.x, b.z - a.z), l2 = Math.hypot(c.x - b.x, c.z - b.z);
      if (l1 < 0.2 || l2 < 0.2) continue;
      const cr = Math.abs((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x)) / (l1 * l2);
      if (cr < 0.04) { out.push(b); continue; }
      const d1 = Math.min(9, l1 * 0.48) / l1, d2 = Math.min(9, l2 * 0.48) / l2;
      const p = { x: b.x + (a.x - b.x) * d1, z: b.z + (a.z - b.z) * d1 }, q = { x: b.x + (c.x - b.x) * d2, z: b.z + (c.z - b.z) * d2 };
      for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; out.push({ x: u * u * p.x + 2 * u * t * b.x + t * t * q.x, z: u * u * p.z + 2 * u * t * b.z + t * t * q.z }); }
    }
    out.push(P[P.length - 1]); return out;
  };
  W.setPts = (e, P) => { e.pts = P.filter((p, i) => i === 0 || Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z) > 0.05); e.cum = [0]; e.L = 0; for (let k = 1; k < e.pts.length; k++) { e.L += Math.hypot(e.pts[k].x - e.pts[k - 1].x, e.pts[k].z - e.pts[k - 1].z); e.cum.push(e.L); } };
  for (const e of RG.E) W.setPts(e, round(e.ix.map(i => RG.N[i])));
  RG.E = RG.E.filter(e => e.L > 0.5 && e.pts.length > 1);
  inc.clear(); RG.E.forEach((e, i) => { e.id = i; add(e.a, e); add(e.b, e); });
  W.roundPts = round;
}
// uzunluk boyunca nokta + teğet
W.polyAt = (o, s) => {
  s = U.clamp(s, 0, o.L !== undefined ? o.L : o.total);
  let lo = 0, hi = o.pts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (o.cum[m] < s) lo = m; else hi = m; }
  const a = o.pts[lo], b = o.pts[hi], L = (o.cum[hi] - o.cum[lo]) || 1, t = (s - o.cum[lo]) / L;
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / L, dz: (b.z - a.z) / L, k: lo };
};

// ---------- güzergâh bulma (tek yönlere uyar) ----------
// durum = yönlü kenar; böylece köşenin keskinliği de hesaba katılır (minibüs 150 derecelik ara sokağa dönemez)
RG.E.forEach((e, i) => {
  e.q = i; const P = e.pts, at = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), far = (Q) => { let l = 0; for (let j = 1; j < Q.length; j++) { l += Math.hypot(Q[j].x - Q[j - 1].x, Q[j].z - Q[j - 1].z); if (l >= 7) return Q[j]; } return Q[Q.length - 1]; };
  const Z = P.slice().reverse(); e.hA = at(P[0], far(P)); e.hB = at(Z[0], far(Z)); // uçlardan içeri doğru yönler
});
W.findPath = function (src, dst, narrow, from) {
  const cost = narrow ? [9, 9, 2.2, 1.9, 1.35, 1, 1, 1] : [9, 9, 1, 1.05, 1.2, 1.9, 2.6, 2];
  const dist = new Map(), prev = new Map(), heap = [];
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return r; };
  const push = (v) => { let i = heap.length; heap.push(v); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
  const go = (n, d, inE, inD, pk) => {
    for (const e of RG.inc.get(n)) for (const dir of [1, -1]) {
      if (dir < 0 && e.ow || (dir > 0 ? e.a : e.b) !== n) continue;
      let t = 0;
      if (inE) { if (inE === e && inD !== dir) t = 4000; else { const a = Math.abs(U.angDiff((inD > 0 ? inE.hB : inE.hA) + Math.PI, dir > 0 ? e.hA : e.hB)); t = a > 2.3 ? 900 : a > 1.95 ? 180 : 0; } }
      const k = e.q * 2 + (dir < 0 ? 1 : 0), nd = d + t + e.L * cost[e.c] * (e.link ? 1.1 : 1) + (e.link && e.L < 14 ? 1200 : 12); // refüj arasından U dönüşü pahalı
      if (nd < (dist.has(k) ? dist.get(k) : 1e12)) { dist.set(k, nd); prev.set(k, { e, dir, pk }); push([nd, k]); }
    }
  };
  go(src, 0, from && from.e, from && from.dir, -1);
  while (heap.length) {
    const [d, k] = pop(); if (d > dist.get(k)) continue;
    const p = prev.get(k), n = p.dir > 0 ? p.e.b : p.e.a;
    if (n === dst) { const out = []; for (let q = k; q !== -1;) { const s = prev.get(q); out.push({ e: s.e, dir: s.dir }); q = s.pk; } return out.reverse(); }
    go(n, d, p.e, p.dir, k);
  }
  return null;
};
W.nodeNear = (x, z, maxC) => { let b = -1, bd = 1e9; for (const [n, S] of RG.inc) { const p = RG.N[n], d = Math.hypot(p.x - x, p.z - z); if (d < bd && [...S].some(e => e.c <= maxC)) { bd = d; b = n; } } return b; };

// ---------- etkin hat: gidiş (1) ve dönüş (-1) ayrı güzergâh ----------
const Route = { pts: [], cum: [0], total: 0, hw: [], segE: [], all: {} };
W.buildRoute = function (L, dir) {
  const via = dir > 0 ? L.via : L.via.slice().reverse(), ns = via.map(([x, z], i) => W.nodeNear(x, z, L.custom ? 7 : L.narrow && i > 0 && i < via.length - 1 ? 5 : 4)).filter((n, i, a) => !i || n !== a[i - 1]);
  let path = [], bad = false;
  for (let i = 0; i + 1 < ns.length; i++) { const p = W.findPath(ns[i], ns[i + 1], L.narrow, path[path.length - 1]); if (!p) { bad = true; if (!L.draft) console.error('yol yok', via[i], via[i + 1]); continue; } path = path.concat(p); }
  // geçiş noktasına girip geri dönme (aynı kenarı ters yönde) kısımlarını at
  for (let i = 0; i + 1 < path.length;) { if (path[i].e === path[i + 1].e && path[i].dir !== path[i + 1].dir) { path.splice(i, 2); i = Math.max(0, i - 1); } else i++; }
  // aynı kavşaktan iki kez geçiliyorsa aradaki gereksiz turu at (oyuncunun çizdiği turlara dokunma)
  if (!L.custom) {
    const first = new Map(), out = [];
    for (const q of path) {
      const a = q.dir > 0 ? q.e.a : q.e.b, b = q.dir > 0 ? q.e.b : q.e.a;
      if (!first.has(a)) first.set(a, out.length);
      out.push(q);
      if (first.has(b)) { const k = first.get(b); out.length = k; for (const [n, i] of first) if (i > k) first.delete(n); }
    }
    path = out;
  }
  const R = { pts: [], cum: [0], total: 0, hw: [], segE: [], path, bad };
  for (const { e, dir: d } of path) {
    const P = d > 0 ? e.pts : e.pts.slice().reverse();
    P.forEach((p, i) => { if (i === 0 && R.pts.length) return; if (R.pts.length) { const l = R.pts[R.pts.length - 1]; R.total += Math.hypot(p.x - l.x, p.z - l.z); R.cum.push(R.total); R.hw.push(e.hw); R.segE.push(e); } R.pts.push(p); });
  }
  return R;
};
for (const d of [1, -1]) Route.all[d] = W.buildRoute(W.LINE, d);
if (W.LINE.custom && [1, -1].some(d => Route.all[d].bad || Route.all[d].total < 250)) { W.lineId = 'A'; W.LINE = W.LINES.A; for (const d of [1, -1]) Route.all[d] = W.buildRoute(W.LINE, d); }
// haritada bulunacak bütün güzergâhlar: hat modunda iki yön, serbest gezmede tüm hatlar
W.routes = [1, -1].map(d => ({ R: Route.all[d], L: W.LINE, d }));
if (W.mode === 'gez') for (const k in W.LINES) if (k !== W.lineId && !W.LINES[k].custom) for (const d of [1, -1]) { const R = W.buildRoute(W.LINES[k], d); if (!R.bad) W.routes.push({ R, L: W.LINES[k], d }); }
Route.seg = (s) => { let lo = 0, hi = Route.pts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (Route.cum[m] < s) lo = m; else hi = m; } return lo; };
Route.at = (s) => { const p = W.polyAt(Route, s), e = Route.segE[p.k]; p.hw = e.hw; p.av = e.c <= 4; return p; };
// (x,z) -> hat üzerindeki yer. hint verilirse önce yakın kısımda arar (hat kendine yaklaşınca zıplamasın)
Route.project = (x, z, hint) => {
  const scan = (k0, k1) => {
    let best = null;
    for (let k = k0; k < k1; k++) {
      const a = Route.pts[k], b = Route.pts[k + 1], dx = b.x - a.x, dz = b.z - a.z, L = Route.cum[k + 1] - Route.cum[k];
      const t = U.clamp(((x - a.x) * dx + (z - a.z) * dz) / (L * L), 0, 1), px = a.x + dx * t, pz = a.z + dz * t, d2 = (x - px) ** 2 + (z - pz) ** 2;
      if (!best || d2 < best.d2) best = { d2, s: Route.cum[k] + t * L, lat: ((x - px) * -dz + (z - pz) * dx) / L, k };
    }
    best.dist = Math.sqrt(best.d2); best.hw = Route.segE[best.k].hw; return best;
  };
  if (hint !== undefined) { const b = scan(Route.seg(Math.max(0, hint - 150)), Math.min(Route.pts.length - 1, Route.seg(Math.min(Route.total, hint + 150)) + 1)); if (b.dist < 30) return b; }
  return scan(0, Route.pts.length - 1);
};
Route.use = (dir) => { const R = Route.all[dir]; for (const k of ['pts', 'cum', 'total', 'hw', 'segE', 'path']) Route[k] = R[k]; Route.way = dir; if (R.stops) W.stops = R.stops; };
Route.use(1);

// ---------- mekânsal ızgaralar ----------
class Hash {
  constructor(cs) { this.cs = cs; this.m = new Map(); }
  key(x, z) { return Math.floor(x / this.cs) * 100003 + Math.floor(z / this.cs); }
  add(x0, z0, x1, z1, o) { for (let i = Math.floor(x0 / this.cs); i <= Math.floor(x1 / this.cs); i++) for (let j = Math.floor(z0 / this.cs); j <= Math.floor(z1 / this.cs); j++) { const k = i * 100003 + j; let L = this.m.get(k); if (!L) this.m.set(k, L = []); L.push(o); } }
  at(x, z) { return this.m.get(this.key(x, z)) || Hash.E; }
}
Hash.E = [];
const segD2 = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? U.clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0, ex = x - ax - dx * t, ez = z - az - dz * t; return ex * ex + ez * ez; };

// hatta uzaklık haritası (koridor)
{
  const CS = 40, X0 = -1600, Z0 = CITY.ist ? -3000 : -5200, NX = 260, NZ = CITY.ist ? 150 : 205, D = new Float32Array(NX * NZ).fill(1e9), P = [];
  for (const { R } of W.routes) for (let s = 0; s <= R.total; s += 40) P.push(W.polyAt(R, s));
  for (const p of P) { const ci = Math.round((p.x - X0) / CS), cj = Math.round((p.z - Z0) / CS); for (let i = Math.max(0, ci - 32); i < Math.min(NX, ci + 32); i++) for (let j = Math.max(0, cj - 32); j < Math.min(NZ, cj + 32); j++) { const q = Math.hypot(X0 + i * CS - p.x, Z0 + j * CS - p.z); if (q < D[j * NX + i]) D[j * NX + i] = q; } }
  W.rd = (x, z) => { const u = U.clamp((x - X0) / CS, 0, NX - 1.01), v = U.clamp((z - Z0) / CS, 0, NZ - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i; return (D[k] * (1 - a) + D[k + 1] * a) * (1 - b) + (D[k + NX] * (1 - a) + D[k + NX + 1] * a) * b; };
}
// ---------- koridordaki yollar ----------
for (const { R } of W.routes) for (const { e } of R.path) e.route = true;
{
  const mid = (e) => { const p = W.polyAt(e, e.L / 2); return W.rd(p.x, p.z); };
  let E = RG.E.filter(e => e.route || mid(e) < 230);
  // aynı düzlemde olmayan (köprü/alt geçit) kesişmeler: hat dışındaki yolu çıkar
  const sh = new Hash(30), drop = new Set();
  for (const e of E) for (let k = 0; k + 1 < e.pts.length; k++) { const a = e.pts[k], b = e.pts[k + 1]; sh.add(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z), { e, a, b }); }
  for (const L of sh.m.values()) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const p = L[i], q = L[j]; if (p.e === q.e || p.e.a === q.e.a || p.e.a === q.e.b || p.e.b === q.e.a || p.e.b === q.e.b) continue;
    const c = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
    if (c(p.a, p.b, q.a) * c(p.a, p.b, q.b) < 0 && c(q.a, q.b, p.a) * c(q.a, q.b, p.b) < 0) { const v = p.e.route ? q.e : q.e.route ? p.e : p.e.c > q.e.c ? p.e : q.e; if (!v.route) drop.add(v); }
  }
  W.dropped = drop.size; E = E.filter(e => !drop.has(e));
  // hatta bağlı parçayı tut
  const inc = new Map(), add = (n, e) => { if (!inc.has(n)) inc.set(n, []); inc.get(n).push(e); };
  for (const e of E) { add(e.a, e); add(e.b, e); }
  const seen = new Set(), st = [Route.all[1].path[0].e];
  while (st.length) { const e = st.pop(); if (seen.has(e)) continue; seen.add(e); for (const n of [e.a, e.b]) for (const o of inc.get(n)) if (!seen.has(o)) st.push(o); }
  for (const { R } of W.routes) for (const { e } of R.path) seen.add(e);
  W.edges = [...seen];
}
// ---------- binalar: yola taşanları ayıkla, yolu binaya göre daralt ----------
{
  const bh = new Hash(40);
  W.blds = [];
  for (const b of MAPDATA.buildings) {
    const x = b[2] / 10, z = b[3] / 10; if (W.rd(x, z) > (W.mode === 'gez' ? 280 : 430)) continue;
    const pts = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, A = 0, cx = 0, cz = 0;
    for (let i = 2; i < b.length; i += 2) { const p = { x: b[i] / 10, z: b[i + 1] / 10 }; pts.push(p); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); cx += p.x; cz += p.z; }
    for (let i = 0; i < pts.length; i++) { const a = pts[i], c = pts[(i + 1) % pts.length]; A += a.x * c.z - c.x * a.z; }
    const o = { lv: b[0], kd: b[1], pts, x0, x1, z0, z1, A: Math.abs(A) / 2, cx: cx / pts.length, cz: cz / pts.length, rd: W.rd(x, z) };
    if (CITY.ist && Math.hypot(o.cx - 4645, o.cz + 915) < 75) continue; // Büyük Çamlıca Camii ayrıca modellenir
    W.blds.push(o); bh.add(x0 - 13, z0 - 13, x1 + 13, z1 + 13, o);
  }
  const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].z > z) !== (P[j].z > z) && x < (P[j].x - P[i].x) * (z - P[i].z) / (P[j].z - P[i].z) + P[i].x) c = !c; return c; };
  const distB = (b, x, z) => { let d = 1e9; const P = b.pts; for (let i = 0, j = P.length - 1; i < P.length; j = i++) d = Math.min(d, segD2(x, z, P[j].x, P[j].z, P[i].x, P[i].z)); d = Math.sqrt(d); return inside(P, x, z) ? -d : d; };
  W.bldDist = (x, z) => { let d = 8; for (const b of bh.at(x, z)) if (!b.dead) d = Math.min(d, distB(b, x, z)); return d; };
  // bölünmüş yollarda iki şerit birbirine girmesin: genişliği aradaki mesafeye göre sınırla
  const ph = new Hash(24);
  for (const e of W.edges) if (!e.link) for (let k = 0; k + 1 < e.pts.length; k++) { const a = e.pts[k], b = e.pts[k + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; ph.add(Math.min(a.x, b.x) - 16, Math.min(a.z, b.z) - 16, Math.max(a.x, b.x) + 16, Math.max(a.z, b.z) + 16, { e, a, b, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l }); }
  for (const e of W.edges) {
    e.hwT = e.hw; if (!e.ow || e.link) continue; let lo = 99;
    for (let s = 12; s < e.L - 12; s += 8) { const p = W.polyAt(e, s); for (const q of ph.at(p.x, p.z)) { if (q.e === e || Math.abs(q.dx * p.dx + q.dz * p.dz) < 0.93) continue; lo = Math.min(lo, Math.sqrt(segD2(p.x, p.z, q.a.x, q.a.z, q.b.x, q.b.z))); } }
    if (lo < 15) e.hwT = Math.min(e.hwT, Math.max(3.3, lo / 2 - 0.25));
  }
  // yola yakın binaları silmek yerine yoldan geriye kaydır (en çok 4,5 m)
  const nearP = (b, x, z) => { let d = 1e18, r = null; const P = b.pts; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], c = P[i], dx = c.x - a.x, dz = c.z - a.z, t = U.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = a.x + dx * t, pz = a.z + dz * t, q = (px - x) ** 2 + (pz - z) ** 2; if (q < d) { d = q; r = [px, pz]; } } return r; };
  W.moved = 0;
  for (let pass = 0; pass < 3; pass++) for (const e of W.edges) {
    const need = e.hwT + (e.link ? 0.5 : e.c <= 4 ? 2 : 1.4);
    for (let s = 0; s <= e.L; s += 3) {
      const p = W.polyAt(e, s);
      for (const b of bh.at(p.x, p.z)) {
        if (b.dead) continue; const d = distB(b, p.x, p.z); if (d >= need) continue;
        if (d < 1.2) { b.dead = true; continue; }
        const q = nearP(b, p.x, p.z), m = need - d + 0.02, mx = (q[0] - p.x) / d * m, mz = (q[1] - p.z) / d * m, sx = (b.sx || 0) + mx, sz = (b.sz || 0) + mz;
        if (Math.hypot(sx, sz) > 4.5) continue;
        if (!b.sx && !b.sz) W.moved++;
        b.sx = sx; b.sz = sz; for (const v of b.pts) { v.x += mx; v.z += mz; } b.x0 += mx; b.x1 += mx; b.z0 += mz; b.z1 += mz; b.cx += mx; b.cz += mz;
      }
    }
  }
  for (const e of W.edges) {
    const mn = e.route ? 3.3 : 2.7; let cl = 99;
    for (let s = 0; s <= e.L; s += 4) { const p = W.polyAt(e, s); for (const b of bh.at(p.x, p.z)) { if (b.dead) continue; const d = distB(b, p.x, p.z); if (d < mn + 0.5) b.dead = true; else cl = Math.min(cl, d); } }
    e.hw = Math.max(mn, Math.min(e.hwT, cl - 0.5)); e.av = e.c <= 4 && !e.link; e.sw = e.link ? 0 : e.c <= 3 ? 2.4 : e.c === 4 ? 2 : 1.4;
  }
  W.bldsDead = W.blds.filter(b => b.dead).length; W.blds = W.blds.filter(b => !b.dead);
  // haritada binası çizilmemiş mahalleler: sokak boyunca apartman sıraları (her oyuncuda aynı)
  if (CITY.fill) {
    const eh = new Hash(30), gr = new Hash(100), keep = [...MAPDATA.mosques.map(m => [m[1] / 10, m[2] / 10, 15]), ...CITY.keep]; let seed = 20161; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // hattın keskin dönüşlerinde köşe açık kalsın (uzun minibüs dönebilsin)
    for (const { R } of W.routes) for (let s = 12; s < R.total - 12; s += 6) { const a = W.polyAt(R, s - 12), b = W.polyAt(R, s + 12); if (a.dx * b.dx + a.dz * b.dz < 0.45) { const p = W.polyAt(R, s); keep.push([p.x, p.z, R.segE[p.k].hw + 10]); } }
    const put = (a, b, hw, sw) => eh.add(Math.min(a.x, b.x) - 22, Math.min(a.z, b.z) - 22, Math.max(a.x, b.x) + 22, Math.max(a.z, b.z) + 22, { a, b, r: hw + sw + 0.35 });
    for (const e of W.edges) for (let k = 0; k + 1 < e.pts.length; k++) put(e.pts[k], e.pts[k + 1], e.hw, e.sw);
    for (const w of RG.deco) for (let k = 0; k + 1 < w.ix.length; k++) put(RG.N[w.ix[k]], RG.N[w.ix[k + 1]], 10, 3);
    for (const [, , q] of MAPDATA.greens) { const P = []; for (let i = 0; i < q.length; i += 2) P.push({ x: q[i] / 10, z: q[i + 1] / 10 }); const X = P.map(p => p.x), Z = P.map(p => p.z); gr.add(Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z), P); }
    const ok = (x, z) => { for (const q of eh.at(x, z)) if (segD2(x, z, q.a.x, q.a.z, q.b.x, q.b.z) < q.r * q.r) return false; for (const b of bh.at(x, z)) if (!b.dead && distB(b, x, z) < 0.45) return false; for (const P of gr.at(x, z)) if (inside(P, x, z)) return false; for (const k of keep) if (Math.hypot(x - k[0], z - k[1]) < k[2]) return false; return true; };
    W.filled = 0; const gez = W.mode === 'gez', lim = gez ? 85 : 260;
    for (const row of gez ? [0] : [0, 1]) for (const e of W.edges) {
      if (e.link || e.L < 14) continue;
      for (const sg of [1, -1]) for (let s = 3; s < e.L - 8;) {
        const w = 10 + rnd() * 8, d = 10 + rnd() * 4, skip = rnd(), lv = rnd(), m = s + w / 2; s += w + (rnd() < 0.6 ? 0.6 : 2 + rnd() * 4); if (m + w / 2 > e.L) continue;
        const p = W.polyAt(e, m); if (skip < (row ? 0.35 : 0.06) || W.rd(p.x, p.z) > lim) continue;
        const nx = -p.dz * sg, nz = p.dx * sg, o0 = e.hw + e.sw + 0.5 + (row ? 19 : 0); let dd = 0;
        for (const D of [d, 8]) { let good = true; for (let i = 0; i <= 4 && good; i++) for (let j = 0; j <= 4 && good; j++) { const a = (i / 4 - 0.5) * w, o = o0 + D * j / 4; good = ok(p.x + p.dx * a + nx * o, p.z + p.dz * a + nz * o); } if (good) { dd = D; break; } }
        if (!dd) { s -= w * 0.6; continue; }
        const C = (a, o) => ({ x: p.x + p.dx * a + nx * o, z: p.z + p.dz * a + nz * o }), pts = [C(-w / 2, o0), C(w / 2, o0), C(w / 2, o0 + dd), C(-w / 2, o0 + dd)]; let A = 0; pts.forEach((a, i) => { const c = pts[(i + 1) % 4]; A += a.x * c.z - c.x * a.z; }); if (A < 0) pts.reverse();
        const X = pts.map(q => q.x), Z = pts.map(q => q.z), cx = (X[0] + X[2]) / 2, cz = (Z[0] + Z[2]) / 2, b = { lv: cx < 1700 && cz > -250 ? 2 + (lv * 3.4 | 0) : e.c <= 4 ? 4 + (lv * 3.6 | 0) : 3 + (lv * 3.5 | 0), kd: 0, pts, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z), A: w * dd, cx, cz, rd: W.rd(cx, cz), fill: true };
        W.blds.push(b); bh.add(b.x0 - 13, b.z0 - 13, b.x1 + 13, b.z1 + 13, b); W.filled++;
      }
    }
  }
}
// yol yakınlık sorgusu: en yakın yol kenarına uzaklık (negatif = yolun üstü)
{
  const rh = new Hash(20); W.rhash = rh;
  for (const e of W.edges) for (let k = 0; k + 1 < e.pts.length; k++) { const a = e.pts[k], b = e.pts[k + 1], m = 14; rh.add(Math.min(a.x, b.x) - m, Math.min(a.z, b.z) - m, Math.max(a.x, b.x) + m, Math.max(a.z, b.z) + m, { e, a, b }); }
  W.nearRoad = (x, z, skip) => { let d = 1e9, e = null; for (const q of rh.at(x, z)) { if (q.e === skip) continue; const v = Math.sqrt(segD2(x, z, q.a.x, q.a.z, q.b.x, q.b.z)) - q.e.hw; if (v < d) { d = v; e = q.e; } } return { d, e }; };
  W.roadD = (x, z, skip) => W.nearRoad(x, z, skip).d;
  W.free = (x, z, r, b) => W.roadD(x, z) > r && W.bldDist(x, z) > (b === undefined ? r : b);
}
// ---------- kavşaklar ve yönlü şeritler ----------
W.nodes = []; W.lanes = [];
{
  const nm = new Map(), node = (i) => { let n = nm.get(i); if (!n) { n = { id: W.nodes.length, gi: i, x: RG.N[i].x, z: RG.N[i].z, es: [], inn: [], out: [], light: null, hs: 0 }; nm.set(i, n); W.nodes.push(n); } return n; };
  for (const e of W.edges) { e.na = node(e.a); e.nb = node(e.b); e.na.es.push(e); e.nb.es.push(e); }
  for (const n of W.nodes) { let m = 0; for (const e of n.es) m = Math.max(m, e.hw); n.hs = n.es.length > 2 ? m + 1.2 : n.es.length === 2 ? 1 : 0.5; n.cut = n.es.length === 1 && RG.inc.get(n.gi).size > 1; }
  for (const e of W.edges) for (const dir of e.ow ? [1] : [1, -1]) {
    const from = dir > 0 ? e.na : e.nb, to = dir > 0 ? e.nb : e.na;
    const t0 = Math.min(from.hs, e.L * 0.35), t1 = Math.min(to.hs, e.L * 0.35);
    const l = { e, dir, from, to, t0, t1, L: e.L - t0 - t1, ow: !!e.ow, hw: e.hw, n: e.ow ? (e.hw >= (e.c <= 3 ? 3.3 : 4.2) && !e.link ? 2 : 1) : (e.hw >= 6 ? 2 : 1), id: W.lanes.length };
    l.at = (s) => { const p = W.polyAt(e, dir > 0 ? t0 + s : e.L - t0 - s); if (dir < 0) { p.dx = -p.dx; p.dz = -p.dz; } return p; };
    e[dir > 0 ? 'fwd' : 'bwd'] = l; W.lanes.push(l); from.out.push(l); to.inn.push(l);
  }
  for (const l of W.lanes) { l.next = l.to.out.filter(o => o.e !== l.e); if (!l.next.length) l.next = l.to.out.slice(); const a = l.at(0), b = l.at(l.L), m = l.at(l.L / 2); l.d0 = a; l.d1 = b; l.mx = m.x; l.mz = m.z; }
  W.laneOff = (l, i) => l.e.park && l.n === 1 ? (l.ow ? -l.e.park * l.dir * 0.95 : l.e.park * l.dir > 0 ? (l.hw - 1.9) / 2 : l.hw * 0.5) : l.ow ? (l.n === 1 ? 0 : (i ? 0.48 : -0.48) * l.hw) : l.n === 1 ? l.hw * 0.5 : l.hw * (i ? 0.75 : 0.27);
  // trafik ışıkları: gerçek sinyal noktalarına yakın kavşaklar; yan yana olanlar tek kavşak sayılır
  const sg = MAPDATA.signals.map(i => RG.N[i]), cand = W.nodes.filter(n => n.es.length >= 3 && n.inn.length >= 2 && n.es.some(e => e.c <= 4) && sg.some(p => Math.hypot(p.x - n.x, p.z - n.z) < 22));
  const groups = [];
  for (const n of cand) { let g = groups.find(G => G.some(m => Math.hypot(m.x - n.x, m.z - n.z) < 38)); if (!g) groups.push(g = []); g.push(n); }
  for (const g of groups) {
    const main = [].concat(...g.map(n => n.inn)).sort((a, b) => (b.e.route ? 9 : 0) - b.e.c - ((a.e.route ? 9 : 0) - a.e.c))[0], off = Math.random() * 26;
    const appr = [].concat(...g.map(n => n.inn)).filter(l => !g.includes(l.from) && l.L > 9);
    if (!appr.some(l => Math.abs(l.d1.dx * main.d1.dx + l.d1.dz * main.d1.dz) < 0.7)) continue;
    const C = { off, g, cache: {}, mats: null };
    for (const l of appr) { l.sig = C; l.ax = Math.abs(l.d1.dx * main.d1.dx + l.d1.dz * main.d1.dz) > 0.7 ? 'x' : 'z'; }
    C.appr = appr; for (const n of g) n.light = C; W.lit.push(C);
  }
}
W.lightState = (C, axis, t) => {
  const p = ((t + C.off) % 28 + 28) % 28;
  if (axis === 'x') return p < 13 ? 'G' : p < 15 ? 'Y' : 'R';
  return (p >= 16 && p < 25) ? 'G' : (p >= 25 && p < 27) ? 'Y' : 'R';
};
// ---------- duraklar: gerçek otobüs durağı adları ve yerleri ----------
const nodes3 = W.nodes.filter(n => n.es.length > 2);
for (const { R, L, d } of W.routes) {
  const out = [], term = d > 0 ? L.term : L.term.slice().reverse();
  const okS = (s) => { const p = W.polyAt(R, s); return !nodes3.some(n => Math.abs(n.x - p.x) < 25 && Math.hypot(n.x - p.x, n.z - p.z) < n.hs + 7); };
  const fix = (s) => { for (let a = 0; a < 60; a += 3) for (const g of [1, -1]) if (s + g * a > 30 && s + g * a < R.total - 30 && okS(s + g * a)) return s + g * a; return s; };
  const cand = [];
  for (const [n, x0, z0] of MAPDATA.stops) {
    const x = x0 / 10, z = z0 / 10; if (W.rd(x, z) > 60) continue;
    let b = null; for (let k = 0; k + 1 < R.pts.length; k++) { const a = R.pts[k], c = R.pts[k + 1], q = segD2(x, z, a.x, a.z, c.x, c.z); if (!b || q < b.q) { const L2 = (c.x - a.x) ** 2 + (c.z - a.z) ** 2, t = U.clamp(((x - a.x) * (c.x - a.x) + (z - a.z) * (c.z - a.z)) / (L2 || 1), 0, 1); b = { q, s: R.cum[k] + t * Math.sqrt(L2), lat: (x - a.x) * -(c.z - a.z) + (z - a.z) * (c.x - a.x) }; } }
    if (b.q < 20 * 20 && b.lat > 0) cand.push({ name: n, s: b.s });
  }
  cand.sort((a, b) => a.s - b.s);
  out.push({ name: term[0], s: 40 });
  for (const c of cand) { const l = out[out.length - 1]; if (c.s - l.s < L.gap || R.total - 40 - c.s < L.gap * 0.7 || out.some(o => o.name === c.name)) continue; c.s = fix(c.s); out.push(c); }
  out.push({ name: term[1], s: R.total - 40 });
  // durak olmayan uzun aralar: sokağın gerçek adıyla
  for (let i = 0; i + 1 < out.length; i++) { const g = out[i + 1].s - out[i].s; if (g > L.gap * 2) { const s = fix(out[i].s + Math.min(L.gap * 1.2, g / 2)), p = W.polyAt(R, s), e = R.segE[p.k]; const nm = e.n >= 0 ? MAPDATA.names[e.n].replace(/ Caddesi$/, ' Cd.').replace(/ Sokağı$| Sokak$/, ' Sk.') : 'Ara durak'; if (s - out[i].s > 120 && out[i + 1].s - s > 120) out.splice(i + 1, 0, { name: (() => { let q = nm, k = 2; while (out.some(o => o.name === q)) q = nm + ' ' + k++; return q; })(), s }); } }
  out.forEach((o, k) => { o.k = k; }); R.stops = out;
}
Route.use(1);
// en yakın yönlü şerit (serbest gezmede kurtarma / ışınlanma)
W.laneNear = (x, z, yaw) => {
  let b = null; for (const l of W.lanes) { if (l.L < 8 || Math.hypot(l.mx - x, l.mz - z) > l.e.L / 2 + 400) continue; for (let s = 2; s < l.L - 1; s += 6) { const p = l.at(s), d = Math.hypot(p.x - x, p.z - z) + (yaw === undefined ? 0 : 4 * (1 - p.dx * Math.sin(yaw) - p.dz * Math.cos(yaw))); if (!b || d < b.d) b = { l, s, p, d }; } }
  return b;
};

// ---------- arazi: bilinen tepe/vadi yüksekliklerinden yumuşak yüzey (m) ----------
{
  const H = [[0, 0, 3], [250, 330, 14], [-150, 650, 40], [-300, 720, 34], [500, -350, 68], [725, 810, 62], [900, 700, 66], [880, 1170, 70], [670, 1630, 60], [170, 1970, 30], [1510, 500, 98], [1000, 0, 60], [600, 90, 34], [1600, 120, 92], [1340, -1030, 32], [2520, 520, 114], [2520, 1470, 85], [3107, -310, 138], [2520, -1870, 25], [3360, -1090, 130], [3500, 620, 132], [4048, 445, 168], [4070, 1100, 225], [4358, 934, 215], [4560, -235, 258], [4645, -915, 218], [4869, -728, 196], [5120, -420, 172], [4955, 1135, 160], [5120, 500, 150], [5600, 180, 140], [6015, 28, 134], [7810, 350, 126], [7590, -330, 108], [6720, -1530, 105], [5880, 1800, 108], [3527, 1580, 95], [2015, -1090, 92], [2770, -1200, 112], [6500, 900, 120], [5400, -1500, 130], [7600, 1600, 105], [7700, -1500, 90]];
  const CS = 20, X0 = -1600, Z0 = CITY.ist ? -2900 : -5200, NX = 520, NZ = CITY.ist ? 275 : 400, HG = new Float32Array(NX * NZ);
  const C4 = 5, cx = Math.ceil(NX / C4) + 2, cz = Math.ceil(NZ / C4) + 2, HC = new Float32Array(cx * cz);
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) { const x = X0 + i * CS * C4, z = Z0 + j * CS * C4; if (CITY.hgt) { HC[j * cx + i] = CITY.hgt(x, z); continue; } let w = 1e-9, h = 60e-9; for (const [a, b, c] of H) { const d2 = (x - a) ** 2 + (z - b) ** 2, k = Math.exp(-d2 / (2 * 300 * 300)) + 2e-3 / (1 + d2 / 250000) ** 2; w += k; h += k * c; } HC[j * cx + i] = h / w + 4 * Math.sin(x / 190) * Math.sin(z / 230 + 1); }
  // kıyı: kara solda
  const seg = []; for (const q of MAPDATA.coast) for (let i = 0; i + 3 < q.length; i += 2) seg.push([q[i] / 10, q[i + 1] / 10, q[i + 2] / 10, q[i + 3] / 10]);
  W.coastSeg = seg;
  W.coastD = (x, z) => { let b = 1e18, sd = 1, pb = 0; for (const [ax, az, bx, bz] of seg) { const d2 = segD2(x, z, ax, az, bx, bz); if (d2 > b + 1e-3) continue; const dx = bx - ax, dz = bz - az, pr = ((x - ax) * dz - (z - az) * dx) / (Math.hypot(dx, dz) || 1); if (d2 < b - 1e-3 || Math.abs(pr) > pb) { b = d2; pb = Math.abs(pr); sd = pr > 0 ? 1 : -1; } } return sd * Math.sqrt(b); };
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const cg = (i, j) => HC[U.clamp(j, 0, cz - 1) * cx + U.clamp(i, 0, cx - 1)];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + i * CS, z = Z0 + j * CS, u = i / C4, v = j / C4, a = Math.floor(u), b = Math.floor(v), r = [];
    for (let q = -1; q < 3; q++) r.push(cr(cg(a - 1, b + q), cg(a, b + q), cg(a + 1, b + q), cg(a + 2, b + q), u - a));
    let h = Math.max(4, cr(r[0], r[1], r[2], r[3], v - b));
    // kıyıya uzak iç kesimde hesaplamaya gerek yok (kıyı güneybatı-kuzeydoğu uzanır)
    if (CITY.ist && (x * 0.9 + z * 1.0 < 1500 || x < 900)) { const d = W.coastD(x, z); h = d > 0 ? U.lerp(2.2, h, U.sstep(20, 420, d)) : U.lerp(2.2, -6, U.sstep(0, 25, -d)); }
    HG[j * NX + i] = h;
  }
  W.terr = { CS, X0, Z0, NX, NZ, HG };
}
function terrainH(x, z) {
  const T = W.terr, u = U.clamp((x - T.X0) / T.CS, 0, T.NX - 1.001), v = U.clamp((z - T.Z0) / T.CS, 0, T.NZ - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * T.NX + i, H = T.HG;
  return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + T.NX] * (1 - a) + H[k + T.NX + 1] * a) * b;
}
// ---------- çarpışma ----------
W.col = new Hash(16);
// ince direkler yola çok yakınsa çarpışma almaz (aynayla takılıp kalmayasın)
W.addCircle = (x, z, r) => { if (r < 0.4 && W.roadD(x, z) - r < 1.3 && W.roadD(x, z) > 0) return; W.col.add(x - 2.6, z - 2.6, x + 2.6, z + 2.6, { c: 1, x, z, r }); };
W.addPoly = (pts, open) => { if (open) { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1]; W.col.add(Math.min(a.x, b.x) - 2, Math.min(a.z, b.z) - 2, Math.max(a.x, b.x) + 2, Math.max(a.z, b.z) + 2, { open: 1, pts: [a, b] }); } return; } const xs = pts.map(p => p.x), zs = pts.map(p => p.z); W.col.add(Math.min(...xs) - 2, Math.min(...zs) - 2, Math.max(...xs) + 2, Math.max(...zs) + 2, { pts }); };
// daire (x,z,R) ile çarpışma: itme normali ve derinliği, yoksa null
W.hitTest = (o, x, z, R) => {
  if (o.c) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), s = R + o.r; return d >= s || d < 1e-4 ? null : { nx: dx / d, nz: dz / d, pen: s - d }; }
  const P = o.pts; let b = 1e18, nx = 0, nz = 0, ins = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[j], c = P[i], dx = c.x - a.x, dz = c.z - a.z, l2 = dx * dx + dz * dz || 1, t = U.clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1), ex = x - a.x - dx * t, ez = z - a.z - dz * t, d2 = ex * ex + ez * ez;
    if (d2 < b) { b = d2; nx = ex; nz = ez; }
    if ((c.z > z) !== (a.z > z) && x < (a.x - c.x) * (z - c.z) / (a.z - c.z) + c.x) ins = !ins;
  }
  const d = Math.sqrt(b); if (o.open) ins = false; if (!ins && d >= R || d < 1e-4) return null;
  return ins ? { nx: -nx / d, nz: -nz / d, pen: d + R } : { nx: nx / d, nz: nz / d, pen: R - d };
};