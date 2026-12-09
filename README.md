# Cubagem e Picking XR

Aplicação de **Realidade Aumentada na Web** para ajudar operadores de logística a montar
paletes (cubagem) e carregar a caçamba de um caminhão (picking guiado). Feita com
**Three.js** e a **WebXR Device API**, roda direto no navegador do celular, sem instalar nada.

> Trabalho 2 da disciplina de Computação Gráfica.

**Demonstração:** <https://caiocesar-04.github.io/cubagem-picking-webxr/>

## Andamento

- [x] **Etapa 1 — Base em RA:** sessão `immersive-ar`, hit test no chão/mesa, retículo e palete 3D preso por âncora
- [x] **Etapa 2 — Caixas:** dimensões aleatórias, cor pelo volume e regras de empilhamento
- [x] **Etapa 3 — Módulo A:** cubagem virtual no palete (mirar e tocar para empilhar)
- [ ] **Etapa 4 — Módulo B:** picking guiado na caçamba, com destaque quando não é possível empilhar
- [ ] **Etapa 5 — Acabamento** e documentação final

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
| Vermelha | vermelha (ou direto no palete) |
| Verde | verde ou vermelha |
| Azul | qualquer cor |

No código isso vira um "nível" por cor (vermelha 3, verde 2, azul 1): a caixa de cima não pode
ter nível maior que a de baixo. Além da cor, a aplicação também confere:

- **apoio:** pelo menos 60% da base da caixa precisa estar apoiada;
- **altura:** a pilha não passa de 1,0 m acima do palete;
- **encaixe:** as caixas se alinham numa grade de 5 cm e não saem do palete.

Quando a caixa não pode ficar no lugar mirado, a prévia fica com as **arestas amarelas
piscando**, as caixas que impedem o empilhamento **piscam em amarelo** e uma mensagem explica
o motivo.

## Como usar no celular

1. Abra o link da demonstração:
   - **iPhone:** dentro do app gratuito [HelloXR](https://apps.apple.com/app/helloxr/id6757726359)
     (App Store). O Safari não implementa a WebXR; o HelloXR fornece a WebXR usando o ARKit.
   - **Android:** no **Google Chrome**, com o app **Google Play Services para RA** (ARCore) instalado.
2. Toque em **Iniciar AR**.
3. Aponte a câmera para o chão e mova o celular devagar até aparecer o retículo com o contorno do palete.
4. Toque na tela para posicionar o palete.
5. **Módulo A — cubagem:** aponte a **mira** (círculo no centro da tela) para o palete. A caixa
   semitransparente mostra onde a próxima caixa vai ficar. Toque na tela para empilhá-la.
   - Mirando a **tampa** de uma caixa, a nova vai em cima dela; mirando a **lateral**, vai ao lado.
   - **Girar** gira a próxima caixa 90°; **Trocar** sorteia outra; **Desfazer** tira a última
     colocada (ela volta a ser a próxima); **Mover palete** leva o palete, com a carga, para outro lugar.
   - O cartão no rodapé mostra a próxima caixa (cor, medidas e volume) e os números da carga.

No iPhone, ao sair do AR o app HelloXR recarrega a página, então a carga montada recomeça do zero.

Para diagnosticar problemas no celular, abra o endereço com `?debug` no final: a tela passa a
mostrar quantos quadros trouxeram resultado do hit test, quantos toques foram recebidos e o
estado do palete e da mira.

## Como rodar no computador

Requer [Node.js](https://nodejs.org) 20 ou mais recente.

```bash
npm install
npm run dev
```

Abra <http://localhost:5173>. Sem suporte a RA, a aplicação entra no **modo simulação**:
clique no chão virtual para posicionar o palete, passe o mouse sobre ele para ver a prévia e
clique para empilhar. Arraste para girar a vista. Atalhos: **R** gira, **T** troca e **Z** desfaz.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | gera o site final em `dist/` |
| `npm run preview` | serve o conteúdo de `dist/` |
| `npm test` | roda os testes automatizados (pasta `tests/`) |

Os testes cobrem as regras das caixas e da carga (cores, empilhamento, apoio, altura, encaixe e desfazer).

## Publicação

Cada `push` na branch `main` dispara o workflow
[`.github/workflows/publicar.yml`](.github/workflows/publicar.yml), que roda os testes, gera o
site e publica no GitHub Pages. O Pages já fornece HTTPS, exigido pela WebXR.

## Tecnologias

- [Three.js](https://threejs.org) r187 — renderização 3D
- [WebXR Device API](https://www.w3.org/TR/webxr/) — sessão `immersive-ar`, `hit-test`, `anchors` e `dom-overlay`
- [Vite](https://vite.dev) — servidor de desenvolvimento e build

Nenhum modelo 3D pronto é usado: palete e caixas são gerados por código.

## Estrutura

```text
src/
├── main.js               fluxo principal: AR, simulação, mira e laço de renderização
├── config.js             medidas, limites de volume, cores e regras (em metros)
├── estilo.css            visual do painel
├── logica/               regras puras (sem Three.js), testadas no Node
│   ├── caixas.js         sorteio das medidas, cor pelo volume, quem empilha sobre quem
│   └── carga.js          onde cada caixa fica, apoio, altura e estatísticas
├── modulos/
│   └── area-de-carga.js  junta modelo 3D + lógica da carga + caixas desenhadas + mira
├── cena/
│   ├── cena.js           renderizador, câmera, luzes e cenário de simulação
│   ├── reticulo.js       alvo exibido sobre a superfície detectada
│   ├── modelos.js        palete gerado por código
│   └── caixas3d.js       caixas 3D com rótulo de volume, prévia ("fantasma") e destaque
├── xr/
│   ├── sessao-ar.js      abertura da sessão WebXR
│   ├── hit-test.js       detecção de superfícies reais
│   └── ancora.js         âncoras para manter os objetos estáveis
└── ui/
    └── hud.js            painel HTML (DOM overlay)
tests/
└── logica/               testes das regras (node --test)
```
