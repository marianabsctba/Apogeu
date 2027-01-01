// O jogo: liga física, desenho, tripulação, painel e comandos.
import { Mundo, NAVE } from './mundo.js';
import { Piloto } from './piloto.js';
import { Cena } from './cena.js';
import { Som } from './som.js';
import { binGz } from './rede.js';
import { Rostos } from './rostos.js';
import { Tripulacao, PESSOAS, radiacao } from './tripulacao.js';
import { MISSOES, FATOS, PERDA, distLocal } from './missoes.js';
import { LOCAIS } from './locais.js';
import { altura, usaTerra } from './relevo.js';
import { ASTROS, ASTRO, UA, C_LUZ, paraT, paraData, deLatLon, paraLatLon, entre, base, praFora, praDentro } from './astros.js';
import { soma, sub, esc, maisK, dot, mod, uni, cruz, plano, limita, suave, qBase, qRot, qConj, qMul, qEixo } from './vetor.js';

const $ = (i) => document.getElementById(i), CHAVE = 'apogeu-1';
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const num = (x, c = 0) => (Math.abs(x) < 0.5 / 10 ** c ? 0 : x).toLocaleString('pt-BR', { maximumFractionDigits: c, minimumFractionDigits: c });
const dist = (k) => { const a = Math.abs(k); return a < 1 ? num(k * 1000) + ' m' : a < 100 ? num(k, 1) + ' km' : a < 1e6 ? num(k) + ' km' : a < 0.1 * UA ? num(k / 1e6, 1) + ' mi km' : num(k / UA, 2) + ' UA'; };
const veloc = (v) => Math.abs(v) < 1 ? num(v * 1000) + ' m/s' : num(v, 2) + ' km/s';
const dura = (s) => s < 90 ? num(s) + ' s' : s < 5400 ? num(s / 60) + ' min' : s < 172800 ? num(s / 3600, 1) + ' h' : s < 86400 * 800 ? num(s / 86400) + ' dias' : num(s / 31557600, 1) + ' anos';
const fem = (a) => a.id === 'lua' || a.id === 'terra', em = (a) => (fem(a) ? 'na ' : 'em ') + a.nome, de = (a) => (fem(a) ? 'da ' : 'de ') + a.nome, para = (a) => (fem(a) ? 'para a ' : 'para ') + a.nome;
const RITMOS = [1, 5, 25, 100, 1e3, 1e4, 1e5, 1e6, 1e7];
const FASES = { subir: 'Subindo', circula: 'Arredondando a órbita', ateQueima: 'Esperando o ponto de queima', queima: 'Queima de partida', cruzeiro: 'Em viagem', mira: 'Ajustando a mira', queda: 'Caindo até o destino', freia: 'Freando para entrar em órbita', escolheDescida: 'Escolhendo a descida', ateDescida: 'Esperando a hora de descer', queimaDescida: 'Saindo de órbita', planeio: 'Descendo', freiaDescida: 'Freando a descida', desce: 'Pouso final' };

let m, piloto, C, trip, som, rostos, corpo = { bandeiras: [], amostras: {}, pulo: 0, foraDeCasa: false, feitas: [], vistos: [], visitas: [] }, jogando = false, seguro = null, tempo = 0, tecla = {}, manche = [0, 0], eva = null, modoCam = 'fora', foco = null, ficha = null, marcaFim = 0, corte = 0;
const cam = { az: 0.7, el: 0.16, d: 0.06, olhaX: 0, olhaY: 0, mapa: 40000, maz: 0.6, mel: 0.9 };
const v = { cam: [0, 0, 0], q: [0, 0, 0, 1], fov: 55, mapa: false, dentro: false, eva: null, exp: 1 };

// ---------- início ----------
// Monta a primeira cena por trás da cortina: mapas, chão e pintura. Só mostra quando está inteira.
async function prepara() {
  const t0 = performance.now(), P = C.planetas; let pintura = 0, maior = 0; C.mudo = true; const olha = () => { m.segue(); camera(0); C.desenha(m, v, 0); };
  olha(); C.compila().catch((e) => console.error(e)).then(() => { pintura = 1; });
  for (;;) {
    const ts = Object.values(P.tex), mapas = ts.filter((t) => t.pronta || t.falhou).length / Math.max(1, ts.length), chao = P.visiveis ? P.visiveis / (P.visiveis + P.faltam) : 0;
    maior = Math.max(maior, 0.1 + mapas * 0.35 + chao * 0.25 + pintura * 0.3); $('barra').style.transform = `scaleX(${maior})`; if (pintura && mapas === 1 && chao === 1 || performance.now() - t0 > 20000) break;
    await new Promise((r) => setTimeout(r, 30)); olha();
  }
  // Sobe as imagens para a placa de vídeo uma a uma, para o primeiro quadro não engasgar.
  for (const t of Object.values(P.tex)) if (t.pronta) { C.r.initTexture(t); await new Promise((r) => setTimeout(r)); }
  C.mudo = false;
}
// Mudou de mundo de repente: escurece um instante até o lugar novo estar montado.
async function cortina() {
  const t0 = performance.now(), P = C.planetas, c = $('tela').classList; c.add('troca'); await new Promise((r) => setTimeout(r, 120));
  while (performance.now() - t0 < 2500 && (P.faltam || Object.values(P.tex).some((t) => !t.pronta && !t.falhou))) await new Promise((r) => setTimeout(r, 40)); c.remove('troca');
}
async function abre() {
  const teste = document.createElement('canvas').getContext('webgl2'); if (!teste || typeof DecompressionStream === 'undefined') { $('carrega').textContent = 'Este navegador não tem os recursos 3D de que o jogo precisa (WebGL 2). Tente uma versão atual do Chrome, Edge, Firefox ou Safari, com a aceleração de vídeo ligada.'; return; }
  teste.getExtension('WEBGL_lose_context')?.loseContext();
  const b = new Uint8Array(await binGz('dados/terra.bin.gz')), n = b.length / 4, px = new Uint8Array(b.length); for (let c = 0; c < 4; c++) for (let i = 0; i < n; i++) px[i * 4 + c] = b[c * n + i];
  const terra = { l: 2048, a: 1024, px }; usaTerra(terra);
  const celular = matchMedia('(pointer: coarse)').matches; C = new Cena($('tela'), { px: celular ? 1 : Math.min(devicePixelRatio || 1, 1.5), aa: celular ? 2 : 4, passos: celular ? 10 : 14, trab: Math.max(2, Math.min(celular ? 4 : 7, (navigator.hardwareConcurrency || 4) - 2)), pedras: celular ? 700 : 1600 }); C.planetas.terra(terra); C.teto = C.q.px;
  m = new Mundo({ t: paraT(new Date()), altura, seguro: true }); piloto = new Piloto(m); trip = new Tripulacao(); som = new Som(); amanhece(0.42); cam.az = 2.2; cam.el = 0.07; cam.d = 0.075;
  await prepara(); rostos = new Rostos($('rostos'));
  const s = le(), e = $('entrar'); e.textContent = ''; const bt = (t, x, f, c) => { const k = el('button', c); k.append(el('b', '', t), el('small', '', x)); k.onclick = f; e.append(k); };
  if (s) bt('Continuar', `${ASTRO[s.m.astro].nome}, ${paraData(s.m.t).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}`, () => { carrega(s); comeca(); cortina(); }, 'forte');
  const novo = (livre) => () => { if (s && !confirm('Começar de novo apaga a viagem guardada. Continuar?')) return; m.livre = livre; comeca(true); };
  bt('Exploração', 'Combustível sem fim e atalhos entre planetas. Bom para passear.', novo(true), s ? '' : 'forte'); bt('Realista', 'Tanque de verdade, viagem inteira, sem atalhos.', novo(false));
  requestAnimationFrame((t) => { laco(t); document.body.dataset.pronto = '1'; setTimeout(() => C.compila(true).catch((x) => console.error(x)), 1200); });
}
function comeca(novo) {
  $('inicio').hidden = true; $('hud').hidden = false; jogando = true; som.acorda(); rostos ||= new Rostos($('rostos')); if (!$('nomes').children.length) montaHud(); cam.az = 0.7; cam.el = 0.14; cam.d = 0.055; C.bandeiras(corpo.bandeiras);
  if (novo) { guarda(true); diz('Iara', 'Tripulação presa nos bancos, gata na caixa de transporte. Quando quiser, toque em “Entrar em órbita”.'); setTimeout(() => jogando && m.n.pouso && diz('Davi', 'Se preferir na mão: R aumenta o motor, W, A, S e D viram a nave.'), 7000); }
  else guarda(true); dicaFim(); setTimeout(() => (window.requestIdleCallback || setTimeout)(() => { if (!navigator.connection?.saveData) carregaCabine(); }), 15000);
}
function amanhece(alvo, tarde = false) { for (let k = 0; k < 6000; k++) { m.segue(); const s = solAlt(m.n.r), B = m.B, leste = cruz(B.Y, uni(m.n.r)), sobe = dot(uni(sub(entre(m.n.astro, ASTRO.sol, m.t).r, m.n.r)), leste) * Math.sign(m.n.astro.giro) > 0 !== tarde; if (s > alvo - 0.03 && s < alvo + 0.05 && sobe) return true; m.t += Math.max(60, 6.2832 / Math.abs(m.n.astro.giro) / 900); } return false; }
const solAlt = (r) => dot(uni(sub(entre(m.n.astro, ASTRO.sol, m.t).r, r)), uni(r));
function le() { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } }
function foto() { return { m: m.salva(), t: trip.salva(), c: corpo }; }
function guarda(fixo) { if (m.fim) return; const f = JSON.parse(JSON.stringify(foto())); if (fixo) seguro = f; try { localStorage.setItem(CHAVE, JSON.stringify({ ...f, seguro })); } catch { /* sem espaço: segue sem guardar */ } }
function carrega(s) { m.carrega(s.m); trip = new Tripulacao(s.t); corpo = JSON.parse(JSON.stringify(s.c)); seguro = s.seguro || JSON.parse(JSON.stringify({ m: s.m, t: s.t, c: s.c })); eva = null; v.eva = null; marcaFim = 0; C?.bandeiras(corpo.bandeiras); }

