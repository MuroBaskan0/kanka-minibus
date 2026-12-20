'use strict';
// ---------------------------------------------------------------------------
// Sprinter tipi uzun şasi, yüksek tavan minibüs: model + sürüş fiziği
// Yerel eksen: +z ileri, +x sol (sürücü tarafı), -x sağ (sürgülü kapı tarafı)
// ---------------------------------------------------------------------------
// aynı noktadaki yüz normallerini (açı sınırı içinde) ortala: yuvarlak yüzeyler pürüzsüz görünür
function smoothN(g, deg) {
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position.array, nf = p.length / 9, F = new Float32Array(nf * 3), m = new Map(), kk = new Array(nf * 3), cs = Math.cos((deg || 45) * Math.PI / 180);
  for (let f = 0; f < nf; f++) {
    const o = f * 9, ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2], vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2];
    F[f * 3] = uy * vz - uz * vy; F[f * 3 + 1] = uz * vx - ux * vz; F[f * 3 + 2] = ux * vy - uy * vx;
    for (let c = 0; c < 3; c++) { const q = o + c * 3, k = Math.round(p[q] * 800) + '_' + Math.round(p[q + 1] * 800) + '_' + Math.round(p[q + 2] * 800); kk[f * 3 + c] = k; const L = m.get(k); if (L) L.push(f); else m.set(k, [f]); }
  }
  const N = new Float32Array(p.length);
  for (let f = 0; f < nf; f++) {
    const a = F[f * 3], b = F[f * 3 + 1], c = F[f * 3 + 2], l = Math.hypot(a, b, c) || 1e-9;
    for (let k = 0; k < 3; k++) {
      let x = 0, y = 0, z = 0;
      for (const h of m.get(kk[f * 3 + k])) { const A = F[h * 3], B = F[h * 3 + 1], C = F[h * 3 + 2], L = Math.hypot(A, B, C) || 1e-9; if ((A * a + B * b + C * c) / (L * l) > cs) { x += A; y += B; z += C; } }
      const L = Math.hypot(x, y, z) || 1, o = (f * 3 + k) * 3; N[o] = x / L || 0; N[o + 1] = y / L || 0; N[o + 2] = z / L || 0;
    }
  }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
// parçaları tek modelde topla (renk köşe başına): çok detay, az çizim
class Bag {
  constructor() { this.P = []; this.N = []; this.C = []; }
  add(geo, col, x, y, z, rx, ry, rz, sx, sy, sz) {
    const q = geo.index ? geo.toNonIndexed() : geo.clone(); q.applyMatrix4(M4(x || 0, y || 0, z || 0, rx, ry, rz, sx, sy, sz));
    const p = q.attributes.position.array, n = q.attributes.normal.array, c = vcol(col); if ((sx || 1) * (sy || 1) * (sz || 1) < 0) for (let i = 0; i < p.length; i += 9) for (let k = 3; k < 6; k++) { let t = p[i + k]; p[i + k] = p[i + k + 3]; p[i + k + 3] = t; t = n[i + k]; n[i + k] = n[i + k + 3]; n[i + k + 3] = t; }
    for (let i = 0; i < p.length; i += 3) { this.P.push(p[i], p[i + 1], p[i + 2]); this.N.push(n[i], n[i + 1], n[i + 2]); this.C.push(c[0], c[1], c[2]); }
    return this;
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); return g; }
  mesh(mat, parent, cast, ao) { if (ao) for (let i = 0; i < this.P.length; i += 3) { const k = ao(this.P[i], this.P[i + 1], this.P[i + 2]) * (this.N[i + 1] < -0.5 ? 0.6 : 1); this.C[i] *= k; this.C[i + 1] *= k; this.C[i + 2] *= k; } const m = new THREE.Mesh(this.geo(), mat); m.castShadow = !!cast; m.receiveShadow = true; parent.add(m); return m; }
}
// yakından bakınca görünen malzeme dokusu (kumaş, deri, zemin): resimsiz, parçanın kendi konumundan hesaplanır
const DETAIL = {
  grain: 'float g=n2(vLP.xy*420.+vLP.z*310.)*.6+n2(vLP.zy*210.)*.4;diffuseColor.rgb*=1.+(g-.5)*.34*fd;',
  fabric: 'float w=sin((vLP.x+vLP.z)*1400.)*sin(vLP.y*1400.+vLP.z*900.);diffuseColor.rgb*=1.+w*.2*fd;diffuseColor.rgb*=.88+.24*n2(vLP.xy*38.+vLP.z*31.);',
  pattern: 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.82)*.8;vec2 q=vec2(vLP.x*52.,(vLP.y+vLP.z*.8)*52.);vec2 c=floor(q),r=fract(q)-.5;float h0=h1(c);float d0=smoothstep(.03,-.03,abs(r.x)+abs(r.y)-.1-h0*.22);diffuseColor.rgb*=mix(1.,mix(1.75,.45,step(.45,h0)),d0*.6);diffuseColor.rgb*=.9+.2*n2(vLP.xy*21.+vLP.z*17.);float w=sin((vLP.x+vLP.z)*1400.)*sin(vLP.y*1400.+vLP.z*900.);diffuseColor.rgb*=1.+w*.2*fd;',
  liner: 'float s=.56-abs(fract((vLP.z+3.96)/1.12)-.5)*1.12;diffuseColor.rgb*=mix(.55,1.,smoothstep(.001,.006,s));diffuseColor.rgb*=1.+(n2(vLP.xz*330.+vLP.y*270.)-.5)*.2*fd;diffuseColor.rgb*=.95+.1*n2(vLP.xz*9.+vLP.y*7.);diffuseColor.rgb*=mix(.6,1.,smoothstep(0.,.42,length(vec2(vLP.y-2.5,abs(vLP.x)-.84))));',
  panel: 'float s=.56-abs(fract((vLP.z+3.96)/1.12)-.5)*1.12;diffuseColor.rgb*=mix(.4,1.,smoothstep(.001,.006,s));float hl=abs(vLP.y-1.02);diffuseColor.rgb*=mix(.4,1.,smoothstep(.002,.007,hl));float gk=n2(vLP.zy*420.)*.6+n2(vLP.zy*190.)*.4;diffuseColor.rgb*=1.+(gk-.5)*(vLP.y<1.02?.8:.3)*fd;if(vLP.y<1.02)diffuseColor.rgb*=.7;diffuseColor.rgb*=mix(.35,1.,smoothstep(.5,1.35,vLP.y));',
  floor: 'float k0=1.;if(uK<.5){k0=.82+.25*smoothstep(.1,.3,abs(fract(vLP.x*24.)-.5));k0*=.9+.2*n2(vLP.xz*60.);}else if(uK<1.5){float b=floor(vLP.x/.12);float z=vLP.z+h1(vec2(b,3.))*1.4;float s=smoothstep(.0,.03,abs(fract(vLP.x/.12)-.5)*-1.+.5)*smoothstep(0.,.004,abs(fract(z/1.4)-.5)*-1.+.5);k0=(.7+.35*h1(vec2(b,floor(z/1.4))))*(.82+.3*n2(vec2(vLP.x*150.,z*7.)))*mix(.35,1.,s);}else{k0=.7+.5*n2(vLP.xz*260.);float e=abs(abs(vLP.x+.2)-.26);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.36,.08),step(e,.012));}diffuseColor.rgb*=k0*mix(.45,1.,smoothstep(.97,.4,abs(vLP.x)));'
};
function detail(m, kind) {
  const u = m.userData.kind = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uK = u; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;uniform float uK;float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{float fd=1.-smoothstep(.0008,.0026,length(fwidth(vLP)));' + DETAIL[kind] + '}');
  };
  m.customProgramCacheKey = () => 'van_' + kind; return m;
}
// köşeleri yuvarlak kutu
const RBC = new Map();
function rbox(w, h, d, r) {
  r = Math.min(r || 0.02, w / 2.2, h / 2.2, d / 2.2); const k = [w, h, d, r].join(); if (RBC.has(k)) return RBC.get(k);
  const a = w / 2 - r, b = h / 2 - r, q = Math.min(r, a * 0.95, b * 0.95), s = new THREE.Shape();
  s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.quadraticCurveTo(a, -b, a, -b + q); s.lineTo(a, b - q); s.quadraticCurveTo(a, b, a - q, b); s.lineTo(-a + q, b); s.quadraticCurveTo(-a, b, -a, b - q); s.lineTo(-a, -b + q); s.quadraticCurveTo(-a, -b, -a + q, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: r < 0.0085 ? 1 : r < 0.02 ? 2 : 3, curveSegments: r < 0.0085 ? 1 : r < 0.02 ? 2 : 4 }); g.translate(0, 0, -(d - 2 * r) / 2);
  const o = smoothN(g, 50); RBC.set(k, o); return o;
}
const cyl = (r0, r1, h, n) => new THREE.CylinderGeometry(r0, r1, h, n || 14);
// iki nokta arası boru
function tube(bag, col, r, a, b) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), g = cyl(r, r, L, 10); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))); const m = A.add(B).multiplyScalar(0.5); bag.add(g, col, m.x, m.y, m.z); }

// oturan / ayakta yolcu modeli
function sitter(stand, driver) {
  const b = new Bag(), sh = driver ? 0xe8edf2 : U.pick(SHIRTS), pn = U.pick(PANTS), sk = U.pick(SKIN), hr = U.pick(HAIR), S = new THREE.SphereGeometry(1, 14, 10), C = new THREE.CylinderGeometry(1, 0.86, 1, 12);
  b.add(C, sh, 0, 0.3, 0, 0, 0, 0, 0.2, 0.5, 0.125); b.add(S, sh, 0, 0.53, 0, 0, 0, 0, 0.215, 0.085, 0.125);
  b.add(C, sk, 0, 0.64, 0, 0, 0, 0, 0.05, 0.1, 0.05); b.add(S, sk, 0, 0.76, 0.012, 0, 0, 0, 0.092, 0.122, 0.105); b.add(S, sk, 0, 0.745, 0.115, 0, 0, 0, 0.016, 0.022, 0.02);
  b.add(S, hr, 0, 0.79, -0.016, 0, 0, 0, 0.1, 0.112, 0.112);
  for (const s of [1, -1]) {
    if (stand) { b.add(C, pn, s * 0.09, -0.38, 0, 0, 0, 0, 0.078, 0.86, 0.085); b.add(rbox(0.1, 0.08, 0.26, 0.03), 0x1c1c1e, s * 0.09, -0.84, 0.05); b.add(C, sh, s * 0.245, 0.34, 0, 0, 0, s * 0.08, 0.052, 0.4, 0.052); b.add(C, sk, s * 0.262, 0.08, 0.02, 0, 0, 0, 0.038, 0.2, 0.038); }
    else {
      b.add(C, pn, s * 0.1, 0.03, 0.2, 1.5, 0, 0, 0.08, 0.44, 0.08); b.add(C, pn, s * 0.1, -0.2, 0.41, 0, 0, 0, 0.062, 0.44, 0.066); b.add(rbox(0.1, 0.08, 0.26, 0.03), 0x1c1c1e, s * 0.1, -0.43, 0.46);
      if (driver) { b.add(C, sh, s * 0.24, 0.4, 0.13, -0.95, 0, s * 0.1, 0.05, 0.3, 0.05); b.add(C, sk, s * 0.2, 0.34, 0.38, -1.5, 0, s * -0.2, 0.038, 0.28, 0.038); }
      else { b.add(C, sh, s * 0.235, 0.38, 0.03, -0.25, 0, 0, 0.05, 0.3, 0.05); b.add(C, sk, s * 0.2, 0.2, 0.16, -1.25, 0, s * 0.3, 0.037, 0.26, 0.037); }
    }
  }
  if (driver) { b.add(S, 0x2b1d14, 0, 0.715, 0.1, 0, 0, 0, 0.042, 0.013, 0.02); b.add(S, 0x22262b, 0, 0.84, 0, 0, 0, 0, 0.108, 0.05, 0.115); b.add(rbox(0.15, 0.015, 0.12, 0.007), 0x22262b, 0, 0.83, 0.13); }
  return b.geo();
}

