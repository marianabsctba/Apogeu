// O corpo de quem voa: força G, falta de gravidade, radiação, enjoo, cansaço e o humor da tripulação.
// As taxas vêm de medidas publicadas em voos reais; onde é estimativa, o comentário diz.
import { ASTRO, entre, C_LUZ } from './astros.js';
import { qRot, qConj, mod, limita, suave, mistura } from './vetor.js';

const H = 3600, D = 86400;
export const PESSOAS = [
  { id: 'iara', nome: 'Iara Nogueira', curto: 'Iara', papel: 'Comandante', idade: 33, repouso: 58, tolG: 1.08, enjoa: 0.35, olhos: 0.4, altura: 1.69 },
  { id: 'davi', nome: 'Davi Okamoto', curto: 'Davi', papel: 'Piloto', idade: 38, repouso: 62, tolG: 1.15, enjoa: 0.2, olhos: 0.7, altura: 1.76 },
  { id: 'lucia', nome: 'Dra. Lúcia Tavares', curto: 'Lúcia', papel: 'Médica', idade: 46, repouso: 64, tolG: 0.96, enjoa: 0.6, olhos: 0.3, altura: 1.67 },
  { id: 'teo', nome: 'Téo Ramalho', curto: 'Téo', papel: 'Engenheiro', idade: 43, repouso: 66, tolG: 1, enjoa: 0.95, olhos: 0.9, altura: 1.81 },
];
// Dose por dia (mSv) sem casco, por distância ao centro de Júpiter em raios do planeta.
const JUP = [[1.5, 20000], [5.9, 36000], [9.4, 5400], [15, 80], [26.3, 0.1], [60, 0.01]];
const entreLog = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x < T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i], k = (x - a) / (b - a); return Math.exp(mistura(Math.log(p), Math.log(q), k)); } return 0; };
const gauss = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));

// Dose em mSv por dia no lugar onde a nave está. fora: a pessoa está só com o traje.
export function radiacao(m, fora = false) {
  const a = m.n.astro, R = mod(m.n.r), x = R / a.R, alt = m.altMar; let d = 1.8;
  if (a.id === 'terra') {
    d = alt < 12 ? 0.007 : alt < 1000 ? mistura(0.1, 0.65, suave(12, 380, alt)) : mistura(0.65, 1.8, suave(1.2, 8, x));
    d += (fora ? 10 : 1) * suave(600, 2500, alt) * (240 * gauss(x, 1.55, 0.22) + 120 * gauss(x, 4.6, 1.1));   // cinturões de Van Allen (ordem de grandeza)
  } else if (a.id === 'marte') d = alt < 40 ? 0.67 : 1.2;
  else if (a.id === 'venus') d = alt < 50 ? 0.001 : 1.4;
  else if (a.id === 'tita') d = alt < 200 ? 0.002 : 1;
  else if (a.tipo === 'rochoso' && alt < a.R * 0.1) d = a.id === 'lua' ? 1.37 : 1;
  const jup = a.id === 'jupiter' ? x : a.pai?.id === 'jupiter' ? mod(entre(a, ASTRO.jupiter, m.t).r.map((v, i) => v - m.n.r[i])) / ASTRO.jupiter.R : 0;
  if (jup) d += entreLog(JUP, jup) * (fora ? 0.8 : 0.1);   // o casco segura cerca de 90% dos elétrons (estimativa)
  return d;
}

