import test from 'node:test';
import assert from 'node:assert/strict';
import { ASTRO, ASTROS, UA, DIA, paraT, abs, rel, base, propaga, orbita, lambert, paraSaida, entre } from '../js/astros.js';
import { mod, sub, dot, uni, esc } from '../js/vetor.js';
const perto = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''} ${a} x ${b}`);

test('distância Terra-Sol no periélio de janeiro', () => {
  perto(mod(abs(ASTRO.terra, paraT(new Date('2027-01-03T03:00:00Z'))).r) / UA, 0.9833, 0.0004);
});
test('eclipse solar de 2 de agosto de 2027: Lua alinhada com o Sol', () => {
  const t = paraT(new Date('2027-08-02T10:07:00Z'));
  const ang = Math.acos(dot(uni(rel(ASTRO.lua, t).r), uni(esc(abs(ASTRO.terra, t).r, -1)))) * 180 / Math.PI;
  assert.ok(ang < 2.5, 'ângulo ' + ang);
});
test('Sol a pino perto de Greenwich ao meio-dia', () => {
  const t = paraT(new Date('2027-04-15T12:00:00Z')), B = base(ASTRO.terra, t);
  const s = uni(esc(abs(ASTRO.terra, t).r, -1));
  const lon = Math.atan2(-dot(s, B.Z), dot(s, B.X)) * 180 / Math.PI;
  perto(lon, 0, 1.5, 'longitude do Sol');
  perto(Math.asin(dot(s, B.Y)) * 180 / Math.PI, 9.7, 0.5, 'declinação');
});
test('velocidade dos astros bate com a derivada da posição', () => {
  for (const a of ASTROS) if (a.pai) {
    const h = a.periodo * 1e-6, v = esc(sub(rel(a, 8e8 + h).r, rel(a, 8e8 - h).r), 1 / (2 * h));
    assert.ok(mod(sub(v, rel(a, 8e8).v)) < 2e-3 * mod(v), a.nome);
  }
});
test('luas giram no mesmo sentido do planeta, menos Tritão', () => {
  for (const a of ASTROS) if (a.nivel === 2 && a.id !== 'lua') {
    const s = dot(orbita(rel(a, 0).r, rel(a, 0).v, a.pai.mu).n, a.pai.eixo) * Math.sign(a.pai.giro);
    assert.equal(s > 0, a.id !== 'tritao', a.nome);
  }
});
test('propagação conserva energia e volta ao início em um período', () => {
  const r = [7000, 100, 0], v = [0.5, 1, 8.5], mu = 398600.44, o = orbita(r, v, mu);
  const m = propaga(r, v, mu, o.per * 0.999999999); assert.ok(mod(sub(m.r, r)) < 0.01);
  const h = propaga(r, [0, 2, 14], mu, 90000), o2 = orbita(h.r, h.v, mu), o1 = orbita(r, [0, 2, 14], mu);
  perto(o1.a, o2.a, 1e-5); perto(o1.rp, o2.rp, 1e-5);
});
test('Lambert chega aonde promete', () => {
  const mu = ASTRO.sol.mu;
  for (const d of [40, 120, 200, 400]) {
    const r1 = abs(ASTRO.terra, 0).r, r2 = abs(ASTRO.marte, d * DIA).r, L = lambert(r1, r2, d * DIA, mu, [0, 1, 0]);
    assert.ok(mod(sub(propaga(r1, L.v1, mu, d * DIA).r, r2)) < 50, 'dias ' + d);
  }
});
test('velocidade de saída leva ao vetor pedido no infinito', () => {
  const mu = 398600.44, r = [6800, 0, 0], vi = [-1, 2, 3], v = paraSaida(r, vi, mu);
  const f = propaga(r, v, mu, 1e8); assert.ok(mod(sub(f.v, vi)) < 0.01);
});
