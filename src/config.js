// Configurações gerais do sistema.
// Todas as medidas estão em METROS: na WebXR, 1 unidade do Three.js
// corresponde a 1 metro no mundo real.

/** Palete PBR (padrão brasileiro): 1,20 m x 1,00 m. */
export const PALETE = {
  largura: 1.2, // eixo X
  profundidade: 1.0, // eixo Z
};

/**
 * Inclinação máxima (em graus) para uma superfície ser aceita como chão ou mesa.
 * Paredes e superfícies muito inclinadas são ignoradas pelo hit test.
 */
export const INCLINACAO_MAXIMA = 15;
