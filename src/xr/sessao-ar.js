// Sessão de Realidade Aumentada usando diretamente a WebXR Device API.

/** Verifica se o navegador consegue abrir uma sessão 'immersive-ar'. */
export async function verificarSuporteAR() {
  if (!navigator.xr) return false;
  try {
    return await navigator.xr.isSessionSupported('immersive-ar');
  } catch {
    return false;
  }
}

/**
 * iPhone/iPad. O Safari do iOS não implementa a WebXR; nesses aparelhos a RA
 * funciona abrindo a página no app HelloXR, que fornece a WebXR usando o ARKit.
 */
export function ehIOS() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    // iPad recente se identifica como Mac, mas tem tela de toque
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/**
 * Abre a sessão de RA e entrega ao Three.js.
 *
 * Recursos pedidos:
 *  - 'hit-test'    (obrigatório): detectar superfícies reais (chão, mesa);
 *  - 'dom-overlay' (opcional): manter o painel HTML visível sobre a câmera;
 *  - 'anchors'     (opcional): prender o palete a um ponto fixo do mundo real.
 */
export async function iniciarSessaoAR(renderer, raizOverlay) {
  const sessao = await navigator.xr.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test'],
    optionalFeatures: ['dom-overlay', 'anchors'],
    domOverlay: { root: raizOverlay },
  });

  // 'local': a origem é a posição do celular quando a sessão começou
  renderer.xr.setReferenceSpaceType('local');
  await renderer.xr.setSession(sessao);
  return sessao;
}
