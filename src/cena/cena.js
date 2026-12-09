import * as THREE from 'three';

const COR_FUNDO_SIMULACAO = 0x1b1f24;

/**
 * Cria o renderizador, a cena, a câmera e as luzes.
 *
 * O mesmo conjunto serve para os dois modos:
 *  - Realidade Aumentada: a WebXR controla a câmera e o fundo é a imagem real;
 *  - Simulação (computador): a câmera é controlada pelo mouse e há um chão virtual.
 */
export function criarCena() {
  // alpha: true deixa o fundo transparente, para a imagem da câmera aparecer no AR
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true; // liga o suporte à WebXR Device API
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.01,
    50,
  );

  // Luz do "céu" (ilumina tudo por igual) + luz direcional, para as faces
  // dos objetos ficarem com tons diferentes e o volume ser percebido.
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 2.2));
  const sol = new THREE.DirectionalLight(0xffffff, 1.8);
  sol.position.set(1.5, 3, 2);
  scene.add(sol);

  // Cenário que só existe no modo de simulação
  const cenarioSimulacao = criarCenarioSimulacao();
  scene.add(cenarioSimulacao);

  window.addEventListener('resize', () => {
    // Durante o AR o tamanho é definido pela própria sessão WebXR
    if (renderer.xr.isPresenting) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const cena = {
    renderer,
    scene,
    camera,

    /** Liga/desliga o cenário de simulação (fundo, neblina e chão quadriculado). */
    modoSimulacao(ativo) {
      cenarioSimulacao.visible = ativo;
      scene.background = ativo ? new THREE.Color(COR_FUNDO_SIMULACAO) : null;
      scene.fog = ativo ? new THREE.Fog(COR_FUNDO_SIMULACAO, 5, 12) : null;
    },

    /** Volta a câmera para a posição inicial da simulação. */
    reiniciarCamera() {
      camera.position.set(1.6, 1.5, 2.2);
      camera.fov = 60;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
    },
  };

  cena.modoSimulacao(true);
  cena.reiniciarCamera();
  return cena;
}

/** Chão virtual usado no computador, no lugar do chão real detectado pelo hit test. */
function criarCenarioSimulacao() {
  const grupo = new THREE.Group();

  const piso = new THREE.Mesh(
    new THREE.CircleGeometry(8, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 1 }),
  );
  piso.position.y = -0.002;

  const grade = new THREE.GridHelper(12, 24, 0x5a6470, 0x3a414b);
  grade.position.y = -0.001;

  grupo.add(piso, grade);
  return grupo;
}
