import { CACAMBA } from '../config.js';
import { criarCacamba } from '../cena/modelos.js';
import { gerarPedido, melhorOrientacao, posicaoIndicada } from '../logica/picking.js';
import { ModuloCubagem } from './modulo-cubagem.js';

/**
 * Módulo B — Picking guiado na caçamba do caminhão.
 *
 * A caçamba é posicionada numa posição específica do chão (hit test). O sistema
 * recebe um pedido de caixas aleatórias e guia o carregamento:
 *   - QUAL caixa pegar: o pedido vem na ordem de carregamento (vermelhas → verdes → azuis);
 *   - ONDE colocar: um contorno ciano com uma seta indica o lugar (logica/picking.js),
 *     e a caixa já vem girada do jeito que encaixa melhor.
 * Quando a caixa não pode ficar no lugar mirado, as caixas que impedem piscam em
 * amarelo; se o problema é a altura, ou se a caixa não cabe em lugar nenhum,
 * quem pisca é a moldura do limite de altura da caçamba.
 */
export class ModuloPicking extends ModuloCubagem {
  id = 'cacamba';
  textos = {
    nome: 'a caçamba',
    mover: 'Mover caçamba',
    posicionado: 'Caçamba posicionada! Mire no contorno ciano e toque para carregar cada caixa.',
    novoLugar: 'Caçamba no novo lugar.',
    foraAR: 'Aponte a mira para a caçamba antes de tocar.',
    foraSimulacao: 'Clique dentro da caçamba.',
  };

  constructor() {
    super(CACAMBA);
    this.indicada = null; // lugar indicado para a caixa atual (avaliação) ou null
    this.novoPedido();
  }

  criarModelo() {
    return criarCacamba();
  }

  criarArea() {
    super.criarArea();
    this.atualizarIndicacao(true);
    return this.area;
  }

  /** Começa um pedido novo (e esvazia a caçamba, se ela já existir). */
  novoPedido() {
    const pedido = gerarPedido(CACAMBA.caixasPorPedido);
    this.total = pedido.length;
    this.caixa = pedido.shift(); // caixa atual
    this.fila = pedido; // caixas que vêm depois dela
    this.area?.limpar();
    this.atualizarIndicacao(true);
  }

  /**
   * Recalcula onde a caixa atual deve ir. Com `caixaNova`, também escolhe a
   * orientação dela (como veio ou girada) que encaixa melhor.
   */
  atualizarIndicacao(caixaNova = false) {
    if (!this.area) return;
    if (!this.caixa) {
      this.indicada = null;
    } else if (caixaNova) {
      ({ caixa: this.caixa, indicada: this.indicada } = melhorOrientacao(this.area.carga, this.caixa));
    } else {
      this.indicada = posicaoIndicada(this.area.carga, this.caixa);
    }
    this.area.indicar(this.caixa, this.indicada);
    // Caixa sem lugar possível: a moldura do limite da caçamba pisca
    this.area.limiteEmAlerta = Boolean(this.caixa) && !this.indicada;
  }

  depoisDeColocar() {
    this.caixa = this.fila.shift() ?? null;
    this.atualizarIndicacao(true);
  }

  girar() {
    super.girar();
    this.atualizarIndicacao();
  }

  /** Botão "Pular" (a caixa vai para o fim da fila) ou "Novo pedido". */
  trocar() {
    if (this.fila.length > 0) {
      this.fila.push(this.caixa);
      this.caixa = this.fila.shift();
      this.atualizarIndicacao(true);
    } else if (!this.caixa || !this.indicada) {
      this.novoPedido();
    }
  }

  desfazer() {
    const anterior = this.caixa;
    const item = super.desfazer(); // a caixa retirada volta a ser a atual
    if (item && anterior) this.fila.unshift(anterior);
    if (item) this.atualizarIndicacao();
    return item;
  }

  /** A avaliação é do lugar indicado? */
  naPosicaoIndicada(avaliacao) {
    const i = this.indicada;
    return Boolean(i) && Math.abs(avaliacao.x - i.x) < 1e-6 && Math.abs(avaliacao.z - i.z) < 1e-6;
  }

  mensagem(avaliacao, { ar, toque }) {
    if (!this.caixa) {
      return ['Pedido completo! Toque em “Novo pedido” para carregar outro.', 'ok'];
    }
    if (!this.indicada) {
      const saida = this.fila.length > 0 ? 'Pular' : 'Novo pedido';
      return [`Esta caixa não cabe em nenhum lugar da caçamba. Toque em “${saida}”.`, 'aviso'];
    }
    if (avaliacao && !avaliacao.valida) return [this.textoMotivo(avaliacao), 'aviso'];
    const acao = ar || toque ? 'Toque' : 'Clique';
    if (avaliacao && this.naPosicaoIndicada(avaliacao)) {
      return [`Posição indicada! ${acao} para carregar a caixa.`, 'ok'];
    }
    if (avaliacao) return ['Aqui também cabe, mas o contorno ciano mostra o melhor lugar.', 'info'];
    if (ar) return ['Mire no contorno ciano: é lá que esta caixa deve ir.', 'info'];
    if (toque) return ['Toque no contorno ciano para carregar a caixa. Arraste para girar a vista.', 'info'];
    return ['Passe o mouse sobre o contorno ciano. Teclas: R gira, T pula, Z desfaz.', 'info'];
  }

  painel() {
    const estatisticas = this.area.carga.estatisticas();
    const carregadas = estatisticas.quantidade;

    let trocar = { texto: 'Pular', ativo: this.fila.length > 0 };
    if (!this.caixa || (!this.indicada && this.fila.length === 0)) {
      trocar = { texto: 'Novo pedido', ativo: true };
    }
    return {
      rotulo: this.caixa ? `Caixa ${carregadas + 1} de ${this.total}` : 'Pedido completo:',
      caixa: this.caixa,
      textoSemCaixa: `${carregadas} caixas carregadas`,
      estatisticas,
      trocar,
      podeDesfazer: carregadas > 0,
    };
  }
}
