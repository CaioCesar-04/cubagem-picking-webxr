import * as THREE from 'three';
import { CORES, COR_DESTAQUE, COR_INDICACAO } from '../config.js';
import { textoLitros } from '../logica/caixas.js';

/**
 * Malha 3D de uma caixa, gerada a partir das medidas sorteadas.
 * A origem fica no centro da base (assim a posição y é a altura onde ela apoia).
 * Na tampa vai um rótulo com o volume, para mostrar por que ela tem aquela cor.
 */
export function criarMalhaCaixa(caixa) {
  const { largura, altura, profundidade } = caixa;
  const geometria = new THREE.BoxGeometry(largura, altura, profundidade).translate(0, altura / 2, 0);
  const malha = new THREE.Mesh(
    geometria,
    new THREE.MeshStandardMaterial({ color: CORES[caixa.cor].hex, roughness: 0.65 }),
  );
  malha.userData.corOriginal = new THREE.Color(CORES[caixa.cor].hex); // para voltar após o destaque

  // Arestas escuras separam visualmente caixas encostadas da mesma cor
  malha.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(geometria),
      new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5 }),
    ),
  );

  malha.add(criarRotulo(textoLitros(caixa.volume), largura, altura, profundidade));
  return malha;
}

/** Plano com um texto desenhado num <canvas>, deitado sobre a tampa da caixa. */
function criarRotulo(texto, largura, altura, profundidade) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 76px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.strokeText(texto, 128, 68);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(texto, 128, 68);

  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;

  // O rótulo tem proporção 2:1 e ocupa no máximo 85% da tampa
  const larguraRotulo = Math.min(largura, profundidade * 2) * 0.85;
  const rotulo = new THREE.Mesh(
    new THREE.PlaneGeometry(larguraRotulo, larguraRotulo / 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: textura, transparent: true, depthWrite: false }),
  );
  rotulo.position.y = altura + 0.002;
  return rotulo;
}

const AMARELO = new THREE.Color(COR_DESTAQUE);

/**
 * Destaca uma caixa misturando a cor dela com amarelo:
 * k = 0 → cor normal; k = 1 → totalmente amarela (e um pouco brilhante).
 */
export function destacar(malha, k) {
  const { material } = malha;
  material.color.lerpColors(malha.userData.corOriginal, AMARELO, k);
  material.emissive.copy(AMARELO).multiplyScalar(0.3 * k);
}

/**
 * Caixa "fantasma": prévia semitransparente de onde a próxima caixa vai ficar.
 *   - pode colocar:     cor da caixa, arestas brancas;
 *   - não pode colocar: bem transparente, arestas amarelas piscando.
 * É um cubo de 1 m redimensionado (scale), então serve para qualquer medida.
 */
export class Fantasma {
  constructor() {
    const geometria = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    this.material = new THREE.MeshStandardMaterial({
      transparent: true,
      depthWrite: false,
      roughness: 0.65,
    });
    this.materialAresta = new THREE.LineBasicMaterial({ transparent: true });
    this.objeto = new THREE.Mesh(geometria, this.material);
    this.objeto.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometria), this.materialAresta));
    this.objeto.renderOrder = 1;
    this.objeto.visible = false;
    this.valida = true;
  }

  /** Mostra a prévia da `caixa` com a base em (x, y, z). */
  mostrar(caixa, { x, y, z }, valida) {
    this.objeto.position.set(x, y, z);
    this.objeto.scale.set(caixa.largura, caixa.altura, caixa.profundidade);
    this.material.color.setHex(CORES[caixa.cor].hex);
    this.material.opacity = valida ? 0.55 : 0.2;
    this.materialAresta.color.setHex(valida ? 0xffffff : COR_DESTAQUE);
    this.valida = valida;
    this.objeto.visible = true;
  }

  esconder() {
    this.objeto.visible = false;
  }

  /** `t` em segundos: quando não pode colocar, as arestas piscam. */
  animar(t) {
    this.materialAresta.opacity = this.valida ? 0.9 : 0.35 + 0.65 * Math.abs(Math.sin(t * 6));
  }
}

/**
 * Indicação do picking guiado (Módulo B): contorno ciano no lugar onde a caixa
 * DEVE ir, com uma seta flutuando em cima.
 */
export class Indicador {
  constructor() {
    const geometria = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    this.materialAresta = new THREE.LineBasicMaterial({ color: COR_INDICACAO, transparent: true });
    this.contorno = new THREE.Mesh(
      geometria,
      new THREE.MeshBasicMaterial({
        color: COR_INDICACAO,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      }),
    );
    this.contorno.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometria), this.materialAresta));

    // Cone de ponta para baixo
    this.seta = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.12, 16).rotateX(Math.PI),
      new THREE.MeshBasicMaterial({ color: COR_INDICACAO }),
    );

    this.objeto = new THREE.Group();
    this.objeto.add(this.contorno, this.seta);
    this.objeto.renderOrder = 2;
    this.objeto.visible = false;
    this.alturaSeta = 0;
  }

  /** Mostra o lugar indicado para a `caixa`, com a base em (x, y, z). */
  mostrar(caixa, { x, y, z }) {
    this.objeto.position.set(x, y, z);
    this.contorno.scale.set(caixa.largura, caixa.altura, caixa.profundidade);
    this.alturaSeta = caixa.altura + 0.12;
    this.objeto.visible = true;
  }

  esconder() {
    this.objeto.visible = false;
  }

  /** `t` em segundos: a seta sobe e desce e o contorno pulsa. */
  animar(t) {
    this.seta.position.y = this.alturaSeta + 0.04 * Math.sin(t * 4);
    this.materialAresta.opacity = 0.55 + 0.45 * Math.abs(Math.sin(t * 3));
  }
}
