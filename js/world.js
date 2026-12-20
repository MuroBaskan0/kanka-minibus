'use strict';
// ---------------------------------------------------------------------------
// 3B dünya: gerçek harita verisinden yollar, binalar, sahil, camiler, duraklar
// Harita verisi © OpenStreetMap katkıda bulunanlar (ODbL)
// ---------------------------------------------------------------------------
// ---------- yardımcılar ----------
function cTex(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); fn(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding;
  return t;
}
function noiseFill(x, w, h, base, amp, n) {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = Math.random() * amp - amp / 2;
    x.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}
W.labelTex = (lines, o) => {
  o = Object.assign({ w: 512, h: 128, bg: '#1d4f9c', fg: '#fff', font: 'bold 64px Segoe UI, Arial', border: null }, o);
  const t = cTex(o.w, o.h, (x, w, h) => {
    if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, 0, w, h); } else x.clearRect(0, 0, w, h);
    if (o.border) { x.strokeStyle = o.border; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12); }
    x.fillStyle = o.fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    const fonts = Array.isArray(o.font) ? o.font : lines.map(() => o.font);
    lines.forEach((ln, i) => { x.font = fonts[i]; x.fillText(ln, w / 2, h * (i + 0.5) / lines.length); });
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
};

class GB {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.ix = []; }
  quad(a, b, c, d, col, uv) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    let l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) { // üçgene çökmüş dörtgen: diğer üçgenin normali
      const wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2]; nx = vy * wz - vz * wy; ny = vz * wx - vx * wz; nz = vx * wy - vy * wx; l = Math.hypot(nx, ny, nz) || 1;
    }
    nx /= l; ny /= l; nz /= l;
    const o = this.p.length / 3;
    for (const v of [a, b, c, d]) { this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); }
    if (uv) for (const q of uv) this.uv.push(q); else this.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    this.ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // normali istenen yöne bakacak şekilde dörtgen
  quadF(a, b, c, d, col, want, uv) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * want[0] + ny * want[1] + nz * want[2] < 0) this.quad(a, d, c, b, col, uv ? [uv[0], uv[1], uv[6], uv[7], uv[4], uv[5], uv[2], uv[3]] : null);
    else this.quad(a, b, c, d, col, uv);
  }
  // köşe başına renk (gölgelenme geçişleri için)
  quadC(a, b, c, d, cols, uv) {
    this.quad(a, b, c, d, cols[0], uv);
    const o = this.c.length - 12;
    for (let k = 0; k < 4; k++) { this.c[o + k * 3] = cols[k][0]; this.c[o + k * 3 + 1] = cols[k][1]; this.c[o + k * 3 + 2] = cols[k][2]; }
  }
  // bina gövdesi: zemine yakın kısım koyulaşır (ambient occlusion hissi)
  bld(x0, y0, z0, x1, y1, z1, col, um) {
    const gy = um.gy, ya = gy + 2.4, w = x1 - x0, d = z1 - z0;
    const dark = [col[0] * 0.42, col[1] * 0.42, col[2] * 0.45], mid = [col[0] * 0.8, col[1] * 0.8, col[2] * 0.82];
    const topC = [Math.min(1, col[0] * 1.06), Math.min(1, col[1] * 1.06), Math.min(1, col[2] * 1.06)];
    const faces = [[x0, z1, x1, z1, w], [x1, z0, x0, z0, w], [x1, z1, x1, z0, d], [x0, z0, x0, z1, d]];
    const v = (y) => (y - gy) / um.t;
    for (const [ax, az, bx, bz, len] of faces) {
      const u = len / um.s;
      const band = (ylo, yhi, clo, chi) => this.quadC([ax, ylo, az], [bx, ylo, bz], [bx, yhi, bz], [ax, yhi, az], [clo, clo, chi, chi], [0, v(ylo), u, v(ylo), u, v(yhi), 0, v(yhi)]);
      band(y0, gy, dark, dark); band(gy, ya, dark, mid); band(ya, y1, mid, topC);
    }
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, [0.03, 0.03, 0.04, 0.03, 0.04, 0.04, 0.03, 0.04]);
  }
  tri(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const o = this.p.length / 3;
    for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); this.uv.push(0.02, 0.02); }
    this.ix.push(o, o + 1, o + 2);
  }
  box(x0, y0, z0, x1, y1, z1, col, um, noBottom = true) {
    const w = x1 - x0, d = z1 - z0;
    const wuv = (len) => um ? [0, (y0 - um.gy) / um.t, len / um.s, (y0 - um.gy) / um.t, len / um.s, (y1 - um.gy) / um.t, 0, (y1 - um.gy) / um.t] : null;
    const top = um ? [0.03, 0.03, 0.04, 0.03, 0.04, 0.04, 0.03, 0.04] : null;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, wuv(w));
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, wuv(w));
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, wuv(d));
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, wuv(d));
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, top);
    if (!noBottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, top);
  }
  mesh(mat, cast, recv) {
    if (!this.ix.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.ix); g.computeBoundingSphere(); this.p = this.n = this.uv = this.c = null; // ekran kartına yüklenince ana bellekten düş
    for (const k in g.attributes) g.attributes[k].onUpload(function () { this.array = null; });
    const m = new THREE.Mesh(g, mat); m.castShadow = !!cast; m.receiveShadow = recv !== false;
    return m;
  }
}
W.GB = GB;


