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

    mostrarReposicionar(visivel) {
      hud.btnReposicionar.hidden = !visivel;
    },
  };

  // Um toque num botão durante o AR não pode virar o evento 'select' da WebXR
  // (senão, ao apertar "Reposicionar", o palete seria posicionado no mesmo toque).
  for (const painel of raiz.querySelectorAll('.painel')) {
    painel.addEventListener('beforexrselect', (evento) => evento.preventDefault());
  }

  return hud;
}
