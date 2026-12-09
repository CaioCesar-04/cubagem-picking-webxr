// Picking guiado (Módulo B): em que ordem pegar as caixas e onde colocar cada uma.
// Não usa Three.js: só números, para poder ser testado no Node (pasta tests/).

import { CORES, GRADE } from '../config.js';
import { arredondar, girar, sortearCaixa } from './caixas.js';

/**
 * Ordem de carregamento: vermelhas primeiro, depois verdes, depois azuis; na mesma
 * cor, a maior primeiro. Assim as caixas que só aceitam ficar EMBAIXO (vermelhas)
 * entram antes, e as que vão em cima de qualquer uma (azuis) entram por último.
 */
export function ordenarParaCarregar(caixas) {
  return [...caixas].sort(
    (a, b) => CORES[b.cor].nivel - CORES[a.cor].nivel || b.volume - a.volume,
  );
}

/** Pedido com `quantidade` caixas aleatórias, já na ordem de carregamento. */
export function gerarPedido(quantidade, aleatorio = Math.random) {
  const caixas = Array.from({ length: quantidade }, () => sortearCaixa(aleatorio));
  return ordenarParaCarregar(caixas);
}

/** Números usados para comparar lugares (ver `melhorQue`). */
function descreverLugar(avaliacao, caixa) {
  return {
    frente: arredondar(avaliacao.z - caixa.profundidade / 2), // face voltada para a cabine
    altura: avaliacao.y,
    esquerda: arredondar(avaliacao.x - caixa.largura / 2),
  };
}

/**
 * O lugar `a` é melhor que o `b`?
 * Um caminhão se carrega do fundo (cabine, lado -Z) para a porta, formando
 * "paredes" de caixas. Por isso vale, nesta ordem: mais perto da cabine, mais
 * baixo e mais à esquerda.
 */
function melhorQue(a, b) {
  for (const criterio of ['frente', 'altura', 'esquerda']) {
    const diferenca = a[criterio] - b[criterio];
    if (Math.abs(diferenca) > 1e-6) return diferenca < 0;
  }
  return false;
}

/**
 * Posição indicada para a caixa: testa todos os lugares da grade de 5 cm em que
 * ela cabe dentro da área e escolhe o melhor lugar VÁLIDO (regras de cor, apoio
 * e altura, ver Carga.avaliar).
 * Retorna a avaliação desse lugar ou null se a caixa não cabe em lugar nenhum.
 */
export function posicaoIndicada(carga, caixa) {
  // Quantas posições da grade a caixa tem ao longo de um eixo
  const posicoes = (tamanhoArea, tamanhoCaixa) =>
    Math.round(tamanhoArea / GRADE) - Math.round(tamanhoCaixa / GRADE) + 1;

  let melhor = null;
  for (let i = 0; i < posicoes(carga.profundidade, caixa.profundidade); i++) {
    const z = -carga.profundidade / 2 + i * GRADE + caixa.profundidade / 2;
    for (let j = 0; j < posicoes(carga.largura, caixa.largura); j++) {
      const x = -carga.largura / 2 + j * GRADE + caixa.largura / 2;
      const avaliacao = carga.avaliar(caixa, x, z);
      if (!avaliacao.valida) continue;

      const lugar = descreverLugar(avaliacao, caixa);
      if (!melhor || melhorQue(lugar, melhor.lugar)) melhor = { avaliacao, lugar };
    }
  }
  return melhor?.avaliacao ?? null;
}

/**
 * Escolhe a orientação da caixa (como está ou girada 90°) com a melhor posição
 * indicada. Retorna { caixa, indicada }; `indicada` é null se a caixa não cabe
 * de nenhum jeito (aí a caixa volta como veio).
 */
export function melhorOrientacao(carga, caixa) {
  const opcoes = caixa.largura === caixa.profundidade ? [caixa] : [caixa, girar(caixa)];

  let melhor = { caixa, indicada: null, lugar: null };
  for (const opcao of opcoes) {
    const indicada = posicaoIndicada(carga, opcao);
    if (!indicada) continue;
    const lugar = descreverLugar(indicada, opcao);
    if (!melhor.lugar || melhorQue(lugar, melhor.lugar)) melhor = { caixa: opcao, indicada, lugar };
  }
  return { caixa: melhor.caixa, indicada: melhor.indicada };
}
