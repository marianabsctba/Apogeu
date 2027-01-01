// Piloto automático e computador de navegação. Cada fase devolve um comando:
//   a: aceleração pedida ao motor (km/s²), sem contar a gravidade
//   mira: para onde apontar; ate: próximo instante em que precisa pensar de novo
//   resta: segundos até a próxima ação (usado para acelerar o tempo sozinho)
import { rel, abs, entre, base, praFora, praDentro, girando, propaga, orbita, lambert, paraSaida, DIA, deLatLon, paraLatLon } from './astros.js';
import { soma, sub, esc, maisK, dot, cruz, mod, uni, plano, limita } from './vetor.js';
import { NAVE } from './mundo.js';

const A = NAVE.aMax;
const contem = (a, b) => { for (let x = b; x; x = x.pai) if (x === a) return true; return false; };
const filhoRumo = (p, alvo) => { let x = alvo; while (x && x.pai !== p) x = x.pai; return x; };
const vCirc = (a, r) => Math.sqrt(a.mu / r);

export class Piloto {
  constructor(m) { this.m = m; m.piloto = this; this.t = null; this.ultimo = null; }
  get ativo() { return !!this.t; }
  para() { this.t = null; this.ultimo = null; this.m.giroCmd = [0, 0, 0]; }
  get fase() { return this.t ? this.t.fase : ''; }
  get nome() { return this.t?.tipo || ''; }

  inicia(tipo, op = {}) {
    const m = this.m; this.ultimo = null; m.acel = 0; m.trans = [0, 0, 0]; m.modo = ''; m.warpReal = 1;
    this.t = { tipo, fase: 'decide', ...op };
  }
  orbitar() { this.inicia('orbitar'); }
  circular() { this.inicia('circular', { fase: 'circula', rAlvo: mod(this.m.n.r) }); }
  viajar(alvo, plano) { this.inicia('viajar', { alvo, tPartida: plano?.tPartida || 0, tChegada: plano?.tChegada || 0 }); }
  pousar(local) { this.inicia('pousar', { local: local || null, alvo: this.m.n.astro }); }
  fim(ok = true) { const t = this.t; this.para(); this.m.avisa('piloto', { feito: t.tipo, ok, alvo: t.alvo }); return { ate: this.m.t + 0.1, resta: 0.1 }; }

  comanda() {
    for (let k = 0; k < 6 && this.t; k++) {
      const c = this['f_' + this.t.fase](this.t, this.m.n);
      if (c) { this.ultimo = this.t ? c : null; return c; }
    }
    return { ate: this.m.t + 0.1, resta: 0.1 };
  }
  // Queima até a velocidade ficar igual à desejada. Devolve null quando termina.
  queima(vgo, folga = 0.0004) {
    const d = mod(vgo); if (d < folga) return null;
    // Aponta antes de ligar o motor.
    return { a: esc(vgo, Math.min(A, d / 0.4) / d), resta: d / A, vgo: d, ritmo: d / A > 120 ? 20 : d / A > 20 ? 10 : 4 };
  }
  espera(ate, mira) { return { ate, resta: ate - this.m.t, mira }; }

  // ---------- decidir o próximo trecho ----------
  f_decide(t, n) {
    const m = this.m, a = n.astro, rp = a.R + a.estac;
    if (t.tipo === 'viajar' && a === t.alvo && !n.pouso) { t.fase = 'mira'; t.nh = null; return null; }
    if (t.tipo === 'pousar' && !n.pouso) {
      const o = m.orb;
      if (o.e < 0.1 && o.ra < a.R + a.estac * 3 && o.rp > a.R + a.entrada * 1.02) { t.fase = 'escolheDescida'; return null; }
      if (mod(n.r) < rp * 0.98) { t.fase = 'subir'; return null; }
      t.fase = 'mira'; t.nh = null; return null;
    }
    if (n.pouso || mod(n.r) < a.R + Math.max(a.topoAr, a.entrada)) {
      if (n.pouso && t.tipo === 'viajar' && t.tPartida - m.t > 7200) return this.espera(t.tPartida - 3600);
      t.fase = 'subir'; t.ini = null; return null;
    }
    if (t.tipo === 'orbitar') { t.fase = 'mira'; t.nh = null; return null; }
    if (t.tPartida && m.t < t.tPartida) { return this.espera(t.tPartida); }
    return this.trecho(t, n);
  }

