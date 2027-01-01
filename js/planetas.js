// Desenha os astros: de longe, uma esfera com mapa; de perto, chão dividido em
// pedaços que ganham detalhe conforme a câmera chega. Inclui ar, nuvens e anéis.
import * as T from '../lib/three.module.js';
import { insiste } from './rede.js';
import { ASTROS, ASTRO, base, entre } from './astros.js';
import { N, indices, dirCubo } from './malha.js';
import { AR, RUIDO, RUIDO_D, VERT_LOG } from './sombra.glsl.js';
import { sub, mod, dot, uni, esc } from './vetor.js';

// Espalhamento por km (gás e poeira; e = quanto a poeira barra, onde ela também absorve o azul), alturas de escala e direção preferida da luz.
// Astros com mapa de verdade: brilho médio da cor calculada no ponto e força do relevo desenhado por cima.
const REAIS = { lua: [0.33, 0.45], mercurio: [0.228, 0.45], marte: [0.262, 0.8], venus: [0.132, 0.6] };
const CEU = {
  terra: { r: [5.8e-3, 13.5e-3, 33.1e-3], m: [3.2e-3, 3.2e-3, 3.2e-3], hr: 8, hm: 1.3, g: 0.78, topo: 90 },
  marte: { r: [5e-4, 6e-4, 7e-4], m: [7.5e-3, 5.2e-3, 3.1e-3], hr: 11, hm: 11, g: 0.55, topo: 110 },
  venus: { r: [8e-4, 8e-4, 8e-4], m: [18e-3, 12.4e-3, 5e-3], e: [18e-3, 19e-3, 22e-3], hr: 15, hm: 15, g: 0.3, topo: 120 },
  tita: { r: [2e-4, 2e-4, 2e-4], m: [8e-3, 4.9e-3, 1.7e-3], e: [8e-3, 8.6e-3, 10e-3], hr: 40, hm: 32, g: 0.4, topo: 420 },
  jupiter: { r: [7e-4, 8e-4, 1e-3], m: [5e-4, 5e-4, 4e-4], hr: 60, hm: 60, g: 0.3, topo: 900 },
  saturno: { r: [6e-4, 6e-4, 5e-4], m: [5e-4, 4.5e-4, 3e-4], hr: 80, hm: 80, g: 0.3, topo: 1100 },
  urano: { r: [7e-4, 1.8e-3, 2.3e-3], m: [2e-4, 3e-4, 3e-4], hr: 50, hm: 50, g: 0.3, topo: 700 },
  netuno: { r: [6e-4, 1.5e-3, 3.4e-3], m: [2e-4, 3e-4, 4e-4], hr: 50, hm: 50, g: 0.3, topo: 700 },
  plutao: { r: [1.2e-4, 2e-4, 3.6e-4], m: [3e-5, 4e-5, 6e-5], hr: 45, hm: 45, g: 0.5, topo: 280 },
  tritao: { r: [5e-5, 8e-5, 1.2e-4], m: [2e-5, 2e-5, 3e-5], hr: 15, hm: 15, g: 0.5, topo: 90 },
};
const v3 = (a) => new T.Vector3(a[0], a[1], a[2]);