function buildVan(colorHex) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const body = new THREE.Group(); g.add(body);
  const SM = (o) => new THREE.MeshStandardMaterial(o);
  const paint = new THREE.MeshPhysicalMaterial({ color: LIN(colorHex), roughness: 0.38, metalness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05 });
  const dark = SM({ color: LIN(0x1c1e21), roughness: 0.72 }), black = SM({ color: LIN(0x07090b), roughness: 0.1, metalness: 0.25 });
  const glass = SM({ color: LIN(0x10191f), roughness: 0.04, metalness: 0.55, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false });
  const glassF = SM({ color: LIN(0x1a262c), roughness: 0.03, metalness: 0.5, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false });
  const chrome = SM({ color: LIN(0xd5d9dd), roughness: 0.14, metalness: 1 });
  const trim = SM({ vertexColors: true, roughness: 0.74 }), soft = SM({ vertexColors: true, roughness: 0.96 }), metal = SM({ vertexColors: true, roughness: 0.26, metalness: 0.9 });
  const trimI = detail(SM({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.55 }), 'grain'), seatA = detail(SM({ vertexColors: true, roughness: 0.96, envMapIntensity: 0.55 }), 'fabric'), seatB = detail(SM({ vertexColors: true, roughness: 0.96, envMapIntensity: 0.55 }), 'pattern'), floorM = detail(SM({ color: LIN(0x3a3e43), roughness: 0.95, envMapIntensity: 0.5 }), 'floor'), simitM = detail(SM({ color: LIN(0x1a1c1f), roughness: 0.7 }), 'grain');
  const liner = detail(SM({ envMapIntensity: 0.55, color: LIN(0xbdb9ae), roughness: 1, emissive: LIN(0xfff0d0), emissiveIntensity: 0, side: THREE.DoubleSide }), 'liner'), panel = detail(SM({ color: LIN(0x565a5f), roughness: 0.95, envMapIntensity: 0.45, side: THREE.DoubleSide }), 'panel');
  const headM = SM({ color: LIN(0xffffff), emissive: LIN(0xfff3d6), emissiveIntensity: 0.4, roughness: 0.15 });
  const tailM = SM({ color: LIN(0x8a0d0d), emissive: LIN(0xff1a0a), emissiveIntensity: 0.35, roughness: 0.15 });
  const ambM = SM({ color: LIN(0xe07a10), emissive: LIN(0xff8a00), emissiveIntensity: 0.12, roughness: 0.15 });
  const revM = SM({ color: LIN(0xe8e8e8), emissive: LIN(0xffffff), emissiveIntensity: 0, roughness: 0.2 });
  const ledM = SM({ color: LIN(0xffffff), emissive: LIN(0xfff2dc), emissiveIntensity: 0.6 });
  const add = (geo, m, x, y, z, parent) => { const ms = new THREE.Mesh(geo, m); ms.position.set(x, y, z); (parent || body).add(ms); return ms; };

  // ================= GÖVDE: kesitlerden örülen kabuk =================
  const lin = (T, z) => { if (z <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (z <= T[i][0]) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]); } return T[T.length - 1][1]; };
  const HT = [[-3.96, 2.7], [-3.9, 2.755], [-3.78, 2.785], [0.9, 2.785], [1.05, 2.765], [1.18, 2.7], [1.28, 2.585], [1.5, 2.335], [1.75, 2.045], [2.0, 1.75], [2.2, 1.515], [2.3, 1.47], [2.5, 1.425], [2.75, 1.36], [2.95, 1.29], [3.08, 1.225], [3.18, 1.13], [3.25, 0.98], [3.285, 0.75]];
  const WT = [[-3.96, 0.965], [-3.9, 0.99], [-3.8, 1], [1.9, 1], [2.2, 0.992], [2.5, 0.975], [2.75, 0.945], [2.95, 0.9], [3.08, 0.84], [3.18, 0.765], [3.25, 0.68], [3.285, 0.6]];
  const DT = [[0.9, 0.265], [1.28, 0.16], [1.6, 0.11], [2.2, 0.08], [3.1, 0.1], [3.285, 0.12]];
  const SY = [0.4, 0.62, 0.79, 1.14, 1.46, 2.34, 2.52], SX = [0.95, 0.995, 1.006, 1.0, 0.985, 0.928, 0.87];
  const xAt = (y) => { for (let i = 1; i < 7; i++) if (y <= SY[i]) return SX[i - 1] + (SX[i] - SX[i - 1]) * U.clamp((y - SY[i - 1]) / (SY[i] - SY[i - 1]), 0, 1); return SX[6]; };
  const AR = 0.47, arch = (z) => { let b = 0.4; for (const w of [2.15, -2.15]) { const d = Math.abs(z - w); if (d < AR) b = Math.max(b, 0.36 + Math.sqrt(AR * AR - d * d)); } return b; };
  const TOP = [[0.9, 0.53], [0.69, 0.83], [0.34, 0.965], [0, 1]];
  const sec = (z) => { const H = lin(HT, z), w = lin(WT, z), yS = Math.min(2.52, H - lin(DT, z)), b = arch(z), o = []; for (let l = 0; l < 7; l++) { const y = U.clamp(SY[l], Math.min(b, yS), yS); o.push([xAt(y) * w, y]); } const xs = o[6][0]; for (const [kx, ky] of TOP) o.push([xs * kx, yS + (H - yS) * ky]); return o; };
  const WL = [[-3.62, -2.62], [-2.5, -1.5], [-1.38, -0.4], [-0.28, 0.4]], WRr = [[-3.62, -2.62], [-2.5, -1.5], [-1.38, -1.03]], DZ = [-0.945, 0.405], DW = [-0.85, 0.31];
  let ZS = [-3.96, -3.93, -3.9, -3.84, -3.78, -3.2, 0.52, 0.62, 0.9, 0.97, 1.05, 1.12, 1.18, 1.23, 1.28, 1.39, 1.5, 1.62, 1.75, 1.87, 2.0, 2.1, 2.2, 2.3, 2.4, 2.5, 2.62, 2.75, 2.85, 2.95, 3.02, 3.08, 3.13, 3.18, 3.22, 3.25, 3.285, ...DZ, ...DW];
  for (const [a, b] of WL.concat(WRr)) ZS.push(a, b); for (const w of [2.15, -2.15]) for (let k = 0; k <= 12; k++) ZS.push(w - AR * Math.cos(k / 12 * Math.PI)); ZS = [...new Set(ZS.map(z => Math.round(z * 1e4) / 1e4))].sort((a, b) => a - b);
  const SC = ZS.map(sec), T = {}, tri = (k, a, b, c) => { (T[k] || (T[k] = [])).push(...a, ...b, ...c); };
  // dışa (ya da iç kaplama için içe) bakan dörtgen
  const quad = (k, a, b, c, d, inn) => {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const cx = (a[0] + c[0]) / 2, cy = (a[1] + c[1]) / 2 - 1.4, cz = (a[2] + c[2]) / 2, oz = cz - U.clamp(cz, -3.7, 2.3); let s = nx * cx + ny * cy * 0.6 + nz * oz * 3; if (inn) s = -s;
    if (s >= 0) { tri(k, a, b, c); tri(k, a, c, d); } else { tri(k, a, c, b); tri(k, a, d, c); }
  };
  const inR = (L, z) => L.some(([a, b]) => z > a && z < b);
  for (let i = 0; i + 1 < ZS.length; i++) for (const sd of [1, -1]) for (let l = 0; l < 10; l++) {
    const z0 = ZS[i], z1 = ZS[i + 1], zm = (z0 + z1) / 2, A = SC[i], B = SC[i + 1], P = (S, k, z, f) => [S[k][0] * sd * (f || 1), S[k][1], z];
    const a = P(A, l, z0), b = P(A, l + 1, z0), c = P(B, l + 1, z1), d = P(B, l, z1); if (Math.abs(a[1] - b[1]) + Math.abs(c[1] - d[1]) < 1e-4 && l < 6) continue;
    const isD = sd < 0 && zm > DZ[0] && zm < DZ[1] && l >= 1 && l <= 5; let k = 'paint';
    if (l === 0 && zm < 2.7) k = 'dark'; else if (l === 1 && zm < 2.62) k = 'dark';
    else if (l === 4 && zm > -3.74 && zm < 2.2) k = isD ? (zm > DW[0] && zm < DW[1] ? 'glass' : 'black') : zm > 0.62 && zm < 2.1 ? 'glassF' : zm > 0.52 && zm < 0.62 ? 'paint' : inR(sd > 0 ? WL : WRr, zm) ? 'glass' : 'black';
    else if (l >= 7 && zm > 1.28 && zm < 2.2) k = 'glassF'; else if (l >= 6 && zm > 2.2 && zm < 2.3) k = 'dark';
    quad((isD ? 'D' : '') + k, a, b, c, d);
    // iç kaplama
    if (zm < 2.1 && zm > -3.9 && k !== 'glass' && k !== 'glassF') { const f = (S, n, z) => { const q = P(S, n, z, 0.955); q[1] -= n > 5 ? 0.045 : 0; return q; }; quad((isD ? 'D' : '') + (l < 4 ? 'panel' : zm > 1.2 ? 'panel' : 'liner'), f(A, l, z0), f(A, l + 1, z0), f(B, l + 1, z1), f(B, l, z1), true); }
  }
  // arka yüz (iki kanatlı kapı)
  { const S = SC[0], z = ZS[0]; for (let l = 0; l < 10; l++) { const [xa, ya] = S[l], [xb, yb] = S[l + 1], cut = [-1, -0.84, -0.07, 0.07, 0.84, 1]; for (let c = 0; c < 5; c++) { const X = (t, x) => Math.abs(t) === 1 ? t * x : U.clamp(t, -x, x), k = l < 2 ? 'dark' : l === 4 ? (c === 1 || c === 3 ? 'glass' : 'black') : 'paint', p = [X(cut[c], xa), ya, z], q = [X(cut[c + 1], xa), ya, z], r = [X(cut[c + 1], xb), yb, z], t = [X(cut[c], xb), yb, z]; quad(k, p, q, r, t); if (k !== 'glass') quad('panel', ...[p, q, r, t].map(v => [v[0] * 0.95, v[1], z + 0.06]), true); } } }
  { const S = SC[SC.length - 1], z = ZS[ZS.length - 1]; for (let l = 0; l < 10; l++) quad('paint', [-S[l][0], S[l][1], z], [S[l][0], S[l][1], z], [S[l + 1][0], S[l + 1][1], z], [-S[l + 1][0], S[l + 1][1], z]); }
  const MM = { paint, dark, black, glass, glassF, liner, panel }, doorBase = { x: -1.02, z: -0.27 }, door = new THREE.Group(); body.add(door); door.position.set(doorBase.x, 0, doorBase.z);
  for (const k in T) { const isD = k[0] === 'D', mk = isD ? k.slice(1) : k, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(T[k], 3)); if (isD) geo.translate(-doorBase.x - 0.012, 0, -doorBase.z); const m = new THREE.Mesh(smoothN(geo, 42), MM[mk]); m.castShadow = mk === 'paint' || mk === 'dark' || mk === 'black'; m.receiveShadow = true; if (mk.startsWith('glass')) m.renderOrder = 3; (isD ? door : body).add(m); }

  // ================= DIŞ DETAYLAR =================
  const X = new Bag(), Xm = new Bag(), Xp = new Bag(), archM = SM({ color: LIN(0x1b1d20), roughness: 0.98, envMapIntensity: 0.3, side: THREE.DoubleSide });
  const box = new THREE.BoxGeometry(1, 1, 1), B3 = (bag, col, w, h, d, x, y, z, rx, ry, rz) => bag.add(box, col, x, y, z, rx, ry, rz, w, h, d);
  // burun eğrisini izleyen şerit
  const zf = (x, y) => 3.315 - 0.5 * Math.pow(Math.abs(x), 4) - (y > 0.92 ? Math.pow((y - 0.92) / 0.28, 2) * 0.15 : 0);
  const nose = (x0, x1, y0, y1, off, n, y2, y3) => { const P = []; n = n || 10; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, xa = x0 + (x1 - x0) * t0, xb = x0 + (x1 - x0) * t1, v = (x, y) => [x, y, zf(x, y) + off], lo = (t) => y0 + ((y2 === undefined ? y0 : y2) - y0) * t, hi = (t) => y1 + ((y3 === undefined ? y1 : y3) - y1) * t; for (let j = 0; j < 3; j++) { const Y = (t, q) => lo(t) + (hi(t) - lo(t)) * q / 3, a = v(xa, Y(t0, j)), b = v(xb, Y(t1, j)), c = v(xb, Y(t1, j + 1)), d = v(xa, Y(t0, j + 1)); if (x1 > x0) P.push(...a, ...b, ...c, ...a, ...c, ...d); else P.push(...a, ...c, ...b, ...a, ...d, ...c); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return smoothN(q, 60); };
  // ön tampon: boyalı üst, plastik alt, hava girişi, sis farı
  const bump = (y0, y1, dep, col, bag) => { const n = 18, P = [], pt = (i, o) => { const x = -0.985 + 1.97 * i / n; return [x * (o ? 1 : 0.985), 0, 3.325 - 0.46 * Math.pow(Math.abs(x), 4) + (o ? dep : -0.14)]; }; for (let i = 0; i < n; i++) { const a = pt(i, 1), b = pt(i + 1, 1), c = pt(i, 0), d = pt(i + 1, 0), q = (p, y) => [p[0], y, p[2]]; P.push(...q(a, y0), ...q(b, y0), ...q(b, y1 - 0.03), ...q(a, y0), ...q(b, y1 - 0.03), ...q(a, y1 - 0.03)); const e = [a[0], y1, a[2] - 0.03], f = [b[0], y1, b[2] - 0.03]; P.push(...q(a, y1 - 0.03), ...q(b, y1 - 0.03), ...f, ...q(a, y1 - 0.03), ...f, ...e, ...e, ...f, ...q(d, y1), ...e, ...q(d, y1), ...q(c, y1)); } const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bag.add(smoothN(s, 50), col); };
  bump(0.3, 0.62, 0.075, 0x1d1f22, X); { const b = new Bag(); bump(0.6, 0.8, 0.06, 0xffffff, b); const m = new THREE.Mesh(b.geo(), paint); m.castShadow = true; body.add(m); }
  for (const s of [1, -1]) { B3(X, 0x1d1f22, 0.06, 0.32, 0.36, s * 0.975, 0.46, 2.86, 0, s * -0.14); B3(X, 0x1d1f22, 0.1, 0.34, 0.16, s * 0.94, 0.47, -3.9); }
  X.add(nose(-0.5, 0.5, 0.36, 0.52, 0.09, 12), 0x08090a); for (let k = 0; k < 4; k++) X.add(nose(-0.5, 0.5, 0.375 + k * 0.04, 0.387 + k * 0.04, 0.098, 12), 0x2c2f33);
  // ızgara + arma
  X.add(nose(-0.5, 0.5, 0.815, 1.12, 0.022, 14, 0.815, 1.12), 0x0a0b0d); for (const y of [0.87, 0.955, 1.04]) Xm.add(nose(-0.47, 0.47, y, y + 0.028, 0.04, 14), 0xb9bec4); for (const [a, b] of [[0.815, 0.828], [1.112, 1.128]]) Xm.add(nose(-0.5, 0.5, a, b, 0.032, 14), 0xd8dce0);
  Xm.add(new THREE.TorusGeometry(0.1, 0.013, 10, 28), 0xe4e8ec, 0, 0.965, 3.365); Xm.add(cyl(0.085, 0.085, 0.012, 24), 0x30343a, 0, 0.965, 3.36, Math.PI / 2);
  // farlar
  for (const s of [1, -1]) {
    X.add(nose(s * 0.53, s * 0.9, 0.86, 1.13, 0.016, 10, 0.95, 1.2), 0x111417); add(nose(s * 0.57, s * 0.74, 0.925, 1.075, 0.03, 6, 0.95, 1.1), headM, 0, 0, 0); add(nose(s * 0.55, s * 0.89, 1.105, 1.125, 0.03, 10, 1.165, 1.185), headM, 0, 0, 0); add(nose(s * 0.78, s * 0.88, 0.97, 1.1, 0.028, 4, 1.0, 1.14), ambM, 0, 0, 0);
    const lens = add(nose(s * 0.52, s * 0.91, 0.855, 1.135, 0.045, 10, 0.945, 1.205), glassF, 0, 0, 0); lens.renderOrder = 3;
    X.add(nose(s * 0.62, s * 0.84, 0.4, 0.54, 0.092, 6), 0x0a0b0c); add(nose(s * 0.69, s * 0.78, 0.44, 0.5, 0.1, 4), headM, 0, 0, 0);
    // çamurluk kenarları
    for (const w of [2.15, -2.15]) { const A2 = new THREE.TorusGeometry(AR + 0.015, 0.035, 8, 22, Math.PI); A2.rotateY(Math.PI / 2); X.add(A2, 0x1d1f22, s * (w > 0 ? 0.985 : 0.998), 0.36, w); const L2 = new THREE.CylinderGeometry(AR, AR, 0.52, 18, 1, true, 0, Math.PI); L2.rotateZ(Math.PI / 2); const lm = add(L2, dark, s * 0.72, 0.36, w); lm.material = archM; }
    // yan çıta, kapı kolu, derz çizgileri, sinyal
    B3(X, 0x0c0d0f, 0.006, 0.98, 0.012, s * 0.999, 1.0, 0.56); B3(X, 0x0c0d0f, 0.006, 0.6, 0.012, s * 0.999, 1.06, 1.63); Xp.add(rbox(0.03, 0.045, 0.2, 0.014), 0x15171a, s * 1.01, 1.3, 0.78); B3(X, 0x0c0d0f, 0.006, 0.012, 1.08, s * 1.0, 1.43, 1.1);
    const sg = add(rbox(0.02, 0.05, 0.1, 0.009), ambM, s * 1.0, 1.12, 1.84); sg.castShadow = false;
    // arka lambalar: kırmızı / sarı / beyaz dikey grup
    X.add(rbox(0.13, 0.9, 0.06, 0.02), 0x15171a, s * 0.915, 1.32, -3.955); add(rbox(0.105, 0.4, 0.05, 0.02), tailM, s * 0.915, 1.54, -3.975); add(rbox(0.105, 0.17, 0.05, 0.02), ambM, s * 0.915, 1.22, -3.975); add(rbox(0.105, 0.15, 0.05, 0.02), revM, s * 0.915, 1.03, -3.975);
    Xp.add(rbox(0.05, 0.2, 0.03, 0.012), 0x15171a, s * 0.1, 1.22, -3.975); for (const y of [0.95, 1.8, 2.4]) Xp.add(rbox(0.05, 0.08, 0.05, 0.015), 0x202327, s * 0.955, y, -3.94);
    // silecek
    tube(X, 0x111315, 0.009, [s * 0.1 + 0.35, 1.5, 2.28], [s * 0.1 - 0.22, 1.56, 2.185]); tube(X, 0x0a0a0a, 0.007, [s * 0.1 + 0.28, 1.545, 2.2], [s * 0.1 - 0.42, 1.56, 2.18]);
  }
  B3(X, 0x0c0d0f, 0.012, 2.0, 0.006, 0, 1.62, -3.963);
  Xp.add(rbox(1.92, 0.24, 0.2, 0.05), 0x1d1f22, 0, 0.52, -4.0); Xp.add(rbox(0.9, 0.03, 0.22, 0.01), 0x33373c, 0, 0.655, -4.0); add(rbox(0.5, 0.05, 0.03, 0.012), tailM, 0, 2.6, -3.965);
  // sürgü rayı, yakıt kapağı, marşpiyel basamağı
  B3(X, 0x0c0d0f, 0.02, 0.045, 2.7, -1.0, 1.4, -2.35); Xp.add(rbox(0.02, 0.2, 0.2, 0.009), 0x24272b, 1.0, 0.95, 0.38); Xp.add(rbox(0.26, 0.05, 1.2, 0.02), 0x2a2d31, -0.94, 0.4, -0.27);
  // tavan: klima, havalandırma, anten
  Xp.add(rbox(1.2, 0.17, 1.1, 0.07), 0xe6e8e9, 0, 2.85, -1.5); for (const s of [0.28, -0.28]) Xp.add(cyl(0.2, 0.2, 0.02, 24), 0x2a2d31, s, 2.94, -1.5); Xp.add(rbox(0.6, 0.06, 0.5, 0.03), 0xd9dbdc, 0, 2.81, -3.0); tube(X, 0x111315, 0.006, [0, 2.76, 0.85], [0, 3.1, 0.6]);
  // şasi altı, egzoz
  B3(X, 0x131416, 1.5, 0.12, 6.6, 0, 0.38, -0.4); tube(X, 0x3b3d40, 0.035, [-0.6, 0.3, -2.8], [-0.6, 0.3, -4.02]);
  // aynalar (çift camlı, gerçek yansımalı)
  const mirrors = [];
  for (const s of [1, -1]) {
    tube(X, 0x15171a, 0.026, [s * 0.95, 1.6, 1.62], [s * 1.2, 1.64, 1.5]); tube(X, 0x15171a, 0.02, [s * 0.94, 1.92, 1.58], [s * 1.2, 1.95, 1.5]); Xp.add(rbox(0.27, 0.46, 0.1, 0.04), 0x17191c, s * 1.24, 1.8, 1.5, 0, s > 0 ? 0.306 : -0.468); add(rbox(0.02, 0.04, 0.12, 0.009), ambM, s * 1.365, 1.8, 1.5);
    const rt = new THREE.WebGLRenderTarget(220, 340, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: true }); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.repeat.x = -1; rt.texture.offset.x = 1;
    const mm = new THREE.MeshBasicMaterial({ map: rt.texture }), me = chrome, pl = add(new THREE.PlaneGeometry(0.22, 0.4), me, s * 1.24 + (s > 0 ? -0.0162 : 0.0243), 1.8, 1.5 - (s > 0 ? 0.0513 : 0.0481)); pl.rotation.y = s > 0 ? Math.atan2(-0.3, -0.95) : Math.atan2(0.45, -0.89);
    const cam = new THREE.PerspectiveCamera(30, 220 / 340, 0.25, 4500); cam.position.set(s * 1.3, 1.8, 1.38); cam.rotation.set(-0.055, s * -0.16, 0, 'YXZ'); body.add(cam); mirrors.push({ rt, mm, me, pl, cam });
  }
  X.mesh(trim, body, true); Xm.mesh(metal, body, true); Xp.mesh(trim, body, true);
  { const d = new Bag(), dx = -doorBase.x, dz = -doorBase.z; d.add(rbox(0.03, 0.05, 0.22, 0.014), 0x15171a, -1.012 + dx, 1.3, 0.22 + dz); for (const z of DZ) d.add(box, 0x0c0d0f, -0.985 + dx, 1.45, z + dz, 0, 0, 0, 0.02, 1.8, 0.012); tube(d, 0xf2c21b, 0.016, [-0.86 + dx, 1.0, -0.8 + dz], [-0.84 + dx, 1.75, -0.8 + dz]); d.mesh(trim, door, true); }
  // plaka, tabela, yazılar
  const lbl = (txt, o, w, h, basic) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic === false ? SM({ map: W.labelTex(txt, o), roughness: 0.5 }) : new THREE.MeshBasicMaterial({ map: W.labelTex(txt, o), transparent: !o.bg }));
  const put = (m, x, y, z, rx, ry) => { m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); body.add(m); return m; };

  const plateM = SM({ color: 0xd8d8d8, roughness: 0.5 }), backM = new THREE.MeshBasicMaterial({ transparent: true }), PG = new THREE.PlaneGeometry(0.52, 0.122); put(new THREE.Mesh(PG, plateM), 0, 0.69, 3.395); put(new THREE.Mesh(PG, plateM), 0, 0.82, -3.968, 0, Math.PI);
  const LT = W.mode === 'gez' ? 'SERBEST' : W.LINE.ends.join(' - ');
  put(lbl([LT], { w: 1024, h: 110, bg: '#0b0b0b', fg: '#ffb000', font: 'bold 78px Consolas, monospace' }, 1.5, 0.17), 0, 2.36, 1.35, -0.3); put(lbl([LT], { w: 1024, h: 110, bg: '#0b0b0b', fg: '#ffb000', font: 'bold 78px Consolas, monospace' }, 0.7, 0.14), 0.45, 2.22, -3.97, 0, Math.PI);
  let sideLbl; const dO = { w: 1024, h: 96, bg: null, fg: '#ffffff', font: 'bold 66px Segoe UI, Arial' }; { const t = lbl([LT], dO, 2.6, 0.24); sideLbl = t.material; t.material.polygonOffset = true; t.material.polygonOffsetFactor = -2; put(t, 1.012, 1.02, -0.55, 0, Math.PI / 2); const u = t.clone(); put(u, -1.012, 1.02, -2.4, 0, -Math.PI / 2); }
  const backMesh = put(new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.24), backM), 0, 1.06, -3.9695, 0, Math.PI);

  // ================= İÇ MEKÂN =================
  const I = new Bag(), S = new Bag(), Im = new Bag(), Sa = new Bag(), Sb = new Bag(), Fr = new Bag(), Lt = new Bag(), Yl = new Bag(); // Yl: parlak boyalı tutunma boruları, Lt: gece de görünen düğme işaretleri
  // sahte gölge: zemine, torpido altına ve duvar diplerine doğru kararır
  const ao = (x, y, z) => U.lerp(0.38, 1, U.sstep(0.5, 1.45, y)) * (z > 1.25 && y < 1.3 ? U.lerp(0.5, 1, U.sstep(0.75, 1.3, y)) : 1) * U.lerp(1, 0.8, U.sstep(0.75, 0.95, Math.abs(x))) * (y > 2.3 ? 0.9 : 1);
  { const f = add(new THREE.BoxGeometry(1.9, 0.05, 5.7), floorM, 0, 0.49, -1.05); f.receiveShadow = true; } B3(I, 0xe0b400, 0.05, 0.02, 1.25, -0.9, 0.522, -0.27);
  // cam çerçeveleri ve duvar boyu çıta
  for (const [sd, WW] of [[1, WL], [-1, WRr]]) { const xi = (y, z) => sd * xAt(y) * lin(WT, z) * 0.95; for (const [a, b] of WW) { const zm = (a + b) / 2, L = b - a, rz = sd * Math.atan2(Math.abs(xi(1.48, zm)) - Math.abs(xi(2.33, zm)), 0.85); B3(I, 0x1b1d20, 0.025, 0.035, L, xi(1.48, zm), 1.48, zm); B3(I, 0x1b1d20, 0.025, 0.03, L, xi(2.33, zm), 2.33, zm); for (const z of [a + 0.012, b - 0.012]) B3(I, 0x1b1d20, 0.025, 0.85, 0.028, (xi(1.48, z) + xi(2.33, z)) / 2, 1.905, z, 0, 0, rz); } const z1 = sd > 0 ? 0.4 : -1.05; I.add(rbox(0.05, 0.06, z1 + 3.7, 0.018), 0x9c998f, xi(1.4, -2), 1.41, (z1 - 3.7) / 2); }
  // sürgülü kapının iç cam çerçevesi ve kolu (kapıyla kayar)
  { const d = new Bag(), dx = -doorBase.x, dz = -doorBase.z, xi = y => -xAt(y) * 0.95 + dx, zm = (DW[0] + DW[1]) / 2 + dz, L = DW[1] - DW[0], rz = -Math.atan2(xi(2.33) - xi(1.48), 0.85); for (const y of [1.475, 2.33]) d.add(rbox(0.03, 0.04, L + 0.04, 0.01), 0x1b1d20, xi(y), y, zm); for (const z of DW) d.add(rbox(0.03, 0.87, 0.035, 0.01), 0x1b1d20, (xi(1.48) + xi(2.33)) / 2, 1.905, z + dz, 0, 0, rz); d.add(rbox(0.05, 0.07, 0.95, 0.02), 0x8d8a81, xi(1.4) + 0.005, 1.4, zm); d.add(rbox(0.025, 0.12, 0.2, 0.01), 0x17191c, xi(1.2), 1.22, 0.2 + dz); d.add(rbox(0.035, 0.028, 0.15, 0.01), 0x9aa1a8, xi(1.2) + 0.02, 1.235, 0.2 + dz); d.mesh(trimI, door, false, ao); }
  // kesiti boydan boya ör: koltuk, torpido gibi yuvarlak parçalar. pr: [z, y] saat yönü tersi, pick: hangi torba / renk
  const loft = (pr, xs, map, pick, deg, cap) => {
    const G = new Map(), n = pr.length, R = xs.map((x, i) => pr.map((q, j) => { const r = map(q, x, i, j); return [r[2] === undefined ? x : r[2], r[1], r[0]]; })), push = (k, ...v) => { if (!k) return; const id = k[1] + '_' + k[2]; let g = G.get(id); if (!g) G.set(id, g = { k, P: [] }); for (const q of v) g.P.push(...q); };
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j < (cap ? n : n - 1); j++) { const t = (j + 1) % n, k = pick(j, (xs[i] + xs[i + 1]) / 2); push(k, R[i][j], R[i + 1][t], R[i][t]); push(k, R[i][j], R[i + 1][j], R[i + 1][t]); }
    if (cap) for (const e of [0, xs.length - 1]) { const c = [0, 0, 0]; for (const q of R[e]) for (let a = 0; a < 3; a++) c[a] += q[a] / n; for (let j = 0; j < n; j++) { const a = R[e][j], b = R[e][(j + 1) % n]; e ? push(pick(0, xs[e]), c, b, a) : push(pick(0, xs[e]), c, a, b); } }
    return [...G.values()].map(({ k, P }) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return { bag: k[0], col: k[1], g: smoothN(g, deg || 50) }; });
  };
  // yumuşak köşeli yastık
  const SUP = new Map(), sup = (w, h, d, e) => { const k = [w, h, d, e].join(); if (SUP.has(k)) return SUP.get(k); const g = new THREE.SphereGeometry(1, 22, 14), p = g.attributes.position.array, f = v => Math.sign(v) * Math.pow(Math.abs(v), e); for (let i = 0; i < p.length; i += 3) { p[i] = f(p[i]) * w / 2; p[i + 1] = f(p[i + 1]) * h / 2; p[i + 2] = f(p[i + 2]) * d / 2; } const o = smoothN(g, 60); SUP.set(k, o); return o; };
  const pipe = (bag, col, r, pts, seg) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), seg || pts.length * 5, r, 8); bag.add(g, col); };
  // torpido: yumuşak siyah üst, havalandırma bandı, gri orta, koyu alt
  {
    const D = [[2.27, 0.9, 0], [2.27, 1.44, 0], [2.2, 1.478, 0], [2.05, 1.497, 0], [1.88, 1.503, 0], [1.74, 1.5, 0], [1.665, 1.49, 0], [1.618, 1.47, 0], [1.6, 1.448, 0], [1.606, 1.438, 1], [1.62, 1.434, 1], [1.618, 1.362, 1], [1.606, 1.352, 2], [1.599, 1.346, 2], [1.599, 1.335, 2], [1.608, 1.328, 3], [1.628, 1.28, 3], [1.658, 1.2, 3], [1.688, 1.125, 3], [1.706, 1.085, 4], [1.75, 1.03, 4], [1.84, 0.985, 4], [1.97, 0.96, 4]], CL = [0x1c1e21, 0x121416, 0x8d949b, 0x43474c, 0x202225];
    const xs = [-0.945, -0.93, -0.9, -0.86, -0.6, -0.3, -0.24, -0.19, 0, 0.19, 0.24, 0.3, 0.6, 0.86, 0.9, 0.93, 0.945];
    for (const q of loft(D, xs, (d, x) => { const a = Math.abs(x), e = U.sstep(0.87, 0.945, a); return [d[0] + (d[0] < 1.8 ? e * 0.05 : 0) - (d[2] >= 3 ? 0.018 * U.sstep(0.26, 0.19, a) : 0), d[1] - (d[1] > 1.46 ? e * 0.012 : 0)]; }, (j) => [D[j][2] === 2 ? Im : I, CL[D[j][2]], D[j][2]], 38)) q.bag.add(q.g, q.col);
    // ön camın buğu ızgarası, yolcu hava yastığı kapağı çizgisi
    I.add(rbox(1.5, 0.008, 0.05, 0.003), 0x08090a, 0, 1.489, 2.12, 0.1); for (let k = 0; k < 48; k++) B3(I, 0x2b2e32, 0.004, 0.006, 0.048, -0.73 + k * 0.031, 1.493, 2.12, 0.1);
    for (const [w, d, x, z] of [[0.46, 0.003, -0.5, 1.7], [0.46, 0.003, -0.5, 2.02], [0.003, 0.32, -0.73, 1.86], [0.003, 0.32, -0.27, 1.86]]) B3(I, 0x090a0b, w, 0.004, d, x, z > 1.95 ? 1.498 : z < 1.75 ? 1.4965 : 1.502, z);
  }

  // gösterge başlığı
  { const s = new THREE.Shape(); s.moveTo(-0.335, 0); s.bezierCurveTo(-0.335, 0.16, -0.31, 0.275, -0.17, 0.278); s.lineTo(0.17, 0.278); s.bezierCurveTo(0.31, 0.275, 0.335, 0.16, 0.335, 0); const h = new THREE.Path(); h.moveTo(-0.296, 0.008); h.bezierCurveTo(-0.296, 0.14, -0.28, 0.247, -0.16, 0.25); h.lineTo(0.16, 0.25); h.bezierCurveTo(0.28, 0.247, 0.296, 0.14, 0.296, 0.008); s.holes.push(h); I.add(smoothN(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.008, bevelSegments: 3, curveSegments: 10 }), 50), 0x1c1e21, 0.5, 1.468, 1.6); B3(I, 0x0b0c0e, 0.6, 0.26, 0.01, 0.5, 1.585, 1.7); B3(I, 0x0d0e10, 0.59, 0.012, 0.1, 0.5, 1.482, 1.65, 0.12); }
  // gösterge tablosu
  const cc = document.createElement('canvas'); cc.width = 1024; cc.height = 424; const clusterTex = new THREE.CanvasTexture(cc); clusterTex.encoding = THREE.sRGBEncoding; clusterTex.anisotropy = 8;
  const drawCluster = (o) => {
    const x = cc.getContext('2d'); x.setTransform(2, 0, 0, 2, 0, 0); { const bg = x.createLinearGradient(0, 0, 0, 212); bg.addColorStop(0, '#05070a'); bg.addColorStop(1, '#10151b'); x.fillStyle = bg; } x.fillRect(0, 0, 512, 212);
    const dial = (cx, max, step, lb) => {
      const gr = x.createRadialGradient(cx, 100, 20, cx, 100, 92); gr.addColorStop(0, '#14171b'); gr.addColorStop(0.85, '#0c0e11'); gr.addColorStop(1, '#2a2f35'); x.fillStyle = gr; x.beginPath(); x.arc(cx, 100, 92, 0, 7); x.fill(); x.strokeStyle = '#aab2ba'; x.lineWidth = 2.5; x.stroke();
      for (let v = 0; v <= max + 1e-6; v += step / 4) { const a = (-225 + 270 * v / max) * Math.PI / 180, n = Math.round(v / step * 4), big = n % 4 === 0; x.strokeStyle = lb === 'x1000' && v >= max * 0.82 ? '#ff4b3a' : '#f2f4f6'; x.lineWidth = big ? 3 : 1.2; const r1 = big ? 70 : n % 2 ? 80 : 76; x.beginPath(); x.moveTo(cx + Math.cos(a) * 86, 100 + Math.sin(a) * 86); x.lineTo(cx + Math.cos(a) * r1, 100 + Math.sin(a) * r1); x.stroke(); if (big) { x.fillStyle = '#f2f4f6'; x.font = '600 15px Segoe UI, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(Math.round(v), cx + Math.cos(a) * 56, 100 + Math.sin(a) * 56); } }
      x.fillStyle = '#8f979f'; x.font = '12px Segoe UI, Arial'; x.textAlign = 'center'; x.fillText(lb, cx, 152);
    };
    dial(112, 160, 20, 'km/h'); dial(400, 5, 1, 'x1000');
    x.fillStyle = '#0c1822'; x.fillRect(210, 28, 92, 112); x.textAlign = 'center'; x.fillStyle = '#7fd4ff'; x.font = '11px Segoe UI, Arial'; x.fillText('VİTES', 256, 41); x.fillStyle = '#fff'; x.font = 'bold 44px Segoe UI, Arial'; x.fillText(o.gear, 256, 74);
    for (const [i, lb, v, c] of [[0, 'YAKIT', 0.68, '#6fe08a'], [1, 'ISI', 0.5, '#7fc3ff']]) { x.fillStyle = '#8fb3c7'; x.font = '9px Segoe UI, Arial'; x.fillText(lb, 234 + i * 44, 106); x.fillStyle = '#23394a'; x.fillRect(216 + i * 44, 114, 36, 6); x.fillStyle = c; x.fillRect(216 + i * 44, 114, 36 * v, 6); }
    x.fillStyle = '#e9eef2'; x.font = '600 13px Consolas, monospace'; x.fillText(Math.floor(o.km).toLocaleString('tr-TR') + ' km', 256, 131);
    // ikaz lambaları
    [['KAPI', o.door, '#ffb020'], ['EL FR', o.hand, '#ff4b3a'], ['FAR', o.beam, '#4ade80'], ['HASAR', o.dmg, '#ffb020'], ['KEMER', false, '#ff4b3a']].forEach(([t, on, c], i) => { const X = 130 + i * 63; x.fillStyle = on ? c : '#161c22'; x.beginPath(); x.rect(X - 25, 193, 50, 15); x.fill(); x.fillStyle = on ? '#0a0a0a' : '#46515b'; x.font = 'bold 10px Segoe UI, Arial'; x.fillText(t, X, 201); }); clusterTex.needsUpdate = true;
  };
  drawCluster({ gear: 'N', km: 148230 });
  const cl = add(new THREE.PlaneGeometry(0.58, 0.24), new THREE.MeshBasicMaterial({ map: clusterTex, color: 0xb8b8b8 }), 0.5, 1.578, 1.688); cl.rotation.set(-0.1, Math.PI, 0);
  const needle = (lx) => { const p = new THREE.Group(); p.position.set(lx, 0.0068, 0.005); cl.add(p); const n = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.1, 0.002), new THREE.MeshBasicMaterial({ color: 0xff4a12 })); n.position.y = 0.036; p.add(n); const c = new THREE.Mesh(cyl(0.014, 0.014, 0.006, 16), dark); c.rotation.x = Math.PI / 2; c.position.z = 0.002; p.add(c); return p; };
  const needS = needle(-0.1631), needR = needle(0.1631);
  // orta ekran (saat, sonraki durak, sokak)
  const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 600; const scT = new THREE.CanvasTexture(sc); scT.encoding = THREE.sRGBEncoding;
  const drawScreen = (f) => { f(sc.getContext('2d')); scT.needsUpdate = true; };
  scT.anisotropy = 8; drawScreen(x => CP.still(x)); I.add(rbox(0.43, 0.262, 0.04, 0.014), 0x0d0f11, -0.035, 1.6, 1.64, 0.12); const scr = add(new THREE.PlaneGeometry(0.405, 0.2373), new THREE.MeshBasicMaterial({ map: scT, color: 0xd8d8d8 }), -0.035, 1.603, 1.614); scr.rotation.set(0.12, Math.PI, 0);
  // türbin hava kanalları
  for (const vx of [0.82, 0.21, -0.21, -0.82]) {
    const y = 1.4, z = 1.6; I.add(new THREE.TorusGeometry(0.05, 0.0075, 10, 32), 0x1a1c1f, vx, y, z); Im.add(new THREE.TorusGeometry(0.0445, 0.0022, 8, 32), 0xaab1b8, vx, y, z - 0.004); I.add(cyl(0.046, 0.046, 0.004, 28), 0x030304, vx, y, z + 0.014, Math.PI / 2);
    for (let k = -3; k <= 3; k++) { const yy = k * 0.0118, w = 2 * Math.sqrt(0.0435 * 0.0435 - yy * yy); B3(I, 0x24272b, w, 0.0022, 0.012, vx, y + yy, z + 0.003, 0.35); } I.add(rbox(0.006, 0.082, 0.008, 0.002), 0x24272b, vx, y, z - 0.002); I.add(rbox(0.02, 0.014, 0.012, 0.004), 0x33373c, vx, y, z - 0.006); Im.add(rbox(0.012, 0.003, 0.003, 0.001), 0xc9ced3, vx, y, z - 0.0125);
  }
  // klima paneli, düğmeler, torpido gözü, pedallar
  { const R = -0.36, at = (x, t, o) => [x, 1.245 + t * 0.936 - o * 0.352, 1.6235 - t * 0.352 - o * 0.936];
    I.add(rbox(0.37, 0.092, 0.02, 0.009), 0x0c0d0f, ...at(0, 0, 0), R); for (const x of [0.135, -0.135]) { I.add(cyl(0.03, 0.032, 0.016, 28), 0x26292d, ...at(x, 0, 0.014), R + Math.PI / 2); Im.add(cyl(0.0245, 0.026, 0.018, 28), 0x8f969d, ...at(x, 0, 0.026), R + Math.PI / 2); for (let k = 0; k < 18; k++) { const a = k / 18 * 6.2832; I.add(rbox(0.003, 0.003, 0.014, 0.001), 0x3a3f45, ...at(x + Math.cos(a) * 0.0262, Math.sin(a) * 0.0262, 0.025), R); } B3(Lt, 0xb9c4cc, 0.0028, 0.013, 0.002, ...at(x, 0.014, 0.036), R); }
    { const t = lbl(['22,5°   A/C   ≋ 3'], { w: 320, h: 64, bg: '#050708', fg: '#e8f2f7', font: '600 34px Segoe UI, Arial' }, 0.15, 0.03); put(t, ...at(0, 0.021, 0.0115)); t.rotation.set(R, Math.PI, 0); t.material.color.setScalar(0.75); }
    for (let k = 0; k < 5; k++) { Im.add(rbox(0.026, 0.02, 0.012, 0.004), 0x757c83, ...at(-0.06 + k * 0.03, -0.02, 0.014), R); B3(Lt, k === 2 ? 0xff8a1a : 0xb9c4cc, 0.009, 0.002, 0.001, ...at(-0.06 + k * 0.03, -0.016, 0.0205), R); }
    // torpido gözü: kapak, dil, kilit; sürücü tarafı far düğmesi ve sigorta kapağı
    I.add(rbox(0.5, 0.165, 0.018, 0.008), 0x4b5056, -0.53, 1.2, 1.652, R); I.add(rbox(0.13, 0.032, 0.016, 0.007), 0x15171a, -0.53, 1.25, 1.627, R); Im.add(rbox(0.1, 0.008, 0.008, 0.003), 0x9aa1a8, -0.53, 1.257, 1.618, R); Im.add(cyl(0.008, 0.008, 0.006, 14), 0xa5abb1, -0.43, 1.25, 1.62, R + Math.PI / 2);
    I.add(cyl(0.032, 0.034, 0.014, 26), 0x101214, 0.8, 1.26, 1.622, R + Math.PI / 2); Im.add(cyl(0.021, 0.023, 0.02, 26), 0x7d848b, 0.8, 1.256, 1.612, R + Math.PI / 2); B3(Lt, 0xb9c4cc, 0.003, 0.014, 0.002, 0.8, 1.263, 1.601, R); I.add(rbox(0.34, 0.15, 0.012, 0.006), 0x3c4045, 0.5, 1.18, 1.664, R);
    // bardaklık
    for (const x of [0.83, -0.83]) { I.add(new THREE.TorusGeometry(0.043, 0.006, 8, 26), 0x2b2e32, x, 1.499, 1.72, Math.PI / 2); I.add(cyl(0.041, 0.041, 0.003, 24), 0x050506, x, 1.4985, 1.72); } }
  { for (const g of loft([[1.6, 0.5, 0], [1.66, 0.512, 0], [1.72, 0.6, 0], [1.95, 0.95, 0], [2.0, 1.1, 0]].reverse(), [-0.95, 0, 0.95], d => d, () => [I, 0x232528, 0], 40)) g.bag.add(g.g, g.col); }
  for (const [x, w, h] of [[0.34, 0.055, 0.15], [0.5, 0.085, 0.075], [0.65, 0.085, 0.075]]) { I.add(rbox(w, h, 0.018, 0.007), 0x141618, x, 0.71, 1.69, -0.75); for (let k = 0; k < (h > 0.1 ? 6 : 3); k++) Im.add(rbox(w * 0.8, 0.006, 0.006, 0.002), 0x8f969d, x, 0.71 + (k - (h > 0.1 ? 2.5 : 1)) * 0.018, 1.678 + (k - (h > 0.1 ? 2.5 : 1)) * 0.0165, -0.75); tube(I, 0x1a1c1f, 0.009, [x, 0.73, 1.71], [x, 1.02, 1.82]); } I.add(rbox(0.1, 0.2, 0.02, 0.008), 0x1a1c1f, 0.81, 0.68, 1.7, -0.95);
  for (const [x, w] of [[0.49, 0.62], [-0.45, 0.8]]) { I.add(rbox(w, 0.014, 0.72, 0.006), 0x1b1d1f, x, 0.522, 1.22); for (let k = 0; k < 14; k++) B3(I, 0x2b2e31, w - 0.08, 0.004, 0.012, x, 0.531, 0.94 + k * 0.042); }
  // torpido üstü: bozuk para tepsisi, çay, mendil, ücret levhası
  S.add(rbox(0.34, 0.03, 0.15, 0.012), 0x6b1f2a, -0.36, 1.515, 1.8); for (let k = 0; k < 14; k++) Im.add(cyl(0.013, 0.013, 0.004 + (k % 3) * 0.004, 12), k % 2 ? 0xd9b24a : 0xc9ced3, -0.48 + (k % 5) * 0.05, 1.536, 1.755 + (k % 3) * 0.04); S.add(rbox(0.2, 0.07, 0.11, 0.015), 0x2e6fb0, -0.7, 1.535, 1.9); B3(S, 0xffffff, 0.09, 0.03, 0.04, -0.7, 1.58, 1.9, 0.3);
  { const gl = add(cyl(0.026, 0.02, 0.07, 14), SM({ color: LIN(0xa63d0c), roughness: 0.08, transparent: true, opacity: 0.85 }), 0.2, 1.545, 1.8); gl.castShadow = false; Im.add(cyl(0.045, 0.04, 0.008, 18), 0xe9ecef, 0.2, 1.507, 1.8); }
  { const f = put(lbl(['TAM ' + 40 + '₺   ÖĞR. ' + 28 + '₺', 'Bozuk para verelim lütfen'], { w: 512, h: 160, bg: '#fffbe6', fg: '#b3261e', font: ['bold 54px Segoe UI, Arial', '30px Segoe UI, Arial'], border: '#b3261e' }, 0.3, 0.094, false), -0.34, 1.565, 1.91, 0.15, Math.PI); f.material.color.setScalar(0.55); I.add(rbox(0.31, 0.1, 0.012, 0.005), 0xb8b4a4, -0.34, 1.562, 1.919, -0.15); }
  // telsiz, kolonya, telefon tutucu, flaşör düğmesi
  I.add(rbox(0.27, 0.07, 0.04, 0.008), 0x0c0d0f, 0, 1.398, 1.606); { const r = put(lbl(['FM 97.2   ♪'], { w: 256, h: 48, bg: '#06140f', fg: '#5dffb0', font: 'bold 30px Consolas, monospace' }, 0.12, 0.024), 0, 1.408, 1.585, 0, Math.PI); r.material.color.setScalar(0.8); } for (const x of [0.092, -0.092]) { Im.add(cyl(0.0135, 0.0145, 0.016, 20), 0x8f969d, x, 1.4, 1.58, Math.PI / 2); B3(Lt, 0xb9c4cc, 0.002, 0.007, 0.002, x, 1.406, 1.5715); } for (let k = 0; k < 5; k++) I.add(rbox(0.022, 0.011, 0.01, 0.004), 0x4a5057, -0.05 + k * 0.025, 1.379, 1.585);
  S.add(cyl(0.024, 0.026, 0.11, 16), 0xd8c25a, -0.56, 1.565, 1.76); S.add(cyl(0.011, 0.014, 0.035, 12), 0xf2f2ee, -0.56, 1.635, 1.76); I.add(rbox(0.046, 0.02, 0.014, 0.005), 0xa82a20, 0, 1.341, 1.597);
  I.add(cyl(0.008, 0.008, 0.09, 10), 0x15171a, 0.86, 1.53, 1.66); I.add(rbox(0.085, 0.16, 0.014, 0.007), 0x0c0d0f, 0.86, 1.62, 1.64, 0.15, 0.25); { const ph = put(lbl(['KANKA', 'HAT', '⬆'], { w: 128, h: 240, bg: '#123a5c', fg: '#e8f4ff', font: ['bold 28px Segoe UI', '24px Segoe UI', 'bold 80px Segoe UI'] }, 0.074, 0.142), 0.858, 1.62, 1.6315, 0.15, Math.PI + 0.25); ph.material.color.setScalar(0.7); }
  // direksiyon
  const wheelS = new THREE.Group(); wheelS.position.set(0.5, 1.42, 1.2); wheelS.rotation.x = 0.45; body.add(wheelS); const wheelR = new THREE.Group(); wheelS.add(wheelR);
  {
    const w = new Bag(), wm = new Bag(), rim = new Bag(); rim.add(new THREE.TorusGeometry(0.21, 0.0195, 16, 64), 0xffffff); for (const a of [0.42, Math.PI - 0.42]) rim.add(new THREE.SphereGeometry(0.026, 12, 10), 0xffffff, Math.cos(a) * 0.207, Math.sin(a) * 0.207, 0, 0, 0, a, 0.9, 1.7, 0.95);
    const rm = new THREE.Mesh(rim.geo(), simitM); simitM.vertexColors = true; wheelR.add(rm);
    // dikişler + orta işareti (dönüşü gösterir)
    for (let k = 0; k < 44; k++) { const a = k / 44 * 6.2832; w.add(cyl(0.0014, 0.0014, 0.012, 5), 0x9aa0a6, Math.cos(a) * 0.1905, Math.sin(a) * 0.1905, -0.004, 0, 0, a + 0.4); } w.add(new THREE.TorusGeometry(0.21, 0.0206, 12, 8, 0.1), 0xd9a520, 0, 0, 0, 0, 0, Math.PI / 2 - 0.05);
    // göbek: yumuşak hava yastığı kapağı, dört kol
    w.add(new THREE.SphereGeometry(1, 28, 16), 0x24272b, 0, -0.004, 0.006, 0, 0, 0, 0.088, 0.072, 0.034); w.add(rbox(0.15, 0.1, 0.04, 0.02), 0x202327, 0, -0.01, 0.01); wm.add(new THREE.TorusGeometry(0.024, 0.0032, 8, 28), 0xd8dde2, 0, 0.002, -0.028);
    for (const s of [1, -1]) { w.add(rbox(0.14, 0.036, 0.024, 0.01), 0x202327, s * 0.138, 0.016, 0.006, 0, 0, s * 0.12); w.add(rbox(0.035, 0.15, 0.022, 0.01), 0x202327, s * 0.062, -0.125, 0.008, 0, 0, s * 0.42); w.add(rbox(0.062, 0.042, 0.014, 0.009), 0x101214, s * 0.118, 0.014, -0.01); for (let k = 0; k < 4; k++) w.add(rbox(0.02, 0.013, 0.008, 0.004), k === 1 && s > 0 ? 0xc0392b : 0x7a828a, s * (0.106 + (k % 2) * 0.026), 0.022 - (k >> 1) * 0.017, -0.018); wm.add(rbox(0.05, 0.004, 0.005, 0.002), 0xc4c9ce, s * 0.16, -0.002, -0.008, 0, 0, s * 0.12); }
    w.mesh(trimI, wheelR); wm.mesh(metal, wheelR); const c = new Bag(); c.add(cyl(0.04, 0.055, 0.36, 14), 0x202327, 0, 0, 0.2, Math.PI / 2); c.add(rbox(0.2, 0.02, 0.025, 0.009), 0x16181a, 0.13, 0.03, 0.06, 0, 0, 0.2); c.add(rbox(0.2, 0.02, 0.025, 0.009), 0x16181a, -0.13, 0.03, 0.06, 0, 0, -0.2); c.mesh(trimI, wheelS);
  }
  // kaptanın elleri ve kolları (sadece içeriden görünür)
  // el yerel ekseni: merkez = simit borusunun ortası, +x dışarı, +z sürücüden uzağa; parmaklar boruyu arkadan sarar, başparmak önde yatar
  const hands = new THREE.Group(), arms = []; hands.visible = false; wheelS.add(hands);
  { const hm = SM({ vertexColors: true, roughness: 0.72, envMapIntensity: 0.4 }), SP = new THREE.SphereGeometry(1, 16, 12), sk = 0xa87a60, sk2 = 0x9c6e56, nl = 0xc9a08a, sl = 0x4d6078;
    for (const s of [1, -1]) {
      const h = new Bag(), pl = (t, R, y) => [Math.cos(t) * R, y, Math.sin(t) * R], ucu = (c, r, p, n) => { pipe(h, c, r, p, n); for (const q of [p[0], p[p.length - 1]]) h.add(SP, c, q[0], q[1], q[2], 0, 0, 0, r, r, r); };
      for (let k = 0; k < 4; k++) {
        const y = s * (1.5 - k) * 0.0208, r = [0.0098, 0.0103, 0.0098, 0.0086][k], R = 0.0195 + r * 0.92, e = [2.75, 2.95, 2.85, 2.6][k];
        ucu(sk, r, [[0.042, y * 0.62, -0.078], [0.0475, y * 0.86, -0.045], pl(-0.1, R + 0.0115, y), pl(0.55, R + 0.0035, y), pl(1.25, R, y), pl(1.95, R, y), pl(e, R, y)], 26);
        h.add(SP, sk2, ...pl(-0.1, R + 0.015, y), 0, 0, 0, r * 0.95, r * 0.9, r * 1.1); // boğum
      }
      h.add(SP, sk, 0.0345, 0, -0.04, 0, 0.12, 0, 0.0185, 0.0405, 0.047); // ayа
      h.add(SP, sk, 0.029, s * 0.024, -0.052, 0, 0, s * 0.3, 0.0175, 0.022, 0.028); // başparmak kökü
      ucu(sk, 0.0112, [[0.033, s * 0.02, -0.066], [0.024, s * 0.04, -0.05], [0.0105, s * 0.056, -0.0365], [0.0, s * 0.077, -0.0315]], 18);
      h.add(SP, nl, -0.001, s * 0.077, -0.0412, 0, 0, 0, 0.0068, 0.0088, 0.0028);
      h.add(new THREE.CylinderGeometry(0.0245, 0.0275, 0.06, 16), sk, 0.0415, -s * 0.006, -0.098, Math.PI / 2 - s * 0.0, 0, 0, 0.86, 1, 1);
      h.add(SP, sk, 0.0415, -s * 0.008, -0.125, 0, 0, 0, 0.0235, 0.0265, 0.03);
      if (s > 0) { h.add(cyl(0.0272, 0.0285, 0.017, 22), 0x17181b, 0.0415, -0.006, -0.104, Math.PI / 2, 0, 0, 0.9, 1, 1.03); h.add(cyl(0.0165, 0.0175, 0.008, 22), 0xc9ced3, 0.066, -0.006, -0.104, 0, 0, Math.PI / 2); h.add(cyl(0.0138, 0.0138, 0.003, 22), 0x10203a, 0.0712, -0.006, -0.104, 0, 0, Math.PI / 2); }
      const hg = new THREE.Mesh(h.geo(), hm); hands.add(hg); const a = new Bag();
      a.add(new THREE.LatheGeometry([[0.054, 0], [0.051, 0.25], [0.046, 0.55], [0.039, 0.8], [0.0355, 0.955], [0.0375, 0.965], [0.0375, 0.998], [0.029, 1]].map(q => new THREE.Vector2(q[0], q[1])), 20), sl); a.add(cyl(0.0379, 0.0379, 0.006, 20), 0x3c4d63, 0, 0.965, 0);
      const am = new THREE.Mesh(a.geo(), hm); hands.add(am); arms.push({ s, hg, am, w: new THREE.Vector3(0.0415, -s * 0.008, -0.128), e: new THREE.Vector3(s * 0.31, -0.31, -0.4), k: 0, base: s > 0 ? 0.42 : Math.PI - 0.42, g: s > 0 ? 0.42 : Math.PI - 0.42, t: 0, a0: 0, a1: 0 });
    } }
  // vites konsolu
  I.add(sup(0.27, 0.3, 0.32, 0.42), 0x2a2d31, 0.08, 1.04, 1.62, -0.25); I.add(rbox(0.18, 0.014, 0.17, 0.006), 0x131517, 0.08, 1.183, 1.55, -0.2); Im.add(new THREE.TorusGeometry(0.062, 0.003, 8, 32), 0x9aa1a8, 0.08, 1.19, 1.545, Math.PI / 2 - 0.2); for (let k = 0; k < 4; k++) I.add(cyl(0.058 - k * 0.011, 0.062 - k * 0.011, 0.014, 22), k % 2 ? 0x191b1d : 0x232629, 0.08, 1.196 + k * 0.012, 1.543); I.add(rbox(0.03, 0.012, 0.022, 0.004), 0x3c4147, 0.145, 1.2, 1.49, -0.2); I.add(sup(0.2, 0.13, 0.26, 0.4), 0x1f2225, 0.5, 1.285, 1.48, 0.45);
  const lever = new THREE.Group(); lever.position.set(0.08, 1.17, 1.54); body.add(lever); { const l = new Bag(), lm = new Bag(); l.add(cyl(0.02, 0.055, 0.07, 14), 0x1a1c1e, 0, 0.03, 0); lm.add(cyl(0.009, 0.009, 0.14, 10), 0xd0d5da, 0, 0.11, 0); l.add(new THREE.SphereGeometry(0.033, 16, 12), 0x121315, 0, 0.2, 0, 0, 0, 0, 1, 1.15, 1); lm.add(cyl(0.02, 0.02, 0.006, 16), 0xd0d5da, 0, 0.234, 0); l.mesh(trim, lever); lm.mesh(metal, lever); }
  // kapı döşemeleri
  {
    // profil: eşikten aşağı kolçak, içbükey orta, alt cep. + tarafta örülür, öbür tarafa aynalanır
    const K = new Bag(), Km = new Bag(), z0 = 0.64, z1 = 1.64, shape = (P) => { const s = new THREE.Shape(); s.moveTo(P[0][0], P[0][1]); s.splineThru(P.slice(1).map(q => new THREE.Vector2(q[0], q[1]))); return s; };
    const ex = (P, c, a, b) => { const s = shape(P); s.lineTo(0.97, P[P.length - 1][1]); s.lineTo(0.97, P[0][1]); const g = new THREE.ExtrudeGeometry(s, { depth: b - a - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2, curveSegments: 26 }); g.translate(0, 0, a + 0.01); K.add(smoothN(g, 45), c); };
    ex([[0.945, 1.462], [0.905, 1.458], [0.89, 1.435], [0.895, 1.4], [0.915, 1.36], [0.922, 1.31], [0.918, 1.275]], 0x202326, z0, z1); // eşik
    ex([[0.922, 1.275], [0.915, 1.25], [0.87, 1.235], [0.845, 1.215], [0.845, 1.185], [0.865, 1.16], [0.905, 1.14], [0.92, 1.1]], 0x33373c, z0 + 0.02, z1 - 0.12); // kolçak
    ex([[0.928, 1.12], [0.932, 1.05], [0.93, 0.98], [0.925, 0.92]], 0x4b5056, z0, z1);
    ex([[0.925, 0.92], [0.9, 0.915], [0.872, 0.9], [0.866, 0.86], [0.872, 0.76], [0.885, 0.68], [0.905, 0.6], [0.925, 0.54]], 0x26292c, z0 + 0.03, z1 - 0.02); // harita cebi
    K.add(rbox(0.03, 0.012, 0.6, 0.005), 0x08090a, 0.888, 0.914, 1.1); K.add(sup(0.06, 0.02, 0.42, 0.4), 0x3d4248, 0.862, 1.238, 1.02);
    // hoparlör ızgarası, cam düğmeleri, kol
    K.add(cyl(0.085, 0.09, 0.02, 32), 0x15171a, 0.872, 0.8, 1.47, 0, 0, Math.PI / 2 - 0.1); Km.add(new THREE.TorusGeometry(0.086, 0.003, 8, 36), 0x7d848b, 0.861, 0.8, 1.47, 0, Math.PI / 2); for (let r = 1; r < 5; r++) for (let k = 0; k < r * 7; k++) { const a = k / (r * 7) * 6.2832; B3(K, 0x050506, 0.003, 0.006, 0.006, 0.861, 0.8 + Math.sin(a) * r * 0.0165, 1.47 + Math.cos(a) * r * 0.0165); }
    K.add(rbox(0.075, 0.014, 0.17, 0.005), 0x0e1012, 0.872, 1.247, 1.34); for (let k = 0; k < 2; k++) for (const x of [0.857, 0.888]) { K.add(rbox(0.022, 0.012, 0.034, 0.004), 0x3c4147, x, 1.256, 1.31 + k * 0.055, 0.12); for (const s of [1, -1]) B3(Lt, 0x9aa8b2, 0.008, 0.0015, 0.003, s * x, 1.2626, 1.31 + k * 0.055, 0.12); }
    K.add(rbox(0.02, 0.085, 0.19, 0.009), 0x0f1113, 0.915, 1.345, 1.42); Km.add(sup(0.022, 0.024, 0.13, 0.5), 0xa5abb1, 0.9, 1.35, 1.4); Km.add(rbox(0.012, 0.012, 0.02, 0.004), 0xb9bfc5, 0.903, 1.378, 1.49);
    // su şişesi ve bez
    K.add(cyl(0.032, 0.032, 0.17, 16), 0x6fa3b8, 0.9, 0.93, 0.83); K.add(cyl(0.014, 0.028, 0.04, 14), 0x6fa3b8, 0.9, 1.033, 0.83); K.add(cyl(0.015, 0.015, 0.02, 14), 0x2458a8, 0.9, 1.06, 0.83);
    // ön direk kaplaması, tutamak, cam fitilleri
    const A = [2.24, 2.1, 1.95, 1.75, 1.5, 1.32, 1.2, 1.08].map(z => { const H = lin(HT, z), y = Math.min(2.52, H - lin(DT, z)); return [xAt(y) * lin(WT, z) * 0.925, y - 0.012, z]; });
    pipe(K, 0x9b978c, 0.042, A, 40); K.add(new THREE.SphereGeometry(1, 16, 12), 0x9b978c, ...A[7], 0, 0, 0, 0.042, 0.042, 0.05); pipe(K, 0x0d0e10, 0.011, A.map(([x, y, z]) => [x + 0.008, y - 0.043, z - 0.018]).slice(1), 36); { const e = A[7]; K.add(new THREE.SphereGeometry(0.0112, 10, 8), 0x0d0e10, e[0] + 0.008, e[1] - 0.043, e[2] - 0.018); } for (const [y, z, x] of [[1.86, 1.8, 0.84], [2.2, 1.49, 0.81]]) K.add(new THREE.SphereGeometry(0.0132, 10, 8), 0x1f2225, x, y, z);
    pipe(K, 0x1f2225, 0.013, [[0.84, 1.86, 1.80], [0.815, 1.88, 1.755], [0.79, 1.99, 1.64], [0.785, 2.12, 1.53], [0.81, 2.2, 1.49]], 24);
    for (const [a, b] of [[[0.925, 1.465, 0.64], [0.92, 1.465, 2.05]], [[0.925, 1.465, 0.64], [0.872, 2.33, 0.64]], [[0.872, 2.33, 0.64], [0.872, 2.33, 1.3]]]) tube(K, 0x0d0e10, 0.013, a, b);
    // orta direk: kemer makarası, kemer, toka
    K.add(rbox(0.05, 0.9, 0.16, 0.02), 0x9b978c, 0.9, 1.9, 0.54, 0, 0, 0.06); K.add(rbox(0.04, 0.13, 0.05, 0.014), 0x1a1c1f, 0.862, 2.12, 0.5); Km.add(rbox(0.012, 0.03, 0.075, 0.004), 0xaab1b8, 0.838, 2.07, 0.5); B3(K, 0x16181a, 0.003, 1.2, 0.047, 0.85, 1.46, 0.49, 0, 0, 0.02); K.add(rbox(0.02, 0.07, 0.055, 0.008), 0x1a1c1f, 0.844, 1.25, 0.49); Km.add(rbox(0.008, 0.045, 0.04, 0.003), 0xb9bfc5, 0.838, 1.2, 0.49); K.add(rbox(0.07, 0.14, 0.11, 0.02), 0x202326, 0.89, 0.85, 0.49);
    // güneşlik (aynalı) ve tavan tutamağı
    K.add(sup(0.52, 0.026, 0.19, 0.35), 0xa8a499, 0.47, 2.497, 1.2, 0.3); K.add(rbox(0.16, 0.004, 0.1, 0.002), 0x6f6c64, 0.47, 2.482, 1.197, 0.3); Km.add(cyl(0.005, 0.005, 0.09, 10), 0xaab1b8, 0.76, 2.5, 1.27, 0, 0, Math.PI / 2); pipe(K, 0x8d8a81, 0.011, [[0.835, 2.40, 1.06], [0.8, 2.37, 1.03], [0.8, 2.37, 0.8], [0.835, 2.40, 0.77]], 22);
    for (const s of [1, -1]) { for (const [src, dst] of [[K, I], [Km, Im]]) { const g = new THREE.BufferGeometry(), P = src.P.slice(), N = src.N.slice(), C = src.C.slice(); if (s < 0) for (let i = 0; i < P.length; i += 9) { for (let k = 0; k < 9; k += 3) { P[i + k] *= -1; N[i + k] *= -1; } for (let k = 3; k < 6; k++) { let t = P[i + k]; P[i + k] = P[i + k + 3]; P[i + k + 3] = t; t = N[i + k]; N[i + k] = N[i + k + 3]; N[i + k + 3] = t; } } for (let i = 0; i < P.length; i++) { dst.P.push(P[i]); dst.N.push(N[i]); dst.C.push(C[i]); } } }
  }
  // tavan rafı + iç ayna
  I.add(sup(1.56, 0.15, 0.42, 0.25), 0xa8a499, 0, 2.64, 0.84); for (const x of [0.48, -0.48]) { I.add(rbox(0.46, 0.07, 0.02, 0.009), 0x1a1c1f, x, 2.635, 0.636); } I.add(rbox(0.3, 0.085, 0.05, 0.014), 0x26292d, 0, 2.6, 0.655); { const t = put(lbl(['TAKOGRAF  07:30'], { w: 320, h: 64, bg: '#0a1410', fg: '#9ff0c0', font: 'bold 32px Consolas, monospace' }, 0.13, 0.026), 0.04, 2.612, 0.629, 0, Math.PI); t.material.color.setScalar(0.6); } for (let k = 0; k < 3; k++) I.add(rbox(0.022, 0.014, 0.01, 0.003), 0x5a6168, -0.06 - k * 0.028, 2.612, 0.631); I.add(rbox(0.22, 0.15, 0.14, 0.014), 0x8d8a81, 0, 2.606, 1.06, 0.1); for (const x of [0.055, -0.055]) { const l = add(sup(0.07, 0.012, 0.06, 0.5), ledM, x, 2.528, 1.06); l.rotation.x = 0.1; } I.add(sup(1.62, 0.07, 0.1, 0.3), 0x9b978c, 0, 2.57, 1.235, 0.5); I.add(rbox(0.27, 0.085, 0.03, 0.013), 0x141618, 0, 2.4, 1.27, 0.12); tube(I, 0x141618, 0.01, [0, 2.44, 1.28], [0, 2.53, 1.33]); { const im = add(new THREE.PlaneGeometry(0.25, 0.068), chrome, 0, 2.4, 1.252); im.rotation.set(-0.1, Math.PI + 0.12, 0); const rt = new THREE.WebGLRenderTarget(440, 120, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: true }); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.repeat.x = -1; rt.texture.offset.x = 1; const cam = new THREE.PerspectiveCamera(17, 440 / 120, 0.3, 4500); cam.position.set(0, 2.36, 1.15); cam.rotation.set(-0.075, 0, 0, 'YXZ'); body.add(cam); mirrors.push({ rt, mm: new THREE.MeshBasicMaterial({ map: rt.texture }), me: chrome, pl: im, cam }); }
  // ön cam püskülü
  for (let k = 0; k < 34; k++) Fr.add(box, k % 2 ? 0xb3261e : 0xe0b400, -0.72 + k * 0.0436, 2.5 - 0.012 * Math.sin(k), 1.31, 0, 0, 0, 0.026, 0.055, 0.008);
  // aynadan sarkan nazar boncuğu + tespih
  const dang = new THREE.Group(); dang.position.set(0, 2.36, 1.25); body.add(dang); { const d = new Bag(), N1 = (r, c, z) => d.add(cyl(r, r, 0.008, 22), c, 0, -0.17, z, Math.PI / 2); tube(d, 0xe8e2d2, 0.002, [0, 0, 0], [0, -0.14, 0]); N1(0.032, 0x123f9e, 0); for (const s of [1, -1]) { N1(0.021, 0xffffff, s * 0.002); N1(0.014, 0x56b4e8, s * 0.004); N1(0.007, 0x101010, s * 0.006); } for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2; d.add(new THREE.SphereGeometry(0.0065, 8, 6), 0x7a2410, 0.015 + Math.sin(a) * 0.034, -0.1 - Math.cos(a) * 0.085, 0.012); } d.mesh(SM({ vertexColors: true, roughness: 0.25 }), dang); }
  // koltuklar
  const CU = [[-0.2, -0.06], [0.2, -0.065], [0.25, -0.04], [0.268, 0], [0.255, 0.038], [0.21, 0.06], [0.128, 0.064], [0.122, 0.055], [0.116, 0.063], [0.02, 0.058], [0.014, 0.049], [0.008, 0.057], [-0.09, 0.057], [-0.096, 0.048], [-0.102, 0.057], [-0.2, 0.06], [-0.23, 0.02]];
  const BK = [[-0.05, 0], [0.04, -0.01], [0.062, 0.03]]; { const f = y => 0.056 + 0.024 * Math.sin(U.clamp(y / 0.42, 0, 1) * Math.PI) - 0.03 * U.sstep(0.45, 0.74, y); for (let k = 0; k < 6; k++) { const y = 0.09 + k * 0.102; BK.push([f(y), y], [f(y + 0.084), y + 0.084], [f(y + 0.093) - 0.01, y + 0.093]); } BK.push([0.03, 0.725], [0.002, 0.745], [-0.03, 0.735], [-0.048, 0.69], [-0.058, 0.45], [-0.058, 0.15]); }
  const UX = [-1, -0.985, -0.94, -0.86, -0.74, -0.6, -0.25, 0.25, 0.6, 0.74, 0.86, 0.94, 0.985, 1], KX = [0.55, 0.78, 0.93, 1, 1, 1, 1, 1, 1, 1, 1, 0.93, 0.78, 0.55];
  const one = (x, z, w, y, cab) => {
    const xs = UX.map(u => u * w / 2), bo = u => U.sstep(0.6, 0.8, Math.abs(u)) * 0.026, put1 = (L, dx, dy, dz, rx) => { for (const q of L) q.bag.add(q.g, 0xffffff, dx, dy, dz, rx); };
    put1(loft(CU, xs, (q, X, i, k) => [q[0] * (KX[i] * 0.3 + 0.7), q[1] * KX[i] + (k > 3 && k < 16 ? bo(UX[i]) : 0)], (j, X) => [Math.abs(X) < w * 0.3 && j > 3 && j < 15 ? Sb : Sa, 0xffffff, +(Math.abs(X) < w * 0.3 && j > 3 && j < 15)], 42, true), x, y, z);
    put1(loft(BK, xs, (q, X, i, k) => [q[0] * (KX[i] * 0.4 + 0.6) + (k > 1 && k < 21 ? bo(UX[i]) * 1.3 * U.sstep(0.72, 0.5, q[1]) : 0), 0.37 + (q[1] - 0.37) * (KX[i] * 0.12 + 0.88), X * (1 - 0.13 * U.sstep(0.45, 0.74, q[1]))], (j, X) => [Math.abs(X) < w * 0.3 && j > 2 && j < 20 ? Sb : Sa, 0xffffff, +(Math.abs(X) < w * 0.3 && j > 2 && j < 20)], 42, true), x, y + 0.045, z - 0.2, -0.15);
    Sa.add(sup(0.255, 0.18, 0.1, 0.55), 0xffffff, x, y + 0.9, z - 0.322, -0.15); for (const s of [0.055, -0.055]) Im.add(cyl(0.0055, 0.0055, 0.1, 10), 0xb9bfc5, x + s, y + 0.795, z - 0.315, -0.15);
    if (!cab) { S.add(sup(0.263, 0.125, 0.109, 0.5), 0xe6e2d8, x, y + 0.94, z - 0.328, -0.15); S.add(sup(0.2645, 0.013, 0.111, 0.4), 0x13808a, x, y + 0.888, z - 0.3205, -0.15); } // koltuk başlığı örtüsü
    if (cab) { I.add(rbox(w * 0.86, y - 0.62, 0.42, 0.03), 0x1b1d20, x, (y + 0.49) / 2 - 0.02, z - 0.01); for (const s of [1, -1]) { I.add(rbox(0.035, 0.11, 0.4, 0.014), 0x25282c, x + s * w * 0.48, y - 0.06, z); I.add(sup(0.05, 0.045, 0.31, 0.5), 0x202326, x + s * (w / 2 + 0.005), y + 0.27, z - 0.03); } I.add(rbox(0.012, 0.028, 0.09, 0.004), 0x4a5057, x + w * 0.5, y - 0.04, z + 0.1); }
    else {
      // ayaklar, sırt kabuğu, fileli cep, tutamak, kemer tokası
      for (const s of [1, -1]) { I.add(rbox(0.035, y - 0.6, 0.05, 0.01), 0x2d3135, x + s * w * 0.34, (y + 0.48) / 2 - 0.03, z + 0.12); I.add(rbox(0.035, y - 0.6, 0.05, 0.01), 0x2d3135, x + s * w * 0.34, (y + 0.48) / 2 - 0.03, z - 0.14); I.add(rbox(0.045, 0.02, 0.42, 0.006), 0x3a3f44, x + s * w * 0.34, 0.528, z - 0.01); } I.add(rbox(w * 0.8, 0.03, 0.4, 0.012), 0x1b1d20, x, y - 0.078, z - 0.01);
      I.add(rbox(w * 0.84, 0.6, 0.022, 0.011), 0x2f3337, x, y + 0.4, z - 0.318, -0.15); I.add(rbox(w * 0.7, 0.2, 0.012, 0.005), 0x191b1e, x, y + 0.27, z - 0.315, -0.15); for (let k = 0; k < 5; k++) B3(I, 0x4a5057, w * 0.7, 0.0025, 0.003, x, y + 0.2 + k * 0.038, z - 0.31 - k * 0.0057, -0.15); I.add(rbox(w * 0.72, 0.012, 0.018, 0.005), 0x3c4147, x, y + 0.372, z - 0.334, -0.15);
      pipe(Yl, 0xd69e08, 0.0115, [[x - w * 0.3, y + 0.7, z - 0.352], [x - w * 0.29, y + 0.765, z - 0.4], [x - w * 0.2, y + 0.79, z - 0.415], [x + w * 0.2, y + 0.79, z - 0.415], [x + w * 0.29, y + 0.765, z - 0.4], [x + w * 0.3, y + 0.7, z - 0.352]], 24);
    }
    I.add(rbox(0.026, 0.06, 0.018, 0.006), 0x15171a, x - w * 0.45, y + 0.09, z - 0.14, -0.3); I.add(rbox(0.018, 0.012, 0.014, 0.004), 0xb3261e, x - w * 0.45, y + 0.12, z - 0.15, -0.3); B3(Sa, 0x30343a, w * 0.8, 0.004, 0.042, x, y + 0.072, z - 0.13, 0.05);
  };
  const seat = (x, z, w, y, c1, c2, cab) => { if (w > 0.7) for (const s of [1, -1]) one(x + s * w * 0.247, z, w * 0.49, y, cab); else one(x, z, w, y, cab); };
  const SL = [], CF = 0x252b3a, CF2 = 0x3f5f95; seat(0.5, 0.45, 0.54, 0.98, 0x22252a, 0x3b4048, true); seat(-0.45, 0.45, 0.9, 0.98, 0x22252a, 0x3b4048, true); tube(I, 0x1a1c1f, 0.011, [0.15, 0.95, 0.62], [0.15, 1.16, 0.78]); I.add(rbox(0.028, 0.034, 0.12, 0.011), 0x202326, 0.15, 1.18, 0.8, -0.85); Im.add(cyl(0.006, 0.006, 0.012, 10), 0xc9ced3, 0.15, 1.222, 0.845, 0.7);
  for (let k = 0; k < 5; k++) { const z = -3.32 + k * 0.79; seat(0.47, z, 0.82, 0.96, CF, CF2); SL.push([0.67, z], [0.27, z]); if (k < 3) { seat(-0.67, z, 0.44, 0.96, CF, CF2); SL.push([-0.67, z]); } } seat(-0.2, -3.32, 0.44, 0.96, CF, CF2); SL.push([-0.2, -3.32]); SL.unshift([-0.24, 0.45, 1], [-0.67, 0.45, 1]);
  // tutunma boruları, tavan şeritleri, bölme
  for (const s of [0.06, -0.42]) tube(Yl, 0xd69e08, 0.016, [s, 2.42, -3.4], [s, 2.42, 0.1]); for (const z of [-2.9, -1.35, 0.08]) for (const s of [0.06, -0.42]) tube(Yl, 0xd69e08, 0.013, [s, 2.42, z], [s, 2.66, z]); tube(Yl, 0xd69e08, 0.018, [0.02, 0.52, 0.08], [0.02, 2.66, 0.08]); tube(Yl, 0xd69e08, 0.018, [-0.43, 0.52, -1.1], [-0.43, 2.66, -1.1]); for (let z = -3.1; z < 0; z += 0.5) for (const s of [0.06, -0.42]) { I.add(new THREE.TorusGeometry(0.042, 0.008, 6, 14), 0x1d1f22, s, 2.27, z, 0, Math.PI / 2); B3(I, 0x1d1f22, 0.02, 0.11, 0.008, s, 2.36, z); }
  for (const s of [0.45, -0.45]) { const l = add(rbox(0.05, 0.02, 3.2, 0.009), ledM, s, 2.7, -1.7); l.castShadow = false; } 
  I.add(sup(0.54, 0.07, 0.86, 0.22), 0xa8a499, -0.18, 2.69, -1.5); for (let k = 0; k < 14; k++) B3(I, 0x2b2e31, 0.4, 0.004, 0.012, -0.18, 2.654, -1.72 + k * 0.034); for (const z of [-1.18, -1.82]) for (const x of [-0.05, -0.31]) { I.add(cyl(0.032, 0.034, 0.012, 20), 0x1c1e21, x, 2.652, z); I.add(sup(0.04, 0.014, 0.04, 0.8), 0x5a6067, x, 2.646, z); }
  // bagaj rafları: kıvrık kenar, okuma lambası + hava memesi, file
  for (const [s, zb] of [[1, 0.22], [-1, 0.22]]) {
    const R = [[0.9, 2.44], [0.62, 2.425], [0.575, 2.432], [0.555, 2.452], [0.552, 2.5], [0.562, 2.515], [0.574, 2.5], [0.578, 2.465], [0.6, 2.452], [0.9, 2.465]], g = new THREE.Shape(R.map(q => new THREE.Vector2(q[0], q[1]))), e = new THREE.ExtrudeGeometry(g, { depth: zb + 3.72, bevelEnabled: false }); e.translate(0, 0, -3.72); I.add(smoothN(e, 50), 0x9f9b90, 0, 0, 0, 0, 0, 0, s, 1, 1);
    tube(Im, 0xa5abb1, 0.0075, [s * 0.565, 2.55, -3.7], [s * 0.565, 2.55, zb - 0.02]); for (let k = 0; k < 9; k++) { const z = -3.68 + k * 0.485; tube(Im, 0xa5abb1, 0.005, [s * 0.565, 2.5, z], [s * 0.565, 2.55, z]); B3(I, 0x7d7a71, 0.2, 0.06, 0.012, s * 0.69, 2.485, z); }
    for (let k = 0; k < 5; k++) { const z = -3.15 + k * 0.79; I.add(rbox(0.13, 0.02, 0.26, 0.008), 0x2b2e32, s * 0.73, 2.424, z); for (const d of [0.075, -0.075]) { I.add(cyl(0.024, 0.028, 0.014, 20), 0x111315, s * 0.73, 2.41, z + d); Im.add(cyl(0.011, 0.013, 0.012, 14), 0x8f969d, s * 0.73, 2.404, z + d); } const l = add(cyl(0.017, 0.017, 0.004, 16), ledM, s * 0.73, 2.412, z); l.castShadow = false; }
  }
  // dur düğmeleri, acil çıkış çekici, yangın tüpü, uyarı levhaları
  for (const [x, y, z] of [[0.02, 1.55, 0.08], [-0.43, 1.55, -1.1]]) { I.add(rbox(0.048, 0.085, 0.046, 0.014), 0xb8860b, x, y, z - 0.02); I.add(cyl(0.015, 0.017, 0.012, 20), 0xb3161c, x, y - 0.012, z - 0.05, Math.PI / 2); }
  for (const z of [-2.56, -1.44]) { I.add(rbox(0.016, 0.17, 0.07, 0.007), 0x2b2e32, 0.888, 1.95, z); I.add(rbox(0.014, 0.12, 0.016, 0.006), 0x9c1a1c, 0.874, 1.935, z); I.add(rbox(0.018, 0.02, 0.055, 0.006), 0x9c1a1c, 0.872, 2.0, z); Im.add(cyl(0.001, 0.006, 0.014, 8), 0xc9ced3, 0.872, 2.0, z + 0.033, Math.PI / 2); } I.add(cyl(0.055, 0.055, 0.32, 22), 0xa8141a, 0.78, 0.72, -0.03); I.add(sup(0.11, 0.06, 0.11, 0.9), 0xa8141a, 0.78, 0.885, -0.03); I.add(rbox(0.05, 0.05, 0.05, 0.012), 0x15171a, 0.78, 0.93, -0.03); pipe(I, 0x15171a, 0.008, [[0.78, 0.94, -0.06], [0.83, 0.92, -0.09], [0.845, 0.78, -0.07]], 12); B3(Im, 0xa5abb1, 0.118, 0.014, 0.118, 0.78, 0.75, -0.03);
  { const t = put(lbl(['ACİL ÇIKIŞ', 'Camı çekiçle kırın'], { w: 320, h: 96, bg: '#1d7a3c', fg: '#ffffff', font: ['bold 40px Segoe UI, Arial', '22px Segoe UI, Arial'] }, 0.19, 0.05, false), 0.862, 2.386, -2.0, 0, -Math.PI / 2); t.material.color.setScalar(0.55); const u = put(lbl(['Sigara içilmez', 'Kaptanla konuşmayınız'], { w: 384, h: 96, bg: '#e9e6dc', fg: '#8f1518', font: ['bold 34px Segoe UI, Arial', '26px Segoe UI, Arial'], border: '#8f1518' }, 0.26, 0.065, false), 0, 2.635, 0.6245, 0, Math.PI); u.material.color.setScalar(0.55); u.position.set(-0.48, 2.635, 0.6245); }
  // kaptan arkası bölme: alt panel, yan çerçeve
  I.add(rbox(0.84, 0.64, 0.035, 0.014), 0x3a3f45, 0.46, 0.85, 0.08); I.add(rbox(0.7, 0.46, 0.012, 0.005), 0x2b2f34, 0.46, 0.86, 0.06); tube(Yl, 0xd69e08, 0.013, [0.02, 1.32, 0.08], [0.86, 1.32, 0.08]); tube(Yl, 0xd69e08, 0.013, [0.86, 1.16, 0.08], [0.86, 1.32, 0.08]);
  // ince işçilik: torpido dikişi, ışık şeridi, paspas kenarı, güzergâh levhası, USB, direksiyon kaplaması
  const stripM = SM({ color: LIN(0x9fb8c4), emissive: LIN(0x5cc8ff), emissiveIntensity: 0.15, roughness: 0.4 });
  for (let k = 0; k < 92; k++) { const x = -0.86 + k * 0.0189; if (x > 0.15 && x < 0.85) continue; B3(I, 0xb08a4a, 0.011, 0.0022, 0.0022, x, 1.4865, 1.6475, 0, 0, 0.12); }
  for (const [x, w] of [[-0.6, 0.56], [0, 0.3], [0.6, 0.56]]) add(rbox(w, 0.0055, 0.004, 0.0015), stripM, x, 1.3425, 1.5955).castShadow = false;
  for (const s of [1, -1]) add(rbox(0.004, 0.0055, 0.92, 0.0015), stripM, s * 0.9085, 1.2905, 1.13).castShadow = false;
  for (const [x, w] of [[0.49, 0.62], [-0.45, 0.8]]) { for (const s of [1, -1]) { B3(S, 0x8a1f2a, 0.014, 0.008, 0.72, x + s * (w / 2 - 0.008), 0.529, 1.22); B3(S, 0x8a1f2a, w, 0.008, 0.014, x, 0.529, 1.22 + s * 0.353); } Im.add(rbox(0.11, 0.004, 0.034, 0.0015), 0xc9ced3, x, 0.534, 0.9); }
  for (const x of [-0.05, 0.0]) { I.add(rbox(0.03, 0.02, 0.01, 0.003), 0x08090a, x - 0.07, 1.3, 1.612, -0.36); B3(Lt, 0x7fd4ff, 0.012, 0.003, 0.001, x - 0.07, 1.3, 1.6055, -0.36); }
  { const nm = W.mode === 'gez' ? ['SERBEST GEZME'] : W.stops.length ? W.stops.map(q => q.name) : W.LINE.ends, t = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.06), SM({ map: cTex(2048, 64, (x, w, h) => { x.fillStyle = '#f4f2ea'; x.fillRect(0, 0, w, h); x.fillStyle = '#13808a'; x.fillRect(0, 0, 120, h); x.fillStyle = '#fff'; x.font = 'bold 38px Segoe UI, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('HAT', 60, 34); const n = Math.min(nm.length, 12), st = (w - 260) / Math.max(1, n - 1); x.fillStyle = '#13808a'; x.fillRect(190, 14, w - 260, 5); for (let i = 0; i < n; i++) { const X = 190 + i * st, q = nm[Math.round(i * (nm.length - 1) / Math.max(1, n - 1))]; x.fillStyle = i === 0 || i === n - 1 ? '#d0342c' : '#13808a'; x.beginPath(); x.arc(X, 16, 9, 0, 7); x.fill(); x.fillStyle = '#1a1d20'; let f = 24; do { x.font = `600 ${f--}px Segoe UI, Arial`; } while (x.measureText(q).width > st * 0.96 && f > 11); x.textAlign = i === n - 1 ? 'right' : i ? 'center' : 'left'; x.fillText(q, i === n - 1 ? w - 30 : i ? X : 135, 46); } }), roughness: 0.6 })); put(t, -0.862, 2.386, -1.9, 0, Math.PI / 2); t.material.color.setScalar(0.72); }
  // simit: yan tutuş bölgeleri delikli deri, alt kollarda metal kapak
  { const w = new Bag(), m = new Bag(); for (const c of [0.42, Math.PI - 0.42]) for (const e of [-0.36, 0.36]) m.add(new THREE.TorusGeometry(0.21, 0.0204, 10, 3, 0.022), 0xb9bfc5, 0, 0, 0, 0, 0, c + e - 0.011); for (const s of [1, -1]) m.add(rbox(0.013, 0.1, 0.006, 0.0025), 0xb9bfc5, s * 0.064, -0.13, -0.004, 0, 0, s * 0.42); m.add(new THREE.TorusGeometry(0.079, 0.0022, 8, 44), 0x8d949b, 0, -0.004, -0.006, 0, 0, 0, 1.06, 0.86, 1); m.mesh(metal, wheelR); }
  // sürgülü kapı fitili
  { const q = (y, z) => [-xAt(y) * 0.945, y, z]; for (const z of DZ) for (const [a, b] of [[0.55, 1.14], [1.14, 1.46], [1.46, 2.34], [2.34, 2.52]]) tube(I, 0x0d0e10, 0.016, q(a, z), q(b, z)); tube(I, 0x0d0e10, 0.018, q(2.5, DZ[0]), q(2.5, DZ[1])); }
  // arka kapıların iç döşemesi
  for (const s of [1, -1]) { for (const [w, h, x, y] of [[0.8, 0.035, 0.455, 1.475], [0.74, 0.035, 0.455, 2.325], [0.035, 0.87, 0.07, 1.9], [0.035, 0.87, 0.82, 1.9]]) I.add(rbox(w, h, 0.03, 0.01), 0x1b1d20, s * x, y, -3.885); I.add(rbox(0.68, 0.5, 0.025, 0.011), 0x3c4045, s * 0.47, 1.1, -3.885); Im.add(rbox(0.03, 0.12, 0.02, 0.008), 0x9aa1a8, s * 0.13, 1.28, -3.87); }
  { const l = Lt.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), body); l.receiveShadow = false; }
  Yl.mesh(SM({ vertexColors: true, roughness: 0.28, metalness: 0.08 }), body, false, ao); soft.envMapIntensity = 0.6; I.mesh(trimI, body, false, ao); S.mesh(soft, body, false, ao); Im.mesh(metal, body, false, ao); Sa.mesh(seatA, body, false, ao); Sb.mesh(seatB, body, false, ao); const fringe = Fr.mesh(soft, body);

  // yolcu figürleri + kaptan
  const pm = SM({ vertexColors: true, roughness: 0.85 }), paxF = []; for (const [x, z, f] of SL) { const m = add(sitter(false), pm, x, f ? 1.1 : 1.08, z - 0.06); m.visible = false; paxF.push(m); }
  for (let k = 0; k < 8; k++) { const m = add(sitter(true), pm, -0.22 + (k % 2 ? 0.1 : -0.1), 1.42, -0.25 - k * 0.36); m.rotation.y = U.rand(-0.7, 0.7); m.visible = false; paxF.push(m); }
  const driver = add(sitter(false, true), pm, 0.5, 1.12, 0.42);

  // ================= TEKERLEKLER =================
  const tyreM = SM({ vertexColors: true, roughness: 0.88 }), rimM = SM({ vertexColors: true, roughness: 0.42, metalness: 0.45 }), wheels = [], rimC = {};
  const wheelGeo = (wd, dual, part, spor) => {
    const b = new Bag(), h = wd / 2, L = (P, n) => { const q = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(p[0], p[1])), n || 32); q.rotateZ(Math.PI / 2); return q; };
    const tr = (x) => { b.add(L([[0.205, -h], [0.25, -h - 0.004], [0.32, -h + 0.004], [0.348, -h + 0.02], [0.36, -h + 0.045], [0.36, h - 0.045], [0.348, h - 0.02], [0.32, h - 0.004], [0.25, h + 0.004], [0.205, h]]), 0x17181a, x); for (const g0 of [-0.3, 0, 0.3]) b.add(L([[0.3605, g0 * wd - 0.005], [0.3605, g0 * wd + 0.005]]), 0x050506, x); };
    if (part === 'lastik') { if (dual) { tr(0.06); tr(-0.17); } else tr(0); return b.geo(); }
    const o = (dual ? 0.06 : 0) + h; // dış yüz +x
    b.add(L([[0.208, -o - 0.004], [0.2, -o + 0.01], [0.185, -o + 0.03], [0.06, dual ? -o + 0.09 : -o + 0.015], [0.0, dual ? -o + 0.09 : -o + 0.015]], 36), 0x9ea5ac, 0); // rotateZ y -> -x
    if (spor) { const X0 = o - (dual ? 0.05 : 0.004); b.add(cyl(0.2, 0.2, 0.012, 36), 0x0c0d0e, X0 - 0.04, 0, 0, 0, 0, Math.PI / 2); b.add(new THREE.TorusGeometry(0.198, 0.012, 8, 40), 0xffffff, o - 0.002, 0, 0, 0, Math.PI / 2); for (let k = 0; k < 14; k++) { const a = (k >> 1) / 7 * 6.2832 + (k % 2 ? 0.14 : -0.14); b.add(rbox(0.026, 0.155, 0.026, 0.009), 0xffffff, X0, Math.cos(a) * 0.118, Math.sin(a) * 0.118, a + (k % 2 ? 0.1 : -0.1)); } b.add(cyl(0.05, 0.062, 0.05, 24), 0xffffff, X0, 0, 0, 0, 0, -Math.PI / 2); b.add(cyl(0.03, 0.03, 0.012, 20), 0x15171a, X0 + 0.027, 0, 0, 0, 0, -Math.PI / 2); return b.geo(); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832; b.add(cyl(0.024, 0.024, 0.012, 12), 0x121314, o - (dual ? 0.052 : 0.018), Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0, 0, Math.PI / 2); } for (let k = 0; k < 6; k++) { const a = k / 6 * 6.2832; b.add(cyl(0.011, 0.011, 0.03, 6), 0xd5dadf, o - (dual ? 0.075 : 0.012), Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0, 0, Math.PI / 2); }
    b.add(cyl(0.052, 0.06, dual ? 0.1 : 0.05, 20), 0x3a3e43, o - (dual ? 0.05 : 0.005), 0, 0, 0, 0, -Math.PI / 2); return b.geo();
  };
  const wF = wheelGeo(0.235, false, 'lastik'), wR = wheelGeo(0.2, true, 'lastik'), rimG = (f, sp) => { const k = f + '' + !!sp; return rimC[k] || (rimC[k] = f ? wheelGeo(0.235, false, 'jant', sp) : wheelGeo(0.2, true, 'jant', sp)); };
  for (const [x, z, front] of [[0.85, 2.15, true], [-0.85, 2.15, true], [0.82, -2.15, false], [-0.82, -2.15, false]]) { const pivot = new THREE.Group(); pivot.position.set(x, 0.36, z); g.add(pivot); const spin = new THREE.Group(); pivot.add(spin); const m = new THREE.Mesh(front ? wF : wR, tyreM), rim = new THREE.Mesh(rimG(front), rimM); if (x < 0) m.rotation.y = rim.rotation.y = Math.PI; m.castShadow = true; m.receiveShadow = rim.receiveShadow = true; spin.add(m, rim); wheels.push({ pivot, spin, front, rim }); }
  // aracın yere oturduğunu gösteren yumuşak temas gölgesi
  { const t = cTex(64, 128, (x, w, h) => { x.clearRect(0, 0, w, h); for (let i = 0; i < 20; i++) { x.fillStyle = 'rgba(0,0,0,.07)'; x.beginPath(); x.ellipse(w / 2, h / 2, w / 2 - 1 - i * 1.1, h / 2 - 1 - i * 1.1, 0, 0, 7); x.fill(); } }), q = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 7.9), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); q.rotation.x = -Math.PI / 2; q.position.set(0, 0.075, -0.33); q.renderOrder = 1; g.add(q); }
  // farlar (gece + selektör)
  const spot = new THREE.SpotLight(0xfff0d2, 0, 85, 0.5, 0.65, 1.1); spot.position.set(0, 1.15, 3.35); g.add(spot); spot.target.position.set(0, -0.6, 22); g.add(spot.target);
  return { g, body, paint, door, doorBase, wheels, headM, tailM, revM, spot, wheelS, wheelR, glass, glassF, needS, needR, drawCluster, drawScreen, scr, lever, stripM, mirrors, driver, paxF, dang, liner, ledM, hands, arms, fringe, seatA, seatB, floorM, simitM, rimM, rimG, plateM, backM, backMesh, sideLbl, film: [0.62, 0.14], sus: 0, sideX: (y, z) => xAt(y) * lin(WT, z), wins: { L: WL, R: WRr } };
}