  trecho(t, n) {
    const m = this.m, a = n.astro;
    if (contem(a, t.alvo)) {
      const c = filhoRumo(a, t.alvo), ok = a === t.nivel && t.tChegada > m.t + 600;
      const e = this.melhorLambert(a, c, ok ? t.tChegada : 0);
      if (!e) return this.fim(false);
      Object.assign(t, { c, tq: m.t + e.espera, tc: m.t + e.espera + e.tof, sentido: e.dir, modoQ: 'lambert', fase: 'ateQueima' });
      return null;
    }
    // Precisa sair deste astro: acha a velocidade que deve sobrar lá fora.
    const pai = a.pai, e = rel(a, m.t); let vinf;
    if (pai === t.alvo) {
      const R = mod(e.r), rp = pai.R + pai.estac, h = uni(cruz(e.r, e.v));
      vinf = sub(esc(uni(cruz(h, e.r)), Math.sqrt(2 * pai.mu * rp / (R * (R + rp)))), e.v);
    } else if (contem(pai, t.alvo)) {
      const c = filhoRumo(pai, t.alvo);
      t.nivel = pai;
      if (!(t.tChegada > m.t + 600)) t.tChegada = m.t + this.melhorTempo(pai, a, c);
      const L = melhorSentido(e.r, entre(pai, c, t.tChegada).r, t.tChegada - m.t, pai.mu, e.v);
      if (!L) return this.fim(false);
      vinf = sub(L.v1, e.v);
    } else vinf = esc(uni(e.v), 0.35 * mod(e.v));
    const min = 0.15 * Math.sqrt(2 * a.mu / (a.R + a.estac));
    if (mod(vinf) < min) vinf = esc(uni(vinf), min);
    t.vinf = vinf; t.modoQ = 'saida';
    const o = m.orb, per = o.e < 1 ? Math.min(o.per, 3e6) : 0, N = per ? 160 : 1; let melhor = null;
    for (let k = 0; k < N; k++) {
      const h = per * k / N, s = h ? propaga(n.r, n.v, a.mu, h) : n, vq = paraSaida(s.r, vinf, a.mu);
      const q = orbita(s.r, vq, a.mu);
      if (dot(s.r, vq) < 0 && (q.rp < a.R + Math.max(a.topoAr, a.entrada) || dot(s.r, vq) < -0.1 * mod(s.r) * mod(vq))) continue;
      const dv = mod(sub(vq, s.v)); if (!melhor || dv < melhor.dv) melhor = { h, dv };
    }
    if (!melhor) melhor = { h: 0, dv: 1 };
    t.tq = m.t + Math.max(0, melhor.h - melhor.dv / A / 2); t.fase = 'ateQueima';
    return null;
  }
  melhorLambert(a, c, tc) {
    const m = this.m, n = m.n, o = m.orb, R = mod(n.r), per = o.e < 1 ? Math.min(o.per, 4e6) : 0;
    const fora = R > c.aKm * 3, N = per && !fora && !tc ? 36 : 1, lista = [];
    const ref = Math.PI * Math.sqrt(((R + c.aKm) / 2) ** 3 / a.mu);
    for (let k = 0; k < N; k++) {
      const h = per * k / N, s = h ? propaga(n.r, n.v, a.mu, h) : n;
      for (let j = 0; j < (tc ? 1 : 26); j++) {
        const tof = tc ? tc - m.t : ref * 0.12 * (12 ** (j / 25));
        const e = rel(c, m.t + h + tof);
        for (const d of [o.n, esc(o.n, -1)]) {
          const L = lambert(s.r, e.r, tof, a.mu, d); if (!L) continue;
          // Perto de meia-volta o plano da viagem fica indefinido: melhor evitar.
          if (Math.abs(L.dth - Math.PI) < 0.2 && !tc) continue;
          if (R < a.R * 1.5 && dot(s.r, L.v1) < -0.03 * R * mod(L.v1)) continue;
          const d1 = mod(sub(L.v1, s.v)), vi = mod(sub(L.v2, e.v));
          const rp = c.R + c.estac, d2 = Math.sqrt(vi * vi + 2 * c.mu / rp) - vCirc(c, rp);
          lista.push({ espera: h, tof, dir: d, v1: L.v1, r: s.r, dv: d1 + d2, nota: d1 + d2 + 0.6 * tof / ref * Math.min(1, vCirc(a, c.aKm)) * 0.3, d1 });
        }
      }
    }
    lista.sort((x, y) => x.nota - y.nota);
    for (const e of lista) if (livreDeBater(a, e.r, e.v1, e.tof)) { e.espera = Math.max(0, e.espera - e.d1 / A / 2); return e; }
    return lista[0] || null;
  }
  melhorTempo(p, a, c) {
    const t = this.m.t, ref = Math.PI * Math.sqrt(((a.aKm + c.aKm) / 2) ** 3 / p.mu); let m = null;
    for (let j = 0; j < 40; j++) {
      const tof = ref * 0.15 * 8 ** (j / 39), e = rel(a, t), f = rel(c, t + tof), L = melhorSentido(e.r, f.r, tof, p.mu, e.v);
      if (!L || !livreDeBater(p, e.r, L.v1, tof)) continue;
      const nota = mod(sub(L.v1, e.v)) + mod(sub(L.v2, f.v)) + tof / ref; if (!m || nota < m.nota) m = { nota, tof };
    }
    return m ? m.tof : ref;
  }
  f_ateQueima(t, n) {
    const m = this.m;
    if (m.t >= t.tq - 1e-3) { t.fase = 'queima'; t.ref = n.astro; return null; }
    const falta = t.tq - m.t;
    const s = falta < 60 ? propaga(n.r, n.v, n.astro.mu, falta) : null;
    let mira = null; if (s) { const v = this.pedida(t, s.r, t.tq); if (v) mira = uni(sub(v, s.v)); }
    return this.espera(falta > 55 ? t.tq - 50 : t.tq, mira);
  }
  pedida(t, r, quando) {
    const a = this.m.n.astro;
    if (t.modoQ === 'saida') return paraSaida(r, t.vinf, a.mu);
    const L = lambert(r, rel(t.c, t.tc).r, t.tc - quando, a.mu, t.sentido); return L && L.v1;
  }
  f_queima(t, n) {
    const m = this.m; if (n.astro !== t.ref) { t.fase = 'decide'; return null; }
    const v = this.pedida(t, n.r, m.t); if (!v) { t.fase = 'cruzeiro'; return null; }
    const c = this.queima(sub(v, n.v)); if (c) return c;
    t.fase = 'cruzeiro'; t.ref = n.astro; return null;
  }
  f_cruzeiro(t, n) {
    const m = this.m, a = n.astro;
    if (a !== t.ref) { t.fase = 'decide'; t.tPartida = 0; return null; }
    if (t.modoQ === 'saida') {
      const R = mod(n.r), V = mod(n.v), f = (a.soi - R) / V;
      return { ate: m.t + Math.max(f * 0.9, 1), resta: Math.max(f, 1), mira: uni(n.v) };
    }
    const falta = t.tc - m.t;
    if (t.c === t.alvo) {
      const e = rel(t.c, m.t), r = sub(n.r, e.r), v = sub(n.v, e.v), d = mod(r), V = mod(v), fre = V * V / (2 * 0.02) + t.c.R * 3;
      if (d < Math.max(fre * 1.3, t.c.soi * 0.9)) { t.fase = 'mira'; t.nh = null; return null; }
      const f = (d - fre * 1.3) / Math.max(V, 0.01);
      return { ate: m.t + Math.max(f * 0.4, 0.5), resta: Math.max(f, 1), mira: uni(n.v) };
    }
    if (falta < 1) { t.fase = 'decide'; return this.espera(m.t + 1); }
    return { ate: m.t + Math.max(falta * 0.5, 1), resta: Math.max(falta * 0.9, 1), mira: uni(n.v) };
  }

