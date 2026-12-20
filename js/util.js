'use strict';
const U = {
  clamp: (v, a, b) => v < a ? a : v > b ? b : v,
  lerp: (a, b, t) => a + (b - a) * t,
  sstep: (a, b, x) => { const t = U.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); },
  rand: (a, b) => a + Math.random() * (b - a),
  randInt: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
  pick: a => a[Math.floor(Math.random() * a.length)],
  pickW: (a) => { let t = 0; for (const o of a) t += o.wt; let r = Math.random() * t; for (const o of a) { r -= o.wt; if (r <= 0) return o; } return a[0]; },
  money: v => '₺' + Math.round(v).toLocaleString('tr-TR'),
  hhmm: sec => { sec = Math.floor(sec); const h = Math.floor(sec / 3600) % 24, m = Math.floor(sec / 60) % 60; return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); },
  mmss: sec => { sec = Math.round(Math.abs(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m + ':' + String(s).padStart(2, '0'); },
  angDiff: (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
};
// sRGB hex -> linear THREE.Color (r128 has no automatic color management)
const LIN = h => new THREE.Color(h).convertSRGBToLinear();
function vcol(h, j) { const c = new THREE.Color(h); if (j) c.offsetHSL(0, 0, (Math.random() - 0.5) * j); c.convertSRGBToLinear(); return [c.r, c.g, c.b]; }
