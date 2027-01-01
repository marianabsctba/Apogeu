// Bustos 3D da tripulação (MakeHuman, CC0): carrega malha, texturas e expressões.
import * as T from '../lib/three.module.js';
import { insiste, json, binGz } from './rede.js';
import { RUIDO3 } from './ruido.js';
const COR = {
  iara: { pele: '#eac3a8', cabelo: '#6a5148', roupa: '#7d8db3' },
  davi: { pele: '#fbeadb', cabelo: '#8f8f98', roupa: '#7d8db3', sobrancelha: '#40383a' },
  lucia: { pele: '#ffe6d6', cabelo: '#8a7c7c', roupa: '#7d8db3' },
  teo: { pele: '#fff1ea', cabelo: '#d9a27c', roupa: '#7d8db3' },
};
const carregaTex = (u) => insiste(() => new T.TextureLoader().loadAsync(u)).then((t) => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; });
// Calça e meias nascem do próprio corpo, um pouco estufado: assim não abrem buraco quando a pessoa dobra.
function miudoCorpo(h) {
  const zonas = 'float barra = uPe + 0.115, calca = step(barra, vC.y) * step(vC.y, uCin) * step(abs(vC.x), 0.33), meia = step(vC.y, barra) * step(abs(vC.x), 0.33);';
  h.vertexShader = 'uniform float uPe, uCin; varying vec3 vC;\n' + h.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vC = position; if (abs(position.x) < 0.33 && position.y < uCin) { float y = position.y - uPe, q = (uCin - position.y); float solta = mix(0.002, 0.014, smoothstep(0.1, 0.34, q)) + 0.014 * smoothstep(0.55, 0.13, y); float dobra = 0.004 * sin(y * 46.0 + position.z * 30.0 + sin(position.x * 40.0) * 1.5) * (smoothstep(0.62, 0.45, y) * smoothstep(0.33, 0.45, y) + smoothstep(0.3, 0.14, y)); transformed += normal * (y > 0.115 ? solta + dobra : 0.004 + 0.008 * smoothstep(0.1, 0.15, position.z)); }`);
  h.fragmentShader = 'uniform float uPe, uCin; varying vec3 vC;\n' + RUIDO3 + '\n' + h.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  ${zonas} if (calca > 0.5) { float y = vC.y - uPe, lado = smoothstep(0.004, 0.0, abs(vC.z - 0.01)) * step(0.05, abs(vC.x)); vec3 t = vec3(0.050, 0.056, 0.082) * (0.86 + 0.28 * nR(vC * 30.0)); t *= 1.0 - 0.35 * lado - 0.3 * smoothstep(0.004, 0.0, abs(y - 0.135)); t = mix(t, vec3(0.02, 0.018, 0.02), step(uCin - 0.1, vC.y)); diffuseColor.rgb = t; } if (meia > 0.5) { float y = vC.y - uPe; diffuseColor.rgb = mix(vec3(0.5, 0.5, 0.53), vec3(0.5, 0.17, 0.25), step(0.5, fract(y * 24.0)) * step(0.06, y)) * (0.9 + 0.1 * sin(y * 900.0)); }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (calca + meia > 0.5) roughnessFactor = 0.93;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (calca > 0.5) { float h = nR(vC * vec3(26.0, 15.0, 26.0)) * 0.0042 + nR(vC * vec3(60.0, 34.0, 60.0)) * 0.0012; normal = amassa(normal, -vViewPosition, h); }');
}
export async function carregaPessoa(id, { pasta = 'gente/', ext = 'webp', corpo = false } = {}) {
  const [info, buf] = await Promise.all([json(pasta + id + (corpo ? '-corpo' : '') + '.json'), binGz(pasta + id + (corpo ? '-corpo' : '') + '.bin.gz')]);
  const grupo = new T.Group(), malhas = [], solto = { value: 0 }, tempo = { value: 0 };
  // Corpo inteiro: esqueleto com todos os ossos sem giro na pose de descanso.
  let ossos = null, esq = null; if (corpo) { ossos = info.ossos.map(([nome, pai, c]) => { const o = new T.Bone(), q = pai < 0 ? [0, 0, 0] : info.ossos[pai][2]; o.name = nome; o.position.set(c[0] - q[0], c[1] - q[1], c[2] - q[2]); return o; }); info.ossos.forEach(([, pai], i) => { if (pai >= 0) ossos[pai].add(ossos[i]); }); grupo.add(ossos[0]); grupo.updateMatrixWorld(true); esq = new T.Skeleton(ossos); }
  await Promise.all(info.partes.map(async (p) => {
    const g = new T.BufferGeometry(), nv = p.pos[1] / 3;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(buf, ...p.pos), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(buf, ...p.uv), 2));
    g.setIndex(new T.BufferAttribute(new (nv < 65536 ? Uint16Array : Uint32Array)(buf, ...p.idx), 1)); g.computeVertexNormals();
    g.morphTargetsRelative = true; g.morphAttributes.position = info.expr.map((e) => { const a = new Float32Array(nv * 3), m = p.morf[e]; if (m) { const d = new Int16Array(buf, ...m.d), k = m.esc / 32767; for (let i = 0; i < a.length; i++) a[i] = d[i] * k; } const b = new T.BufferAttribute(a, 3); b.name = e; return b; });
    const pelo = ['cabelo', 'sobrancelha', 'cilios'].includes(p.nome), arq = p.nome === 'pele' ? p.tex : id + '-' + p.nome, mapa = p.tex ? await carregaTex(pasta + arq + '.' + ext) : null;
    const m = new T.MeshStandardMaterial({ map: mapa, color: COR[id]?.[p.nome] || '#ffffff', roughness: p.nome === 'olhos' ? 0.12 : p.nome === 'pele' ? 0.56 : 0.72, side: pelo || p.nome === 'roupa' ? T.DoubleSide : T.FrontSide, transparent: pelo && p.nome !== 'cabelo' || p.nome === 'olhos', alphaTest: p.nome === 'cabelo' ? 0.35 : 0.02 });
    if (p.nome === 'cabelo') { m.alphaToCoverage = true; m.onBeforeCompile = (h) => { h.uniforms.uF = solto; h.uniforms.uT = tempo; h.vertexShader = 'uniform float uF, uT;\n' + h.vertexShader.replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
  float q = max(0.0, -0.13 - transformed.y) * uF; transformed.y += q * (0.66 + 0.16 * sin(uT * 0.9 + position.x * 20.0)); transformed.xz += vec2(position.x * q * 1.5 + sin(uT * 0.7 + position.y * 14.0 + position.x * 30.0) * q * 0.22, -q * 0.5);`); }; }
    if (corpo && p.nome === 'pele') { m.onBeforeCompile = (h) => { Object.assign(h.uniforms, { uPe: { value: -info.topo }, uCin: { value: info.ossos.find((o) => o[0] === 'spine_01')[2][1] + 0.085 } }); miudoCorpo(h); }; m.customProgramCacheKey = () => 'pele-corpo'; }
    if (corpo) { g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(buf, ...p.si), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(buf, ...p.sw), 4, true)); }
    const o = corpo ? new T.SkinnedMesh(g, m) : new T.Mesh(g, m); if (corpo) { o.bind(esq, new T.Matrix4()); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } o.name = p.nome; o.renderOrder = { pele: 0, roupa: 0, olhos: 1, cabelo: 2, sobrancelha: 3, cilios: 4 }[p.nome]; grupo.add(o); malhas.push(o);
  }));
  const pele = malhas.find((m) => m.name === 'pele').material, base = pele.color.clone(), verde = new T.Color('#93a25c'), branca = new T.Color('#dcd6d2');
  return { id, grupo, ossos, topo: info.topo, pontas: info.ossos, malhas, solto, tempo, tinge(v, p) { pele.color.copy(base).lerp(verde, v * 0.38).lerp(branca, p * 0.4); }, expr: info.expr, poe(nome, v) { const i = info.expr.indexOf(nome); for (const m of malhas) m.morphTargetInfluences[i] = v; } };
}
