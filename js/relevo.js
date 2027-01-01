// Relevo e cores de cada astro. A mesma conta desenha o planeta visto de longe,
// o chão visto de perto e a colisão da nave, então o que se vê é onde se pousa.
// Alturas em km; cores de 0 a 255.
import { ASTRO, deLatLon } from './astros.js';
import { LOCAIS } from './locais.js';

const G = Math.PI / 180;
const lim = (x, a, b) => (x < a ? a : x > b ? b : x);
const sv = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

function h3(x, y, z, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1640531527) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519 | 0); return (h ^ (h >>> 16)) >>> 0;
}
const grad = (h, x, y, z) => { const k = h & 15, u = k < 8 ? x : y, v = k < 4 ? y : k === 12 || k === 14 ? x : z; return ((k & 1) ? -u : u) + ((k & 2) ? -v : v); };
// Ruído de gradiente, de -1 a 1.
export function ruido(x, y, z, s) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
  const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
  const a = mix(mix(grad(h3(X, Y, Z, s), x, y, z), grad(h3(X + 1, Y, Z, s), x - 1, y, z), u), mix(grad(h3(X, Y + 1, Z, s), x, y - 1, z), grad(h3(X + 1, Y + 1, Z, s), x - 1, y - 1, z), u), v);
  const b = mix(mix(grad(h3(X, Y, Z + 1, s), x, y, z - 1), grad(h3(X + 1, Y, Z + 1, s), x - 1, y, z - 1), u), mix(grad(h3(X, Y + 1, Z + 1, s), x, y - 1, z - 1), grad(h3(X + 1, Y + 1, Z + 1, s), x - 1, y - 1, z - 1), u), v);
  return mix(a, b, w);
}
// Soma de ruídos cada vez menores. Para quando o detalhe fica menor que o passo.
export function fbm(d, f, n, s, fMax = 1e9, g = 0.5) {
  let a = 1, v = 0; for (let k = 0; k < n && f < fMax; k++) { v += a * ruido(d[0] * f, d[1] * f, d[2] * f, s + k); a *= g; f *= 2.03; } return v;
}
// Cristas de montanha.
export function crista(d, f, n, s, fMax = 1e9) {
  let a = 0.55, v = 0, p = 1; for (let k = 0; k < n && f < fMax; k++) { let r = 1 - Math.abs(ruido(d[0] * f, d[1] * f, d[2] * f, s + k)) * 1.5; r = r > 0 ? r * r : 0; v += a * r * p; p = lim(r * 1.4, 0, 1); a *= 0.48; f *= 2.07; } return v;
}
// Crateras em várias escalas. Profundidade pela regra medida na Lua (Pike, 1977).
function crateras(d, R, lMax, lMin, dens, s, passo) {
  let v = 0, o = 0;
  for (let L = lMax; L > lMin && L > passo * 3; L /= 1.9, o++) {
    const f = R / L, sx = s + o * 17, px = d[0] * f + o * 3.7, py = d[1] * f + o * 1.3, pz = d[2] * f - o * 2.9;
    const X = Math.floor(px - 0.5), Y = Math.floor(py - 0.5), Z = Math.floor(pz - 0.5);
    for (let i = 0; i < 8; i++) {
      const x = X + (i & 1), y = Y + ((i >> 1) & 1), z = Z + (i >> 2), h = h3(x, y, z, sx);
      if ((h & 255) > dens * 255) continue;
      const cx = x + 0.3 + ((h >>> 8) & 255) / 640 - px, cy = y + 0.3 + ((h >>> 16) & 255) / 640 - py, cz = z + 0.3 + (h >>> 24) / 640 - pz;
      const t = ((h3(x, y, z, sx + 5) & 255) / 255), rc = 0.12 + 0.26 * t * t, q = Math.sqrt(cx * cx + cy * cy + cz * cz) / rc;
      if (q > 1.9) continue;
      const D = 2 * rc * L, P = Math.min(0.2 * D, 1.04 * D ** 0.3), idade = 0.35 + 0.65 * ((h3(x, y, z, sx + 9) & 255) / 255);
      const fundo = D > 15 ? 0.55 : 0.15;
      let c = q < 1 ? -P * 0.8 * (1 - sv(fundo, 1, q) * 1.25) : P * 0.2 * (1 - sv(1, 1.9, q));
      if (D > 30 && q < 0.22) c += P * 0.3 * (1 - q / 0.22);
      v += c * idade;
    }
  }
  return v;
}
const pt = (lat, lon, r, h = 1) => ({ d: deLatLon(lat, lon), c: Math.cos(Math.min(r * 1.9, 179) * G), r: r * G, h });
// Distância ao centro do ponto, em raios (ou 9 quando está longe).
const dist = (d, p) => { const c = d[0] * p.d[0] + d[1] * p.d[1] + d[2] * p.d[2]; return c < p.c ? 9 : Math.acos(Math.min(1, c)) / p.r; };
const soma = (d, l, f) => { let v = 0; for (const p of l) { const q = dist(d, p); if (q < 1.9) v += f(q, p); } return v; };
const maxi = (d, l, f) => { let v = 0; for (const p of l) { const q = dist(d, p); if (q < 1.9) v = Math.max(v, f(q, p)); } return v; };
// Distância angular a uma linha de pontos (lat, lon).
const linha = (...ps) => ps.map(([a, b]) => deLatLon(a, b));
function ateLinha(d, l) {
  let m = 9, pos = 0;
  for (let k = 0; k + 1 < l.length; k++) {
    const a = l[k], b = l[k + 1], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
    const t = lim(((d[0] - a[0]) * x + (d[1] - a[1]) * y + (d[2] - a[2]) * z) / (x * x + y * y + z * z), 0, 1);
    const q = Math.hypot(d[0] - a[0] - x * t, d[1] - a[1] - y * t, d[2] - a[2] - z * t); if (q < m) { m = q; pos = (k + t) / (l.length - 1); }
  }
  return [m / G, pos];
}
const bacia = (q, p) => (q < 1 ? -p.h * (1 - sv(0.75, 1.05, q) * 1.15) : p.h * 0.15 * (1 - sv(1.05, 1.6, q)));
// Raios claros de cratera jovem.
function raios(d, l, s) {
  return maxi(d, l, (q, p) => {
    const t = Math.abs(p.d[1]) > 0.99 ? [1, 0, 0] : [p.d[2], 0, -p.d[0]], m = Math.hypot(...t), e = [t[0] / m, 0, t[2] / m];
    const n = [p.d[1] * e[2], p.d[2] * e[0] - p.d[0] * e[2], -p.d[1] * e[0]];
    const an = Math.atan2(d[0] * e[0] + d[2] * e[2], d[0] * n[0] + d[1] * n[1] + d[2] * n[2]);
    const r = Math.max(0, ruido(Math.cos(an) * 5, Math.sin(an) * 5, q * 1.2, s + 3) * 1.9 + 0.12);
    return p.h * Math.max((1 - sv(0.03, 0.14, q)) * 0.9, r * (1 - q / 1.9) ** 1.6 * sv(0.02, 0.1, q));
  });
}