  // ---------- chegada: mirar ao lado do astro, frear e entrar em órbita ----------
  relAlvo(t) {
    const m = this.m, n = m.n, alvo = t.tipo === 'viajar' && !t.aqui ? t.alvo : n.astro;
    if (alvo === n.astro) return { c: alvo, r: n.r, v: n.v };
    const e = entre(n.astro, alvo, m.t); return { c: alvo, r: sub(n.r, e.r), v: sub(n.v, e.v) };
  }
  // Velocidade com o mesmo módulo, apontada para passar raspando a altitude de estacionamento.
  rumo(t, s, V2) {
    const c = s.c, rp = c.R + c.estac, R = mod(s.r), u = esc(s.r, 1 / R);
    if (!t.nh) {
      // Cada troca de plano custa caro perto do astro: perto, mantém o plano atual.
      const h = cruz(s.r, s.v), perto = R < rp * 4 && mod(h) > 0.3 * R * mod(s.v);
      const pl = c.eixo ? esc(c.eixo, Math.sign(c.giro)) : base(c, this.m.t).Y;
      t.nh = uni(plano(perto ? h : pl, u));
    }
    const nh = uni(plano(t.nh, u)), lado = cruz(nh, u), min = 2 * c.mu * rp / (R * (R + rp));
    const v2 = Math.max(V2, min * 1.0001), vp = Math.sqrt(v2 + 2 * c.mu * (1 / rp - 1 / R));
    const sen = limita(rp * vp / (R * Math.sqrt(v2)), 0, 1), V = Math.sqrt(v2);
    return soma(esc(u, -V * Math.sqrt(1 - sen * sen)), esc(lado, V * sen));
  }
  freio(s) {
    const c = s.c, rp = c.R + c.estac, R = mod(s.r), vc2 = c.mu / rp, ab = Math.max(0.006, 0.6 * (A - c.mu / (rp * rp)) );
    return vc2 * 1.02 + 2 * ab * 0.85 * Math.sqrt(Math.max(0, R * R - rp * rp)) + 2 * c.mu * (1 / R - 1 / rp);
  }
  f_mira(t, n) {
    const s = this.relAlvo(t), R = mod(s.r), rp = s.c.R + s.c.estac;
    if (R < rp * 1.06) { t.fase = 'circula'; t.rAlvo = rp; return null; }
    const V2 = dot(s.v, s.v); if (V2 > this.freio(s)) { t.fase = 'freia'; return null; }
    // De longe, um erro minúsculo de velocidade vira milhares de km na chegada.
    const folga = limita(0.02 * rp * Math.sqrt(V2) / R, 2e-6, 0.0006);
    const c = this.queima(sub(this.rumo(t, s, V2), s.v), folga); if (c) return c;
    t.fase = 'queda'; return null;
  }
  f_queda(t, n) {
    const m = this.m, s = this.relAlvo(t), R = mod(s.r), V = mod(s.v), rp = s.c.R + s.c.estac, V2 = V * V, fr = this.freio(s);
    if (V2 > fr || R < rp * 1.02) { t.fase = 'freia'; return null; }
    const o = orbita(s.r, s.v, s.c.mu);
    if (dot(s.r, s.v) < 0 && (Math.abs(o.rp - rp) > rp * 0.05) && R > rp * 1.3) { t.fase = 'mira'; return null; }
    // Estima quando o freio entra, caindo pela órbita atual.
    let lo = 0, h = Math.max(2, R / V * 0.02), k = 0;
    while (k++ < 90) {
      const q = propaga(s.r, s.v, s.c.mu, lo + h), q2 = { c: s.c, r: q.r };
      if (dot(q.v, q.v) > this.freio(q2) || mod(q.r) < rp * 1.02) { if (h < 1) break; h /= 2; } else lo += h;
    }
    return { ate: m.t + Math.max(Math.min(lo, lo * 0.7 + 1), 0.05), resta: Math.max(lo, 0.5), mira: uni(esc(s.v, -1)) };
  }
  f_freia(t, n) {
    const s = this.relAlvo(t), R = mod(s.r), rp = s.c.R + s.c.estac, V2 = dot(s.v, s.v), fr = this.freio(s);
    if (R < rp * 1.04 || (dot(s.r, s.v) > 0 && R < rp * 1.6)) { t.fase = 'circula'; t.rAlvo = rp; return null; }
    const vd = this.rumo(t, s, Math.min(V2, Math.max(fr, 0)));
    const ab = V2 > fr * 0.97 ? Math.max(0.006, 0.6 * (A - s.c.mu / (rp * rp))) : 0;
    let a = maisK(esc(sub(vd, s.v), 0.5), uni(s.v), -ab); const M = mod(a); if (M > A) a = esc(a, A / M);
    return { a, resta: 60, ritmo: V2 > fr * 0.97 && R > rp * 1.3 ? 25 : 10 };
  }
  f_circula(t, n) {
    const s = this.relAlvo(t), R = mod(s.r), u = esc(s.r, 1 / R), h = cruz(s.r, s.v);
    if (!t.nc) { t.nc = mod(h) > 1e-3 * R * mod(s.v) ? uni(h) : uni(plano([0, 1, 0], u)); if (t.nh && dot(t.nc, t.nh) < 0) t.nc = t.nh; }
    const lado = uni(cruz(plano(t.nc, u), u)), dr = (t.rAlvo - R), vc = vCirc(s.c, R);
    const vr = Math.abs(dr) < 0.04 * R ? 0 : Math.sign(dr) * Math.min(Math.sqrt(2 * 0.006 * Math.abs(dr)), 0.3 * vc + 0.05);
    const c = this.queima(sub(maisK(esc(lado, vc), u, vr), s.v), 0.0005); if (c) return c;
    if (vr) return { ate: this.m.t + 1, resta: 2 };
    t.nc = null; t.nh = null; const aqui = t.aqui; t.aqui = false;
    if (t.tipo === 'circular' || t.tipo === 'orbitar' || (t.tipo === 'viajar' && !aqui && s.c === t.alvo && n.astro === t.alvo)) return this.fim();
    t.fase = 'decide'; return null;
  }

