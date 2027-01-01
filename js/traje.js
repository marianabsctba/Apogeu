// Traje de caminhada: malha do protótipo Mark III (NASA 3D Resources, domínio público), sem o
// emblema da agência, com articulações nossas para andar, pular e flutuar.
import * as T from '../lib/three.module.js';
import { bandeira } from './nave3d.js';
const J = [[0, 0.95, 0], [-0.13, 0.82, 0], [0.13, 0.82, 0], [-0.13, 0.43, 0.0], [0.13, 0.43, 0.0], [-0.24, 1.36, 0.06], [0.24, 1.36, 0.06]], PAI = [-1, 0, 0, 1, 2, 0, 0];
export async function carregaTraje(pasta = 'gente/') {
  const [info, buf] = await Promise.all([fetch(pasta + 'traje.json').then((r) => r.json()), fetch(pasta + 'traje.bin.gz').then((r) => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())]);
  const ossos = J.map((p, i) => { const o = new T.Bone(), q = PAI[i] < 0 ? [0, 0, 0] : J[PAI[i]]; o.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return o; }); PAI.forEach((p, i) => { if (p >= 0) ossos[p].add(ossos[i]); });
  const raiz = new T.Group(); raiz.add(ossos[0]); raiz.updateMatrixWorld(true); const esq = new T.Skeleton(ossos);
  const mats = { visor: new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.16 }), metal: new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.38 }), tecido: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }) };
  for (const p of info.partes) {
    const g = new T.BufferGeometry(), P = new Int16Array(buf, ...p.pos), K = new Uint8Array(buf, ...p.sk), pos = new Float32Array(P.length), si = new Uint8Array(p.n * 4), sw = new Float32Array(p.n * 4); for (let i = 0; i < P.length; i++) pos[i] = P[i] / 32767 * 2.2;
    for (let i = 0; i < p.n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; let w = K[i * 3 + 2] / 255, b = K[i * 3 + 1];
      // Braço: o peso cresce ao longo da manga, a partir do ombro, seja qual for a peça original.
      if (b > 4 || (y > 0.9 && p.nome === 'tecido')) { const X = Math.abs(x), t = Math.min(1, Math.max(0, ((X - 0.24) * 0.65 - (y - 1.36) * 0.2 + (z - 0.06) * 0.73 + 0.03) / 0.2)); b = x < 0 ? 5 : 6; w = z > 0.3 && y < 1.5 ? 1 : y < 1.56 && (y > 1.14 || X > 0.34) && X > 0.1 ? t * t * (3 - 2 * t) : 0; }
      si[i * 4] = b > 4 ? 0 : K[i * 3]; si[i * 4 + 1] = b; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w; }
    const C = new Uint8Array(buf, ...p.cor), c = new T.Color(), cor = new Float32Array(C.length); for (let i = 0; i < p.n; i++) { c.setRGB(C[i * 3] / 255, C[i * 3 + 1] / 255, C[i * 3 + 2] / 255, T.SRGBColorSpace); c.toArray(cor, i * 3); }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(buf, ...p.nor), 3, true)); g.setAttribute('color', new T.BufferAttribute(cor, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); g.setIndex(new T.BufferAttribute(new (p.n < 65536 ? Uint16Array : Uint32Array)(buf, ...p.idx), 1));
    const m = new T.SkinnedMesh(g, mats[p.nome]); m.bind(esq, new T.Matrix4()); m.frustumCulled = false; raiz.add(m);
  }
  // Bandeira no peito.
  let tex; bandeira().traverse((x) => { if (x.material?.map) tex = x.material.map; }); const b = new T.Mesh(new T.PlaneGeometry(0.12, 0.084), new T.MeshStandardMaterial({ map: tex, roughness: 0.8 })); b.position.set(0, 0.475, 0.222); b.rotation.x = -0.12; ossos[0].add(b); b.frustumCulled = false;
  const [q, pe, pd, je, jd, be, bd] = ossos, y0 = q.position.y;
  return { g: raiz, pose0() { be.rotation.set(0, 0, 0); bd.rotation.set(0, 0, 0); }, anda(f, k, ar) {
    const s = Math.sin(f) * k, c = Math.cos(f) * k; pe.rotation.x = s * 0.5 - ar * 0.25; pd.rotation.x = -s * 0.5 - ar * 0.45; je.rotation.x = Math.max(0, c) * 0.75 + ar * 0.5; jd.rotation.x = Math.max(0, -c) * 0.75 + ar * 0.7;
    be.rotation.x = 0.42 + s * 0.3 - ar * 0.35; bd.rotation.x = 0.42 - s * 0.3 - ar * 0.35; be.rotation.z = -ar * 0.25; bd.rotation.z = ar * 0.25; q.position.y = y0 - 0.03 * k + Math.abs(Math.cos(f)) * 0.05 * k; q.rotation.x = k * 0.1; q.rotation.y = s * 0.08;
  } };
}
