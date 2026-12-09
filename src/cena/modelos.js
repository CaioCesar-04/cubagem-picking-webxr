import * as THREE from 'three';
import { PALETE } from '../config.js';

// Tons de madeira, alternados entre as tábuas para o palete não parecer "chapado"
const TONS_MADEIRA = [0xc8a06a, 0xbb915c, 0xd2ad78, 0xb58a55];

/**
 * Palete PBR gerado por código, peça por peça (nenhum modelo 3D pronto):
 *   1. três tábuas de baixo;
 *   2. nove blocos;
 *   3. três travessas;
 *   4. sete tábuas de cima.
 *
 * Retorna o grupo 3D (origem no centro, rente ao chão) e a altura da face de
 * cima, onde as caixas vão apoiar.
 */
export function criarPalete() {
  const { largura: L, profundidade: P } = PALETE;
  const grupo = new THREE.Group();
  grupo.name = 'palete';

  const materiais = TONS_MADEIRA.map(
    (cor) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.85 }),
  );
  const materialAresta = new THREE.LineBasicMaterial({
    color: 0x5e4126,
    transparent: true,
    opacity: 0.55,
  });

  let contador = 0;
  /** Adiciona uma peça de madeira. (x, y, z) = centro da base da peça. */
  function peca(largura, altura, profundidade, x, y, z) {
    const geometria = new THREE.BoxGeometry(largura, altura, profundidade);
    const malha = new THREE.Mesh(geometria, materiais[contador++ % materiais.length]);
    malha.position.set(x, y + altura / 2, z);
    // Arestas escuras deixam o desenho das tábuas nítido sobre a imagem da câmera
    malha.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometria), materialAresta));
    grupo.add(malha);
  }

  const espessuraTabua = 0.022;
  const larguraTabua = 0.1;
  const alturaBloco = 0.078;
  const xs = [-(L / 2 - 0.05), 0, L / 2 - 0.05]; // colunas de blocos
  const zs = [-(P / 2 - 0.05), 0, P / 2 - 0.05]; // linhas de blocos

  // 1. Tábuas de baixo (ao longo de X)
  for (const z of zs) peca(L, espessuraTabua, larguraTabua, 0, 0, z);

  // 2. Blocos
  for (const x of xs) {
    for (const z of zs) peca(0.1, alturaBloco, 0.1, x, espessuraTabua, z);
  }

  // 3. Travessas (ao longo de Z), em cima dos blocos
  const yTravessa = espessuraTabua + alturaBloco;
  for (const x of xs) peca(0.1, espessuraTabua, P, x, yTravessa, 0);

  // 4. Tábuas de cima (ao longo de X), distribuídas na profundidade
  const yTopo = yTravessa + espessuraTabua;
  const quantidade = 7;
  for (let i = 0; i < quantidade; i++) {
    const z = -P / 2 + larguraTabua / 2 + (i * (P - larguraTabua)) / (quantidade - 1);
    peca(L, espessuraTabua, larguraTabua, 0, yTopo, z);
  }

  grupo.add(criarSombra(L, P));

  return { grupo, alturaCarga: yTopo + espessuraTabua };
}

/**
 * Sombra suave no chão (textura desenhada num <canvas>).
 * Ajuda muito a dar a impressão de que o objeto virtual está "pousado" no chão real.
 */
export function criarSombra(largura, profundidade) {
  const tamanho = 256;
  const folga = 1.4; // a sombra é um pouco maior que o objeto
  const margem = (tamanho * (1 - 1 / folga)) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = tamanho;
  const ctx = canvas.getContext('2d');
  ctx.filter = 'blur(18px)';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(margem, margem, tamanho - 2 * margem, tamanho - 2 * margem);

  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(largura * folga, profundidade * folga).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    }),
  );
  sombra.position.y = 0.001;
  sombra.renderOrder = -1;
  return sombra;
}

/** Libera da memória da GPU as geometrias, materiais e texturas de um objeto. */
export function descartar(objeto) {
  objeto.traverse((filho) => {
    filho.geometry?.dispose();
    const materiais = Array.isArray(filho.material) ? filho.material : [filho.material];
    for (const material of materiais) {
      if (!material) continue;
      material.map?.dispose();
      material.dispose();
    }
  });
}
