// O mundo simulado: a nave, a gravidade, o ar, o chão e a passagem do tempo.
// Não desenha nada: roda igual no navegador e nos testes.
import { ASTRO, rel, base, praFora, praDentro, girando, propaga, orbita, deLatLon, UA } from './astros.js';
import { soma, sub, esc, maisK, dot, mod, uni, limita, plano, cruz, qMul, qConj, qUni, qEixo, qRot, qEntre } from './vetor.js';

export const NAVE = {
  seca: 42000, tanque: 78000,      // kg
  ve: 140,                          // km/s, velocidade do escape do motor de fusão (hipotético)
  aMax: 0.04, aExtra: 0.11,         // km/s²: limite normal (4 g) e sobrecarga (11 g)
  rcs: 0.0006,                      // km/s², jatos pequenos de manobra
  pe: 0.0125,                       // km, do centro até o pé do trem de pouso
  cda: 60,                          // m², área de arrasto
  tMax: 2600,                       // K que o casco aguenta
};
export const G0 = 0.00980665;

export class Mundo {
  constructor({ t, altura, seguro = false } = {}) {
    this.t = t; this.altura = altura || (() => 0); this.livre = seguro; this.eventos = [];
    this.n = { astro: ASTRO.terra, r: [0, 0, 0], v: [0, 0, 0], q: [0, 0, 0, 1], w: [0, 0, 0], comb: NAVE.tanque, casco: 1, tCasco: 290 };
    this.acel = 0; this.sobrecarga = false; this.giroCmd = [0, 0, 0]; this.trans = [0, 0, 0];
    this.sas = true; this.modo = ''; this.alvo = null; this.piloto = null;
    this.warp = 1; this.warpAuto = true; this.g = [0, 0, 0]; this.ga = 0; this.empuxo = 0; this.jatos = 0; this.calor = 0; this.rhoV = 0;
    this.pousaEm(ASTRO.terra, deLatLon(-2.373, -44.396));
  }
  avisa(tipo, d = {}) { this.eventos.push({ tipo, ...d }); }

  pousaEm(a, d) {
    const n = this.n;
    n.astro = a; n.w = [0, 0, 0]; n.casco = Math.max(n.casco, 0.01);
    n.pouso = { d: uni(d), h: this.altura(a, uni(d)), q: qEntre([0, 1, 0], uni(d)) };
    this.acel = 0; this.segue();
  }
  // Mantém a nave pousada girando junto com o chão.
  segue() {
    const n = this.n, B = base(n.astro, this.t), p = n.pouso;
    n.r = praFora(B, esc(p.d, n.astro.R + p.h + NAVE.pe));
    n.v = girando(n.astro, B, n.r);
    const k = qBaseDe(B); n.q = qUni(qMul(k, p.q));
  }
  get massa() { return NAVE.seca + this.n.comb; }
  get deltaV() { return NAVE.ve * Math.log(this.massa / NAVE.seca); }
  get nariz() { return qRot(this.n.q, [0, 1, 0]); }
  get B() { return base(this.n.astro, this.t); }
  dirCorpo(r = this.n.r) { return praDentro(this.B, uni(r)); }
  get altChao() { const n = this.n; return n.pouso ? 0 : mod(n.r) - n.astro.R - (n.astro.tipo === 'rochoso' ? this.altura(n.astro, this.dirCorpo()) : 0) - NAVE.pe; }
  get altMar() { return mod(this.n.r) - this.n.astro.R; }
  get velChao() { const n = this.n; return sub(n.v, girando(n.astro, this.B, n.r)); }
  get orb() { return orbita(this.n.r, this.n.v, this.n.astro.mu); }

  densidade(a, h) { return a.ar && h < a.topoAr ? a.ar.rho * Math.exp(-Math.max(h, -a.ar.H * 4) / a.ar.H) : 0; }