  // ---------- subida ----------
  f_subir(t, n) {
    const m = this.m, a = n.astro, R = mod(n.r), u = esc(n.r, 1 / R), rA = a.R + a.estac, alt = m.altChao, g = a.mu / (R * R);
    if (!t.ini) {
      t.ini = true; const B = m.B, leste = esc(B.Y, Math.sign(a.giro));
      t.ns = uni(plano(leste, u)); if (mod(plano(leste, u)) < 0.05) t.ns = uni(plano(B.X, u));
      // Rumo a uma lua deste mesmo astro: já sobe no plano em que ela vai estar.
      if (t.tipo === 'viajar' && t.alvo !== a && contem(a, t.alvo)) {
        const c = filhoRumo(a, t.alvo), h = cruz(u, uni(rel(c, m.t + 0.12 * c.periodo).r));
        if (mod(h) > 0.2) t.ns = uni(esc(h, Math.sign(dot(h, leste)) || 1));
      }
    }
    const rho = m.densidade(a, m.altMar), vq = rho > 1e-6 ? Math.sqrt(2 * 45000 / rho) / 1000 : Infinity;
    const v = m.velChao, vz = dot(v, u), lado = uni(cruz(plano(t.ns, u), u));
    if (alt < Math.min(1.5, a.R * 0.004) || rho > 0.03) {
      const quer = Math.min(vq, 1.2), az = limita((quer - vz) / 1.5, -g, 0.018) + g;
      const a1 = maisK(esc(u, az), plano(v, u), -0.3); const M = mod(a1);
      return { a: esc(a1, Math.min(1, A / M)), mira: u, resta: 30, ritmo: alt < 0.4 ? 1 : vz < 0.15 ? 10 : 5 };
    }
    const vr = dot(n.v, u), vt = dot(n.v, lado), vc = vCirc(a, R), d = rA - R;
    const quer = Math.sign(d) * Math.min(Math.sqrt(2 * 0.007 * Math.abs(d)), vq);
    const ar = limita((quer - vr) / 2 + g - vt * vt / R, -A * 0.7, A * 0.8), fora = plano(sub(n.v, esc(lado, vt)), u);
    const at = Math.sqrt(Math.max(0, (A * 0.92) ** 2 - ar * ar));
    if (Math.abs(d) < a.estac * 0.1 && Math.abs(vc - vt) < 0.3) { t.fase = 'circula'; t.aqui = true; t.rAlvo = rA; t.nc = null; return null; }
    const a2 = maisK(maisK(esc(u, ar), lado, limita((vc - vt) / 1.5, -at, at)), fora, -0.2), M = mod(a2);
    return { a: esc(a2, Math.min(1, A / M)), resta: 60, ritmo: 8 };
  }

