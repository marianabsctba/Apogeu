// Traje de caminhada: malha do protótipo Mark III (NASA 3D Resources, domínio público), sem o
// emblema da agência, com articulações nossas para andar, pular e flutuar.
import * as T from '../lib/three.module.js';
import { json, binGz } from './rede.js';
import { bandeira } from './nave3d.js';
import { miudo, naSombra } from './perto.js';
const J = [[0, 0.95, 0], [-0.13, 0.82, 0], [0.13, 0.82, 0], [-0.13, 0.43, 0.0], [0.13, 0.43, 0.0], [-0.24, 1.36, 0.06], [0.24, 1.36, 0.06]], PAI = [-1, 0, 0, 1, 2, 0, 0];
export async function carregaTraje(pasta = 'gente/') {
  const [info, buf] = await Promise.all([json(pasta + 'traje.json'), binGz(pasta + 'traje.bin.gz')]);
  const ossos = J.map((p, i) => { const o = new T.Bone(), q = PAI[i] < 0 ? [0, 0, 0] : J[PAI[i]]; o.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return o; }); PAI.forEach((p, i) => { if (p >= 0) ossos[p].add(ossos[i]); });
  const raiz = new T.Group(); raiz.add(ossos[0]); raiz.updateMatrixWorld(true); const esq = new T.Skeleton(ossos);
  const mats = { visor: new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.95, roughness: 0.1, envMapIntensity: 1.6 }), metal: new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.38 }), tecido: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.5 }) }, po = new T.Color(0.4, 0.3, 0.2), un = { uPo: { value: po } };
  const sujo = 'float s = nR(vQ * 9.0) * 0.6 + nR(vQ * 31.0) * 0.4, k = smoothstep(0.78, 0.02, vQ.y + (s - 0.5) * 0.5) * 0.85 + 0.08 * s; diffuseColor.rgb *= mix(0.30, 1.0, vAo); diffuseColor.rgb = mix(diffuseColor.rgb, uPo * (0.6 + 0.5 * s) * mix(0.5, 1.0, vAo), k);';
  miudo(mats.tecido, { chave: 'traje', un, vert: 'vAo = ao;', h: 'float f = clamp(1.0 - fwidth(vQ.y) * 260.0, 0.0, 1.0); h = (nR(vQ * vec3(11.0, 34.0, 11.0)) - 0.5) * 0.011 + (nR(vQ * vec3(38.0, 60.0, 38.0)) - 0.5) * 0.0032 + f * 0.00035 * (sin(vQ.x * 900.0) + sin(vQ.y * 900.0));', c: 'diffuseColor.rgb *= 0.80 + 0.10 * nR(vQ * 20.0); vec2 r = abs(fract(vQ.xy * 55.0) - 0.5); float lin = smoothstep(0.47, 0.5, max(r.x, r.y)) * clamp(1.0 - fwidth(vQ.y) * 130.0, 0.0, 1.0); diffuseColor.rgb *= 1.0 - 0.10 * lin; ' + sujo });
  miudo(mats.metal, { chave: 'metal', un, vert: 'vAo = ao;', h: 'h = nR(vQ * 70.0) * 0.0006;', c: sujo });
  Object.values(mats).forEach(naSombra);
  for (const p of info.partes) {
    const g = new T.BufferGeometry(), P = new Int16Array(buf, ...p.pos), K = new Uint8Array(buf, ...p.sk), pos = new Float32Array(P.length), si = new Uint8Array(p.n * 4), sw = new Float32Array(p.n * 4); for (let i = 0; i < P.length; i++) pos[i] = P[i] / 32767 * 2.2;
    for (let i = 0; i < p.n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; let w = K[i * 3 + 2] / 255, b = K[i * 3 + 1];
      // Braço: o peso cresce ao longo da manga, a partir do ombro, seja qual for a peça original.
      if (b > 4 || (y > 0.9 && p.nome === 'tecido')) { const X = Math.abs(x), t = Math.min(1, Math.max(0, ((X - 0.24) * 0.65 - (y - 1.36) * 0.2 + (z - 0.06) * 0.73 + 0.03) / 0.2)); b = x < 0 ? 5 : 6; w = z > 0.3 && y < 1.5 ? 1 : y < 1.56 && (y > 1.14 || X > 0.34) && X > 0.1 ? t * t * (3 - 2 * t) : 0; }
      si[i * 4] = b > 4 ? 0 : K[i * 3]; si[i * 4 + 1] = b; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w; }
    const C = new Uint8Array(buf, ...p.cor), c = new T.Color(), cor = new Float32Array(C.length); for (let i = 0; i < p.n; i++) { c.setRGB(C[i * 3] / 255, C[i * 3 + 1] / 255, C[i * 3 + 2] / 255, T.SRGBColorSpace); c.toArray(cor, i * 3); }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(buf, ...p.nor), 3, true)); g.setAttribute('color', new T.BufferAttribute(cor, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); g.setAttribute('ao', new T.BufferAttribute(new Uint8Array(buf, ...p.ao), 1, true)); g.setIndex(new T.BufferAttribute(new (p.n < 65536 ? Uint16Array : Uint32Array)(buf, ...p.idx), 1));
    const m = new T.SkinnedMesh(g, mats[p.nome]); m.bind(esq, new T.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; raiz.add(m);
  }
  // Bandeira no peito.
  let tex; bandeira().traverse((x) => { if (x.material?.map) tex = x.material.map; }); const b = new T.Mesh(new T.PlaneGeometry(0.12, 0.084), new T.MeshStandardMaterial({ map: tex, roughness: 0.8 })); b.position.set(0, 0.475, 0.222); b.rotation.x = -0.12; ossos[0].add(b); b.frustumCulled = false;
  const [q, pe, pd, je, jd, be, bd] = ossos, y0 = q.position.y;
  // Cada membro: junta de onde sai, ponto até onde vai (no corpo em repouso) e grossura.
  const MEM = [[q, [0, -0.02, 0], [0, 0.72, 0], 0.2], [pe, [0, 0, 0], [0, -0.39, 0], 0.105], [je, [0, 0, 0], [0, -0.38, 0.02], 0.1], [pd, [0, 0, 0], [0, -0.39, 0], 0.105], [jd, [0, 0, 0], [0, -0.38, 0.02], 0.1], [be, [0, 0, 0], [-0.31, -0.34, 0.47], 0.075], [bd, [0, 0, 0], [0.01, -0.34, 0.7], 0.075]], V = new T.Vector3(), W = new T.Vector3();
  return { g: raiz, po, membros(A, B) { MEM.forEach(([o, a, b, r], i) => { V.set(...a).applyMatrix4(o.matrixWorld); W.set(...b).applyMatrix4(o.matrixWorld).sub(V); A[i].set(V.x, V.y, V.z, r * 0.001); B[i].copy(W); }); }, pose0() { be.rotation.set(0, 0, 0); bd.rotation.set(0, 0, 0); }, anda(f, k, ar) {
    const s = Math.sin(f) * k, c = Math.cos(f) * k; pe.rotation.x = s * 0.5 - ar * 0.25; pd.rotation.x = -s * 0.5 - ar * 0.45; je.rotation.x = Math.max(0, c) * 0.75 + ar * 0.5; jd.rotation.x = Math.max(0, -c) * 0.75 + ar * 0.7;
    be.rotation.x = 0.3 + s * 0.42 - ar * 0.35; bd.rotation.x = 0.3 - s * 0.42 - ar * 0.35; be.rotation.z = 0.13 - ar * 0.35; bd.rotation.z = -0.13 + ar * 0.35; q.position.y = y0 - 0.03 * k + Math.abs(Math.cos(f)) * 0.05 * k; q.rotation.x = k * 0.1; q.rotation.y = s * 0.08;
  } };
}