// ---------- dados de cada astro ----------
const LUA = {
  mares: [pt(33, -16, 17), pt(28, 17.5, 10), pt(8.5, 31, 12), pt(17, 59, 7.5), pt(-5, 51, 10), pt(-15, 35, 5), pt(-24, -39, 6), pt(-21, -17, 10), pt(20, -57, 17), pt(4, -50, 13), pt(-8, -32, 10), pt(40, -50, 10), pt(56, 0, 6), pt(55, -22, 6), pt(56, 22, 6), pt(-10, -23, 7), pt(13, 4, 6), pt(-20, -93, 5), pt(27, 148, 4.5), pt(-33, 163, 4), pt(1, 87, 5), pt(13, 84, 5)],
  raios: [pt(-43.3, -11.4, 36, 1), pt(9.6, -20, 13, 0.7), pt(8.1, -38, 9, 0.7), pt(23.7, -47.5, 7, 0.9), pt(16, 47, 7, 0.5), pt(-5, 91, 10, 0.5), pt(36, 103, 14, 0.6), pt(-21, -152, 12, 0.5), pt(61, 100, 9, 0.6), pt(-9, 61, 6, 0.5)],
  bacias: [pt(33, -16, 19, 2), pt(17, 59, 9, 2.2), pt(-19, -93, 15, 2.5), pt(-53, -169, 36, 4), pt(-15, 35, 8, 1.5), pt(-24, -39, 7.5, 1.5), pt(28, 17.5, 12, 1.6), pt(27, 148, 7, 2)],
  unicas: [pt(-43.3, -11.4, 1.42, 4.2), pt(9.6, -20, 1.55, 3.4), pt(8.1, -38, 0.5, 2.4), pt(23.7, -47.5, 0.66, 3), pt(-58.4, -14.4, 3.7, 3), pt(51.6, -9.4, 1.65, 2), pt(-9.2, -1.8, 2.5, 2)],
};
const MARTE = {
  vulcoes: [pt(18.65, -133.8, 5.3, 21), pt(11.9, -104.1, 4, 12), pt(1.5, -112.9, 3.4, 8.5), pt(-8.4, -120.1, 4, 11), pt(25, 147.2, 4, 12), pt(40, -110, 9, 5), pt(31, -149, 2.5, 3)],
  bacias: [pt(-42.4, 70.5, 19, 7), pt(-49.7, -43, 10, 5), pt(13, 87, 11, 3.5), pt(-5.4, 137.8, 1.3, 3.5), pt(18.4, 77.5, 0.42, 1)],
  canyon: [linha([-7, -96], [-8, -85], [-10, -76], [-13, -66], [-14, -58], [-13, -50], [-8, -40]), linha([-5.5, -84], [-6, -76], [-7, -70]), linha([-13.5, -76], [-12, -68], [-12, -62])],
  escuro: [pt(9, 69, 9, 1), pt(0, 68, 7, 0.9), pt(-6, 0, 9, 0.9), pt(-7, 20, 11, 0.6), pt(45, -30, 17, 0.75), pt(-22, 135, 18, 0.7), pt(-15, 110, 14, 0.7), pt(-28, 165, 17, 0.7), pt(-33, -150, 20, 0.7), pt(-26, -85, 7, 0.6), pt(-25, -30, 15, 0.7), pt(-42, -75, 15, 0.5), pt(-20, 80, 12, 0.5), pt(-38, -10, 16, 0.5), pt(40, 105, 11, 0.5)],
};
const MERC = { raios: [pt(-11, -32, 20, 0.8), pt(-34, 12, 15, 0.7), pt(58, 15, 22, 0.9), pt(26, 124, 15, 0.7), pt(-27, -57, 12, 0.7), pt(22, 64, 12, 0.6), pt(-65, -110, 20, 0.6), pt(-3, -125, 14, 0.6)], bacias: [pt(30.5, 170.2, 18, 2), pt(-33, 88, 10, 1.8), pt(-20, -124, 9, 2), pt(28, -165, 4, 1.6)] };
const VENUS = { altas: [pt(67, -5, 14, 3.5), pt(65, 20, 13, 2.5), pt(-8, 85, 20, 2.4), pt(-9, 105, 18, 2.2), pt(-12, 130, 18, 2.6), pt(-5, 155, 14, 1.6), pt(25, -78, 11, 3), pt(-25, -75, 9, 2), pt(2, -8, 9, 1.7), pt(0.9, -165, 7, 3.4), pt(-55, 0, 11, 1.4)], picos: [pt(65.2, 3.3, 4, 7), pt(0.9, -165.5, 3, 4)] };
const IO = { vulc: [], anel: pt(-18.7, 104.7, 11), };
for (let k = 0; k < 95; k++) { const a = h3(k, 7, 1, 3) / 4294967296, b = h3(k, 3, 8, 4) / 4294967296, c = h3(k, 1, 2, 5) / 4294967296; IO.vulc.push(pt(Math.asin(a * 2 - 1) / G * 0.95, b * 360, 0.7 + 2.8 * c * c, 0.5 + c)); }
IO.vulc.push(pt(-18.7, 104.7, 2, 1.3), pt(13, 51, 4.2, 1.2));
const EUROPA = []; // riscas: círculos máximos tortos
for (let k = 0; k < 46; k++) { const a = h3(k, 1, 1, 90) / 2147483648 - 1, b = h3(k, 2, 1, 91) / 4294967296 * 6.283, s = Math.sqrt(1 - a * a), j = h3(k, 4, 1, 92) / 2147483648 - 1, c = h3(k, 5, 2, 93) / 4294967296 * 6.283, t = Math.sqrt(1 - j * j); EUROPA.push({ n: [s * Math.cos(b), a, s * Math.sin(b)], c: [t * Math.cos(c), j, t * Math.sin(c)], l: 0.002 + 0.007 * (k % 7 === 0 ? 1.6 : (k % 5) / 7), off: (h3(k, 9, 1, 94) / 2147483648 - 1) * 0.45, abre: 0.1 + 0.8 * (h3(k, 6, 2, 95) / 4294967296) }); }
const GELO = { calisto: [pt(14.7, 304, 9)], };
const PLUTAO = { esq: [pt(22, 176, 15), pt(36, 172, 10), pt(4, 180, 11), pt(-10, 184, 7)], dir: [pt(14, 198, 14), pt(28, 204, 11), pt(0, 200, 11), pt(-12, 194, 8)], esc: [pt(-8, 95, 20), pt(-12, 125, 20), pt(-6, 62, 17), pt(-12, 150, 12), pt(-5, 30, 14), pt(-20, 230, 10), pt(-8, 260, 11), pt(-10, 300, 11)] };
const RACHAS = [[-78, 20], [-81, 75], [-84, 130], [-80, 170]].map(([a, b], k) => linha([a + 6, b - 50 + k * 4], [-87 + k, b], [a - 2, b + 130]));