  // ---------- descida ----------
  porta(t, quando) {   // ponto no alto, em cima do local de pouso
    const a = this.m.n.astro; return praFora(base(a, quando), esc(t.local, a.R + t.hLocal + a.entrada));
  }
  f_escolheDescida(t, n) {
    const m = this.m, a = n.astro, o = m.orb, per = o.per;
    if (!t.local) {
      // Sem destino marcado: procura um lugar de dia debaixo da órbita.
      const sol = abs(a, m.t).r; let melhor = null;
      for (let k = 3; k < 40; k++) {
        const h = per * k / 36, s = propaga(n.r, n.v, a.mu, h), d = m.B && dirCorpoEm(a, s.r, m.t + h), lat = Math.abs(d[1]);
        const el = -dot(uni(s.r), uni(sol)), nota = (el > 0.35 && el < 0.9 ? 1 : el) - k * 0.004 - (lat > 0.85 ? 1 : 0) - (m.altura(a, d) <= 0.001 && a.id === 'terra' ? 2 : 0);
        if (!melhor || nota > melhor.nota) melhor = { nota, d };
      }
      t.local = melhor.d;
    }
    t.hLocal = m.altura(a, t.local);
    const lista = [], lim = a.R + a.entrada * 0.75;
    for (let k = 0; k < 60; k++) {
      const h = 20 + per * 1.05 * k / 60, s = propaga(n.r, n.v, a.mu, h);
      for (let j = 0; j < 12; j++) {
        const tof = per * (0.06 + 0.4 * j / 11), g = this.porta(t, m.t + h + tof);
        for (const d of [o.n, esc(o.n, -1)]) {
          const L = lambert(s.r, g, tof, a.mu, d); if (!L) continue;
          const vg = girando(a, base(a, m.t + h + tof), g);
          lista.push({ h, tof, d, r: s.r, v1: L.v1, dv: mod(sub(L.v1, s.v)) + mod(sub(L.v2, vg)) });
        }
      }
    }
    lista.sort((x, y) => x.dv - y.dv);
    const e = lista.slice(0, 300).find((x) => livreDeBater(a, x.r, x.v1, x.tof, lim));
    if (!e) return this.fim(false);
    const d1 = mod(sub(e.v1, propaga(n.r, n.v, a.mu, e.h).v));
    Object.assign(t, { tq: m.t + Math.max(0, e.h - d1 / A / 2), tc: m.t + e.h + e.tof, sentido: e.d, fase: 'ateDescida' });
    return null;
  }
  vDescida(t, r, q) { const L = lambert(r, this.porta(t, t.tc), t.tc - q, this.m.n.astro.mu, t.sentido); return L && L.v1; }
  f_ateDescida(t, n) {
    const m = this.m, f = t.tq - m.t; if (f < 1e-3) { t.fase = 'queimaDescida'; return null; }
    let mira = null; if (f < 60) { const s = propaga(n.r, n.v, n.astro.mu, f), v = this.vDescida(t, s.r, t.tq); if (v) mira = uni(sub(v, s.v)); }
    return this.espera(f > 55 ? t.tq - 50 : t.tq, mira);
  }
  f_queimaDescida(t, n) {
    const v = this.vDescida(t, n.r, this.m.t); if (!v) { t.fase = 'planeio'; return null; }
    const c = this.queima(sub(v, n.v), 0.0006); if (c) return c; t.fase = 'planeio'; return null;
  }
  relPorta(t) {
    const m = this.m, n = m.n, a = n.astro, p = this.porta(t, m.t), e = sub(p, n.r), g = a.mu / dot(n.r, n.r);
    return { e, d: mod(e), v: sub(n.v, girando(a, m.B, p)), ab: Math.max(0.005, 0.62 * A - g) };
  }
  f_planeio(t, n) {
    const m = this.m, s = this.relPorta(t), V = mod(s.v), fre = V * V / (2 * s.ab);
    if (s.d < fre * 1.02 || m.t > t.tc) { t.fase = 'freiaDescida'; return null; }
    const f = (s.d - fre) / V; return { ate: m.t + Math.max(f * 0.3, 0.1), resta: Math.max(f, 0.5), mira: uni(esc(s.v, -1)) };
  }
  f_freiaDescida(t, n) {
    const m = this.m, a = n.astro, s = this.relPorta(t), u = uni(s.e), R = mod(n.r);
    if (s.d < 0.4 || (mod(s.v) < 0.03) || (s.d < 4 && dot(s.v, u) < 0)) { t.fase = 'desce'; return null; }
    const vd = Math.sqrt(2 * s.ab * s.d) * 0.985, ace = dot(s.v, u) > vd * 0.9 ? s.ab : 0;
    let q = maisK(maisK(esc(sub(esc(u, vd), s.v), 0.6), u, -ace), n.r, a.mu / (R * R * R));
    const M = mod(q); if (M > A) q = esc(q, A / M);
    return { a: q, resta: 60, ritmo: 10 };
  }
  f_desce(t, n) {
    const m = this.m, a = n.astro; if (n.pouso) return this.fim();
    const R = mod(n.r), u = esc(n.r, 1 / R), g = a.mu / (R * R), B = m.B, h = m.altChao, v = m.velChao;
    const e = plano(sub(praFora(B, esc(t.local, R)), n.r), u), E = mod(e), rho = m.densidade(a, m.altMar);
    const vq = rho > 1e-7 ? Math.sqrt(2 * 30000 / rho) / 1000 : Infinity;
    // Paredão no caminho: sobe e espera antes de seguir de lado.
    let folga = Infinity; if (E > 0.15 && a.tipo === 'rochoso') { const vl = plano(v, u), L = mod(vl); for (let k = 1; k <= 5; k++) for (const [d, x] of [[e, Math.min(E, 6) / E], [vl, L > 0.01 ? 25 : 0]]) if (x) folga = Math.min(folga, R - a.R - m.altura(a, praDentro(B, uni(maisK(n.r, d, x * k / 5))))); }
    const barra = folga < 0.6;
    const teto = Math.min(0.9, vq, h > 3 ? 9 : 0.15 + h * 0.06);
    // Só desce de vez quando já está em cima do alvo.
    const fora = limita((E - 0.03) / Math.max(h, 0.05), 0, 1);
    // Perto do chão, espera o movimento lateral parar.
    const segura = h < 0.15 && mod(plano(v, u)) > 0.0015 + h * 0.04 ? 0 : 1;
    const vz = -Math.max(0.0012, Math.min(teto, Math.sqrt(2 * 0.32 * (A - g) * Math.max(h - 0.004, 0)))) * (1 - 0.9 * fora) * segura + (barra ? limita((0.9 - folga) * 0.12, 0.03, 0.25) : 0);
    const forca = h > 0.12 ? A * 0.35 * limita((h - 0.05) / 1.5, 0.05, 1) : 0;
    const vh = E > 1e-6 && forca && !barra ? esc(e, Math.min(0.25, Math.sqrt(forca * E), E * 0.35) / E) : [0, 0, 0];
    let q = soma(esc(plano(sub(vh, v), u), h < 0.02 ? 0.9 : 0.5), esc(u, (vz - dot(v, u)) * 1.1 + g + (segura && vz > -teto * 0.99 && h > 0.005 && dot(v, u) < vz * 0.8 ? 0.32 * (A - g) : 0)));
    const lat = plano(q, u), L = mod(lat), qz = h > 0.1 && L > 0.001 ? Math.max(dot(q, u), 0.15 * Math.min(L, A * 0.35)) : dot(q, u), mx = h < 0.05 ? 0.0005 : Math.max(Math.min(0.5 * Math.max(qz, 0), A * 0.4), A * 0.35 * limita((h - 0.05) / 1.5, 0, 1), 0.0005);
    q = soma(esc(u, qz), L > mx ? esc(lat, mx / L) : lat);
    const M = mod(q); if (M > A) q = esc(q, A / M);
    const mira = mod(q) > 0.0008 && h > 0.05 && dot(q, u) > -0.1 * mod(q) ? uni(q) : u;
    return { a: q, mira, resta: 60, ritmo: h > 8 ? 10 : h > 1.5 ? 5 : h > 0.25 ? 3 : 1.5 };
  }