// ---------- falas ----------
function diz(quem, t, c) { const p = el('p', c); if (quem) p.append(el('b', '', quem)); p.append(t); const f = $('falas'); f.append(p); while (f.children.length > (innerWidth < 1330 ? 2 : 3)) f.firstChild.remove(); setTimeout(() => p.remove(), 5500 + t.length * 55); }

// ---------- HUD ----------
function montaHud() {
  PESSOAS.forEach((p, i) => { const b = el('button'); b.append(el('span', '', p.curto), el('small')); b.onclick = () => abreCorpo(i); b.setAttribute('aria-label', 'Saúde de ' + p.nome); $('nomes').append(b); });
  { const b = el('button'); b.append(el('span', '', 'Pantera'), el('small')); b.onclick = () => abreCorpo(4); b.setAttribute('aria-label', 'Saúde da Pantera, a gata'); $('nomes').append(b); }
  $('rostos').onclick = (e) => { const r = $('rostos').getBoundingClientRect(); abreCorpo(Math.floor(r.height > r.width ? (e.clientY - r.top) / r.height * 5 : (e.clientX - r.left) / r.width * 5)); };
  for (const [k, n, t] of [['', 'Livre', 'Você aponta a nave'], ['pro', 'Frente', 'Aponta para onde a nave vai'], ['retro', 'Ré', 'Aponta contra o movimento, para frear'], ['fora', 'Cima', 'Aponta para longe do astro'], ['normal', 'Lado', 'Aponta para fora do plano da órbita']]) { const b = el('button', '', n); b.title = t; b.dataset.m = k; b.onclick = () => { assume(); m.modo = k; }; $('modos').append(b); }
  for (const [n, a] of [['Motor +', 'mais'], ['Cortar', 'corta'], ['Pular', 'pula'], ['Bandeira', 'finca'], ['Amostra', 'coleta'], ['Entrar', 'sair']]) { const b = el('button', '', n); b.dataset.a = a; $('bot-toque').append(b); }
}
const txt = (i, t, c) => { const e = $(i); if (e.textContent !== t) e.textContent = t; if (c !== undefined && e.className !== c) e.className = c; };
function hud() {
  const n = m.n, a = n.astro, baixo = (a.tipo === 'rochoso' && m.altMar < 60) || (a.ar && m.altMar < a.topoAr), o = n.pouso ? null : m.orb, perto = localPerto(); const c = piloto.ativo;
  txt('lugar', a.nome + (eva ? ', a pé' : n.pouso ? (perto ? ' · ' + perto.nome.split(',')[0] : ', no chão') : o.e < 1 && o.rp > a.R + (a.ar ? a.topoAr : 0) ? ', em órbita' : ''));
  txt('data', paraData(m.t).toLocaleString('pt-BR', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' UTC' + (trip.luz > 1.5 ? ` · sinal da Terra: ${dura(trip.luz)}` : ''));
  const w = m.warpReal || 1; txt('ritmo', w >= 86400 ? num(w / 86400, 1) + ' dias/s' : w >= 3600 ? num(w / 3600, 1) + ' h/s' : num(w) + '×');
  txt('fase', c ? `Piloto automático: ${(FASES[piloto.fase] || 'Calculando').toLowerCase()}${piloto.t?.alvo && piloto.t.tipo === 'viajar' ? ' · ' + piloto.t.alvo.nome : ''}${piloto.ultimo?.resta > 60 && !piloto.ultimo.a ? ' (' + dura(piloto.ultimo.resta) + ')' : ''}` : eva ? 'WASD anda, espaço pula, F bandeira, C amostra, B volta' : C.interior ? 'Toque na comida, na gata ou em alguém. Arraste para olhar.' : '');
  const h = eva ? eva.ar * 1000 : 0, vc = m.velChao, up = uni(n.r);
  txt('t-alt', eva ? 'Altura do pulo' : baixo ? 'Altura do chão' : 'Altitude'); txt('alt', eva ? num(h, 1) + ' m' : dist(baixo && a.tipo === 'rochoso' ? m.altChao : m.altMar)); txt('vz', n.pouso ? '0 m/s' : veloc(dot(vc, up)));
  txt('t-vel', baixo || n.pouso ? 'Veloc. no chão' : 'Veloc. orbital'); txt('vel', n.pouso ? veloc(eva ? eva.vel / 1000 : 0) : veloc(mod(baixo ? vc : n.v)));
  txt('ap', !o ? '–' : o.e >= 1 || o.ra > a.soi ? 'escapa' : dist(o.ra - a.R)); txt('pe', !o ? '–' : o.rp < a.R ? 'bate' : dist(o.rp - a.R), o && o.rp < a.R ? 'alerta' : '');
  txt('g', num(m.ga, m.ga < 0.1 ? 2 : 1) + ' g', m.ga > 6 ? 'perigo' : m.ga > 3.2 ? 'alerta' : '');
  txt('comb', n.tCasco > 700 && !n.pouso ? 'Casco ' + num(n.tCasco - 273) + ' °C' : m.livre ? 'Tanque infinito' : `Tanque ${num(n.comb / NAVE.tanque * 100)}% · ${num(m.deltaV)} km/s`, n.tCasco > 2000 ? 'perigo' : n.tCasco > 1200 ? 'alerta' : ''); if (document.activeElement !== $('forca') || c) $('forca').value = Math.round((c ? m.empuxo : m.acel) * 100);
  for (const b of $('modos').children) b.setAttribute('aria-pressed', String(!c && b.dataset.m === m.modo));
  document.body.classList.toggle('pe', !!eva && !v.mapa); $('b-sair').hidden = !n.pouso && !eva; txt('b-sair', eva ? 'Voltar à nave' : 'Sair da nave'); $('b-pousar').hidden = !!n.pouso || a.tipo !== 'rochoso'; $('b-orbitar').hidden = !!eva || (!n.pouso && o.e < 1 && o.e < 0.02); $('b-dia').hidden = !n.pouso || !!eva || solAlt(n.r) > 0.08; txt('b-orbitar', c ? 'Parar o piloto' : 'Entrar em órbita'); if (c) $('b-orbitar').hidden = false;
  txt('n-missoes', corpo.feitas.length + '/' + MISSOES.length);
  trip.p.forEach((p, i) => { const b = $('nomes').children[i], s = estado(p); b.lastChild.textContent = s[0]; b.className = s[1]; }); $('nomes').children[4].lastChild.textContent = num(trip.gata.pulso) + ' bpm'; if (ficha) ficha();
  const t = [...$('bot-toque').children], ms = eva ? ['pula', 'finca', 'coleta', 'sair'] : ['mais', 'corta']; for (const b of t) b.hidden = !ms.includes(b.dataset.a);
  bola();
}
function estado(p) {
  if (!p.vivo) return ['morreu', 'pior']; if (p.apagado) return ['apagado', 'pior']; if (p.o2 < 0.6) return ['vista preta', 'pior']; if (p.aguda > 700) return ['irradiado', 'pior'];
  if (trip.G.z < -1.5) return ['vê vermelho', 'mal']; if (p.carga > 0.72) return ['vista cinza', 'mal']; if (Math.hypot(trip.G.x, trip.G.y, trip.G.z) > 3) return ['esmagado', 'mal']; if (p.enjoo > 0.4) return ['enjoado', 'mal']; if (p.tonto > 0.3) return ['tonto', 'mal']; if (p.moral < 0.65) return ['saudade', 'mal']; if (p.inchado > 0.5) return ['rosto inchado', '']; return [num(p.pulso) + ' bpm', ''];
}
// Bola de navegação: a nave vista por dentro, com o horizonte e os sentidos do voo.
function bola() {
  const c = $('bola').getContext('2d'), R = 132, n = m.n, q = qConj(n.q), vai = (d) => { const p = qRot(q, d); return [p[0], p[2], p[1]]; }; c.setTransform(1, 0, 0, 1, 140, 140); c.clearRect(-140, -140, 280, 280); c.save(); c.beginPath(); c.arc(0, 0, R, 0, 7); c.clip();
  const up = uni(n.r), u = vai(up), an = Math.atan2(-u[1], u[0]), r = Math.hypot(u[0], u[1]), g = c.createRadialGradient(-30, -40, 10, 0, 0, R); g.addColorStop(0, '#5f6f93'); g.addColorStop(1, '#27304a'); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R);
  // Metade de baixo: meia volta da borda mais a elipse do horizonte.
  c.save(); c.rotate(an); const g2 = c.createRadialGradient(30, 30, 10, 0, 0, R); g2.addColorStop(0, '#96604f'); g2.addColorStop(1, '#472a26'); c.fillStyle = g2; c.beginPath(); c.arc(0, 0, R, Math.PI / 2, 3 * Math.PI / 2); c.ellipse(0, 0, Math.max(0.5, Math.abs(u[2]) * R), R, 0, -Math.PI / 2, Math.PI / 2, u[2] > 0); c.fill(); c.strokeStyle = '#f4ece6'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, 0, Math.max(0.5, Math.abs(u[2]) * R), R, 0, u[2] > 0 ? Math.PI / 2 : -Math.PI / 2, u[2] > 0 ? 3 * Math.PI / 2 : Math.PI / 2); c.stroke(); c.restore(); void r;
  const B = m.B, no = uni(plano(Math.abs(dot(B.Y, up)) > 0.999 ? B.X : B.Y, up)), le_ = cruz(no, up); c.font = '600 19px ' + getComputedStyle(document.body).fontFamily; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.strokeStyle = 'rgba(244,236,230,.28)'; c.lineWidth = 1.2; for (const e of [30, 60, -30, -60]) { c.beginPath(); let on = false; for (let k = 0; k <= 48; k++) { const z = k * Math.PI / 24, d = vai(soma(esc(up, Math.sin(e / 57.3)), esc(soma(esc(no, Math.cos(z)), esc(le_, Math.sin(z))), Math.cos(e / 57.3)))); if (d[2] > 0) { on ? c.lineTo(d[0] * R, -d[1] * R) : c.moveTo(d[0] * R, -d[1] * R); on = true; } else on = false; } c.stroke(); }
  c.fillStyle = '#f4ece6'; for (const [t, d] of [['N', no], ['L', esc(le_, -1)], ['S', esc(no, -1)], ['O', le_]]) { const p = vai(d); if (p[2] > 0.1) c.fillText(t, p[0] * R * 0.97, -p[1] * R - 13); }
  const marca = (d, cor, f) => { const p = vai(d); if (p[2] < 0.03) return; c.save(); c.translate(p[0] * R * 0.95, -p[1] * R * 0.95); c.strokeStyle = c.fillStyle = cor; c.lineWidth = 3; c.beginPath(); f(); c.stroke(); c.restore(); }, vel = n.pouso ? null : mod(m.velChao) > 1e-3 && m.altMar < 60 ? m.velChao : n.v;
  if (vel) { marca(vel.length && uni(vel), '#ffd27a', () => { c.arc(0, 0, 9, 0, 7); c.moveTo(0, -9); c.lineTo(0, -17); c.moveTo(9, 0); c.lineTo(17, 0); c.moveTo(-9, 0); c.lineTo(-17, 0); }); marca(uni(esc(vel, -1)), '#ffd27a', () => { c.arc(0, 0, 9, 0, 7); c.moveTo(-6, -6); c.lineTo(6, 6); c.moveTo(6, -6); c.lineTo(-6, 6); }); }
  if (m.alvo) marca(uni(sub(entre(n.astro, m.alvo, m.t).r, n.r)), '#ff9fb8', () => { c.rect(-9, -9, 18, 18); });
  c.restore(); c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-34, 0); c.lineTo(-13, 0); c.lineTo(0, 11); c.lineTo(13, 0); c.lineTo(34, 0); c.stroke(); c.strokeStyle = 'rgba(241,235,230,.5)'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
}

