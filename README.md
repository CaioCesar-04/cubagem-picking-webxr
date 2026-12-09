# Cubagem e Picking XR

Aplicação de **Realidade Aumentada na Web** para ajudar operadores de logística a montar
paletes (cubagem) e carregar a caçamba de um caminhão (picking guiado). Feita com
**Three.js** e a **WebXR Device API**, roda direto no navegador do celular, sem instalar nada.

> Trabalho 2 da disciplina de Computação Gráfica.

**Demonstração:** <https://caiocesar-04.github.io/cubagem-picking-webxr/>

## O que a aplicação faz

| Requisito do enunciado | Como foi atendido |
| --- | --- |
| Three.js + WebXR Device API, sem soluções legadas | Sessão `immersive-ar` da WebXR; nada de AR.js/ARToolKit |
| Hit testing em superfícies reais | `hit-test` da WebXR acha o chão ou a mesa; o palete e a caçamba ficam presos por âncora |
| Caixas geradas randomicamente (largura, altura e profundidade) | Cada caixa é sorteada; nenhum modelo 3D pronto é usado |
| Cor pelo volume (vermelha, verde, azul) | Limites X = 45 L e Y = 20 L (ver abaixo) |
| Regras de empilhamento por cor | Conferidas a cada caixa, com o motivo explicado na tela |
| **Módulo A** — apontar para o palete e, ao clicar, empilhar | Mira no centro da tela + prévia da caixa; um toque empilha |
| **Módulo B** — caçamba; ao detectar uma posição específica, destacar quando não for possível empilhar | Caçamba posicionada por hit test; o sistema indica a posição de cada caixa e destaca em amarelo o que impede o empilhamento |

## Regras das caixas

Cada caixa tem **largura, altura e profundidade sorteadas** entre 15 e 50 cm, em passos de 5 cm.
O **volume** define a cor. O enunciado não fixa os limites X e Y; os valores escolhidos fazem
as três cores aparecerem com frequência parecida:

| Cor | Volume (V) | Frequência aproximada |
| --- | --- | --- |
| Vermelha | V > X = 45 L | 24% |
| Verde | Y ≤ V ≤ X | 47% |
| Azul | V < Y = 20 L | 29% |

**Empilhamento** (quem pode ficar em cima de quem):

| Caixa de cima | Pode ficar sobre |
| --- | --- |
| Vermelha | vermelha (ou direto no palete/piso) |
| Verde | verde ou vermelha |
| Azul | qualquer cor |

No código isso vira um "nível" por cor (vermelha 3, verde 2, azul 1): a caixa de cima não pode
ter nível maior que a de baixo. Além da cor, a aplicação também confere:

- **apoio:** pelo menos 60% da base da caixa precisa estar apoiada;
- **altura:** a carga não passa de 1,0 m (acima do palete ou do piso da caçamba);
- **encaixe:** as caixas se alinham numa grade de 5 cm e não saem da área de carga.

## Módulo A — cubagem no palete

O operador aponta a **mira** (círculo no centro da tela) para o palete. Uma caixa
semitransparente (prévia) mostra onde a próxima caixa vai ficar; um toque a empilha.

- Mirando a **tampa** de uma caixa, a nova vai em cima dela; mirando a **lateral**, vai ao lado.
- **Girar** gira a próxima caixa 90°; **Trocar** sorteia outra; **Desfazer** tira a última
  colocada (ela volta a ser a próxima); **Mover palete** leva o palete, com a carga, para outro lugar.
- O cartão no rodapé mostra a próxima caixa (cor, medidas e volume) e os números da carga.

## Módulo B — picking guiado na caçamba

A caçamba de um caminhão (gerada por código: carroceria de madeira, cabine e rodas) é
posicionada no chão pelo hit test. O sistema recebe um **pedido de 12 caixas aleatórias** e
guia o carregamento:

- **Qual caixa pegar:** o pedido vem na ordem de carregamento — vermelhas, depois verdes,
  depois azuis (maiores primeiro). Assim as caixas que só aceitam ficar embaixo entram antes.
- **Onde colocar:** um **contorno ciano com uma seta** indica a posição da caixa. Ela é
  calculada testando todos os lugares válidos da caçamba e escolhendo o mais perto da cabine,
  depois o mais baixo, depois o mais à esquerda (o caminhão é carregado do fundo para a porta).
  A caixa já vem girada do jeito que encaixa melhor.
- **Detecção da posição:** quando a mira passa pelo contorno ciano, ela "gruda" na posição
  indicada e a mensagem confirma: *Posição indicada! Toque para carregar a caixa.* A mira
  também pode escolher outro lugar válido.
- **Pular** manda a caixa atual para o fim da fila; ao terminar o pedido, **Novo pedido**
  esvazia a caçamba e começa outro.

**Destaque quando não é possível empilhar** (vale para os dois módulos):

| Situação | Destaque |
| --- | --- |
| Cor não permitida (ex.: vermelha sobre verde) | A prévia fica com arestas amarelas piscando e **as caixas de baixo piscam em amarelo** |
| Pouco apoio (menos de 60% da base) | Prévia com arestas amarelas piscando |
| Passaria da altura máxima | Na caçamba, **a moldura do limite de altura pisca em amarelo** |
| A caixa não cabe em lugar nenhum da caçamba | A moldura do limite pisca e a mensagem sugere **Pular** |

Em todos os casos a mensagem explica o motivo, e o toque é recusado.

### Marcador ou posição específica?

O enunciado pede que o Módulo B funcione "ao detectar um marcador **ou** uma posição
específica". Foi usada a **posição específica**, porque:

