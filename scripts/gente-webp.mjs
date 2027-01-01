// Converte as texturas PNG da tripulação para WebP no tamanho que o jogo usa.
import sharp from 'sharp'; import fs from 'fs';
const L = { pele: 1024, cabelo: 768, olhos: 256, roupa: 512, cilios: 256, sobrancelha: 256 };
// Do corpo inteiro só a pele é nova: o resto usa as imagens do busto.
for (const f of fs.readdirSync('gente').filter((x) => /-corpo-(?!pele).*png$/.test(x))) fs.unlinkSync('gente/' + f);
for (const f of fs.readdirSync('gente').filter((x) => x.endsWith('.png'))) { await sharp('gente/' + f).resize(f.includes('-corpo-pele') ? 2048 : L[f.split('-').at(-1).split('.')[0]], null, { withoutEnlargement: true }).webp({ quality: 84, alphaQuality: 90 }).toFile('gente/' + f.replace('.png', '.webp')); fs.unlinkSync('gente/' + f); }
