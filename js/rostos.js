// Retratos ao vivo: os quatro bustos 3D e a gata em uma tela pequena, um por vez para pesar pouco.
import * as T from '../lib/three.module.js';
import { carregaPessoa } from './gente.js';
import { carregaGata } from './gata.js';
import { PESSOAS } from './tripulacao.js';
export class Rostos {
  constructor(tela) {
    this.t = tela; const r = this.r = new T.WebGLRenderer({ canvas: tela, antialias: true, preserveDrawingBuffer: true }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.setScissorTest(true); r.autoClear = true; r.debug.checkShaderErrors = location.hostname === 'localhost';
    const s = this.s = new T.Scene(); s.background = new T.Color('#2b232b'); s.add(new T.HemisphereLight('#ffe9e0', '#5a4c58', 1.7)); const a = new T.DirectionalLight('#fff3e6', 2.6), b = new T.DirectionalLight('#ffb3c4', 0.9); a.position.set(-0.8, 0.7, 1.8); b.position.set(1.4, 0.5, -1); s.add(a, b);
    this.c = new T.PerspectiveCamera(17, 1, 0.05, 10); this.g = []; this.k = 0; this.tam(); const entra = async (o) => { o.visible = false; s.add(o); await r.compileAsync(o, this.c, s); }; const todos = PESSOAS.map((p, i) => carregaPessoa(p.id).then(async (x) => { await entra(x.grupo); this.g[i] = x; }).catch((e) => console.error(p.id, e)));
    todos.push(carregaGata().then(async (x) => { await entra(x.g); this.gata = x; }).catch((e) => console.error('pantera', e)));
    // Aparecem todos juntos, não um de cada vez.
    Promise.all(todos).then(() => setTimeout(() => tela.classList.add('pronto'), 250));
  }
  tam() { const e = this.t.clientWidth || 348, h = this.t.clientHeight || 112; if (e === this.w && h === this.h) return; this.w = e; this.h = h; this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); this.r.setSize(e, h, false); }
  quadro(trip, t) {
    this.tam(); const i = this.k++ % 5; if (i === 4) return this.bicho(trip, t); const x = this.g[i]; if (!x) return; const e = trip.cara(i, t); for (const n of x.expr) x.poe(n, e[n] || 0); x.tinge(e.verde, e.palido); x.solto.value += (e.flutua - x.solto.value) * 0.12; x.tempo.value = t;
    const g = x.grupo; g.visible = true; g.rotation.set(e.cai * 0.35 + Math.sin(t * 0.6 + i) * 0.015, Math.sin(t * 0.33 + i * 2) * 0.13 * (1 - e.cai), e.cai * 0.3); g.position.set(Math.sin(t * 61) * 0.002 * e.treme, Math.sin(t * 47) * 0.003 * e.treme - 0.02 * e.cai + e.flutua * Math.sin(t * 0.8 + i) * 0.006, 0);
    this.c.fov = 17; this.c.position.set(0, -0.1, 1.2); this.c.lookAt(0, -0.125, 0); this.foto(i); g.visible = false;
  }
  // A Pantera: sentada no peso, girando sem ele.
  bicho(trip, t) {
    if (!this.gata) return; const e = trip.gata, g = this.gata.g, v = e.voa; this.gata.pose({ voa: v, peso: e.peso, t }); g.visible = true; g.scale.setScalar(1); g.rotation.set(v * Math.sin(t * 0.31) * 0.9, 0.35 + v * Math.sin(t * 0.37) * 1.1 - e.peso * 0.3, v * Math.sin(t * 0.23) * 1.6, 'YXZ');
    g.position.set(0, 0, 0); g.updateMatrixWorld(true); const c = new T.Vector3(0, 0.3 - 0.11 * e.peso, 0.2).lerp(new T.Vector3(0, 0.23, -0.03), v).applyQuaternion(g.quaternion); g.position.set(-c.x + Math.sin(t * 61) * 0.002 * e.peso, -c.y, -c.z);
    this.c.fov = 17 + 17 * v; this.c.position.set(0, 0.02, 1.05); this.c.lookAt(0, 0, 0); this.foto(4); g.visible = false;
  }
  foto(i) {
    const em = this.h > this.w, n = 5, vao = 4, w = em ? this.w : (this.w - vao * (n - 1)) / n, h = em ? (this.h - vao * (n - 1)) / n : this.h, X = em ? 0 : i * (w + vao), Y = em ? this.h - (i + 1) * h - i * vao : 0; this.c.aspect = w / h; this.c.updateProjectionMatrix(); this.r.setViewport(X, Y, w, h); this.r.setScissor(X, Y, w, h); this.r.render(this.s, this.c);
  }
}
