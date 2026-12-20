'use strict';
// ---------------------------------------------------------------------------
// Minibüsü özelleştir: parça listesi, araca takma, vitrin ekranı
// Her listenin ilk seçeneği bedava ve takılı gelir
// ---------------------------------------------------------------------------
const SWC = { yok: null, beyaz: 0xf4f5f5, siyah: 0x111315, kirmizi: 0xc4161c, sari: 0xf2c21b, turkuaz: 0x13a6a0, lacivert: 0x1d2f5e, turuncu: 0xe8741e };
const MODS = [
  { k: 'boya', cat: 'dis', name: 'Boya', opts: [] }, // COLORS'tan dolar
  { k: 'bitis', cat: 'dis', name: 'Boya bitişi', opts: [['parlak', 'Parlak', 0], ['mat', 'Mat', 900], ['metalik', 'Metalik', 1100], ['krom', 'Krom kaplama', 3500]] },
  { k: 'serit', cat: 'dis', name: 'Şerit', opts: [['yok', 'Yok', 0], ['duz', 'Tek şerit', 250], ['cift', 'Çift şerit', 350], ['spor', 'Spor dalga', 700], ['iki', 'İki renk gövde', 900], ['uclu', 'Üçlü ince', 450], ['dalga', 'Dalgalı', 800], ['kama', 'Kama', 750], ['testere', 'Zikzak', 800]] },
  { k: 'seritR', cat: 'dis', name: 'Şerit rengi', opts: [['beyaz', 'Beyaz', 0, 0xf4f5f5], ['siyah', 'Siyah', 0, 0x111315], ['kirmizi', 'Kırmızı', 100, 0xc4161c], ['sari', 'Sarı', 100, 0xf2c21b], ['lacivert', 'Lacivert', 100, 0x1d2f5e], ['turuncu', 'Turuncu', 100, 0xe8741e], ['yesil', 'Yeşil', 100, 0x1f9a4a], ['mor', 'Mor', 100, 0x6a2fb5], ['pembe', 'Pembe', 100, 0xe83a8c], ['altin', 'Altın', 250, 0xc9962e]] },
  { k: 'jant', cat: 'dis', name: 'Jant', opts: [['celik', 'Çelik', 0], ['siyah', 'Siyah', 600], ['krom', 'Krom', 900], ['spor', 'Spor kollu', 1500], ['altin', 'Altın kollu', 2200], ['ksiyah', 'Siyah kollu', 1600], ['beyaz', 'Beyaz kollu', 1600], ['kirmizi', 'Kırmızı kollu', 1800], ['bronz', 'Bronz kollu', 2000], ['mavi', 'Mavi kollu', 1800]] },
  { k: 'film', cat: 'dis', name: 'Cam filmi', opts: [['yok', 'Yok', 0], ['orta', 'Orta', 300], ['koyu', 'Koyu', 500], ['limo', 'Simsiyah', 700]] },
  { k: 'far', cat: 'dis', name: 'Far rengi', opts: [['beyaz', 'Beyaz', 0, 0xfff3d6], ['sari', 'Sarı', 200, 0xffc23a], ['mavi', 'Buz mavi', 350, 0xa9d4ff], ['mor', 'Mor', 400, 0xb07aff], ['yesil', 'Yeşil', 400, 0x8dffb0], ['turuncu', 'Turuncu', 300, 0xff9a3a]] },
  { k: 'neon', cat: 'dis', name: 'Alt neon', opts: [['yok', 'Yok', 0], ['mavi', 'Mavi', 800, 0x2a6bff], ['mor', 'Mor', 800, 0xa030ff], ['yesil', 'Yeşil', 800, 0x22e060], ['kirmizi', 'Kırmızı', 800, 0xff2a20], ['turkuaz', 'Turkuaz', 800, 0x18e0d0], ['turuncu', 'Turuncu', 800, 0xff7a10], ['pembe', 'Pembe', 800, 0xff3aa0], ['beyaz', 'Beyaz', 800, 0xe8f0ff], ['gokkusagi', 'Renk değiştiren', 1800, 0xffb000]] },
  { k: 'tavan', cat: 'dis', name: 'Tavan', opts: [['yok', 'Sade', 0], ['led', 'LED bar', 700], ['raf', 'Bagaj rafı', 600], ['ikisi', 'LED bar + raf', 1200]] },
  { k: 'on', cat: 'dis', name: 'Ön koruma', opts: [['yok', 'Yok', 0], ['krom', 'Krom boru', 750], ['siyah', 'Siyah boru', 650]] },
  { k: 'dudak', cat: 'dis', aci: 0.5, name: 'Ön dudak', opts: [['yok', 'Yok', 0], ['siyah', 'Siyah', 450], ['boyali', 'Araç renginde', 600], ['kirmizi', 'Kırmızı', 500]] },
  { k: 'basamak', cat: 'dis', aci: 1.2, name: 'Yan basamak', opts: [['yok', 'Yok', 0], ['siyah', 'Siyah boru', 600], ['krom', 'Krom boru', 800], ['led', 'Işıklı', 1200]] },
  { k: 'ayna', cat: 'dis', aci: 0.5, name: 'Ayna kapağı', opts: [['siyah', 'Siyah', 0], ['krom', 'Krom', 400], ['boyali', 'Araç renginde', 350], ['kirmizi', 'Kırmızı', 350]] },
  { k: 'egzoz', cat: 'dis', aci: 2.6, name: 'Egzoz (sesi de değişir)', opts: [['stok', 'Standart', 0], ['tek', 'Krom uç', 500], ['cift', 'Çift çıkış', 1100], ['dort', 'Dört çıkış', 1900]] },
  { k: 'pacalik', cat: 'dis', aci: 2.4, name: 'Paçalık', opts: [['yok', 'Yok', 0], ['siyah', 'Siyah', 150, 0x141618], ['kirmizi', 'Kırmızı', 200, 0xb3161c], ['mavi', 'Mavi', 200, 0x1f5fa8], ['sari', 'Sarı', 200, 0xe0b400]] },
  { k: 'tepe', cat: 'dis', aci: 2.6, name: 'Tepe lambası', opts: [['yok', 'Yok', 0], ['var', 'Çakarlı turuncu', 900]] },
  { k: 'cikartma', cat: 'dis', aci: 1.9, name: 'Yan çıkartma', opts: [['yok', 'Yok', 0], ['bayrak', 'Türk bayrağı', 100], ['nazar', 'Nazar', 100], ['sehir', 'Şehir plakası', 150], ['kalp', 'Kalp', 100], ['yildiz', 'Yıldız', 100], ['alev', 'Alev', 200]] },
  { k: 'arka', cat: 'dis', aci: 2.6, name: 'Arka spoiler', opts: [['yok', 'Yok', 0], ['var', 'Küçük', 550], ['kanat', 'Büyük kanat', 1300]] },
  { k: 'boy', cat: 'dis', name: 'Yükseklik', opts: [['normal', 'Normal', 0], ['basik', 'Basık', 900], ['yere', 'Yere yapışık', 1500], ['yuksek', 'Yüksek', 700]] },
  { k: 'koltuk', cat: 'ic', view: 'arka', name: 'Koltuk kumaşı', opts: [['mavi', 'Mavi', 0, 0x3f5f95], ['bordo', 'Bordo', 500, 0x7a1a2a], ['spor', 'Siyah kırmızı', 900, 0xb3161c], ['bej', 'Bej deri', 1200, 0xb89468], ['yesil', 'Yeşil', 500, 0x2f6b4a], ['gri', 'Gri', 500, 0x6e757c], ['mor', 'Mor kadife', 800, 0x5a2a8a], ['turuncu', 'Siyah turuncu', 900, 0xe0701a], ['beyaz', 'Beyaz deri', 1500, 0xdcd8d0]] },
  { k: 'zemin', cat: 'ic', view: 'arka', name: 'Zemin', opts: [['kaucuk', 'Kauçuk', 0], ['ahsap', 'Ahşap', 800], ['hali', 'Kırmızı halı', 400], ['lacihali', 'Lacivert halı', 400], ['siyahhali', 'Siyah halı', 400], ['koyuahsap', 'Koyu ahşap', 900]] },
  { k: 'perde', cat: 'ic', view: 'arka', name: 'Perde', opts: [['yok', 'Yok', 0], ['bordo', 'Bordo', 350, 0x8a1c2c], ['lacivert', 'Lacivert', 350, 0x22356e], ['krem', 'Krem', 350, 0xd9c9a3], ['siyah', 'Siyah', 350, 0x1a1b1e], ['altin', 'Altın', 450, 0xc9962e], ['yesil', 'Yeşil', 350, 0x1f6b40]] },
  { k: 'isik', cat: 'ic', view: 'arka', name: 'İç ışık', opts: [['yok', 'Beyaz', 0, 0xfff2dc], ['mavi', 'Mavi', 500, 0x2a6bff], ['mor', 'Mor', 500, 0xa030ff], ['kirmizi', 'Kırmızı', 500, 0xff2a20], ['yesil', 'Yeşil', 500, 0x22e060], ['turkuaz', 'Turkuaz', 500, 0x18e0d0], ['pembe', 'Pembe', 500, 0xff3aa0], ['gokkusagi', 'Renk değiştiren', 1400, 0xffb000], ['disko', 'Disko', 1600, 0xff30ff]] },
  { k: 'yildiz', cat: 'ic', view: 'arka', name: 'Yıldızlı tavan', opts: [['yok', 'Yok', 0], ['var', 'Var', 1800]] },
  { k: 'ekran', cat: 'ic', view: 'geri', name: 'Yolcu ekranı', opts: [['yok', 'Yok', 0], ['var', 'Var', 1200]] },
  { k: 'ses', cat: 'ic', view: 'arka', name: 'Ses sistemi (seçince dinletir)', opts: [['stok', '2 hoparlör', 0], ['dolgun', '4 hoparlör + amfi', 1200], ['sub', 'Subwoofer', 2800], ['konser', 'Konser sistemi', 6000]] },
  { k: 'simit', cat: 'ic', view: 'on', name: 'Direksiyon kılıfı', opts: [['siyah', 'Siyah deri', 0, 0x1a1c1f], ['ahsap', 'Ahşap', 400, 0x7a4522], ['kirmizi', 'Kırmızı', 250, 0xa81820], ['bej', 'Bej', 250, 0xb89468], ['mavi', 'Mavi', 250, 0x1f4f9a], ['beyaz', 'Beyaz', 300, 0xe4e2dc], ['turuncu', 'Turuncu', 250, 0xd9641a]] },
  { k: 'topuz', cat: 'ic', view: 'on', name: 'Vites topuzu', opts: [['stok', 'Standart', 0], ['krom', 'Krom', 250, 0xdfe3e7], ['kirmizi', 'Kırmızı', 200, 0xc4161c], ['beyaz', 'Beyaz', 200, 0xf0eee8], ['kehribar', 'Kehribar', 400, 0xc8780f]] },
  { k: 'torpido', cat: 'ic', view: 'on', name: 'Torpido süsü', opts: [['yok', 'Yok', 0], ['kopek', 'Kafa sallayan köpek', 300], ['cicek', 'Çiçek', 150], ['bayrak', 'Masa bayrağı', 150]] },
  { k: 'sus', cat: 'ic', view: 'on', name: 'Ön cam süsü', opts: [['hepsi', 'Püskül + boncuk', 0], ['boncuk', 'Boncuk', 0], ['puskul', 'Püskül', 0], ['zar', 'Zar', 150], ['yok', 'Sade', 0]] },
  { k: 'motor', cat: 'guc', name: 'Motor', opts: [['stok', 'Standart · 163 bg', 0], ['yazilim', 'Yazılım · 187 bg', 1500], ['turbo', 'Büyük turbo · 212 bg', 3500], ['canavar', 'Canavar · 245 bg', 7000]] },
  { k: 'sanz', cat: 'guc', name: 'Şanzıman', opts: [['stok', 'Standart', 0], ['hizli', 'Hızlı geçiş', 1200], ['spor', 'Yarış tipi', 2800]] },
  { k: 'fren', cat: 'guc', name: 'Fren', opts: [['stok', 'Standart', 0], ['spor', 'Spor · %15 güçlü', 900], ['seramik', 'Seramik · %30 güçlü', 2500]] },
  { k: 'lastik', cat: 'guc', name: 'Lastik', opts: [['stok', 'Standart', 0], ['spor', 'Spor · %10 tutuş', 800], ['yaris', 'Yarış · %22 tutuş', 2200]] },
  { k: 'koruma', cat: 'guc', name: 'Gövde koruması', opts: [['yok', 'Yok', 0], ['saglam', 'Sağlam · hasar %35 az', 1200], ['zirh', 'Zırhlı · hasar %60 az', 3000]] },
  { k: 'yaziR', cat: 'yazi', name: 'Arka yazı rengi', opts: [['oto', 'Otomatik', 0], ['sari', 'Sarı', 50, 0xffd23f], ['kirmizi', 'Kırmızı', 50, 0xe0202e], ['altin', 'Altın', 100, 0xc9962e], ['turkuaz', 'Turkuaz', 50, 0x18c0b8], ['beyaz', 'Beyaz', 50, 0xffffff], ['siyah', 'Siyah', 50, 0x101214]] },
  { k: 'yaziF', cat: 'yazi', name: 'Arka yazı tipi', opts: [['klasik', 'Klasik', 0], ['el', 'El yazısı', 100], ['kalin', 'Kalın', 100], ['duz', 'Düz', 50]] }
];
const Mods = {
  get(k) { const s = this.sv || G.save, v = this.pv && this.pv.k === k ? this.pv.id : k === 'boya' ? s.color : (s.mods || {})[k], M = MODS.find(q => q.k === k); return M.opts.some(o => o[0] === v) ? v : M.opts[0][0]; },
  opt(k) { const v = this.get(k); return MODS.find(q => q.k === k).opts.find(o => o[0] === v); },
  owned(k, o) { const s = G.save; return k === 'boya' ? s.owned.includes(o[0]) : o[2] === 0 || (s.ownedMods || []).includes(k + ':' + o[0]); },
  plate(t) { return (String(t || '').toLocaleUpperCase('tr').replace(/[^A-Z0-9ÇĞİÖŞÜ ]/g, '').slice(0, 11).trim()) || (CITY.ist ? '34' : '16') + ' M 0516'; },

  // ---------- parçaları araca tak ----------
  apply() {
    const V = this.vn || G.van, M = V.m, s = this.sv || G.save; if (!MODS[0].opts.length) MODS[0].opts = COLORS.map(c => [c.id, c.name, c.price, c.hex]);
    for (const p of this.parts || []) { p.parent && p.parent.remove(p); p.geometry && p.geometry.dispose(); } this.parts = [];
    const P = (m, parent) => { (parent || M.body).add(m); this.parts.push(m); return m; }, SM = o => new THREE.MeshStandardMaterial(o), MT = this.mats || (this.mats = {
      strip: new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), tube: SM({ roughness: 0.15, metalness: 1 }), trim: SM({ vertexColors: true, roughness: 0.6 }), metal: SM({ vertexColors: true, roughness: 0.25, metalness: 0.9 }),
      curtain: SM({ roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.5 }), neon: new THREE.MeshBasicMaterial({ toneMapped: false }),
      glow: new THREE.MeshBasicMaterial({ map: cTex(64, 128, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const t = i / 25; x.fillStyle = `rgba(255,255,255,${0.012 + t * 0.05})`; const a = 2 + t * 18, b = 2 + t * 18; x.beginPath(); x.ellipse(w / 2, h / 2, w / 2 - a, h / 2 - b, 0, 0, 7); x.fill(); } }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })
    });
    M.paint.color.copy(LIN(this.opt('boya')[3]));
    // şerit: yan kabuğun eğrisini izler; sürgülü kapının üstündeki parça kapıyla kayar
    const st = this.get('serit');
    // yazılar açık renk üstünde koyu, koyu renk üstünde beyaz
    { const ink = h => (h >> 16 & 255) * 0.3 + (h >> 8 & 255) * 0.59 + (h & 255) * 0.11 > 150 ? 0x10222c : 0xffffff, b = this.opt('boya')[3]; M.backM.color.copy(LIN(ink(b))); M.sideLbl.color.copy(LIN(ink(st === 'iki' || st === 'spor' ? this.opt('seritR')[3] : b))); }
    if (st !== 'yok') {
      MT.strip.color.copy(LIN(this.opt('seritR')[3])); const D = [-0.945, 0.405];
      const rib = (z0, z1, lo, hi, sd, door) => {
        const n = Math.max(2, Math.ceil((z1 - z0) / 0.12)), p = [], ix = [], R = 5;
        for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n, a = lo(z), b = Math.max(a, hi(z)); for (let j = 0; j <= R; j++) { const y = a + (b - a) * j / R; p.push(sd * (M.sideX(y, z) + 0.004 + (door ? 0.012 : 0)) - (door ? M.doorBase.x : 0), y, z - (door ? M.doorBase.z : 0)); } }
        for (let i = 0; i < n; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; if (sd > 0) ix.push(a, a + 1, b, b, a + 1, b + 1); else ix.push(a, b, a + 1, b, b + 1, a + 1); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = P(new THREE.Mesh(g, MT.strip), door ? M.door : M.body); m.receiveShadow = true;
      };
      const u = z => U.clamp((z + 3.88) / 5.9, 0, 1), L = { duz: [[-3.88, 2.05, () => 1.2, () => 1.31]], cift: [[-3.88, 2.05, () => 1.27, () => 1.34], [-3.88, 2.05, () => 1.15, () => 1.22]], spor: [[-3.88, 2.02, z => 0.85 + 0.5 * Math.pow(u(z), 1.6), z => 1.4 - 0.05 * u(z)]], iki: [[-3.88, 2.62, () => 0.845, () => 1.14]], uclu: [1.31, 1.22, 1.13].map(y => [-3.88, 2.05, () => y, () => y + 0.045]), dalga: [[-3.88, 2.05, z => 1.16 + 0.07 * Math.sin(z * 2.1), z => 1.28 + 0.07 * Math.sin(z * 2.1)]], kama: [[-3.88, 2.02, z => 1.22 - 0.36 * (1 - u(z)), z => 1.25 + 0.15 * (1 - u(z))]], testere: [[-3.88, 2.05, () => 1.14, z => 1.2 + 0.2 * Math.abs(((z * 1.6) % 1 + 1) % 1 - 0.5)]] }[st];
      for (const [a, b, lo, hi] of L) { rib(a, b, lo, hi, 1); rib(a, D[0] - 0.01, lo, hi, -1); rib(D[0] + 0.01, D[1] - 0.01, lo, hi, -1, true); rib(D[1] + 0.01, b, lo, hi, -1); }
    }
    // jant
    { const j = this.get('jant'), C = { celik: [0xffffff, 0.42, 0.45], siyah: [0x24272b, 0.3, 0.5], krom: [0xffffff, 0.08, 1], spor: [0xd9dde1, 0.22, 0.85], altin: [0xd9a441, 0.22, 0.9], ksiyah: [0x1b1d20, 0.3, 0.5], beyaz: [0xf2f2ee, 0.35, 0.1], kirmizi: [0xc4161c, 0.3, 0.3], bronz: [0x8a5a2c, 0.3, 0.8], mavi: [0x2258b8, 0.28, 0.45] }[j], sp = !['celik', 'siyah', 'krom'].includes(j); M.rimM.color.copy(LIN(C[0])); M.rimM.roughness = C[1]; M.rimM.metalness = C[2]; for (const w of M.wheels) w.rim.geometry = M.rimG(w.front, sp); }
    // cam filmi, far, yükseklik
    M.film = { yok: [0.62, 0.14], orta: [0.8, 0.34], koyu: [0.94, 0.52], limo: [0.985, 0.66] }[this.get('film')]; M.glass.opacity = M.film[V.inside ? 1 : 0];
    { const c = LIN(this.opt('far')[3]); M.headM.emissive.copy(c); M.spot.color.copy(c); }
    M.sus = { normal: 0, basik: -0.075, yere: -0.115, yuksek: 0.09 }[this.get('boy')]; M.body.position.y = M.sus;
    // alt neon
    { const o = this.opt('neon'); M.neon = null; if (o[3]) { const c = LIN(o[3]); MT.neon.color.copy(c).multiplyScalar(2.6); MT.glow.color.copy(c); for (const sx of [1, -1]) P(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 3.2), MT.neon)).position.set(sx * 0.9, 0.35, 0); for (const z of [3.1, -3.75]) P(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.03, 0.03), MT.neon)).position.set(0, 0.31, z); const g = P(new THREE.Mesh(new THREE.PlaneGeometry(4.6, 10), MT.glow), M.g); g.rotation.x = -Math.PI / 2; g.position.set(0, 0.09, -0.3); g.renderOrder = 2; M.neon = MT.glow; } }
    // tavan
    const tv = this.get('tavan'), B = new Bag(), Bm = new Bag(), box = new THREE.BoxGeometry(1, 1, 1);
    if (tv === 'led' || tv === 'ikisi') { B.add(rbox(1.36, 0.1, 0.09, 0.03), 0x111315, 0, 2.87, 0.93); for (const x of [0.55, -0.55]) B.add(rbox(0.05, 0.1, 0.06, 0.015), 0x111315, x, 2.8, 0.92); for (let k = 0; k < 10; k++) P(new THREE.Mesh(rbox(0.1, 0.062, 0.02, 0.01).clone(), M.headM)).position.set(-0.585 + k * 0.13, 2.87, 0.982); }
    if (tv === 'raf' || tv === 'ikisi') {
      for (const s1 of [0.72, -0.72]) { tube(Bm, 0xb9bfc5, 0.018, [s1, 2.95, -0.78], [s1, 2.95, 0.68]); for (const z of [-0.75, -0.05, 0.65]) tube(Bm, 0xb9bfc5, 0.014, [s1, 2.76, z], [s1, 2.95, z]); } for (const z of [-0.78, 0.68]) tube(Bm, 0xb9bfc5, 0.018, [-0.72, 2.95, z], [0.72, 2.95, z]); for (let k = 0; k < 7; k++) tube(Bm, 0x8f959b, 0.012, [-0.72, 2.83, -0.7 + k * 0.22], [0.72, 2.83, -0.7 + k * 0.22]);
      B.add(rbox(0.62, 0.24, 0.42, 0.04), 0x6b3a1e, 0.3, 2.96, 0.3); B.add(rbox(0.5, 0.2, 0.36, 0.04), 0x2c4a6e, -0.33, 2.94, 0.28); B.add(rbox(0.75, 0.22, 0.46, 0.05), 0x394a35, 0.1, 2.95, -0.4); for (const x of [0.1, 0.5]) B.add(box, 0x1a1a1a, x, 2.96, 0.3, 0, 0, 0, 0.03, 0.25, 0.43);
    }
    // ön koruma borusu
    { const o = this.get('on'); if (o !== 'yok') { const T = new Bag(), c = o === 'krom' ? 0xe2e6ea : 0x17191c, z = 3.52; for (const x of [0.46, -0.46]) { tube(T, c, 0.032, [x, 0.34, z], [x, 0.98, z]); tube(T, c, 0.028, [x, 0.46, z], [x, 0.46, 3.2]); T.add(new THREE.SphereGeometry(0.032, 10, 8), c, x, 0.98, z); } for (const y of [0.98, 0.5]) tube(T, c, 0.032, [-0.46, y, z], [0.46, y, z]); for (const sx of [1, -1]) { tube(T, c, 0.026, [sx * 0.46, 0.9, z], [sx * 0.86, 0.82, 3.2]); tube(T, c, 0.026, [sx * 0.46, 0.45, z], [sx * 0.86, 0.5, 3.2]); tube(T, c, 0.026, [sx * 0.86, 0.5, 3.2], [sx * 0.86, 0.82, 3.2]); } const m = P(T.mesh(o === 'krom' ? MT.metal : MT.trim, M.body, true)); m.receiveShadow = true; } }
    if (this.get('arka') === 'var') { const m = P(new THREE.Mesh(rbox(1.66, 0.05, 0.36, 0.02).clone(), M.paint)); m.position.set(0, 2.86, -3.98); m.rotation.x = 0.16; m.castShadow = true; for (const x of [0.6, 0, -0.6]) B.add(rbox(0.05, 0.12, 0.2, 0.015), 0x15171a, x, 2.8, -3.86); }
    if (B.P.length) P(B.mesh(MT.trim, M.body, true)); if (Bm.P.length) P(Bm.mesh(MT.metal, M.body, true));
    // iç: koltuk, zemin, direksiyon, süs
    { const C = { mavi: [0x252b3a, 0x3f5f95, 0.96], bordo: [0x2a1a1e, 0x7a1a2a, 0.96], spor: [0x141518, 0xb3161c, 0.7], bej: [0x94734c, 0xc2a176, 0.5], yesil: [0x1f2c26, 0x2f6b4a, 0.96], gri: [0x3a3f44, 0x6e757c, 0.96], mor: [0x221730, 0x5a2a8a, 0.9], turuncu: [0x141518, 0xe0701a, 0.7], beyaz: [0xb8b4aa, 0xdcd8d0, 0.5] }[this.get('koltuk')]; M.seatA.color.copy(LIN(C[0])); M.seatB.color.copy(LIN(C[1])); M.seatA.roughness = M.seatB.roughness = C[2]; }
    { const z = this.get('zemin'); M.floorM.userData.kind.value = { kaucuk: 0, ahsap: 1, koyuahsap: 1 }[z] === undefined ? 2 : z === 'kaucuk' ? 0 : 1; M.floorM.color.copy(LIN({ kaucuk: 0x3a3e43, ahsap: 0x8a5a33, hali: 0x7d1620, lacihali: 0x1a2a5c, siyahhali: 0x1c1d20, koyuahsap: 0x4a2c18 }[z])); M.floorM.roughness = /ahsap/.test(z) ? 0.45 : 0.95; }
    M.simitM.color.copy(LIN(this.opt('simit')[3])); M.simitM.roughness = this.get('simit') === 'ahsap' ? 0.25 : 0.7;
    { const z = this.get('sus'); M.dang.visible = z === 'hepsi' || z === 'boncuk'; M.fringe.visible = z === 'hepsi' || z === 'puskul'; }
    { const o = this.opt('isik'), c = LIN(o[3]); M.ledM.emissive.copy(c); M.liner.emissive.copy(c); M.amb = o[0] !== 'yok'; M.stripM.emissive.copy(M.amb ? c : LIN(0x5cc8ff)); }
    // perde: her camın iki yanında toplanmış kumaş + üstte kısa farbala
    { const o = this.opt('perde'); if (o[3]) {
      MT.curtain.color.copy(LIN(o[3])); const p = [], ix = [], sheet = (sd, z0, z1, y0, y1, amp) => { const n = Math.max(8, Math.round((z1 - z0) / 0.012)), b = p.length / 3; for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n, w = Math.sin(i / n * Math.PI * Math.round((z1 - z0) / 0.05) * 2) * amp; for (const y of [y0, y1]) p.push(sd * (M.sideX(y, z) * 0.93 + w), y, z); } for (let i = 0; i < n; i++) { const a = b + i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } };
      for (const [sd, W1] of [[1, M.wins.L], [-1, M.wins.R]]) for (const [a, b] of W1) { const w = Math.min(0.15, (b - a) * 0.22); sheet(sd, a, a + w, 1.47, 2.33, 0.014); sheet(sd, b - w, b, 1.47, 2.33, 0.014); sheet(sd, a, b, 2.22, 2.335, 0.01); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); P(new THREE.Mesh(g, MT.curtain)).receiveShadow = true;
    } }
    // ---------- ek parçalar ----------
    M.anim = [];
    const hue = (s) => (performance.now() / 1000 * s) % 1;
    { const f = { parlak: [0.38, 0.22, 1], mat: [0.78, 0.08, 0], metalik: [0.3, 0.72, 1], krom: [0.07, 1, 1] }[this.get('bitis')], p = M.paint; if (p.clearcoat !== f[2]) p.needsUpdate = true; p.roughness = f[0]; p.metalness = f[1]; p.clearcoat = f[2]; }
    if (this.get('neon') === 'gokkusagi') M.anim.push(() => { const h = hue(0.12); MT.neon.color.setHSL(h, 1, 0.5).multiplyScalar(2.6); MT.glow.color.setHSL(h, 1, 0.5); });
    { const z = this.get('isik'); if (z === 'gokkusagi') M.anim.push(() => { const h = hue(0.08); M.ledM.emissive.setHSL(h, 1, 0.5); M.liner.emissive.setHSL(h, 1, 0.5); }); else if (z === 'disko') M.anim.push(() => { const h = (Math.floor(performance.now() / 280) * 0.382) % 1; M.ledM.emissive.setHSL(h, 1, 0.5); M.liner.emissive.setHSL(h, 1, 0.5); }); }
    const E = new Bag(), Em = new Bag(), Ep = new Bag();
    // ön dudak: tamponun eğrisini izler
    { const o = this.get('dudak'); if (o !== 'yok') { const T = o === 'boyali' ? Ep : E, c = { siyah: 0x101214, kirmizi: 0xb3161c }[o] || 0xffffff; for (let i = 0; i < 16; i++) { const x = -0.9 + 1.8 * (i + 0.5) / 16, s = -1.84 * x * x * x; T.add(box, c, x, 0.285, 3.36 - 0.46 * Math.pow(Math.abs(x), 4), 0, -Math.atan(s), 0, 0.118 * Math.hypot(1, s), 0.035, 0.2); } } }
    // yan basamak
    { const o = this.get('basamak'); if (o !== 'yok') for (const s of [1, -1]) { const T = o === 'krom' ? Em : E, c = o === 'krom' ? 0xe2e6ea : 0x17191c; tube(T, c, 0.036, [s * 1.09, 0.36, -1.52], [s * 1.09, 0.36, 1.52]); for (const z of [-1.3, 0, 1.3]) tube(T, c, 0.022, [s * 1.09, 0.36, z], [s * 0.8, 0.4, z]); if (o === 'led') P(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 2.9), MT.led || (MT.led = new THREE.MeshBasicMaterial({ color: 0xe8f4ff, toneMapped: false })))).position.set(s * 1.126, 0.37, 0); } }
    // egzoz ucu (sesi de değiştirir)
    { const o = this.get('egzoz'), X = { stok: [], tek: [-0.6], cift: [-0.6, 0.6], dort: [-0.66, -0.53, 0.53, 0.66] }[o]; M.exP = o; for (const x of X) { tube(Em, 0xe2e6ea, 0.054, [x, 0.3, -3.9], [x, 0.3, -4.2]); Em.add(new THREE.TorusGeometry(0.05, 0.009, 8, 22), 0xf2f4f6, x, 0.3, -4.2); E.add(cyl(0.044, 0.044, 0.006, 20), 0x050505, x, 0.3, -4.2, Math.PI / 2); } }
    // ayna kapağı
    { const o = this.get('ayna'); if (o !== 'siyah') for (const s of [1, -1]) (o === 'krom' ? Em : o === 'boyali' ? Ep : E).add(rbox(0.285, 0.475, 0.075, 0.03), o === 'krom' ? 0xe2e6ea : o === 'kirmizi' ? 0xb3161c : 0xffffff, s * 1.24, 1.8, 1.528, 0, s > 0 ? 0.306 : -0.468); }
    // paçalık
    { const o = this.opt('pacalik'); if (o[3] !== undefined) for (const s of [1, -1]) for (const z of [-2.74, 1.6]) { E.add(rbox(0.4, 0.34, 0.016, 0.006), o[3], s * 0.8, 0.3, z); Em.add(box, 0xd5d9dd, s * 0.8, 0.15, z - 0.01, 0, 0, 0, 0.36, 0.022, 0.006); } }
    // tepe lambası
    if (this.get('tepe') === 'var') { const mk = () => new THREE.MeshStandardMaterial({ color: LIN(0xe07a10), emissive: LIN(0xff8a00), emissiveIntensity: 0.3, roughness: 0.2 }), L = MT.beacon || (MT.beacon = [mk(), mk()]); [0.5, -0.5].forEach((x, i) => { E.add(cyl(0.1, 0.11, 0.04, 22), 0x15171a, x, 2.81, -3.45); P(new THREE.Mesh(cyl(0.065, 0.085, 0.13, 20), L[i])).position.set(x, 2.89, -3.45); }); M.anim.push(() => { const t = performance.now() / 1000 % 0.9; L[0].emissiveIntensity = t < 0.1 || (t > 0.18 && t < 0.28) ? 9 : 0.25; L[1].emissiveIntensity = t > 0.45 && (t < 0.55 || (t > 0.63 && t < 0.73)) ? 9 : 0.25; }); }
    // büyük arka kanat
    if (this.get('arka') === 'kanat') { Ep.add(rbox(1.78, 0.045, 0.42, 0.018), 0xffffff, 0, 3.08, -3.8, 0.1); for (const s of [1, -1]) { E.add(rbox(0.03, 0.3, 0.46, 0.012), 0x101214, s * 0.9, 3.04, -3.8); E.add(rbox(0.04, 0.32, 0.16, 0.014), 0x101214, s * 0.5, 2.92, -3.78); } }
    // yan çıkartma
    { const o = this.get('cikartma'); if (o !== 'yok') { const C = this.stk || (this.stk = {}), m = C[o] || (C[o] = new THREE.MeshStandardMaterial({ map: this.sticker(o), transparent: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); for (const s of [1, -1]) { const q = P(new THREE.Mesh(new THREE.PlaneGeometry(0.57, 0.38), m)); q.position.set(s * 1.016, 1.06, -3.3); q.rotation.y = s * Math.PI / 2; } } }
    // iç: vites topuzu, zar, torpido süsü, yıldızlı tavan, yolcu ekranı
    { const o = this.opt('topuz'); if (o[3] !== undefined) { const m = o[0] === 'krom' ? MT.tube : MT.knob || (MT.knob = new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1 })); if (m === MT.tube) m.color.set(0xffffff); else m.color.copy(LIN(o[3])); P(new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 14), m), M.lever).position.set(0, 0.202, 0); } }
    { const z = this.get('sus'), K = M.dangBase || (M.dangBase = M.dang.children.slice()); for (const c of K) c.visible = z !== 'zar'; if (z === 'zar') { M.dang.visible = true; const D = new Bag(); [[0.035, -0.17], [-0.035, -0.21]].forEach(([x, y], i) => { tube(D, 0xe8e2d2, 0.002, [0, 0, 0], [x, y, 0]); D.add(rbox(0.055, 0.055, 0.055, 0.008), i ? 0xb3161c : 0xf4f4f0, x, y - 0.025, 0); const F = i ? [[0.014, 0.014], [-0.014, -0.014], [0.014, -0.014], [-0.014, 0.014]] : [[0.015, 0.015], [0, 0], [-0.015, -0.015]]; for (const [a, b] of F) for (const s of [1, -1]) { D.add(cyl(0.0055, 0.0055, 0.002, 10), i ? 0xffffff : 0x101010, x + a, y - 0.025 + b, s * 0.0278, Math.PI / 2); D.add(cyl(0.0055, 0.0055, 0.002, 10), i ? 0xffffff : 0x101010, x + s * 0.0278, y - 0.025 + b, a, 0, 0, Math.PI / 2); } }); P(D.mesh(MT.trim, M.dang, true), M.dang); } }
    { const o = this.get('torpido'), x = 0.02, y = 1.502, z = 1.95, SP = new THREE.SphereGeometry(1, 14, 10), D = new Bag();
      if (o === 'kopek') { D.add(SP, 0x8a5a33, x, y + 0.035, z + 0.02, 0, 0, 0, 0.034, 0.034, 0.055); for (const a of [1, -1]) D.add(SP, 0x8a5a33, x + a * 0.022, y + 0.012, z - 0.025, 0, 0, 0, 0.011, 0.014, 0.018); const H = new Bag(); H.add(SP, 0x9a683c, 0, 0.02, 0, 0, 0, 0, 0.03, 0.028, 0.031); H.add(SP, 0xc99a68, 0, 0.012, -0.028, 0, 0, 0, 0.015, 0.012, 0.018); H.add(SP, 0x101010, 0, 0.017, -0.046, 0, 0, 0, 0.005, 0.004, 0.004); for (const a of [1, -1]) { H.add(SP, 0x5a3820, a * 0.028, 0.016, 0.002, 0, 0, a * 0.3, 0.008, 0.02, 0.013); H.add(SP, 0x101010, a * 0.012, 0.028, -0.025, 0, 0, 0, 0.004, 0.005, 0.004); } const q = new THREE.Group(); q.position.set(x, y + 0.065, z - 0.03); M.body.add(q); q.add(new THREE.Mesh(H.geo(), MT.trim)); this.parts.push(q); M.anim.push(() => { const t = performance.now() / 1000; q.rotation.x = Math.sin(t * 5) * 0.06 - V.axS * 0.05 + Math.sin(t * 13) * Math.min(0.12, Math.abs(V.vx) * 0.01); q.rotation.z = V.ayS * 0.04; }); }
      else if (o === 'cicek') { D.add(cyl(0.026, 0.02, 0.05, 16), 0xb5532f, x, y + 0.025, z); for (let k = 0; k < 7; k++) { const a = k * 0.9, r = k ? 0.026 : 0, h = 0.09 + (k % 3) * 0.015; tube(D, 0x2f7a3a, 0.002, [x, y + 0.05, z], [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r]); D.add(SP, [0xe8324a, 0xf4c542, 0xf0f0f0][k % 3], x + Math.cos(a) * r, y + h, z + Math.sin(a) * r, 0, 0, 0, 0.013, 0.01, 0.013); } }
      else if (o === 'bayrak') { D.add(cyl(0.028, 0.032, 0.014, 20), 0x2a2d31, x, y + 0.007, z); tube(D, 0xd5d9dd, 0.0025, [x + 0.055, y, z], [x + 0.055, y + 0.15, z]); tube(D, 0x2a2d31, 0.003, [x, y + 0.004, z], [x + 0.055, y + 0.004, z]); const C = this.stk || (this.stk = {}), m = C.bm || (C.bm = new THREE.MeshStandardMaterial({ map: this.sticker('bayrak'), roughness: 0.8, side: THREE.DoubleSide })); const q = P(new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.073), m)); q.position.set(x, y + 0.112, z); q.rotation.y = Math.PI; }
      if (D.P.length) P(D.mesh(MT.trim, M.body, true)); }
    if (this.get('yildiz') === 'var') { const p = [], rn = (k) => { const v = Math.sin(k * 127.1) * 43758.5453; return v - Math.floor(v); }; for (let k = 0; k < 260; k++) p.push((rn(k) - 0.5) * 0.86, 2.712, -3.6 + rn(k + 500) * 3.5); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); P(new THREE.Points(q, MT.star || (MT.star = new THREE.PointsMaterial({ color: 0xdcecff, size: 0.008, toneMapped: false })))); }
    if (this.get('ekran') === 'var') { E.add(rbox(0.46, 0.25, 0.03, 0.01), 0x0c0d0f, -0.18, 2.57, 0.03); const m = MT.tv || (MT.tv = new THREE.MeshBasicMaterial({ map: W.labelTex(['♪ KANKA TV', W.mode === 'gez' ? 'İyi yolculuklar' : W.LINE.name], { w: 512, h: 270, bg: '#123a5c', fg: '#ffffff', border: '#ffd23f', font: ['bold 62px Segoe UI, Arial', '34px Segoe UI, Arial'] }) })); const q = P(new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.215), m)); q.position.set(-0.18, 2.57, 0.012); q.rotation.y = Math.PI; }
    // ses sistemi: tavan hoparlörleri, arkada subwoofer kabini. Koniler basla titrer
    { const o = this.get('ses'), con = []; const hop = (x, y, z, r, rx, ry, kon) => { Em.add(new THREE.TorusGeometry(r, r * 0.09, 10, 36), 0xc9ced4, x, y, z, rx, ry); const q = P(new THREE.Mesh(new THREE.SphereGeometry(r * 0.93, 26, 8, 0, Math.PI * 2, 0, Math.PI / 2), MT.koni || (MT.koni = SM({ color: LIN(0x17181b), roughness: 0.6, envMapIntensity: 0.4 })))); q.scale.y = 0.28; q.position.set(x, y, z); q.rotation.set(rx + Math.PI / 2, 0, 0); if (kon) con.push([q, z]); };
      if (o !== 'stok') for (const z of [-0.6, -3.1]) for (const s of [1, -1]) { E.add(cyl(0.085, 0.095, 0.03, 26), 0x111315, s * 0.62, 2.645, z); Em.add(new THREE.TorusGeometry(0.066, 0.006, 8, 28), 0xc9ced4, s * 0.62, 2.628, z, Math.PI / 2); }
      M.sesK = con; if (o === 'sub' || o === 'konser') this.kabin(o, E, Em, hop, P, MT); if (con.length && !this.sv) M.anim.push(() => { const k = CP.kick * Math.sin(performance.now() * 0.19) * 0.02; for (const [q, z] of con) q.position.z = z + k; }); }
    if (E.P.length) P(E.mesh(MT.trim, M.body, true)); if (Em.P.length) P(Em.mesh(MT.metal, M.body, true)); if (Ep.P.length) P(new THREE.Mesh(Ep.geo(), M.paint)).castShadow = true;
    // güç: tork, fren, yol tutuş, vites süresi, hasar
    V.pf = { t: { stok: 1, yazilim: 1.15, turbo: 1.3, canavar: 1.5 }[this.get('motor')], b: { stok: 1, spor: 1.15, seramik: 1.3 }[this.get('fren')], g: { stok: 1, spor: 1.1, yaris: 1.22 }[this.get('lastik')], s: { stok: 1, hizli: 0.65, spor: 0.4 }[this.get('sanz')], d: { yok: 1, saglam: 0.65, zirh: 0.4 }[this.get('koruma')] };
    { const o = this.opt('yaziR'); if (o[3] !== undefined) M.backM.color.copy(LIN(o[3])); }
    this.texts(this.plate(s.plate), s.back === undefined ? 'Maşallah' : s.back);
  },
  texts(pl, bk) {
    const M = (this.vn || G.van).m, yf = this.get('yaziF'), key = pl + '|' + bk + '|' + yf; if (key === this.tk) return; this.tk = key; const set = (m, t) => { if (m.map) m.map.dispose(); m.map = t; m.needsUpdate = true; };
    set(M.plateM, W.labelTex([pl], { w: 512, h: 120, bg: '#ffffff', fg: '#111', font: `bold ${pl.length > 9 ? 76 : 88}px Segoe UI, Arial`, border: '#111' }));
    set(M.backM, W.labelTex([bk], { w: 1024, h: 180, bg: null, fg: '#ffffff', font: { klasik: 'italic bold #px Georgia, serif', el: 'bold #px Segoe Script, cursive', kalin: '900 #px Impact, Arial Black, sans-serif', duz: 'bold #px Segoe UI, Arial' }[yf].replace('#', bk.length > 14 ? 78 : yf === 'el' ? 100 : 120) })); M.backMesh.visible = !!bk;
  },

  kabin(o, E, Em, hop, P, MT) {
    const w = o === 'konser' ? 1.5 : 0.62, h = o === 'konser' ? 0.5 : 0.4, y = 2.06, z = -3.62;
    E.add(rbox(w, h, 0.3, 0.02), 0x1b1c20, 0, y, z - 0.16); for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) E.add(rbox(0.04, h + 0.06, 0.34, 0.01), 0x0c0d0f, x, y, z - 0.16); for (const x of o === 'konser' ? [-0.48, 0, 0.48] : [0]) hop(x, y, z + 0.004, o === 'konser' ? 0.2 : 0.165, 0, 0, true);
    const m = MT.sesL || (MT.sesL = new THREE.MeshBasicMaterial({ color: 0xff3050, toneMapped: false })); for (const s of [1, -1]) P(new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.008, 0.008), m)).position.set(0, y + s * (h / 2 - 0.012), z);
  },

  // yan çıkartma resimleri
  sticker(k) {
    return cTex(384, 256, (x, w, h) => {
      x.clearRect(0, 0, w, h); const star = (cx, cy, r, rot) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, q = i % 2 ? r * 0.382 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); };
      if (k === 'bayrak') { x.fillStyle = '#e30a17'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.beginPath(); x.arc(128, 128, 64, 0, 7); x.fill(); x.fillStyle = '#e30a17'; x.beginPath(); x.arc(144, 128, 51.2, 0, 7); x.fill(); x.fillStyle = '#fff'; star(213, 128, 32, Math.PI); }
      else if (k === 'nazar') for (const [r, c] of [[120, '#123f9e'], [78, '#ffffff'], [52, '#56b4e8'], [26, '#0a0a0a']]) { x.fillStyle = c; x.beginPath(); x.arc(w / 2, h / 2, r, 0, 7); x.fill(); }
      else if (k === 'kalp') { x.fillStyle = '#e0202e'; x.strokeStyle = '#fff'; x.lineWidth = 10; x.beginPath(); x.moveTo(192, 232); x.bezierCurveTo(40, 130, 70, 20, 140, 24); x.bezierCurveTo(170, 26, 186, 48, 192, 68); x.bezierCurveTo(198, 48, 214, 26, 244, 24); x.bezierCurveTo(314, 20, 344, 130, 192, 232); x.closePath(); x.fill(); x.stroke(); }
      else if (k === 'yildiz') { x.fillStyle = '#f2c21b'; star(192, 136, 118, -Math.PI / 2); }
      else if (k === 'alev') { for (const [c, s] of [['#c4161c', 1], ['#f07a1a', 0.74], ['#ffd23f', 0.46]]) { x.fillStyle = c; x.beginPath(); x.moveTo(192 - 110 * s, 236); x.bezierCurveTo(192 - 170 * s, 236 - 110 * s, 192 - 60 * s, 236 - 110 * s, 192 - 70 * s, 236 - 190 * s); x.bezierCurveTo(192 - 10 * s, 236 - 160 * s, 192 - 10 * s, 236 - 190 * s, 192 + 10 * s, 236 - 222 * s); x.bezierCurveTo(192 + 30 * s, 236 - 150 * s, 192 + 60 * s, 236 - 150 * s, 192 + 80 * s, 236 - 180 * s); x.bezierCurveTo(192 + 70 * s, 236 - 110 * s, 192 + 170 * s, 236 - 90 * s, 192 + 110 * s, 236); x.closePath(); x.fill(); } }
      else { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#101214'; x.beginPath(); x.ellipse(192, 128, 180, 112, 0, 0, 7); x.fill(); x.strokeStyle = '#f2c21b'; x.lineWidth = 8; x.stroke(); x.fillStyle = '#f2c21b'; x.font = 'bold 108px Segoe UI, Arial'; x.fillText(CITY.ist ? '34' : '16', 192, 100); x.font = 'bold 42px Segoe UI, Arial'; x.fillText(CITY.ist ? 'İSTANBUL' : 'BURSA', 192, 182); }
    });
  },

  // ---------- vitrin ekranı ----------
  open() {
    this.pv = null; this.cat = 'dis'; this.view = 'arka'; G.gar = { yaw: van.yaw + 0.75, pitch: 0.16, dist: 8.2, iy: 0, ip: 0, gece: false, hold: 0 };
    $('menu').classList.add('hidden'); $('garage').classList.remove('hidden'); this.render();
  },
  close() { this.pv = null; G.gar = null; this.apply(); van.setInside(false); DAY.set(G.clock, true); $('garage').classList.add('hidden'); showMenu(); },
  render() {
    const s = G.save; $('gMoney').textContent = U.money(s.money);
    for (const b of $('gTabs').children) b.classList.toggle('on', b.dataset.c === this.cat);
    $('gNight').textContent = G.gar.gece ? '☀️ Gündüz bak' : '🌙 Gece bak';
    const box = $('gList'), top = box.scrollTop;
    const L = MODS.filter(m => m.cat === this.cat).map(m => `<h3>${m.name}</h3><div class="gopts">${m.opts.map(o => { const on = this.get(m.k) === o[0], own = this.owned(m.k, o); return `<button data-k="${m.k}" data-id="${o[0]}" class="${on ? 'on' : ''}">${o[3] !== undefined ? `<i style="background:#${o[3].toString(16).padStart(6, '0')}"></i>` : ''}<b>${o[1]}</b><small>${own ? (on ? 'Takılı' : 'Senin') : U.money(o[2])}</small></button>`; }).join('')}</div>`).join('');
    if (this.cat === 'yazi') {
      box.innerHTML = L + '<label class="lbl" for="gPlate">Plaka</label><input id="gPlate" type="text" maxlength="11"><label class="lbl" for="gBack">Arka kapı yazısı (boş bırakabilirsin)</label><input id="gBack" type="text" maxlength="24">';
      $('gPlate').value = this.plate(s.plate); $('gBack').value = s.back === undefined ? 'Maşallah' : s.back;
      $('gPlate').oninput = e => { s.plate = this.plate(e.target.value); this.apply(); persist(); }; $('gBack').oninput = e => { s.back = e.target.value.slice(0, 24); this.apply(); persist(); };
    } else {
      box.innerHTML = L;
    }
    for (const b of box.querySelectorAll('button')) b.onclick = () => this.pick(b.dataset.k, b.dataset.id);
    box.scrollTop = top;
    const pv = this.pv, buy = $('gBuy'); buy.classList.toggle('hidden', !pv);
    if (pv) { const M = MODS.find(q => q.k === pv.k), o = M.opts.find(q => q[0] === pv.id), eks = o[2] - s.money; buy.disabled = eks > 0; buy.textContent = eks > 0 ? `${o[1]}: ${U.money(eks)} eksik` : `${o[1]} satın al · ${U.money(o[2])}`; }
  },
  pick(k, id) {
    const s = G.save, M = MODS.find(q => q.k === k), o = M.opts.find(q => q[0] === id); if (M.view) this.view = M.view; if (M.aci !== undefined) { G.gar.yaw = van.yaw + M.aci; G.gar.hold = 5; }
    if (this.owned(k, o)) { this.pv = null; this.set(k, id); } else this.pv = { k, id };
    this.apply(); this.render(); if (k === 'egzoz' || k === 'motor') this.rev(); else if (k === 'ses') { Sound.init(); CP.demo(); }
  },
  // garajda egzozu dinlet: iki kısa gaz, bir uzun
  rev() { Sound.init(); if (!Sound.ctx) return; Sound.out.gain.value = G.save.vol / 100; G.gar.rev = 0; G.gar.rpm = 800; },
  revTick(dt) {
    const g = G.gar; if (g.rev === undefined) return; g.rev += dt; const t = g.rev, thr = t > 0.5 && t < 0.95 || t > 1.5 && t < 1.95 || t > 2.6 && t < 4 ? 1 : 0; if (t > 5.6) { g.rev = undefined; Sound.update(null, 0, false); return; }
    g.rpm += ((thr ? 3700 : 800) - g.rpm) * (1 - Math.exp(-dt * (thr ? 4.5 : 2.6))); Sound.inside = false; Sound.carList = null; Sound.update({ rpm: g.rpm, thr, vx: 0, vy: 0, brk: 0, shiftT: 0, x: 400, m: van.m, pf: van.pf }, dt, true);
  },
  set(k, id) { const s = G.save; if (k === 'boya') s.color = id; else { s.mods = s.mods || {}; s.mods[k] = id; } persist(); },
  buy() {
    const pv = this.pv, s = G.save; if (!pv) return; const o = MODS.find(q => q.k === pv.k).opts.find(q => q[0] === pv.id); if (s.money < o[2]) return;
    s.money -= o[2]; if (pv.k === 'boya') s.owned.push(pv.id); else (s.ownedMods = s.ownedMods || []).push(pv.k + ':' + pv.id);
    this.pv = null; this.set(pv.k, pv.id); this.apply(); this.render(); if (Sound.ctx) Sound.ding();
  },
  bind() {
    $('gOpen').onclick = () => this.open(); $('gClose').onclick = () => this.close(); $('gBuy').onclick = () => this.buy();
    $('gNight').onclick = () => { G.gar.gece = !G.gar.gece; this.render(); };
    for (const b of $('gTabs').children) b.onclick = () => { this.cat = b.dataset.c; this.pv = null; this.apply(); $('gList').scrollTop = 0; this.render(); if (this.cat === 'yazi') G.gar.yaw = van.yaw + Math.PI + 0.35; };
    const cv = $('c'); let id = null, x = 0, y = 0;
    cv.addEventListener('pointerdown', e => { if (!G.gar || id !== null) return; id = e.pointerId; x = e.clientX; y = e.clientY; try { cv.setPointerCapture(id); } catch (q) { } });
    cv.addEventListener('pointermove', e => { const g = G.gar; if (!g || e.pointerId !== id) return; const dx = (e.clientX - x) * 0.007, dy = (e.clientY - y) * 0.005; x = e.clientX; y = e.clientY; g.hold = 6; g.yaw -= dx; g.pitch = U.clamp(g.pitch + dy, 0.02, 1.1); g.iy = U.clamp(g.iy + dx, -1.6, 1.6); g.ip = U.clamp(g.ip - dy, -0.7, 0.6); });
    for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { if (e.pointerId === id) id = null; });
    cv.addEventListener('wheel', e => { if (G.gar) { e.preventDefault(); G.gar.dist = U.clamp(G.gar.dist * Math.exp(e.deltaY * 0.001), 4.6, 13); } }, { passive: false });
  },
  cam(dt) {
    const g = G.gar, ic = this.cat === 'ic'; this.revTick(dt); van.setInside(ic); van.m.hands.visible = false; g.hold -= dt; if (g.hold < 0 && (this.cat === 'dis' || this.cat === 'guc')) g.yaw += dt * 0.1;
    const off = innerWidth > 900 ? -0.15 : -0.2; camera.setViewOffset(innerWidth, innerHeight, innerWidth * off, 0, innerWidth, innerHeight); G.viewOff = true;
    if (ic) {
      van.m.g.updateMatrixWorld(); const on = this.view === 'on', geri = this.view === 'geri', b = on || geri ? 0 : Math.PI, a = b - g.iy;
      tmpV.set(on ? 0.42 : 0.05, on ? 2.08 : 2.12, on ? 0.3 : geri ? -1.9 : 0.95); tmpL.set(tmpV.x + Math.sin(a) * 5, tmpV.y + (g.ip - (on ? 0.3 : geri ? -0.12 : 0.2)) * 5, tmpV.z + Math.cos(a) * 5); van.m.body.localToWorld(tmpV); van.m.body.localToWorld(tmpL);
      camera.position.copy(tmpV); camera.lookAt(tmpL); if (camera.fov !== 76) { camera.fov = 76; camera.updateProjectionMatrix(); } return;
    }
    const d = g.dist, cp = Math.cos(g.pitch); camera.position.set(van.x + Math.sin(g.yaw) * d * cp, 0, van.z + Math.cos(g.yaw) * d * cp); camera.position.y = Math.max(van.y + 1.2 + Math.sin(g.pitch) * d, terrainH(camera.position.x, camera.position.z) + 0.5);
    camera.lookAt(van.x, van.y + 1.35, van.z); if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
  }
};
