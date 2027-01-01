// Contas com vetores [x, y, z] e quatérnios [x, y, z, w] em precisão dupla.
export const soma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const esc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const maisK = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cruz = (a, b) => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mod = (a) => Math.hypot(a[0], a[1], a[2]);
export const uni = (a) => { const m = mod(a); return m > 0 ? [a[0] / m, a[1] / m, a[2] / m] : [0, 1, 0]; };
export const limita = (x, a, b) => (x < a ? a : x > b ? b : x);
export const suave = (a, b, x) => { const t = limita((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mistura = (a, b, t) => a + (b - a) * t;
// Retira de a a parte que está na direção unitária n.
export const plano = (a, n) => maisK(a, n, -dot(a, n));
// Um vetor unitário qualquer perpendicular a n.
export const perp = (n) => uni(Math.abs(n[1]) < 0.9 ? cruz([0, 1, 0], n) : cruz([1, 0, 0], n));

export const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qConj = (q) => [-q[0], -q[1], -q[2], q[3]];
export const qUni = (q) => { const m = Math.hypot(...q) || 1; return q.map((x) => x / m); };
export const qEixo = (e, ang) => { const s = Math.sin(ang / 2); return [e[0] * s, e[1] * s, e[2] * s, Math.cos(ang / 2)]; };
export const qRot = (q, v) => {
  const u = [q[0], q[1], q[2]], t = esc(cruz(u, v), 2);
  return soma(maisK(v, t, q[3]), cruz(u, t));
};
// Menor giro que leva a direção a até a direção b (unitárias).
export const qEntre = (a, b) => {
  const d = dot(a, b);
  if (d < -0.999999) return qEixo(perp(a), Math.PI);
  const c = cruz(a, b);
  return qUni([c[0], c[1], c[2], 1 + d]);
};
// Quatérnio a partir de uma base direita (colunas x, y, z).
export const qBase = (x, y, z) => {
  const t = x[0] + y[1] + z[2];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
};
