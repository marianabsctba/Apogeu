// Missões, curiosidades dos astros e textos curtos do jogo.
import { ASTRO, deLatLon } from './astros.js';
import { LOCAIS } from './locais.js';
import { mod, sub, dot } from './vetor.js';

export const FATOS = {
  sol: 'Guarda 99,8% da massa do sistema solar. A luz que sai da superfície leva pouco mais de 8 minutos até a Terra.',
  mercurio: 'O dia vai a 430 °C e a noite cai a −180 °C. Um dia solar aqui dura dois anos mercurianos.',
  venus: 'Chão a 464 °C, com pressão 92 vezes a da Terra. Gira ao contrário e tão devagar que o dia é mais longo que o ano.',
  terra: 'O único lugar conhecido com gente, samba e pão de queijo. Três quartos da superfície são água.',
  lua: 'Mostra sempre a mesma face para a Terra e se afasta 3,8 cm por ano. Sem ar, a pegada fica por milhões de anos.',
  marte: 'Tem o maior vulcão e um dos maiores cânions conhecidos. O pôr do sol é azulado.',
  ceres: 'O maior corpo do cinturão de asteroides e o único planeta anão do sistema solar interno. As manchas claras são sais.',
  jupiter: 'Cabe mais de 1.300 Terras dentro. A Grande Mancha Vermelha é uma tempestade maior que a Terra.',
  io: 'O mundo mais vulcânico que se conhece, amassado pela maré de Júpiter. A radiação mata em poucos dias.',
  europa: 'Debaixo do gelo deve haver um oceano com mais água que todos os mares da Terra juntos.',
  ganimedes: 'A maior lua do sistema solar, maior que Mercúrio, e a única com campo magnético próprio.',
  calisto: 'Uma das superfícies mais antigas e cheias de crateras. Fica fora do pior da radiação de Júpiter.',
  saturno: 'Menos denso que a água. Os anéis têm centenas de milhares de quilômetros de largura e, em geral, dezenas de metros de espessura.',
  encelado: 'Solta jatos de água do oceano interno pelo polo sul. Um pulo aqui dura quase meio minuto.',
  tita: 'Única lua com ar denso. Chove metano, e há lagos de metano e etano perto dos polos.',
  japeto: 'Metade escura como carvão, metade clara como neve, com uma cordilheira bem em cima do equador.',
  urano: 'Gira deitado, com o eixo inclinado 98 graus. Cada polo passa 42 anos no sol e 42 no escuro.',
  miranda: 'Pequena e toda remendada. Tem um paredão, Verona Rupes, com altura estimada de até 20 km.',
  titania: 'A maior lua de Urano, com cânions de centenas de quilômetros abertos quando o interior congelou.',
  netuno: 'Tem os ventos mais rápidos medidos no sistema solar, acima de 2.000 km/h. Foi achado no papel antes do telescópio.',
  tritao: 'Gira ao contrário do planeta, sinal de que foi capturado. Tem gêiseres de nitrogênio a −235 °C.',
  plutao: 'Tem um coração de nitrogênio congelado com quase mil quilômetros. Um ano daqui dura 248 dos nossos.',
  caronte: 'Tem metade do diâmetro de Plutão. Os dois se encaram o tempo todo, sempre com a mesma face.',
};
const local = (id) => LOCAIS.find((l) => l.id === id);
export const distLocal = (l, d) => Math.acos(Math.max(-1, Math.min(1, dot(l.d || deLatLon(l.lat, l.lon), d)))) * ASTRO[l.astro].R;
// c: { m, trip, pouso (astro), perto(id), bandeira, amostra, pulo, foraDeCasa }
const M = (id, nome, texto, ok) => ({ id, nome, texto, ok });
const pousou = (c, id) => c.m.n.pouso && c.m.n.astro.id === id, vivo = (c) => !c.m.fim;
export const MISSOES = [
  M('decola', 'Sair do chão', 'Decole de Alcântara. Use “Entrar em órbita” ou segure R e vá na mão.', (c) => !c.m.n.pouso && c.m.altChao > 1),
  M('orbita', 'Cair sem bater', 'Entre em órbita da Terra, com o ponto mais baixo acima de 150 km.', (c) => { const o = c.m.orb; return !c.m.n.pouso && c.m.n.astro.id === 'terra' && o.e < 1 && o.rp > 6521; }),
  M('lua', 'Um pequeno passo', 'Pouse na Lua.', (c) => pousou(c, 'lua')),
  M('bandeira', 'Verde e amarelo', 'Saia da nave e finque a bandeira na Lua.', (c) => c.bandeiras.some((b) => b.astro === 'lua')),
  M('apollo', 'Visita ao museu', 'Pouse a menos de 20 km de onde a Apollo 11 desceu.', (c) => pousou(c, 'lua') && distLocal(local('apollo11'), c.m.dirCorpo()) < 20),
  M('volta', 'Todo mundo em casa', 'Volte da Lua ou de mais longe e pouse na Terra com a tripulação viva.', (c) => c.foraDeCasa && pousou(c, 'terra') && vivo(c)),
  M('marte', 'Areia vermelha', 'Pouse em Marte.', (c) => pousou(c, 'marte')),
  M('amostras', 'Coleção de pedras', 'Junte amostras do solo de três mundos.', (c) => Object.keys(c.amostras).length >= 3),
  M('venus', 'Forno de pizza', 'Pouse em Vênus. Sair da nave, nem pensar.', (c) => pousou(c, 'venus')),
  M('europa', 'Gelo sobre o mar', 'Pouse em Europa e saia antes de passar de 1 sievert.', (c) => c.saiuDe === 'europa' && c.trip.p.every((p) => p.aguda < 1000)),
  M('pulo', 'Salto sem pressa', 'Dê um pulo que suba mais de 20 metros.', (c) => c.pulo > 20),
  M('aneis', 'De frente para os anéis', 'Entre em órbita de Saturno ou de uma das luas dele.', (c) => { const a = c.m.n.astro; return (a.id === 'saturno' || a.pai?.id === 'saturno') && c.m.orb.e < 1; }),
  M('tita', 'Praia de metano', 'Pouse em Titã.', (c) => pousou(c, 'tita')),
  M('luz', 'Quatro horas de silêncio', 'Fique tão longe que um oi leva mais de 4 horas para chegar na Terra.', (c) => c.trip.luz > 14400),
  M('plutao', 'O coração gelado', 'Pouse em Plutão.', (c) => pousou(c, 'plutao')),
];
export const PERDA = {
  queda: 'A nave bateu forte demais no chão. Pouso bom é abaixo de 6 m/s e com o nariz para cima.', calor: 'O casco passou de 2.600 K e cedeu. Entre no ar mais devagar ou num ângulo mais raso.',
  pressao: 'A pressão do gigante gasoso esmagou o casco. Ali não existe chão para pousar.', sol: 'Perto demais do Sol. O casco derreteu.', impacto: 'O trem de pouso não aguentou a pancada.', radiacao: 'A tripulação recebeu uma dose fatal de radiação. Em Io e Europa, cada dia conta.',
};
