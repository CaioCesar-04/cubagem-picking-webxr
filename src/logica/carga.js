// Carga de uma área retangular (palete ou caçamba): onde cada caixa fica e se ela pode ficar ali.
// Não usa Three.js: só números, para poder ser testada no Node (pasta tests/).
//
// Coordenadas locais da área, em metros:
//   - origem no centro da superfície de carga (face de cima do palete);
//   - x vai de -largura/2 a +largura/2, z de -profundidade/2 a +profundidade/2;
//   - y é a altura acima da superfície de carga.
// Cada caixa colocada é guardada como { caixa, x, y, z }: (x, z) é o centro da
// base e y é a altura da base.

import { APOIO_MINIMO, GRADE } from '../config.js';
import { arredondar, podeEmpilhar } from './caixas.js';

const EPS = 1e-6;

/** Retângulo ocupado no chão (projeção da caixa no plano XZ). */
function retangulo(caixa, x, z) {
  return {
    x0: x - caixa.largura / 2,
    x1: x + caixa.largura / 2,
    z0: z - caixa.profundidade / 2,
    z1: z + caixa.profundidade / 2,
  };
}

/** Área (m²) em comum entre dois retângulos; 0 se só encostam ou nem se tocam. */
function areaEmComum(a, b) {
  const dx = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const dz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
  return dx > EPS && dz > EPS ? dx * dz : 0;
}

const topo = (item) => arredondar(item.y + item.caixa.altura);

export class Carga {
  /**
   * @param {{largura: number, profundidade: number, alturaMaxima: number}} area
   *   medidas da superfície de carga e altura máxima da pilha (m)
   */
  constructor({ largura, profundidade, alturaMaxima }) {
    this.largura = largura;
    this.profundidade = profundidade;
    this.alturaMaxima = alturaMaxima;
    this.itens = [];
  }

  /**
   * Encaixa a caixa na grade de 5 cm com o centro o mais perto possível de (x, z),
   * sem deixar nenhuma parte dela para fora da área.
   */
  encaixar(caixa, x, z) {
    const eixo = (alvo, tamanhoArea, tamanhoCaixa) => {
      const casasArea = Math.round(tamanhoArea / GRADE);
      const casasCaixa = Math.round(tamanhoCaixa / GRADE);
      // índice da casa onde começa a caixa (canto), limitado às bordas da área
      const casa = Math.round((alvo + tamanhoArea / 2) / GRADE - casasCaixa / 2);
      const limitada = Math.min(Math.max(casa, 0), casasArea - casasCaixa);
      return arredondar(-tamanhoArea / 2 + limitada * GRADE + tamanhoCaixa / 2);
    };
    return {
      x: eixo(x, this.largura, caixa.largura),
      z: eixo(z, this.profundidade, caixa.profundidade),
    };
  }

  /**
   * Diz se a caixa pode ser colocada mirando o ponto (x, z) e, se não puder, por quê.
   *
   * Como na vida real, a caixa "cai" até encostar na caixa mais alta que estiver
   * embaixo dela. As caixas em que ela encosta são os apoios. Depois são verificadas,
   * nesta ordem:
   *   'cor'    → algum apoio é de uma cor que não aceita esta caixa em cima;
   *   'apoio'  → menos de 60% da base fica apoiada (a caixa ficaria "no ar");
   *   'altura' → a pilha passaria da altura máxima.
   *
   * Retorna { valida, motivo, x, y, z, apoios, conflitos, fracaoApoio },
   * onde `conflitos` são os apoios que causam o problema de cor.
   */
  avaliar(caixa, alvoX, alvoZ) {
    const { x, z } = this.encaixar(caixa, alvoX, alvoZ);
    const base = retangulo(caixa, x, z);
    const areaBase = caixa.largura * caixa.profundidade;

    // Caixas que estão embaixo (que dividem área com a base desta)
    const embaixo = this.itens.filter(
      (item) => areaEmComum(base, retangulo(item.caixa, item.x, item.z)) > 0,
    );
    const y = embaixo.length ? Math.max(...embaixo.map(topo)) : 0;

    let apoios = [];
    let fracaoApoio = 1; // direto no palete: base toda apoiada
    if (y > EPS) {
      apoios = embaixo.filter((item) => Math.abs(topo(item) - y) < EPS);
      const areaApoiada = apoios.reduce(
        (soma, item) => soma + areaEmComum(base, retangulo(item.caixa, item.x, item.z)),
        0,
      );
      fracaoApoio = areaApoiada / areaBase;
    }
    const conflitos = apoios.filter((item) => !podeEmpilhar(caixa, item.caixa));

    let motivo = null;
    if (conflitos.length > 0) motivo = 'cor';
    else if (fracaoApoio < APOIO_MINIMO - EPS) motivo = 'apoio';
    else if (y + caixa.altura > this.alturaMaxima + EPS) motivo = 'altura';

    return { valida: motivo === null, motivo, x, y, z, apoios, conflitos, fracaoApoio };
  }

  /**
   * Coloca a caixa mirando (x, z), se as regras permitirem.
   * Retorna { item, avaliacao }; `item` é null quando não foi possível.
   */
  colocar(caixa, alvoX, alvoZ) {
    const avaliacao = this.avaliar(caixa, alvoX, alvoZ);
    if (!avaliacao.valida) return { item: null, avaliacao };
    const item = { caixa, x: avaliacao.x, y: avaliacao.y, z: avaliacao.z };
    this.itens.push(item);
    return { item, avaliacao };
  }

  /**
   * Tira a última caixa colocada (desfazer). Nada pode estar em cima dela,
   * porque ela foi a última a ser colocada. Retorna o item removido ou null.
   */
  removerUltima() {
    return this.itens.pop() ?? null;
  }

  limpar() {
    this.itens = [];
  }

  /** Números da carga: quantidade, volume ocupado, altura da pilha e caixas por cor. */
  estatisticas() {
    const porCor = { vermelha: 0, verde: 0, azul: 0 };
    let volumeTotal = 0;
    let altura = 0;
    for (const item of this.itens) {
      porCor[item.caixa.cor]++;
      volumeTotal += item.caixa.volume;
      altura = Math.max(altura, topo(item));
    }
    const volumeDisponivel = this.largura * this.profundidade * this.alturaMaxima;
    return {
      quantidade: this.itens.length,
      volume: arredondar(volumeTotal),
      ocupacao: volumeTotal / volumeDisponivel, // 0 a 1
      altura,
      porCor,
    };
  }
}