- marcadores de imagem não estão disponíveis no iPhone: o app HelloXR só implementa as
  funções nativas `initAR`, `requestSession`, `stopAR` e `hitTest`;
- no Chrome do Android, o rastreamento de imagens da WebXR ainda é experimental (fica
  escondido atrás de uma *flag*);
- bibliotecas de marcadores como AR.js e ARToolKit são as "soluções legadas" proibidas
  pelo enunciado.

A posição é detectada em dois níveis: o **hit test** encontra a posição real onde a caçamba
fica, e a **mira** detecta quando o operador aponta para a posição indicada de cada caixa.

## Como usar no celular

1. Abra o link da demonstração:
   - **iPhone:** dentro do app gratuito [HelloXR](https://apps.apple.com/app/helloxr/id6757726359)
     (App Store). O Safari não implementa a WebXR; o HelloXR fornece a WebXR usando o ARKit.
   - **Android:** no **Google Chrome**, com o app **Google Play Services para RA** (ARCore) instalado.
2. Escolha o módulo no rodapé: **A · Palete** ou **B · Caçamba** (dá para trocar a qualquer
   momento; cada módulo guarda a sua carga).
3. Toque em **Iniciar AR**.
4. Aponte a câmera para o chão e mova o celular devagar até aparecer o retículo com o contorno
   da área (palete ou caçamba).
5. Toque na tela para posicionar. Depois, aponte a mira e toque para colocar cada caixa.

No iPhone, ao sair do AR o app HelloXR recarrega a página, então a carga montada recomeça do zero.

Para diagnosticar problemas no celular, abra o endereço com `?debug` no final: a tela passa a
mostrar quantos quadros trouxeram resultado do hit test, quantos toques foram recebidos e o
estado da área e da mira.

### Roteiro sugerido para a apresentação

1. **Módulo A:** posicione o palete e empilhe algumas caixas. Mostre uma caixa azul indo
   sobre uma vermelha (pode) e tente uma vermelha sobre uma azul (não pode: a azul pisca em
   amarelo e a mensagem explica a regra). **Trocar** sorteia outra caixa, até aparecer a cor
   que você quer mostrar.
2. **Módulo B:** troque para **B · Caçamba**, posicione a caçamba e siga o contorno ciano por
   algumas caixas. Para mostrar uma recusa, use **Pular** até aparecer uma caixa verde,
   coloque-a no piso, pule até uma vermelha e mire em cima da verde.
3. Empilhe alto para mostrar a moldura do limite de altura piscando.

## Como rodar no computador

Requer [Node.js](https://nodejs.org) 20 ou mais recente.

```bash
npm install
npm run dev
```

Abra <http://localhost:5173>. Sem suporte a RA, a aplicação entra no **modo simulação**:
clique no chão virtual para posicionar o palete ou a caçamba, passe o mouse sobre ela para ver
a prévia e clique para colocar a caixa. Arraste para girar a vista. Atalhos: **R** gira,
**T** troca (no Módulo B, pula) e **Z** desfaz.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | gera o site final em `dist/` |
| `npm run preview` | serve o conteúdo de `dist/` |
| `npm test` | roda os testes automatizados (pasta `tests/`) |

Os testes cobrem as regras das caixas e da carga (cores, empilhamento, apoio, altura, encaixe e
desfazer) e o picking guiado (ordem do pedido, posição indicada e orientação).

## Publicação

Cada `push` na branch `main` dispara o workflow
[`.github/workflows/publicar.yml`](.github/workflows/publicar.yml), que roda os testes, gera o
site e publica no GitHub Pages. O Pages já fornece HTTPS, exigido pela WebXR.

## Tecnologias

- [Three.js](https://threejs.org) r187 — renderização 3D
- [WebXR Device API](https://www.w3.org/TR/webxr/) — sessão `immersive-ar`, `hit-test`, `anchors` e `dom-overlay`
- [Vite](https://vite.dev) — servidor de desenvolvimento e build

Nenhum modelo 3D pronto é usado: palete, caminhão e caixas são gerados por código.

## Estrutura

```text
src/
├── main.js               fluxo principal: AR, simulação, mira, troca de módulo e laço de renderização
├── config.js             medidas, limites de volume, cores e regras (em metros)
├── estilo.css            visual do painel
├── logica/               regras puras (sem Three.js), testadas no Node
│   ├── caixas.js         sorteio das medidas, cor pelo volume, quem empilha sobre quem
│   ├── carga.js          onde cada caixa fica, apoio, altura e estatísticas
│   └── picking.js        ordem do pedido e posição indicada para cada caixa
├── modulos/
│   ├── area-de-carga.js  junta modelo 3D + lógica da carga + caixas desenhadas + mira
│   ├── modulo-cubagem.js Módulo A: palete, caixa sorteada a cada toque
│   └── modulo-picking.js Módulo B: caçamba, pedido e posição indicada
├── cena/
│   ├── cena.js           renderizador, câmera, luzes e cenário de simulação
│   ├── reticulo.js       alvo exibido sobre a superfície detectada
│   ├── modelos.js        palete e caminhão gerados por código
│   └── caixas3d.js       caixas 3D com rótulo de volume, prévia, destaque e indicação
├── xr/
│   ├── sessao-ar.js      abertura da sessão WebXR
│   ├── hit-test.js       detecção de superfícies reais
│   └── ancora.js         âncoras para manter os objetos estáveis
└── ui/
    └── hud.js            painel HTML (DOM overlay)
tests/
└── logica/               testes das regras (node --test)
```
