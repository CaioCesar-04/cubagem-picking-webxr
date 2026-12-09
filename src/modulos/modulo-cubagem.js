import { PALETE, APOIO_MINIMO } from '../config.js';
import { criarPalete } from '../cena/modelos.js';
import { sortearCaixa, girar, regraDaCor, numeroBR } from '../logica/caixas.js';
import { AreaDeCarga } from './area-de-carga.js';

/**
 * Módulo A — Cubagem virtual no palete.
 *
 * O operador mira o palete e, a cada toque, empilha uma caixa sorteada. A caixa
 * "fantasma" mostra onde ela vai ficar; quando as regras não deixam, as caixas
 * que impedem o empilhamento piscam em amarelo e a mensagem explica o motivo.
 *
 * O Módulo B (modulo-picking.js) estende esta classe. O main.js usa os dois do
 * mesmo jeito: criarArea, mirar, colocar, girar, trocar, desfazer, mensagem e painel.
 */
export class ModuloCubagem {
  id = 'palete';
  textos = {
    nome: 'o palete', // "Toque na tela para posicionar o palete aqui."
    mover: 'Mover palete',
    posicionado: 'Palete posicionado! Agora mire nele e toque para empilhar as caixas.',
    novoLugar: 'Palete no novo lugar.',
    foraAR: 'Aponte a mira para o palete antes de tocar.',
    foraSimulacao: 'Clique em cima do palete.',
  };

  /** @param {{largura: number, profundidade: number, alturaMaximaCarga: number}} medidas */
  constructor(medidas = PALETE) {
    this.medidas = medidas;
    this.area = null; // AreaDeCarga, criada quando o palete é posicionado pela 1ª vez
    this.caixa = sortearCaixa(); // próxima caixa a colocar
  }

  /** Modelo 3D da área: { grupo, alturaCarga, gabarito? }. */
  criarModelo() {
    return criarPalete();
  }

  criarArea() {
    const { grupo, alturaCarga, gabarito } = this.criarModelo();
    const { largura, profundidade, alturaMaximaCarga } = this.medidas;
    this.area = new AreaDeCarga({
      grupo,
      alturaCarga,
      gabarito,
      largura,
      profundidade,
      alturaMaxima: alturaMaximaCarga,
    });
    return this.area;
  }

  /** Mira com o raio (ou some com a prévia, se não houver raio). Retorna a avaliação ou null. */
  mirar(raio) {
    if (!raio || !this.caixa) {
      this.area.esconderMira();
      return null;
    }
    return this.area.mirar(raio, this.caixa);
  }

  /** Coloca a caixa no lugar mirado. Retorna null (não está mirando) ou { item, avaliacao }. */
  colocar() {
    if (!this.caixa) return null;
    const resultado = this.area.colocar(this.caixa);
    if (resultado?.item) this.depoisDeColocar();
    return resultado;
  }

  depoisDeColocar() {
    this.caixa = sortearCaixa();
  }

  girar() {
    if (this.caixa) this.caixa = girar(this.caixa);
  }

  /** Botão "Trocar": sorteia outra caixa. */
  trocar() {
    this.caixa = sortearCaixa();
  }

  /** Tira a última caixa; ela volta a ser a próxima. Retorna o item retirado ou null. */
  desfazer() {
    const item = this.area.desfazer();
    if (item) this.caixa = item.caixa;
    return item;
  }

  /** Explica por que a caixa não pode ficar no lugar avaliado. */
  textoMotivo(avaliacao) {
    switch (avaliacao.motivo) {
      case 'cor': {
        const corDeBaixo = avaliacao.conflitos[0].caixa.cor;
        return `Não pode empilhar: caixa ${this.caixa.cor} sobre ${corDeBaixo}. ${regraDaCor(this.caixa.cor)}`;
      }
      case 'apoio':
        return (
          `Não pode: só ${Math.round(avaliacao.fracaoApoio * 100)}% da base ficaria apoiada ` +
          `(mínimo ${Math.round(APOIO_MINIMO * 100)}%).`
        );
      case 'altura':
        return `Não pode: a carga passaria do limite de ${numeroBR(this.medidas.alturaMaximaCarga, 1)} m de altura.`;
      default:
        return '';
    }
  }

  /**
   * Mensagem de orientação do quadro atual: [texto, tipo].
   * `ar`: está no AR (mira no centro da tela); `toque`: simulação numa tela de toque.
   */
  mensagem(avaliacao, { ar, toque }) {
    if (avaliacao && !avaliacao.valida) return [this.textoMotivo(avaliacao), 'aviso'];
    if (ar) {
      return [
        avaliacao
          ? 'Toque na tela para colocar a caixa aqui.'
          : 'Aponte a mira (centro da tela) para o palete.',
        'info',
      ];
    }
    if (toque) return ['Toque no palete para colocar a caixa. Arraste para girar a vista.', 'info'];
    return [
      avaliacao
        ? 'Clique para colocar a caixa aqui.'
        : 'Passe o mouse sobre o palete. Teclas: R gira, T troca, Z desfaz.',
      'info',
    ];
  }

  /** O que o painel mostra: cartão da caixa/carga e estado dos botões. */
  painel() {
    const estatisticas = this.area.carga.estatisticas();
    return {
      rotulo: 'Próxima caixa',
      caixa: this.caixa,
      estatisticas,
      trocar: { texto: 'Trocar', ativo: true },
      podeDesfazer: estatisticas.quantidade > 0,
    };
  }
}
