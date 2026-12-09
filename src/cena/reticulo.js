import * as THREE from 'three';

const EIXO_Y = new THREE.Vector3(0, 1, 0);
const _rotacaoAlvo = new THREE.Quaternion();

/**
 * Retículo: o "alvo" desenhado sobre a superfície real encontrada pelo hit test.
 *
 * Mostra um anel no ponto encontrado e o contorno da área (palete ou caçamba),
 * para o usuário ver o tamanho que ela terá antes de posicioná-la.
 */
export class Reticulo {
  constructor(largura, profundidade) {
    this.objeto = new THREE.Group();
    this.objeto.visible = false;

    const branco = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });

    // Anel pulsante + ponto central
    this.anel = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.09, 48).rotateX(-Math.PI / 2), branco);
    const ponto = new THREE.Mesh(new THREE.CircleGeometry(0.012, 20).rotateX(-Math.PI / 2), branco);

    // Contorno da área que será posicionada
    this.contorno = new THREE.Mesh(
      criarMoldura(largura, profundidade, 0.018),
      new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.8 }),
    );

    // Pequena elevação para não "brigar" com a superfície (z-fighting)
    this.anel.position.y = 0.002;
    ponto.position.y = 0.002;
    this.contorno.position.y = 0.002;

    this.objeto.add(this.anel, ponto, this.contorno);
  }

  /** Troca o tamanho do contorno (ao mudar de palete para caçamba e vice-versa). */
  definirTamanho(largura, profundidade) {
    this.contorno.geometry.dispose();
    this.contorno.geometry = criarMoldura(largura, profundidade, 0.018);
  }

  /**
   * Move o retículo para `posicao`, girado em `angulo` (radianos, em torno de Y).
   * Com `suavizar`, ele desliza até lá — isso esconde a pequena tremedeira do hit test.
   */
  atualizar(posicao, angulo, dt, suavizar = true) {
    _rotacaoAlvo.setFromAxisAngle(EIXO_Y, angulo);

    if (!this.objeto.visible || !suavizar) {
      this.objeto.position.copy(posicao);
      this.objeto.quaternion.copy(_rotacaoAlvo);
      this.objeto.visible = true;
      return;
    }

    const k = 1 - Math.exp(-15 * dt);
    this.objeto.position.lerp(posicao, k);
    this.objeto.quaternion.slerp(_rotacaoAlvo, k);
  }

  esconder() {
    this.objeto.visible = false;
  }

  /** Animação de "pulso" do anel. `t` em segundos. */
  animar(t) {
    this.anel.scale.setScalar(1 + 0.12 * Math.sin(t * 5));
  }
}

/** Moldura retangular plana (um retângulo com um furo retangular no meio). */
function criarMoldura(largura, profundidade, espessura) {
  const meiaL = largura / 2;
  const meiaP = profundidade / 2;

  const forma = new THREE.Shape();
  forma.moveTo(-meiaL, -meiaP);
  forma.lineTo(meiaL, -meiaP);
  forma.lineTo(meiaL, meiaP);
  forma.lineTo(-meiaL, meiaP);
  forma.closePath();

  const e = espessura;
  const furo = new THREE.Path();
  furo.moveTo(-meiaL + e, -meiaP + e);
  furo.lineTo(-meiaL + e, meiaP - e);
  furo.lineTo(meiaL - e, meiaP - e);
  furo.lineTo(meiaL - e, -meiaP + e);
  furo.closePath();
  forma.holes.push(furo);

  return new THREE.ShapeGeometry(forma).rotateX(-Math.PI / 2);
}