// ---------- alturas ----------
const ALT = {
  lua(d, p) {
    const w = fbm(d, 9, 4, 11, 1 / p * 300) * 0.09, e = [d[0] + w, d[1] - w, d[2] + w * 0.5];
    const mar = maxi(e, LUA.mares, (q) => 1 - sv(0.75, 1.08, q)), f = 1737 / p * 0.45;
    let h = fbm(d, 2, 5, 12, f) * 1.6 + 0.9 - mar * 2.6 + soma(d, LUA.bacias, bacia) * (1 - mar * 0.6);
    h += crateras(d, 1737, 330, 90, 0.5 * (1 - mar), 21, p) + crateras(d, 1737, 90, 0.05, mix(0.62, 0.2, mar), 22, p);
    h += fbm(d, 300, 14, 13, f, 0.52) * mix(0.16, 0.05, mar);
    return h + soma(d, LUA.unicas, (q, c) => bacia(q, c) + (q < 0.2 ? c.h * 0.45 * (1 - q / 0.2) : 0));
  },
  mercurio(d, p) { const f = 2440 / p * 0.45, liso = sv(0.05, 0.5, fbm(d, 1.7, 3, 30)); return fbm(d, 2.2, 6, 31, f) * 1.1 + soma(d, MERC.bacias, bacia) + crateras(d, 2440, 420, 0.06, mix(0.62, 0.3, liso), 33, p) + fbm(d, 300, 14, 34, f, 0.52) * 0.14; },
  venus(d, p) {
    const f = 6052 / p * 0.45, w = fbm(d, 4, 3, 40) * 0.07, e = [d[0] + w, d[1] + w, d[2] - w], a = soma(e, VENUS.altas, (q, c) => c.h * (1 - sv(0.2, 1.3, q)) * 0.7);
    return Math.max(-2, fbm(d, 2.5, 7, 41, f) * 0.9 + a + soma(e, VENUS.picos, (q, c) => c.h * (1 - sv(0, 1.3, q))) + crista(d, 24, 9, 42, f) * (0.35 + a * 0.5)) + fbm(d, 900, 13, 43, f) * 0.1 + crateras(d, 6052, 300, 40, 0.1, 44, p);
  },
  marte(d, p) {
    const f = 3390 / p * 0.45, lat = d[1], n = fbm(d, 2.2, 5, 50) * 0.22, norte = sv(0.02, 0.38, lat + n + (d[0] * 0.1));
    const thar = 1 - sv(0.3, 1.5, dist(d, THARSIS)); let h = mix(1.6, -3.6, norte * (1 - thar * 0.8)) + thar * 4.5 + fbm(d, 3, 6, 51, f) * 0.7;
    h += soma(d, MARTE.bacias, bacia);
    h += soma(d, MARTE.vulcoes, (q, c) => { let v = c.h * Math.max(0, 1 - q) ** 1.15; if (q < 0.13) v = Math.min(v, c.h * (0.87 ** 1.15) - 2.4 * (1 - sv(0.07, 0.13, q))); if (c.h > 20 && q > 0.86 && q < 1.02) v += 2.5 * sv(1.02, 0.97, q); return v; });
    const ro = fbm(d, 20, 5, 52, f) * 1.5;
    for (let k = 0; k < 3; k++) { const [m, t] = ateLinha(d, MARTE.canyon[k]), larg = (k ? 0.9 : 1.5) * (0.5 + Math.sin(t * Math.PI) * 0.9); if (m < larg * 2.5) h -= (k ? 5 : 7.5) * (1 - sv(larg * 0.45, larg, m + ro * 0.55)) * sv(0, 0.1, t) * sv(1, 0.85, t); }
    const sul = 1 - norte; h += crateras(d, 3390, 230, 0.08, mix(0.12, 0.48, sul) * (1 - thar * 0.75), 53, p) * 0.75;
    const duna = fbm(d, 40, 2, 55);
    h += crista(d, 60, 11, 54, f) * 0.35 * sul + fbm(d, 420, 14, 56, f, 0.5) * 0.12;
    if (p < 0.03 && duna > 0.1) { const a = d[0] * 3390 / 0.11 + ruido(d[0] * 9000, d[1] * 9000, d[2] * 9000, 57) * 2.5 + d[2] * 9000; h += (1 - Math.abs(Math.sin(a))) * 0.004 * sv(0.1, 0.3, duna); }
    const g = Math.asin(lat) / G; if (g > 79) h += 2 * sv(79, 84, g + n * 9); if (g < -84) h += 2 * sv(-84, -87, g - n * 5);
    return h;
  },
  ceres(d, p) { const f = 470 / p * 0.45; return fbm(d, 2, 6, 60, f) * 2.5 + crateras(d, 470, 160, 0.05, 0.6, 61, p) + fbm(d, 90, 13, 62, f, 0.52) * 0.25 + soma(d, [OCC], (q) => bacia(q, { h: 3.5 }) + (q < 0.12 ? 0.5 : 0)) + soma(d, [AHUNA], (q) => 4 * (1 - sv(0.5, 1.1, q))); },
  io(d, p) { const f = 1822 / p * 0.45; return fbm(d, 3, 6, 70, f) * 0.5 + crista(d, 9, 9, 71, f) ** 3 * 7 * sv(0.1, 0.5, fbm(d, 5, 2, 72)) + fbm(d, 200, 13, 73, f) * 0.05 + soma(d, IO.vulc, (q, c) => (q < 1 ? -0.9 * c.h * (1 - sv(0.7, 1, q)) : 0.25 * (1 - sv(1, 1.8, q)))); },
  europa(d, p) { const f = 1561 / p * 0.45, r = riscas(d, p); return r * 0.22 + fbm(d, 12, 5, 80, f) * 0.06 + crista(d, 120, 11, 81, f) * 0.13 + sv(0.25, 0.5, fbm(d, 7, 3, 82)) * crista(d, 260, 8, 83, f) * 0.25 + crateras(d, 1561, 60, 3, 0.03, 84, p) * 0.5; },
  ganimedes(d, p) { const f = 2634 / p * 0.45, e = ganEsc(d), s = sulcos(d, 85); return fbm(d, 3, 6, 86, f) * 0.5 + (1 - e) * s * 0.45 + crateras(d, 2634, 200, 0.06, mix(0.25, 0.5, e), 87, p) * 0.6 + fbm(d, 300, 13, 88, f) * 0.1; },
  calisto(d, p) { const f = 2410 / p * 0.45, q = dist(d, VALH); let h = fbm(d, 2, 6, 90, f) * 0.5 + crateras(d, 2410, 260, 0.05, 0.75, 91, p) * 0.7 + fbm(d, 300, 13, 92, f) * 0.1; if (q < 1.8) h += Math.sin(q * 62 + fbm(d, 12, 3, 93) * 2) * 0.28 * sv(1.7, 0.5, q); return h; },
  encelado(d, p) { const f = 252 / p * 0.45, sul = sv(-0.75, -0.92, d[1]), v = sv(0.05, 0.35, fbm(d, 1.6, 3, 100)); let h = fbm(d, 3, 6, 101, f) * 0.25 + crista(d, 14, 10, 102, f) * 0.45 * Math.max(v, sul) + crateras(d, 252, 34, 0.05, 0.5 * (1 - Math.max(v, sul)), 103, p) * 0.6 + fbm(d, 60, 13, 104, f) * 0.05; h -= rachas(d) * 0.5; return h; },
  tita(d, p) {
    const f = 2575 / p * 0.45, l = lagos(d); let h = 0.25 + fbm(d, 3, 7, 110, f) * 0.3 + crista(d, 18, 10, 111, f) * 0.5 * sv(0, 0.4, fbm(d, 3, 2, 112));
    const du = dunasTita(d); if (p < 0.4 && du > 0) h += (1 - Math.abs(Math.sin(d[1] * 2575 / 0.9 + fbm(d, 300, 3, 113, f) * 3))) ** 2 * 0.08 * du;
    h = mix(h, -0.12, l); return h <= 0 ? 0 : h + fbm(d, 1200, 12, 114, f) * 0.02 * sv(0, 0.05, h);
  },
  japeto(d, p) { const f = 735 / p * 0.45, la = Math.abs(Math.asin(d[1])) / G; return fbm(d, 2, 6, 120, f) * 1.6 + crateras(d, 735, 330, 0.05, 0.65, 121, p) + fbm(d, 100, 13, 122, f) * 0.2 + 13 * (1 - sv(0.1, 1, la)) * sv(-0.2, 0.5, -d[2] * -1 + fbm(d, 9, 3, 123) * 0.4 + 0.4); },
  miranda(d, p) { const f = 236 / p * 0.45, c = coroas(d); let h = fbm(d, 2.4, 6, 130, f) * 1.6 + crateras(d, 236, 60, 0.04, 0.55 * (1 - c.k), 131, p) + c.k * (Math.sin(c.x * 46) * 0.7 - 1.5) + fbm(d, 50, 13, 132, f) * 0.12; const [m] = ateLinha(d, RUPES); if (m < 14) { const l = ((d[0] - RUPES[0][0]) * RN[0] + (d[1] - RUPES[0][1]) * RN[1] + (d[2] - RUPES[0][2]) * RN[2]) / G; h += 9 * (sv(-1, 1, l + fbm(d, 30, 4, 133, f)) * 2 - 1) * sv(13, 3, m); } return h; },
  titania(d, p) { const f = 788 / p * 0.45; let h = fbm(d, 2, 6, 140, f) * 1 + crateras(d, 788, 200, 0.05, 0.5, 141, p) * 0.8 + fbm(d, 100, 13, 142, f) * 0.15; for (const l of CANT) { const [m] = ateLinha(d, l); if (m < 6) h -= 3 * (1 - sv(1.2, 3, m + fbm(d, 14, 4, 143) * 1.4)); } return h; },
  tritao(d, p) { const f = 1353 / p * 0.45, cap = sv(0.05, -0.2, d[1] + fbm(d, 4, 4, 150) * 0.2), c = crateras(d, 1353, 45, 25, 0.95, 151, p); return fbm(d, 3, 6, 152, f) * 0.25 + c * 0.25 * (1 - cap) + sulcos(d, 153) * 0.2 * (1 - cap) + fbm(d, 250, 13, 154, f) * 0.07 + crateras(d, 1353, 24, 0.08, 0.07, 155, p); },
  plutao(d, p) { const f = 1188 / p * 0.45, c = coracao(d), e = c.e; let h = fbm(d, 2.4, 6, 160, f) * 1.1 + crateras(d, 1188, 190, 0.06, 0.4 * (1 - e) * (1 - c.d * 0.7), 161, p) + crista(d, 22, 10, 162, f) * (0.5 + 3.2 * sv(0.02, 0.4, e) * sv(0.95, 0.5, e)) + fbm(d, 200, 13, 163, f) * 0.1; const cel = celulas(d, 1188 / 30); return mix(h, -2.6 + sv(0, 0.12, cel) * 0.06 + fbm(d, 900, 11, 164, f) * 0.02, sv(0.5, 0.9, e)); },
  caronte(d, p) { const f = 606 / p * 0.45; let h = fbm(d, 2, 6, 170, f) * 1.2 + crateras(d, 606, 150, 0.05, d[1] > 0 ? 0.5 : 0.25, 171, p) * 0.8 + fbm(d, 90, 13, 172, f) * 0.15; const [m] = ateLinha(d, SEREN); if (m < 9) h -= 5 * (1 - sv(1.5, 4.5, m + fbm(d, 12, 4, 173) * 2)); return h; },
  terra(d, p) {
    const f = 6371 / p * 0.45, D = amostra(d), n = fbm(d, 55, 8, 180, f) * 0.5, c = (D[0] - 128) / 9 + n * 1.2;
    if (c <= 0) return Math.max(-6, c * 0.45);           // fundo do mar (a superfície fica em zero)
    const b = sv(0, 5, c), M = D[1] / 255 * 7.2, k = crista(d, 42, 12, 181, f);
    return 0.006 + b * (0.16 + fbm(d, 9, 9, 182, f) * 0.16 + fbm(d, 300, 13, 184, f, 0.48) * 0.05) * sv(0, 0.4, c) + M * (0.35 + k * 1.25) * b + D[3] / 255 * b * 0.4;
  },
};
const THARSIS = pt(0, -105, 38), OCC = pt(19.8, 239.3, 5.6), AHUNA = pt(-10.5, 316, 1.1), VALH = pt(14.7, 304, 25);
const CANT = [linha([-20, -20], [-5, 10], [-18, 45]), linha([20, -40], [5, -5]), linha([-45, 0], [-30, 40])];
const SEREN = linha([12, -70], [2, -20], [6, 20], [-4, 70]);
const RUPES = linha([-22, 340], [-14, 356]);
const RN = (() => { const a = RUPES[0], b = RUPES[1], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], c = [a[1] * v[2] - a[2] * v[1], a[2] * v[0] - a[0] * v[2], a[0] * v[1] - a[1] * v[0]], m = Math.hypot(...c); return c.map((x) => x / m); })();
function sulcos(d, s) { const r = ruido(d[0] * 4, d[1] * 4, d[2] * 4, s) * 7, a = ruido(d[0] * 2.5, d[1] * 2.5, d[2] * 2.5, s + 1) * 6; return Math.sin((d[0] * Math.cos(a) + d[1] * Math.sin(a) + d[2] * 0.6) * 130 + r * 3) * 0.5 + 0.5; }
const ganEsc = (d) => sv(-0.03, 0.06, fbm(d, 2.1, 4, 185) + (1 - sv(0.5, 1.1, dist(d, pt(30, 220, 32)))) * 0.4 - 0.03);
const rachas = (d) => { if (d[1] > -0.85) return 0; let v = 0; const w = ruido(d[0] * 20, d[1] * 20, d[2] * 20, 105) * 1.2; for (const l of RACHAS) { const [m] = ateLinha(d, l); v = Math.max(v, 1 - sv(0.15, 0.9, Math.abs(m + w * 0.4))); } return v; };
const dunasTita = (d) => sv(0.42, 0.25, Math.abs(d[1])) * sv(-0.05, 0.2, fbm(d, 2.3, 5, 115)) * sv(0.6, 1.1, dist(d, XAN));
const XAN = pt(-10, -100, 24);
const MARES_T = [pt(68, 48, 9), pt(74, 40, 6), pt(79, 110, 4), pt(78, -112, 6), pt(-74, 180, 3.5), pt(60, 52, 5)];
const lagos = (d) => { if (Math.abs(d[1]) < 0.75) return 0; const w = fbm(d, 14, 6, 116) * 0.55; let v = maxi(d, MARES_T, (q) => 1 - sv(0.85, 1, q + w)); if (d[1] > 0.85) v = Math.max(v, sv(0.42, 0.47, fbm(d, 26, 3, 117))); return v; };
function coroas(d) { let k = 0, x = 0; for (const c of COR) { const a = Math.abs(d[0] * c.a[0] + d[1] * c.a[1] + d[2] * c.a[2]), b = Math.abs(d[0] * c.b[0] + d[1] * c.b[1] + d[2] * c.b[2]), m = d[0] * c.p.d[0] + d[1] * c.p.d[1] + d[2] * c.p.d[2] > 0 ? Math.max(a * 1.2, b, (a + b) * 0.75) : 9, v = 1 - sv(c.t * 0.94, c.t, m); if (v > k) { k = v; x = m; } } return { k, x }; }
const COR = [[-88, 0, 0.42], [-20, 70, 0.4], [-25, -75, 0.45]].map(([a, b, t]) => { const p = pt(a, b, 30), q = deLatLon(a + 90 > 90 ? a - 90 : a + 90, b), n = p.d; return { p, t, a: q, b: [n[1] * q[2] - n[2] * q[1], n[2] * q[0] - n[0] * q[2], n[0] * q[1] - n[1] * q[0]] }; });
function coracao(d) { const w = fbm(d, 7, 4, 165) * 0.18; return { e: maxi(d, PLUTAO.esq, (q) => 1 - sv(0.75, 1.05, q + w)), d: maxi(d, PLUTAO.dir, (q) => 1 - sv(0.5, 1.2, q + w * 2)) }; }
// Distância à borda da célula mais próxima (placas de nitrogênio).
function celulas(d, f) {
  const x = d[0] * f, y = d[1] * f, z = d[2] * f, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = 9, b = 9;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const h = h3(X + i, Y + j, Z + k, 166), q = Math.hypot(X + i + (h & 255) / 255 - x, Y + j + ((h >>> 8) & 255) / 255 - y, Z + k + ((h >>> 16) & 255) / 255 - z); if (q < a) { b = a; a = q; } else if (q < b) b = q; }
  return b - a;
}
function riscas(d, p) {
  let v = 0; const w = fbm(d, 3, 4, 89) * 0.11;
  for (const r of EUROPA) {
    if (d[0] * r.c[0] + d[1] * r.c[1] + d[2] * r.c[2] < -0.5 + r.abre) continue;
    const q = Math.abs(d[0] * r.n[0] + d[1] * r.n[1] + d[2] * r.n[2] + w - r.off), l = Math.max(r.l, p / 1561 * 0.7);
    if (q < l * 2.2) v = Math.max(v, (1 - sv(l * 0.5, l * 2.2, q)) * (q < r.l * 0.2 ? 0.6 : 1) * Math.min(1, r.l / l));
  }
  return v;
}