  // ---------- computador de navegação: opções de viagem ----------
  opcoes(alvo) {
    const m = this.m, o = m.n.astro; if (alvo === o || !alvo.pai) return [];
    let p = o; while (!contem(p, alvo)) p = p.pai;
    if (p === alvo || p === o || p.pai) return [{ nome: 'Direta', tPartida: 0, tChegada: 0, dv: null }];
    const a = filhoRumo(p, o), c = filhoRumo(p, alvo), t0 = m.t;
    const rA = a.R + a.estac, rC = c.R + c.estac, sin = 1 / Math.abs(1 / a.periodo - 1 / c.periodo);
    const ref = Math.PI * Math.sqrt(((a.aKm + c.aKm) / 2) ** 3 / p.mu), janela = Math.min(sin * 1.05, 900 * DIA), todas = [];
    for (let i = 0; i < 46; i++) {
      const s = janela * (i / 45) ** 1.3, e = rel(a, t0 + s);
      for (let j = 0; j < 44; j++) {
        const tof = Math.max(4 * DIA, ref * 0.04) * (ref * 1.7 / Math.max(4 * DIA, ref * 0.04)) ** (j / 43), f = rel(c, t0 + s + tof);
        const L = lambert(e.r, f.r, tof, p.mu, [0, 1, 0]); if (!L) continue;
        const v1 = mod(sub(L.v1, e.v)), v2 = mod(sub(L.v2, f.v));
        const dv = Math.sqrt(v1 * v1 + 2 * a.mu / rA) - vCirc(a, rA) + Math.sqrt(v2 * v2 + 2 * c.mu / rC) - vCirc(c, rC);
        if (!livreDeBater(p, e.r, L.v1, tof, p.R * 20)) continue;
        todas.push({ espera: s, tof, tPartida: i ? t0 + s : 0, tChegada: t0 + s + tof, dv });
      }
    }
    const min = (l, f) => l.reduce((x, y) => (!x || f(y) < f(x) ? y : x), null), r = [];
    const eco = min(todas, (x) => x.dv), teto = Math.max(50, eco ? eco.dv * 1.3 : 50);
    const rap = min(todas.filter((x) => x.dv < teto), (x) => x.espera + x.tof), ja = min(todas.filter((x) => !x.espera), (x) => x.dv + x.tof / ref * 6);
    if (rap) r.push({ nome: 'Rápida', ...rap });
    if (ja && ja !== rap) r.push({ nome: 'Sair agora', ...ja });
    if (eco && eco !== rap && eco !== ja) r.push({ nome: 'Econômica', ...eco });
    return r;
  }
}

const dirCorpoEm = (a, r, t) => { const B = base(a, t), u = uni(r); return [dot(B.X, u), dot(B.Y, u), dot(B.Z, u)]; };
function melhorSentido(r1, r2, tof, mu, v) {
  const h = uni(cruz(r1, v)); let m = null;
  for (const d of [h, esc(h, -1)]) { const L = lambert(r1, r2, tof, mu, d); if (L) { L.custo = mod(sub(L.v1, v)); if (!m || L.custo < m.custo) m = L; } }
  return m;
}
// Confere se o caminho não passa por dentro do astro.
function livreDeBater(a, r, v, tof, lim = a.R + Math.max(a.topoAr, a.entrada)) {
  if (orbita(r, v, a.mu).rp > lim) return true;
  for (let k = 1; k < 40; k++) if (mod(propaga(r, v, a.mu, tof * k / 40).r) < lim) return false;
  return true;
}
