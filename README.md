# Cubagem e Picking XR

Aplicação de **Realidade Aumentada na Web** para ajudar operadores de logística a montar
paletes (cubagem) e carregar a caçamba de um caminhão (picking guiado). Feita com
**Three.js** e a **WebXR Device API**, roda direto no navegador do celular, sem instalar nada.

> Trabalho 2 da disciplina de Computação Gráfica.

**Demonstração:** <https://caiocesar-04.github.io/cubagem-picking-webxr/>

## Andamento

- [x] **Etapa 1 — Base em RA:** sessão `immersive-ar`, hit test no chão/mesa, retículo e palete 3D preso por âncora
- [ ] **Etapa 2 — Caixas:** dimensões aleatórias, cor pelo volume e regras de empilhamento
- [ ] **Etapa 3 — Módulo A:** cubagem virtual no palete
- [ ] **Etapa 4 — Módulo B:** picking guiado na caçamba, com destaque quando não é possível empilhar
- [ ] **Etapa 5 — Acabamento** e documentação final

## Como usar no celular

1. Abra o link da demonstração:
   - **iPhone:** dentro do app gratuito [HelloXR](https://apps.apple.com/app/helloxr/id6757726359)
     (App Store). O Safari não implementa a WebXR; o HelloXR fornece a WebXR usando o ARKit.
   - **Android:** no **Google Chrome**, com o app **Google Play Services para RA** (ARCore) instalado.
2. Toque em **Iniciar AR**.
3. Aponte a câmera para o chão e mova o celular devagar até aparecer o retículo com o contorno do palete.
4. Toque na tela para posicionar o palete.

Para diagnosticar problemas no celular, abra o endereço com `?debug` no final: a tela passa a
mostrar quantos quadros trouxeram resultado do hit test e quantos toques foram recebidos.

## Como rodar no computador

Requer [Node.js](https://nodejs.org) 20 ou mais recente.

```bash
npm install
npm run dev
```

Abra <http://localhost:5173>. Sem suporte a RA, a aplicação entra no **modo simulação**:
clique no chão virtual para posicionar o palete e arraste para girar a vista.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | gera o site final em `dist/` |
| `npm run preview` | serve o conteúdo de `dist/` |
| `npm test` | roda os testes automatizados (pasta `tests/`) |

## Publicação

Cada `push` na branch `main` dispara o workflow
[`.github/workflows/publicar.yml`](.github/workflows/publicar.yml), que gera o site e publica
no GitHub Pages. O Pages já fornece HTTPS, exigido pela WebXR.

## Tecnologias

- [Three.js](https://threejs.org) r187 — renderização 3D
- [WebXR Device API](https://www.w3.org/TR/webxr/) — sessão `immersive-ar`, `hit-test`, `anchors` e `dom-overlay`
- [Vite](https://vite.dev) — servidor de desenvolvimento e build

Nenhum modelo 3D pronto é usado: palete, caçamba e caixas são gerados por código.

## Estrutura

```text
src/
├── main.js             fluxo principal: AR, simulação e laço de renderização
├── config.js           medidas e parâmetros (em metros)
├── estilo.css          visual do painel
├── cena/
│   ├── cena.js         renderizador, câmera, luzes e cenário de simulação
│   ├── reticulo.js     alvo exibido sobre a superfície detectada
│   └── modelos.js      palete (e futuramente caçamba e caixas) gerados por código
├── xr/
│   ├── sessao-ar.js    abertura da sessão WebXR
│   ├── hit-test.js     detecção de superfícies reais
│   └── ancora.js       âncoras para manter os objetos estáveis
└── ui/
    └── hud.js          painel HTML (DOM overlay)
```
