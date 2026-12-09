// Regras das caixas: medidas aleatórias, cor pelo volume e quem pode ir em cima de quem.
// Este arquivo não usa Three.js, por isso pode ser testado direto no Node (pasta tests/).

import { CAIXA, LIMITES_VOLUME, CORES } from '../config.js';

/** Arredonda para evitar sobras de ponto flutuante (0,1 + 0,2 = 0,30000000000000004). */
export function arredondar(valor, casas = 6) {
  const fator = 10 ** casas;
  return Math.round(valor * fator) / fator;
}

/** Volume em m³ (com precisão de 1 cm³). */
export function volume(largura, altura, profundidade) {
  return arredondar(largura * altura * profundidade);
}

/**
 * Cor da caixa pelo volume V (m³), como pede o enunciado:
 *   V > X → vermelha;  V < Y → azul;  senão (Y ≤ V ≤ X) → verde.
 */
export function classificar(v, limites = LIMITES_VOLUME) {
  if (v > limites.X) return 'vermelha';
  if (v < limites.Y) return 'azul';
  return 'verde';
}

/**
 * A caixa `cima` pode ficar apoiada sobre a caixa `baixo`?
 * Mesma cor sempre pode; azul vai sobre verde ou vermelha; verde vai sobre vermelha.
 * (Ou seja: o nível da cor de cima não pode ser maior que o da cor de baixo.)
 */
export function podeEmpilhar(cima, baixo) {
  return CORES[cima.cor].nivel <= CORES[baixo.cor].nivel;
}

/** Monta uma caixa a partir das medidas (m). A cor sai do volume. */
export function criarCaixa(largura, altura, profundidade) {
  const v = volume(largura, altura, profundidade);
  return { largura, altura, profundidade, volume: v, cor: classificar(v) };
}

/** Sorteia uma medida entre o mínimo e o máximo, em passos de 5 cm. */
export function sortearMedida(aleatorio = Math.random) {
  const { medidaMinima, medidaMaxima, passo } = CAIXA;
  const opcoes = Math.round((medidaMaxima - medidaMinima) / passo) + 1;
  const indice = Math.min(opcoes - 1, Math.floor(aleatorio() * opcoes));
  return arredondar(medidaMinima + indice * passo, 3);
}

/** Caixa com largura, altura e profundidade aleatórias. */
export function sortearCaixa(aleatorio = Math.random) {
  return criarCaixa(sortearMedida(aleatorio), sortearMedida(aleatorio), sortearMedida(aleatorio));
}

/** A mesma caixa girada 90° em torno do eixo vertical (troca largura e profundidade). */
export function girar(caixa) {
  return criarCaixa(caixa.profundidade, caixa.altura, caixa.largura);
}

/** Texto curto da regra de cada cor, para explicar ao usuário por que não pode. */
export function regraDaCor(cor) {
  switch (cor) {
    case 'vermelha':
      return 'Vermelha só vai direto na base ou sobre vermelha.';
    case 'verde':
      return 'Verde só vai sobre verde ou vermelha.';
    default:
      return 'Azul vai sobre qualquer cor.';
  }
}

/** Número com vírgula decimal (padrão brasileiro). */
export function numeroBR(valor, casas) {
  return valor.toFixed(casas).replace('.', ',');
}

/** Volume em litros, como texto: "32 L", "8,4 L". */
export function textoLitros(volumeM3) {
  const litros = volumeM3 * 1000;
  return `${numeroBR(litros, litros < 10 ? 1 : 0)} L`;
}

/** Medidas em centímetros, como texto: "50 × 30 × 40 cm" (largura × altura × profundidade). */
export function textoMedidas({ largura, altura, profundidade }) {
  const cm = (m) => Math.round(m * 100);
  return `${cm(largura)} × ${cm(altura)} × ${cm(profundidade)} cm`;
}
