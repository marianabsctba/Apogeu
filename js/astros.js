// O sistema solar: dados reais dos astros, posição de cada um em qualquer data
// e as contas de órbita. Distâncias em km, tempo em segundos desde J2000,
// ângulos em radianos. Eixos: x e -z no plano da órbita da Terra, y para o norte.
import { soma, sub, esc, maisK, dot, cruz, mod, uni } from './vetor.js';

export const UA = 149597870.7;
export const DIA = 86400;
export const C_LUZ = 299792.458;
const G = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12);
export const paraT = (data) => (data.getTime() - J2000) / 1000;
export const paraData = (t) => new Date(J2000 + t * 1000);

// orb dos planetas: a (UA), e, i, L, longitude do periélio, nodo e as variações por
// século (JPL, "Approximate Positions of the Planets", válidas de 1800 a 2050).
// orb das luas: a (km), e, i sobre o equador do planeta, período em dias.
// polo: ascensão reta, declinação, W0 e giro por dia (IAU).
// ar: densidade na base (kg/m³), altura de escala (km), nome do que se respira.
const P = (a, e, i, L, w, n, da, de, di, dL, dw, dn) => ({ a, e, i, L, w, n, da, de, di, dL, dw, dn });
export const ASTROS = [
  { id: 'sol', nome: 'Sol', tipo: 'estrela', R: 695700, mu: 132712440018, polo: [286.13, 63.87, 84.176, 14.1844], temp: 5772 },
  { id: 'mercurio', nome: 'Mercúrio', tipo: 'rochoso', pai: 'sol', R: 2439.7, mu: 22031.87, temp: 440, polo: [281.01, 61.41, 329.55, 6.1385025],
    orb: P(0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081) },
  { id: 'venus', nome: 'Vênus', tipo: 'rochoso', pai: 'sol', R: 6051.8, mu: 324858.6, temp: 737, polo: [272.76, 67.16, 160.2, -1.4813688], ar: { rho: 65, H: 15.9 },
    orb: P(0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418) },
  { id: 'terra', nome: 'Terra', tipo: 'rochoso', pai: 'sol', R: 6371, mu: 398600.44, temp: 288, polo: [0, 90, 190.147, 360.9856235], ar: { rho: 1.225, H: 8.5 },
    orb: P(1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0) },
  { id: 'lua', nome: 'Lua', tipo: 'rochoso', pai: 'terra', R: 1737.4, mu: 4902.8, temp: 250, orb: { lunar: true, a: 384748, e: 0.0549, i: 5.145 } },
  { id: 'marte', nome: 'Marte', tipo: 'rochoso', pai: 'sol', R: 3389.5, mu: 42828.37, temp: 210, polo: [317.681, 52.887, 176.63, 350.89198226], ar: { rho: 0.02, H: 11.1 },
    orb: P(1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343) },
  { id: 'ceres', nome: 'Ceres', tipo: 'rochoso', pai: 'sol', R: 469.7, mu: 62.63, temp: 168, polo: [291.418, 66.764, 170.65, 952.1532],
    orb: P(2.7675, 0.0758, 10.59, 160.63, 153.93, 80.33, 0, 0, 0, 7820.37, 0, 0) },
  { id: 'jupiter', nome: 'Júpiter', tipo: 'gasoso', pai: 'sol', R: 69911, mu: 126686534, temp: 165, polo: [268.057, 64.495, 284.95, 870.536], ar: { rho: 0.16, H: 27 },
    orb: P(5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106) },
  { id: 'io', nome: 'Io', tipo: 'rochoso', pai: 'jupiter', R: 1821.6, mu: 5959.92, temp: 110, orb: { a: 421800, e: 0.0041, i: 0.05, per: 1.769138 } },
  { id: 'europa', nome: 'Europa', tipo: 'rochoso', pai: 'jupiter', R: 1560.8, mu: 3202.74, temp: 102, orb: { a: 671100, e: 0.0094, i: 0.47, per: 3.551181 } },
  { id: 'ganimedes', nome: 'Ganimedes', tipo: 'rochoso', pai: 'jupiter', R: 2634.1, mu: 9887.83, temp: 110, orb: { a: 1070400, e: 0.0013, i: 0.2, per: 7.154553 } },
  { id: 'calisto', nome: 'Calisto', tipo: 'rochoso', pai: 'jupiter', R: 2410.3, mu: 7179.29, temp: 134, orb: { a: 1882700, e: 0.0074, i: 0.2, per: 16.689017 } },
  { id: 'saturno', nome: 'Saturno', tipo: 'gasoso', pai: 'sol', R: 58232, mu: 37931207, temp: 134, polo: [40.589, 83.537, 38.9, 810.7939024], ar: { rho: 0.19, H: 59.5 },
    orb: P(9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794) },
  { id: 'encelado', nome: 'Encélado', tipo: 'rochoso', pai: 'saturno', R: 252.1, mu: 7.211, temp: 75, orb: { a: 238040, e: 0.0047, i: 0.02, per: 1.370218 } },
  { id: 'tita', nome: 'Titã', tipo: 'rochoso', pai: 'saturno', R: 2574.7, mu: 8978.14, temp: 94, ar: { rho: 5.4, H: 21 }, orb: { a: 1221870, e: 0.0288, i: 0.35, per: 15.945 } },
  { id: 'japeto', nome: 'Jápeto', tipo: 'rochoso', pai: 'saturno', R: 734.5, mu: 120.5, temp: 110, orb: { a: 3560820, e: 0.0286, i: 15.5, per: 79.32 } },
  { id: 'urano', nome: 'Urano', tipo: 'gasoso', pai: 'sol', R: 25362, mu: 5793951, temp: 76, polo: [257.311, -15.175, 203.81, -501.1600928], ar: { rho: 0.42, H: 27.7 },
    orb: P(19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589) },
  // A órbita das luas de Urano acompanha o giro dele, que é ao contrário do norte (i = 180 - i real).
  { id: 'miranda', nome: 'Miranda', tipo: 'rochoso', pai: 'urano', R: 235.8, mu: 4.3, temp: 60, orb: { a: 129390, e: 0.0013, i: 175.7, per: 1.413479 } },
  { id: 'titania', nome: 'Titânia', tipo: 'rochoso', pai: 'urano', R: 788.4, mu: 228.2, temp: 70, orb: { a: 435910, e: 0.0011, i: 179.9, per: 8.706234 } },
  { id: 'netuno', nome: 'Netuno', tipo: 'gasoso', pai: 'sol', R: 24622, mu: 6835100, temp: 72, polo: [299.36, 43.46, 253.18, 536.3128492], ar: { rho: 0.45, H: 19.7 },
    orb: P(30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664) },
  { id: 'tritao', nome: 'Tritão', tipo: 'rochoso', pai: 'netuno', R: 1353.4, mu: 1427.6, temp: 38, orb: { a: 354760, e: 0, i: 156.9, per: 5.876854 } },
  { id: 'plutao', nome: 'Plutão', tipo: 'rochoso', pai: 'sol', R: 1188.3, mu: 869.6, temp: 44, polo: [132.993, -6.163, 302.695, 56.3625225],
    orb: P(39.48211675, 0.2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684, -0.00031596, 0.0000517, 0.00004818, 145.20780515, -0.04062942, -0.01183482) },
  { id: 'caronte', nome: 'Caronte', tipo: 'rochoso', pai: 'plutao', R: 606, mu: 105.9, temp: 53, orb: { a: 19591, e: 0, i: 0, per: 6.387221 } },
];
export const ASTRO = Object.fromEntries(ASTROS.map((a) => [a.id, a]));

