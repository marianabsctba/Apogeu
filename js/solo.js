// Trabalhador que calcula os pedaços de chão fora da linha principal.
import { ASTRO } from './astros.js';
import { altura, cor, usaTerra } from './relevo.js';
import { dirCubo, N } from './malha.js';

const fila = []; let pronto = false;
onmessage = (e) => {
  const m = e.data;
  if (m.terra !== undefined) { if (m.terra) usaTerra(m.terra); pronto = true; fila.splice(0).forEach(faz); return; }
  if (pronto) faz(m); else fila.push(m);
};
const P = 1.024; // km: período do ruído fino do chão
const lin = (v) => { v = Math.max(0, Math.min(1, v / 255)); return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
function faz({ ch, id, f, n, x, y }) {
  const a = ASTRO[id], T = N + 3, tam = 2 / 2 ** n, pas = a.R * 1.5708 / 2 ** n / N, D = new Float64Array(T * T * 3), H = new Float64Array(T * T);
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const d = dirCubo(f, -1 + tam * (x + (i - 1) / N), -1 + tam * (y + (j - 1) / N)), k = j * T + i, h = altura(a, d, pas), r = a.R + h;
    H[k] = h; D[k * 3] = d[0] * r; D[k * 3 + 1] = d[1] * r; D[k * 3 + 2] = d[2] * r;
  }
  const c = dirCubo(f, -1 + tam * (x + 0.5), -1 + tam * (y + 0.5)), C = [c[0] * a.R, c[1] * a.R, c[2] * a.R];
  const G = N + 1, Q = G * G + G * 4, pos = new Float32Array(Q * 3), nor = new Int8Array(Q * 4), co = new Uint8Array(Q * 4), det = new Float32Array(Q * 3);
  const res = (v) => v - Math.floor(v / P) * P, R = [res(C[0]), res(C[1]), res(C[2])]; let mi = 1e9, ma = -1e9;
  const poe = (q, i, j, baixa) => {
    const k = (j + 1) * T + i + 1, s = baixa ? 1 - baixa / a.R : 1;
    for (let u = 0; u < 3; u++) { pos[q * 3 + u] = D[k * 3 + u] * s - C[u]; det[q * 3 + u] = R[u] + pos[q * 3 + u]; }
    const e = (k + 1) * 3, o = (k - 1) * 3, b = (k + T) * 3, t = (k - T) * 3;
    const ax = D[e] - D[o], ay = D[e + 1] - D[o + 1], az = D[e + 2] - D[o + 2], bx = D[b] - D[t], by = D[b + 1] - D[t + 1], bz = D[b + 2] - D[t + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const m = Math.hypot(nx, ny, nz), g = Math.sign(nx * c[0] + ny * c[1] + nz * c[2]) * 127 / m;
    nor[q * 4] = nx * g; nor[q * 4 + 1] = ny * g; nor[q * 4 + 2] = nz * g;
    const h = H[k], l = Math.hypot(D[k * 3], D[k * 3 + 1], D[k * 3 + 2]), K = cor(a, [D[k * 3] / l, D[k * 3 + 1] / l, D[k * 3 + 2] / l], h, pas);
    // Raiz quadrada guarda melhor os tons escuros em 8 bits.
    co[q * 4] = Math.sqrt(lin(K[0])) * 255; co[q * 4 + 1] = Math.sqrt(lin(K[1])) * 255; co[q * 4 + 2] = Math.sqrt(lin(K[2])) * 255; co[q * 4 + 3] = K[3] * 255;
    if (h < mi) mi = h; if (h > ma) ma = h;
  };
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) poe(j * G + i, i, j, 0);
  const saia = Math.max(pas * 1.5, 0.002); let q = G * G;
  for (let i = 0; i < G; i++) poe(q++, i, 0, saia); for (let i = 0; i < G; i++) poe(q++, i, N, saia); for (let i = 0; i < G; i++) poe(q++, 0, i, saia); for (let i = 0; i < G; i++) poe(q++, N, i, saia);
  postMessage({ ch, pos, nor, co, det, C, mi, ma }, [pos.buffer, nor.buffer, co.buffer, det.buffer]);
}