// ---------- painéis ----------
function abreFicha(f) { const a = $('ficha'); a.textContent = ''; a.hidden = false; ficha = null; const x = f(a); const l = el('div', 'linha'), b = el('button', '', 'Fechar'); b.onclick = fechaFicha; if (a.querySelector('.linha')) a.querySelector('.linha').append(b); else { l.append(b); a.append(l); } ficha = x || null; }
function fechaFicha() { $('ficha').hidden = true; ficha = null; foco = v.mapa ? foco : null; }
const tabela = (p, l) => { const t = el('table'), r = l.map(([a, b]) => { const tr = el('tr'), d = el('td', '', b); tr.append(el('td', '', a), d); t.append(tr); return d; }); p.append(t); return r; };
function abreGata() {
  abreFicha((a) => {
    a.append(el('h3', '', 'Pantera'), el('p', 'fraco', 'Gata de bordo, 4 anos, chefe de tudo')); const nota = el('p'); a.append(nota); const c = tabela(a, [['Coração'], ['Força G'], ['Peso agora'], ['Humor'], ['Vidas']]);
    return () => { const g = trip.gata, f = m.ga, x = [`${num(g.pulso)} bpm`, `${num(f, 1)} g`, `${num(4 * f, 1)} kg`, g.peso > 0.3 ? 'péssimo' : g.voa > 0.5 ? 'indignado' : eva ? 'vigia a janela' : 'julgando', '7 de 7']; x.forEach((t, k) => { if (c[k].textContent !== t) c[k].textContent = t; });
      const t = g.peso > 0.3 ? 'Achatada no banco, orelhas para trás. Gato é pequeno e aguenta a força melhor que gente, mas não perdoa.' : g.voa > 0.5 ? 'Sem peso, o reflexo de cair em pé não sabe para que lado é o chão. Ela gira, abre as patas e culpa você.' : m.n.pouso ? 'Caiu em pé, claro. Coração de gato bate umas 150 vezes por minuto: está tudo normal.' : 'Tudo em ordem. Ela finge que não liga.'; if (nota.textContent !== t) nota.textContent = t; };
  });
}
function abreCorpo(i) {
  if (i >= 4) return abreGata();
  i = limita(i, 0, 3); abreFicha((a) => {
    const f = PESSOAS[i]; a.append(el('h3', '', f.nome), el('p', 'fraco', `${f.papel}, ${f.idade} anos`)); const nota = el('p'); a.append(nota);
    const c = tabela(a, [['Coração'], ['Respiração'], ['Força G'], ['Líquido no corpo'], ['Músculo'], ['Osso do quadril'], ['Altura'], ['Enjoo'], ['Ânimo'], ['Radiação acumulada'], ['Radiação agora']]), e = el('button', '', ''); e.onclick = () => { trip.exercicio = !trip.exercicio; }; const l = el('div', 'linha'); l.append(e); a.append(l);
    return () => {
      const p = trip.p[i], x = [`${num(p.pulso)} bpm`, `${num(p.resp)} por min`, `${num(Math.hypot(trip.G.x, trip.G.y, trip.G.z), 1)} g`, `${num((p.plasma - 1) * 100, 1)}%`, `${num(p.musculo * 100, 1)}%`, `${num(p.osso * 100, 2)}%`, `${num(f.altura + p.alto / 100, 3)} m`, `${num(p.enjoo * 100)}%`, `${num(p.moral * 100)}%`, `${num(p.dose, 1)} mSv de 600`, `${num(radiacao(m, eva?.quem === i), 2)} mSv/dia`]; x.forEach((t, k) => { if (c[k].textContent !== t) c[k].textContent = t; }); c[9].className = p.dose > 600 ? 'perigo' : p.dose > 300 ? 'alerta' : '';
      const t = sintoma(p); if (nota.textContent !== t) nota.textContent = t; const q = trip.exercicio ? 'Exercício ligado (2 h/dia)' : 'Exercício desligado'; if (e.textContent !== q) e.textContent = q;
    };
  });
}
function sintoma(p) {
  if (!p.vivo) return 'Não resistiu à radiação.'; if (p.apagado) return 'Desmaiou: faltou sangue no cérebro. Volta em alguns segundos depois que a força cair e acorda sem entender nada.'; if (p.aguda > 700) return 'Síndrome aguda da radiação: náusea, vômito e queda das defesas. Precisa sair daqui já.';
  if (trip.G.z < -1.5) return 'O sangue corre para a cabeça. A vista fica vermelha e os olhos doem.'; if (p.carga > 0.72) return 'O coração não vence o peso do sangue. Primeiro somem as cores, depois as bordas da visão.'; if (Math.hypot(trip.G.x, trip.G.y, trip.G.z) > 3) return 'O peito pesa várias vezes o normal. Cada respiração é um exercício e a pele do rosto é puxada.';
  const s = []; if (p.enjoo > 0.3) s.push('O ouvido diz que está caindo e o olho diz que não: enjoo espacial, comum nos 3 primeiros dias.'); if (p.inchado > 0.4) s.push('O sangue subiu: rosto inchado, nariz entupido e pernas finas.'); if (p.tonto > 0.2) s.push('Voltou a ter peso. A cabeça gira e a pressão cai ao levantar.'); if (p.olhos > 0.25) s.push('A pressão no crânio mexeu na visão. Está usando óculos para ler.'); if (p.osso < 0.97) s.push('Os ossos perderam cálcio. Uma queda na volta pode quebrar o quadril.'); if (p.moral < 0.65) s.push('Saudade de casa, sono ruim e pavio curto.'); return s.join(' ') || 'Tudo em ordem.';
}
function abreAstro(a) {
  foco = v.mapa ? a : foco; if (a.pai) m.alvo = a; abreFicha((p) => {
    p.append(el('h3', '', a.nome), el('p', '', FATOS[a.id] || '')); const g = a.mu / a.R ** 2 / 0.00980665, d = () => mod(sub(entre(m.n.astro, a, m.t).r, m.n.r));
    const c = tabela(p, [['Distância', ''], ['Diâmetro', num(a.R * 2) + ' km'], ['Gravidade', num(g, g < 0.1 ? 3 : 2) + ' g'], ['Quem pesa 70 kg', 'sente ' + num(70 * g, g < 0.1 ? 1 : 0) + ' kg'], ['Temperatura', num(a.temp - 273) + ' °C'], ['Ar', a.ar ? (a.tipo === 'gasoso' ? 'sem chão' : num(a.ar.rho / 1.225, 2) + '× o da Terra') : 'quase nenhum'], ['Dia', dura(6.2832 / Math.abs(a.giro))]]); const l = el('div', 'linha');
    if (a !== m.n.astro && a.pai) { const b = el('button', 'forte', 'Viajar para cá'); b.onclick = () => abreViagem(a); l.append(b); } else if (a === m.n.astro && a.tipo === 'rochoso' && !m.n.pouso) { const b = el('button', 'forte', 'Pousar'); b.onclick = abrePouso; l.append(b); } p.append(l); return () => { const t = dist(d()); if (c[0].textContent !== t) c[0].textContent = t; };
  });
}
function caixa(f) { const d = $('caixa'); d.textContent = ''; f(d); if (!d.open) d.showModal(); d.scrollTop = 0; }
const fecha = () => $('caixa').close();
const rodape = (d, ...b) => { const r = el('div', 'fim'); for (const [t, f, c] of b) { const k = el('button', c, t); k.onclick = f; r.append(k); } d.append(r); };
function abreDestinos() {
  caixa((d) => { d.append(el('h3', '', 'Para onde?')); const l = el('div', 'lista dois'); for (const a of ASTROS) if (a.pai && a !== m.n.astro) { const b = el('button', a.nivel === 2 ? 'lua' : ''); b.append(el('span', '', a.nome), el('small', '', a.nivel === 2 ? 'lua ' + de(a.pai) : dist(mod(sub(entre(m.n.astro, a, m.t).r, m.n.r))))); b.onclick = () => abreViagem(a); l.append(b); } d.append(l); rodape(d, ['Fechar', fecha]); });
}
function abreViagem(a) {
  if (eva) return diz('Davi', 'Primeiro volta para a nave.'); if (a === m.n.astro) return diz('Davi', 'Já estamos aqui.');
  caixa((d) => { d.append(el('h3', '', 'Viagem ' + para(a)), el('p', 'fraco', 'Calculando as rotas…')); setTimeout(() => {
    const op = piloto.opcoes(a); d.lastChild.textContent = `${FATOS[a.id]} O piloto faz a viagem toda e para em órbita.`; const l = el('div', 'lista');
    for (const o of op) { const caro = !m.livre && o.dv && o.dv > m.deltaV * 0.93, b = el('button'); b.append(el('span', '', o.nome), el('small', '', o.dv ? `${o.espera > 3600 ? 'espera ' + dura(o.espera) + ', ' : ''}${dura(o.tof)} de viagem, gasta ${num(o.dv)} km/s${caro ? ' (falta combustível)' : ''}` : 'Mesma vizinhança: sai assim que puder.')); b.disabled = !!caro; b.onclick = () => { fecha(); fechaFicha(); m.alvo = a; m.warpAuto = true; piloto.viajar(a, o); sairMapa(); diz('Davi', `Rota ${para(a)} no computador. O relógio acelera sozinho nas partes longas.`); }; l.append(b); } d.append(l);
    if (!m.livre && m.n.comb < NAVE.tanque * 0.98) d.append(el('p', 'fraco', 'O tanque enche em 30 minutos com a nave pousada.'));
    const b = [['Outro destino', abreDestinos], ['Fechar', fecha]]; if (m.livre) b.unshift(['Ir num piscar', () => { fecha(); fechaFicha(); salta(a); }]); rodape(d, ...b);
  }, 40); });
}
// Atalho do modo exploração: aparece em órbita do destino, do lado do sol.
function salta(a) { cortina(); piloto.para(); const n = m.n, s = uni(sub(entre(a, ASTRO.sol, m.t).r, [0, 0, 0])), B = base(a, m.t), r = a.R + a.estac; n.pouso = null; n.astro = a; const lado = uni(soma(s, esc(uni(cruz(B.Y, s)), 0.8))), d = uni(soma(lado, esc(B.Y, 0.12))); n.r = esc(d, r); n.v = esc(uni(cruz(B.Y, d)), Math.sqrt(a.mu / r)); n.w = [0, 0, 0]; m.acel = 0; m.modo = 'pro'; { const Y = uni(n.v), Z = uni(plano(d, Y)); n.q = qBase(cruz(Y, Z), Y, Z); } m.warp = 1; m.g = [0, 0, 0]; m.ga = 0; m.avisa('influencia', { astro: a }); cam.d = 0.05; sairMapa(); guarda(true); }
function abrePouso() {
  const a = m.n.astro; if (a.tipo !== 'rochoso') return diz('Davi', 'Aqui não tem chão para pousar, só nuvem cada vez mais funda.'); if (m.n.pouso) return;
  caixa((d) => { d.append(el('h3', '', 'Pousar ' + em(a))); const l = el('div', 'lista'), vai = (x, nome) => { fecha(); fechaFicha(); m.warpAuto = true; piloto.pousar(x); sairMapa(); diz('Davi', `Descendo ${nome}. Cintos apertados.`); }, b0 = el('button'); b0.append(el('span', '', 'O lugar mais à mão'), el('small', '', 'Desce na rota atual, sem gastar tempo.')); b0.onclick = () => vai(null, 'no caminho'); l.append(b0);
    for (const x of LOCAIS) if (x.astro === a.id) { const b = el('button'); b.append(el('span', '', x.nome), el('small', '', x.texto)); b.onclick = () => m.livre ? caixa((e) => { e.append(el('h3', '', x.nome), el('p', '', x.texto)); rodape(e, ['Pousar num piscar', () => { fecha(); piloto.para(); pousaJa(x); }], ['Descer voando', () => vai(x.d, 'em ' + x.nome), 'forte']); }) : vai(x.d, 'em ' + x.nome); l.append(b); } d.append(l); rodape(d, ['Fechar', fecha]); });
}
function pousaJa(x) { cortina(); const a = ASTRO[x.astro], p = x.m && x.id !== 'alcantara' ? uni(soma(x.d, esc(uni(cruz([0, 1, 0], x.d)), -0.03 / a.R))) : x.d; m.n.v = [0, 0, 0]; m.pousaEm(a, p); amanhece(0.5, true); m.g = esc(uni(m.n.r), a.g0 / 0.00980665); m.avisa('pousou', { astro: a, d: p, vz: 1, vh: 0, incl: 0 }); sairMapa(); cam.d = 0.05; }
function abreMissoes() { caixa((d) => { d.append(el('h3', '', `Missões (${corpo.feitas.length} de ${MISSOES.length})`)); const u = el('ul', 'lista'); for (const x of MISSOES) { const ok = corpo.feitas.includes(x.id), l = el('li', 'missao' + (ok ? ' feita' : '')); l.append(el('span', '', ok ? '●' : '○'), el('span', '', x.nome), el('small', '', x.texto)); u.append(l); } d.append(u); const n = Object.entries(corpo.amostras); if (n.length) d.append(el('p', 'fraco', 'Amostras: ' + n.map(([a, q]) => `${ASTRO[a].nome} (${q})`).join(', '))); rodape(d, ['Fechar', fecha]); }); }
function abreMenu() {
  caixa((d) => {
    d.append(el('h3', '', 'Apogeu')); const t = el('dl', 'teclas'); for (const [a, b] of [['W S A D', 'apontar o nariz'], ['Q E', 'rolar'], ['R F', 'mais ou menos motor'], ['Z X', 'motor no máximo ou desligado'], ['G', 'liberar até 11 g (a tripulação sofre)'], ['T', 'segurar o giro'], [', .', 'tempo mais lento ou mais rápido'], ['M  V', 'mapa, trocar câmera'], ['B', 'sair da nave ou voltar'], ['Arrastar, roda', 'olhar em volta, aproximar']]) t.append(el('dt', '', a), el('dd', '', b)); d.append(t, el('p', 'fraco', 'O jogo guarda a viagem sozinho neste navegador.'));
    const s = el('button', '', som.ligado ? 'Som ligado' : 'Som desligado'); s.onclick = () => { som.liga(!som.ligado); s.textContent = som.ligado ? 'Som ligado' : 'Som desligado'; }; const mu = el('button', '', som.comMusica ? 'Música ligada' : 'Música desligada'); mu.onclick = () => { som.ligaMusica(!som.comMusica); mu.textContent = som.comMusica ? 'Música ligada' : 'Música desligada'; }; const g = el('button', '', m.sobrecarga ? 'Limite de 11 g' : 'Limite de 4 g'); g.onclick = () => { m.sobrecarga = !m.sobrecarga; g.textContent = m.sobrecarga ? 'Limite de 11 g' : 'Limite de 4 g'; }; const c = el('button', '', m.livre ? 'Modo exploração' : 'Modo realista'); c.onclick = () => { m.livre = !m.livre; c.textContent = m.livre ? 'Modo exploração' : 'Modo realista'; }; const l = el('div', 'linha'); l.style.marginTop = '12px'; l.append(s, mu, g, c); d.append(l);
    rodape(d, ['Voltar ao ponto seguro', () => { if (seguro) { carrega(seguro); guarda(); } fecha(); }], ['Continuar', fecha, 'forte']);
  });
}
function dicaFim() { $('falas').hidden = false; }