const VERT = `${VERT_LOG}
#ifdef CHAO
${AR}
varying vec3 vTr, vEsp;
#endif
varying vec3 vP; uniform float uR;
#ifdef CHAO
attribute vec4 cor; attribute vec3 det; attribute vec4 nrm; uniform mat3 uRot; varying vec4 vCor; varying vec3 vDet, vN;
#endif
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vP = transpose(mat3(viewMatrix)) * mv.xyz;
  #ifdef CHAO
  vCor = cor; vDet = det; vN = uRot * nrm.xyz; float t = length(vP) / uR; vEsp = ar(normalize(vP), t, vTr);
  #endif
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const FRAG_ASTRO = `
#include <logdepthbuf_pars_fragment>
${AR}
${RUIDO}
${RUIDO_D}
varying vec3 vP; uniform float uR, uTempo, uNivelMix; uniform vec2 uReal; uniform mat3 uRot; uniform sampler2D uMapa, uNormal, uLuzes, uNuvens, uAnel;
uniform vec4 uOcl[4]; uniform vec2 uAnelR; uniform vec4 uNave; uniform vec3 uNaveEixo; uniform vec4 uGente, uMemA[7]; uniform vec3 uGenteEixo, uMemB[7]; uniform vec3 uBrilho;
#ifdef CHAO
centroid varying vec4 vCor; varying vec3 vDet, vN; centroid varying vec3 vTr, vEsp;
#endif
const float PI = 3.14159265;
vec2 mapaUV(vec3 b) { return vec2(atan(-b.z, b.x) / (2.0 * PI) + 0.5, 0.5 + asin(clamp(b.y, -1.0, 1.0)) / PI); }
vec4 le4(sampler2D s, vec2 uv, vec2 dx, vec2 dy) { return textureGrad(s, uv, dx, dy); }
#ifdef CRATERA
// Crateras de um tamanho: devolve a inclinação do chão (xyz) e o brilho (w).
vec4 crat(vec3 p) {
  vec3 i = floor(p), g = vec3(0.0); float w = 0.0;
  for (int k = 0; k < 8; k++) { vec3 c = i + vec3(k & 1, (k >> 1) & 1, k >> 2), h = fract(sin(vec3(dot(c, vec3(127.1, 311.7, 74.7)), dot(c, vec3(269.5, 183.3, 246.1)), dot(c, vec3(113.5, 271.9, 124.6)))) * 43758.5453), o = p - c - (h - 0.5) * 0.4; float ra = 0.06 + 0.24 * h.x * h.y, q = length(o) / ra; if (q < 1.9 && h.z > 0.3) { float s = q < 1.0 ? q * smoothstep(1.06, 0.8, q) * 1.5 : -0.5 * smoothstep(0.98, 1.1, q) * smoothstep(1.9, 1.1, q); g += o / max(q * ra, 1e-4) * s; w += (q < 1.0 ? -0.10 : 0.16 * smoothstep(1.9, 1.0, q)); } }
  return vec4(g, w);
}
#endif
void main() {
  #include <logdepthbuf_fragment>
  float dist = length(vP); vec3 d = vP / dist; float t = dist / uR;
  vec3 p = d * t - uCentro, up = normalize(p), b = up * uRot;
  vec2 uv = mapaUV(b), dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
  vec3 alb = le4(uMapa, uv, dx, dy).rgb; vec3 Nn = up; float agua = 0.0;
  #ifndef GAS
  vec3 nm = le4(uNormal, uv, dx, dy).rgb; agua = nm.b; vec2 s = (nm.rg * 255.0 - 128.0) / 127.5; s = clamp(s, -0.97, 0.97); s = 0.5 * log((1.0 + s) / (1.0 - s)) / 2.5 * 1.35;
  #ifdef REAL
  s *= uReal.y;
  #endif
  float clat = max(length(b.xz), 1e-4); vec3 le = vec3(b.z, 0.0, -b.x) / clat, no = vec3(-b.y * b.x / clat, clat, -b.y * b.z / clat);
  le = uRot * le; no = uRot * no; Nn = normalize(up - le * s.x - no * s.y);
  #endif
  #ifdef REAL
  // O mapa tem um ponto a cada vários quilômetros: de perto, completa com relevo miúdo.
  { float pe = 1.0 - smoothstep(0.15, 0.9, t); if (pe > 0.0) { vec4 n = rdd(b * 170.0, 1e5) * 0.5 + rdd(b * 410.0 + 3.0, 1e5) * 0.3, m = rdd(b * 1100.0 + 7.0, 1e5) * 0.22 + rdd(b * 2900.0, 1e5) * 0.16; n += m; vec3 gr = uRot * n.yzw; gr -= up * dot(gr, up); Nn = normalize(Nn - gr * 0.2 * pe * uReal.y); alb *= 1.0 + (n.x - 0.59) * 0.5 * pe;
    #ifdef CRATERA
    // Cada tamanho some antes de ficar menor que um ponto da tela.
    vec4 k = crat(b * 42.0) * (1.0 - smoothstep(0.3, 0.9, t)) + crat(b * 105.0 + 5.0) * (1.0 - smoothstep(0.15, 0.5, t)) + crat(b * 260.0 + 9.0) * (1.0 - smoothstep(0.06, 0.25, t)) + crat(b * 640.0 + 2.0) * (1.0 - smoothstep(0.02, 0.1, t)); vec3 kg = uRot * k.xyz; kg -= up * dot(kg, up); Nn = normalize(Nn - kg * 1.05 * pe); alb *= 1.0 + k.w * pe;
    #endif
  } }
  #endif
  #ifdef CHAO
  float mx = 1.0 - smoothstep(0.5 * uNivelMix, 1.7 * uNivelMix, dist);
  vec3 cv = vCor.rgb * vCor.rgb, Nv = normalize(vN); float px = dist * 1000.0;
  float f1 = 1.0 - smoothstep(60.0, 350.0, px), f2 = 1.0 - smoothstep(400.0, 2500.0, px), f3 = 1.0 - smoothstep(4000.0, 16000.0, px);
  if (f3 > 0.0 && vCor.a < 0.5) {
    vec3 q = vDet * 1000.0, gr = vec3(0.0); float g = (rd(q / 16.0, 64.0) - 0.5) * 0.24 * f3;
    if (f2 > 0.0) { vec4 n = rdd(q / 2.0, 512.0); g += (n.x - 0.5) * 0.2 * f2; gr += n.yzw * 0.17 * f2; n = rdd(q / 0.64 + 7.0, 1600.0); gr += n.yzw * 0.13 * f2 * f2; g += (n.x - 0.5) * 0.14 * f2; }
    if (f1 > 0.0) { vec4 n = rdd(q * 6.25, 6400.0); gr += n.yzw * 0.12 * f1; g += (n.x - 0.5) * 0.18 * f1; float p0 = 1.0 - smoothstep(8.0, 40.0, px); if (p0 > 0.0) { n = rdd(q * 25.0, 25600.0); gr += n.yzw * 0.14 * p0; g += (n.x - 0.5) * 0.2 * p0; } }
    cv *= 1.0 + g; gr = uRot * gr; Nv = normalize(Nv - (gr - Nv * dot(gr, Nv)) * (1.0 - smoothstep(0.6, 1.0, vCor.r * vCor.g) * 0.4));
  }
  #ifdef REAL
  cv = alb * pow(clamp(dot(cv, vec3(0.3, 0.59, 0.11)) / uReal.x, 0.3, 2.5), 0.7);
  #endif
  alb = mix(alb, cv, mx); Nn = normalize(mix(Nn, Nv, mx)); agua = mix(agua, vCor.a, mx);
  #endif
  #ifdef GAS
  { vec3 q = b * vec3(1.0, 3.0, 1.0); float perto = 1.0 - smoothstep(0.02, 0.5, t); float n = rd(q * 90.0 + uTempo, 1e5) + 0.5 * rd(q * 210.0 - uTempo, 1e5) + 0.25 * rd(q * 520.0, 1e5) + 0.15 * rd(q * 1400.0, 1e5) - 0.95; alb *= 1.0 + n * 0.16 * (0.35 + perto); }
  #endif
  float contato = 1.0; vec3 sol = luzNoPonto(p * max(1.0, 1.0 / length(p) ));
  float nl = dot(Nn, uSol), ng = dot(up, uSol);
  // Sombras de luas e anéis.
  for (int i = 0; i < 4; i++) if (uOcl[i].w > 0.0) { vec3 o = uOcl[i].xyz - p; float k = dot(o, uSol); if (k > 0.0) { float q = length(o - uSol * k), pe = k * 0.00465 * uOcl[i].w * 0.0 + k * uBrilho.z; sol *= 1.0 - smoothstep(uOcl[i].w + pe, max(uOcl[i].w - pe, 0.0), q) * 0.97; } }
  #ifdef ANEL
  { vec3 eixo = uRot[1]; float k = -dot(p, eixo) / dot(uSol, eixo); if (k > 0.0) { float r = length(p + uSol * k); if (r > uAnelR.x && r < uAnelR.y) sol *= 1.0 - 0.85 * texture2D(uAnel, vec2((r - uAnelR.x) / (uAnelR.y - uAnelR.x), 0.5)).a; } }
  #endif
  #ifdef NUVENS
  { vec3 q = up + uSol * (0.0013 / max(ng, 0.15)); float n = le4(uNuvens, mapaUV(normalize(q) * uRot) + vec2(uTempo, 0.0), dx, dy).r; sol *= 1.0 - 0.6 * n * n; }
  #endif
  #ifdef CHAO
  // Sombra de quem está a pé.
  if (uMemA[0].w > 0.0 && dist < 0.05) { float luz = 1.0; for (int i = 0; i < 7; i++) { vec3 o = uMemA[i].xyz - vP, e = uMemB[i]; float k = dot(o, uSol), w = dot(e, uSol); vec3 oo = o - uSol * k, ee = e - uSol * w; float h = clamp(-dot(oo, ee) / max(dot(ee, ee), 1e-12), 0.0, 1.0), kk = k + w * h, q = length(oo + ee * h), ra = uMemA[i].w, pe = abs(kk) * 0.0055 + 0.000006; if (kk > -ra) luz = min(luz, 1.0 - 0.95 * smoothstep(ra + pe, max(ra - pe, 0.0), q)); }
    // O corpo tapa o céu bem junto dos pés.
    float pe0 = min(length(uMemA[2].xyz + uMemB[2] - vP), length(uMemA[4].xyz + uMemB[4] - vP)); contato = 1.0 - 0.6 * smoothstep(0.00045, 0.00008, pe0); sol *= luz; }
  // Sombra da nave no chão.
  if (uNave.w > 0.0) { vec3 o = uNave.xyz - vP; float k = dot(o, uSol); vec3 e = uNaveEixo; float w = dot(e, uSol); vec3 oo = o - uSol * k, ee = e - uSol * w; float L = dot(ee, ee), h = clamp(-dot(oo, ee) / max(L, 1e-6), -uNave.w, uNave.w * 0.8); float q = length(oo + ee * h), ra = uNave.w * 0.24; if (k > -uNave.w) sol *= 1.0 - 0.94 * smoothstep(ra + k * 0.005 + 0.0003, max(ra - k * 0.005 - 0.0003, 0.0), q); }
  #endif
  // Chão sem ar reflete a luz de volta: a Lua cheia não escurece na borda.
  float dif = max(nl, 0.0) * smoothstep(-0.03, 0.06, ng + 0.03);
  float ls = uRa <= 1.0 ? 2.0 * dif / (dif + max(dot(Nn, -d), 0.05) + 0.12) : dif; dif = uRa <= 1.0 ? mix(dif, ls * 0.62, 0.6) : dif;
  vec3 amb = uBR * uHR + uBM * uHM; amb = amb / (1.0 + amb); float dia = smoothstep(-0.12, 0.45, ng);
  vec3 cor = alb * uLuz * (sol * dif + contato * amb * dia * 0.42 * (0.6 + 0.4 * dot(Nn, up)) + 0.0025 + uBrilho.y * 0.03);
  #ifdef CRATERA
  cor *= mix(1.0, 0.66, smoothstep(0.002, 0.03, t)); // A câmera fecha um pouco a lente fora do chão.
  #endif
  if (agua > 0.01) {
    vec3 W = up;
    #ifdef CHAO
    if (dist < 30.0) { vec3 q = vDet * 1000.0; float f = (1.0 - smoothstep(3.0, 30.0, dist)) * 0.1; W = normalize(up + f * (vec3(rd(q / 8.0 + uTempo * 9000.0, 128.0), rd(q.yzx / 5.12 - uTempo * 9000.0, 200.0), rd(q.zxy / 2.0 + uTempo * 15000.0, 512.0)) - 0.5)); }
    #endif
    vec3 h = normalize(uSol - d); float fr = 0.02 + 0.98 * pow(1.0 - max(dot(W, -d), 0.0), 5.0);
    cor += agua * sol * uLuz * (pow(max(dot(W, h), 0.0), 260.0) * mix(5.0, 0.7, smoothstep(0.01, 0.4, t)) + pow(max(dot(W, h), 0.0), 40.0) * 0.16) * smoothstep(0.0, 0.1, ng);
    cor = mix(cor, amb * dia * uLuz * vec3(0.75, 0.85, 1.0) * 0.5, agua * fr * 0.85);
  }
  #ifdef LUZES
  cor += pow(le4(uLuzes, uv, dx, dy).rgb, vec3(1.3)) * vec3(1.3, 1.0, 0.7) * 1.1 * smoothstep(0.06, -0.14, ng) * uBrilho.x;
  #endif
  #ifdef CHAO
  vec3 tr = clamp(vTr, 0.0, 1.0), esp = max(vEsp, 0.0);
  #else
  vec3 tr; vec3 esp = ar(d, t, tr);
  #endif
  gl_FragColor = vec4(cor * tr + esp, 1.0);
}`;

const FRAG_CEU = `
#include <logdepthbuf_pars_fragment>
${AR}
varying vec3 vP; uniform float uR;
void main() {
  #include <logdepthbuf_fragment>
  vec3 d = normalize(vP), tr; vec2 q = esfera(-uCentro, d, 1.0); float t = (q.y > q.x && q.x > 0.0) ? q.x : 1e9;
  vec3 c = ar(d, t, tr); gl_FragColor = vec4(c, dot(tr, vec3(0.3333)));
}`;
const FRAG_NUVEM = `
#include <logdepthbuf_pars_fragment>
${AR}
${RUIDO}
varying vec3 vP; uniform float uR, uTempo, uOpaco, uFina; uniform mat3 uRot; uniform sampler2D uMapa;
void main() {
  #include <logdepthbuf_fragment>
  float dist = length(vP), t = dist / uR; vec3 d = vP / dist, p = d * t - uCentro, up = normalize(p), b = up * uRot;
  vec2 uv = vec2(atan(-b.z, b.x) / 6.2831853 + 0.5 + uTempo, 0.5 + asin(clamp(b.y, -1.0, 1.0)) / 3.14159265), dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
  vec4 m = textureGrad(uMapa, uv, dx, dy); float a; vec3 cor; float ng = dot(up, uSol); vec3 sol = luzNoPonto(p), amb = uBR * uHR + uBM * uHM; amb /= 1.0 + amb;
  if (uOpaco > 0.5) { a = uFina; cor = m.rgb * uLuz * (sol * max(ng, 0.0) * 1.05 + 0.002); gl_FragColor = vec4(cor, a); vec3 tr; cor = cor * 1.0 + ar(d, t, tr) * 0.5; gl_FragColor.rgb = cor; return; }
  float n = m.r, k = 1.0 - smoothstep(0.004, 0.25, t);
  if (k > 0.0) { float f = rd(b * 420.0, 1e5) * 0.5 + rd(b * 1100.0, 1e5) * 0.3 + rd(b * 3100.0, 1e5) * 0.2; n = mix(n, smoothstep(0.1, 0.85, n * 1.5 + (f - 0.5) * 1.3 - 0.12), k); }
  a = clamp(n * 1.15, 0.0, 0.96) * smoothstep(0.0, 0.0006, abs(length(uCentro) - length(p)) + t * 0.05);
  float lado = length(uCentro) < length(p) ? 0.62 : 1.0;
  cor = vec3(0.92) * uLuz * (sol * (0.25 + 0.75 * max(ng, 0.0)) * smoothstep(-0.12, 0.1, ng) * lado + amb * smoothstep(-0.12, 0.4, ng) * 0.35 + 0.001);
  vec3 tr; vec3 e = ar(d, t, tr); gl_FragColor = vec4(cor * tr + e, a);
}`;
const FRAG_ANEL = `
#include <logdepthbuf_pars_fragment>
${AR}
varying vec3 vP; uniform float uR; uniform mat3 uRot; uniform sampler2D uAnel; uniform vec2 uAnelR;
void main() {
  #include <logdepthbuf_fragment>
  vec3 p = vP / uR - uCentro; float r = length(p); if (r < uAnelR.x || r > uAnelR.y) discard;
  vec4 a = texture2D(uAnel, vec2((r - uAnelR.x) / (uAnelR.y - uAnelR.x), 0.5)); float c = dot(p, uSol), b = length(p - uSol * c), s = c < 0.0 ? smoothstep(0.985, 1.01, b) : 1.0;
  vec3 e = uRot[1], d = normalize(vP); float mesmo = dot(e, uSol) * dot(e, -d); float f = mesmo > 0.0 ? 1.0 : 0.35 * (1.0 - a.a * 0.7); float fr = pow(max(dot(d, uSol), 0.0), 8.0) * 0.7;
  gl_FragColor = vec4(pow(a.rgb, vec3(2.2)) * uLuz * (s * (f + fr) * 0.95 + 0.004), a.a);
}`;

export const fila = { pendentes: 0 };
export class Planetas {
  constructor(cena, { trabalhadores = 3, passos = 14 } = {}) {
    this.cena = cena; this.passos = passos; this.tex = {}; this.car = new T.TextureLoader(); this.vazio = new T.DataTexture(new Uint8Array([128, 128, 0, 255]), 1, 1); this.vazio.needsUpdate = true;
    this.cinza = new T.DataTexture(new Uint8Array([120, 120, 120, 255]), 1, 1); this.cinza.needsUpdate = true;
    this.geoE = new T.SphereGeometry(1, 256, 128); this.geoC = new T.SphereGeometry(1, 128, 64); this.ind = new T.BufferAttribute(indices(), 1);
    this.corpos = {}; this.pedacos = new Map(); this.quadro = 0; this.ch = 0; this.esperando = new Map();
    this.trab = Array.from({ length: trabalhadores }, () => { const w = new Worker(new URL('./solo.js', import.meta.url), { type: 'module' }); w.carga = 0; w.onmessage = (e) => this.chegou(w, e.data); w.onerror = (e) => console.error('solo.js', e.message); return w; });
    for (const a of ASTROS) if (a.tipo !== 'estrela') this.cria(a);
  }
  terra(dados) { this.trab.forEach((w) => w.postMessage({ terra: dados })); }
  textura(n, srgb) {
    if (this.tex[n]) return this.tex[n];
    const t = new T.Texture(), u = `mapas/${n}.webp`; insiste(() => new T.ImageLoader().loadAsync(u)).then((i) => { t.image = i; t.needsUpdate = t.pronta = true; }, () => { t.falhou = true; console.error('mapa', n); }); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 8; return (this.tex[n] = t);
  }
  cria(a) {
    const c = CEU[a.id], u = {
      uCentro: { value: new T.Vector3() }, uSol: { value: new T.Vector3(1, 0, 0) }, uLuz: { value: 1 }, uR: { value: a.R }, uRot: { value: new T.Matrix3() }, uTempo: { value: 0 },
      uBR: { value: v3(c ? c.r.map((x) => x * a.R) : [0, 0, 0]) }, uBM: { value: v3(c ? c.m.map((x) => x * a.R) : [0, 0, 0]) }, uBE: { value: v3(c ? (c.e || c.m.map((x) => x * 1.1)).map((x) => x * a.R) : [0, 0, 0]) }, uHR: { value: c ? c.hr / a.R : 1 }, uHM: { value: c ? c.hm / a.R : 1 }, uRa: { value: c ? 1 + c.topo / a.R : 0 }, uG: { value: c ? c.g : 0 },
      uMapa: { value: this.cinza }, uNormal: { value: this.vazio }, uLuzes: { value: null }, uNuvens: { value: null }, uAnel: { value: null }, uAnelR: { value: new T.Vector2(1, 2) },
      uOcl: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, uNave: { value: new T.Vector4() }, uNaveEixo: { value: new T.Vector3(0, 1, 0) }, uGente: { value: new T.Vector4() }, uMemA: { value: Array.from({ length: 7 }, () => new T.Vector4()) }, uMemB: { value: Array.from({ length: 7 }, () => new T.Vector3()) }, uGenteEixo: { value: new T.Vector3(0, 1, 0) }, uBrilho: { value: new T.Vector3(1, 0, 0.001) },
    };
    const def = { PASSOS: this.passos }; if (a.tipo === 'gasoso') def.GAS = 1; if (a.id === 'terra') { def.LUZES = 1; def.NUVENS = 1; } if (a.id === 'saturno') def.ANEL = 1; if (REAIS[a.id]) { def.REAL = 1; if (a.id === 'lua' || a.id === 'mercurio') def.CRATERA = 1; u.uReal = { value: new T.Vector2(...REAIS[a.id]) }; }
    const mat = (o) => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG_ASTRO, uniforms: o.u || u, defines: { ...def, ...o.d } });
    const k = { a, u, niveis: {} }; this.corpos[a.id] = k;
    k.esfera = new T.Mesh(this.geoE, mat({})); k.esfera.scale.setScalar(a.R); k.esfera.frustumCulled = false; this.cena.add(k.esfera);
    k.chao = new T.Group(); k.chao.matrixAutoUpdate = false; this.cena.add(k.chao);
    // De longe vale o mapa; de perto, a cor calculada no ponto. A troca é pela distância, para não marcar a divisa dos pedaços.
    let lado = a.R * 1.5708; while (lado / N > a.R * 6.2832 / 2048 * 1.2) lado /= 2;
    k.mat = mat({ d: { CHAO: 1, PASSOS: Math.max(8, this.passos - 4) }, u: { ...u, uNivelMix: { value: lado } } });
    k.molde = new T.Mesh((this.geoM ||= new T.BufferGeometry().setAttribute('position', this.geoC.attributes.position)), k.mat); // só para preparar a pintura do chão antes da hora
    u.uNivelMix = { value: 0 };
    if (c) { k.ceu = new T.Mesh(this.geoC, new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG_CEU, uniforms: u, defines: { PASSOS: this.passos + 4 }, side: T.BackSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.SrcAlphaFactor })); k.ceu.scale.setScalar(a.R * u.uRa.value * 1.002); k.ceu.renderOrder = 1; k.ceu.frustumCulled = false; this.cena.add(k.ceu); }
    const nuv = { terra: [7, 'nuvens', 0], venus: [62, 'venus-veu', 1], tita: [210, 'tita-veu', 1] }[a.id];
    if (nuv) { k.nuvem = new T.Mesh(this.geoE, new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG_NUVEM, uniforms: { ...u, uMapa: { value: this.cinza }, uOpaco: { value: nuv[2] }, uFina: { value: 1 } }, defines: { PASSOS: 8 }, transparent: true, depthWrite: false, side: T.DoubleSide })); k.nuvem.alt = nuv[0]; k.nuvem.scale.setScalar(a.R + nuv[0]); k.nuvem.renderOrder = 2; k.nuvem.frustumCulled = false; k.nuvemTex = nuv[1]; this.cena.add(k.nuvem); }
    if (a.id === 'saturno' || a.id === 'urano') this.anel(k);
  }
  anel(k) {
    const sat = k.a.id === 'saturno', r0 = sat ? 74500 : 41000, r1 = sat ? 140220 : 51600, L = 2048, px = new Uint8Array(L * 4);
    for (let i = 0; i < L; i++) {
      const r = r0 + (r1 - r0) * i / L; let a = 0, c;
      for (const [q, l, o] of [[41837, 12, 0.2], [42234, 12, 0.2], [42571, 12, 0.2], [44718, 14, 0.3], [45661, 14, 0.3], [47176, 12, 0.2], [47627, 12, 0.25], [48300, 14, 0.3], [51149, 60, 0.75]]) if (Math.abs(r - q) < l) a = o; c = [92, 92, 96];
      px.set([c[0], c[1], c[2], Math.max(0, Math.min(1, a)) * 255], i * 4);
    }
    const t = new T.DataTexture(px, L, 1); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    k.u.uAnel.value = t; if (sat) { const q = this.textura('anel'); q.wrapS = T.ClampToEdgeWrapping; k.u.uAnel.value = q; } k.u.uAnelR.value.set(r0 / k.a.R, r1 / k.a.R);
    const g = new T.RingGeometry(r0 * 0.99, r1 * 1.01, 360, 1); g.rotateX(-Math.PI / 2);
    k.anel = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG_ANEL, uniforms: k.u, defines: { PASSOS: 4 }, transparent: true, side: T.DoubleSide, depthWrite: false })); k.anel.renderOrder = 3; k.anel.frustumCulled = false; this.cena.add(k.anel);
  }

  // cam: posição da câmera em relação ao astro de referência ref, em km.
  atualiza(ref, cam, t, luzDist, pixel, nave) {
    this.quadro++; this.visiveis = 0; this.faltam = 0; const solRef = esc(entre(ref, ASTRO.sol, t).r, 1);
    for (const id in this.corpos) {
      const k = this.corpos[id], a = k.a, r = a === ref ? [0, 0, 0] : entre(ref, a, t).r, p = sub(r, cam), D = mod(p), ang = a.R / D / pixel;
      k.p = p; k.D = D; k.ang = ang; const ver = ang > 0.7; k.esfera.visible = ver; if (k.ceu) k.ceu.visible = ang > 6; if (k.nuvem) k.nuvem.visible = ver; if (k.anel) k.anel.visible = ver; k.chao.visible = false;
      if (!ver) continue;
      const u = k.u; if (!k.tex) { k.tex = true; k.mapa = this.textura(id, true); if (a.tipo === 'rochoso') k.norm = this.textura(id + '-n'); if (id === 'terra') { u.uLuzes.value = this.textura('luzes', true); u.uNuvens.value = this.textura('nuvens'); } if (k.nuvem) k.nuvem.tx = this.textura(k.nuvemTex, id !== 'terra'); }
      if (k.mapa.pronta) u.uMapa.value = k.mapa; if (k.norm?.pronta) u.uNormal.value = k.norm; if (k.nuvem?.tx.pronta) k.nuvem.material.uniforms.uMapa.value = k.nuvem.tx;
      const B = base(a, t), so = uni(sub(solRef, r)), dAU = mod(sub(solRef, r)) / 149597870.7;
      u.uCentro.value.set(p[0] / a.R, p[1] / a.R, p[2] / a.R); u.uSol.value.set(...so); u.uLuz.value = 3.1 * Math.min(1.5, Math.max(0.4, dAU ** -0.25)); u.uRot.value.set(B.X[0], B.Y[0], B.Z[0], B.X[1], B.Y[1], B.Z[1], B.X[2], B.Y[2], B.Z[2]);
      k.B = B; u.uTempo.value = a.tipo === 'gasoso' ? 0 : (t / 86400 * 0.02) % 1; u.uBrilho.value.z = 0.00465 / dAU;
      const M = k.esfera; M.position.set(...p); if (k.ceu) k.ceu.position.copy(M.position);
      if (k.nuvem) { k.nuvem.position.copy(M.position); const alt = D - a.R; if (k.nuvem.material.uniforms.uOpaco.value) { const f = Math.min(1, Math.max(0, (alt - k.nuvem.alt * 1.05) / (k.nuvem.alt * 1.6))); k.nuvem.material.uniforms.uFina.value = f; k.nuvem.visible = f > 0; } }
      if (k.anel) { k.anel.position.copy(M.position); k.anel.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v3(B.Y)); }
      // Luas e planetas que podem fazer sombra aqui.
      let q = 0; const cand = a.filhos.length ? a.filhos : a.pai.pai ? [a.pai] : []; for (const f of cand) if (q < 4) { const e = sub(entre(ref, f, t).r, r), kk = dot(e, so); if (kk > 0 && mod(sub(e, esc(so, kk))) < a.R + f.R * 1.5) u.uOcl.value[q++].set(e[0] / a.R, e[1] / a.R, e[2] / a.R, f.R / a.R); } while (q < 4) u.uOcl.value[q++].w = 0;
      if (nave && a === ref) { u.uNave.value.set(...sub(nave.r, cam), nave.tam); u.uNaveEixo.value.set(...nave.eixo); } else u.uNave.value.w = 0;
      if (nave?.gente && a === ref) { u.uGente.value.set(...sub(nave.gente.r, cam), 0.00092); u.uGenteEixo.value.set(...nave.gente.eixo); } else u.uGente.value.w = 0;
      if (a.tipo === 'rochoso' && D < a.R * 2.3) this.chao(k, p, B, D);
    }
    this.limpa();
  }
  // Tronco, pernas e braços de quem está a pé, para a sombra no chão ter forma de gente.
  membros(id, astro) { const u = this.corpos[id]?.u; if (!u) return; if (!astro?.membros) { u.uMemA.value[0].w = 0; return; } astro.g.updateMatrixWorld(true); astro.membros(u.uMemA.value, u.uMemB.value); }
  chao(k, p, B, D) {
    const a = k.a, cam = [-dot(p, B.X), -dot(p, B.Y), -dot(p, B.Z)], lista = []; let ok = true;
    const Lm = Math.max(3, Math.ceil(Math.log2(a.R * 1.5708 / N / 0.0016))), u = uni(cam), hor = Math.acos(Math.min(1, a.R / Math.max(D, a.R * 1.000001))) + Math.acos(a.R / (a.R + Math.min(12, a.R * 0.03)));
    const desce = (f, n, x, y) => {
      const s = 2 / 2 ** n, key = a.id + f + '/' + n + '/' + x + '/' + y; let g = this.pedacos.get(key);
      if (!g) { g = { key, id: a.id, f, n, x, y, c: dirCubo(f, -1 + s * (x + 0.5), -1 + s * (y + 0.5)), ang: 1.25 / 2 ** n }; this.pedacos.set(key, g); }
      g.q = this.quadro; const an = Math.acos(Math.min(1, dot(g.c, u))); if (an - g.ang > hor) return true;
      const R = a.R + (g.mi !== undefined ? (g.mi + g.ma) / 2 : 0), d = Math.hypot(cam[0] - g.c[0] * R, cam[1] - g.c[1] * R, cam[2] - g.c[2] * R), tam = a.R * 1.5708 / 2 ** n; g.pri = d / tam;
      if (!g.malha) { if (!g.pedido) this.esperando.set(key, g); return false; }
      if (d < tam * 1.75 && n < Lm) { const m = lista.length; let t = true; for (let i = 0; i < 4; i++) if (!desce(f, n + 1, x * 2 + (i & 1), y * 2 + (i >> 1))) t = false; if (t) return true; lista.length = m; }
      lista.push(g); return true;
    };
    this.esperando.clear();
    for (let f = 0; f < 6; f++) if (!desce(f, 0, 0, 0)) ok = false;
    this.faltam = this.esperando.size + (this.voando?.size || 0); this.pede(); if (!ok) return;
    k.esfera.visible = false; k.chao.visible = true;
    k.chao.matrix.set(B.X[0], B.Y[0], B.Z[0], p[0], B.X[1], B.Y[1], B.Z[1], p[1], B.X[2], B.Y[2], B.Z[2], p[2], 0, 0, 0, 1);
    for (const m of k.chao.children) m.visible = false;
    for (const g of lista) { if (g.malha.parent !== k.chao) k.chao.add(g.malha); g.malha.visible = true; } this.visiveis = lista.length; this.faltam = this.esperando.size + (this.voando?.size || 0);
  }
  pede() {
    const l = [...this.esperando.values()].sort((x, y) => x.pri - y.pri);
    for (const g of l) { const w = this.trab.reduce((m, x) => (x.carga < m.carga ? x : m)); if (w.carga >= 6) break; g.pedido = true; w.carga++; const ch = ++this.ch; this.voando ||= new Map(); this.voando.set(ch, g); w.postMessage({ ch, id: g.id, f: g.f, n: g.n, x: g.x, y: g.y }); this.esperando.delete(g.key); }
  }
  chegou(w, m) {
    w.carga--; const g = this.voando.get(m.ch); this.voando.delete(m.ch); if (!g || this.pedacos.get(g.key) !== g) return;
    const ge = new T.BufferGeometry(), at = (n, v, k, nn) => ge.setAttribute(n, new T.BufferAttribute(v, k, nn)); at('position', m.pos, 3); at('nrm', m.nor, 4, true); at('cor', m.co, 4, true); at('det', m.det, 3); ge.setIndex(this.ind); ge.computeBoundingSphere();
    g.mi = m.mi; g.ma = m.ma;
    g.malha = new T.Mesh(ge, this.corpos[g.id].mat); g.malha.position.set(...m.C); g.malha.visible = false;
  }
  limpa() {
    if (this.quadro % 30 || this.pedacos.size < 1400) return;
    for (const [k, g] of this.pedacos) if (g.n > 0 && this.quadro - g.q > 240 && !(g.pedido && !g.malha)) { if (g.malha) { g.malha.parent?.remove(g.malha); g.malha.geometry.setIndex(null); g.malha.geometry.dispose(); } this.pedacos.delete(k); }
  }
}
