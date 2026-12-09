import { CORES } from '../config.js';
import { numeroBR, textoLitros, textoMedidas } from '../logica/caixas.js';

const corCSS = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

/**
 * Painel HTML da aplicação (HUD).
 *
 * Durante o AR ele é a raiz do 'dom-overlay' da WebXR, então continua visível
 * por cima da imagem da câmera.
 */
export function criarHud() {
  const $ = (id) => document.getElementById(id);

  const raiz = $('hud');
  const caixaMensagem = $('mensagem');
  const seloModo = $('selo-modo');
  const caixaDepuracao = $('depuracao');
  const mira = $('mira');
  const ferramentas = $('ferramentas');
  const cartao = $('cartao-carga');
  const rotuloCaixa = $('rotulo-caixa');
  const amostraCaixa = $('amostra-caixa');
  const textoCaixa = $('texto-caixa');
  const textoCarga = $('texto-carga');

  let suporteAR = false;
  let ultimaMensagem = '';
  let avisoAte = 0; // até quando (ms) um aviso temporário tem prioridade

  function mostrar(texto, tipo) {
    const chave = tipo + texto;
    if (chave === ultimaMensagem) return; // evita mexer no DOM a cada quadro
    ultimaMensagem = chave;
    caixaMensagem.textContent = texto;
    caixaMensagem.className = `mensagem ${tipo}`;
  }

  const hud = {
    raiz,
    btnAR: $('btn-ar'),
    btnReposicionar: $('btn-reposicionar'),
    btnSair: $('btn-sair'),
    btnGirar: $('btn-girar'),
    btnTrocar: $('btn-trocar'),
    btnDesfazer: $('btn-desfazer'),
    btnModulos: { palete: $('btn-modulo-palete'), cacamba: $('btn-modulo-cacamba') },

    /**
     * Mensagem de orientação (pode ser chamada a cada quadro).
     * tipo: 'info' | 'ok' | 'aviso' | 'erro'.
     * Enquanto um aviso temporário estiver na tela, ela é ignorada.
     */
    mensagem(texto, tipo = 'info') {
      if (performance.now() < avisoAte) return;
      mostrar(texto, tipo);
    },

    /** Mostra na hora e mantém por `duracao` ms, mesmo que o quadro peça outra mensagem. */
    avisar(texto, tipo = 'info', duracao = 2500) {
      avisoAte = performance.now() + duracao;
      mostrar(texto, tipo);
    },

    /** Linha de diagnóstico (só aparece com ?debug no endereço). */
    depuracao(texto) {
      caixaDepuracao.hidden = false;
      caixaDepuracao.textContent = texto;
    },

    definirSuporteAR(suportado) {
      suporteAR = suportado;
      hud.btnAR.hidden = !suportado;
    },

    /** Ajusta o painel para o modo AR (true) ou simulação (false). */
    modoAR(ativo) {
      seloModo.textContent = ativo ? 'Realidade Aumentada' : 'Simulação';
      seloModo.classList.toggle('ar', ativo);
      hud.btnAR.hidden = ativo || !suporteAR;
      hud.btnSair.hidden = !ativo;
    },

    /** Marca a aba do módulo ativo ('palete' ou 'cacamba'). */
    mostrarModulo(id, textoMover) {
      for (const [chave, botao] of Object.entries(hud.btnModulos)) {
        botao.classList.toggle('ativa', chave === id);
        botao.setAttribute('aria-pressed', String(chave === id));
      }
      hud.btnReposicionar.textContent = textoMover;
    },

    mostrarMira(visivel) {
      mira.hidden = !visivel;
    },

    /**
     * Botões Girar / Trocar (ou Pular) / Desfazer / Mover, conforme o `painel` do
     * módulo (ver ModuloCubagem.painel). Com `painel` null, os botões somem.
     */
    mostrarFerramentas(painel) {
      ferramentas.hidden = !painel;
      if (!painel) return;
      hud.btnGirar.disabled = !painel.caixa;
      hud.btnTrocar.textContent = painel.trocar.texto;
      hud.btnTrocar.disabled = !painel.trocar.ativo;
      hud.btnDesfazer.disabled = !painel.podeDesfazer;
    },

    /**
     * Cartão com a caixa atual e os números da carga, conforme o `painel` do
     * módulo. Com `painel` null, o cartão some.
     */
    mostrarCarga(painel) {
      cartao.hidden = !painel;
      if (!painel) return;

      const { caixa } = painel;
      rotuloCaixa.textContent = painel.rotulo;
      amostraCaixa.hidden = !caixa;
      if (caixa) {
        amostraCaixa.style.background = corCSS(CORES[caixa.cor].hex);
        textoCaixa.textContent = `${caixa.cor} · ${textoMedidas(caixa)} · ${textoLitros(caixa.volume)}`;
      } else {
        textoCaixa.textContent = painel.textoSemCaixa;
      }

      const { quantidade, ocupacao, altura, porCor } = painel.estatisticas;
      textoCarga.replaceChildren();
      if (quantidade === 0) {
        textoCarga.textContent = 'Nenhuma caixa colocada ainda';
        return;
      }
      textoCarga.append(`${quantidade} ${quantidade === 1 ? 'caixa' : 'caixas'}:`);
      for (const [cor, n] of Object.entries(porCor)) {
        const amostra = document.createElement('span');
        amostra.className = 'amostra pequena';
        amostra.style.background = corCSS(CORES[cor].hex);
        textoCarga.append(' ', amostra, String(n));
      }
      textoCarga.append(
        ` · ${Math.round(ocupacao * 100)}% do volume · altura ${numeroBR(altura, 2)} m`,
      );
    },
  };

  // Um toque num botão durante o AR não pode virar o evento 'select' da WebXR
  // (senão, ao apertar "Girar", uma caixa seria colocada no mesmo toque).
  for (const painel of raiz.querySelectorAll('.painel')) {
    painel.addEventListener('beforexrselect', (evento) => evento.preventDefault());
  }

  return hud;
}