// ---------- a pé ----------
function saiDaNave() {
  const a = m.n.astro; if (!m.n.pouso) return; if (eva) { const p = mod(sub(eva.d, m.n.pouso.d)) * a.R; if (p > 0.06 && !m.livre) return diz('Téo', `A nave está a ${dist(p)}. Chega mais perto da escada.`); eva = null; v.eva = null; cam.d = 0.05; guarda(true); return; }
  if (a.id === 'venus') return diz('Lúcia', 'Lá fora faz 464 °C e a pressão esmaga um submarino. Ninguém sai.'); if (a.id === 'terra' && m.n.pouso.h <= 0) return diz('Téo', 'Pousamos no mar. Sem barco, sem passeio.');
  m.warp = 1; const d0 = m.n.pouso.d, e = uni(cruz([0, 1, 0], d0)), d = uni(soma(d0, esc(e, 0.014 / a.R))); const sl = praDentro(m.B, uni(sub(entre(a, ASTRO.sol, m.t).r, m.n.r))), fr = uni(maisK(uni(plano(esc(sl, -1), d)), cruz(d, uni(plano(sl, d))), 0.55));
  eva = { d, frente: fr, quem: 0, h: altura(a, d), vy: 0, ar: 0, vel: 0, passo: 0, giro: 0, max: 0, esforco: 0 }; cam.eaz = 0.35; cam.eel = 0.12; cam.ed = 0.0058; cam.azimute = 0; fechaFicha(); sairMapa();
  const g = a.g0 * 1000, p = trip.p[0]; diz('Iara', p.tonto > 0.35 ? 'Opa… o chão está balançando. Vou devagar.' : g < 0.5 ? 'Peso quase zero. Um pulo e eu demoro a voltar.' : g < 2.5 ? 'Traje de 100 quilos e pareço leve. Andar pulando é mais fácil!' : g < 5 ? 'Pé no chão. A poeira gruda em tudo.' : 'O traje pesa de verdade aqui. Não vou longe.');
}
function andaEva(dt) {
  const a = m.n.astro, g = a.g0 * 1000, tonto = trip.p[0].tonto, B = m.B, k = (tecla.KeyW || tecla.ArrowUp ? 1 : 0) - (tecla.KeyS || tecla.ArrowDown ? 1 : 0) - manche[1], l = (tecla.KeyD || tecla.ArrowRight ? 1 : 0) - (tecla.KeyA || tecla.ArrowLeft ? 1 : 0) + manche[0]; void B;
  const d = eva.d, corre = tecla.ShiftLeft || tecla.ShiftRight, quer = Math.min(1, Math.hypot(k, l)), alvo = quer * (corre ? 4.2 : 1.7) * (g > 8 ? 0.55 : 1) * (1 - 0.5 * tonto); const chao = eva.ar <= 0;
  if (quer > 0.1 && chao) { const f0 = uni(plano(eva.olha || eva.frente, d)), lado = cruz(f0, d), des = uni(soma(esc(f0, k), esc(lado, l))), t = 1 - Math.exp(-dt * 7), s = tonto > 0.2 ? Math.sin(tempo * 1.7) * tonto * 0.5 : 0; eva.frente = uni(plano(soma(soma(esc(eva.frente, 1 - t), esc(des, t)), esc(lado, s * dt * 3)), d)); }
  if (chao) eva.vel += (alvo - eva.vel) * (1 - Math.exp(-dt * (g < 2.5 ? 2.2 : 6)));
  if (eva.pula && chao) { eva.vy = 2.55 * (1 - 0.4 * tonto); eva.ar = 1e-7; eva.max = 0; } eva.pula = false;
  if (eva.ar > 0) { eva.ar += eva.vy * dt / 1000; eva.vy -= g * dt; if (eva.ar * 1000 > eva.max) eva.max = eva.ar * 1000; }
  const nd = uni(maisK(d, eva.frente, eva.vel * dt / 1000 / a.R)), nh = altura(a, nd); if (!chao || eva.ar) { eva.ar += eva.h - nh; if (eva.ar <= 0) { eva.ar = 0; eva.vy = 0; if (eva.max > 20 && corpo.pulo <= 20) diz('Téo', `${num(eva.max)} metros de pulo! Achei que você ia embora.`); corpo.pulo = Math.max(corpo.pulo, eva.max); som.bip(70, 0.12, 0.3); } }
  eva.d = nd; eva.chao = nh; eva.h = nh; eva.frente = uni(plano(eva.frente, nd)); { const q = Math.floor(eva.passo / Math.PI); eva.passo += eva.vel * dt * 2.3; if (Math.floor(eva.passo / Math.PI) !== q && !eva.ar && eva.vel > 0.15) C.perto.pisa(a, nd, nh, eva.frente, q % 2 ? 1 : -1); } eva.esforco += ((eva.vel / 4) - eva.esforco) * dt; v.eva = { d: nd, h: nh + eva.ar, giro: 0, frente: eva.frente, passo: eva.passo, vel: Math.min(1, eva.vel / 2.2), ar: suave(0, 0.0006, eva.ar) };
  const cl = localPerto(eva.d, 0.25); if (cl && !corpo.visitas.includes(cl.id)) { corpo.visitas.push(cl.id); diz(cl.nome, cl.texto); }
}
function finca() { if (!eva) return; const a = m.n.astro, d = uni(maisK(eva.d, eva.frente, 0.0016 / a.R)); corpo.bandeiras.push({ astro: a.id, d, giro: 0.5 }); C.bandeiras(corpo.bandeiras); som.bip(520, 0.25); diz('Iara', a.id === 'terra' ? 'Aqui já era nosso, mas ficou bonito.' : `Bandeira do Brasil ${em(a)}. Chora não, comandante.`); guarda(true); }
function coleta() { if (!eva) return; const id = m.n.astro.id; corpo.amostras[id] = (corpo.amostras[id] || 0) + 1; som.bip(880, 0.15); diz('Téo', corpo.amostras[id] > 1 ? `Mais um saquinho ${de(m.n.astro)}. Já são ${corpo.amostras[id]}.` : `Primeira amostra ${de(m.n.astro)}! A Pantera cheirou e não aprovou.`); }
function localPerto(d = m.n.pouso?.d, raio = 20) { if (!d) return null; for (const l of LOCAIS) if (l.astro === m.n.astro.id && distLocal(l, d) < raio) return l; return null; }