  // Troca o astro que manda na gravidade, sem mudar posição nem velocidade reais.
  troca(novo) {
    const n = this.n, velho = n.astro;
    if (novo === velho.pai) { const e = rel(velho, this.t); n.r = soma(n.r, e.r); n.v = soma(n.v, e.v); }
    else { const e = rel(novo, this.t); n.r = sub(n.r, e.r); n.v = sub(n.v, e.v); }
    n.astro = novo; this.avisa('influencia', { astro: novo, antes: velho });
  }
  vigiaInfluencia() {
    const n = this.n, a = n.astro, R = mod(n.r);
    if (R > a.soi * 1.0005) return this.troca(a.pai);
    for (const f of a.filhos) if (mod(sub(n.r, rel(f, this.t).r)) < f.soi) return this.troca(f);
  }
  // Maior passo sem risco de pular uma fronteira.
  passoSeguro() {
    const n = this.n, a = n.astro, R = mod(n.r), o = this.orb; let V = mod(n.v), h = Infinity;
    const vp = Math.max(V, Math.sqrt(Math.max(0, V * V + 2 * a.mu * (1 / Math.max(o.rp, a.R) - 1 / R))));
    if (o.ra > a.soi) h = Math.min(h, Math.max((a.soi - R) / V * 0.6, a.soi * 0.004 / V));
    for (const f of a.filhos) {
      if (o.rp > f.aKm * (1 + f.orb.e) + f.soi || o.ra < f.aKm * (1 - f.orb.e) - f.soi) continue;
      const e = rel(f, this.t), d = mod(sub(n.r, e.r)) - f.soi;
      const vf = Math.min(vp, V * 1.5 + 5) + mod(e.v);
      h = Math.min(h, Math.max(d / vf * 0.8, f.soi * 0.02 / vf));
    }
    const chao = a.R + Math.max(a.topoAr, 25);
    if (o.rp < chao) h = Math.min(h, Math.max((R - chao) / vp * 0.8, 0.1));
    if (!a.pai) h = Math.min(h, Math.max(R / vp * 0.3, 10));
    return h;
  }

  avanca(dt) {
    let resta = dt, k = 0;
    const n = this.n;
    while (resta > 1e-9 && k++ < 500 && !this.fim) {
      const cmd = this.piloto?.ativo ? this.piloto.comanda() : null;
      if (this.fim) break;
      if (n.pouso) {
        const quer = cmd ? cmd.a && dot(cmd.a, uni(n.r)) > 0 : this.acel > 0;
        if (!quer) {
          this.empuxo = 0; this.jatos = 0; this.calor = 0; this.rhoV = 0;
          const h = cmd?.ate ? limita(cmd.ate - this.t, 1e-3, resta) : resta;
          this.t += h; resta -= h; this.segue();
          this.g = esc(uni(n.r), n.astro.g0 / G0); this.ga = n.astro.g0 / G0;
          n.comb = Math.min(NAVE.tanque, n.comb + NAVE.tanque * h / 1800);
          n.tCasco += (290 - n.tCasco) * Math.min(1, h / 60);
          continue;
        }
        n.pouso = null; this.avisa('decolou', { astro: n.astro }); this.saiu = this.t;
      }
      const alt = this.altMar, noAr = n.astro.ar && alt < n.astro.topoAr;
      const perto = noAr || (n.astro.tipo === 'rochoso' && alt < 25);
      const manual = !cmd && (this.acel > 0 || this.trans.some(Boolean));
      if ((cmd && cmd.a) || manual || perto) {
        const h = Math.min(resta, this.altChao < 0.3 ? 0.025 : 0.1);
        this.passo(h, cmd); resta -= h;
      } else {
        this.empuxo = 0; this.jatos = 0; this.calor = 0; this.rhoV = 0; this.g = [0, 0, 0]; this.ga = 0;
        let h = Math.min(resta, this.passoSeguro());
        if (cmd?.ate) h = Math.min(h, Math.max(cmd.ate - this.t, 1e-3));
        this.gira(h, cmd?.mira);
        const e = propaga(n.r, n.v, n.astro.mu, h);
        n.r = e.r; n.v = e.v; this.t += h; resta -= h;
        n.tCasco += (290 - n.tCasco) * Math.min(1, h / 120);
      }
      this.vigiaInfluencia();
      if (!n.astro.pai) {
        const teq = 278.5 * Math.sqrt(UA / mod(n.r));
        n.tCasco = Math.max(n.tCasco, teq);
        if (teq > 1500) this.dano(1, 'sol');
      }
    }
    return dt - resta;
  }