// ---------------------------------------------------------------------------
W.build = function (scene, renderer) {
  // her açılışta aynı şehir: sabit tohumlu rastgelelik
  const MR = Math.random; { let a = 20260; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  
  const WHITE = [1, 1, 1];
  // şehrin tohumlu rastgeleliğini bozmadan yeni doku üret (binaların yeri değişmesin)
  const FREE = (fn) => { const r = Math.random; Math.random = MR; try { return fn(); } finally { Math.random = r; } };
  const NOISE = 'float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}';

  // ---------- dokular ----------
  const CV = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d', { willReadFrequently: true }), w, h); return c; };
  const TX = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = aniso; return t; };
  // yükseklik resminden kabartma (normal) haritası
  const normalOf = (c, k) => {
    const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'), d = x.createImageData(w, h), H = (i, j) => s[(((j + h) % h) * w + (i + w) % w) * 4] / 255;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const dx = (H(i - 1, j) - H(i + 1, j)) * k, dy = (H(i, j + 1) - H(i, j - 1)) * k, l = Math.hypot(dx, dy, 1), q = (j * w + i) * 4; d.data[q] = (dx / l * 0.5 + 0.5) * 255; d.data[q + 1] = (dy / l * 0.5 + 0.5) * 255; d.data[q + 2] = (1 / l * 0.5 + 0.5) * 255; d.data[q + 3] = 255; }
    x.putImageData(d, 0, 0); return TX(o);
  };
  // ince taneli gürültü
  const grain = (x, w, h, base, amp) => { x.fillStyle = base; x.fillRect(0, 0, w, h); const d = x.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const v = (Math.random() + Math.random() - 1) * amp; p[i] += v; p[i + 1] += v; p[i + 2] += v; } x.putImageData(d, 0, 0); };
  const blot = (x, w, h, n, r, col, a) => { for (let i = 0; i < n; i++) { const px = Math.random() * w, py = Math.random() * h, rr = r * U.rand(0.5, 1.5), al = a * Math.random(); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { if (px + ox < -rr || px + ox > w + rr || py + oy < -rr || py + oy > h + rr) continue; const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rr); g.addColorStop(0, `rgba(${col},${al})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(px + ox - rr, py + oy - rr, rr * 2, rr * 2); } } };
  // asfalt
  const cRoad = CV(1024, 1024, (x, w, h) => {
    grain(x, w, h, '#4b4a48', 34); blot(x, w, h, 40, 130, '20,20,24', 0.22); blot(x, w, h, 26, 110, '120,118,112', 0.14); blot(x, w, h, 14, 26, '8,8,10', 0.4);
    for (let i = 0; i < 4; i++) { const px = U.rand(60, w - 260), py = U.rand(60, h - 260), a = U.rand(90, 190), b = U.rand(60, 150); x.fillStyle = `rgba(28,29,32,${U.rand(0.25, 0.5)})`; x.fillRect(px, py, a, b); x.strokeStyle = 'rgba(10,10,12,.5)'; x.lineWidth = 3; x.strokeRect(px, py, a, b); }
    for (let i = 0; i < 9; i++) { let px = Math.random() * w, py = Math.random() * h, an = Math.random() * 6.28; x.strokeStyle = `rgba(12,12,14,${U.rand(0.35, 0.7)})`; x.lineWidth = U.rand(1.2, 3.2); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 26; k++) { an += U.rand(-0.5, 0.5); px += Math.cos(an) * 11; py += Math.sin(an) * 11; x.lineTo(px, py); } x.stroke(); }
    const mx = 700, my = 330; x.fillStyle = '#2c2d2f'; x.beginPath(); x.arc(mx, my, 36, 0, 7); x.fill(); x.strokeStyle = '#5b5c5e'; x.lineWidth = 4; x.stroke(); x.lineWidth = 2; for (let k = -24; k <= 24; k += 8) { x.beginPath(); x.moveTo(mx - 26, my + k); x.lineTo(mx + 26, my + k); x.stroke(); }
  });
  const texRoad = TX(cRoad, true), nRoad = normalOf(CV(512, 512, (x, w, h) => { grain(x, w, h, '#808080', 110); }), 1.6);
  // yamasız düz asfalt: yamalı dokuyla yer yer karışır, aynı desen tekrar etmez
  const texRoad2 = FREE(() => TX(CV(512, 512, (x, w, h) => { grain(x, w, h, '#4d4c4a', 30); blot(x, w, h, 30, 90, '22,22,26', 0.2); blot(x, w, h, 22, 80, '128,126,120', 0.14); }), true));
  // kaldırım: kilit parke
  const hPav = CV(512, 512, (x, w, h) => { x.fillStyle = '#555'; x.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const o = (j % 2) * 64; for (const q of [0, w]) { const v = 190 + Math.random() * 40 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * 128 + o + 3 - q, j * 64 + 3, 122, 58); } } });
  const cPav = CV(512, 512, (x, w, h) => { grain(x, w, h, '#77716a', 20); for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const o = (j % 2) * 64, c = U.pick(['#b9b1a4', '#aea698', '#c2bab0', '#a89f93', '#b3a595']); for (const q of [0, w]) { x.globalAlpha = 0.86; x.fillStyle = c; x.fillRect(i * 128 + o + 3 - q, j * 64 + 3, 122, 58); } x.globalAlpha = 1; } blot(x, w, h, 18, 70, '30,28,26', 0.25); });
  const texSide = TX(cPav, true), nSide = normalOf(hPav, 2.2);
  // ---- apartman cephesi: 8 x 8 farklı pencere; kabartma, parlaklık ve gece ışığı haritalarıyla
  const WN = 128, wins = []; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) wins.push({ i, j, k: U.randInt(0, 6), lit: Math.random() < 0.42, warm: U.pick(['#ffd9a0', '#ffe9c4', '#fff4e0', '#ffc67a', '#dfe9ff']), ac: Math.random() < 0.16, wide: i % 4 === 1 });
  const wr = (q) => q.wide ? [q.i * WN + 12, q.j * WN + 16, 104, 88] : [q.i * WN + 26, q.j * WN + 18, 76, 78];
  const cWin = CV(1024, 1024, (x, w, h) => {
    grain(x, w, h, '#f6f6f6', 12); blot(x, w, h, 40, 110, '90,80,70', 0.1);
    for (let j = 0; j < 8; j++) { x.fillStyle = 'rgba(0,0,0,.13)'; x.fillRect(0, j * WN + 124, w, 4); x.fillStyle = 'rgba(255,255,255,.6)'; x.fillRect(0, j * WN, w, 3); }
    for (const q of wins) {
      const [a, b, c, d] = wr(q); x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(a - 7, b - 7, c + 14, d + 12); x.fillStyle = '#fbfbf8'; x.fillRect(a - 4, b - 4, c + 8, d + 8);
      const g = x.createLinearGradient(0, b, 0, b + d); g.addColorStop(0, '#16202a'); g.addColorStop(1, '#3c4e5c'); x.fillStyle = g; x.fillRect(a, b, c, d);
      if (q.k < 2) { x.fillStyle = q.k ? '#efe4cf' : '#e9edf0'; for (let s = 0; s < 6; s++) { x.globalAlpha = 0.55 + (s % 2) * 0.3; x.fillRect(a + s * 4, b, 4, d); x.fillRect(a + c - 4 - s * 4, b, 4, d); } x.globalAlpha = 1; }
      if (q.k === 2) { x.fillStyle = '#b9a98e'; for (let y = 0; y < d * 0.55; y += 5) x.fillRect(a, b + y, c, 4); }
      if (q.k === 3) { x.fillStyle = 'rgba(236,232,222,.85)'; x.fillRect(a, b, c, d * 0.45); }
      if (q.k === 4) { x.fillStyle = 'rgba(235,238,240,.5)'; x.fillRect(a, b, c, d); }
      x.fillStyle = '#f4f4f0'; const n = q.wide ? 3 : 2; for (let s = 1; s < n; s++) x.fillRect(a + c * s / n - 2.5, b, 5, d); x.fillRect(a, b + d * 0.28, c, 3);
      x.fillStyle = '#d9d6cf'; x.fillRect(a - 9, b + d + 4, c + 18, 6); x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(a - 9, b + d + 10, c + 18, 4);
      const st = x.createLinearGradient(0, b + d + 10, 0, b + d + 34); st.addColorStop(0, 'rgba(70,60,50,.2)'); st.addColorStop(1, 'rgba(70,60,50,0)'); x.fillStyle = st; x.fillRect(a - 4, b + d + 10, 8, 24); x.fillRect(a + c - 4, b + d + 10, 8, 24);
      if (q.ac && !q.wide) { const ax = q.i * WN + 2, ay = q.j * WN + 84; x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(ax + 2, ay + 3, 24, 22); x.fillStyle = '#eceff0'; x.fillRect(ax, ay, 24, 20); x.strokeStyle = '#8b9196'; x.lineWidth = 2; x.beginPath(); x.arc(ax + 12, ay + 10, 7, 0, 7); x.stroke(); }
    }
  });
  const hWin = CV(1024, 1024, (x, w, h) => { grain(x, w, h, '#a0a0a0', 9); for (let j = 0; j < 8; j++) { x.fillStyle = '#c4c4c4'; x.fillRect(0, j * WN, w, 5); } for (const q of wins) { const [a, b, c, d] = wr(q); x.fillStyle = '#d8d8d8'; x.fillRect(a - 5, b - 5, c + 10, d + 10); x.fillRect(a - 9, b + d + 3, c + 18, 8); x.fillStyle = '#303030'; x.fillRect(a, b, c, d); x.fillStyle = '#8a8a8a'; const n = q.wide ? 3 : 2; for (let s = 1; s < n; s++) x.fillRect(a + c * s / n - 2.5, b, 5, d); } });
  const rWin = CV(1024, 1024, (x, w, h) => { x.fillStyle = 'rgb(0,232,0)'; x.fillRect(0, 0, w, h); for (const q of wins) { const [a, b, c, d] = wr(q); x.fillStyle = q.k === 2 ? 'rgb(0,60,60)' : 'rgb(0,18,120)'; x.fillRect(a, b, c, d); } });
  const eWin = CV(1024, 1024, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (const q of wins) { if (!q.lit) continue; const [a, b, c, d] = wr(q), g = x.createLinearGradient(0, b, 0, b + d); g.addColorStop(0, q.warm); g.addColorStop(1, '#6b4a22'); x.fillStyle = g; x.fillRect(a, b, c, d); if (q.k < 2) { x.fillStyle = 'rgba(60,30,10,.4)'; x.fillRect(a, b, 22, d); x.fillRect(a + c - 22, b, 22, d); } if (q.k === 2) { x.fillStyle = 'rgba(20,10,0,.75)'; x.fillRect(a, b, c, d * 0.55); } x.fillStyle = '#1a1208'; const n = q.wide ? 3 : 2; for (let s = 1; s < n; s++) x.fillRect(a + c * s / n - 2.5, b, 5, d); } });
  const rmWin = TX(rWin);
  const mWall = new THREE.MeshStandardMaterial({ map: TX(cWin, true), normalMap: normalOf(hWin, 3), roughnessMap: rmWin, metalnessMap: rmWin, roughness: 1, metalness: 1, emissive: 0xffffff, emissiveMap: TX(eWin, true), emissiveIntensity: 0, vertexColors: true });
  const polyOff = (m, f) => { m.polygonOffset = true; m.polygonOffsetFactor = f; m.polygonOffsetUnits = f; return m; };
  const mSide = polyOff(new THREE.MeshStandardMaterial({ map: texSide, normalMap: nSide, vertexColors: true, roughness: 0.92 }), -1);
  const mPlain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), mRoof = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  // kiremit
  const hTile = CV(256, 256, (x, w, h) => { for (let j = 0; j < 8; j++) { for (let i = 0; i < 256; i++) { const v = 90 + 120 * Math.abs(Math.sin((i + (j % 2) * 16) / 32 * Math.PI)); x.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; x.fillRect(i, j * 32, 1, 32); } x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(0, j * 32 + 28, w, 4); } });
  const cTile = CV(256, 256, (x, w, h) => { grain(x, w, h, '#f0f0f0', 26); for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) { const v = U.randInt(170, 255); x.fillStyle = `rgba(${v},${v - 12},${v - 20},.55)`; x.fillRect(i * 32 - (j % 2) * 16, j * 32, 30, 29); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(i * 32 - (j % 2) * 16, j * 32 + 28, 32, 4); } });
  const mTile = new THREE.MeshStandardMaterial({ map: TX(cTile, true), normalMap: normalOf(hTile, 2.5), vertexColors: true, roughness: 0.82 });
  // dükkân vitrinleri + tabelalar (atlas)
  const SHOPN = ['MARKET', 'BERBER', 'KEBAP SALONU', 'ECZANE', 'FIRIN', 'KAHVE', 'TEKEL', 'ÇİÇEKÇİ', 'KASAP', 'MANAV', 'TERZİ', 'KIRTASİYE', 'EMLAK', 'LOKANTA', 'ÇAY OCAĞI', 'PASTANE', 'DÖNER', 'KUAFÖR', 'OPTİK', 'GİYİM', 'TELEFON', 'NALBUR', 'BÖREKÇİ', 'KURUYEMİŞ', 'OTO YIKAMA', 'SÜT ÜRÜNLERİ', 'BALIKÇI', 'ÇANTA', 'SAAT', 'PİDE LAHMACUN', 'KİTABEVİ', 'TATLICI'];
  const SIGNB = [['#b3261e', '#fff'], ['#0f5fa8', '#fff'], ['#f2c21b', '#1a1a1a'], ['#1e7a46', '#fff'], ['#f4f1ea', '#8b1e1e'], ['#202428', '#ffd23f'], ['#5a2a7a', '#fff'], ['#e8741e', '#fff']];
  const cSign = CV(1024, 1024, (x, w, h) => { SHOPN.forEach((n, i) => { const ox = (i % 2) * 512, oy = (i >> 1) * 64, [b, f] = SIGNB[(i * 5 + (i >> 3)) % 8]; x.fillStyle = b; x.fillRect(ox, oy, 512, 64); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(ox, oy + 58, 512, 6); x.fillStyle = f; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${i % 3 === 0 ? 'italic ' : ''}bold 42px ${['Segoe UI', 'Arial', 'Georgia', 'Trebuchet MS'][i % 4]}, Arial`; x.fillText(n, ox + 256, oy + 33); }); });
  const tSign = TX(cSign, true), mSignS = new THREE.MeshStandardMaterial({ map: tSign, emissive: 0xffffff, emissiveMap: tSign, emissiveIntensity: 0, roughness: 0.5 });
  const cShop = CV(1024, 512, (x, w, h) => { for (let q = 0; q < 8; q++) { const ox = (q % 4) * 256, oy = (q >> 2) * 256, g = x.createLinearGradient(0, oy, 0, oy + 256); g.addColorStop(0, ['#f7e3b8', '#e8eef2', '#f3d9a6', '#dfe8dc'][q % 4]); g.addColorStop(1, '#4a4034'); x.fillStyle = g; x.fillRect(ox, oy, 256, 256); for (let r = 0; r < 4; r++) { x.fillStyle = 'rgba(50,38,28,.8)'; x.fillRect(ox + 8, oy + 70 + r * 40, 160, 5); for (let c = 0; c < 13; c++) { const hh = U.rand(12, 30); x.fillStyle = `hsl(${U.randInt(0, 360)},${U.randInt(25, 70)}%,${U.randInt(35, 70)}%)`; x.fillRect(ox + 10 + c * 12, oy + 70 + r * 40 - hh, 10, hh); } } x.fillStyle = '#23282d'; x.fillRect(ox, oy, 256, 8); x.fillRect(ox, oy + 236, 256, 20); for (const c of [0, 86, 172, 250]) x.fillRect(ox + c, oy, 6, 256); x.fillStyle = 'rgba(20,28,34,.45)'; x.fillRect(ox + 178, oy + 8, 72, 228); x.fillStyle = '#c9ced3'; x.fillRect(ox + 186, oy + 120, 5, 36); } });
  const tShop = TX(cShop, true), mShop = new THREE.MeshStandardMaterial({ map: tShop, emissive: 0xffffff, emissiveMap: tShop, emissiveIntensity: 0, roughness: 0.12, metalness: 0.25 });
  // cam kule cephesi
  const gPan = Array.from({ length: 16 }, () => Math.random());
  const cGl = (night) => CV(256, 256, (x, w, h) => { for (let k = 0; k < 16; k++) { const ox = (k % 4) * 64, oy = (k >> 2) * 64, v = gPan[k]; if (night) { x.fillStyle = v < 0.45 ? `rgba(255,${225 + v * 40 | 0},190,1)` : '#020304'; x.fillRect(ox, oy, 64, 64); x.fillStyle = '#000'; } else { const g = x.createLinearGradient(0, oy, 0, oy + 64); g.addColorStop(0, `hsl(206,32%,${42 + v * 18}%)`); g.addColorStop(1, `hsl(210,38%,${26 + v * 14}%)`); x.fillStyle = g; x.fillRect(ox, oy, 64, 64); x.fillStyle = '#2a333b'; } x.fillRect(ox, oy, 64, 3); x.fillRect(ox, oy + 50, 64, 14); x.fillRect(ox, oy, 3, 64); } });
  const mGlassB = new THREE.MeshStandardMaterial({ map: TX(cGl(false), true), vertexColors: true, metalness: 0.75, roughness: 0.07, emissive: 0xffffff, emissiveMap: TX(cGl(true), true), emissiveIntensity: 0 });
  // sokak lambası camı + yerdeki ışık havuzu
  const mLamp = new THREE.MeshStandardMaterial({ color: LIN(0xfff1d8), emissive: LIN(0xffc98a), emissiveIntensity: 0.1 });
  const mPool = polyOff(new THREE.MeshBasicMaterial({ map: TX(CV(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,206,140,1)'); g.addColorStop(0.45, 'rgba(255,190,115,.42)'); g.addColorStop(1, 'rgba(255,180,100,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }), true), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), -4); mPool.visible = false;
  W.mats = { mPlain, wall: mWall, glassB: mGlassB, lampG: mLamp, pool: mPool, shop: mShop, sign: mSignS };
  // ======================= PARÇALAR (250 m'lik kareler; uzaktakiler gizlenir) =======================
  const CH = 250, chunks = new Map();
  W.chunks = chunks;
  const chunk = (x, z) => {
    const i = Math.floor(x / CH), j = Math.floor(z / CH), k = i + '_' + j; let c = chunks.get(k);
    if (!c) { c = { cx: (i + 0.5) * CH, cz: (j + 0.5) * CH, g: new THREE.Group(), gb: {}, trees: [], cyps: [] }; scene.add(c.g); chunks.set(k, c); }
    return c;
  };
  const gbOf = (x, z, n) => { const c = chunk(x, z); return c.gb[n] || (c.gb[n] = new GB()); };
  // yönlü kutu: merkez, u ekseni (ux,uz), yarı boylar
  const obox = (gb, cx, cz, ux, uz, hl, hd, y0, y1, col) => {
    const P = (a, b, y) => [cx + ux * a * hl - uz * b * hd, y, cz + uz * a * hl + ux * b * hd];
    const nx = -uz, nz = ux;
    gb.quadF(P(-1, 1, y0), P(1, 1, y0), P(1, 1, y1), P(-1, 1, y1), col, [nx, 0, nz]);
    gb.quadF(P(-1, -1, y0), P(1, -1, y0), P(1, -1, y1), P(-1, -1, y1), col, [-nx, 0, -nz]);
    gb.quadF(P(1, -1, y0), P(1, 1, y0), P(1, 1, y1), P(1, -1, y1), col, [ux, 0, uz]);
    gb.quadF(P(-1, -1, y0), P(-1, 1, y0), P(-1, 1, y1), P(-1, -1, y1), col, [-ux, 0, -uz]);
    gb.quadF(P(-1, -1, y1), P(1, -1, y1), P(1, 1, y1), P(-1, 1, y1), col, [0, 1, 0]);
  };
  const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if ((P[i + 1] > z) !== (P[j + 1] > z) && x < (P[j] - P[i]) * (z - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i]) c = !c; return c; };

  // ---------- yeşil alanlar (park, koru, mezarlık) ----------
  const greens = [], gh = new Hash(100);
  for (const [k, n, q] of MAPDATA.greens) {
    const P = q.map(v => v / 10); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < P.length; i += 2) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); z0 = Math.min(z0, P[i + 1]); z1 = Math.max(z1, P[i + 1]); }
    const o = { k, P, x0, x1, z0, z1 }; greens.push(o); gh.add(x0, z0, x1, z1, o);
  }
  W.greens = greens;
  const greenAt = (x, z) => { for (const g of gh.at(x, z)) if (x > g.x0 && x < g.x1 && z > g.z0 && z < g.z1 && inPoly(g.P, x, z)) return g; return null; };

  // ---------- zemin ----------
  {
    const T = W.terr, cG = new THREE.Color(0x5d7a36), cD = new THREE.Color(0x857f58), cU = new THREE.Color(0x8d8a80), tmp = new THREE.Color();
    const gt = cTex(256, 256, (x, w, h) => {
      noiseFill(x, w, h, '#e6e6e6', 0.35, 9000);
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},.06)`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 8 + Math.random() * 30, 0, 7); x.fill(); }
    });
    gt.dispose(); // eski doku: çizimi tohum sırası için duruyor
    const cGr = FREE(() => CV(512, 512, (x, w, h) => { grain(x, w, h, '#bdbdbd', 46); for (let i = 0; i < 15000; i++) { const px = Math.random() * w, py = Math.random() * h, v = U.randInt(120, 255); x.strokeStyle = `rgba(${v},${v},${v * 0.86 | 0},.5)`; x.lineWidth = U.rand(0.8, 1.8); x.beginPath(); x.moveTo(px, py); x.lineTo(px + U.rand(-5, 5), py - U.rand(4, 13)); x.stroke(); } blot(x, w, h, 26, 60, '40,44,20', 0.22); }));
    const mG = new THREE.MeshStandardMaterial({ vertexColors: true, map: TX(cGr, true), normalMap: normalOf(cGr, 1.1), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 1, envMapIntensity: 0.6 });
    mG.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE).replace('#include <map_fragment>', 'vec4 gA=mapTexelToLinear(texture2D(map,vUv*3.6)),gB=mapTexelToLinear(texture2D(map,vUv*.83));diffuseColor*=mix(gA,gB,.35)*1.75;float gm=n2(vUv*.55)*.6+n2(vUv*2.1)*.4;diffuseColor.rgb*=mix(vec3(.72,.86,.62),vec3(1.16,1.06,.86),gm);'); };
    const BL = 40; // kare başına hücre
    for (let bj = 0; bj < T.NZ - 1; bj += BL) for (let bi = 0; bi < T.NX - 1; bi += BL) {
      const ni = Math.min(BL, T.NX - 1 - bi), nj = Math.min(BL, T.NZ - 1 - bj), p = [], c = [], uv = [], ix = []; let any = false;
      for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) {
        const x = T.X0 + (bi + i) * T.CS, z = T.Z0 + (bj + j) * T.CS, h = T.HG[(bj + j) * T.NX + bi + i]; if (h > -5) any = true;
        p.push(x, h - 0.14, z); uv.push(x / 9, z / 9);
        const rd = W.rd(x, z), n = 0.5 + 0.5 * Math.sin(x * 0.031 + Math.sin(z * 0.023) * 2) * Math.cos(z * 0.027);
        if (greenAt(x, z)) tmp.copy(cG); else { tmp.copy(cD).lerp(cG, 0.35 + n * 0.6); if (rd < 420 && W.bldDist(x, z) < 7.9) tmp.lerp(cU, 0.65); }
        tmp.convertSRGBToLinear(); c.push(tmp.r, tmp.g, tmp.b);
      }
      if (!any) continue;
      for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) { const a = j * (ni + 1) + i, b = a + 1, d = a + ni + 1, e = d + 1; ix.push(a, d, b, b, d, e); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mG); m.receiveShadow = true; scene.add(m);
    }
  }

  // ---------- yollar ----------
  const sideCol = vcol(0xffffff), curbCol = vcol(0xd8d2c6), WHT = vcol(0xe9e9e3), YEL = vcol(0xf0c419);
  const RY = 0.03, SY = 0.17, MY = 0.055;
  // kenar boyunca istasyonlar: konum + yumuşatılmış normal
  const stations = (e, step) => {
    const n = Math.max(1, Math.ceil(e.L / step)), S = [];
    for (let i = 0; i <= n; i++) {
      const s = e.L * i / n, p = W.polyAt(e, s), a = W.polyAt(e, Math.max(0, s - 1)), b = W.polyAt(e, Math.min(e.L, s + 1));
      let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; S.push({ s, x: p.x, z: p.z, dx, dz });
    }
    return S;
  };
  const PT = (p, l, yo) => { const x = p.x - p.dz * l, z = p.z + p.dx * l; return [x, terrainH(x, z) + yo, z]; };
  const wuv = (a, b, c, d, k) => [a[0] / k, a[2] / k, b[0] / k, b[2] / k, c[0] / k, c[2] / k, d[0] / k, d[2] / k];
  const UP = [0, 1, 0];
  const band = (gb, p, q, l0, l1, yo, col, k) => { const a = PT(p, l0, yo), b = PT(p, l1, yo), c = PT(q, l1, yo), d = PT(q, l0, yo); gb.quadF(a, b, c, d, col, UP, k ? wuv(a, b, c, d, k) : null); };
  for (const e of W.edges) {
    const S = stations(e, 3), hw = e.hw, T0 = e.na.es.length > 2 ? Math.min(e.na.hs, e.L * 0.35) : 0, T1 = e.L - (e.nb.es.length > 2 ? Math.min(e.nb.hs, e.L * 0.35) : 0);
    for (let i = 0; i + 1 < S.length; i++) {
      const p = S[i], q = S[i + 1], mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, sm = (p.s + q.s) / 2;
      const gR = gbOf(mx, mz, 'road'), gM = gbOf(mx, mz, 'mark'), gS = gbOf(mx, mz, 'side'), gC = gbOf(mx, mz, 'curb');
      // enine 2 parça: arazinin yan eğimine otursun
      band(gR, p, q, -hw, 0, RY, WHITE, 9); band(gR, p, q, 0, hw, RY, WHITE, 9);
      const M = { x: mx, z: mz, dx: p.dx, dz: p.dz };
      // çizgiler
      if (sm > T0 && sm < T1 && e.c <= 4) {
        for (const sg of [-1, 1]) { const w = PT(M, sg * (hw - 0.2), 0); if (W.roadD(w[0], w[2], e) > 0.2) band(gM, p, q, sg > 0 ? hw - 0.32 : -hw + 0.2, sg > 0 ? hw - 0.2 : -hw + 0.32, MY, WHT); }
        if (!e.ow && e.c <= 3) { band(gM, p, q, -0.2, -0.08, MY, WHT); band(gM, p, q, 0.08, 0.2, MY, WHT); if (hw >= 6 && i % 3 === 0) for (const sg of [-1, 1]) band(gM, p, q, sg * hw * 0.52 - 0.06, sg * hw * 0.52 + 0.06, MY, WHT); }
        else if ((!e.ow || hw >= 3.3) && i % 3 === 0) band(gM, p, q, -0.07, 0.07, MY, WHT);
      }
      // kaldırımlar: başka yolun üstüne taşan parçalar çizilmez
      for (const sg of [-1, 1]) {
        if (!e.sw) continue;
        const a = PT(M, sg * (hw + 0.25), 0); if (W.roadD(a[0], a[2], e) < 0.1) continue;
        const a0 = PT(p, sg * (hw + 0.1), 0), a1 = PT(q, sg * (hw + 0.1), 0); if (W.roadD(a0[0], a0[2], e) < -0.9 || W.roadD(a1[0], a1[2], e) < -0.9) continue;
        let sw = e.sw; for (const f of [1, 0.7, 0.4]) { const b = PT(M, sg * (hw + e.sw * f), 0); sw = e.sw * f; if (W.roadD(b[0], b[2], e) > 0) break; }
        const l0 = sg > 0 ? hw : -hw - sw, l1 = sg > 0 ? hw + sw : -hw;
        band(gS, p, q, l0, l1, SY, sideCol, 1.25);
        const nx = -M.dz * sg, nz = M.dx * sg;
        gC.quadF(PT(p, sg * hw, RY - 0.05), PT(q, sg * hw, RY - 0.05), PT(q, sg * hw, SY), PT(p, sg * hw, SY), curbCol, [-nx, 0, -nz]);
        gC.quadF(PT(p, sg * (hw + sw), -0.3), PT(q, sg * (hw + sw), -0.3), PT(q, sg * (hw + sw), SY), PT(p, sg * (hw + sw), SY), curbCol, [nx, 0, nz]);
      }
    }
  }
  for (const n of W.nodes) {
    if (n.es.length < 2) {
      // kopan sokak ucu: yol çalışması bariyeri
      if (n.cut) { const l = n.out[0] || n.inn[0], p = l.from === n ? l.at(0.5) : l.at(l.L - 0.5), gb = gbOf(n.x, n.z, 'plain'), h = terrainH(p.x, p.z), hw = l.hw; for (let k = -1; k <= 1; k++) { const bx = p.x - p.dz * k * hw * 0.66, bz = p.z + p.dx * k * hw * 0.66; obox(gb, bx, bz, -p.dz, p.dx, hw * 0.31, 0.22, h - 0.2, h + 0.85, vcol(k ? 0xe8e4da : 0xd0452a)); } W.addPoly([{ x: p.x + p.dz * hw, z: p.z - p.dx * hw }, { x: p.x - p.dz * hw, z: p.z + p.dx * hw }], true); }
      continue;
    }
    let r = 0; for (const e of n.es) r = Math.max(r, e.hw); if (n.es.length > 2) r *= 1.04;
    const gb = gbOf(n.x, n.z, 'road'), c = [n.x, terrainH(n.x, n.z) + RY, n.z];
    for (let k = 0; k < 12; k++) { const P = [0, 1].map(o => { const a = (k + o) / 12 * 6.2832, x = n.x + Math.cos(a) * r, z = n.z + Math.sin(a) * r; return [x, terrainH(x, z) + RY, z]; }); gb.quadF(c, P[0], P[1], P[1], WHITE, UP, wuv(c, P[0], P[1], P[1], 9)); }
  }
  // yaya geçitleri + dur çizgisi (ışıklı girişler)
  for (const C of W.lit) for (const l of C.appr) {
    const p = l.at(l.L - 2.2), p2 = l.at(l.L - 4.6), gb = gbOf(p.x, p.z, 'mark'), l0 = l.ow ? -l.hw : 0;
    for (let a = -l.hw + 0.5; a < l.hw - 0.5; a += 1) { const u = { x: p.x - p.dx * 1.3, z: p.z - p.dz * 1.3, dx: p.dx, dz: p.dz }, v = { x: p.x + p.dx * 1.3, z: p.z + p.dz * 1.3, dx: p.dx, dz: p.dz }; band(gb, u, v, a, a + 0.5, MY + 0.005, WHT); }
    const u = { x: p2.x - p2.dx * 0.2, z: p2.z - p2.dz * 0.2, dx: p2.dx, dz: p2.dz }, v = { x: p2.x + p2.dx * 0.2, z: p2.z + p2.dz * 0.2, dx: p2.dx, dz: p2.dz }; band(gb, u, v, l0 + 0.3, l.hw - 0.3, MY + 0.005, WHT);
  }

  // ---------- otoyol ve bağlantıları (O-1, Şile Otoyolu): hattın üstünden viyadükle geçer ----------
  W.decoPaths = [];
  {
    const ways = RG.deco.map(w => ({ w, hw: w.link ? 3 : w.c === 0 ? 6.4 : 4.6 }));
    const need = [], all = [];
    for (const o of ways) {
      const L = { pts: null }; W.setPts(L, W.roundPts(o.w.ix.map(i => RG.N[i]))); o.S = [];
      const n = Math.max(1, Math.ceil(L.L / 8)); for (let i = 0; i <= n; i++) { const p = W.polyAt(L, L.L * i / n); o.S.push(p); if (W.roadD(p.x, p.z) < o.hw + 1.5) need.push(p); }
    }
    const nh = new Hash(160); for (const p of need) nh.add(p.x - 150, p.z - 150, p.x + 150, p.z + 150, p);
    const lift = (x, z) => { let m = 0; for (const p of nh.at(x, z)) m = Math.max(m, 7.8 - Math.max(0, Math.hypot(p.x - x, p.z - z) - 14) * 0.06); return m; };
    for (const o of ways) {
      const S = o.S; for (const p of S) { const t = terrainH(p.x, p.z); p.sea = t < 1; p.lf = lift(p.x, p.z); p.y = Math.max(t, 2) + 0.05 + p.lf; }
      for (let i = 0; i + 1 < S.length; i++) {
        const p = S[i], q = S[i + 1]; if (W.rd(p.x, p.z) > 900 || p.sea || q.sea) continue;
        const hw = o.hw, P = (r, l, y) => [r.x - r.dz * l, r.y + y, r.z + r.dx * l], gR = gbOf(p.x, p.z, 'road'), gP = gbOf(p.x, p.z, 'plain'), gM = gbOf(p.x, p.z, 'mark');
        const a = P(p, -hw, 0), b = P(p, hw, 0), c = P(q, hw, 0), d = P(q, -hw, 0); gR.quadF(a, b, c, d, WHITE, UP, wuv(a, b, c, d, 9));
        if (!o.w.link && i % 2 === 0) gM.quadF(P(p, -0.08, 0.03), P(p, 0.08, 0.03), P(q, 0.08, 0.03), P(q, -0.08, 0.03), WHT, UP);
        for (const sg of [-1, 1]) {
          const nx = -p.dz * sg, nz = p.dx * sg, ht = p.lf > 0.5 ? 0.95 : 0.7, lo = p.lf > 0.5 ? -1.3 : -0.4, wc = vcol(0xc2bdb0);
          if (p.lf <= 0.5 && ways.some(x => x !== o && x.S.some(s => Math.abs(s.x - (p.x + nx * hw)) < 6 && Math.abs(s.z - (p.z + nz * hw)) < 6))) continue;
          gP.quadF(P(p, sg * hw, lo), P(q, sg * hw, lo), P(q, sg * hw, ht), P(p, sg * hw, ht), wc, [-nx, 0, -nz]);
          gP.quadF(P(p, sg * (hw + 0.35), lo), P(q, sg * (hw + 0.35), lo), P(q, sg * (hw + 0.35), ht), P(p, sg * (hw + 0.35), ht), wc, [nx, 0, nz]);
          gP.quadF(P(p, sg * hw, ht), P(q, sg * hw, ht), P(q, sg * (hw + 0.35), ht), P(p, sg * (hw + 0.35), ht), wc, UP);
          if (p.lf < 3.6) W.addPoly([{ x: p.x + nx * hw, z: p.z + nz * hw }, { x: q.x + nx * hw, z: q.z + nz * hw }], true);
        }
        if (p.lf > 0.5) {
          gP.quadF(P(p, -hw, -1.3), P(p, hw, -1.3), P(q, hw, -1.3), P(q, -hw, -1.3), vcol(0x9a968e), [0, -1, 0]);
          if (p.lf > 3 && i % 4 === 0 && W.roadD(p.x, p.z) > 1.6) { const g = terrainH(p.x, p.z); obox(gP, p.x, p.z, p.dx, p.dz, 0.9, hw * 0.45, g - 1, p.y - 1.3, vcol(0xb9b4a8)); const n2 = { x: -p.dz, z: p.dx }, w2 = hw * 0.45; W.addPoly([{ x: p.x + p.dx + n2.x * w2, z: p.z + p.dz + n2.z * w2 }, { x: p.x - p.dx + n2.x * w2, z: p.z - p.dz + n2.z * w2 }, { x: p.x - p.dx - n2.x * w2, z: p.z - p.dz - n2.z * w2 }, { x: p.x + p.dx - n2.x * w2, z: p.z + p.dz - n2.z * w2 }]); }
        }
      }
    }
    // otoyol trafiği için kesintisiz zincirler
    const byStart = new Map(); for (const o of ways) if (!o.w.link) { const k = o.w.ix[0]; if (!byStart.has(k)) byStart.set(k, []); byStart.get(k).push(o); }
    const ends = new Set(ways.filter(o => !o.w.link).map(o => o.w.ix[o.w.ix.length - 1]));
    for (const o of ways) {
      if (o.w.link || ends.has(o.w.ix[0])) continue;
      let pts = [], c = o, g = 0; const us = new Set(); while (c && !us.has(c) && g++ < 60) { us.add(c); pts = pts.concat(pts.length ? c.S.slice(1) : c.S); const nx = byStart.get(c.w.ix[c.w.ix.length - 1]); c = nx && nx[0]; }
      pts = pts.filter(p => !p.sea && W.rd(p.x, p.z) < 880); if (pts.length < 20) continue;
      const D = { pts, cum: [0], L: 0, hw: o.hw }; let ok = true; for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z); if (d > 60) ok = false; D.L += d; D.cum.push(D.L); }
      if (ok && D.L > 250) W.decoPaths.push(D);
    }
  }

  // ---------- binalar: gerçek taban izleri ----------
  const PAL = [0xe9dfc8, 0xf1e4c4, 0xe8cfc0, 0xd9d6cf, 0xf0ead8, 0xe2c9a6, 0xc9d6dc, 0xf3d9b1, 0xd7c3b0, 0xeeeeea, 0xdcd0b8, 0xe6b89c, 0xcfd9c4, 0xf2cfc2];
  const WOOD = [0xd9a441, 0xa8493a, 0x9cb48a, 0x8fb2c9, 0xe8d29a, 0xc77d52, 0xb7a9cf, 0xf1e4c4];
  const AWN = [0xc0392b, 0x1e7a46, 0x1f5fa8, 0xe67e22, 0x8e44ad, 0x16a085, 0xd4ac0d, 0x8b1e1e], ROOF = [0xb5532f, 0xa84a2a, 0xc0643c, 0x9c4a30], SIGNC = [0xffffff, 0xffd23f, 0xe74c3c, 0x2e86de, 0x27ae60, 0x222222];
  const mosques = [];
  for (const b of W.blds) {
    const P = b.pts, hs = P.map(p => terrainH(p.x, p.z)), lo = Math.min(...hs), hi = Math.max(...hs);
    W.addPoly(P);
    if (b.kd === 1 && b.A > 60) { mosques.push(b); continue; }
    const old = b.cx < 1150, near = b.rd < 170;
    let fl = b.lv || (b.A < 60 ? U.randInt(1, 2) : b.kd === 3 ? U.randInt(3, 4) : b.A > 1600 ? U.randInt(2, 5) : old ? U.randInt(2, 5) : b.cx < 3000 ? U.randInt(3, 6) : b.cx > 5300 ? U.randInt(4, 7) : U.randInt(2, 5));
    if (!b.lv && b.A > 350 && b.A < 900 && Math.random() < 0.12 && !old) fl = U.randInt(9, 15);
    fl = Math.min(fl, 30);
    const top = hi + 0.3 + fl * 3 + (hi - lo) * -0.35, gy = lo + 0.1;
    const wooden = old && fl <= 3 && b.A < 190 && Math.random() < 0.45, glass = b.kd === 2 && b.A > 500 && fl >= 4 && Math.random() < 0.6;
    const col = glass ? vcol(U.pick([0xffffff, 0xd8f0ff, 0xd0ffe8])) : wooden ? vcol(U.pick(WOOD), 0.05) : vcol(U.pick(PAL), 0.06);
    const gW = gbOf(b.cx, b.cz, glass ? 'glass' : 'wall'), gR = gbOf(b.cx, b.cz, 'roof'), gP = gbOf(b.cx, b.cz, 'plain');
    const cells = glass ? 4 : 8, ut = cells * (glass ? 3.4 : 3), vo = U.randInt(0, 7) / cells, dark = [col[0] * 0.45, col[1] * 0.45, col[2] * 0.48], mid = [col[0] * 0.85, col[1] * 0.85, col[2] * 0.87], tc = [Math.min(1, col[0] * 1.06), Math.min(1, col[1] * 1.06), Math.min(1, col[2] * 1.06)];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], c = P[(i + 1) % P.length], len = Math.hypot(c.x - a.x, c.z - a.z); if (len < 0.3) continue;
      // saat yönü (z güneye): dışa normal
      const dx = (c.x - a.x) / len, dz = (c.z - a.z) / len, nx = dz, nz = -dx, want = [nx, 0, nz];
      const ga = hs[i], gc = hs[(i + 1) % P.length], v = (y) => (y - top) / ut + vo, ub = U.randInt(0, 7) / cells, u0 = ub + (Math.round(len / 3.2) || len / 3.2) / cells;
      const wall = (y0a, y0c, y1a, y1c, c0, c1) => {
        const q = [[a.x, y0a, a.z], [c.x, y0c, c.z], [c.x, y1c, c.z], [a.x, y1a, a.z]], uv = [ub, v(y0a), u0, v(y0c), u0, v(y1c), ub, v(y1a)];
        const ex = q[1][0] - q[0][0], ez = q[1][2] - q[0][2]; // normal = kenar x yukarı
        if (-ez * nx + ex * nz > 0) gW.quadC(q[0], q[1], q[2], q[3], [c0, c0, c1, c1], uv); else gW.quadC(q[1], q[0], q[3], q[2], [c0, c0, c1, c1], [u0, v(y0c), ub, v(y0a), ub, v(y1a), u0, v(y1c)]);
      };
      const ma = Math.min(top, ga + 2.6), mc = Math.min(top, gc + 2.6);
      wall(ga - 0.6, gc - 0.6, ma, mc, dark, mid); wall(ma, mc, top, top, mid, tc);
      if (!near || len < 4.5) continue;
      // yola bakan cephe: dükkân, tente, balkon
      const mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2, nr = W.nearRoad(mx + nx * 2, mz + nz * 2); if (nr.d > 6) continue;
      const main = nr.e && nr.e.c <= 4, g = Math.max(ga, gc), W2 = (t, y, o) => [mx + dx * t * (len / 2) + nx * o, y, mz + dz * t * (len / 2) + nz * o];
      const shop = fl >= 2 && !wooden && Math.random() < (main ? 0.85 : 0.22) && Math.abs(ga - gc) < 1.6;
      if (shop) {
        const n = Math.max(1, Math.round(len / 7));
        for (let k = 0; k < n; k++) {
          const t0 = -1 + 2 * k / n + 0.05, t1 = -1 + 2 * (k + 1) / n - 0.05;
          const gV = gbOf(b.cx, b.cz, 'shop'), gT = gbOf(b.cx, b.cz, 'sign'), sk = U.randInt(0, 7), su = (sk % 4) / 4, sv = 1 - (sk >> 2) / 2, rp = Math.max(1, Math.round(len / n / 5)), tk = U.randInt(0, 31), tu = (tk % 2) / 2, tv = 1 - (tk >> 1) / 16;
          for (let z = 0; z < rp; z++) { const a0 = t0 + (t1 - t0) * z / rp, a1 = t0 + (t1 - t0) * (z + 1) / rp; gV.quadF(W2(a0, g - 0.3, 0.05), W2(a1, g - 0.3, 0.05), W2(a1, g + 2.5, 0.05), W2(a0, g + 2.5, 0.05), WHITE, want, [su + 0.25, sv - 0.5, su, sv - 0.5, su, sv, su + 0.25, sv]); }
          { const tm = (t0 + t1) / 2, hw = Math.min((t1 - t0) / 2, 5.6 / len), y0 = g + 2.58, y1 = g + 3.28; gP.quadF(W2(t0, y0, 0.1), W2(t1, y0, 0.1), W2(t1, y1, 0.1), W2(t0, y1, 0.1), vcol(0x24282c), want); gT.quadF(W2(tm - hw, y0, 0.13), W2(tm + hw, y0, 0.13), W2(tm + hw, y1, 0.13), W2(tm - hw, y1, 0.13), WHITE, want, [tu + 0.5, tv - 0.0625, tu, tv - 0.0625, tu, tv, tu + 0.5, tv]); }
          if (Math.random() < 0.6) { const ac = vcol(U.pick(AWN)); gP.quadF(W2(t0, g + 2.6, 0.06), W2(t1, g + 2.6, 0.06), W2(t1, g + 2.3, 1.15), W2(t0, g + 2.3, 1.15), ac, [nx * 0.3, 1, nz * 0.3]); gP.quadF(W2(t0, g + 2.6, 0.06), W2(t1, g + 2.6, 0.06), W2(t1, g + 2.3, 1.15), W2(t0, g + 2.3, 1.15), [ac[0] * 0.5, ac[1] * 0.5, ac[2] * 0.5], [-nx * 0.3, -1, -nz * 0.3]); }
        }
      }
      if (wooden && len > 5 && W.roadD(mx + nx * 1, mz + nz * 1) > 0.15) { // cumba
        const cc = [col[0] * 0.88, col[1] * 0.88, col[2] * 0.9], y0 = g + 2.9, y1 = top - 0.2; if (y1 - y0 > 2) { obox(gP, mx + nx * 0.4, mz + nz * 0.4, dx, dz, len * 0.28, 0.45, y0, y1, cc); for (const t of [-0.16, 0.16]) gP.quadF(W2(t - 0.1, y0 + 0.9, 0.87), W2(t + 0.1, y0 + 0.9, 0.87), W2(t + 0.1, y0 + 2.2, 0.87), W2(t - 0.1, y0 + 2.2, 0.87), vcol(0x2a3844), want); }
      } else if (!glass && !wooden && fl >= 3 && len > 6 && b.rd < 110 && (b.bal === undefined ? (b.bal = Math.random() < 0.5) : b.bal)) {
        const slab = vcol(0xe4e0d8), rail = vcol(U.pick([0x3b4148, 0x6b7178, 0xd9d9d4]), 0.04);
        for (let f = 1; f < fl; f++) { const y = top - f * 3 + 0.1; if (y < g + 3.2) break; const r = [W2(-0.62, 0, 0.5), W2(0.62, 0, 0.5)], bx = (r[0][0] + r[1][0]) / 2, bz = (r[0][2] + r[1][2]) / 2; obox(gP, bx, bz, dx, dz, len * 0.31, 0.5, y - 0.15, y, slab); obox(gP, bx + nx * 0.47, bz + nz * 0.47, dx, dz, len * 0.31, 0.03, y, y + 0.95, rail); }
      }
    }
    // çatı
    const shp = P.map(p => new THREE.Vector2(p.x, p.z)), q4 = P.length === 4;
    if (q4 && !glass && fl < 8 && b.A < 700 && (wooden || Math.random() < 0.62)) {
      // kırma kiremit çatı
      const l0 = Math.hypot(P[1].x - P[0].x, P[1].z - P[0].z), l1 = Math.hypot(P[2].x - P[1].x, P[2].z - P[1].z), o = l0 >= l1 ? 0 : 1, R = [P[o], P[o + 1], P[(o + 2) % 4], P[(o + 3) % 4]], ll = Math.max(l0, l1), sh = Math.min(l0, l1), rc = vcol(U.pick(ROOF), 0.05), rh = sh * 0.24, f = U.clamp(sh / 2 / ll, 0, 0.5);
      const m0 = { x: (R[0].x + R[3].x) / 2, z: (R[0].z + R[3].z) / 2 }, m1 = { x: (R[1].x + R[2].x) / 2, z: (R[1].z + R[2].z) / 2 };
      const r0 = [m0.x + (m1.x - m0.x) * f, top + rh, m0.z + (m1.z - m0.z) * f], r1 = [m1.x + (m0.x - m1.x) * f, top + rh, m1.z + (m0.z - m1.z) * f];
      const ex = (p) => { const X = p.x - b.cx, Z = p.z - b.cz, l = Math.hypot(X, Z) || 1; return [p.x + X / l * 0.4, top - 0.05, p.z + Z / l * 0.4]; }, E = R.map(ex);
      { const gK = gbOf(b.cx, b.cz, 'tile'), Q = (a, c, d, e) => { const ux = c[0] - a[0], uz = c[2] - a[2], l = Math.hypot(ux, uz) || 1, X = ux / l, Z = uz / l, f = (p) => [((p[0] - a[0]) * X + (p[2] - a[2]) * Z) / 2.2, Math.hypot((p[0] - a[0]) * Z - (p[2] - a[2]) * X, p[1] - a[1]) / 2.2]; gK.quadF(a, c, d, e, rc, UP, [...f(a), ...f(c), ...f(d), ...f(e)]); }; Q(E[0], E[1], r1, r0); Q(E[2], E[3], r0, r1); Q(E[3], E[0], r0, r0); Q(E[1], E[2], r1, r1); }
      if (Math.random() < 0.6) obox(gR, b.cx + U.rand(-2, 2), b.cz + U.rand(-1, 1), 1, 0, 0.3, 0.3, top, top + rh + 0.9, vcol(0x9c4a30, 0.05));
    } else {
      const tri = THREE.ShapeUtils.triangulateShape(shp, []), rc = vcol(U.pick([0xc9c3b6, 0xb5b0a6, 0xa9a49b, 0x9a5a44]), 0.05);
      for (const [i, j, k] of tri) { const A = [P[i].x, top, P[i].z], B = [P[j].x, top, P[j].z], C = [P[k].x, top, P[k].z]; gR.quadF(A, B, C, C, rc, UP); }
      if (near) { const pc = vcol(0xd8d2c4, 0.04); for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; gR.quadF([a.x, top, a.z], [c.x, top, c.z], [c.x, top + 0.6, c.z], [a.x, top + 0.6, a.z], pc, [c.z - a.z, 0, a.x - c.x]); gR.quadF([a.x, top, a.z], [c.x, top, c.z], [c.x, top + 0.6, c.z], [a.x, top + 0.6, a.z], pc, [a.z - c.z, 0, c.x - a.x]); } }
      if (b.A > 90 && W.bldDist(b.cx, b.cz) < -2.5) { obox(gR, b.cx, b.cz, 1, 0, 1.3, 1, top, top + 2.2, vcol(0xbdb7aa)); if (near) { obox(gR, b.cx + 2, b.cz + 0.5, 1, 0, 0.6, 0.45, top, top + 1.2, vcol(U.pick([0xe8e8e8, 0x5d7fa6, 0xd9c27a]))); } }
    }
  }

  // ---------- camiler (gerçek yerlerinde) ----------
  for (const b of mosques) { const s = U.clamp(Math.sqrt(b.A) / 25, 0.32, 1.25); mosque(scene, b.cx, b.cz, s, b.A > 500 ? 2 : 1, Math.min(...b.pts.map(p => terrainH(p.x, p.z)))); }
  if (CITY.ist) { // Büyük Çamlıca Camii
    const hx = 4645, hz = -915; mosque(scene, hx, hz, 2.6, 6, terrainH(hx, hz)); const q = 30; W.addPoly([{ x: hx - q, z: hz - q }, { x: hx + q, z: hz - q }, { x: hx + q, z: hz + q }, { x: hx - q, z: hz + q }]);
  }

  // ---------- ağaçlar ----------
  const tree = (x, z, cy) => { const c = chunk(x, z); (cy ? c.cyps : c.trees).push([x, z]); if (W.rd(x, z) < 260) W.addCircle(x, z, 0.35); };
  {
    const R0 = [];
    for (const { R } of W.routes) { for (let s = 14; s < R.total - 10; s += 17) { const p = W.polyAt(R, s), e = R.segE[p.k]; if (!e.av || e.sw < 2) continue; if (R.stops.some(o => s > o.s - 22 && s < o.s + 10)) continue; for (const sg of [1, -1]) R0.push([p.x - p.dz * sg * (e.hw + 1.5), p.z + p.dx * sg * (e.hw + 1.5)]); } }
    const th = new Hash(12);
    const ok = (x, z, m) => { for (const t of th.at(x, z)) if (Math.hypot(t[0] - x, t[1] - z) < m) return false; return true; };
    const put = (x, z, cy, m) => { if (!ok(x, z, m)) return; th.add(x - 8, z - 8, x + 8, z + 8, [x, z]); tree(x, z, cy); };
    for (const [x, z] of R0) if (W.free(x, z, 0.6, 1.1) && Math.random() < 0.8) put(x, z, false, 7);
    for (const g of greens) for (let x = g.x0; x < g.x1; x += 11) for (let z = g.z0; z < g.z1; z += 11) {
      const px = x + U.rand(-4, 4), pz = z + U.rand(-4, 4), rd = W.rd(px, pz); if (rd > 620 || Math.random() > (g.k === 0 ? 0.5 : 0.75) * (rd > 350 ? 0.5 : 1)) continue;
      if (!inPoly(g.P, px, pz) || !W.free(px, pz, 1, 1.5) || terrainH(px, pz) < 1.5) continue;
      put(px, pz, g.k === 2 ? Math.random() < 0.7 : Math.random() < (px > 4000 ? 0.3 : 0.12), 5);
    }
    // bahçe ağaçları: binaların arası
    for (const b of W.blds) { if (b.rd > 260 || Math.random() > 0.55) continue; for (let k = 0; k < 3; k++) { const a = Math.random() * 6.28, r = Math.sqrt(b.A) * 0.6 + U.rand(1.5, 7), x = b.cx + Math.cos(a) * r, z = b.cz + Math.sin(a) * r; if (W.free(x, z, 2.8, 1.6)) { put(x, z, false, 5); break; } } }
    // hat çevresindeki boş arsalar: seyrek ağaç
    { const sn = new Hash(13); for (const { R } of W.routes) { for (let s = 10; s < R.total; s += 13) { const p = W.polyAt(R, s); for (const sg of [1, -1]) for (const o of [13, 24, 37, 52, 70]) { if (Math.random() > 0.5) continue; const l = sg * (o + U.rand(-4, 4)), x = p.x - p.dz * l, z = p.z + p.dx * l; if (W.free(x, z, 3, 4) && terrainH(x, z) > 2 && W.coastD(x, z) > 12) put(x, z, Math.random() < 0.08, 7); } } } }
    // Çamlıca tepesi
    if (CITY.ist) for (let k = 0; k < 900; k++) { const x = 4500 + U.rand(-420, 420), z = -420 + U.rand(-520, 480); if (terrainH(x, z) > 185 && W.rd(x, z) < 700 && W.free(x, z, 2, 3) && Math.hypot(x - 4645, z + 915) > 75) put(x, z, Math.random() < 0.35, 6); }
  }
  {
    // yaprak kümesi dokusu (altta gövde kabuğu şeridi)
    const cLeaf = CV(1024, 1024, (x, w, h) => {
      x.clearRect(0, 0, w, h); x.fillStyle = '#8a7a6c'; x.fillRect(0, h - 96, w, 96); for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '30,24,20' : '190,175,160'},.35)`; x.fillRect(Math.random() * w, h - 96 + Math.random() * 96, 3, 40); }
      for (let i = 0; i < 5200; i++) { const a = Math.random() * 6.283, r = Math.pow(Math.random(), 0.6) * 385 * (0.9 + 0.07 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 13)), px = 512 + Math.cos(a) * r, py = 400 + Math.sin(a) * r * 0.96, l = i / 5200, v = 120 + l * 95 + U.rand(-22, 22); x.save(); x.translate(px, py); x.rotate(Math.random() * 6.28); x.fillStyle = `rgb(${v * 0.96 | 0},${v | 0},${v * 0.8 | 0})`; x.beginPath(); x.ellipse(0, 0, U.rand(8, 15), U.rand(4, 7), 0, 0, 6.3); x.fill(); x.restore(); }
    });
    const tLeaf = TX(cLeaf, true), V3 = THREE.Vector3; tLeaf.wrapS = tLeaf.wrapT = THREE.ClampToEdgeWrapping;
    const foliage = (n, cx, cy, rx, ry, size, th, tr, seed) => {
      const P = [], N = [], UV = [], C = [], rnd = (() => { let a = seed; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
      const tri = (a, b, c, na, nb, nc, ua, ub, uc, ca, cb, cc) => { P.push(...a, ...b, ...c); N.push(...na, ...nb, ...nc); UV.push(...ua, ...ub, ...uc); C.push(...ca, ...cb, ...cc); };
      for (let k = 0; k < 6; k++) { const a0 = k / 6 * 6.283, a1 = (k + 1) / 6 * 6.283, q = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r], n = (a) => [Math.cos(a), 0, Math.sin(a)], bc = [0.95, 0.46, 1.5], u0 = k / 6, u1 = (k + 1) / 6; tri(q(a0, tr, -0.3), q(a1, tr * 0.6, th), q(a1, tr, -0.3), n(a0), n(a1), n(a1), [u0, 0.01], [u1, 0.08], [u1, 0.01], bc, bc, bc); tri(q(a0, tr, -0.3), q(a0, tr * 0.6, th), q(a1, tr * 0.6, th), n(a0), n(a0), n(a1), [u0, 0.01], [u0, 0.08], [u1, 0.08], bc, bc, bc); }
      for (let i = 0; i < n; i++) {
        const u = rnd() * 2 - 1, a = i * 2.39996, r = Math.sqrt(1 - u * u) * (0.45 + 0.4 * rnd()), p = new V3(cx + Math.cos(a) * r * rx, cy + u * ry * 0.8, Math.sin(a) * r * rx), nn = new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), t = new V3().crossVectors(nn, new V3(0.3, 1, 0.2)).normalize(), b = new V3().crossVectors(nn, t), s = size * (0.8 + 0.45 * rnd());
        const K = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, f]) => { const v = p.clone().addScaledVector(t, e * s / 2).addScaledVector(b, f * s / 2), m = new V3((v.x - cx) / rx, (v.y - cy) / ry + 0.35, v.z / rx).normalize(), d = U.clamp(0.62 + 0.34 * (v.y - cy) / ry + 0.16 * Math.hypot(v.x - cx, v.z) / rx, 0.3, 1.15); return { p: [v.x, v.y, v.z], n: [m.x, m.y, m.z], u: [(e + 1) / 2, 0.2 + (f + 1) / 2 * 0.8], c: [d, d, d] }; });
        for (const [x0, y0, z0] of [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]]) { const A = K[x0], B = K[y0], D = K[z0]; tri(A.p, B.p, D.p, A.n, B.n, D.n, A.u, B.u, D.u, A.c, B.c, D.c); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
    };
    const crownGeo = PHONE ? foliage(24, 0, 3.95, 2.0, 1.75, 2.15, 3.3, 0.17, 77) : foliage(58, 0, 3.95, 2.15, 1.85, 1.4, 3.3, 0.17, 77), cypGeo = foliage(20, 0, 4.3, 0.8, 4.4, 1.5, 2, 0.13, 991);
    const mT = new THREE.MeshStandardMaterial({ map: tLeaf, alphaTest: 0.4, roughness: 0.9, vertexColors: true }), mTD = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tLeaf, alphaTest: 0.4 });
    W.wind = { value: 0 };
    mT.onBeforeCompile = (sh) => { sh.uniforms.wT = W.wind; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float wT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat wp=wT*1.3+instanceMatrix[3].x*.31+instanceMatrix[3].z*.17;float wa=max(0.,position.y-1.5)*.016;transformed.x+=sin(wp)*wa+sin(wp*2.7+position.y*2.)*wa*.35;transformed.z+=cos(wp*.83)*wa;\n#endif'); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif(vUv.y>.12){vec3 fn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));diffuseColor.a*=smoothstep(.1,.36,abs(dot(fn,normalize(vViewPosition))));}'); };
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0);
    W.treeN = 0;
    for (const ch of chunks.values()) for (const [L, geo, cy] of [[ch.trees, crownGeo, 0], [ch.cyps, cypGeo, 1]]) {
      if (!L.length) continue; W.treeN += L.length;
      const g = geo.clone(), h0 = terrainH(ch.cx, ch.cz); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(ch.cx, h0 + 5, ch.cz), CH * 0.75 + 30);
      const im = new THREE.InstancedMesh(g, mT, L.length);
      L.forEach(([x, z], i) => { const s = cy ? U.rand(0.8, 1.2) : U.rand(0.72, 1.15); p.set(x, terrainH(x, z) - 0.05, z); sc.set(s * U.rand(0.9, 1.12), s * U.rand(0.95, 1.2), s * U.rand(0.9, 1.12)); q.setFromAxisAngle(Y, Math.random() * 6); m4.compose(p, q, sc); im.setMatrixAt(i, m4); if (cy) c.setHSL(U.rand(0.28, 0.35), U.rand(0.2, 0.32), U.rand(0.26, 0.33)); else c.setHSL(U.rand(0.2, 0.28), U.rand(0.26, 0.4), U.rand(0.36, 0.46)); c.convertSRGBToLinear(); im.setColorAt(i, c); });
      im.castShadow = im.receiveShadow = true; im.customDepthMaterial = mTD; ch.g.add(im);
    }
  }

  // ---------- hat boyu: lambalar, bank, çöp kutusu, simitçi ----------
  {
    const pc = vcol(0x5d656d), hc = vcol(0x2a2e33), wood = vcol(0x8a5a35), iron = vcol(0x2f3438), seen = new Hash(20);
    for (const { R } of W.routes) {
      for (let s = 18, n = 0; s < R.total - 8; s += 15, n++) {
        const p = W.polyAt(R, s), e = R.segE[p.k], sg = !e.ow && n % 4 === 0 ? -1 : 1, l = e.hw + Math.min(0.75, e.sw * 0.45 + 0.1), x = p.x - p.dz * sg * l, z = p.z + p.dx * sg * l;
        if (!W.free(x, z, 0.12, 0.3) || R.stops.some(o => Math.abs(o.s - s) < 9)) continue;
        const h = terrainH(x, z) + (e.sw ? SY : 0), ix = p.dz * sg, iz = -p.dx * sg, gb = gbOf(x, z, 'metal');
        if (n % 2 === 0) {
          if (seen.at(x, z).some(q => Math.hypot(q[0] - x, q[1] - z) < 14)) continue; seen.add(x - 14, z - 14, x + 14, z + 14, [x, z]);
          const H = e.av ? 8 : 6, r = e.av ? 1.9 : 1.2;
          obox(gb, x, z, ix, iz, 0.09, 0.09, h - 0.2, h + H, pc); obox(gb, x + ix * r / 2, z + iz * r / 2, ix, iz, r / 2, 0.05, h + H - 0.12, h + H, pc); obox(gb, x + ix * r, z + iz * r, ix, iz, 0.36, 0.16, h + H - 0.2, h + H - 0.06, hc); obox(gbOf(x, z, 'lamp'), x + ix * r, z + iz * r, ix, iz, 0.28, 0.12, h + H - 0.25, h + H - 0.2, WHITE); W.addCircle(x, z, 0.2);
          { const gp = gbOf(x, z, 'pool'), R1 = e.av ? 9 : 7, cx = x + ix * (r + 1), cz = z + iz * (r + 1), G = (a, b) => { const X = cx + (a - 0.5) * 2 * R1, Z = cz + (b - 0.5) * 2 * R1; return [X, terrainH(X, Z) + 0.1, Z]; }; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const a0 = a / 4, a1 = a0 + 0.25, b0 = b / 4, b1 = b0 + 0.25; gp.quadF(G(a0, b0), G(a1, b0), G(a1, b1), G(a0, b1), WHITE, UP, [a0, b0, a1, b0, a1, b1, a0, b1]); } }
        } else if (e.av && e.sw > 2) {
          const bx = p.x - p.dz * sg * (e.hw + 1.7), bz = p.z + p.dx * sg * (e.hw + 1.7), g2 = gbOf(bx, bz, 'plain'); if (!W.free(bx, bz, 1, 0.6) || seen.at(bx, bz).some(q => Math.hypot(q[0] - bx, q[1] - bz) < 4)) continue;
          const ro = Math.random(), hh = terrainH(bx, bz) + SY;
          if (ro < 0.3) { obox(g2, bx, bz, p.dx, p.dz, 0.9, 0.22, hh + 0.42, hh + 0.48, wood); obox(g2, bx - ix * 0.22, bz - iz * 0.22, p.dx, p.dz, 0.9, 0.03, hh + 0.48, hh + 0.9, wood); for (const t of [-0.75, 0.75]) obox(g2, bx + p.dx * t, bz + p.dz * t, p.dx, p.dz, 0.05, 0.18, hh, hh + 0.42, iron); W.addCircle(bx, bz, 0.5); }
          else if (ro < 0.55) { obox(g2, bx, bz, p.dx, p.dz, 0.25, 0.25, hh, hh + 0.9, vcol(U.pick([0x2e6b3a, 0x2f3438, 0xe67e22]))); W.addCircle(bx, bz, 0.3); }
          else if (ro < 0.65) { obox(g2, bx, bz, p.dx, p.dz, 0.6, 0.4, hh + 0.5, hh + 1.3, vcol(0xc0392b)); obox(g2, bx, bz, p.dx, p.dz, 0.55, 0.35, hh + 1.3, hh + 1.6, vcol(0xf6e6c0)); obox(g2, bx, bz, p.dx, p.dz, 0.04, 0.04, hh, hh + 2.1, iron); obox(g2, bx, bz, p.dx, p.dz, 0.7, 0.5, hh + 2.1, hh + 2.16, vcol(0xf2f0ea)); W.addCircle(bx, bz, 0.6); }
        }
      }
    }
  }
  // sahil korkuluğu
  for (const [ax, az, bx, bz] of W.coastSeg) {
    const L = Math.hypot(bx - ax, bz - az); if (L < 1 || W.rd((ax + bx) / 2, (az + bz) / 2) > 900 || (ax < -700 && az < -300) || W.coastD(ax, az) > 1) continue;
    W.addPoly([{ x: ax, z: az }, { x: bx, z: bz }], true);
    const n = Math.ceil(L / 4), dx = (bx - ax) / L, dz = (bz - az) / L; if (ax + az * 0.5 < -1500) continue;
    for (let k = 0; k < n; k++) { const x = ax + dx * L * (k + 0.5) / n, z = az + dz * L * (k + 0.5) / n, h = Math.max(1.6, terrainH(x, z)); obox(gbOf(x, z, 'metal'), x, z, dx, dz, L / n / 2, 0.04, h + 0.95, h + 1.05, vcol(0x4b5560)); obox(gbOf(x, z, 'metal'), x, z, dx, dz, 0.05, 0.05, h - 1, h + 1, vcol(0x4b5560)); obox(gbOf(x, z, 'plain'), x, z, dx, dz, L / n / 2 + 0.1, 0.5, -3, h + 0.1, vcol(0xb9b2a2)); }
  }

  // ---------- duraklar ----------
  const glassM = new THREE.MeshStandardMaterial({ color: LIN(0xaad4e6), transparent: true, opacity: 0.35, roughness: 0.1 });
  const steel = new THREE.MeshStandardMaterial({ color: LIN(0x6e7880), roughness: 0.5, metalness: 0.5 });
  const shelRoof = new THREE.MeshStandardMaterial({ color: LIN(0x1d4f9c), roughness: 0.6 });
  const yel = new THREE.MeshStandardMaterial({ color: LIN(0xffcc00), roughness: 0.7 });
  const bx = (g, w, h, d, x, y, z, m) => { const ms = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); ms.position.set(x, y, z); ms.castShadow = true; g.add(ms); return ms; };
  const mSignT = W.labelTex(['M'], { w: 128, h: 128, bg: '#d4202c', font: 'bold 100px Segoe UI, Arial' }), mSignM = new THREE.MeshBasicMaterial({ map: mSignT });
  const stDone = [];
  for (const { R } of W.routes) for (const st of R.stops) {
    const p = W.polyAt(R, st.s), e = R.segE[p.k], r = { x: -p.dz, z: p.dx }, long = st.name.length > 18;
    if (stDone.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 22 && q.dx * p.dx + q.dz * p.dz > 0.3)) continue; stDone.push(p);
    const tex = W.labelTex(['DURAK', st.name], { w: 512, h: 256, bg: '#1d4f9c', font: ['bold 64px Segoe UI, Arial', `bold ${long ? 30 : 48}px Segoe UI, Arial`] }), signM = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    const C0 = chunk(p.x, p.z), sx0 = p.x + r.x * (e.hw + 1.6), sz0 = p.z + r.z * (e.hw + 1.6);
    const room = [-2, 0, 2].every(t => W.free(sx0 + p.dx * t, sz0 + p.dz * t, 0.5, 0.9));
    const ll = [0, 4, 8, -4, -8].map(t => W.polyAt(R, st.s + t));
    for (const q of ll) { const lx = q.x - q.dz * (e.hw - 0.3), lz = q.z + q.dx * (e.hw - 0.3), y2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 3.2), yel); y2.position.set(lx, terrainH(lx, lz) + 0.05, lz); y2.rotation.y = Math.atan2(q.dx, q.dz); C0.g.add(y2); }
    const g = new THREE.Group(); g.rotation.y = Math.atan2(-r.x, -r.z);
    if (room && e.av) {
      g.position.set(sx0, terrainH(sx0, sz0) + SY, sz0);
      bx(g, 4.4, 0.12, 1.5, 0, 2.6, 0, shelRoof); bx(g, 4.2, 2.2, 0.05, 0, 1.35, -0.65, glassM); for (const q of [-2.1, 2.1]) bx(g, 0.08, 2.6, 0.08, q, 1.3, -0.65, steel); bx(g, 3, 0.08, 0.4, 0, 0.48, -0.4, steel);
      bx(g, 0.08, 3.3, 0.08, 2.75, 1.65, 0.4, steel);
      const s1 = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), signM); s1.position.set(2.75, 3.2, 0.45); s1.rotation.y = Math.PI / 2; g.add(s1);
      const s2 = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.6), signM); s2.position.set(0, 2.98, 0.76); g.add(s2);
      for (const o of [-2.1, 2.1]) W.addCircle(sx0 + p.dx * o + r.x * 0.5, sz0 + p.dz * o + r.z * 0.5, 0.4);
    } else {
      const ox = p.x + r.x * (e.hw + 0.35), oz = p.z + r.z * (e.hw + 0.35); g.position.set(ox, terrainH(ox, oz) + SY, oz);
      bx(g, 0.08, 3.1, 0.08, 0, 1.55, 0, steel); const s1 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), signM); s1.position.set(0, 3.0, 0); s1.rotation.y = Math.PI / 2; g.add(s1); W.addCircle(ox, oz, 0.12);
    }
    if (/Metro|Altunizade|Bağlarbaşı|Kısıklı|Fıstıkağacı|Üsküdar Meydan|Ümraniye Çarşı/.test(st.name)) { bx(g, 0.12, 3.8, 0.12, -3.2, 1.9, 0.2, steel); const ms = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.1), [steel, steel, steel, steel, mSignM, mSignM]); ms.position.set(-3.2, 4, 0.2); ms.rotation.y = Math.PI / 2; g.add(ms); }
    C0.g.add(g);
  }
  // gerçek sokak adı tabelaları (hattaki kavşaklarda)
  {
    const done = new Map(); let cnt = 0; W.signN = 0;
    for (const n of W.nodes) {
      if (n.es.length < 3 || !n.es.some(e => e.route) || cnt > 130) continue;
      for (const e of n.es) {
        if (e.route && e.c > 3 || e.n < 0 || cnt > 130) continue; const nm = MAPDATA.names[e.n], pr = done.get(nm); if (pr && pr.some(q => Math.hypot(q.x - n.x, q.z - n.z) < 260)) continue;
        const l = e.na === n ? (e.fwd || null) : (e.bwd || null), q0 = W.polyAt(e, e.na === n ? Math.min(e.L, n.hs + 2) : Math.max(0, e.L - n.hs - 2)); let put = null;
        for (const sg of [1, -1]) { const x = q0.x - q0.dz * sg * (e.hw + 0.7), z = q0.z + q0.dx * sg * (e.hw + 0.7); if (W.free(x, z, 0.3, 0.4)) { put = [x, z]; break; } }
        if (!put) continue; cnt++; (pr || (done.set(nm, []), done.get(nm))).push(n);
        const tex = W.labelTex([nm, CITY.sign(n.x, n.z)], { w: 512, h: 144, bg: '#1f4f9a', border: '#ffffff', font: [`bold ${nm.length > 22 ? 32 : 44}px Segoe UI, Arial`, '26px Segoe UI, Arial'] });
        const m = new THREE.MeshBasicMaterial({ map: tex }), h = terrainH(put[0], put[1]) + SY, gb = gbOf(put[0], put[1], 'metal'); obox(gb, put[0], put[1], 1, 0, 0.05, 0.05, h, h + 3, vcol(0x6e7880));
        for (const sd of [1, -1]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.48), m); s.position.set(put[0] + q0.dz * 0.06 * sd, h + 2.75, put[1] - q0.dx * 0.06 * sd); s.rotation.y = Math.atan2(q0.dz * sd, -q0.dx * sd); chunk(put[0], put[1]).g.add(s); }
        W.addCircle(put[0], put[1], 0.1);
      }
    }
    W.signN = cnt;
  }
  // terminal tabelaları
  const tmDone = [];
  for (const { R, L, d: way } of W.routes) {
    const p = W.polyAt(R, 64), e = R.segE[p.k], txt = way > 0 ? L.ends[0] : L.ends[1]; let c = null;
    if (tmDone.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 60)) continue; tmDone.push(p);
    for (const o of [1.6, 2.6, -1.6, -2.6, 3.6]) { const l = o > 0 ? e.hw + o : -e.hw + o, x = p.x - p.dz * l, z = p.z + p.dx * l; if (W.free(x, z, 1.2, 1.5)) { c = [x, z]; break; } }
    if (!c) continue;
    const tex = W.labelTex([txt], { w: 512, h: 128, bg: '#1d4f9c', border: '#ffffff', font: 'bold 72px Segoe UI, Arial' }), g = new THREE.Group(); g.position.set(c[0], terrainH(c[0], c[1]), c[1]); g.rotation.y = Math.atan2(p.dx, p.dz);
    bx(g, 0.18, 5, 0.18, 0, 2.5, 0, steel); for (const sd of [1, -1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshBasicMaterial({ map: tex })); pl.position.set(0, 4.8, 0.12 * sd); if (sd < 0) pl.rotation.y = Math.PI; g.add(pl); } scene.add(g); W.addCircle(c[0], c[1], 0.2);
  }

  // ---------- trafik ışıkları ----------
  {
    const poleM = new THREE.MeshStandardMaterial({ color: LIN(0x2f3438), roughness: 0.6, metalness: 0.4 }), headM = new THREE.MeshStandardMaterial({ color: LIN(0x1a1c1e), roughness: 0.7 }), lampG = new THREE.SphereGeometry(0.14, 10, 8);
    for (const C of W.lit) {
      const mk = (hex) => new THREE.MeshStandardMaterial({ color: LIN(0x222222), emissive: LIN(hex), emissiveIntensity: 0.05, roughness: 0.4 });
      C.mats = { x: { R: mk(0xff2a1a), Y: mk(0xffb300), G: mk(0x22ff66) }, z: { R: mk(0xff2a1a), Y: mk(0xffb300), G: mk(0x22ff66) } };
      for (const l of C.appr) {
        const p = l.at(l.L - 4), x = p.x - p.dz * (l.hw + 0.6), z = p.z + p.dx * (l.hw + 0.6), g = new THREE.Group(); g.position.set(x, terrainH(x, z) + 0.1, z); g.rotation.y = Math.atan2(-p.dx, -p.dz);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.2, 8), poleM); pole.position.y = 2.1; g.add(pole);
        const heads = [[0, 3.6]]; if (l.hw > 3.3) { const arm = new THREE.Mesh(new THREE.BoxGeometry(l.hw, 0.1, 0.1), poleM); arm.position.set(l.hw / 2, 5.4, 0); g.add(arm); const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.12), poleM); p2.position.y = 4.8; g.add(p2); heads.push([l.hw, 5.1]); }
        for (const [hx, hy] of heads) { const hd = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.1, 0.26), headM); hd.position.set(hx, hy, 0); g.add(hd); [['R', 0.33], ['Y', 0], ['G', -0.33]].forEach(([k, y]) => { const m = new THREE.Mesh(lampG, C.mats[l.ax][k]); m.position.set(hx, hy + y, 0.12); g.add(m); }); }
        chunk(x, z).g.add(g); if (W.roadD(x, z) > 0) W.addCircle(x, z, 0.2);
      }
    }
  }

  // ---------- Çamlıca Kulesi ----------
  if (CITY.ist) {
    const tx = 4358, tz = 934, ty = terrainH(tx, tz), tm = new THREE.MeshStandardMaterial({ color: LIN(0xdfe3e6), roughness: 0.5, metalness: 0.2 });
    const A = (a, b, h, y, m) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 18), m); q.position.set(tx, ty + y, tz); scene.add(q); };
    A(7, 16, 170, 85, tm); A(17, 11, 34, 165, new THREE.MeshStandardMaterial({ color: LIN(0x3d5a73), roughness: 0.2, metalness: 0.6 })); A(9, 15, 12, 188, tm); A(1.5, 4.5, 150, 265, tm);
  }

  // ---------- deniz, karşı kıyı ----------
  if (CITY.ist) {
    const N = 256, nc = document.createElement('canvas'); nc.width = nc.height = N;
    const nx = nc.getContext('2d'), id = nx.createImageData(N, N), hgt = new Float32Array(N * N), waves = []; for (let k = 0; k < 14; k++) waves.push([U.randInt(-7, 7) || 1, U.randInt(-7, 7), Math.random() * 6.28, 1 / (1 + k * 0.4)]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const [a, b, ph, am] of waves) v += Math.sin((a * x + b * y) / N * 6.2832 + ph) * am; hgt[y * N + x] = v; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = hgt[y * N + (x + 1) % N] - hgt[y * N + (x + N - 1) % N], dy = hgt[((y + 1) % N) * N + x] - hgt[((y + N - 1) % N) * N + x], l = Math.hypot(dx, dy, 2.2), i = (y * N + x) * 4; id.data[i] = (-dx / l * 0.5 + 0.5) * 255; id.data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; id.data[i + 2] = (2.2 / l * 0.5 + 0.5) * 255; id.data[i + 3] = 255; }
    nx.putImageData(id, 0, 0);
    const nTex = new THREE.CanvasTexture(nc); nTex.wrapS = nTex.wrapT = THREE.RepeatWrapping; nTex.repeat.set(360, 360); nTex.anisotropy = aniso; W.seaNormal = nTex;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.MeshStandardMaterial({ color: LIN(0x1a5878), roughness: 0.14, normalMap: nTex, normalScale: new THREE.Vector2(0.35, 0.35) })); sea.rotation.x = -Math.PI / 2; sea.position.set(-1200, 0, -800); scene.add(sea);
    // Avrupa yakası: kıyı çizgisinin gerçek şekli
    const CS = 60, nxx = 56, nz = 80, X0 = -3000, Z0 = -4200, p = [], ix = [], E = new Float32Array(nxx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nxx; i++) { const x = X0 + i * CS, z = Z0 + j * CS, d = (x + 900 + (z + 1200) * 0.8 < 1300) ? W.coastD(x, z) : -99, eu = d > 0 && x * 0.55 + z * 0.84 < -950; const h = eu ? U.lerp(1.5, 8 + 55 * U.sstep(60, 900, d) * (0.6 + 0.4 * Math.sin(x / 300) * Math.cos(z / 260)), U.sstep(0, 160, d)) : -9; E[j * nxx + i] = h; p.push(x, h, z); }
    for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nxx; i++) { const a = j * nxx + i; ix.push(a, a + nxx, a + 1, a + 1, a + nxx, a + nxx + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: LIN(0x83866c), roughness: 1 })));
    const gb = new GB(), pal = [0xc9c3b6, 0xb8b4ac, 0xd6cfc0, 0xa9aeb2, 0xcfc4b0];
    for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nxx; i++) for (let k = 0; k < 3; k++) { const h = Math.min(E[j * nxx + i], E[j * nxx + i + 1], E[(j + 1) * nxx + i], E[(j + 1) * nxx + i + 1]); if (h < 1 || Math.random() < 0.25) continue; const x = X0 + (i + Math.random()) * CS, z = Z0 + (j + Math.random()) * CS, hh = Math.random() < 0.02 ? U.rand(60, 150) : U.rand(8, 24); obox(gb, x, z, Math.cos(k), Math.sin(k), U.rand(7, 14), U.rand(6, 11), h - 4, h + hh, vcol(U.pick(pal), 0.08)); }
    const m = gb.mesh(mPlain, false, false); if (m) scene.add(m);
  }

  // ---------- parçaları sahneye koy ----------
  {
    const mRoad = new THREE.MeshStandardMaterial({ map: texRoad, normalMap: nRoad, normalScale: new THREE.Vector2(0.16, 0.16), roughness: 0.9, envMapIntensity: 0.7 }); mRoad.onBeforeCompile = (sh) => { sh.uniforms.map2 = { value: texRoad2 }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D map2;' + NOISE).replace('#include <map_fragment>', 'vec4 rA=mapTexelToLinear(texture2D(map,vUv*.55)),rB=mapTexelToLinear(texture2D(map2,vUv*1.7));float rk=smoothstep(.5,.68,n2(vUv*.33+7.));diffuseColor*=mix(rB,rA,rk);diffuseColor.rgb*=.8+.4*n2(vUv*.14)*(.7+.6*n2(vUv*1.3));').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor-=.16*n2(vUv*.6+3.);'); };
    const mMark = polyOff(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), -2), mMetal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.6 });
    const MT = { road: [mRoad, 0], mark: [mMark, 0], side: [mSide, 0], curb: [mPlain, 0], plain: [mPlain, 1], wall: [mWall, 1], glass: [mGlassB, 1], roof: [mRoof, 1], metal: [mMetal, 1], tile: [mTile, 1], shop: [mShop, 0], sign: [mSignS, 0], lamp: [mLamp, 0], pool: [mPool, 0] }; nRoad.repeat.set(4, 4);
    for (const c of chunks.values()) { for (const k in c.gb) { const m = c.gb[k].mesh(MT[k][0], MT[k][1]); if (m) c.g.add(m); } c.gb = null; }
  }
  // uzak parçaları gizle
  W.cull = (x, z) => { for (const c of chunks.values()) c.g.visible = Math.abs(c.cx - x) < W.viewR && Math.abs(c.cz - z) < W.viewR; };

  // ---------- şehre özel yapılar ----------
  if (CITY.build) CITY.build(scene, { terrainH, mosque });
  // ---------- Kız Kulesi (Üsküdar açıkları) ----------
  if (CITY.ist) {
    const g = new THREE.Group(); g.position.set(-915, 0, 567);
    const stone = new THREE.MeshStandardMaterial({ color: LIN(0xe9e2d2), roughness: 0.85 });
    const leadM = new THREE.MeshStandardMaterial({ color: LIN(0x7d8a93), roughness: 0.4, metalness: 0.4 });
    const rock = new THREE.MeshStandardMaterial({ color: LIN(0x8e8676), roughness: 1, flatShading: true });
    const A = (geo, m, x, y, z) => { const ms = new THREE.Mesh(geo, m); ms.position.set(x, y, z); ms.castShadow = true; g.add(ms); return ms; };
    A(new THREE.CylinderGeometry(22, 26, 3, 9), rock, 0, 0.5, 0);
    A(new THREE.BoxGeometry(30, 7, 20), stone, 0, 5.5, 0);
    A(new THREE.BoxGeometry(14, 4, 12), stone, -6, 11, 0);
    A(new THREE.CylinderGeometry(4.2, 4.6, 18, 12), stone, 7, 16, 0);
    A(new THREE.CylinderGeometry(4.8, 4.8, 1, 12), stone, 7, 25.5, 0);
    A(new THREE.CylinderGeometry(3.6, 3.6, 5, 12), stone, 7, 28.5, 0);
    A(new THREE.ConeGeometry(4.0, 7, 12), leadM, 7, 34.5, 0);
    A(new THREE.CylinderGeometry(0.15, 0.15, 3, 6), leadM, 7, 39.5, 0);
    scene.add(g);
  }
  // ---------- Boğaz Köprüsü (kuzeyde, uzakta) ----------
  if (CITY.ist) {
    const zc = 0, xA = 410, xB = -410, deckY = 64;
    const steelM = new THREE.MeshStandardMaterial({ color: LIN(0xd9dde0), roughness: 0.5, metalness: 0.3 });
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(xA - xB + 200, 3, 26), steelM); deck.position.set((xA + xB) / 2, deckY, zc); g.add(deck);
    const towers = [300, -300];
    for (const tx of towers) {
      for (const sz of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(6, 165, 5), steelM); leg.position.set(tx, 82.5, zc + sz * 13); g.add(leg); }
      for (const y of [deckY - 4, 120, 163]) { const cb = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 26), steelM); cb.position.set(tx, y, zc); g.add(cb); }
    }
    // ana kablolar (zincir eğrisi) + askılar
    const pts = (sz) => { const P = []; const add = (a, b, sag, n) => { for (let i = 0; i <= n; i++) { const t = i / n, x = a + (b - a) * t, y = 163 - sag * 4 * t * (1 - t) * (sag > 0 ? 1 : 1); P.push(new THREE.Vector3(x, y, zc + sz * 13)); } };
      add(xA + 120, towers[0], -0.0001, 6); add(towers[0], towers[1], 95, 30); add(towers[1], xB - 120, -0.0001, 6); return P; };
    const sus = [];
    for (const sz of [-1, 1]) {
      const P = pts(sz);
      // kenar açıklıkları: kuleden yere doğru
      P[0].y = deckY + 2; P[P.length - 1].y = deckY + 2;
      const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 120, 0.9, 6), steelM); g.add(cable);
      for (let x = towers[1] + 12; x < towers[0]; x += 12) { const t = (x - towers[0]) / (towers[1] - towers[0]), y = 163 - 95 * 4 * t * (1 - t); sus.push(x, y, zc + sz * 13, x, deckY + 1.5, zc + sz * 13); }
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sus, 3));
    g.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0xc8ccd0 })));
    g.position.set(1595, 0, -2135); g.rotation.y = -Math.atan2(534, 1175); g.scale.x = 1.15;
    scene.add(g);
  }
  // ---------- vapurlar ----------
  if (CITY.ist) for (let k = 0; k < 2; k++) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(9, 2.2, 38), new THREE.MeshStandardMaterial({ color: LIN(0xf2f2ee), roughness: 0.6 }));
    hull.position.y = 1.1; g.add(hull);
    const band = new THREE.Mesh(new THREE.BoxGeometry(9.05, 0.6, 38.05), new THREE.MeshStandardMaterial({ color: LIN(0x26313a) })); band.position.y = 0.3; g.add(band);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(7.5, 2.4, 26), new THREE.MeshStandardMaterial({ color: LIN(0xe8e6df), roughness: 0.6 })); deck.position.y = 3.4; g.add(deck);
    const win = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.9, 24), new THREE.MeshStandardMaterial({ color: LIN(0x1f2a33) })); win.position.y = 3.6; g.add(win);
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 4, 12), new THREE.MeshStandardMaterial({ color: LIN(0xd9a400) })); ch.position.y = 6.4; g.add(ch);
    const chb = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.8, 12), new THREE.MeshStandardMaterial({ color: LIN(0x111111) })); chb.position.y = 8.2; g.add(chb);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    scene.add(g);
    W.ferries.push({ g, t: k * 0.5, dir: 1, a: k ? [-160, -230] : [-330, 60], b: k ? [-560, -1380] : [-1900, -700], sp: 7 });
  }
  if (!PHONE) {
    const N = 20, C = 4, K = 14, CNT = N * N * K, P = [], Nn = [], Cc = []; for (let b = 0; b < 7; b++) { const a = b * 2.4, r = 0.05 + (b % 3) * 0.06, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.13 + (b % 4) * 0.045, dx = Math.cos(a + 1.3) * 0.016, dz = Math.sin(a + 1.3) * 0.016, lx = x + Math.cos(a) * 0.07, lz = z + Math.sin(a) * 0.07; for (const v of [[x - dx, 0, z - dz], [x + dx, 0, z + dz], [lx, h, lz]]) { P.push(...v); Nn.push(0, 1, 0); const k = v[1] ? 1.25 : 0.5; Cc.push(k, k, k); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.5 }), CNT), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), at = new Int32Array(N * N * 2).fill(1 << 28); im.frustumCulled = false; im.receiveShadow = true; scene.add(im);
    const rnd = (a, b, k) => { const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); }; for (let i = 0; i < CNT; i++) im.setColorAt(i, c.setRGB(0.2, 0.3, 0.1));
    W.grass = (cx, cz) => {
      im.visible = GFX.hi; if (!GFX.hi) return; const I = Math.floor(cx / C) - N / 2, J = Math.floor(cz / C) - N / 2; let n = 0;
      for (let j = J; j < J + N; j++) for (let i = I; i < I + N; i++) {
        const a = ((j % N) + N) % N * N + ((i % N) + N) % N; if (at[a * 2] === i && at[a * 2 + 1] === j) continue; if (n++ > 45) break; at[a * 2] = i; at[a * 2 + 1] = j;
        for (let k = 0; k < K; k++) { const x = (i + rnd(i, j, k)) * C, z = (j + rnd(j, i, k + 9)) * C, ok = W.roadD(x, z) > 4.2 && W.bldDist(x, z) > 0.6 && terrainH(x, z) > 1.2, r = rnd(i, k, j); s.setScalar(ok ? 0.75 + r * 0.8 : 0); p.set(x, terrainH(x, z) - 0.15, z); q.setFromAxisAngle(Y, r * 40); m.compose(p, q, s); im.setMatrixAt(a * K + k, m); im.setColorAt(a * K + k, c.setRGB(0.13 + r * 0.1, 0.22 + r * 0.1, 0.05 + r * 0.03)); }
      }
      if (n) im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true;
    };
  }
  W.viewR = W.mode === 'gez' ? 950 : 1150;
  Math.random = MR;
  W.cull(0, 0);
};