// ---------- mapa da Terra (litoral, montanhas, aridez, gelo) ----------
let TD = null;
export function usaTerra(dados) { TD = dados; }      // { l, a, px: Uint8Array com 4 canais }
const sai = [128, 0, 0, 0];
function amostra(d) {
  if (!TD) return sai;
  const { l, a, px } = TD, x = (Math.atan2(-d[2], d[0]) / (2 * Math.PI) + 0.5) * l - 0.5, y = (0.5 - Math.asin(lim(d[1], -1, 1)) / Math.PI) * a - 0.5;
  const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, x0 = (X + l) % l, x1 = (X + 1 + l) % l, y0 = lim(Y, 0, a - 1), y1 = lim(Y + 1, 0, a - 1);
  for (let k = 0; k < 4; k++) sai[k] = mix(mix(px[(y0 * l + x0) * 4 + k], px[(y0 * l + x1) * 4 + k], u), mix(px[(y1 * l + x0) * 4 + k], px[(y1 * l + x1) * 4 + k], u), v);
  return sai;
}

// ---------- cores: devolve [r, g, b, água] ----------
const cinza = (d, h, c, k, s) => { const n = 1 + fbm(d, 6, 6, s) * 0.22 + h * k; return [c[0] * n, c[1] * n, c[2] * n, 0]; };
const COR_ = {
  lua(d, h) { const w = fbm(d, 9, 4, 11) * 0.09, e = [d[0] + w, d[1] - w, d[2] + w * 0.5], m = maxi(e, LUA.mares, (q) => 1 - sv(0.5, 1.2, q)) * (0.86 + fbm(d, 7, 4, 15) * 0.5), c = mc([158, 154, 148], [78, 77, 79], lim(m, 0, 1)); const r = raios(d, LUA.raios, 16) * 75, n = 1 + fbm(d, 14, 6, 17) * 0.16 + h * 0.018; return [c[0] * n + r, c[1] * n + r, c[2] * n + r, 0]; },
  mercurio(d, h) { const b = sv(-0.1, 0.5, fbm(d, 1.7, 4, 30)), c = mc([128, 119, 110], [152, 138, 122], b), r = raios(d, MERC.raios, 35) * 85, n = 1 + fbm(d, 10, 6, 36) * 0.2 + h * 0.03, a = dist(d, MERC.bacias[0]) < 1 ? 14 : 0; return [c[0] * n + r + a, c[1] * n + r + a * 0.8, c[2] * n + r + a * 0.4, 0]; },
  venus(d, h) { const t = sv(-1.5, 4, h + fbm(d, 14, 6, 45) * 1.2), c = mc([104, 52, 20], [226, 152, 72], t), n = 1 + fbm(d, 50, 5, 46) * 0.3; return [c[0] * n, c[1] * n, c[2] * n, 0]; },
  marte(d, h) {
    const w = fbm(d, 5, 5, 58) * 0.16, e = [d[0] + w, d[1] + w * 0.5, d[2] - w], esc = lim(maxi(e, MARTE.escuro, (q, c) => c.h * (1 - sv(0.35, 1.25, q))) * (1 + fbm(d, 16, 4, 59) * 0.9), 0, 0.95);
    let c = mc([178, 104, 66], [78, 56, 50], esc); c = mc(c, [206, 148, 106], sv(0.1, 0.6, fbm(d, 2.6, 5, 49)) * (1 - esc) * 0.7); const n = 1 + fbm(d, 30, 6, 48) * 0.18 + lim(h, -6, 12) * 0.008; c = [c[0] * n, c[1] * n, c[2] * n];
    const g = Math.asin(d[1]) / G + w * 22, gelo = Math.max(sv(79, 82, g), sv(-83, -86, g + Math.sin(Math.atan2(d[2], d[0]) + 1) * 2)); c = mc(c, [238, 236, 234], gelo * 0.95); return [...c, 0];
  },
  ceres(d, h) { const c = cinza(d, h, [98, 95, 92], 0.03, 63), q = dist(d, OCC), b = q < 0.3 ? 1 - sv(0.07, 0.26, q + fbm(d, 60, 3, 64) * 0.1) : 0, s = sv(0.62, 0.75, fbm(d, 22, 3, 65)) * 50; return [c[0] + b * 170 + s, c[1] + b * 172 + s, c[2] + b * 176 + s, 0]; },
  io(d) {
    const n = fbm(d, 3, 6, 74), m = fbm(d, 9, 5, 75), la = Math.abs(d[1]); let c = mc([232, 214, 120], [246, 240, 200], sv(-0.1, 0.4, n)); c = mc(c, [206, 150, 66], sv(0.05, 0.5, m)); c = mc(c, [150, 96, 54], sv(0.6, 0.95, la + m * 0.2) * 0.8);
    c = mc(c, [176, 190, 110], sv(0.3, 0.6, fbm(d, 5, 4, 76)) * 0.5); const q = dist(d, IO.anel); if (q < 1.9) c = mc(c, [196, 62, 30], (1 - sv(0.1, 0.38, Math.abs(q - 0.85 + m * 0.15))) * 0.85);
    const v = maxi(d, IO.vulc, (k) => 1 - sv(0.55, 1, k + m * 0.35)), hal = maxi(d, IO.vulc, (k) => (1 - sv(0.8, 1.9, k)) * 0.45); c = mc(c, [220, 110, 50], hal); c = mc(c, [38, 26, 22], v); return [...c, 0];
  },
  europa(d, h, p) { const r = riscas(d, p), m = sv(0.05, 0.45, fbm(d, 2.6, 5, 87)), t = sv(0.25, 0.5, fbm(d, 7, 3, 82)); let c = mc([226, 224, 216], [188, 160, 130], m * 0.6 + t * 0.35); c = mc(c, [140, 84, 56], lim(r * 0.85, 0, 1)); const n = 1 + fbm(d, 20, 6, 86) * 0.12; return [c[0] * n, c[1] * n, c[2] * n, 0.25]; },
  ganimedes(d, h) { const e = ganEsc(d), s = sulcos(d, 85), c = mc([156, 148, 138], [92, 84, 76], e), n = 1 + fbm(d, 12, 6, 97) * 0.22 + (1 - e) * (s - 0.5) * 0.14, r = sv(0.72, 0.95, Math.abs(d[1]) + fbm(d, 5, 3, 98) * 0.1) * 45 + raios(d, GR, 99) * 90; return [c[0] * n + r, c[1] * n + r, c[2] * n + r, 0]; },
  calisto(d, h) { const n = fbm(d, 8, 6, 94), q = dist(d, VALH), a = (q < 1.9 ? (1 - sv(0.1, 0.5, q)) * 55 : 0) + sv(0.3, 0.9, h * 1.3) * 60 + raios(d, CR, 95) * 110, k = 1 + n * 0.3; return [84 * k + a, 75 * k + a, 66 * k + a * 0.95, 0]; },
  encelado(d, h) { const n = 1 + fbm(d, 9, 5, 106) * 0.06 + h * 0.05, r = rachas(d); const c = mc([232, 238, 242], [120, 178, 196], r * 0.8); return [c[0] * n, c[1] * n, c[2] * n, 0.3]; },
  tita(d, h) { const l = h <= 0 ? 1 : 0; if (l) return [22, 18, 14, 1]; const du = dunasTita(d), x = 1 - sv(0.5, 1.1, dist(d, XAN)), n = 1 + fbm(d, 12, 6, 118) * 0.25; let c = mc([168, 122, 66], [74, 48, 26], du); c = mc(c, [206, 168, 110], x * 0.8); return [c[0] * n, c[1] * n, c[2] * n, 0]; },
  japeto(d, h) { const w = fbm(d, 3, 5, 124) * 0.5, esc = sv(-0.1, 0.25, d[2] + w * 0.6 - Math.abs(d[1]) * 0.35 + 0.05); const c = mc([206, 198, 184], [44, 34, 26], esc), n = 1 + fbm(d, 9, 5, 125) * 0.18 + h * 0.008; return [c[0] * n, c[1] * n, c[2] * n, 0]; },
  miranda(d, h) { const c = coroas(d), s = Math.sin(c.x * 46) * 0.5 + 0.5; return cinza(d, h, c.k > 0.3 ? mc([118, 120, 124], [176, 178, 182], s) : [148, 150, 154], 0.012, 134); },
  titania(d, h) { const c = cinza(d, h, [142, 134, 126], 0.04, 144), r = sv(0.5, 0.8, fbm(d, 9, 3, 145)) * 35; return [c[0] + r, c[1] + r, c[2] + r, 0]; },
  tritao(d, h) { const w = fbm(d, 4, 4, 150) * 0.2, cap = sv(0.05, -0.2, d[1] + w), n = fbm(d, 9, 6, 156); let c = mc([184, 176, 158], [228, 196, 182], cap); c = mc(c, [240, 226, 214], cap * sv(0, 0.5, n)); const e = cap * sv(0.45, 0.62, fbm([d[0], d[1] * 2.5, d[2]], 10, 3, 157)); c = mc(c, [84, 70, 66], e * 0.75); const k = 1 + n * 0.12 + h * 0.1; return [c[0] * k, c[1] * k, c[2] * k, 0.1]; },
  plutao(d, h) { const c = coracao(d), w = fbm(d, 5, 6, 167), esc = maxi(d, PLUTAO.esc, (q) => 1 - sv(0.6, 1.2, q + w * 0.5)), pol = sv(0.55, 0.9, d[1] + w * 0.2); let k = mc([196, 160, 126], [84, 42, 26], esc); k = mc(k, [212, 182, 130], pol * 0.8); k = mc(k, [232, 214, 190], c.d * 0.9); k = mc(k, [244, 234, 216], sv(0.3, 0.7, c.e)); const n = 1 + fbm(d, 26, 5, 168) * 0.14; return [k[0] * n, k[1] * n, k[2] * n, 0]; },
  caronte(d, h) { const w = fbm(d, 5, 5, 174), p = sv(0.72, 0.93, d[1] + w * 0.2), c = mc([140, 136, 132], [112, 66, 50], p * 0.85), n = 1 + w * 0.14 + h * 0.02; return [c[0] * n, c[1] * n, c[2] * n, 0]; },
  terra(d, h) {
    const D = amostra(d), la = Math.asin(lim(d[1], -1, 1)) / G, ab = Math.abs(la), n = fbm(d, 30, 7, 186), gel = D[3] / 255;
    const marGelo = Math.max(sv(74, 80, la + n * 7), sv(-63, -69, la + n * 7));
    if (h <= 0) { const f = sv(0, -2.6, h), c = mc(mc([44, 112, 124], [14, 52, 92], sv(0, 0.35, f)), [5, 20, 48], sv(0.3, 1, f)); return marGelo > 0.5 ? [222, 230, 236, 0] : [...c, 1]; }
    const ar = lim(D[2] / 255 + n * 0.28, 0, 1), frio = sv(46, 66, ab + n * 9 + h * 7);
    let c = mc([38, 58, 26], [78, 88, 46], sv(12, 42, ab + n * 10)); c = mc(c, [124, 116, 62], sv(0.3, 0.55, ar)); c = mc(c, [202, 166, 112], sv(0.5, 0.85, ar)); c = mc(c, [104, 98, 78], frio * 0.85);
    c = mc(c, [112, 98, 82], sv(1.6, 3.4, h + n) * 0.75); c = mc(c, [194, 180, 140], sv(0.012, 0.007, h) * 0.8 * (1 - frio));
    const neve = Math.max(sv(0.35, 0.65, gel + n * 0.15), sv(5.6 - ab * 0.085, 6.6 - ab * 0.085, h + n * 1.2), sv(69, 76, ab + n * 8)); c = mc(c, [240, 244, 248], neve); const k = 1 + fbm(d, 200, 4, 187) * 0.22; return [c[0] * k, c[1] * k, c[2] * k, 0];
  },
};
const GR = [pt(-39, 228, 12, 1), pt(40, 196, 9, 0.9), pt(0, 30, 8, 0.8), pt(-14, 130, 9, 0.8)], CR = [pt(40, 220, 7, 0.9), pt(-9, 120, 9, 0.9), pt(-34, 20, 7, 0.9), pt(62, 40, 8, 0.8), pt(5, 265, 5, 0.9)];