  alvoDoModo() {
    const n = this.n, v = this.altMar < 60 && n.astro.pai ? this.velChao : n.v, o = this.orb;
    switch (this.modo) {
      case 'pro': return uni(v);
      case 'retro': return uni(esc(v, -1));
      case 'normal': return o.n;
      case 'antinormal': return esc(o.n, -1);
      case 'fora': return uni(n.r);
      case 'dentro': return uni(esc(n.r, -1));
      default: return null;
    }
  }
  gira(h, mira) {
    const n = this.n, alvo = mira || this.alvoDoModo();
    if (alvo) {
      const nz = this.nariz, c = limita(dot(nz, alvo), -1, 1), ang = Math.acos(c), max = 0.55 * h;
      if (ang > 1e-6) {
        const e = c < -0.9999 ? qRot(n.q, [1, 0, 0]) : uni(cruz(nz, alvo));
        n.q = qUni(qMul(qEixo(e, Math.min(ang, max)), n.q));
      }
      n.w = [0, 0, 0]; return;
    }
    const c = this.giroCmd;
    for (let i = 0; i < 3; i++) {
      if (c[i]) n.w[i] = limita(n.w[i] + c[i] * 0.9 * h, -0.8, 0.8);
      else if (this.sas) n.w[i] *= Math.exp(-3 * Math.min(h, 10));
    }
    const m = mod(n.w);
    if (m > 1e-7) n.q = qUni(qMul(n.q, qEixo(esc(n.w, 1 / m), (m * h) % (2 * Math.PI))));
  }

  passo(h, cmd) {
    const n = this.n, a = n.astro;
    this.gira(h, cmd?.mira || (cmd?.a && mod(cmd.a) > NAVE.rcs * 1.5 ? uni(cmd.a) : null));
    const nz = this.nariz, teto = this.sobrecarga && !cmd ? NAVE.aExtra : NAVE.aMax;
    let F = 0, jato = [0, 0, 0];
    if (cmd) {
      if (cmd.a) {
        const p = dot(cmd.a, nz), m = mod(cmd.a);
        if (m > NAVE.rcs && p > 0.9 * m) F = Math.min(p, teto);
        const s = sub(cmd.a, esc(nz, F)), ms = mod(s);
        jato = ms > NAVE.rcs ? esc(s, NAVE.rcs / ms) : s;
      }
    } else {
      F = this.acel * teto;
      if (this.trans.some(Boolean)) jato = esc(qRot(n.q, this.trans), NAVE.rcs);
    }
    if (n.comb <= 0 && !this.livre) { if (F > 0) this.avisa('seco'); F = 0; }
    if (F > 0 && !this.livre) n.comb = Math.max(0, n.comb - this.massa * (1 - Math.exp(-F * h / NAVE.ve)));
    this.empuxo = F / teto; this.jatos = mod(jato) / NAVE.rcs;

    const ar = (r, v) => {
      if (!a.ar) return [0, 0, 0];
      const rho = this.densidade(a, mod(r) - a.R); if (!rho) return [0, 0, 0];
      const vr = sub(v, girando(a, this._B, r)), m = mod(vr);
      // O arrasto nunca para a nave mais do que a parada total dentro do passo.
      return esc(vr, -Math.min(0.5 * rho * m * 1000 * NAVE.cda / this.massa, 0.8 / h));
    };
    this._B = this.B;
    const propria = soma(esc(nz, F), jato);
    const f = (r, v) => { const R = mod(r); return soma(maisK(propria, r, -a.mu / (R * R * R)), ar(r, v)); };
    const a1 = f(n.r, n.v), rm = maisK(n.r, n.v, h / 2), vm = maisK(n.v, a1, h / 2), a2 = f(rm, vm);
    const arr = ar(rm, vm);
    n.r = maisK(n.r, vm, h); n.v = maisK(n.v, a2, h); this.t += h;
    const gp = esc(soma(propria, arr), 1 / G0); this.g = gp; this.ga = mod(gp);

    const alt = this.altMar, rho = this.densidade(a, alt), vr = mod(this.velChao) * 1000;
    const q = 1.74e-4 * Math.sqrt(rho / 3) * vr ** 3, T = Math.max(290, (q / (0.85 * 5.67e-8)) ** 0.25);
    n.tCasco += (T - n.tCasco) * Math.min(1, h / 3); this.calor = limita((n.tCasco - 900) / 1700, 0, 1);
    this.rhoV = 0.5 * rho * vr * vr;
    if (n.tCasco > NAVE.tMax) this.dano(h * (n.tCasco - NAVE.tMax) / 4000, 'calor');
    if (a.tipo === 'gasoso' && alt < -1.6 * a.ar.H) this.dano(h * 0.15, 'pressao');
    if (a.tipo === 'estrela') { if (alt < 0) this.dano(1, 'sol'); return; }
    if (a.tipo !== 'rochoso') return;
    const ch = this.altChao;
    if (ch <= 0 && !(this.saiu && this.t - this.saiu < 0.3)) this.toca(ch, cmd);
  }

