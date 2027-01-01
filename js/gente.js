// Bustos 3D da tripulação (MakeHuman, CC0): carrega malha, texturas e expressões.
import * as T from '../lib/three.module.js';
import { insiste, json, binGz } from './rede.js';
const COR = {
  iara: { pele: '#eac3a8', cabelo: '#6a5148', roupa: '#7d8db3' },
  davi: { pele: '#fbeadb', cabelo: '#8f8f98', roupa: '#7d8db3', sobrancelha: '#40383a' },
  lucia: { pele: '#ffe6d6', cabelo: '#8a7c7c', roupa: '#7d8db3' },
  teo: { pele: '#fff1ea', cabelo: '#d9a27c', roupa: '#7d8db3' },
};
const carregaTex = (u) => insiste(() => new T.TextureLoader().loadAsync(u)).then((t) => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; });
export async function carregaPessoa(id, { pasta = 'gente/', ext = 'webp' } = {}) {
  const [info, buf] = await Promise.all([json(pasta + id + '.json'), binGz(pasta + id + '.bin.gz')]);
  const grupo = new T.Group(), malhas = [], solto = { value: 0 }, tempo = { value: 0 };
  await Promise.all(info.partes.map(async (p) => {
    const g = new T.BufferGeometry(), nv = p.pos[1] / 3;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(buf, ...p.pos), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(buf, ...p.uv), 2));
    g.setIndex(new T.BufferAttribute(new (nv < 65536 ? Uint16Array : Uint32Array)(buf, ...p.idx), 1)); g.computeVertexNormals();
    g.morphTargetsRelative = true; g.morphAttributes.position = info.expr.map((e) => { const a = new Float32Array(nv * 3), m = p.morf[e]; if (m) { const d = new Int16Array(buf, ...m.d), k = m.esc / 32767; for (let i = 0; i < a.length; i++) a[i] = d[i] * k; } const b = new T.BufferAttribute(a, 3); b.name = e; return b; });
    const pelo = ['cabelo', 'sobrancelha', 'cilios'].includes(p.nome), mapa = p.tex ? await carregaTex(pasta + p.tex + '.' + ext) : null;
    const m = new T.MeshStandardMaterial({ map: mapa, color: COR[id]?.[p.nome] || '#ffffff', roughness: p.nome === 'olhos' ? 0.12 : p.nome === 'pele' ? 0.56 : 0.72, side: pelo || p.nome === 'roupa' ? T.DoubleSide : T.FrontSide, transparent: pelo && p.nome !== 'cabelo' || p.nome === 'olhos', alphaTest: p.nome === 'cabelo' ? 0.35 : 0.02 });
    if (p.nome === 'cabelo') { m.alphaToCoverage = true; m.onBeforeCompile = (h) => { h.uniforms.uF = solto; h.uniforms.uT = tempo; h.vertexShader = 'uniform float uF, uT;\n' + h.vertexShader.replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
  float q = max(0.0, -0.13 - transformed.y) * uF; transformed.y += q * (1.15 + 0.12 * sin(uT * 0.9 + position.x * 20.0)); transformed.xz += vec2(sign(position.x) * q * 0.55 + sin(uT * 0.7 + position.y * 14.0) * q * 0.2, -q * 0.5);`); }; }
    const o = new T.Mesh(g, m); o.name = p.nome; o.renderOrder = { pele: 0, roupa: 0, olhos: 1, cabelo: 2, sobrancelha: 3, cilios: 4 }[p.nome]; grupo.add(o); malhas.push(o);
  }));
  const pele = malhas.find((m) => m.name === 'pele').material, base = pele.color.clone(), verde = new T.Color('#93a25c'), branca = new T.Color('#dcd6d2');
  return { id, grupo, malhas, solto, tempo, tinge(v, p) { pele.color.copy(base).lerp(verde, v * 0.38).lerp(branca, p * 0.4); }, expr: info.expr, poe(nome, v) { const i = info.expr.indexOf(nome); for (const m of malhas) m.morphTargetInfluences[i] = v; } };
}
