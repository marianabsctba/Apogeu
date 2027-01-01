// A página adianta os arquivos da abertura: a lista precisa bater com o que existe.
import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), raiz = new URL('../', import.meta.url);
test('arquivos adiantados existem', () => { for (const [, f] of html.matchAll(/rel="(?:modulepreload|preload)" href="([^"]+)"/g)) assert.ok(fs.existsSync(new URL(f, raiz)), f); });
test('todo módulo do jogo é adiantado', () => { for (const f of fs.readdirSync(new URL('js/', raiz))) if (!['solo.js', 'cabine.js'].includes(f)) assert.ok(html.includes(`modulepreload" href="js/${f}"`), f); });
test('arquivo que falha é pedido de novo', async () => { const { insiste } = await import('../js/rede.js'); let n = 0; assert.equal(await insiste(async () => { if (++n < 3) throw new Error('rede'); return 'ok'; }, 4, 0.001), 'ok'); assert.equal(n, 3); await assert.rejects(insiste(async () => { throw new Error('fora'); }, 2, 0.001)); });
