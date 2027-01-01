# Apogeu

Simulador de voo espacial em forma de jogo, no navegador. O sistema solar em escala real, uma nave, quatro pessoas e uma gata a bordo.

**Jogar:** https://marianabsctba.github.io/Apogeu/

![Astronauta em Marte ao lado da bandeira do Brasil](capa.jpg)

## O que dá para fazer

- Decolar de Alcântara, no Maranhão, na mão ou com o piloto automático.
- Viajar para planetas, luas e planetas anões, pousar e sair a pé.
- Entrar na cabine: a tripulação presa no banco ou flutuando, a Pantera, janelas para o lado de fora de verdade e comida de astronauta para tocar e servir.
- Visitar 23 lugares conhecidos, como o local de pouso da Apollo 11, o Monte Olimpo e a praia de metano de Titã.
- Fincar bandeira, colher amostras e cumprir 15 missões.
- Acompanhar o que o voo faz com o corpo de cada tripulante: força G, desmaio, enjoo, rosto inchado, perda de músculo e osso, radiação e saudade de casa.
- Conferir o humor da Pantera, a gata. Costuma ser péssimo.

Há dois modos: **Exploração**, com combustível sem fim e atalhos entre planetas, e **Realista**, com tanque de verdade e a viagem inteira.

## Controles

| Tecla | O que faz |
|---|---|
| W S A D, Q E | aponta e rola a nave (a pé: anda) |
| R F, Z X | mais ou menos motor, motor no máximo ou desligado |
| , . | tempo mais lento ou mais rápido |
| M, V, I | mapa, troca de câmera, cabine |
| B, espaço, F, C | sai da nave, pula, finca bandeira, colhe amostra |
| G | libera até 11 g (a tripulação sofre) |

No celular há manche e botões na tela. A viagem fica guardada só no seu navegador.

## O que é real e o que é simplificado

**Real:** tamanhos, distâncias, massas, rotação e órbitas dos planetas; gravidade; mecânica orbital; densidade do ar; o contorno e o relevo geral da Terra; a ordem de grandeza dos efeitos no corpo.

**Simplificado:**

- A nave usa um motor de fusão que ainda não existe. Com foguete químico, a viagem a Netuno levaria mais de uma década.
- Só um astro puxa a nave por vez (cônicas emendadas).
- A posição das luas na órbita é aproximada.
- A aparência de Mercúrio, Vênus, Terra, Lua, Marte e dos planetas gasosos vem de mapas baseados em dados da NASA. As partes ainda não mapeadas foram completadas pelos autores dos mapas.
- O relevo sob os seus pés é inventado, no estilo de cada lugar. Nas outras luas, em Ceres e em Plutão, as cores também são.
- Os números de saúde são estimativas para o jogo. Não servem como orientação médica.

## Rodar no seu computador

Precisa do Node.js 22 ou mais novo. Não há nada para compilar.

```
node scripts/servidor.mjs
```

Depois abra http://localhost:8377. Para os testes: `node --test "testes/*.test.mjs"`.

## Fontes e licenças

O código é livre, com licença MIT. O resto vem de:

- [three.js](https://threejs.org), licença MIT.
- Órbitas: elementos aproximados do JPL. Eixos de rotação: IAU.
- Mapas dos planetas, da Lua, do Sol, dos anéis de Saturno e da Via Láctea: [Solar System Scope](https://www.solarsystemscope.com/textures/) (INOVE), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br). Foram modificados: cor, brilho, mar mais escuro, estrelas soltas removidas e projeção do céu (`scripts/mapas-reais.mjs`).
- Contorno dos continentes: [Natural Earth](https://www.naturalearthdata.com), domínio público.
- Pessoas: geradas com [MakeHuman](http://www.makehumancommunity.org)/MPFB, só com peças CC0.
- Traje: modelo Mark III da coleção [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources), com o emblema da NASA retirado. A NASA não participa nem endossa este jogo.
- Música: "Os Planetas", de Gustav Holst, pela Banda da Força Aérea dos EUA, domínio público, via Wikimedia Commons ([Marte](https://commons.wikimedia.org/wiki/File:Holst-_mars.ogg), [Vênus](https://commons.wikimedia.org/wiki/File:Holst-_venus.ogg), [Júpiter](https://commons.wikimedia.org/wiki/File:Holst_The_Planets_Jupiter.ogg), [Urano](https://commons.wikimedia.org/wiki/File:Holst-_uranus.ogg), [Mercúrio](https://commons.wikimedia.org/wiki/File:Holst_The_Planets_Mercury.ogg)). A Força Aérea também não endossa o jogo.
- Pantera: esculpida por código em `scripts/gerar-gata.mjs`.