// ---------- eventos ----------
function eventos() {
  for (const e of m.eventos.splice(0)) {
    if (e.tipo === 'influencia' && e.astro.pai) { const a = e.astro; if (!corpo.vistos.includes(a.id) && a.id !== 'terra') { corpo.vistos.push(a.id); diz(a.nome, FATOS[a.id]); } }
    if (e.tipo === 'decolou') { trip.gMax = 0; guarda(true); corpo.saiuDe = e.astro.id; }
    if (e.tipo === 'pousou') { const a = e.astro; if (a.id !== 'terra') corpo.foraDeCasa = true; if (!corpo.vistos.includes(a.id)) { corpo.vistos.push(a.id); diz(a.nome, FATOS[a.id]); } for (const p of trip.p) if (a.id !== 'terra') p.moral = Math.min(1, p.moral + 0.12); som.bip(60, 0.4, 0.6); diz('Davi', e.vz > 4 ? `Pouso duro, ${num(e.vz, 1)} m/s. Desculpa a coluna de vocês.` : `Contato! Motor cortado. Estamos ${em(a)}.`); const l = localPerto(); if (l && !corpo.visitas.includes(l.id)) { corpo.visitas.push(l.id); setTimeout(() => diz(l.nome, l.texto), 3500); } guarda(true); }
    if (e.tipo === 'piloto') { if (!e.ok) diz('Davi', 'Não deu para completar. O comando é seu.', 'perigo'); else if (e.feito === 'viajar') { diz('Davi', `Chegamos: órbita ${de(e.alvo)}.${e.alvo.tipo === 'rochoso' ? ' Quando quiser descer, é só pedir.' : ''}`); guarda(true); } else if (e.feito === 'orbitar') { diz('Davi', 'Órbita estável. Daqui dá para ir a qualquer lugar.'); guarda(true); } }
    if (e.tipo === 'seco') { m.acel = 0; if (tempo - (corpo._seco || -99) > 10) { corpo._seco = tempo; diz('Téo', 'Tanque seco. Agora somos um satélite.', 'perigo'); } }
    if (e.tipo === 'perda') { eva = null; v.eva = null; marcaFim = tempo; som.bip(40, 1.2, 0.9, 'triangle'); }
  }
  for (const f of trip.falas.splice(0)) diz(f.quem.curto, f.t);
  const c = { m, trip, ...corpo }; for (const x of MISSOES) if (!corpo.feitas.includes(x.id) && x.ok(c)) { corpo.feitas.push(x.id); diz('Missão cumprida', x.nome); som.bip(660, 0.2); setTimeout(() => som.bip(990, 0.35), 160); guarda(); }
  if (marcaFim && tempo - marcaFim > 1.6) { marcaFim = 0; caixa((d) => { d.append(el('h3', '', m.fim === 'radiacao' ? 'Perdemos a tripulação' : 'Perdemos a nave'), el('p', '', PERDA[m.fim] || PERDA.queda)); if (m.fim === 'queda' && m.ultimoToque) d.append(el('p', 'fraco', `Descida a ${num(m.ultimoToque.vz)} m/s, de lado a ${num(m.ultimoToque.vh)} m/s, inclinada ${num(m.ultimoToque.incl)}°.`)); d.append(el('p', 'fraco', 'Ainda bem que era um simulador.')); rodape(d, ['Voltar ao último ponto seguro', () => { carrega(seguro); guarda(); fecha(); }, 'forte']); }); }
}

