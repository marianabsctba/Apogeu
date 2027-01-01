// Junta tudo na tela: câmera na origem, mundo em volta, brilho e ajuste de cor no fim.
import * as T from '../lib/three.module.js';
import { ASTRO, ASTROS, entre, base, praFora, praDentro, orbita, rel } from './astros.js';
import { altura, cor } from './relevo.js';
import { LOCAIS } from './locais.js';
import { Planetas } from './planetas.js';
import { Ceu } from './ceu.js';
import { criaNave, modelo, bandeira } from './nave3d.js';
import { carregaTraje } from './traje.js';
import { Perto, SOMBRA, miudo } from './perto.js';
import { soma, sub, esc, maisK, dot, mod, uni, cruz, plano, limita, suave, qBase, qRot, qMul } from './vetor.js';

// Com clip-control a profundidade invertida basta; sem ele, usa a logarítmica (mais lenta).
function temClip() { const g = document.createElement('canvas').getContext('webgl2'); const ok = !!g?.getExtension('EXT_clip_control'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return ok; }
const QUAD = 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export class Cena {
  constructor(tela, q) {
    const r = this.r = new T.WebGLRenderer({ canvas: tela, antialias: false, reversedDepthBuffer: true, logarithmicDepthBuffer: !temClip(), powerPreference: 'high-performance' }); r.autoClear = false; r.info.autoReset = false; r.outputColorSpace = T.SRGBColorSpace; r.debug.checkShaderErrors = location.hostname === 'localhost';
    this.cena = new T.Scene(); this.cam = new T.PerspectiveCamera(60, 1, 1e-5, 2e10); this.q = q;
    this.planetas = new Planetas(this.cena, { passos: q.passos, trabalhadores: q.trab }); this.ceu = new Ceu(this.cena);
    this.luz = new T.DirectionalLight(0xffffff, 3); this.cena.add(this.luz, this.luz.target); this.amb = new T.HemisphereLight(0xffffff, 0x222222, 0.1); this.cena.add(this.amb);
    this.nave = criaNave(); this.nave.g.scale.setScalar(0.001); this.cena.add(this.nave.g); this.astro = { g: new T.Group(), anda() {} }; this.astro.g.scale.setScalar(0.001); this.cena.add(this.astro.g);
    carregaTraje().then((t) => { this.astro.g.add(t.g); this.astro.anda = t.anda; this.astro.po = t.po; this.astro.membros = t.membros; }).catch((e) => console.error('traje', e));
    this.itens = []; for (const l of LOCAIS) if (l.m) { const g = modelo(l.m); g.scale.setScalar(0.001); g.visible = false; this.cena.add(g); this.itens.push({ astro: l.astro, d: l.d, g, lado: l.m === 'base' ? 0 : 0.03 }); }
    this.reflexo(); this.pedras(); this.sombras(); this.poeira(); this.linhas(); this.pos();
    this.tempo = 0;
  }
  reflexo() { const p = new T.PMREMGenerator(this.r), s = new T.Scene(); s.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 v; void main() { vec3 d = normalize(v); gl_FragColor = vec4(mix(vec3(0.02), vec3(0.16, 0.17, 0.2), smoothstep(0.1, -0.5, d.y)) + vec3(3.0) * smoothstep(0.96, 0.99, d.x), 1.0); }' }))); this.cena.environment = p.fromScene(s).texture; this.cena.environmentIntensity = 0.5; }
  pos() {
    const q = (f, u) => new T.ShaderMaterial({ vertexShader: QUAD, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false }); this.qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.qm = new T.Mesh(new T.PlaneGeometry(2, 2)); this.qs = new T.Scene(); this.qs.add(this.qm); this.qm.frustumCulled = false;
    this.baixa = q('varying vec2 vU; uniform sampler2D t; uniform vec2 p; uniform float k; void main() { vec3 c = vec3(0.0); float s = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float w = (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); vec3 a = min(texture2D(t, vU + vec2(x, y) * p).rgb, vec3(40.0)); if (k > 0.5) { float l = max(a.r, max(a.g, a.b)); a *= max(0.0, l - 1.1) / max(l, 1e-4); w /= 1.0 + l * 0.2; } c += a * w; s += w; } gl_FragColor = vec4(c / s, 1.0); }', { t: { value: null }, p: { value: new T.Vector2() }, k: { value: 0 } });
    this.sobe = q('varying vec2 vU; uniform sampler2D t, b; uniform vec2 p; void main() { vec3 c = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture2D(b, vU + vec2(x, y) * p).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); gl_FragColor = vec4(texture2D(t, vU).rgb + c / 16.0, 1.0); }', { t: { value: null }, b: { value: null }, p: { value: new T.Vector2() } });
    // Ajuste final: exposição, curva de filme e o que o olho do astronauta sente.
    this.final = q(`varying vec2 vU; uniform sampler2D t, b; uniform float uExp, uTunel, uCinza, uVerm, uTurvo, uTempo, uAsp, uNit; uniform vec2 uPx; 
      vec3 curva(vec3 x) { x *= 0.72; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() { vec2 u = vU; if (uTurvo > 0.0) u += uTurvo * 0.012 * vec2(sin(u.y * 9.0 + uTempo * 1.7), cos(u.x * 8.0 + uTempo * 1.3)); vec3 c = texture2D(t, u).rgb;
        if (uNit > 0.0) { vec3 a = texture2D(t, u + vec2(uPx.x, 0.0)).rgb, d = texture2D(t, u - vec2(uPx.x, 0.0)).rgb, e = texture2D(t, u + vec2(0.0, uPx.y)).rgb, f = texture2D(t, u - vec2(0.0, uPx.y)).rgb; vec3 mi = min(c, min(min(a, d), min(e, f))), ma = max(c, max(max(a, d), max(e, f))); c = clamp(c + (c - (a + d + e + f) * 0.25) * uNit, mi, ma); }
        if (uTurvo > 0.02) { vec3 s = c; for (int i = 0; i < 8; i++) { float a = float(i) * 0.785; s += texture2D(t, u + vec2(cos(a) / uAsp, sin(a)) * 0.006 * uTurvo).rgb; } c = s / 9.0; }
        c += texture2D(b, u).rgb * 0.11; c = curva(c * uExp); float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, vec3(l), uCinza);
        vec2 q = (vU - 0.5) * vec2(uAsp, 1.0); float r = length(q); c *= 1.0 - 0.22 * smoothstep(0.4, 1.1, r); if (uTunel > 0.0) c *= mix(1.0, smoothstep(mix(1.25, 0.02, uTunel), mix(0.75, -0.25, uTunel), r), smoothstep(0.0, 0.12, uTunel)); c = mix(c, vec3(0.55, 0.03, 0.02) * (0.3 + l), uVerm * 0.85);
        c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); c += (h(vU * 913.0 + fract(uTempo)) - 0.5) / 190.0; gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, b: { value: null }, uExp: { value: 1 }, uTunel: { value: 0 }, uCinza: { value: 0 }, uVerm: { value: 0 }, uTurvo: { value: 0 }, uTempo: { value: 0 }, uAsp: { value: 1 }, uNit: { value: 0 }, uPx: { value: new T.Vector2() } });
    this.tamanho();
  }
  tamanho() {
    const w = innerWidth, h = innerHeight, p = Math.min(devicePixelRatio || 1, this.q.px); this.r.setPixelRatio(p); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); const W = Math.max(2, Math.floor(w * p)), H = Math.max(2, Math.floor(h * p)); this.px = p;
    this.alvo?.dispose(); this.niv?.forEach((x) => x.dispose()); this.alvo = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: this.q.aa, depthTexture: new T.DepthTexture(W, H, T.FloatType) }); this.niv = []; this.niv2 = []; let a = W >> 1, b = H >> 1; for (let i = 0; i < 6 && a > 4 && b > 4; i++) { this.niv.push(new T.WebGLRenderTarget(a, b, { type: T.HalfFloatType, depthBuffer: false })); this.niv2.push(new T.WebGLRenderTarget(a, b, { type: T.HalfFloatType, depthBuffer: false })); a >>= 1; b >>= 1; }
  }
  // Prepara a pintura sem travar a página. Primeiro o que está à vista; depois, com calma, o resto.
  async compila(tudo) {
    const r = this.r, pede = (o, alvo = this.alvo, onde = this.cena) => { r.setRenderTarget(alvo); const p = r.compileAsync(o, this.cam, onde); r.setRenderTarget(null); return p; }, ks = Object.values(this.planetas.corpos);
    if (tudo) { for (const k of ks) { await pede(k.esfera); await pede(k.molde); for (const o of [k.ceu, k.nuvem, k.anel]) if (o) await pede(o); } return pede(this.cena); }
    const l = [this.nave.g, this.ceu.via, this.ceu.estrelas, this.ceu.sol, this.ceu.brilho, this.ceu.longe, this.perto.pedras.o, this.pon, ...this.itens.filter((i) => i.g.visible).map((i) => i.g)]; for (const k of ks) if (k.esfera.visible || k.chao.visible) { l.push(k.esfera); if (k.chao.visible || k.ang > 200) l.push(k.molde); for (const o of [k.ceu, k.nuvem, k.anel]) if (o?.visible) l.push(o); }
    const ps = l.filter(Boolean).map((o) => pede(o)); for (const [mt, alvo] of [[this.baixa, this.niv[0]], [this.sobe, this.niv[0]], [this.final, null]]) ps.push(pede(new T.Mesh(this.qm.geometry, mt), alvo, this.qs)); await Promise.all(ps);
  }
  passa(m, alvo) { this.qm.material = m; this.r.setRenderTarget(alvo); this.r.render(this.qs, this.qc); }
  pinta() {
    if (this.mudo) return;
    const r = this.r; r.info.reset(); r.setRenderTarget(this.alvo); r.setClearColor(0, 1); r.clear(); const I = this.interior; if (!I) r.render(this.cena, this.cam);
    // Com a profundidade invertida a cabine sempre fica na frente: pintada antes, poupa tudo o que as paredes escondem.
    else if (r.capabilities.reversedDepthBuffer) { const fundo = [this.ceu.via, this.ceu.estrelas, this.ceu.brilho, this.ceu.longe].filter((o) => o?.material && !o.material.depthTest); r.render(I.s, I.c); for (const o of fundo) o.material.depthTest = true; r.render(this.cena, this.cam); for (const o of fundo) o.material.depthTest = false; }
    else { r.render(this.cena, this.cam); r.clearDepth(); r.render(I.s, I.c); } let t = this.alvo;
    this.niv.forEach((n, i) => { const u = this.baixa.uniforms; u.t.value = t.texture; u.p.value.set(1 / t.width, 1 / t.height); u.k.value = i ? 0 : 1; this.passa(this.baixa, n); t = n; }); let b = this.niv.at(-1);
    for (let i = this.niv.length - 2; i >= 0; i--) { const u = this.sobe.uniforms; u.t.value = this.niv[i].texture; u.b.value = b.texture; u.p.value.set(1 / b.width, 1 / b.height); this.passa(this.sobe, this.niv2[i]); b = this.niv2[i]; }
    const u = this.final.uniforms; u.t.value = this.alvo.texture; u.b.value = b.texture; u.uTempo.value = this.tempo % 1000; u.uAsp.value = this.cam.aspect; u.uNit.value = this.px < Math.min(devicePixelRatio || 1, 1.4) ? 0.9 : 0.25; u.uPx.value.set(1 / this.alvo.width, 1 / this.alvo.height); this.passa(this.final, null);
  }
  pedras() { this.perto = new Perto(this.cena, this.q); }
  // Sombra de verdade em volta de quem está a pé (uns 3 metros para cada lado).
  sombras() {
    const r = this.r, l = this.luz, c = l.shadow.camera; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; l.castShadow = true; l.shadow.mapSize.set(this.q.pedras > 1000 ? 2048 : 1024, this.q.pedras > 1000 ? 2048 : 1024); c.left = c.bottom = -0.0034; c.right = c.top = 0.0034; c.near = 0.001; c.far = 0.03; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.000012; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; l.shadow.intensity = 0;
    // Concreto com grão, manchas e juntas.
    for (const i of this.itens) i.g.traverse((x) => { if (x.userData.piso) miudo(x.material, { chave: 'concreto', h: 'h = (nR(vQ * 9.0) * 0.5 + nR(vQ * 60.0)) * 0.004 * clamp(1.0 - fwidth(vQ.x) * 9.0, 0.0, 1.0);', c: 'float g = nR(vQ * 0.35) * 0.5 + nR(vQ * 2.3) * 0.3 + nR(vQ * 40.0) * 0.2; vec2 j = abs(fract(vQ.xz / 4.0) - 0.5) * 4.0; float jt = smoothstep(0.03, 0.012, 2.0 - max(j.x, j.y)); diffuseColor.rgb *= (0.68 + 0.58 * g) * (1.0 - 0.55 * jt);' }); });
    for (const i of this.itens) i.g.traverse((x) => { x.castShadow = x.receiveShadow = true; });
  }
  poeira() {
    const N = 900, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('vida', new T.BufferAttribute(new Float32Array(N), 1)); this.po = { N, p: new Float32Array(N * 3), v: new Float32Array(N * 3), l: new Float32Array(N), k: 0 };
    this.pon = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: new T.Vector3(1, 1, 1) }, uS: { value: 1 } }, vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute float vida; varying float vV; uniform float uS; void main() { vV = vida; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(uS * (1.0 + (1.0 - vida) * 2.5) * 0.0016 / max(-m.z, 1e-5), 0.0, 240.0); gl_Position = projectionMatrix * m;\n#include <logdepthbuf_vertex>\n}', fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nvarying float vV; uniform vec3 uC; void main() {\n#include <logdepthbuf_fragment>\n vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.0; if (r > 1.0 || vV <= 0.0) discard; gl_FragColor = vec4(uC, (1.0 - r) * vV * 0.22); }' })); this.pon.frustumCulled = false; this.pon.renderOrder = 5; this.cena.add(this.pon);
  }
  atualizaPoeira(dt, m, base_, cam, sol) {
    const P = this.po, a = m.n.astro, h = m.altChao, sai = m.empuxo > 0 && h < 0.09 && a.tipo === 'rochoso', u = uni(m.n.r), A = this.pon.geometry.attributes; let viva = false;
    if (sai) { const pe = maisK(m.n.r, u, -(h + 0.0124)), e = uni(Math.abs(u[1]) > 0.9 ? cruz(u, [1, 0, 0]) : cruz(u, [0, 1, 0])), f = cruz(u, e), n = Math.min(40, Math.ceil(900 * dt * m.empuxo)); const k = cor(a, m.dirCorpo(), 0.1), cc = k.map((x) => (x / 255) ** 2.2 * 2.4 * (0.05 + 0.95 * Math.max(0, dot(u, sol)))); this.pon.material.uniforms.uC.value.set(cc[0], cc[1], cc[2]); this.pc0 = m.n.r; for (let i = 0; i < n; i++) { const j = P.k++ % P.N, g = Math.random() * 6.283, v = (0.018 + Math.random() * 0.05) * (1 - h / 0.11), d = soma(esc(e, Math.cos(g)), esc(f, Math.sin(g))), w = soma(esc(d, v), esc(u, v * (0.05 + Math.random() * 0.2))), o = sub(maisK(pe, d, 0.002 + Math.random() * 0.005), m.n.r); for (let c = 0; c < 3; c++) { P.p[j * 3 + c] = o[c]; P.v[j * 3 + c] = w[c]; } P.l[j] = 1; } }
    const fr = a.ar ? Math.exp(-dt * 2.5) : 1, g = a.g0; for (let i = 0; i < P.N; i++) { if (P.l[i] <= 0) { A.vida.array[i] = 0; continue; } viva = true; P.l[i] -= dt * (a.ar ? 0.35 : 0.55); for (let c = 0; c < 3; c++) { P.v[i * 3 + c] = P.v[i * 3 + c] * fr - u[c] * g * dt * (a.ar ? 0.1 : 1); P.p[i * 3 + c] += P.v[i * 3 + c] * dt - (m.n.pouso ? 0 : 0); A.position.array[i * 3 + c] = P.p[i * 3 + c]; } A.vida.array[i] = Math.max(0, P.l[i]); }
    this.pon.visible = viva; if (viva) { const o = sub(m.n.r, cam); this.pon.position.set(...o); A.position.needsUpdate = A.vida.needsUpdate = true; this.pon.material.uniforms.uS.value = this.r.domElement.height * 1.2; }
  }
  linhas() {
    this.orb = {}; const mat = (c, o) => new T.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }); for (const a of ASTROS) if (a.pai) { const N = a.nivel === 1 ? 2048 : 512, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array((N + 1) * 3), 3)); const l = new T.Line(g, mat(a.nivel === 1 ? 0x9a8f95 : 0x6f666c, 0.5)); l.frustumCulled = false; l.visible = false; this.cena.add(l); this.orb[a.id] = { l, N, a }; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(513 * 3), 3)); this.traj = new T.Line(g, mat(0xff9db3, 0.95)); this.traj.frustumCulled = false; this.cena.add(this.traj);
  }
  atualizaLinhas(mapa, m, cam, t) {
    for (const id in this.orb) { const o = this.orb[id], a = o.a, D = mod(sub(entre(m.n.astro, a.pai, t).r, cam)), ver = mapa && (a.nivel === 1 ? D > a.aKm * 0.02 : D < a.aKm * 40); o.l.visible = ver; if (!ver) continue; if (!o.t || Math.abs(t - o.t) > a.periodo * 0.05) { o.t = t; const p = o.l.geometry.attributes.position; for (let k = 0; k <= o.N; k++) { const r = rel(a, t + a.periodo * (k / o.N)).r; p.setXYZ(k, ...r); } a._c = null; p.needsUpdate = true; } o.l.position.set(...sub(entre(m.n.astro, a.pai, t).r, cam)); }
    const T_ = this.traj; T_.visible = mapa && !m.n.pouso; if (T_.visible) { const o = m.orb, p = T_.geometry.attributes.position, mu = m.n.astro.mu, P = o.e > 1e-5 ? uni(o.ev) : uni(m.n.r), Q = cruz(o.n, P), lim = o.e < 1 ? Math.PI : Math.acos(-1 / o.e) * 0.995; for (let k = 0; k <= 512; k++) { const f = -lim + 2 * lim * k / 512; let r = o.p / (1 + o.e * Math.cos(f)); if (r > m.n.astro.soi * 1.2) r = m.n.astro.soi * 1.2; p.setXYZ(k, (P[0] * Math.cos(f) + Q[0] * Math.sin(f)) * r, (P[1] * Math.cos(f) + Q[1] * Math.sin(f)) * r, (P[2] * Math.cos(f) + Q[2] * Math.sin(f)) * r); } p.needsUpdate = true; T_.position.set(...esc(cam, -1)); }
  }
  bandeiras(l) { this.band?.forEach((b) => this.cena.remove(b.g)); this.band = l.map((b) => { const g = bandeira(); g.scale.setScalar(0.001); g.traverse((x) => { x.frustumCulled = false; }); this.cena.add(g); return { ...b, g }; }); }

  // v: { cam (km, em relação ao astro da nave), q (quatérnio da câmera), fov, mapa, dentro, eva }
  desenha(m, v, dt) {
    this.tempo += dt; const n = m.n, a = n.astro, t = m.t, cam = v.cam, C = this.cam, px = 2 * Math.tan(v.fov * Math.PI / 360) / innerHeight; C.fov = v.fov; C.near = v.mapa ? 1 : 2e-5; C.updateProjectionMatrix(); C.quaternion.set(...v.q); C.position.set(0, 0, 0);
    const eixo = m.nariz; this.planetas.atualiza(a, cam, t, 0, px, v.mapa ? null : { r: n.r, tam: m.fim ? 0 : 0.0125, eixo, gente: v.eva && { r: praFora(base(a, t), esc(v.eva.d, a.R + v.eva.h + 0.00092)), eixo: praFora(base(a, t), v.eva.d) } });
    // Quanto do Sol aparece, e que cor ele tem, passando pelo ar.
    const s = sub(entre(a, ASTRO.sol, t).r, cam), u = uni(s); let vis = 1, tinta = [1, 0.92, 0.8], dia = 0, L = [1, 1, 1];
    for (const id in this.planetas.corpos) { const k = this.planetas.corpos[id]; if (k.ang < 2 || mod(s) < k.D) continue; const c = dot(k.p, u); if (c <= 0) continue; const b = mod(sub(k.p, esc(u, c))); vis = Math.min(vis, suave(k.a.R * 0.999 - c * 0.0046, k.a.R + c * 0.0046, b)); }
    const U = this.planetas.corpos[a.id]?.u, R = mod(cam), alt = R - a.R;
    if (U?.uRa.value && alt < (U.uRa.value - 1) * a.R) { const up = uni(cam), c = dot(up, u), h = Math.max(0, alt), ch = (X) => { const k = Math.sqrt(1.5708 * X); if (c >= 0) return k / ((k - 1) * c + 1); const q = Math.sqrt(1 - c * c), X0 = X * q; return 2 * Math.sqrt(1.5708 * X0) * Math.exp(Math.min(50, X - X0)) - k / ((k - 1) * -c + 1); }, HR = U.uHR.value * a.R, HM = U.uHM.value * a.R, oR = U.uHR.value * Math.exp(-h / HR) * ch(R / HR), oM = U.uHM.value * Math.exp(-h / HM) * ch(R / HM); L = ['x', 'y', 'z'].map((e) => Math.exp(-Math.min(60, U.uBR.value[e] * oR + U.uBM.value[e] * 1.1 * oM))); const be = (U.uBR.value.y * U.uHR.value * Math.exp(-h / HR) + U.uBM.value.y * U.uHM.value * Math.exp(-h / HM)); dia = suave(-0.16, 0.08, c) * limita(be * 9, 0, 1); tinta = tinta.map((x, i) => x * L[i]); }
    this.dia = dia; this.sombra = vis; const som = vis;
    this.ceu.atualiza(a, cam, t, this.px, v.mapa ? 0 : dia, v.mapa ? 1 : vis, this.planetas, v.mapa ? [1, 0.92, 0.8] : tinta); this.luz.position.set(...u); { const k = this.planetas.corpos[a.id]?.u; SOMBRA.uSl.value.set(...u); if (k) { SOMBRA.uNv.value.copy(k.uNave.value); SOMBRA.uNe.value.copy(k.uNaveEixo.value); } } this.luz.intensity = 3.4 * som * (U ? U.uLuz.value / 3.1 : 1); this.luz.color.setRGB(...L.map((x) => x || 1e-4));
    const up = uni(cam), baixo = limita(a.R / R, 0, 1) ** 2, lado = limita(dot(up, u) * 0.7 + 0.3, 0, 1); const K = a.tipo === 'estrela' ? [0, 0, 0] : ({ terra: [60, 90, 130], marte: [170, 100, 60], venus: [200, 150, 90], tita: [180, 120, 50], jupiter: [200, 170, 140], saturno: [220, 200, 150], urano: [150, 200, 210], netuno: [80, 120, 190] }[a.id] || [140, 136, 130]); this.amb.position.set(...up); this.amb.groundColor.setRGB(...K.map((x) => (x / 255) ** 2.2 * 2.4 * baixo * lado)); this.amb.color.setRGB(...(dia ? K.map((x) => (x / 255) ** 1.5 * 2 * dia) : [0.03, 0.03, 0.035])); this.amb.intensity = 1; this.cena.environmentIntensity = 0.42 + 0.25 * som;
    const p = sub(n.r, cam); this.nave.g.position.set(...p); this.nave.g.quaternion.set(...n.q); this.nave.g.visible = !v.mapa && !(v.dentro && !v.eva) && mod(p) < 60; if (m.fim && m.fim !== '') this.nave.g.visible = false; const vr = m.velChao, qi = [-n.q[0], -n.q[1], -n.q[2], n.q[3]];
    this.nave.estado({ empuxo: m.empuxo, jatos: m.jatos, tempo: this.tempo, calor: m.calor, vacuo: 1 - limita(m.densidade(a, m.altMar) * 8, 0, 1), pernas: m.altChao < 6 && a.tipo === 'rochoso' || n.pouso, asas: !(a.ar && m.altMar < a.topoAr * 0.9) && m.empuxo < 0.01, vento: qRot(qi, uni(vr)) });
    const B = base(a, t); for (const i of this.itens) { i.g.visible = i.astro === a.id && !v.mapa; if (!i.g.visible) continue; if (i.h === undefined) { const ld = i.lado ? uni(soma(i.d, esc(uni(cruz([0, 1, 0], i.d)), i.lado / a.R))) : i.d; i.dd = ld; i.h = altura(a, ld); } this.poe(i.g, a, B, i.dd, i.h, cam, 0.6); i.g.visible = i.g.position.length() < 40; }
    for (const b of this.band || []) { b.g.visible = b.astro === a.id && !v.mapa; if (b.g.visible) { b.h ??= altura(a, b.d); this.poe(b.g, a, B, b.d, b.h, cam, b.giro || 0); b.g.visible = b.g.position.length() < 10; } }
    this.astro.g.visible = !!v.eva && !v.mapa; if (v.eva) { this.poe(this.astro.g, a, B, v.eva.d, v.eva.h, cam, v.eva.giro, v.eva.frente); this.astro.anda(v.eva.passo, v.eva.vel, v.eva.ar); const c = this.astro.g.position, K = cor(a, v.eva.d, v.eva.h); if (a.id === 'terra') K.splice(0, 3, 105, 82, 58); this.astro.po?.setRGB(K[0] / 255, K[1] / 255, K[2] / 255, T.SRGBColorSpace); this.luz.target.position.copy(c).addScaledVector(this.amb.position, 0.0009); this.luz.position.copy(this.luz.target.position).addScaledVector(new T.Vector3(...u), 0.015); this.luz.shadow.needsUpdate = true; this.luz.shadow.intensity = 1; this.planetas.membros(a.id, this.astro); } else { this.luz.target.position.set(0, 0, 0); this.luz.shadow.intensity = 0; this.planetas.membros(a.id, null); }
    if (!v.mapa) { const d = v.eva ? v.eva.d : m.dirCorpo(); const base_ = this.itens.find((i) => i.lado === 0 && i.astro === a.id); this.perto.quadro(a, d, B, cam, { alt: v.eva ? 0 : m.altChao, eva: v.eva ? v.eva.longe || 0.0058 : 0, pouso: m.n.pouso?.d, piso: base_ && ((x) => mod(sub(x, base_.d)) * a.R < 0.0245) }); this.atualizaPoeira(Math.min(dt, 0.05), m, B, cam, u); } else { this.perto.quadro(a, [0, 1, 0], B, cam, { mapa: true }); this.pon.visible = false; }
    this.atualizaLinhas(v.mapa, m, cam, t); this.final.uniforms.uExp.value = v.exp || 1; this.pinta();
  }
  poe(g, a, B, d, h, cam, giro = 0, frente) { const p = sub(praFora(B, esc(d, a.R + h)), cam), y = praFora(B, d); let z = frente ? praFora(B, frente) : uni(plano(B.Y, y)); z = uni(plano(z, y)); const x = cruz(y, z), q = qMul(qBase(x, y, z), [0, Math.sin(giro / 2), 0, Math.cos(giro / 2)]); g.position.set(...p); g.quaternion.set(...q); }
  // Posição na tela de um ponto dado em relação à câmera; null se estiver atrás.
  tela(p) { const v = new T.Vector3(...p).applyQuaternion(this.cam.quaternion.clone().invert()); if (v.z >= 0) return null; const f = 1 / Math.tan(this.cam.fov * Math.PI / 360); return [(v.x / -v.z * f / this.cam.aspect * 0.5 + 0.5) * innerWidth, (0.5 - v.y / -v.z * f * 0.5) * innerHeight]; }
}
