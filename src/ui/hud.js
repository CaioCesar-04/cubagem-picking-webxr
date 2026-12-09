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

  let suporteAR = false;
  let ultimaMensagem = '';

  const hud = {
    raiz,
    btnAR: $('btn-ar'),
    btnReposicionar: $('btn-reposicionar'),
    btnSair: $('btn-sair'),

    /** Mostra uma mensagem. tipo: 'info' | 'ok' | 'aviso' | 'erro'. */
    mensagem(texto, tipo = 'info') {
      const chave = tipo + texto;
      if (chave === ultimaMensagem) return; // evita mexer no DOM a cada quadro
      ultimaMensagem = chave;
      caixaMensagem.textContent = texto;
      caixaMensagem.className = `mensagem ${tipo}`;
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
