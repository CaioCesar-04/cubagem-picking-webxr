import * as THREE from 'three';

const _matriz = new THREE.Matrix4();
const _rotacao = new THREE.Quaternion();
const _escala = new THREE.Vector3();
const _normal = new THREE.Vector3();

/**
 * Hit test da WebXR.
 *
 * A cada quadro, o ARCore lança um raio a partir do centro da tela (espaço
 * 'viewer') e informa onde ele encontra uma superfície real.
 */
export class HitTest {
  constructor() {
    this.fonte = null; // XRHitTestSource
    this.ponto = new THREE.Vector3(); // reaproveitado a cada quadro
  }

  async iniciar(sessao) {
    const espacoViewer = await sessao.requestReferenceSpace('viewer');
    this.fonte = await sessao.requestHitTestSource({ space: espacoViewer });
  }

  /** Chamado quando a sessão termina (a fonte deixa de valer junto com ela). */
  descartar() {
    this.fonte = null;
  }

  /**
   * Faz o teste no quadro atual.
   * Retorna null se nada foi encontrado, ou { ponto, horizontal }:
   *  - ponto: posição (THREE.Vector3) da superfície no espaço de referência;
   *  - horizontal: true se a superfície é chão/mesa (inclinação <= `inclinacaoMaxima` graus).
   */
  testar(frame, espacoReferencia, inclinacaoMaxima) {
    if (!this.fonte) return null;

    const resultados = frame.getHitTestResults(this.fonte);
    if (resultados.length === 0) return null;

    const pose = resultados[0].getPose(espacoReferencia);
    if (!pose) return null;

    _matriz.fromArray(pose.transform.matrix);
    _matriz.decompose(this.ponto, _rotacao, _escala);

    // Na pose do hit test, o eixo Y aponta na direção da normal da superfície.
    // Se ela estiver perto da vertical do mundo, a superfície é horizontal.
    _normal.set(0, 1, 0).applyQuaternion(_rotacao);
    const horizontal = _normal.y >= Math.cos(THREE.MathUtils.degToRad(inclinacaoMaxima));

    return { ponto: this.ponto, horizontal };
  }
}