export class Tripulacao {
  constructor(s) {
    this.exercicio = true; this.leve = 0; this.longe = 0; this.falas = []; this.dito = {};
    this.p = PESSOAS.map((f) => ({ f, o2: 1, pulso: f.repouso, resp: 14, enjoo: 0, inchado: 0, plasma: 1, musculo: 1, osso: 1, olhos: 0, dose: 0, aguda: 0, moral: 1, tonto: 0, apagado: 0, alto: 0, bate: 0, vivo: true }));
    this.fx = { tunel: 0, cinza: 0, verm: 0, turvo: 0 }; this.G = { x: 0, y: 0, z: 0 }; this.gMax = 0; this.taxa = 0; this.gata = { pulso: 150, voa: 0, peso: 0 }; if (s) this.carrega(s);
  }
  salva() { return { e: this.exercicio, l: this.leve, d: this.longe, v: this.dito, p: this.p.map(({ f, bate, ...r }) => r) }; }
  carrega(s) { this.exercicio = s.e; this.leve = s.l; this.longe = s.d; this.dito = s.v || {}; s.p.forEach((x, i) => Object.assign(this.p[i], x)); }
  fala(i, t, uma) { if (uma) { if (this.dito[uma]) return; this.dito[uma] = 1; } this.falas.push({ quem: this.p[i].f, t }); }
  bicho(t, k, ela) { if (this.dito[k]) return; this.dito[k] = 1; this.falas.push({ quem: ela ? { curto: 'Pantera', nome: 'Pantera' } : this.p[3].f, t }); }
  get desmaiado() { return this.p[1].apagado > 0; }     // quem pilota é o Davi
  get voo() { return this.p[1]; }

