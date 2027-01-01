import test from 'node:test';
import assert from 'node:assert/strict';
import { ASTRO, paraT, DIA, deLatLon } from '../js/astros.js';
import { mod, dot } from '../js/vetor.js';
import { Mundo } from '../js/mundo.js';
import { Piloto } from '../js/piloto.js';

const novo = () => { const m = new Mundo({ t: paraT(new Date('2027-01-01T15:00:00Z')) }); return [m, new Piloto(m)]; };
// Voa em quadros de 1/30 s, como no jogo, até o piloto terminar.
function voa(m, nome, maxMin = 25) {
  let k = 0; const t0 = m.t, dv0 = m.deltaV, fases = []; let ant = '', gMax = 0;
  while (m.piloto.ativo && k++ < maxMin * 1800) {
    m.quadro(1 / 30); gMax = Math.max(gMax, m.ga);
    const f = m.piloto.fase + '@' + m.n.astro.id; if (f !== ant && f[0] !== '@') { fases.push(f); ant = f; }
    if (m.fim) break;
  }
  const ok = m.eventos.filter((e) => e.tipo === 'piloto').pop();
  const info = `${nome}: ${(k / 1800).toFixed(1)} min de jogo, ${((m.t - t0) / DIA).toFixed(2)} dias, dv ${(dv0 - m.deltaV).toFixed(1)} km/s, g ${gMax.toFixed(1)}, fim ${m.fim || '-'}`;
  if (process.env.VER) console.log(info, '\n  ', fases.slice(0, 40).join(' > '));
  assert.ok(!m.fim && ok?.ok, info + ' | ' + fases.slice(-12).join(' > ')); return info;
}
const emOrbita = (m, id) => { const o = m.orb; assert.equal(m.n.astro.id, id); assert.ok(o.e < 0.05 && o.rp > m.n.astro.R * 1.01, `órbita e=${o.e} rp=${o.rp}`); };
function vai(m, id, op) {
  const a = ASTRO[id], l = m.piloto.opcoes(a); const p = l.find((x) => x.nome === op) || l[0];
  m.eventos = []; m.piloto.viajar(a, p); voa(m, 'viagem a ' + id); emOrbita(m, id);
}
function pousa(m, local) {
  m.eventos = []; m.piloto.pousar(local); voa(m, 'pouso em ' + m.n.astro.id);
  assert.ok(m.n.pouso); const t = m.ultimoToque; assert.ok(t.vz < 4 && t.vh < 2, JSON.stringify(t));
  if (local) assert.ok(mod(local.map((x, i) => x - m.n.pouso.d[i])) * m.n.astro.R < 0.1, 'longe do alvo');
}
const sobe = (m) => { m.eventos = []; m.piloto.orbitar(); voa(m, 'subida de ' + m.n.astro.id); emOrbita(m, m.n.astro.id); };

const ROTAS = process.env.ROTA ? [process.env.ROTA.split(',')] : [
  ['lua', 'terra'], ['marte', 'venus'], ['jupiter', 'europa', 'io', 'calisto'], ['saturno', 'encelado', 'tita', 'japeto'],
  ['mercurio', 'ceres'], ['urano', 'miranda', 'titania'], ['netuno', 'tritao'], ['plutao', 'caronte']];
for (const rota of ROTAS) test('Terra > ' + rota.join(' > '), () => {
  const [m] = novo(); m.livre = true; sobe(m);
  for (const id of rota) { vai(m, id); if (m.n.astro.tipo === 'rochoso') { pousa(m, id === 'lua' ? deLatLon(0.674, 23.473) : null); sobe(m); } }
});
if (!process.env.ROTA) test('viagem econômica a Marte cabe no tanque', () => {
  const [m] = novo(); vai(m, 'marte', 'Econômica'); assert.ok(m.deltaV > 60, 'sobrou ' + m.deltaV); pousa(m, deLatLon(-4.59, 137.44));
});