const _X = new THREE.Vector3(1, 0, 0);
class Van {
  constructor(scene, colorHex) {
    this.m = buildVan(colorHex); scene.add(this.m.g);
    this.x = 0; this.z = 0; this.y = 0; this.yaw = 0; this.pitch = 0; this.roll = 0;
    this.vx = 0; this.vy = 0; this.r = 0; this.steer = 0;
    this.pf = { t: 1, b: 1, g: 1, s: 1, d: 1 }; // güç parçaları
    this.gear = 1; this.rev = false; this.rpm = 780; this.shiftT = 0; this.revHold = 0; this.fwdHold = 0;
    this.thr = 0; this.brk = 0; this.hand = false; this.axS = 0; this.ayS = 0;
    this.door = 0; this.doorTarget = 0; this.flash = 0;
    this.damage = 0; this.passengers = []; this.capacity = 24;
    this.spinA = 0; this.manual = false; this.mg = 1; this.slip = false; this.limiter = false;
  }
  setColor(hex) { this.m.paint.color.copy(LIN(hex)); }
  // içeriden bakarken camlar daha şeffaf
  setInside(on) { if (on === this.inside) return; this.inside = on; const M = this.m; M.glass.opacity = M.film[on ? 1 : 0]; M.hands.visible = on; if (on) this.moveHands(1); M.glassF.opacity = on ? 0.05 : 0.34; M.driver.visible = !on; }
  place(x, z, yaw) { this.x = x; this.z = z; this.yaw = yaw; this.vx = this.vy = this.r = 0; this.steer = 0; this.gear = 1; this.mg = 1; this.rev = false; this.syncMesh(0); }
  get fwd() { return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }; }
  get right() { return { x: -Math.cos(this.yaw), z: Math.sin(this.yaw) }; }
  mass() { return 2950 + this.passengers.length * 75; }
  stopped() { return Math.abs(this.vx) < 0.6 && Math.abs(this.vy) < 0.6; }
  doorPoint() { const f = this.fwd, r = this.right; return { x: this.x + r.x * 1.7 - f.x * 0.3, z: this.z + r.z * 1.7 - f.z * 0.3 }; }
  top() { return { x: this.x, y: this.y + 3.4, z: this.z }; }

  torque(rpm) { return this.pf.t * this.torque0(rpm); }
  torque0(rpm) { if (rpm > 4100) return 0; if (rpm < 1200) return 220 + (rpm - 780) / 420 * 140; if (rpm < 2400) return 360; return 360 - (rpm - 2400) / 1600 * 110; }

  // manuel vites: d = +1 yükselt, -1 düşür. Dönen: null (tamam) ya da 'grind' / 'over'
  shift(d) {
    if (!this.manual) return null;
    const ng = U.clamp(this.mg + d, -1, 6);
    if (ng === this.mg) return null;
    if (ng === -1 && this.vx > 1.2) return 'grind';
    if (ng >= 1 && this.vx < -1.2) return 'grind';
    if (ng >= 1) { const wr = Math.abs(this.vx) / 0.36 * 60 / (2 * Math.PI); if (wr * Van.MR[ng - 1] * Van.MFD > 4600) return 'over'; }
    this.mg = ng; this.shiftT = (ng === 0 ? 0.1 : 0.3) * this.pf.s; this.rev = ng === -1;
    return null;
  }
  update(dt, inp) {
    const R = Van.R, FD = 3.2, RW = 0.36;
    if (this.manual) return this.updateManual(dt, inp);
    // pedallar + geri vites mantığı
    if (!this.rev) {
      this.thr = inp.up ? 1 : 0; this.brk = inp.down ? 1 : 0;
      if (inp.down && !inp.up && this.vx < 0.3) { this.revHold += dt; if (this.revHold > 0.35) { this.rev = true; this.revHold = 0; } } else this.revHold = 0;
    } else {
      this.thr = inp.down ? 1 : 0; this.brk = inp.up ? 1 : 0;
      if (inp.up && !inp.down && this.vx > -0.3) { this.fwdHold += dt; if (this.fwdHold > 0.2) { this.rev = false; this.fwdHold = 0; this.gear = 1; } } else this.fwdHold = 0;
    }
    // direksiyon (hıza duyarlı)
    const sp = Math.abs(this.vx);
    const maxS = 0.66 / (1 + Math.max(0, sp - 3) / 6.5);
    const tgt = (inp.steer !== undefined ? inp.steer : (inp.left ? 1 : 0) - (inp.right ? 1 : 0)) * maxS;
    this.steerTo(tgt, dt, sp, inp.steer !== undefined);
    // otomatik şanzıman
    const wr = Math.abs(this.vx) / RW * 60 / (2 * Math.PI);
    let rpm;
    if (!this.rev) {
      rpm = wr * R[this.gear - 1] * FD;
      if (this.shiftT <= 0) {
        if (rpm > 3300 && this.gear < 7) { this.gear++; this.shiftT = 0.35 * this.pf.s; }
        else if (this.gear > 1) {
          const rDown = wr * R[this.gear - 2] * FD;
          if (rDown < 3000 && (rpm < 1300 || (this.thr > 0.9 && rpm < 1700 && rDown < 2700))) { this.gear--; this.shiftT = 0.25 * this.pf.s; }
        }
      }
    } else rpm = wr * 3.9 * FD;
    this.shiftT -= dt;
    if (rpm < 780) rpm = 780;
    if (sp < 4 && this.thr > 0) rpm = Math.max(rpm, 1150 + 1000 * this.thr * (1 - sp / 4));
    this.rpmT = rpm;
    this.rpm = U.lerp(this.rpm, rpm, 1 - Math.exp(-dt * 10));

    const n = 4, h = dt / n;
    for (let i = 0; i < n; i++) this.step(h);
    this.syncMesh(dt);
  }
  updateManual(dt, inp) {
    this.thr = inp.up ? 1 : 0; this.brk = inp.down ? 1 : 0; this.rev = this.mg === -1;
    const sp = Math.abs(this.vx), maxS = 0.66 / (1 + Math.max(0, sp - 3) / 6.5);
    const tgt = (inp.steer !== undefined ? inp.steer : (inp.left ? 1 : 0) - (inp.right ? 1 : 0)) * maxS;
    this.steerTo(tgt, dt, sp, inp.steer !== undefined);
    const wr = sp / 0.36 * 60 / (2 * Math.PI);
    let rpm; this.slip = false;
    if (this.mg === 0 || this.shiftT > 0) {
      // boşta / debriyaj basılı: motor serbest döner
      const cur = this.rpmT || 780, tg = 780 + this.thr * 3500;
      rpm = cur + U.clamp(tg - cur, -2600 * dt, 5200 * dt);
    } else {
      const ratio = this.mg === -1 ? Van.MREV : Van.MR[this.mg - 1];
      rpm = wr * ratio * Van.MFD;
      // otomatik debriyaj: kalkışta kaydırır
      if (rpm < 1050) { this.slip = true; rpm = Math.max(rpm, 820 + this.thr * (this.mg >= 3 ? 700 : 1100)); }
    }
    this.shiftT -= dt;
    this.rpmT = Math.min(rpm, 4600);
    this.rpm = U.lerp(this.rpm, this.rpmT, 1 - Math.exp(-dt * 12));
    this.limiter = this.rpmT > 4150 && this.thr > 0;
    const n = 4, h = dt / n;
    for (let i = 0; i < n; i++) this.step(h);
    this.syncMesh(dt);
  }

  // direksiyon: hız yumuşak başlar ve yumuşak biter; araç hızlandıkça ağırlaşır, kısa dokunuş küçük düzeltme yapar
  steerTo(tgt, dt, sp, ana) {
    const d = tgt - this.steer, back = Math.abs(tgt) < Math.abs(this.steer) || tgt * this.steer < 0, hz = 1 / (1 + sp / 12), m = (back ? 2.3 : 1.45) * hz * (ana ? 1.7 : 1), w = U.clamp(d * 9, -m, m), a = 15 * hz * dt * (ana ? 2 : 1);
    this.sv = (this.sv || 0) + U.clamp(w - (this.sv || 0), -a, a); this.steer += this.sv * dt; if (Math.abs(d) < 0.0008 && Math.abs(this.sv) < 0.02) { this.steer = tgt; this.sv = 0; }
  }
  driveF() {
    const R = Van.R, FD = 3.2, RW = 0.36, health = this.damage > 60 ? 0.7 : 1;
    let F = 0;
    if (this.manual) {
      if (this.mg === 0 || this.shiftT > 0) return 0;
      const ratio = this.mg === -1 ? Van.MREV : Van.MR[this.mg - 1];
      let T = this.thr * this.torque(this.rpmT || 800);
      if (this.slip) T *= this.mg >= 3 ? 0.25 : this.mg === 2 ? 0.7 : 1;
      if (this.rpmT > 4150) T = 0;
      if (this.thr === 0 && !this.slip) T = -(20 + (this.rpmT - 780) * 0.02); // motor freni
      F = T * ratio * Van.MFD * 0.9 / RW * health;
      return this.mg === -1 ? -F : F;
    }
    if (this.thr === 0 && !this.rev && this.shiftT <= 0 && Math.abs(this.vx) > 3) F -= (12 + ((this.rpmT || 800) - 780) * 0.012) * R[this.gear - 1] * FD / RW; // motor freni
    if (this.shiftT <= 0 || this.rev) {
      const ratio = this.rev ? 3.9 : R[this.gear - 1];
      F = this.thr * this.torque(this.rpmT || 800) * ratio * FD * 0.88 / RW * health;
    }
    if (this.thr === 0 && this.brk === 0 && !this.hand && Math.abs(this.vx) < 1.5) F += 900; // otomatik vites sürünmesi
    if (this.rev) { if (this.vx < -4.5) F = 0; F = -F; }
    return F;
  }

  step(h) {
    const m = this.mass(), g = 9.81, a = 2.0, b = 2.3, L = 4.3, Iz = m * 2.5, hc = 0.95, mu = 0.82 * this.pf.g;
    let vx = this.vx, vy = this.vy, r = this.r;
    const d = this.steer;
    // yokuşta tutma desteği (Bursa): durunca geri/ileri kaymaz, gaza basınca bırakır
    if (this.thr > 0 || CITY.ist) this.hold = false; else if (Math.abs(vx) < 0.12 && Math.abs(this.pitch) > 0.03) this.hold = true;
    let Nf = m * g * b / L - m * this.axS * hc / L, Nr = m * g * a / L + m * this.axS * hc / L;
    Nf = Math.max(Nf, 0.25 * m * g); Nr = Math.max(Nr, 0.25 * m * g);
    let Fd = U.clamp(this.driveF(), -mu * Nr, mu * Nr);
    const vxa = Math.max(Math.abs(vx), 2);
    const af = Math.atan2(vy + a * r, vxa) - d;
    const ar = Math.atan2(vy - b * r, vxa);
    const Fyf = U.clamp(-95000 * this.pf.g * af, -mu * Nf, mu * Nf);
    // arka çift teker: daha fazla yanal tutuş -> araç önden kayar (gerçek panelvan gibi)
    const rmu = mu * 1.3 * Nr * (this.hand ? 0.4 : 1);
    const lat = Math.sqrt(Math.max(0, rmu * rmu - 0.5 * Fd * Fd));
    const Fyr = U.clamp(-130000 * this.pf.g * ar, -lat, lat);
    const Fx = Fd - 1.45 * vx * Math.abs(vx) - m * g * Math.sin(this.pitch);
    const ax = (Fx - Fyf * Math.sin(d) * U.clamp((Math.abs(vx) - 1.5) / 3.5, 0, 1)) / m + r * vy; // yavaşta sahte yan kuvvet freni olmasın
    const ay = (Fyf * Math.cos(d) + Fyr) / m - r * vx;
    const rr = (a * Fyf * Math.cos(d) - b * Fyr) / Iz;
    vx += ax * h; vy += ay * h; r += rr * h;
    // fren + yuvarlanma direnci (işaret değiştiremez)
    const res = ((this.hold ? 26000 : this.brk * 26000 * this.pf.b * this.pf.g) + (this.hand ? 6500 : 0) + 0.013 * m * g) / m * h;
    if (vx !== 0) { const nv = vx - Math.sign(vx) * res; vx = Math.sign(nv) !== Math.sign(vx) ? 0 : nv; }
    // düşük hızda kinematik model
    const s = Math.abs(vx);
    if (s < 5) {
      const k = U.clamp((s - 1.5) / 3.5, 0, 1);
      r = U.lerp(vx * Math.tan(d) / L, r, k);
      vy = U.lerp(vy * 0.85, vy, k);
    }
    if (vx < 0) { r = vx * Math.tan(d) / L; vy *= 0.9; }
    this.vx = vx; this.vy = vy; this.r = r;
    this.axS = U.lerp(this.axS, U.clamp(ax, -10, 10), 0.08);
    this.ayS = U.lerp(this.ayS, U.clamp(vx * r, -10, 10), 0.08);
    const f = this.fwd, lf = { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) };
    this.x += (f.x * vx + lf.x * vy) * h; this.z += (f.z * vx + lf.z * vy) * h;
    this.yaw += r * h;
  }

  syncMesh(dt) {
    const f = this.fwd, rt = this.right;
    const hf = terrainH(this.x + f.x * 2.15, this.z + f.z * 2.15), hb = terrainH(this.x - f.x * 2.15, this.z - f.z * 2.15);
    const hl = terrainH(this.x - rt.x * 0.9, this.z - rt.z * 0.9), hr = terrainH(this.x + rt.x * 0.9, this.z + rt.z * 0.9);
    this.pitch = Math.atan2(hf - hb, 4.3); this.roll = Math.atan2(hl - hr, 1.8);
    this.y = (hf + hb) / 2;
    const M = this.m;
    M.g.position.set(this.x, this.y, this.z);
    M.g.rotation.set(-this.pitch, this.yaw, this.roll);
    const k = 1 - Math.exp(-dt * 6);
    M.body.rotation.x = U.lerp(M.body.rotation.x, U.clamp(-this.axS * 0.007, -0.045, 0.045), k);
    M.body.rotation.z = U.lerp(M.body.rotation.z, U.clamp(this.ayS * 0.011, -0.065, 0.065), k);
    this.spinA += this.vx / 0.36 * dt;
    for (const w of M.wheels) { w.spin.rotation.x = this.spinA; if (w.front) w.pivot.rotation.y = this.steer; }
    M.wheelR.rotation.z = -this.steer * 5; // sürücü +z yönüne bakar: sağa dönüş saat yönü
    // ibreler + vites kolu
    M.needS.rotation.z = 2.356 - U.clamp(Math.abs(this.vx) * 3.6 / 160, 0, 1) * 4.712;
    M.needR.rotation.z = 2.356 - U.clamp(this.rpm / 5000, 0, 1) * 4.712;
    const gt = this.manual ? (this.mg === -1 ? 'R' : this.mg === 0 ? 'N' : String(this.mg)) : (this.rev ? 'R' : 'D' + this.gear);
    this.odo = (this.odo || (G.save && G.save.odo) || 148230) + Math.abs(this.vx) * dt / 1000; const cs = { gear: gt, km: this.odo, door: this.door > 0.05, hand: this.hand, beam: DAY.night > 0.3, dmg: this.damage > 40 }, ck = [gt, Math.floor(this.odo), cs.door, cs.hand, cs.beam, cs.dmg].join(); if (ck !== this.gtShown) { this.gtShown = ck; M.drawCluster(cs); }
    if (M.hands.visible) this.moveHands(dt);
    let lx = 0, lz = 0;
    if (this.manual) { const P = { '-1': [-1.4, 1], 0: [0, 0], 1: [-1, 1], 2: [-1, -1], 3: [0, 1], 4: [0, -1], 5: [1, 1], 6: [1, -1] }[this.mg]; lx = P[0]; lz = P[1]; }
    else lz = this.rev ? 0.5 : -1;
    const lk = 1 - Math.exp(-dt * 18);
    M.lever.rotation.x = U.lerp(M.lever.rotation.x, lz * 0.3, lk); M.lever.rotation.z = U.lerp(M.lever.rotation.z, -lx * 0.22, lk);
    // kapı
    this.door = U.clamp(this.door + Math.sign(this.doorTarget - this.door) * dt * 1.4, 0, 1);
    const out = Math.min(this.door * 5, 1);
    M.door.position.set(M.doorBase.x - out * 0.09, 0, M.doorBase.z - Math.max(0, this.door - 0.15) / 0.85 * 1.28);
    // ışıklar
    this.flash = Math.max(0, this.flash - dt);
    const N = DAY.night;
    M.headM.emissiveIntensity = this.flash > 0 ? 9 : 0.45 + N * 4.5;
    M.spot.intensity = this.flash > 0 ? 10 : N * 7;
    if (!this.beam && CM.beam) { this.beam = new THREE.Mesh(CM.beamG, CM.beam.clone()); this.beam.position.z = 3.9; this.beam.scale.set(1.35, 1, 1.5); M.g.add(this.beam); }
    if (this.beam) { this.beam.visible = N > 0.05 || this.flash > 0; this.beam.material.visible = true; this.beam.material.opacity = this.flash > 0 ? 0.6 : N * 0.3; }
    M.tailM.emissiveIntensity = (this.brk > 0 || this.hand) ? 3 : 0.35 + N * 0.8;
    M.ledM.emissiveIntensity = (M.amb ? 1.6 : 0.5) + N * 1.6; M.liner.emissiveIntensity = M.amb ? 0.05 + N * 0.14 : N * (this.inside ? 0.05 : 0.16); M.stripM.emissiveIntensity = 0.12 + N * 1.5; if (M.neon) M.neon.opacity = 0.25 + N * 0.75; if (M.anim) for (const f of M.anim) f();
    // içerideki yolcular
    const np = this.passengers.length; if (np !== this.npShown) { this.npShown = np; M.paxF.forEach((q, i) => { q.visible = i < np; }); }
    // aynadan sarkan nazar boncuğu sallanır
    const D = this.dg || (this.dg = { x: 0, z: 0, vx: 0, vz: 0 }), h = Math.min(dt, 0.03); D.vx += (-D.x * 45 - D.vx * 1.6 + this.axS * 4.2) * h; D.vz += (-D.z * 45 - D.vz * 1.6 - this.ayS * 4.2) * h; D.x = U.clamp(D.x + D.vx * h, -0.9, 0.9); D.z = U.clamp(D.z + D.vz * h, -0.9, 0.9); M.dang.rotation.set(D.x, 0, D.z);
    M.revM.emissiveIntensity = this.rev ? 2 : 0;
  }

  // eller simitle birlikte döner; sınırına gelen el bırakıp geriden yeniden tutar (öbürü bırakmaz). Manuelde vites değişirken sağ el kola gider
  moveHands(dt) {
    const M = this.m, rot = M.wheelR.rotation.z, T = this._hv || (this._hv = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0.9, -0.435).normalize(), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0.435, 0.9).normalize())), new THREE.Vector3(0, 0, 1)]);
    for (const A of M.arms) {
      const O = M.arms[A.s > 0 ? 1 : 0]; let a = A.g + rot, d = a - A.base, up = 0; if (Math.abs(d) > 5) { A.g = A.base - rot; d = 0; A.t = 0; a = A.base; }
      if (A.t <= 0) {
        const far = Math.abs(d) > 0.95 && O.t <= 0 || Math.abs(d) > 1.3, idle = Math.abs(d) > 0.14 && Math.abs(this.steer) < 0.02 && O.t <= 0;
        if (far || idle) { A.t = A.T = far ? 0.17 : 0.3; A.a0 = a; A.a1 = A.base + (far ? -Math.sign(d) * 0.75 : 0); }
      }
      if (A.t > 0) { A.t -= dt; const q = U.clamp(1 - A.t / A.T, 0, 1), e = q * q * (3 - 2 * q); a = A.a0 + (A.a1 - A.a0) * e; up = Math.sin(Math.PI * q); A.g = a - rot; }
      const go = A.s < 0 && this.manual && this.shiftT > 0 ? 1 : 0; A.k += (go - A.k) * (1 - Math.exp(-dt * 16)); const R = 0.21 + up * 0.03;
      T[0].set(Math.cos(a) * R, Math.sin(a) * R, -up * 0.035); T[3].setFromAxisAngle(T[6], a);
      if (A.k > 0.01) { const L = M.lever; T[1].set(0, 0.19, 0).applyEuler(L.rotation).add(L.position).sub(M.wheelS.position).applyAxisAngle(_X, -M.wheelS.rotation.x); T[0].lerp(T[1], A.k); T[3].slerp(T[5], A.k); }
      A.hg.position.copy(T[0]); A.hg.quaternion.copy(T[3]);
      T[0].copy(A.w).applyQuaternion(T[3]).add(A.hg.position); T[1].copy(T[0]).sub(A.e); const L = T[1].length(); A.am.position.copy(A.e); A.am.scale.set(1, L, 1); A.am.quaternion.setFromUnitVectors(T[2], T[1].multiplyScalar(1 / L));
    }
  }

  // statik çarpışmalar; dönen değer çarpma hızı (m/s)
  collide() {
    const f = this.fwd, offs = [-2.9, -1.0, 0.9, 2.3], R = 1.05;
    let imp = 0;
    for (let it = 0; it < 2; it++) for (const o of offs) {
      const cx = this.x + f.x * o, cz = this.z + f.z * o;
      for (const o2 of W.col.at(cx, cz)) { const h = W.hitTest(o2, cx, cz, R); if (h) { imp = Math.max(imp, this.push(h.nx, h.nz, h.pen)); break; } }
    }
    return imp;
  }
  push(nx, nz, pen) {
    this.x += nx * pen; this.z += nz * pen;
    const f = this.fwd, l = { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) };
    let Vx = f.x * this.vx + l.x * this.vy, Vz = f.z * this.vx + l.z * this.vy;
    const vn = Vx * nx + Vz * nz; let imp = 0;
    if (vn < 0) { imp = -vn; Vx -= 1.25 * vn * nx; Vz -= 1.25 * vn * nz; Vx *= 0.92; Vz *= 0.92; this.r *= 0.6; }
    this.vx = Vx * f.x + Vz * f.z; this.vy = Vx * l.x + Vz * l.z;
    return imp;
  }
}
Van.R = [4.38, 2.86, 1.92, 1.37, 1.0, 0.82, 0.73];
Van.MR = [5.0, 2.75, 1.72, 1.2, 0.92, 0.76]; Van.MREV = 4.6; Van.MFD = 3.5;
