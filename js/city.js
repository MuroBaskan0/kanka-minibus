'use strict';
// ---------------------------------------------------------------------------
// Şehirler: hatlar, başlangıç yerleri, arazi ve şehre özel yapılar. Seçili şehrin harita verisi buradan yüklenir.
// online.js'ten sonra, roads.js'ten önce yüklenir.
// ---------------------------------------------------------------------------
const CITIES = {
  ist: {
    name: 'İstanbul', data: 'mapdata.js', view: [3500, 0, 9600, 4600], ist: true,
    sign: (x) => x < 2900 ? 'ÜSKÜDAR' : x < 5350 ? 'ÜSKÜDAR / ÇAMLICA' : 'ÜMRANİYE',
    PLACES: [['Üsküdar', 60, 40], ['Altunizade', 2503, 450], ['Kısıklı', 4048, 445], ['Çamlıca Camii', 4869, -728], ['Ümraniye Çarşı', 5990, 60], ['Yamanevler', 7844, 216], ['Beylerbeyi', 2620, -2064], ['Kuzguncuk', 1219, -1147], ['Harem', -244, 1681], ['Acıbadem', 3344, 1339], ['Bulgurlu', 5107, 1183], ['Kirazlıtepe', 3762, -1438]],
    LINES: {
  A: { name: 'Üsküdar – Ümraniye', ends: ['ÜSKÜDAR', 'ÜMRANİYE'], term: ['Üsküdar Meydan', 'Ümraniye Çarşı'], desc: 'Cumhuriyet Cd., Altunizade, Kısıklı, Alemdağ Cd.', via: [[60, 40], [4048, 445], [5990, 60]], gap: 480 },
  B: { name: 'Üsküdar – Çamlıca', ends: ['ÜSKÜDAR', 'ÇAMLICA'], term: ['Üsküdar Meydan', 'Çamlıca Camii'], desc: 'Altunizade, Kısıklı, Ferah yokuşu', via: [[60, 40], [4048, 445], [4869, -728]], gap: 450 },
  C: { name: 'Ümraniye – Çamlıca', ends: ['ÜMRANİYE', 'ÇAMLICA'], term: ['Ümraniye Çarşı', 'Çamlıca Camii'], desc: 'Kısa hat, yokuşlu ve virajlı', via: [[5990, 60], [4869, -728]], gap: 330 },
  D: { name: 'Üsküdar – Altunizade (ara sokak)', ends: ['ÜSKÜDAR', 'ALTUNİZADE'], term: ['Üsküdar Meydan', 'Altunizade'], desc: 'Dar mahalle sokakları: Çavuşdere, Çinili', via: [[60, 40], [700, 560], [1280, 610], [2560, 540]], gap: 330, narrow: true },
  E: { name: 'Üsküdar – Beylerbeyi', ends: ['ÜSKÜDAR', 'BEYLERBEYİ'], term: ['Üsküdar Meydan', 'Beylerbeyi'], desc: 'Boğaz sahili: Paşalimanı, Kuzguncuk', via: [[60, 40], [1219, -1147], [2620, -2064]], gap: 380 },
  F: { name: 'Üsküdar – Harem', ends: ['ÜSKÜDAR', 'HAREM'], term: ['Üsküdar Meydan', 'Harem'], desc: 'Kısa sahil hattı, Kız Kulesi manzarası', via: [[60, 40], [-244, 1681]], gap: 300 },
  G: { name: 'Üsküdar – Acıbadem', ends: ['ÜSKÜDAR', 'ACIBADEM'], term: ['Üsküdar Meydan', 'Acıbadem'], desc: 'Devlet Hastanesi, Validebağ', via: [[60, 40], [1908, 1245], [3344, 1339]], gap: 400 },
  H: { name: 'Ümraniye – Altunizade', ends: ['ÜMRANİYE', 'ALTUNİZADE'], term: ['Ümraniye Çarşı', 'Altunizade'], desc: 'Bulgurlu Metro, Küçük Çamlıca', via: [[5990, 60], [5107, 1183], [2503, 450]], gap: 420 },
  I: { name: 'Beylerbeyi – Çamlıca', ends: ['BEYLERBEYİ', 'ÇAMLICA'], term: ['Beylerbeyi', 'Çamlıca Camii'], desc: 'Sahilden tepeye: Kirazlıtepe yokuşu', via: [[2620, -2064], [3762, -1438], [4869, -728]], gap: 350 },
  J: { name: 'Harem – Yamanevler (uzun hat)', ends: ['HAREM', 'YAMANEVLER'], term: ['Harem', 'Yamanevler'], desc: 'En uzun hat: baştan başa Anadolu yakası', via: [[-244, 1681], [2503, 450], [5990, 60], [7844, 216]], gap: 520 }
}
  },
  // (0,0) = Heykel (Atatürk Caddesi). Yükseklik: kuzeyde ova, güneyde Uludağ yamacı (yaklaşık değerler)
  bursa: {
    name: 'Bursa', fill: true, keep: [[1172, 125, 17], [1975, 1260, 18], [2110, 1650, 9], [2300, 2300, 9]], data: 'mapdata-bursa.js', view: [3700, -1300, 9800, 7000],
    sign: (x) => x < 900 ? 'OSMANGAZİ' : 'YILDIRIM',
    PLACES: [['Heykel', 490, 12], ['Yeşil', 1127, 139], ['Emirsultan', 1520, 235], ['Teleferik', 1908, 1146], ['Yıldırım Beyazıt', 1711, -298], ['Duaçınarı', 3411, -970], ['Prof. Tezok Cd.', 4192, 29], ['Kaplıkaya', 4660, 996], ['Siteler', 5417, 489], ['Arabayatağı', 5207, -1033], ['Esenevler', 7360, -397], ['Ulus', 5225, -1924]],
    LINES: {
      A: { name: 'Heykel – Teleferik', ends: ['HEYKEL', 'TELEFERİK'], term: ['Heykel', 'Teleferik'], desc: 'Setbaşı, Yeşil, Emirsultan yokuşu', via: [[490, 12], [1127, 139], [1520, 235], [1908, 1146]], gap: 330 },
      B: { name: 'Heykel – Siteler', ends: ['HEYKEL', 'SİTELER'], term: ['Heykel', 'Siteler'], desc: 'Zafer Blv., Köklü Cd., Mimar Sinan Blv.', via: [[490, 12], [1524, -700], [3411, -970], [4240, -831], [5417, 489]], gap: 480 },
      C: { name: 'Teleferik – Kaplıkaya', ends: ['TELEFERİK', 'KAPLIKAYA'], term: ['Teleferik', 'Kaplıkaya'], desc: 'Uludağ eteği: Çiçek Cd., Zümrütevler', via: [[1908, 1146], [2988, 967], [4345, 1250], [4660, 996]], gap: 350 },
      D: { name: 'Yeşil – Davutkadı (ara sokak)', ends: ['YEŞİL', 'DAVUTKADI'], term: ['Yeşil', 'Davutkadı'], desc: 'Dar mahalle sokakları: Emirsultan, Gündoğdu', via: [[1127, 139], [1520, 235], [2227, 417], [2932, 635]], gap: 300, narrow: true },
      E: { name: 'Heykel – Kaplıkaya', ends: ['HEYKEL', 'KAPLIKAYA'], term: ['Heykel', 'Kaplıkaya'], desc: 'İncirli, Teyyareci Mehmet Ali, Kanuni Cd.', via: [[490, 12], [2207, 9], [3167, 125], [5230, 448], [4660, 996]], gap: 420 },
      F: { name: 'Heykel – Yıldırım Beyazıt', ends: ['HEYKEL', 'Y. BEYAZIT'], term: ['Heykel', 'Yıldırım Beyazıt'], desc: 'Kısa hat: Kurtuluş Cd., Barutluk Cd.', via: [[490, 12], [1219, -139], [1711, -298], [2584, -375]], gap: 300 },
      G: { name: 'Siteler – Ulus', ends: ['SİTELER', 'ULUS'], term: ['Siteler', 'Ulus'], desc: 'Emniyet Cd., Arabayatağı, Aslan Cd.', via: [[5417, 489], [5657, -570], [5207, -1033], [5225, -1924]], gap: 350 },
      H: { name: 'Heykel – Esenevler', ends: ['HEYKEL', 'ESENEVLER'], term: ['Heykel', 'Esenevler'], desc: 'Beyazıt Cd., Kasım Önadım, Mimar Sinan Blv.', via: [[490, 12], [2584, -375], [4139, -643], [5984, -348], [7360, -397]], gap: 460 },
      I: { name: 'Arabayatağı – Yunus Emre', ends: ['ARABAYATAĞI', 'YUNUS EMRE'], term: ['Arabayatağı', 'Yunus Emre'], desc: 'Ovadaki mahalleler: Samanlı, Yunus Emre Blv.', via: [[5207, -1033], [4298, -1842], [3427, -2378], [2377, -2853]], gap: 400 },
      J: { name: 'Teleferik – Esenevler (uzun hat)', ends: ['TELEFERİK', 'ESENEVLER'], term: ['Teleferik', 'Esenevler'], desc: 'En uzun hat: yamaçtan ovaya, baştan başa Yıldırım', via: [[1908, 1146], [1863, 953], [490, 12], [1524, -700], [4240, -831], [5657, -570], [7360, -397]], gap: 520 }
    },
    TURBE: [1172, 125], TEL: [1975, 1260, 2900, 4600],
    prof: [[-9000, 90], [-5200, 94], [-4000, 99], [-3000, 107], [-2000, 123], [-1200, 146], [-600, 172], [0, 205], [500, 262], [1000, 345], [1500, 445], [2200, 610], [3500, 930], [6000, 1500], [9500, 1950]],
    hgt(x, z) {
      const P = this.prof; let i = 1; while (i < P.length - 1 && P[i][0] < z) i++; const a = P[i - 1], b = P[i], sl = (p, q) => (q[1] - p[1]) / (q[0] - p[0]);
      // eğimi sürekli ara değer (kırık yamaç olmasın)
      const s = sl(a, b), m0 = i > 1 ? (s + sl(P[i - 2], a)) / 2 : s, m1 = i + 1 < P.length ? (s + sl(b, P[i + 1])) / 2 : s, d = b[0] - a[0], t = Math.min(1, Math.max(0, (z - a[0]) / d)), t2 = t * t, t3 = t2 * t;
      const h = (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * d * m0 + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * d * m1, k = Math.min(1, Math.max(0, (h - 130) / 900));
      return h + 4 * Math.sin(x / 190) * Math.sin(z / 230 + 1) + k * (110 * Math.sin(x / 620 + 0.6) + 70 * Math.sin(x / 270 + z / 900) + 45 * Math.sin(z / 310 + x / 1400));
    },
    build(scene, { terrainH, mosque }) {
      const M = (c, r, m) => new THREE.MeshStandardMaterial({ color: LIN(c), roughness: r === undefined ? 0.7 : r, metalness: m || 0 });
      { // Uludağ ve çevre ova: haritanın dışını dolduran kaba arazi
        const CS = 250, nx = 78, nz = 76, X0 = -6000, Z0 = -9000, T = W.terr, p = [], c = [], ix = [], c1 = new THREE.Color(0x8b8a70), c2 = new THREE.Color(0x4c6238), c3 = new THREE.Color(0x8a8578), c4 = new THREE.Color(0xf2f5f8), q = new THREE.Color();
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
          const x = X0 + i * CS, z = Z0 + j * CS, h = this.hgt(x, z), in_ = x > T.X0 && x < T.X0 + T.NX * T.CS && z > T.Z0 && z < T.Z0 + T.NZ * T.CS, n = 60 * Math.sin(x / 330) * Math.cos(z / 410);
          p.push(x, h - (in_ ? 45 : 6), z); q.copy(c1).lerp(c2, U.sstep(180, 380, h + n)).lerp(c3, U.sstep(1050, 1350, h + n)).lerp(c4, U.sstep(1400, 1600, h + n)); q.convertSRGBToLinear(); c.push(q.r, q.g, q.b);
        }
        for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) { const a = j * nx + i; ix.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
        const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }); scene.add(new THREE.Mesh(g, m));
      }
      this.farTown(scene, terrainH);
      if (this.TURBE) { // Yeşil Türbe: sekizgen, turkuaz çini, kurşun kubbe
        const [x, z] = this.TURBE, g = new THREE.Group(); g.position.set(x, terrainH(x, z), z); const A = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.rotation.y = Math.PI / 8; o.castShadow = o.receiveShadow = true; g.add(o); };
        const tile = M(0x2fa39a, 0.35), lead = M(0x7f8a92, 0.45, 0.35), st = M(0xd9cfbb); A(new THREE.CylinderGeometry(10.6, 11, 3, 8), st, 0); A(new THREE.CylinderGeometry(9.2, 9.2, 13, 8), tile, 7.5); A(new THREE.CylinderGeometry(9.7, 9.7, 0.7, 8), st, 14.2); A(new THREE.CylinderGeometry(8, 8, 3.4, 16), tile, 16); A(new THREE.SphereGeometry(8.1, 24, 12, 0, 6.2832, 0, 1.5708), lead, 17.6); A(new THREE.CylinderGeometry(0.12, 0.2, 2.4, 6), M(0xd8b04a, 0.3, 0.8), 26.6);
        scene.add(g); const P = []; for (let i = 0; i < 8; i++) P.push({ x: x + 11 * Math.cos(i * Math.PI / 4), z: z + 11 * Math.sin(i * Math.PI / 4) }); W.addPoly(P);
      }
      if (this.TEL) { // teleferik: istasyondan Uludağ'a çıkan hat, kabinler yürür
        const [x0, z0, x1, z1] = this.TEL, L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, steel = M(0xc3c9cd, 0.5, 0.4), n = Math.round(L / 260), top = []; this.cab = [];
        for (let k = 0; k <= n; k++) {
          const x = x0 + dx * L * k / n, z = z0 + dz * L * k / n, y = terrainH(x, z), h = k ? 24 : 7; top.push(new THREE.Vector3(x, y + h, z));
          if (k) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1, h + 4, 10), steel); o.position.set(x, y + h / 2 - 1.5, z); scene.add(o); const b = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 0.6), steel); b.position.set(x, y + h, z); b.rotation.y = Math.atan2(dx, dz); scene.add(b); W.addCircle(x, z, 1.1); }
        }
        const pts = []; for (let k = 0; k + 1 < top.length; k++) for (let i = 0; i < 12; i++) { const t = i / 12, v = top[k].clone().lerp(top[k + 1], t); v.y -= 20 * t * (1 - t); pts.push(v); } pts.push(top[top.length - 1]); this.rope = pts;
        for (const s of [-3.4, 3.4]) scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(v => new THREE.Vector3(v.x - dz * s, v.y, v.z + dx * s))), new THREE.LineBasicMaterial({ color: 0x2c3034 })));
        const red = M(0xc62f2a, 0.35, 0.2), gl = M(0x1f2c36, 0.1, 0.3); for (let k = 0; k < 14; k++) { const g = new THREE.Group(), B = (w, h, d, y, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.y = y; g.add(o); }; B(0.12, 2.2, 0.12, -1.1, steel); B(2.1, 0.7, 2.1, -2.4, red); B(2, 0.9, 2, -3.2, gl); B(2.1, 0.6, 2.1, -3.95, red); g.rotation.y = Math.atan2(dx, dz); scene.add(g); this.cab.push({ g, t: k / 14 }); }
        this.td = [dx, dz, L];
        const bx = x0 - dx * 9, bz = z0 - dz * 9; if (W.free(bx, bz, 7, 5)) { const y = terrainH(bx, bz), b = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 16), M(0xd8dde0, 0.6)); b.position.set(bx, y + 3.5, bz); b.rotation.y = Math.atan2(dx, dz); b.castShadow = true; scene.add(b); W.addCircle(bx, bz, 8); const rf = new THREE.Mesh(new THREE.BoxGeometry(17, 0.8, 21), M(0xb52b27, 0.5)); rf.position.set(bx, y + 8.4, bz); rf.rotation.y = b.rotation.y; scene.add(rf); const sg = new THREE.MeshBasicMaterial({ map: W.labelTex(['TELEFERİK'], { w: 512, h: 128, bg: '#b52b27', border: '#ffffff', font: 'bold 80px Segoe UI, Arial' }) }); for (const k of [0, 1, 2]) { const a = b.rotation.y + Math.PI / 2 * (k + 1), o = k === 1 ? 8.1 : 7.1, q = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), sg); q.position.set(bx + Math.sin(a) * o, y + 5.6, bz + Math.cos(a) * o); q.rotation.y = a; scene.add(q); } }
      }
    },
    far: 14000,
    // uzaktaki yamaç sisin içinde kaybolmasın, mavimsi silüet kalsın
    haze: '#ifdef USE_FOG\nfloat fF=smoothstep(fogNear,fogFar,fogDepth);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*mix(vec3(1.),vec3(.62,.72,.86),smoothstep(.35,1.,fF)),min(fF,.8));\n#endif',
    // hattın uzağındaki mahalleler: çarpışmasız, sade apartmanlar
    farTown(scene, terrainH) {
      const eh = new Hash(30), B = [], bh = new Hash(30), T = W.terr, x1 = T.X0 + T.NX * T.CS - 60, z1 = T.Z0 + T.NZ * T.CS - 60; let seed = 4711; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const E = RG.E.filter(e => { const p = W.polyAt(e, e.L / 2); return !e.link && W.rd(p.x, p.z) < 1250 && p.x > T.X0 + 60 && p.x < x1 && p.z > T.Z0 + 60 && p.z < z1; });
      for (const e of E) for (let k = 0; k + 1 < e.pts.length; k++) { const a = e.pts[k], b = e.pts[k + 1]; eh.add(Math.min(a.x, b.x) - 16, Math.min(a.z, b.z) - 16, Math.max(a.x, b.x) + 16, Math.max(a.z, b.z) + 16, [a, b, e.hw + 6.5]); }
      for (const e of E) for (const sg of [1, -1]) for (let s = 10; s < e.L - 8; s += 17) {
        const r = rnd(), v = rnd(), p = W.polyAt(e, s), o = e.hw + 9, x = p.x - p.dz * sg * o, z = p.z + p.dx * sg * o; if (r < 0.1 || W.rd(x, z) < (W.mode === 'gez' ? 95 : 275)) continue;
        if (eh.at(x, z).some(q => segD2(x, z, q[0].x, q[0].z, q[1].x, q[1].z) < q[2] * q[2]) || bh.at(x, z).some(q => Math.hypot(q[0] - x, q[1] - z) < 14.5) || W.bldDist(x, z) < 7.9) continue;
        const b = [x, z, Math.atan2(p.dx, p.dz), 9 + (v * 3.9 | 0) * 3, r]; B.push(b); if (W.rd(x, z) < 430) { const C = (u, w) => ({ x: x + p.dx * u + p.dz * w, z: z + p.dz * u - p.dx * w }); W.addPoly([C(-6, -6.5), C(6, -6.5), C(6, 6.5), C(-6, 6.5)]); } bh.add(x - 15, z - 15, x + 15, z + 15, b);
      }
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#4a545e'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.fillRect(i * 32 + 8, j * 32 + 8, 16, 17);
      const tx = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; const wall = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9 }), top = new THREE.MeshStandardMaterial({ color: LIN(0xa8533a), roughness: 1 });
      const geo = new THREE.BoxGeometry(13, 1, 12); geo.translate(0, 0.5, 0); const im = new THREE.InstancedMesh(geo, [wall, wall, top, top, wall, wall], B.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), col = new THREE.Color(), pal = [0xe9dfc8, 0xf1e4c4, 0xe8cfc0, 0xd9d6cf, 0xe2c9a6, 0xeeeeea, 0xe6b89c];
      B.forEach((b, i) => { P.set(b[0], terrainH(b[0], b[1]) - 2, b[1]); q.setFromAxisAngle(Y, b[2]); S.set(1, b[3] + 2, 1); m.compose(P, q, S); im.setMatrixAt(i, m); im.setColorAt(i, col.setHex(pal[b[4] * 997 % 7 | 0]).convertSRGBToLinear()); }); im.frustumCulled = false; scene.add(im); W.farN = B.length;
    },
    tick(dt) {
      if (!this.cab) return; const [dx, dz, L] = this.td, R = this.rope;
      for (const c of this.cab) { c.t = (c.t + dt * 6 / (2 * L)) % 1; const up = c.t < 0.5, u = (up ? c.t * 2 : 2 - c.t * 2) * (R.length - 1), i = Math.min(R.length - 2, u | 0), s = up ? 3.4 : -3.4; c.g.position.lerpVectors(R[i], R[i + 1], u - i); c.g.position.x -= dz * s; c.g.position.z += dx * s; }
    }
  }
};
const CITY = (() => { let id = 'ist'; try { id = ON.on ? ON.s.city : (JSON.parse(localStorage.getItem('kankaMinibus_v1')) || {}).city; } catch (e) { } if (!CITIES[id]) id = 'ist'; CITIES[id].id = id; return CITIES[id]; })();
if (CITY.haze) THREE.ShaderChunk.fog_fragment = CITY.haze;
document.write('<script src="js/' + CITY.data + '"><\/script>');