// ---------- comandos ----------
function assume() { if (piloto.ativo) { piloto.para(); diz('Davi', 'Piloto automático desligado. É com você.'); } }
function ritmo(k) { if (eva) return; m.warpAuto = false; const i = RITMOS.findIndex((x) => x >= (piloto.ativo && m.warp === 1 ? m.warpReal || 1 : m.warp)); m.warp = RITMOS[limita((i < 0 ? RITMOS.length - 1 : i) + k, 0, RITMOS.length - 1)]; if (k > 0 && m.warp > m.warpMax) { const t = m.warpMax; m.warp = [...RITMOS].reverse().find((x) => x <= t) || 1; if (tempo - (ritmo.u || -9) > 5) { ritmo.u = tempo; diz('', 'Perto do chão, no ar ou com o motor ligado o tempo não acelera mais que isso.'); } } }
function sairMapa() { v.mapa = false; foco = null; }
const ACAO = {
  orbitar() { if (piloto.ativo) return assume(); if (eva) return; m.warpAuto = true; m.modo = ''; piloto.orbitar(); som.bip(440, 0.1); }, viajar: () => eva ? diz('Davi', 'Primeiro volta para a nave.') : m.alvo && m.alvo !== m.n.astro && v.mapa ? abreViagem(m.alvo) : abreDestinos(), pousar: abrePouso, sair: saiDaNave,
  dia() { const t0 = m.t; if (!amanhece(0.35)) return; const dt = m.t - t0; for (let i = 0; i < 20; i++) trip.passo(dt / 20, 0.01, m); diz('', `Passaram ${dura(dt)} até o sol subir.`); guarda(); },
  mapa() { v.mapa = !v.mapa; if (v.mapa) { foco = m.n.astro; cam.mapa = Math.max(m.n.astro.R * 5, mod(m.n.r) * 3); if (eva) v.eva = null; } else foco = null; }, camera() { if (v.mapa) return sairMapa(); if (eva) return; if (modoCam === 'dentro') return entraCabine(); modoCam = modoCam === 'fora' ? 'dentro' : 'fora'; cam.olhaX = cam.olhaY = 0; },
  cabine() { if (modoCam === 'cabine') { modoCam = 'fora'; return; } return entraCabine(); },
  missoes: abreMissoes, menu: () => $('caixa').open ? fecha() : abreMenu(), lento: () => ritmo(-1), rapido: () => ritmo(1), corta() { assume(); m.acel = 0; }, mais() { assume(); m.acel = Math.min(1, m.acel + 0.2); }, pula() { if (eva) eva.pula = true; }, finca, coleta,
};
document.addEventListener('click', (e) => { const a = e.target.closest?.('[data-a]')?.dataset.a; if (a && jogando) { som.acorda(); ACAO[a](); e.target.blur?.(); } });
$('forca').oninput = (e) => { assume(); m.acel = +e.target.value / 100; }; $('forca').onchange = (e) => e.target.blur();
addEventListener('keydown', (e) => {
  if (!jogando || e.ctrlKey || e.altKey || e.metaKey) return; if ($('caixa').open) return; if (/^(INPUT|SELECT)$/.test(e.target.tagName) && /^(Arrow|Tab)/.test(e.code)) return; if (e.code === 'Space' && e.target.tagName === 'BUTTON' && !eva) return; const r = e.repeat; tecla[e.code] = true;
  const k = { KeyM: 'mapa', KeyV: 'camera', KeyI: 'cabine', KeyB: 'sair', Escape: 'menu', Comma: 'lento', Period: 'rapido' }[e.code]; if (k && !r) { e.preventDefault(); if (e.code === 'Escape' && !$('ficha').hidden) return fechaFicha(); return ACAO[k](); }
  if (eva) { if (e.code === 'Space') { e.preventDefault(); if (!r) eva.pula = true; } if (e.code === 'KeyF' && !r) finca(); if (e.code === 'KeyC' && !r) coleta(); return; }
  if (/^Key[WASDQERFZX]$/.test(e.code)) assume(); if (/^Key[WASDQE]$/.test(e.code)) m.modo = ''; if (e.code === 'KeyZ') m.acel = 1; if (e.code === 'KeyX') m.acel = 0; if (e.code === 'KeyT' && !r) { m.sas = !m.sas; diz('', m.sas ? 'Giro travado.' : 'Giro solto: a nave continua rodando sozinha.'); } if (e.code === 'KeyG' && !r) { m.sobrecarga = !m.sobrecarga; diz('Davi', m.sobrecarga ? 'Limite liberado até 11 g. Quem manda é você, quem sofre somos nós.' : 'Limite de volta a 4 g.'); }
});
addEventListener('keyup', (e) => { delete tecla[e.code]; }); addEventListener('blur', () => { tecla = {}; }); addEventListener('resize', () => C?.tamanho()); document.addEventListener('visibilitychange', () => { if (document.hidden && jogando) guarda(); });
const dedos = new Map(); let pinca = 0, toque = null;
$('tela').addEventListener('pointerdown', (e) => { dedos.set(e.pointerId, [e.clientX, e.clientY]); $('tela').setPointerCapture(e.pointerId); pinca = 0; toque = [e.clientX, e.clientY, performance.now()]; });
$('tela').addEventListener('pointerup', (e) => { if (C.interior && toque && Math.hypot(e.clientX - toque[0], e.clientY - toque[1]) < 9 && performance.now() - toque[2] < 500) tocaCabine(e.clientX, e.clientY); toque = null; });
$('tela').addEventListener('pointermove', (e) => { const p = dedos.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; dedos.set(e.pointerId, [e.clientX, e.clientY]); if (dedos.size > 1) { const [a, b] = [...dedos.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinca) zoom(pinca / d); pinca = d; return; } const k = 0.005; if (v.mapa) { cam.maz -= dx * k; cam.mel = limita(cam.mel + dy * k, -1.5, 1.5); } else if (eva) { cam.azimute = dx * k * -1 + (cam.azimute || 0); cam.eel = limita(cam.eel + dy * k, -0.35, 1.3); } else if (modoCam === 'cabine') { cam.olhaX += dx * k * 0.6; cam.olhaY = limita(cam.olhaY + dy * k * 0.6, -1.2, 1.3); } else if (modoCam === 'dentro') { cam.olhaX = limita(cam.olhaX + dx * k * 0.6, -1.6, 1.6); cam.olhaY = limita(cam.olhaY + dy * k * 0.6, -1, 1); } else { cam.az += dx * k; cam.el = limita(cam.el + dy * k, -1.5, 1.5); } });
for (const t of ['pointerup', 'pointercancel']) $('tela').addEventListener(t, (e) => { dedos.delete(e.pointerId); pinca = 0; });
function zoom(f) { if (v.mapa) cam.mapa = limita(cam.mapa * f, (foco || m.n.astro).R * 1.3, 1.6e10); else if (eva) cam.ed = limita(cam.ed * f, 0.0025, 0.04); else if (modoCam === 'fora') cam.d = limita(cam.d * f, 0.022, 30); }
$('tela').addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
{ const M = $('manche'), i = M.firstElementChild, mexe = (e) => { const r = M.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, d = Math.max(1, Math.hypot(x, y)); manche = [x / d, y / d]; i.style.transform = `translate(${manche[0] * 34}px, ${manche[1] * 34}px)`; if (jogando && !eva && Math.hypot(x, y) > 0.3) { assume(); m.modo = ''; } }; M.addEventListener('pointerdown', (e) => { M.setPointerCapture(e.pointerId); mexe(e); M.onpointermove = mexe; }); for (const t of ['pointerup', 'pointercancel']) M.addEventListener(t, () => { M.onpointermove = null; manche = [0, 0]; i.style.transform = ''; }); }

