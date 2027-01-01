// Geometria comum do chão: um cubo inflado em esfera, dividido em pedaços.
export const N = 32;
const F = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
export function dirCubo(f, u, v) {
  u = Math.tan(u * 0.7853981633974483); v = Math.tan(v * 0.7853981633974483);
  const [c, a, b] = F[f], x = c[0] + a[0] * u + b[0] * v, y = c[1] + a[1] * u + b[1] * v, z = c[2] + a[2] * u + b[2] * v, m = Math.sqrt(x * x + y * y + z * z);
  return [x / m, y / m, z / m];
}
export function indices() {
  const G = N + 1, I = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * G + i, b = a + 1, c = a + G, d = c + 1; if ((i + j) & 1) I.push(a, b, c, b, d, c); else I.push(a, b, d, a, d, c); }
  const s = G * G, lado = (k, f, inv) => { for (let i = 0; i < N; i++) { const a = f(i), b = f(i + 1), c = s + k * G + i, d = c + 1; if (inv) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c); } };
  lado(0, (i) => i, true); lado(1, (i) => N * G + i, false); lado(2, (i) => i * G, false); lado(3, (i) => i * G + N, true);
  return new Uint16Array(I);
}
