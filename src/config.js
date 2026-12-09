// Configurações gerais do sistema.
// Todas as medidas estão em METROS: na WebXR, 1 unidade do Three.js
// corresponde a 1 metro no mundo real.

/** Palete PBR (padrão brasileiro): 1,20 m x 1,00 m. */
export const PALETE = {
  largura: 1.2, // eixo X
  profundidade: 1.0, // eixo Z
  alturaMaximaCarga: 1.0, // altura máxima da pilha de caixas sobre o palete
};

/**
 * Caçamba do caminhão (Módulo B). Medidas INTERNAS da área de carga.
 * A traseira (aberta) fica no lado +Z, virada para quem posiciona; a cabine fica no -Z.
 */
export const CACAMBA = {
  largura: 1.4, // eixo X
  profundidade: 2.0, // eixo Z (comprimento da caçamba)
  alturaPiso: 0.36, // altura do piso da caçamba em relação ao chão
  alturaLaterais: 0.4, // altura das paredes laterais, acima do piso
  alturaMaximaCarga: 1.0, // limite de altura da carga acima do piso (a "moldura")
  caixasPorPedido: 12, // quantas caixas cada pedido tem
};

/**
 * Inclinação máxima (em graus) para uma superfície ser aceita como chão ou mesa.
 * Paredes e superfícies muito inclinadas são ignoradas pelo hit test.
 */
export const INCLINACAO_MAXIMA = 15;

/**
 * Caixas: cada medida (largura, altura e profundidade) é sorteada entre
 * `medidaMinima` e `medidaMaxima`, em passos de `passo` (15, 20, 25 … 50 cm).
 */
export const CAIXA = {
  medidaMinima: 0.15,
  medidaMaxima: 0.5,
  passo: 0.05,
};

/**
 * Limites de volume (m³) que definem a cor da caixa (enunciado):
 *   Vermelha: V > X      Verde: Y < V < X      Azul: V < Y
 * O enunciado não fixa X e Y. Com 20 L e 45 L as três cores saem com frequência
 * parecida (≈ 29% azuis, 47% verdes, 24% vermelhas). Empates (V = X ou V = Y)
 * contam como verde.
 */
export const LIMITES_VOLUME = {
  X: 0.045, // 45 litros
  Y: 0.02, // 20 litros
};

/**
 * Cores das caixas. O `nivel` resume a regra de empilhamento do enunciado:
 * uma caixa só pode ficar em cima de outra com nível MAIOR ou IGUAL ao dela.
 *   vermelha (3): só em cima de vermelha
 *   verde    (2): em cima de verde ou vermelha
 *   azul     (1): em cima de qualquer cor
 */
export const CORES = {
  vermelha: { nome: 'vermelha', nivel: 3, hex: 0xe53935 },
  verde: { nome: 'verde', nivel: 2, hex: 0x43a047 },
  azul: { nome: 'azul', nivel: 1, hex: 0x1e88e5 },
};

/** Fração mínima da base da caixa que precisa estar apoiada (0,6 = 60%). */
export const APOIO_MINIMO = 0.6;

/** As caixas se encaixam numa grade de 5 cm, para ficarem alinhadas entre si. */
export const GRADE = 0.05;

/** Cor usada para destacar o que impede o empilhamento. */
export const COR_DESTAQUE = 0xffd000;

/** Cor do contorno que indica onde a caixa deve ir (Módulo B). */
export const COR_INDICACAO = 0x00e5ff;