// ---------- cabine ----------
let pedeCab = null, cabPsi = 0;
const COMIDA = {
  feijoada: ['Feijoada de saquinho. A couve ganhou vida própria!', 'Arroz não tem. Sem gravidade, arroz vira enxame.'],
  acai: ['Açaí pelo canudo. Juro que funciona.', 'Açaí com granola? No espaço é sem. Farelo entra nos olhos.'],
  farofa: ['Abri a farofa. Agora ela mora no filtro de ar.', 'Avisaram para não abrir. Valeu cada grão.'],
  cafe: ['Café de canudinho. Está quente, e é o que importa.', 'Sem espuma: aqui as bolhas não sobem.'],
  tapioca: ['Tapioca não solta farelo. Por isso astronauta gosta de tortilha.', 'Enrolei o que tinha e deu certo.'],
  pao: ['Pão de queijo inteiro na boca: zero farelo.', 'Engenharia mineira, aprovada para voo.'],
  brigadeiro: ['Brigadeiro em órbita. Melhor dia da missão.', 'O granulado fugiu… achei. Comi.'],
  suco: ['Bebi a bolha inteira!', 'O suco vira bola porque a água se agarra nela mesma.'],
};
// Mude o v= ao mexer na cabine: ela chega depois da página, e o navegador guardaria a antiga.
function carregaCabine() { return pedeCab ||= import('./cabine.js?v=2').then(async ({ Cabine }) => { const c = new Cabine(C.r, C.q); await c.carrega(() => C.alvo); C.cabine = c; return c; }).catch((e) => { console.error('cabine', e); pedeCab = null; }); }
function naCabine(liga) { document.body.classList.toggle('cabine', liga); C.interior = liga ? C.cabine : null; }
async function entraCabine() {
  if (eva) return diz('Téo', 'Volta para a nave primeiro.'); if (v.mapa) sairMapa(); cam.olhaX = cam.olhaY = 0; if (!C.cabine) { diz('', 'Abrindo a escotilha…'); if (!await carregaCabine()) return diz('', 'A escotilha emperrou. Tente de novo.'); if (eva) return; }
  // A janela do fundo começa virada para o astro mais perto.
  const u = qRot(qConj(m.n.q), esc(uni(m.n.r), -1)); cabPsi = m.n.pouso || Math.hypot(u[0], u[2]) < 0.2 ? 0 : Math.atan2(-u[0], -u[2]) + Math.asin(Math.min(1, m.n.astro.R / mod(m.n.r))) * 0.9; modoCam = 'cabine'; if (!entraCabine.ja) { entraCabine.ja = true; diz('Lúcia', m.ga < 0.02 ? 'Entra! Cuidado com a comida voando.' : 'Entra! Está tudo no lugar… até desligarem o motor.'); }
}
function tocaCabine(x, y) {
  const q = C.cabine.toca(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); if (!q) return;
  if (q.comida) { const c = q.comida; if (m.ga > 2) return diz('Téo', 'Com esse peso todo, nem mastigar dá.'); const vivos = trip.p.map((p, i) => i).filter((i) => trip.p[i].vivo && trip.p[i].apagado <= 0); if (!vivos.length) return; const i = vivos.sort((a, b) => C.cabine.gente[a].bocaEm().distanceTo(c.g.position) - C.cabine.gente[b].bocaEm().distanceTo(c.g.position))[0], p = trip.p[i]; if (p.enjoo > 0.5) return diz(p.f.curto, 'Agora não… meu estômago ficou em outra órbita.'); C.cabine.come(c, i); setTimeout(() => { p.moral = Math.min(1, p.moral + 0.03); som.bip(c.tipo === 'suco' || c.tipo === 'cafe' ? 240 : 150, 0.09, 0.12); const L = COMIDA[c.tipo]; diz(p.f.curto, L[tocaCabine.k = ((tocaCabine.k || 0) + 1) % L.length]); }, 1500); return; }
  if (q.gata) { som.bip(520, 0.16, 0.07, 'triangle'); setTimeout(() => som.bip(690, 0.22, 0.06, 'triangle'), 130); const L = m.ga < 0.02 ? ['Miau. (Alguém me vira para baixo.)', 'Mrrr. (O pão de queijo passou por aqui e não parou.)', 'Miau! (Cadê o chão?)'] : ['Miau. (A mesa é minha.)', 'Mrrr.', 'Miau? (Já chegamos?)']; return diz('Pantera', L[Math.floor(Math.random() * L.length)]); }
  abreCorpo(q.pessoa);
}
function dadosCabine() { const a = m.n.astro, n = m.n; return { hora: paraData(m.t).toLocaleTimeString('pt-BR', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' }) + ' UTC', cor: a.id === 'terra' ? '#3a6ea8' : a.id === 'marte' ? '#b5603a' : a.id === 'lua' || a.id === 'mercurio' ? '#8d8a86' : '#b79a72', voo: [['Perto de', a.nome], ['Altitude', dist(m.altMar)], ['Velocidade', n.pouso ? '0 m/s' : veloc(mod(n.v))], ['Força G', num(m.ga, 2) + ' g'], ['Motor', num(m.empuxo * 100) + '%'], ['Tanque', num(n.comb / NAVE.tanque * 100) + '%']], vida: [['Ar', '101 kPa'], ['Oxigênio', '20,9%'], ['Cabine', '22 °C'], ['Radiação', num(radiacao(m), 2) + ' mSv/dia'], ['Água', '94% reciclada'], ['Pantera', num(trip.gata.pulso) + ' bpm']], pulsos: trip.p.map((p) => p.pulso) }; }

// ---------- câmera ----------
function camera(dt) {
  const n = m.n, a = n.astro; $('janela').hidden = true; v.dentro = false; if ((modoCam === 'cabine' && !v.mapa && !eva) !== !!C.interior) naCabine(!C.interior && !!C.cabine); v.fov = 55; v.exp = 1.12 + 0.18 * (C.dia || 0);
  if (v.mapa) { const f = foco || a, c = entre(a, f, m.t).r, cz = Math.cos(cam.mel), z = [cz * Math.cos(cam.maz), Math.sin(cam.mel), cz * Math.sin(cam.maz)], x = uni(cruz([0, 1, 0], z)); v.cam = maisK(c, z, cam.mapa); v.q = qBase(x, cruz(z, x), z); return; }
  if (eva) {
    const B = m.B, d = eva.d, f = uni(plano(eva.olha || eva.frente, d)); let o = f; if (cam.azimute) { o = uni(qRot(qEixo(d, cam.azimute), f)); cam.azimute = 0; } eva.olha = o; const tr = esc(o, -1), dir = soma(esc(tr, Math.cos(cam.eel)), esc(d, Math.sin(cam.eel))), alvo = esc(d, a.R + eva.h + eva.ar + 0.00105), lado = cruz(o, d); eva.longe = cam.ed; let p = maisK(maisK(alvo, dir, cam.ed), lado, cam.ed * 0.14); const pu = uni(p), hm = altura(a, pu) + a.R + 0.0005; if (mod(p) < hm) p = esc(pu, hm); const t = trip.p[0].tonto; v.cam = praFora(B, p); const z = uni(praFora(B, sub(p, maisK(alvo, lado, cam.ed * 0.14)))), y0 = praFora(B, d), x = uni(cruz(y0, z)); v.q = qMul(qBase(x, cruz(z, x), z), qEixo([0, 0, 1], Math.sin(tempo * 0.9) * 0.12 * t)); return;
  }
  const treme = Math.min(1, (m.empuxo * 0.25 + Math.min(1, m.rhoV / 20000) * 0.8) * (m.densidade(a, m.altMar) > 1e-4 ? 1 : 0.35)), s = (k) => Math.sin(tempo * k) * treme;
  if (modoCam === 'cabine') { const K = C.cabine, g = qMul(n.q, qEixo([0, 1, 0], cabPsi)), sl = qRot(qConj(g), uni(sub(entre(a, ASTRO.sol, m.t).r, n.r))); K.quadro(dt, { g: m.ga, sol: sl, luz: Math.min(1, C.luz.intensity / 3.4), trip, olhaX: cam.olhaX, olhaY: cam.olhaY, asp: innerWidth / innerHeight, treme: m.empuxo > 0 || m.rhoV > 100 ? treme : 0, dados: dadosCabine }); v.dentro = true; v.fov = K.c.fov; v.cam = maisK(n.r, qRot(n.q, [0, 1, 0]), 0.0045); v.q = qMul(g, K.c.quaternion.toArray()); return; }
  if (modoCam === 'dentro') { const X = qRot(n.q, [1, 0, 0]), Y = qRot(n.q, [0, 1, 0]), Z = qRot(n.q, [0, 0, 1]); v.dentro = true; $('janela').hidden = false; v.fov = 68; v.cam = maisK(n.r, Y, 0.0065); v.q = qMul(qMul(qMul(qBase(X, Z, esc(Y, -1)), qEixo([0, 1, 0], cam.olhaX)), qEixo([1, 0, 0], cam.olhaY)), qEixo([0, 0, 1], s(71) * 0.004)); v.cam = maisK(v.cam, X, s(83) * 4e-6); return; }
  const u = uni(n.r), e = uni(Math.abs(u[1]) > 0.999 ? cruz([1, 0, 0], u) : cruz([0, 1, 0], u)), f = cruz(u, e), dir = soma(esc(u, Math.sin(cam.el)), esc(soma(esc(e, Math.cos(cam.az)), esc(f, Math.sin(cam.az))), Math.cos(cam.el))); let p = maisK(n.r, dir, cam.d);
  if (a.tipo === 'rochoso' && mod(p) - a.R < 30) { const pu = uni(p), h = altura(a, m.dirCorpo(p)) + a.R + 0.0016; if (mod(p) < h) p = esc(pu, h); } v.cam = soma(p, esc(e, s(77) * cam.d * 0.0025)); const z = uni(sub(p, n.r)), x = uni(cruz(u, z)); const y = cruz(z, x); v.q = qBase(x, y, z); v.cam = maisK(v.cam, y, -cam.d * 0.1); if (a.tipo === 'rochoso' && mod(v.cam) - a.R < 1) { const pu = uni(v.cam), h = altura(a, m.dirCorpo(v.cam)) + a.R + 0.001; if (mod(v.cam) < h) v.cam = esc(pu, h); } void dt;
}
// Nomes sobre a tela: astros no mapa, lugares no chão, a própria nave.
const rotulos = new Map();
function marcas() {
  const usa = new Set(), caixas = [], poe = (k, t, c, p, f) => { const s = p && C.tela(p); if (!s || s[0] < -50 || s[1] < 0 || s[0] > innerWidth + 50 || s[1] > innerHeight) return; for (const b of caixas) if (Math.abs(b[0] - s[0]) < 74 && Math.abs(b[1] - s[1]) < 17) return; caixas.push(s); usa.add(k); let e = rotulos.get(k); if (!e) { e = el('button'); e.tabIndex = -1; $('marcas').append(e); rotulos.set(k, e); } if (e.textContent !== t) e.textContent = t; e.className = c; e.onclick = f; e.style.transform = `translate(${s[0].toFixed(1)}px, ${s[1].toFixed(1)}px) translate(-5px, -50%)`; };
  if (jogando && v.mapa) { poe('nave', 'Apogeu', 'nave', sub(m.n.r, v.cam), () => { foco = m.n.astro; }); const f = foco || m.n.astro, ordem = [f, m.alvo, ...ASTROS].filter(Boolean); for (const a of new Set(ordem)) { const p = sub(entre(m.n.astro, a, m.t).r, v.cam); if (a.nivel === 2 && a !== f && mod(p) > a.aKm * 25) continue; poe(a.id, a.nome, a === m.alvo ? 'alvo' : '', p, () => { abreAstro(a); cam.mapa = Math.max(a.R * 6, a.nivel === 2 ? a.R * 8 : 0, a.pai ? 0 : 3 * UA); }); } }
  else if (jogando && m.altMar < m.n.astro.R * 4) { const a = m.n.astro, B = m.B, up = v.cam; for (const l of LOCAIS) { if (l.astro !== a.id) continue; l.h ??= altura(a, l.d); const q = praFora(B, esc(l.d, a.R + l.h + 0.004)), p = sub(q, up), D = mod(p); if (dot(uni(q), uni(p)) > -0.02 && D > 8 || D < 0.3 || D > a.R * 3) continue; poe('l' + l.id, `${l.nome.split(',')[0]}, ${dist(D)}`, 'lugar', p, () => { m.altChao > 1 ? abrePouso() : diz(l.nome, l.texto); }); } if (eva) { const p = sub(maisK(m.n.r, uni(m.n.r), 0.006), v.cam); if (mod(p) > 0.045) poe('nave', 'Nave, ' + dist(mod(p)), 'nave', p); } }
  for (const [k, e] of rotulos) if (!usa.has(k)) { e.remove(); rotulos.delete(k); }
}

// ---------- laço ----------
let ant = 0, quadros = 0, soma_ = 0, ultHud = 0, ultGuarda = 0, ultTam = 0;
function laco(t) {
  requestAnimationFrame(laco); const real = (t - ant) / 1000 || 0.016, dt = Math.min(0.05, real); ant = t; tempo += dt;
  try { quadro(dt); } catch (e) { if (!laco.err) { laco.err = 1; console.error(e); diz('', 'Algo falhou no jogo. A viagem está guardada; recarregue a página.', 'perigo'); } }
  // Resolução acompanha o fôlego do computador.
  if (real < 1.5) { quadros++; soma_ += real; } if (quadros > 50 || soma_ > 3) { const md = soma_ / quadros * 1000; quadros = soma_ = 0; if (tempo - ultTam > 4) { const p = C.q.px, piso = Math.min(C.teto, 0.8); if (md > 30 && p > 1.01) C.q.px = Math.max(1, p * 0.84); else if (md > 34 && C.q.aa > 2) { C.q.aa = 2; ultTam = tempo; C.tamanho(); } else if (md > 38 && p > piso) C.q.px = Math.max(piso, p * 0.9); else if (md < 17.5 && p < C.teto && !C.subiu) { C.q.px = Math.min(C.teto, p * 1.12); C.subiu = md > 15; } if (C.q.px !== p) { ultTam = tempo; C.tamanho(); } } }
}
function quadro(dt) {
  const parado = $('caixa').open;
  if (jogando && !parado && !m.fim) {
    const t0 = m.t, des = trip.desmaiado, c = (a, b) => (tecla[a] ? 1 : 0) - (tecla[b] ? 1 : 0);
    if (!eva) {
      m.giroCmd = des ? [0, 0, 0] : [c('KeyS', 'KeyW') + manche[1], c('KeyE', 'KeyQ'), c('KeyA', 'KeyD') - manche[0]]; if (!des && !piloto.ativo) m.acel = limita(m.acel + (c('KeyR', 'KeyF')) * dt * 0.6, 0, 1);
      if (des && m.acel > 0 && !piloto.ativo) { corte += dt; if (corte > 4) { corte = 0; m.acel = 0; m.modo = ''; diz('Computador', 'Piloto sem resposta. Motor cortado.', 'perigo'); } } else corte = 0; m.quadro(dt);
    } else { m.warp = 1; m.warpReal = 1; m.avanca(dt); if (!v.mapa) andaEva(dt); }
    trip.passo(m.t - t0, dt, m, eva ? eva.quem : -1, eva?.esforco || 0); if (m.gToque) { trip.gMax = m.gToque; m.gToque = 0; } eventos();
  } else if (jogando && !parado) eventos();
  else if (!jogando) { m.segue(); cam.az += dt * 0.02; }
  camera(dt); const u = C.final.uniforms, f = trip.fx, x = v.mapa ? 0 : 1; u.uTunel.value = f.tunel * x; u.uCinza.value = f.cinza * x; u.uVerm.value = f.verm * x; u.uTurvo.value = f.turvo * x; C.desenha(m, v, dt);
  if (jogando) { som.musica(dt, m.n.astro, m.empuxo); marcas(); const ar = m.densidade(m.n.astro, m.altMar); som.quadro(dt, { empuxo: m.empuxo, ar: ar > 1e-3, fora: !!eva, vento: m.rhoV / 30000, carga: trip.voo.carga || 0, pulso: trip.voo.pulso }); if (++quadro.k % 2 === 0 && !C.interior) rostos.quadro(trip, tempo); if (tempo - ultHud > 0.09) { ultHud = tempo; hud(); } if (tempo - ultGuarda > 15 && !parado) { ultGuarda = tempo; guarda(); } }
}
quadro.k = 0;
if (location.hostname === 'localhost') window.jogo = { get m() { return m; }, get C() { return C; }, get trip() { return trip; }, get eva() { return eva; }, get corpo() { return corpo; }, v, cam, ACAO, quadro, salta, pousaJa, LOCAIS, ASTRO, piloto: () => piloto, tecla: () => tecla, toca: tocaCabine, deLatLon, paraLatLon };
abre().catch((e) => { console.error(e); $('carrega').textContent = 'Não consegui carregar os dados do jogo. Recarregue a página.'; });