function mosque(scene, x, z, S, minarets, gy) {
  const g = new THREE.Group(); g.position.set(x, gy, z);
  const wall = new THREE.MeshStandardMaterial({ color: LIN(0xebe4d4), roughness: 0.8 });
  const lead = new THREE.MeshStandardMaterial({ color: LIN(0x7f8d98), roughness: 0.45, metalness: 0.35 });
  const parts = [], add = (geo, m, px, py, pz) => { parts.push({ g: geo, c: m === lead ? 0x7f8d98 : 0xebe4d4, m: new THREE.Matrix4().makeTranslation(px, py, pz) }); };
  add(new THREE.BoxGeometry(22 * S, 12 * S, 22 * S), wall, 0, 3 * S, 0);
  add(new THREE.CylinderGeometry(8.2 * S, 8.6 * S, 2.4 * S, 24), wall, 0, 10.2 * S, 0);
  add(new THREE.SphereGeometry(8.4 * S, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), lead, 0, 11.4 * S, 0);
  add(new THREE.CylinderGeometry(0.25 * S, 0.4 * S, 2.6 * S, 8), lead, 0, 20.6 * S, 0);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(new THREE.SphereGeometry(5 * S, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), lead, dx * 8 * S, 9 * S, dz * 8 * S);
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) add(new THREE.SphereGeometry(2.6 * S, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), lead, dx * 8.5 * S, 9 * S, dz * 8.5 * S);
  { // kemerli pencereler (iki sıra), silmeler, taç kapı
    const win = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w, -h); s.lineTo(w, -h); s.lineTo(w, h * 0.45); s.quadraticCurveTo(w, h, 0, h * 1.12); s.quadraticCurveTo(-w, h, -w, h * 0.45); return new THREE.ShapeGeometry(s, 5); }, fr = win(0.95 * S, 1.65 * S), gl = win(0.68 * S, 1.36 * S), dr = win(1.9 * S, 2.7 * S), di = win(1.35 * S, 2.15 * S);
    for (let k = 0; k < 4; k++) { const R = new THREE.Matrix4().makeRotationY(k * Math.PI / 2), at = (geo, c, a, y, o) => parts.push({ g: geo, c, m: R.clone().multiply(new THREE.Matrix4().makeTranslation(a * S, y * S, 11 * S + o)) });
      for (let i = -2; i <= 2; i++) { for (const y of [5.9, 1.9]) { if (k === 0 && i === 0 && y < 3) continue; at(fr, 0xcfc6b2, i * 4, y, 0.03); at(gl, 0x2c3a46, i * 4, y, 0.06); } }
      for (const [y, h] of [[8.75, 0.5], [3.95, 0.22]]) parts.push({ g: new THREE.BoxGeometry(22.5 * S, h * S, 0.35 * S), c: 0xd8cfbb, m: R.clone().multiply(new THREE.Matrix4().makeTranslation(0, y * S, 11.05 * S)) }); if (k === 0) { at(dr, 0xd2c8b2, 0, 1.2, 0.1); at(di, 0x5a3820, 0, 0.8, 0.14); } }
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.2832; parts.push({ g: win(0.5 * S, 0.8 * S), c: 0x2c3a46, m: new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, 10.2 * S, 8.55 * S)) }); }
  }
  const mpos = minarets === 1 ? [[1, -1]] : minarets >= 4 ? [[1, 1], [-1, 1], [1, -1], [-1, -1], [1.9, 0], [-1.9, 0]].slice(0, minarets) : [[1, -1], [-1, -1]];
  for (const [dx, dz] of mpos) {
    const mx = dx * 13 * S, mz = dz * 13 * S;
    add(new THREE.CylinderGeometry(0.85 * S, 1.0 * S, 34 * S, 10), wall, mx, 17 * S - 3 * S, mz);
    add(new THREE.CylinderGeometry(1.5 * S, 1.3 * S, 0.6 * S, 12), wall, mx, 22 * S, mz);
    add(new THREE.CylinderGeometry(1.5 * S, 1.3 * S, 0.6 * S, 12), wall, mx, 28 * S, mz);
    add(new THREE.ConeGeometry(0.95 * S, 6 * S, 10), lead, mx, 33 * S, mz);
  }
  const ms = new THREE.Mesh(mergeG(parts), W.mosM || (W.mosM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.08 }))); ms.castShadow = ms.receiveShadow = true; g.add(ms);
  scene.add(g);
  return g;
}

W.update = function (dt, t) {
  if (W.wind) W.wind.value = t; if (W.grass) W.grass(van.x, van.z);
  if (CITY.tick) CITY.tick(dt, t);
  if (W.seaNormal) W.seaNormal.offset.set(t * 0.011, t * 0.006);
  for (const C of W.lit) for (const ax of ['x', 'z']) {
    const st = W.lightState(C, ax, t); if (C.cache[ax] === st) continue;
    C.cache[ax] = st; for (const k of ['R', 'Y', 'G']) C.mats[ax][k].emissiveIntensity = k === st ? 3 : 0.04;
  }
  for (const f of W.ferries) {
    const dx = f.b[0] - f.a[0], dz = f.b[1] - f.a[1], L = Math.hypot(dx, dz);
    f.t += f.dir * f.sp * dt / L; if (f.t > 1) { f.t = 1; f.dir = -1; } if (f.t < 0) { f.t = 0; f.dir = 1; }
    f.g.position.set(f.a[0] + dx * f.t, Math.sin(t * 0.8 + L) * 0.15, f.a[1] + dz * f.t);
    f.g.rotation.y = Math.atan2(dx * f.dir, dz * f.dir); f.g.rotation.z = Math.sin(t * 0.6) * 0.015;
  }
};