  toca(ch) {
    const n = this.n, u = uni(n.r), v = this.velChao, vz = dot(v, u), vh = mod(plano(v, u)), incl = Math.acos(limita(dot(this.nariz, u), -1, 1)) * 57.3;
    if (vz > 0 && this.empuxo > 0) { n.r = maisK(n.r, u, -ch); return; }
    const bate = Math.max(-vz * 1000 / 12, vh * 1000 / 8, incl / 30);
    this.ultimoToque = { vz: -vz * 1000, vh: vh * 1000, incl };
    if (bate > 1) { this.dano(1, 'queda', { vz: -vz * 1000, vh: vh * 1000, incl }); return; }
    if (bate > 0.5) this.dano((bate - 0.5) * 0.4, 'impacto');
    const d = this.dirCorpo(), az = n.q;
    this.pousaEm(n.astro, d);
    // Guarda a rotação em torno do próprio eixo.
    const k = qBaseDe(this.B), f = qRot(az, [0, 0, 1]), fl = uni(plano(f, uni(n.r))), atual = qRot(n.q, [0, 0, 1]);
    n.pouso.q = qUni(qMul(qConj(k), qMul(qEntre(atual, fl), n.q))); this.segue();
    this.gToque = Math.max(1, -vz * 1000 / 2.5);
    this.avisa('pousou', { astro: n.astro, d, ...this.ultimoToque });
  }
  dano(x, motivo, d = {}) {
    if (this.fim) return;
    this.n.casco -= x;
    if (this.n.casco <= 0) { this.n.casco = 0; this.fim = motivo; this.acel = 0; this.avisa('perda', { motivo, astro: this.n.astro, ...d }); }
  }

  // Quanto o tempo pode correr agora.
  get warpMax() {
    const n = this.n; if (n.pouso && !(this.piloto?.ativo && this.piloto.ultimo?.a)) return 1e7;
    const perto = (n.astro.ar && this.altMar < n.astro.topoAr) || (n.astro.tipo === 'rochoso' && this.altMar < 25);
    const c = this.piloto?.ativo ? this.piloto.ultimo : null;
    if (c?.a || (!c && (this.acel > 0))) return perto ? 10 : 50;
    if (perto) return this.altChao < 1 ? 4 : n.pouso ? 1e7 : 50;
    return 1e8;
  }
  quadro(dtReal) {
    let w = this.warp;
    const c = this.piloto?.ativo ? this.piloto.ultimo : null;
    if (c && this.warpAuto) {
      w = c.a ? c.ritmo || 4 : limita((c.resta || 1) / 1.3, 1, 1e8);
      w = Math.min(w, (this.warpReal || 1) * (1 + dtReal * 4));
    }
    w = Math.min(w, this.warpMax); this.warpReal = Math.max(1, w);
    return this.avanca(dtReal * this.warpReal);
  }

  salva() {
    const n = this.n;
    return { t: this.t, astro: n.astro.id, r: n.r, v: n.v, q: n.q, comb: n.comb, casco: n.casco, pouso: n.pouso || null, alvo: this.alvo?.id || null, livre: this.livre };
  }
  carrega(s) {
    Object.assign(this.n, { astro: ASTRO[s.astro], r: s.r, v: s.v, q: s.q, comb: s.comb, casco: s.casco, pouso: s.pouso, w: [0, 0, 0], tCasco: 290 });
    this.t = s.t; this.alvo = s.alvo ? ASTRO[s.alvo] : null; this.livre = s.livre; this.fim = null; this.acel = 0; this.saiu = 0;
    this.warp = this.warpReal = 1; this.piloto?.para(); this.g = [0, 0, 0]; this.ga = 0; this.modo = '';
    if (this.n.pouso) this.segue();
  }
}
import { qBase } from './vetor.js';
const qBaseDe = (B) => qBase(B.X, B.Y, B.Z);
