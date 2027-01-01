// O que só se vê de perto, a pé: pedras, pedrinhas, grama, pegadas e a textura fina dos materiais.
import * as T from '../lib/three.module.js';
import { RUIDO3 } from './ruido.js';
import { altura, cor } from './relevo.js';
import { praFora } from './astros.js';
import { soma, sub, esc, dot, mod, uni, cruz } from './vetor.js';

// Relevo miúdo calculado no ponto, para qualquer material padrão. h: altura em metros; c: muda a cor.
export function miudo(mat, { h, c = '', un = {}, escala = 1000, chave, vert = '', copias = false }) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, un); const U = Object.entries(un).map(([k, v]) => `uniform ${v.value?.isColor || v.value?.isVector3 ? 'vec3' : 'float'} ${k};`).join(' ');
    s.vertexShader = `varying vec3 vQ; varying float vTam; ${vert ? 'attribute float ao; varying float vAo;' : ''}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vQ = position; vTam = ${copias ? 'length(instanceMatrix[0].xyz) * 1000.0' : '1.0'}; ${vert}`);
    s.fragmentShader = `varying vec3 vQ; varying float vTam; ${vert ? 'varying float vAo;' : ''} ${U}\n${RUIDO3}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n { ${c} }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { float h; ${h} normal = amassa(normal, -vViewPosition * ${escala.toFixed(1)}, h); }`);
  };
  mat.customProgramCacheKey = () => 'miudo-' + chave; return mat;
}
// A sombra que a nave faz no chão também cai em quem está dentro dela: pedra, pegada e traje.
export const SOMBRA = { uNv: { value: new T.Vector4() }, uNe: { value: new T.Vector3(0, 1, 0) }, uSl: { value: new T.Vector3(0, 1, 0) } };
export function naSombra(mat) {
  const antes = mat.onBeforeCompile, chave = mat.customProgramCacheKey(); mat.onBeforeCompile = (s, r) => {
    antes?.call(mat, s, r); Object.assign(s.uniforms, SOMBRA); s.vertexShader = 'varying vec3 vMd;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 w = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  w = instanceMatrix * w;
  #endif
  vMd = (modelMatrix * w).xyz; }`);
    s.fragmentShader = `varying vec3 vMd; uniform vec4 uNv; uniform vec3 uNe, uSl;
float luzNave() { if (uNv.w <= 0.0) return 1.0; vec3 o = uNv.xyz - vMd; float k = dot(o, uSl); if (k < -uNv.w) return 1.0; vec3 oo = o - uSl * k, ee = uNe - uSl * dot(uNe, uSl); float h = clamp(-dot(oo, ee) / max(dot(ee, ee), 1e-6), -uNv.w, uNv.w * 0.8), q = length(oo + ee * h), ra = uNv.w * 0.24; return 1.0 - 0.94 * smoothstep(ra + k * 0.005 + 0.0003, max(ra - k * 0.005 - 0.0003, 0.0), q); }\n` + s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float ln = luzNave(); reflectedLight.directDiffuse *= ln; reflectedLight.directSpecular *= ln; }');
  }; mat.customProgramCacheKey = () => 'nave-' + chave; return mat;
}
// Une os pontos repetidos: cada canto é calculado uma vez só.
function junta(g) { const p = g.attributes.position, m = new Map(), v = [], idx = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => Math.round(x * 1e4)).join(); if (!m.has(k)) { m.set(k, v.length / 3); v.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(m.get(k)); } const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(v, 3)); o.setIndex(idx); return o; }
export function geoPedra(det, semente) {
  const g = junta(new T.IcosahedronGeometry(1, det)), p = g.attributes.position, r = (k) => { const x = Math.sin(k * 127.1 + semente * 311.7) * 43758.5453; return x - Math.floor(x); }, v = new T.Vector3();
  const cortes = Array.from({ length: 11 }, (_, i) => [new T.Vector3(r(i) - 0.5, r(i + 20) - 0.5, r(i + 40) - 0.5).normalize(), 0.62 + r(i + 60) * 0.3]), nor = new Float32Array(p.count * 3);
  // Lascas: planos cortam a esfera com a quina gasta; depois vem a aspereza.
  const forma = (q) => { let R = 1.12; for (const [n, d] of cortes) { const c = q.dot(n); if (c > 0.05) { const k = d / c; R = -Math.log(Math.exp(-R * 16) + Math.exp(-k * 16)) / 16; } } const s = Math.sin; return R + 0.035 * s(q.x * 5.1 + semente) * s(q.y * 6.3) * s(q.z * 5.7 + 1) + 0.018 * s(q.x * 13 + q.z * 9) * s(q.y * 15 + q.x * 4) + 0.008 * s(q.x * 31 + q.y * 23) * s(q.z * 29); };
  const em = (q) => q.clone().normalize().multiplyScalar(forma(q.clone().normalize())), a = new T.Vector3(), b = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const o = em(v); a.set(Math.abs(v.y) < 0.9 ? 0 : 1, Math.abs(v.y) < 0.9 ? 1 : 0, 0).cross(v).normalize(); b.crossVectors(v, a); const e = 0.02, n = em(v.clone().addScaledVector(a, e)).sub(o).cross(em(v.clone().addScaledVector(b, e)).sub(o)).normalize(); if (n.dot(v) < 0) n.negate(); p.setXYZ(i, o.x, o.y * 0.74, o.z * 0.92); n.y /= 0.74; n.z /= 0.92; n.normalize().toArray(nor, i * 3); }
  g.setAttribute('normal', new T.BufferAttribute(nor, 3)); return g;
}
function geoGrama() {
  const pos = [], cor_ = [], idx = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.02 + (i % 3) * 0.022, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.07 + ((i * 7) % 5) * 0.018, l = 0.0035, dx = Math.cos(a + 1) * 0.03, dz = Math.sin(a + 1) * 0.03, c = Math.cos(a * 3) * l, s = Math.sin(a * 3) * l, k = pos.length / 3; pos.push(x - c, 0, z - s, x + c, 0, z + s, x + dx * 0.4 - c * 0.7, h * 0.6, z + dz * 0.4 - s * 0.7, x + dx * 0.4 + c * 0.7, h * 0.6, z + dz * 0.4 + s * 0.7, x + dx, h, z + dz); for (const t of [0.45, 0.45, 0.95, 0.95, 1.35]) cor_.push(t, t, t * 0.9); idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cor_, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); return g;
}
const sorte = (x, y, s) => { let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(s, 83492791)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; h = (h ^ (h >>> 16)) >>> 0; return [(h & 1023) / 1023, ((h >>> 10) & 1023) / 1023, ((h >>> 20) & 1023) / 1023]; };

// Espalha cópias numa grade presa ao chão em volta de quem anda. cel em km.
class Tapete {
  constructor(cena, geo, mat, { n, cel, anda = 2, semente = 1, vao = 0, poe }) { Object.assign(this, { n, cel, anda, semente, vao, poe }); const o = this.o = new T.InstancedMesh(geo, naSombra(mat), n); o.frustumCulled = false; o.visible = false; o.matrixAutoUpdate = false; o.setColorAt(0, new T.Color(1, 1, 1)); cena.add(o); }
  quadro(ok, a, d, B, cam, livre, limpo) {
    this.o.visible = !!ok; if (!ok) return; const { cel, o } = this, s = this.s;
    if (!s || s.a !== a || s.limpo !== limpo || mod(sub(d, s.d)) * a.R > cel * this.anda) {
      const ref = s?.a === a && mod(sub(d, s.ref)) * a.R < 20 ? s.ref : d, e = uni(Math.abs(ref[1]) > 0.999 ? [1, 0, 0] : [ref[2], 0, -ref[0]]), n = cruz(ref, e), of = sub(d, ref), cx = Math.round(dot(of, e) * a.R / cel), cy = Math.round(dot(of, n) * a.R / cel), L = Math.floor(Math.sqrt(this.n)), C = esc(d, a.R); this.s = { a, d, ref, C, limpo };
      const em = (x, y) => uni(soma(ref, soma(esc(e, x * cel / a.R), esc(n, y * cel / a.R))));
      // Altura em poucos pontos, e o resto por média entre eles.
      const G = Math.max(2, Math.min(14, Math.ceil(L * cel / 0.0016) + 1)), H = [], Q = []; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const v = em(cx - L / 2 + i * L / (G - 1), cy - L / 2 + j * L / (G - 1)), h = altura(a, v); H.push(h); Q.push(cor(a, v, h)); }
      const direto = L * cel > 0.03, m = new T.Matrix4(), q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), E = new T.Euler(), Y = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...d)), c = new T.Color(); let k = 0;
      for (let j = 0; j < L && k < this.n; j++) for (let i = 0; i < L && k < this.n; i++) {
        const x = cx + i - (L >> 1), y = cy + j - (L >> 1); if (this.vao && i - (L >> 1) >= -this.vao && i - (L >> 1) < this.vao && j - (L >> 1) >= -this.vao && j - (L >> 1) < this.vao) continue; const r = sorte(x, y, this.semente), v = em(x + r[1] - 0.5, y + r[2] - 0.5); let h, K;
        if (direto) { h = altura(a, v); K = cor(a, v, h); } else { const fx = Math.min(G - 1.001, Math.max(0, (i + r[1] - 0.5) / L * (G - 1))), fy = Math.min(G - 1.001, Math.max(0, (j + r[2] - 0.5) / L * (G - 1))), ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, w = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty], id = [iy * G + ix, iy * G + ix + 1, (iy + 1) * G + ix, (iy + 1) * G + ix + 1]; h = id.reduce((z, t, u) => z + H[t] * w[u], 0); K = [0, 1, 2].map((t) => id.reduce((z, e_, u) => z + Q[e_][t] * w[u], 0)); }
        if (h <= 0 && (a.id === 'terra' || a.id === 'tita')) continue; if (livre && livre(v)) continue; const z = this.poe(r, K, a); if (!z) continue; if (z.tam[0] > 0.4 && limpo && mod(sub(v, limpo)) * a.R < 0.03) continue;
        E.set(...z.gira); q.setFromEuler(E).premultiply(Y); const hh = a.R + h - (z.afunda || 0) * 0.001; P.set(v[0] * hh - C[0], v[1] * hh - C[1], v[2] * hh - C[2]); S.set(...z.tam).multiplyScalar(0.001); m.compose(P, q, S); o.setMatrixAt(k, m); o.setColorAt(k, c.setRGB(z.cor[0] / 255, z.cor[1] / 255, z.cor[2] / 255, T.SRGBColorSpace)); k++;
      }
      o.count = k; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true;
    }
    const p = sub(praFora(B, this.s.C), cam); o.matrix.set(B.X[0], B.Y[0], B.Z[0], p[0], B.X[1], B.Y[1], B.Z[1], p[1], B.X[2], B.Y[2], B.Z[2], p[2], 0, 0, 0, 1); o.matrixWorldNeedsUpdate = true;
  }
}
const eVerde = (K) => K[1] > K[0] * 1.06 && K[1] > K[2] * 1.1;
// Cor de pedra: na Terra é cinza; nos outros mundos, um pouco mais escura que o chão.
const corPedra = (K, a, r) => { const f = 0.8 + r * 0.35; return a.id === 'terra' ? [0, 1, 2].map((i) => (K[i] * 0.3 + 92 - i * 8) * f) : K.map((x) => x * f); };
export class Perto {
  constructor(cena, q) {
    this.uFim = { value: 0 }; const mp = (some) => miudo(new T.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.6 }), { chave: 'pedra', copias: true, h: 'h = (nR(vQ * 7.0) - 0.5) * 0.10 + (nR(vQ * 19.0) - 0.5) * 0.045 + (nR(vQ * 47.0) - 0.5) * 0.018; h *= uE * vTam * clamp(1.2 - fwidth(vQ.x + vQ.y + vQ.z) * 9.0, 0.0, 1.0);', c: '{ float z = vViewPosition.z; if (z < uFim && hR(floor(gl_FragCoord.xyz)) > smoothstep(uFim * 0.6, uFim, z)) discard; } float g = nR(vQ * 5.0) * 0.5 + nR(vQ * 23.0) * 0.3 + nR(vQ * 70.0) * 0.2; diffuseColor.rgb *= 0.62 + g * 0.76; diffuseColor.rgb *= 0.55 + 0.45 * smoothstep(-0.55, 0.1, vQ.y);', un: { uE: { value: 0.5 }, uFim: some ? this.uFim : { value: 0 } } });
    const sombra = (t, lanca = true) => { t.o.castShadow = lanca; t.o.receiveShadow = true; return t; }, det = q.pedras > 1000 ? 9 : 5;
    const formaP = (r, K, a) => { if (r[0] < 0.35) return; const t = 0.09 + 1.5 * r[0] ** 12 + 0.32 * r[1] ** 4; return { gira: [r[0] * 0.7, r[1] * 6.28, r[2] * 0.7], tam: [t, t * (0.7 + r[2] * 0.5), t * (0.75 + r[0] * 0.4)], afunda: t * 0.22, cor: corPedra(K, a, r[2]) }; };
    // As pedras de perto têm muitos lados; as de longe, poucos.
    this.pedras = sombra(new Tapete(cena, geoPedra(3, 3), mp(), { n: q.pedras, cel: 0.009, vao: 3, poe: formaP }), false); this.pedrasP = sombra(new Tapete(cena, geoPedra(det, 3), mp(true), { n: 36, cel: 0.009, poe: formaP }));
    this.seixos = sombra(new Tapete(cena, geoPedra(2, 7), new T.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.6 }), { n: q.pedras > 1000 ? 2500 : 900, cel: 0.0005, anda: 5, semente: 5, poe: (r, K, a) => { if (r[0] < 0.25) return; const t = 0.008 + 0.055 * r[1] ** 5 + 0.012 * r[2]; return { gira: [r[2] * 6, r[1] * 6.28, r[0] * 6], tam: [t, t, t], afunda: t * 0.25, cor: corPedra(K, a, r[2]) }; } }));
    this.grama = sombra(new Tapete(cena, geoGrama(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: T.DoubleSide, envMapIntensity: 0.3 }), { n: q.pedras > 1000 ? 8100 : 2500, cel: q.pedras > 1000 ? 0.00017 : 0.00022, anda: 7, semente: 9, poe: (r, K) => { if (!eVerde(K)) return; const t = 0.7 + r[1] * 1.1, s = 1.05 + r[2] * 0.7; return { gira: [(r[0] - 0.5) * 0.4, r[1] * 6.28, (r[2] - 0.5) * 0.4], tam: [t * 1.3, t, t * 1.3], cor: [K[0] * s * (1 + r[0] * 0.35), K[1] * s, K[2] * s * 0.8] }; } }), false);
    // Pegadas: sola com relevo, uma para cada pé.
    const c = document.createElement('canvas'), W = 128, H = 64, alt = (x, y) => { const u = x / W, v = (y / H - 0.5) * 2, larg = 0.62 + 0.3 * Math.sin(Math.min(1, u * 1.25) * 2.6) - 0.16 * Math.exp(-(((u - 0.36) / 0.13) ** 2)), d = ((Math.abs(v) / larg) ** 2.6 + (Math.abs(u - 0.5) / 0.44) ** 2.6) ** (1 / 2.6), dentro = Math.min(1, Math.max(0, (1 - d) / 0.12)); const sola = Math.abs(u - 0.36) < 0.06 ? 0.2 : 0.5 + 0.5 * Math.tanh(3 * Math.sin(u * 62)); return { h: -dentro * (0.72 + 0.28 * sola) + 0.35 * Math.exp(-(((d - 1.08) / 0.07) ** 2)), a: Math.min(1, Math.max(0, (1.2 - d) / 0.2)), e: dentro * (1 - sola * 0.6) }; }; c.width = W; c.height = H;
    const g = c.getContext('2d'), nm = g.createImageData(W, H), c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g2 = c2.getContext('2d'), cm = g2.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, k = alt(x, y), dx = (alt(x + 1, y).h - alt(x - 1, y).h) * 1.5, dy = (alt(x, y + 1).h - alt(x, y - 1).h) * 1.5, m = Math.hypot(dx, dy, 1); nm.data.set([127.5 - dx / m * 127.5, 127.5 + dy / m * 127.5, 127.5 + 127.5 / m, 255], i); const t = 232 - k.e * 62; cm.data.set([t, t, t, k.a * 255], i); } g.putImageData(nm, 0, 0); g2.putImageData(cm, 0, 0); const tn = new T.CanvasTexture(c), tc = new T.CanvasTexture(c2); tc.colorSpace = T.SRGBColorSpace; tc.anisotropy = tn.anisotropy = 8;
    const pl = new T.PlaneGeometry(0.34, 0.15); pl.rotateX(-Math.PI / 2); this.NP = 260; const o = this.peg = new T.InstancedMesh(pl, naSombra(new T.MeshStandardMaterial({ map: tc, normalMap: tn, transparent: true, depthWrite: false, roughness: 1, envMapIntensity: 0, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -60 })), this.NP); o.frustumCulled = false; o.visible = false; o.matrixAutoUpdate = false; o.receiveShadow = true; o.count = 0; o.renderOrder = 3; o.setColorAt(0, new T.Color()); cena.add(o); this.kp = 0;
  }
  // Marca um pé no chão. lado: -1 ou 1.
  pisa(a, d, h, frente, lado) {
    if (this.piso?.(d)) return;
    if (this.pa !== a || mod(sub(d, this.pr || d)) * a.R > 5) { this.pa = a; this.pr = d; this.pC = esc(d, a.R); this.kp = 0; this.peg.count = 0; }
    const l = cruz(frente, d), v = uni(soma(d, esc(l, lado * 0.00013 / a.R))), y = new T.Vector3(...v), x = new T.Vector3(...frente), z = new T.Vector3().crossVectors(x, y).normalize(); x.crossVectors(y, z); const r = a.R + altura(a, v) + 0.000012, m = new T.Matrix4().makeBasis(x, y, z); m.scale(new T.Vector3(0.001, 0.001, 0.001)); m.setPosition(v[0] * r - this.pC[0], v[1] * r - this.pC[1], v[2] * r - this.pC[2]); const k = this.kp++ % this.NP, K = cor(a, v, h); this.peg.setMatrixAt(k, m); this.peg.setColorAt(k, new T.Color().setRGB(K[0] / 255, K[1] / 255, K[2] / 255, T.SRGBColorSpace).multiplyScalar(0.92)); this.peg.count = Math.min(this.NP, this.kp); this.peg.instanceMatrix.needsUpdate = this.peg.instanceColor.needsUpdate = true;
  }
  quadro(a, d, B, cam, { alt, eva, mapa, piso, pouso }) {
    this.piso = piso;
    const r = a.tipo === 'rochoso' && !mapa, perto = r && eva; this.pedras.quadro(r && alt < 0.5, a, d, B, cam, piso, pouso); this.pedrasP.quadro(r && alt < 0.5, a, d, B, cam, piso, pouso); this.uFim.value = eva ? eva * 0.8 : 0; this.seixos.quadro(perto, a, d, B, cam, piso); this.grama.quadro(perto && a.id === 'terra', a, d, B, cam, piso);
    const o = this.peg; o.visible = r && this.pa === a && o.count > 0 && alt < 0.5; if (o.visible) { const p = sub(praFora(B, this.pC), cam); o.matrix.set(B.X[0], B.Y[0], B.Z[0], p[0], B.X[1], B.Y[1], B.Z[1], p[1], B.X[2], B.Y[2], B.Z[2], p[2], 0, 0, 0, 1); o.matrixWorldNeedsUpdate = true; }
  }
}