// Do sistema do equador da Terra (catálogos) para os eixos do jogo.
const OBL = 23.4392911 * G;
export function deEquatorial(ar, dec) {
  const x = Math.cos(dec * G) * Math.cos(ar * G), y = Math.cos(dec * G) * Math.sin(ar * G), z = Math.sin(dec * G);
  const ye = y * Math.cos(OBL) + z * Math.sin(OBL), ze = -y * Math.sin(OBL) + z * Math.cos(OBL);
  return [x, ze, -ye];
}
// Direção no corpo (giro junto com ele) a partir de latitude e longitude em graus.
export const deLatLon = (lat, lon) => [Math.cos(lat * G) * Math.cos(lon * G), Math.sin(lat * G), -Math.cos(lat * G) * Math.sin(lon * G)];
export const paraLatLon = (d) => [Math.asin(Math.max(-1, Math.min(1, d[1]))) / G, Math.atan2(-d[2], d[0]) / G];

ASTROS.forEach((a, k) => {
  a.ordem = k; a.filhos = [];
  if (a.polo) {
    a.eixo = deEquatorial(a.polo[0], a.polo[1]);
    a.nodo = deEquatorial(a.polo[0] + 90, 0);
    a.nodo2 = cruz(a.eixo, a.nodo);
    a.giro = a.polo[3] * G / DIA;
  }
  a.g0 = a.mu / (a.R * a.R);
  if (a.ar) {
    a.topoAr = a.ar.H * Math.log(a.ar.rho / 1e-9);   // acima disso o arrasto é desprezível
    a.entrada = a.ar.H * Math.log(a.ar.rho / 2e-5);  // onde o piloto automático chega freado
  } else { a.topoAr = 0; a.entrada = Math.min(15, a.R * 0.02); }
  a.estac = Math.max(a.topoAr * 1.15, a.R * 0.06);   // altitude da órbita de estacionamento
});
ASTROS.forEach((a) => {
  if (!a.pai) { a.soi = Infinity; a.nivel = 0; return; }
  const pai = a.pai = ASTRO[a.pai];
  pai.filhos.push(a);
  a.nivel = pai.nivel + 1;
  const o = a.orb;
  a.aKm = o.L !== undefined ? o.a * UA : o.a;
  a.soi = Math.max(aSoi(a), a.R * 3);
  if (!o.per && !o.lunar) a.periodo = 36525 * DIA * 360 / (o.dL - o.dw);
  else a.periodo = o.lunar ? 27.321661 * DIA : o.per * DIA;
  if (!a.polo) { a.preso = true; a.giro = 2 * Math.PI / a.periodo; }
});
function aSoi(a) { return a.aKm * (a.mu / a.pai.mu) ** 0.4; }

