// Pousos do piloto automático sobre o relevo de verdade (montanha, cratera e costa).
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import zlib from 'node:zlib';
import { Mundo } from '../js/mundo.js'; import { Piloto } from '../js/piloto.js'; import { altura, usaTerra } from '../js/relevo.js'; import { ASTRO, paraT, base } from '../js/astros.js'; import { LOCAIS } from '../js/locais.js'; import { esc, uni, cruz } from '../js/vetor.js'; import { distLocal } from '../js/missoes.js';
const b = zlib.gunzipSync(fs.readFileSync(new URL('../dados/terra.bin.gz', import.meta.url))), n = b.length / 4, px = new Uint8Array(b.length); for (let c = 0; c < 4; c++) for (let i = 0; i < n; i++) px[i * 4 + c] = b[c * n + i]; usaTerra({ l: 2048, a: 1024, px });
const SO = process.env.LOCAL?.split(',');
for (const l of LOCAIS) if (!SO || SO.includes(l.id)) test('desce em ' + l.nome, () => {
  const a = ASTRO[l.astro], m = new Mundo({ t: paraT(new Date('2027-01-01T15:00:00Z')), altura, seguro: true }), p = new Piloto(m), B = base(a, m.t), r = a.R + a.estac, d = uni([0.9, 0.1, 0.4]);
  m.n.pouso = null; m.n.astro = a; m.n.r = esc(d, r); m.n.v = esc(uni(cruz(B.Y, d)), Math.sqrt(a.mu / r)); p.pousar(l.d); const t0 = Date.now();
  while (!m.n.pouso && !m.fim && Date.now() - t0 < 15000) m.quadro(1 / 30);
  assert.equal(m.fim || '', '', JSON.stringify(m.ultimoToque)); assert.ok(m.n.pouso, 'fase ' + p.fase); const D = distLocal(l, m.dirCorpo()); assert.ok(D < 3, `errou por ${D.toFixed(1)} km`);
});
