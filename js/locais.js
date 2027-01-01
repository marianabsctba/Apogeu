// Lugares para visitar: coordenadas reais de pousos históricos e de relevos famosos.
// m: modelo que aparece no chão (ou nada).
const L = (id, astro, lat, lon, nome, m, texto) => ({ id, astro, lat, lon, nome, m, texto });
export const LOCAIS = [
  L('alcantara', 'terra', -2.373, -44.396, 'Alcântara, Maranhão', 'base', 'Centro de lançamento brasileiro, a pouco mais de 2° da linha do Equador. Ali o giro da Terra dá um empurrão extra de 465 m/s para quem decola rumo ao leste.'),
  L('atacama', 'terra', -24.627, -70.404, 'Deserto do Atacama', null, 'Um dos lugares mais secos da Terra. O céu limpo atraiu alguns dos maiores telescópios do mundo, e o solo serve de ensaio para Marte.'),
  L('everest', 'terra', 27.95, 86.8, 'Himalaia', null, 'A cordilheira mais alta da Terra, erguida pela colisão da Índia com a Ásia. Ainda cresce alguns milímetros por ano.'),
  L('apollo11', 'lua', 0.674, 23.473, 'Apollo 11, Mar da Tranquilidade', 'lunar', 'Em 20 de julho de 1969, Neil Armstrong e Buzz Aldrin caminharam aqui por cerca de duas horas e meia. A base do módulo continua no lugar.'),
  L('apollo17', 'lua', 20.191, 30.772, 'Apollo 17, Taurus-Littrow', 'lunar', 'Última vez que alguém pisou na Lua, em dezembro de 1972. Harrison Schmitt, geólogo, achou aqui um solo laranja de vidro vulcânico.'),
  L('tycho', 'lua', -43.3, -11.36, 'Cratera Tycho', null, 'Cratera jovem, de uns 108 milhões de anos. Os raios claros que saem dela se espalham por boa parte da face visível e dá para ver da Terra.'),
  L('change4', 'lua', -45.457, 177.588, "Chang'e 4, lado oculto", 'sonda', 'Primeiro pouso no lado oculto da Lua, em janeiro de 2019. Daqui a Terra nunca aparece no céu.'),
  L('viking1', 'marte', 22.27, -47.95, 'Viking 1, Chryse Planitia', 'sonda', 'Primeira sonda a funcionar por anos na superfície de Marte, a partir de 20 de julho de 1976.'),
  L('curiosity', 'marte', -4.5895, 137.4417, 'Curiosity, cratera Gale', 'jipe', 'O jipe Curiosity pousou aqui em agosto de 2012 e encontrou sinais de um lago antigo, com condições para vida microbiana.'),
  L('perseverance', 'marte', 18.4447, 77.4508, 'Perseverance, cratera Jezero', 'jipe', 'Delta de um rio que secou há bilhões de anos. O Perseverance guarda amostras, e o helicóptero Ingenuity fez daqui o primeiro voo motorizado em outro planeta.'),
  L('olympus', 'marte', 17.2, -132.2, 'Monte Olimpo', null, 'O maior vulcão conhecido do sistema solar: cerca de 21 km acima do nível de referência e 600 km de largura. A encosta é tão suave que quase não se percebe a subida.'),
  L('marineris', 'marte', -13.2, -65.5, 'Valles Marineris', null, 'Um sistema de cânions de 4 mil km de comprimento e até 7 km de profundidade. Na Terra, atravessaria o Brasil de ponta a ponta.'),
  L('venera13', 'venus', -7.5, 303, 'Venera 13', 'sonda', 'Em março de 1982 esta sonda soviética resistiu 127 minutos a 457 °C e 89 atmosferas, e mandou fotos coloridas do chão de Vênus.'),
  L('caloris', 'mercurio', 30.5, 170.2, 'Bacia Caloris', null, 'Impacto de 1.550 km de largura. O choque foi tão forte que embaralhou o terreno do outro lado do planeta.'),
  L('occator', 'ceres', 19.82, 239.33, 'Cratera Occator', null, 'Os pontos brilhantes de Ceres são sais deixados por salmoura que subiu de um reservatório subterrâneo.'),
  L('pele', 'io', -18.7, 104.7, 'Vulcão Pele', null, 'Io é o corpo com mais vulcões ativos que se conhece. A pluma do Pele chega a 300 km de altura e pinta um anel vermelho de enxofre.'),
  L('conamara', 'europa', 9.7, 87.3, 'Conamara Chaos', null, 'Placas de gelo quebradas e recongeladas, como um quebra-cabeça. Debaixo delas deve existir um oceano com mais água que todos os mares da Terra.'),
  L('valhalla', 'calisto', 14.7, 304, 'Bacia Valhalla', null, 'Anéis concêntricos com até 3.800 km de largura, em uma das superfícies mais antigas do sistema solar.'),
  L('tigre', 'encelado', -84, 60, 'Listras de tigre', null, 'Fendas mornas no polo sul que jogam jatos de água do oceano interno para o espaço. A Cassini voou por dentro deles e sentiu sal e compostos orgânicos.'),
  L('huygens', 'tita', -10.573, 167.66, 'Huygens, Titã', 'sonda', 'O pouso mais distante já feito: 14 de janeiro de 2005. As fotos mostram pedras de gelo arredondadas, roladas por rios de metano.'),
  L('kraken', 'tita', 71, 47, 'Margem do Kraken Mare', null, 'O maior mar de Titã, feito de metano e etano líquidos. É o único outro lugar conhecido com mares na superfície.'),
  L('verona', 'miranda', -17.6, 346.4, 'Verona Rupes, no topo', null, 'Um penhasco de cerca de 20 km de altura. Com a gravidade fraca de Miranda, uma queda do topo levaria uns dez minutos.'),
  L('sputnik', 'plutao', 20, 178, 'Sputnik Planitia', null, 'A metade esquerda do coração de Plutão: uma geleira de nitrogênio que se renova por baixo e não tem nenhuma cratera.'),
];