// ---------- lugares de pouso: um círculo plano em volta de cada local com modelo ----------
const PLANOS = {}; for (const l of LOCAIS) if (l.m) { l.d = deLatLon(l.lat, l.lon); (PLANOS[l.astro] ||= []).push(l); } else l.d = deLatLon(l.lat, l.lon);

export function altura(a, d, passo = 0.0015) {
  const f = ALT[a.id]; if (!f) return 0;
  let h = f(d, passo);
  if (a.id === 'terra' && h < 0) h = passo < 5 ? 0 : h;
  const l = PLANOS[a.id];
  if (l && passo < 0.5) for (const p of l) {
    const q = Math.hypot(d[0] - p.d[0], d[1] - p.d[1], d[2] - p.d[2]) * a.R; if (q > 1.2) continue;
    if (p.h0 === undefined) p.h0 = Math.max(a.id === 'terra' ? 0.045 : -99, f(p.d, 0.6));
    h = mix(p.h0, h, sv(0.15, 1.2, q));
  }
  return h;
}
export function fundo(d, passo) { return ALT.terra(d, passo); }   // Terra com o fundo do mar
export function cor(a, d, h, passo = 0.0015) { const f = COR_[a.id]; return f ? f(d, h, passo) : [128, 128, 128, 0]; }