export function kepler(M, e) {
  M = ((M % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
  let E = e > 0.8 ? Math.PI * Math.sign(M || 1) : M;
  for (let k = 0; k < 30; k++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d; if (Math.abs(d) < 1e-13) break;
  }
  return E;
}

function elementos(a, t) {
  const o = a.orb, d = t / DIA;
  if (o.lunar) {
    const n = 125.08 - 0.0529538 * d, w = 83.353 + 0.1114036 * d, L = 218.316 + 13.176396 * d;
    return { a: o.a, e: o.e, i: o.i * G, n: n * G, w: (w - n) * G, M: (L - w) * G, taxa: (13.176396 - 0.1114036) * G / DIA };
  }
  if (o.L !== undefined) {
    const T = d / 36525;
    const n = o.n + o.dn * T, w = o.w + o.dw * T, L = o.L + o.dL * T;
    return { a: (o.a + o.da * T) * UA, e: o.e + o.de * T, i: (o.i + o.di * T) * G, n: n * G, w: (w - n) * G, M: (L - w) * G, taxa: (o.dL - o.dw) * G / (36525 * DIA) };
  }
  const taxa = 2 * Math.PI / a.periodo;
  return { a: o.a, e: o.e, i: o.i * G, n: a.ordem * 1.3, w: a.ordem * 2.1, M: a.ordem * 2.4 + taxa * t, taxa };
}

// Posição e velocidade em relação ao astro pai.
function calcula(a, t) {
  const el = elementos(a, t), E = kepler(el.M, el.e), c = Math.cos(E), s = Math.sin(E), b = Math.sqrt(1 - el.e * el.e);
  const Ed = el.taxa / (1 - el.e * c);
  const x = el.a * (c - el.e), y = el.a * b * s, vx = -el.a * s * Ed, vy = el.a * b * c * Ed;
  // Base do plano de referência: eclíptica para planetas e Lua, equador do planeta para as outras luas.
  let X = [1, 0, 0], Y = [0, 0, -1], Z = [0, 1, 0];
  if (a.nivel === 2 && !a.orb.lunar) { X = a.pai.nodo; Y = a.pai.nodo2; Z = a.pai.eixo; }
  const cn = Math.cos(el.n), sn = Math.sin(el.n), ci = Math.cos(el.i), si = Math.sin(el.i), cw = Math.cos(el.w), sw = Math.sin(el.w);
  const N = maisK(esc(X, cn), Y, sn), N2 = maisK(maisK(esc(X, -sn * ci), Y, cn * ci), Z, si);
  const p = maisK(esc(N, cw), N2, sw), q = maisK(esc(N, -sw), N2, cw);
  return { t, r: maisK(esc(p, x), q, y), v: maisK(esc(p, vx), q, vy) };
}
// A órbita da Lua gira depressa (nodo e perigeu): a velocidade sai da diferença de posições.
function calculaLua(a, t) {
  const e = calcula(a, t);
  e.v = esc(sub(calcula(a, t + 60).r, calcula(a, t - 60).r), 1 / 120);
  return e;
}
export function rel(a, t) {
  if (!a.pai) return { r: [0, 0, 0], v: [0, 0, 0] };
  const c = a._c;
  if (c) for (let k = 0; k < c.length; k++) if (c[k].t === t) return c[k];
  const e = a.orb.lunar ? calculaLua(a, t) : calcula(a, t);
  if (!c) a._c = [e]; else { c.unshift(e); if (c.length > 4) c.pop(); }
  return e;
}
export function abs(a, t) {
  let r = [0, 0, 0], v = [0, 0, 0];
  for (let b = a; b.pai; b = b.pai) { const e = rel(b, t); r = soma(r, e.r); v = soma(v, e.v); }
  return { r, v };
}
// Posição do astro b vista do astro a.
export function entre(a, b, t) {
  if (b.pai === a) return rel(b, t);
  if (a === b) return { r: [0, 0, 0], v: [0, 0, 0] };
  if (a.pai === b) { const e = rel(a, t); return { r: esc(e.r, -1), v: esc(e.v, -1) }; }
  const A = abs(a, t), B = abs(b, t);
  return { r: sub(B.r, A.r), v: sub(B.v, A.v) };
}
// Base do corpo: X na longitude zero, Y no polo norte, Z completando.
export function base(a, t) {
  let X, Y;
  if (a.preso) {
    const e = rel(a, t); Y = uni(cruz(e.r, e.v)); X = uni(esc(e.r, -1));
  } else {
    const W = (a.polo[2] + a.polo[3] * t / DIA) % 360 * G;
    Y = a.eixo; X = maisK(esc(a.nodo, Math.cos(W)), a.nodo2, Math.sin(W));
  }
  return { X, Y, Z: cruz(X, Y) };
}
export const praFora = (B, d) => [B.X[0] * d[0] + B.Y[0] * d[1] + B.Z[0] * d[2], B.X[1] * d[0] + B.Y[1] * d[1] + B.Z[1] * d[2], B.X[2] * d[0] + B.Y[2] * d[1] + B.Z[2] * d[2]];
export const praDentro = (B, v) => [dot(B.X, v), dot(B.Y, v), dot(B.Z, v)];
export const girando = (a, B, r) => cruz(esc(B.Y, a.giro), r);

// ---------- Órbita de dois corpos ----------
const stC = (z) => (z > 1e-6 ? (1 - Math.cos(Math.sqrt(z))) / z : z < -1e-6 ? (Math.cosh(Math.sqrt(-z)) - 1) / -z : 0.5 - z / 24);
const stS = (z) => { if (z > 1e-6) { const s = Math.sqrt(z); return (s - Math.sin(s)) / (s * s * s); } if (z < -1e-6) { const s = Math.sqrt(-z); return (Math.sinh(s) - s) / (s * s * s); } return 1 / 6 - z / 120; };

export function propaga(r, v, mu, dt) {
  if (dt === 0) return { r, v };
  const r0 = mod(r), v2 = dot(v, v), sm = Math.sqrt(mu), al = 2 / r0 - v2 / mu, rv = dot(r, v) / sm;
  if (al > 0) { const per = 2 * Math.PI / (sm * al ** 1.5); if (Math.abs(dt) > per) dt %= per; }
  const F = (x) => { const z = al * x * x, C = stC(z), S = stS(z); return { f: rv * x * x * C + (1 - al * r0) * x ** 3 * S + r0 * x - sm * dt, d: rv * x * (1 - z * S) + (1 - al * r0) * x * x * C + r0, C, S }; };
  // A função é crescente em x: cerca a raiz e mistura Newton com bisseção.
  let a = 0, b = sm * dt / r0, k = 0;
  if (al < 0 && Math.abs(b) > 1 / Math.sqrt(-al)) b = Math.sign(dt) / Math.sqrt(-al);
  while (F(b).f * Math.sign(dt) < 0 && k++ < 80) { a = b; b *= 1.6; }
  if (a > b) [a, b] = [b, a];
  let x = (a + b) / 2, R;
  for (k = 0; k < 80; k++) {
    R = F(x); if (R.f > 0) b = x; else a = x;
    let n = x - R.f / R.d; if (!(n > a && n < b)) n = (a + b) / 2;
    const fim = Math.abs(n - x) <= 1e-13 * Math.abs(x); x = n; if (fim) break;
  }
  R = F(x);
  const f = 1 - x * x * R.C / r0, g = dt - x ** 3 * R.S / sm, rn = maisK(esc(r, f), v, g), rm = mod(rn);
  return { r: rn, v: maisK(esc(r, sm / (rm * r0) * (al * x ** 3 * R.S - x)), v, 1 - x * x * R.C / rm) };
}

export function orbita(r, v, mu) {
  const R = mod(r), h = cruz(r, v), H = mod(h), e = maisK(esc(cruz(v, h), 1 / mu), r, -1 / R), ex = mod(e);
  const en = dot(v, v) / 2 - mu / R, a = -mu / (2 * en), p = H * H / mu;
  return { a, e: ex, ev: e, h, n: uni(h), p, rp: p / (1 + ex), ra: ex < 1 ? a * (1 + ex) : Infinity, per: ex < 1 ? 2 * Math.PI * Math.sqrt(a ** 3 / mu) : Infinity };
}

// Problema de Lambert: que velocidade leva de r1 a r2 no tempo dt? dir: normal desejada.
export function lambert(r1, r2, dt, mu, dir) {
  const a = mod(r1), b = mod(r2), cx = cruz(r1, r2), co = Math.max(-1, Math.min(1, dot(r1, r2) / (a * b)));
  let dth = Math.acos(co); if (dot(cx, dir) < 0) dth = 2 * Math.PI - dth;
  const A = Math.sin(dth) * Math.sqrt(a * b / (1 - co));
  if (!(Math.abs(A) > 1e-9)) return null;
  const sm = Math.sqrt(mu);
  const Y = (z) => a + b + A * (z * stS(z) - 1) / Math.sqrt(stC(z));
  const T = (z) => { const y = Y(z); if (y < 0) return -Infinity; return (y / stC(z)) ** 1.5 * stS(z) + A * Math.sqrt(y) - sm * dt; };
  let lo = -20, hi = 4 * Math.PI ** 2 - 1e-9, k = 0;
  while (T(lo) > 0 && k++ < 14) lo *= 2;
  for (k = 0; k < 70; k++) { const m = (lo + hi) / 2; if (T(m) > 0) hi = m; else lo = m; if (hi - lo < 1e-12 * (1 + Math.abs(lo))) break; }
  const z = (lo + hi) / 2, y = Y(z); if (!(y > 0)) return null;
  const f = 1 - y / a, g = A * Math.sqrt(y / mu), gd = 1 - y / b;
  if (!isFinite(g) || g === 0) return null;
  return { v1: esc(maisK(r2, r1, -f), 1 / g), v2: esc(maisK(esc(r2, gd), r1, -1), 1 / g), dth };
}

// Velocidade que, em r, leva a nave a sair do astro com a velocidade vinf (vetor).
export function paraSaida(r, vinf, mu) {
  const R = mod(r), V = mod(vinf), s = esc(vinf, 1 / V), u = esc(r, 1 / R), c = dot(u, s);
  const D = Math.sqrt(1 + 4 * mu / (R * V * V * Math.max(1e-9, 1 + c)));
  return maisK(esc(s, V / 2 * (D + 1)), u, V / 2 * (D - 1));
}
