import fs from 'node:fs'; import zlib from 'node:zlib';
import { usaTerra } from '../js/relevo.js';
// Carrega o mapa da Terra fora do navegador.
export function carregaTerra() { const b = zlib.gunzipSync(fs.readFileSync(new URL('../dados/terra.bin.gz', import.meta.url))), n = b.length / 4, px = new Uint8Array(b.length); for (let c = 0; c < 4; c++) for (let i = 0; i < n; i++) px[i * 4 + c] = b[c * n + i]; usaTerra({ l: 2048, a: 1024, px }); }