// ---------- gigantes gasosos: faixas de nuvens ----------
const FAIXAS = {
  jupiter: [[-90, 120, 104, 92], [-62, 142, 126, 112], [-48, 186, 170, 150], [-40, 158, 130, 104], [-33, 224, 212, 190], [-24, 222, 206, 180], [-19, 166, 106, 70], [-10, 178, 112, 72], [-6, 228, 216, 196], [3, 236, 226, 206], [7, 190, 128, 82], [14, 160, 92, 58], [19, 226, 212, 184], [26, 206, 180, 146], [30, 168, 132, 102], [38, 206, 190, 166], [48, 158, 138, 118], [62, 140, 126, 114], [90, 116, 104, 98]],
  saturno: [[-90, 156, 142, 112], [-60, 196, 176, 132], [-40, 218, 196, 148], [-22, 232, 212, 164], [-8, 238, 220, 176], [5, 244, 228, 188], [16, 230, 208, 158], [30, 222, 198, 148], [46, 206, 184, 138], [62, 192, 174, 134], [78, 160, 158, 132], [90, 124, 132, 120]],
  urano: [[-90, 168, 210, 216], [-30, 158, 206, 214], [20, 166, 212, 220], [50, 190, 226, 230], [90, 206, 234, 236]],
  netuno: [[-90, 84, 128, 190], [-50, 96, 146, 206], [-20, 88, 136, 202], [10, 102, 154, 212], [45, 92, 140, 204], [90, 78, 122, 186]],
};
const GRS = pt(-22.5, -60, 9), NE = pt(-20, 40, 7);
export function corGas(id, d) {
  const F = FAIXAS[id], forte = { jupiter: 1, saturno: 0.25, urano: 0.05, netuno: 0.25 }[id];
  let la = Math.asin(lim(d[1], -1, 1)) / G; const e = [d[0], d[1] * 4.5, d[2]];
  const w1 = fbm(e, 3, 4, 200), q0 = [e[0] * 2 + w1 * 0.25, e[1] * 2.2, e[2] * 2 - w1 * 0.25], t = fbm(q0, 4, 6, 204), fino = fbm([d[0] + t * 0.03, d[1] * 9 + t * 0.06, d[2]], 9, 6, 210);
  la += (t * 3.4 + w1 * 1.2) * forte; let turb = 1 + (fino * 0.16 + t * 0.09) * (0.25 + forte * 0.75), c, gr = 0, rx = 9;
  const M = id === 'jupiter' ? GRS : id === 'netuno' ? NE : null;
  if (M) { // mancha: as faixas contornam o oval
    const x = Math.atan2(-d[2], d[0]) / G - (M === GRS ? -60 : 40), y = Math.asin(lim(d[1], -1, 1)) / G - (M === GRS ? -22.5 : -20); rx = Math.hypot(x / (M === GRS ? 9.5 : 8), y / (M === GRS ? 6 : 5.5));
    if (rx < 2.4) { la += Math.sign(y || 1) * 5 * sv(2.4, 1, rx) * (M === GRS ? 1 : 0.5); gr = 1 - sv(0.82, 1.06, rx + t * 0.12); turb += Math.sin(rx * 14 + Math.atan2(y, x) * 2 + t * 4) * 0.06 * sv(1.3, 0.5, rx); }
  }
  let k = 0; while (k < F.length - 2 && F[k + 1][0] < la) k++; const A = F[k], B = F[k + 1]; c = mc(A.slice(1), B.slice(1), sv(0, 1, lim((la - A[0]) / (B[0] - A[0]), 0, 1)));
  if (id === 'jupiter') { c = mc(c, [200, 96, 60], gr * 0.9); const o = fbm([d[0], d[1] * 1.6, d[2]], 17, 2, 220); if (la < -36 && la > -60) c = mc(c, [240, 232, 218], sv(0.42, 0.6, o) * 0.8); if (rx > 1 && rx < 1.35) c = mc(c, [240, 228, 208], 0.55 * sv(1.35, 1.1, rx)); }
  if (id === 'netuno') { c = mc(c, [50, 82, 150], gr * 0.7); c = mc(c, [226, 236, 246], sv(0.4, 0.8, fbm([d[0], d[1] * 7, d[2]], 5, 5, 221)) * 0.55); }
  return [c[0] * turb, c[1] * turb, c[2] * turb, 0];
}
// Nuvens da Terra (0 a 255): redemoinhos, zona de convergência e frentes frias.
export function nuvem(d) {
  const la = Math.asin(lim(d[1], -1, 1)) / G, w = fbm(d, 2.2, 4, 230), w2 = fbm([d[2], d[0], d[1]], 2.6, 4, 234), e = [d[0] + w * 0.28, d[1] + w2 * 0.14, d[2] - w * 0.24];
  const faixa = 0.16 * Math.exp(-(((la - 5) / 8) ** 2)) + 0.2 * Math.exp(-(((Math.abs(la) - 55) / 17) ** 2)) - 0.16 * Math.exp(-(((Math.abs(la) - 24) / 10) ** 2));
  const g = fbm(e, 3.4, 8, 240, 1e9, 0.58), f = fbm(d, 42, 5, 250, 1e9, 0.6);
  return lim(sv(-0.02, 0.75, g * 0.85 + faixa + f * 0.22) * 285, 0, 255);
}
// Névoa contínua de Vênus e Titã vistos do espaço.
export function veu(id, d) { const t = fbm([d[0] + fbm(d, 2, 3, 260) * 0.4, d[1] * 3, d[2]], 2.5, 6, 262); return id === 'venus' ? [232 + t * 22, 208 + t * 26, 156 + t * 34] : [214 + t * 6, 152 + t * 6, 68 + t * 5 + Math.max(0, d[1]) * 14]; }