  // dt: segundos de jogo; real: segundos de relógio; fora: quem está andando lá fora (índice) ou -1
  passo(dt, real, m, fora = -1, esforco = 0) {
    if (dt <= 0) return; const q = qConj(m.n.q), b = qRot(q, m.g), g = m.ga, solo = !!m.n.pouso;
    // Deitados de costas para a cauda: o empuxo entra pelo peito; o topo da cabeça aponta para +Z.
    // Pousados, eles se levantam e o peso volta a ser da cabeça aos pés.
    const gx = solo ? 0 : b[1], gz = solo ? g : b[2], gy = solo ? 0 : b[0]; this.G = { x: gx, y: gy, z: gz }; this.gMax = Math.max(g, this.gMax * Math.exp(-real * 0.4));
    const leve = 1 - limita(g, 0, 1), dias = dt / D; this.taxa = radiacao(m); const taxaF = fora >= 0 ? radiacao(m, true) : 0;
    if (g < 0.05) this.leve += dt; else if (g > 0.3) { if (this.leve > 0.5 * D && solo) this.volta(g); this.leve = Math.max(0, this.leve - dt * 3); }
    this.longe = m.n.astro.id === 'terra' && solo ? 0 : this.longe + dt;
    const ld = this.leve / D; let i = -1;
    for (const p of this.p) {
      i++; const f = p.f; if (!p.vivo) continue;
      // Circulação: cada direção da força tem um limite; passou dele, o cérebro fica sem oxigênio.
      const forma = 0.55 + 0.25 * p.plasma + 0.2 * p.musculo, T = f.tolG * forma, e = Math.max(gz / (5.6 * T), -gz / 2.8, Math.abs(gx) / (12.5 * T), Math.abs(gy) / 7);
      const h = Math.min(dt, 30); p.carga = e; if (e > 1) p.o2 = Math.max(0, p.o2 - (e - 1) * 0.55 * h - 0.01 * h); else p.o2 = Math.min(1, p.o2 + 0.22 * h);
      if (p.o2 <= 0 && !p.apagado) { p.apagado = 14 + 10 * (i % 2); if (i === 1) this.fala(0, 'Davi apagou! O comando está sem ninguém, tira força do motor!'); }
      if (p.apagado > 0 && e < 0.9) p.apagado = Math.max(0, p.apagado - h);
      // Sem peso: enjoo nos primeiros dias, líquido sobe para a cabeça, o corpo desmonta devagar.
      const alvoE = g < 0.05 ? f.enjoa * (ld / 0.5) * Math.exp(1 - ld / 0.5) * (ld < 5 ? 1 : 0) : 0, giro = mod(m.n.w) > 0.5 && g < 0.5 ? 0.6 * f.enjoa : 0, doente = suave(700, 2500, p.aguda);
      p.enjoo = ap(p.enjoo, limita(Math.max(alvoE, giro, doente, p.tonto * 0.5), 0, 1), dt, giro ? 60 : 2 * H);
      p.inchado = ap(p.inchado, g < 0.05 ? mistura(0.95, 0.5, suave(3, 40, ld)) : g < 0.5 ? 0.25 * leve : 0, dt, g < 0.05 ? 7 * H : 10 * H);
      p.plasma = ap(p.plasma, 1 - 0.13 * leve, dt, 1.6 * D); p.alto = ap(p.alto, 4.5 * leve ** 3, dt, 1.5 * D);
      const ex = this.exercicio; p.musculo = ap(p.musculo, 1 - (ex ? 0.07 : 0.3) * leve, dt, (leve > 0.1 ? 38 : 30) * D);
      p.osso = leve > 0.1 ? Math.max(0.4, p.osso * Math.exp(-(ex ? 0.004 : 0.0125) * leve * dias / 30.4)) : ap(p.osso, 1, dt, 600 * D);
      p.olhos = ap(p.olhos, g < 0.1 ? f.olhos * 0.7 : 0, dt, (g < 0.1 ? 160 : 300) * D); p.tonto = ap(p.tonto, 0, dt, 1.3 * D);
      // Radiação: a dose da vida toda só sobe; a aguda o corpo repara em parte.
      const dz = (i === fora ? taxaF : this.taxa) * dias; p.dose += dz; p.aguda = (p.aguda + dz) * Math.exp(-dias / 12);
      if (p.aguda > 8000) { p.vivo = false; p.apagado = 1e9; if (!m.fim) { m.fim = 'radiacao'; m.acel = 0; m.avisa('perda', { motivo: 'radiacao', astro: m.n.astro, quem: f.nome }); } }
      p.moral = ap(p.moral, limita(1 - 0.4 * (1 - Math.exp(-this.longe / D / 150)) - p.enjoo * 0.25 - (ex ? 0 : 0.05), 0.2, 1), dt, 4 * D);
      const queima = Math.abs(g - (solo ? g : 0)), alvoP = p.apagado ? f.repouso * 0.8 : f.repouso * (1 + 0.14 * (1 - p.musculo) / 0.3) + 17 * Math.max(0, queima - 0.6) + 14 * p.enjoo + (i === fora ? 30 + 45 * esforco : 0) + (m.empuxo > 0 ? 14 : 0) + 25 * p.tonto;
      p.pulso = ap(p.pulso, Math.min(alvoP, 220 - f.idade), dt, 7); p.resp = ap(p.resp, 13 + Math.max(0, queima - 0.6) * 3.2 + (i === fora ? 10 * esforco + 5 : 0), dt, 5); p.bate = (p.bate + real * p.pulso / 60) % 1;
    }
    // A Pantera é pequena: o coração fica perto da cabeça e ela aguenta a força melhor que a gente.
    const c = this.gata; c.voa = ap(c.voa, g < 0.05 ? 1 : 0, real, 0.7); c.peso = ap(c.peso, suave(1.6, 7, g), real, 0.5); c.pulso = ap(c.pulso, Math.min(240, 145 + 40 * c.voa * Math.exp(-ld) + 14 * Math.max(0, g - 1)), dt, 8);
    this.olho(real, gz); this.conversa(m, g, ld);
  }
  // Chegou a um lugar com peso depois de dias flutuando.
  volta(g) { const k = limita(this.leve / D / 8, 0, 1) * limita(g, 0.15, 1); for (const p of this.p) p.tonto = Math.max(p.tonto, k * (1.25 - p.musculo * 0.35)); if (k > 0.3) this.fala(2, 'Levantem devagar. O labirinto esqueceu o que é chão e a pressão vai cair.'); this.leve = 0; }
  olho(real, gz) {
    const p = this.voo, f = this.fx, e = p.carga || 0, falta = 1 - p.o2, v = (a, b, t) => a + (b - a) * (1 - Math.exp(-real * t)), pos = gz > -0.5;
    const tu = p.apagado ? 1 : pos ? limita(suave(0.72, 1.15, e) * 0.5 + falta * 0.75, 0, 1) : falta * 0.5;
    f.tunel = v(f.tunel, tu, p.apagado ? 3 : 2.5); f.cinza = v(f.cinza, p.apagado ? 1 : pos ? limita(suave(0.6, 1, e) * 0.7 + falta, 0, 1) : 0, 2.5); f.verm = v(f.verm, !pos ? suave(0.5, 1.1, e) : 0, 3);
    f.turvo = v(f.turvo, limita(p.enjoo * 0.35 + p.tonto * 0.9 + p.olhos * 0.12 + falta * 0.6, 0, 1), 1.5);
  }
  conversa(m, g, ld) {
    const d = (i, t, k) => this.fala(i, t, k), v = Math.hypot(this.G.x, this.G.z);
    if (v > 3.3 && !m.n.pouso) d(1, 'Peso de quatro pessoas no peito. Respira curto, contrai a perna.', 'g4');
    if (v > 7) d(2, 'Mais de 7 g! Isso não é passeio, minha pressão está no pé.', 'g7');
    if (v > 4.5 && !m.n.pouso) this.bicho('A Pantera virou um tapete. Um tapete muito bravo.', 'gataG');
    if (g < 0.02 && this.leve > 90) this.bicho('Mrrrau?! (procura o chão com as quatro patas)', 'gataVoa', true);
    if (ld > 2) this.bicho('A Pantera aprendeu a se empurrar nas paredes. Agora ela caça canetas.', 'gataDias');
    if (this.fx.verm > 0.4) d(3, 'Sangue todo na cabeça, estou vendo tudo vermelho!', 'verm');
    if (g < 0.02 && this.leve > 20) d(0, 'Motor desligado. Olha o cabelo… estamos flutuando!', 'flutua');
    if (ld > 0.15 && ld < 3) d(3, 'Alguém tem um saquinho? Meu estômago ainda acha que está caindo.', 'enjoo');
    if (ld > 0.4) d(2, 'Rostos inchados e perna fina: uns dois litros de líquido subiram. É normal.', 'incha');
    if (ld > 3.5) d(3, 'Passou o enjoo. Já durmo até de cabeça para baixo, se é que isso existe aqui.', 'passou');
    if (ld > 30) d(2, this.exercicio ? 'Um mês sem peso. Duas horas de exercício por dia e o osso quase não some.' : 'Um mês sem exercício: já perdemos mais de 1% do osso do quadril.', 'mes');
    if (this.taxa > 15) d(2, m.n.astro.id === 'terra' ? 'Cruzando os cinturões de Van Allen. Quanto mais rápido, menos dose.' : 'A radiação aqui é séria. Não vamos montar acampamento.', 'rad' + (m.n.astro.pai?.id === 'jupiter' ? 'jupiter' : m.n.astro.id));
    if (this.p[2].aguda > 900) d(2, 'Dose acima de 1 sievert em poucos dias: começou o enjoo da radiação. Temos que sair daqui.', 'agudo');
    if (this.longe > 100 * D) d(0, 'Mais de cem dias fora. Hoje tem jantar com todo mundo junto, sem desculpa.', 'cem');
    const luz = mod(entre(m.n.astro, ASTRO.terra, m.t).r.map((x, i) => x - m.n.r[i])) / C_LUZ; this.luz = luz;
    if (luz > 180) d(0, 'Mandei um oi para casa. A resposta só chega daqui a uns ' + Math.round(luz / 30) + ' minutos.', 'luz');
  }
  // Como o rosto de cada um está agora, para o retrato.
  cara(i, t) {
    const p = this.p[i], solo = this.G.z > 0.3, f = Math.hypot(this.G.x, this.G.y, this.G.z), k = solo ? 0 : 1, a = p.apagado ? 1 : 0, pis = Math.max(0, 1 - Math.abs((t + i * 1.7) % (3.4 + i * 0.5) - 0.12) * 9);
    return { forca: a ? 0 : suave(2, 6, f), queda: suave(1.5, 8, f), inchado: p.inchado, mal: limita(p.enjoo * 1.1 + (p.moral < 0.6 ? 0.3 : 0), 0, 1), pisca: a || Math.max(pis, 0.08 + 0.25 * (1 - p.moral)), boca: a * 0.6 + suave(3, 8, f) * 0.3, sorriso: a ? 0 : limita(p.moral - 0.55 - p.enjoo - suave(1.5, 3, f), 0, 0.4) * 1.4, verde: p.enjoo, palido: Math.max(1 - p.o2, a), treme: suave(2, 9, f), cai: a * k, flutua: f < 0.05 ? 1 : 0 };
  }
}
const ap = (x, alvo, dt, tau) => alvo + (x - alvo) * Math.exp(-dt / tau);
