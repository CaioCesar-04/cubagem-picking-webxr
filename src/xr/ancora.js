import * as THREE from 'three';

const _matriz = new THREE.Matrix4();
const _escala = new THREE.Vector3();

/**
 * Âncora (XRAnchor): pede ao ARCore para "segurar" um ponto do mundo real.
 * Quando o rastreamento se corrige, a âncora acompanha a correção e o objeto
 * preso a ela não "escorrega" pelo chão.
 *
 * Precisa ser chamada dentro do quadro da WebXR (o `frame` tem que estar ativo).
 * Retorna uma Promise com a âncora, ou com null se o aparelho não suportar.
 */
export async function criarAncora(frame, espacoReferencia, objeto) {
  if (typeof frame.createAnchor !== 'function') return null;

  const { position: p, quaternion: q } = objeto;
  const pose = new XRRigidTransform(
    { x: p.x, y: p.y, z: p.z },
    { x: q.x, y: q.y, z: q.z, w: q.w },
  );

  try {
    return await frame.createAnchor(pose, espacoReferencia);
  } catch (erro) {
    console.warn('[WebXR] Não foi possível criar a âncora:', erro);
    return null;
  }
}

/** Copia para o objeto 3D a pose atual da âncora (chamado a cada quadro). */
export function seguirAncora(frame, espacoReferencia, ancora, objeto) {
  if (!frame.trackedAnchors?.has(ancora)) return;

  const pose = frame.getPose(ancora.anchorSpace, espacoReferencia);
  if (!pose) return;

  _matriz.fromArray(pose.transform.matrix);
  _matriz.decompose(objeto.position, objeto.quaternion, _escala);
}

/** Remove a âncora sem quebrar caso a sessão já tenha terminado. */
export function apagarAncora(ancora) {
  try {
    ancora?.delete();
  } catch {
    // a sessão já acabou: nada a fazer
  }
}
