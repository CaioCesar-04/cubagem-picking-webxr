// Programa principal: liga a cena Three.js, a sessão WebXR, o hit test e o painel.
//
// Fluxo no celular (Realidade Aumentada):
//   1. "Iniciar AR" abre a sessão 'immersive-ar';
//   2. o hit test procura o chão/mesa e o retículo mostra onde o palete vai ficar;
//   3. um toque na tela (evento 'select') posiciona o palete, preso por uma âncora.
//
// Sem suporte a AR (computador), a mesma aplicação roda em modo de simulação:
// o mouse faz o papel da câmera e um clique no chão virtual faz o papel do hit test.

import './estilo.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { PALETE, INCLINACAO_MAXIMA } from './config.js';
import { criarCena } from './cena/cena.js';
import { Reticulo } from './cena/reticulo.js';
import { criarPalete, descartar } from './cena/modelos.js';
import { verificarSuporteAR, iniciarSessaoAR, ehIOS } from './xr/sessao-ar.js';
import { HitTest } from './xr/hit-test.js';
import { criarAncora, seguirAncora, apagarAncora } from './xr/ancora.js';
import { criarHud } from './ui/hud.js';

// ------------------------------------------------------------------
// Montagem da cena e do painel
// ------------------------------------------------------------------
const cena = criarCena();
const { renderer, scene, camera } = cena;
const hud = criarHud();

const reticulo = new Reticulo(PALETE.largura, PALETE.profundidade);
scene.add(reticulo.objeto);

const hitTest = new HitTest();

// ------------------------------------------------------------------
// Estado da aplicação
// ------------------------------------------------------------------
let suporteAR = false;
let sessao = null; // XRSession ativa (null = modo simulação)
let area = null; // palete posicionado: { grupo, ancora }
let toquePendente = false; // houve um toque/clique que o próximo quadro deve tratar

// Por quanto tempo (s) o último resultado do hit test continua valendo.
// No iPhone (app HelloXR) o resultado chega com alguns quadros de atraso, então
// muitos quadros vêm sem resultado; sem essa tolerância o toque se perderia.
const VALIDADE_ACERTO = 0.5;
let tempoSemAcerto = Infinity;

// Diagnóstico: com "?debug" no fim do endereço, alguns números aparecem na tela
// (útil no celular, onde não dá para abrir o console do navegador).
const DEPURAR = new URLSearchParams(window.location.search).has('debug');
const diagnostico = {
  quadros: 0,
  comResultado: 0,
  toquesSelect: 0, // toques que chegaram pelo evento 'select' da WebXR
  toquesTela: 0, // toques que chegaram pelo evento 'touchend' do navegador
  ultimaAtualizacao: 0,
};

// ------------------------------------------------------------------
// Toque na tela durante o AR
// ------------------------------------------------------------------
// O caminho padrão é o evento 'select' da WebXR. Como reserva, também ouvimos o
// 'touchend' do navegador: no iPhone (HelloXR) o 'select' pode não chegar.
// Um mesmo toque pode chegar pelos dois caminhos, então toques muito próximos
// (menos de INTERVALO_MINIMO_TOQUE ms) contam como um só.
const INTERVALO_MINIMO_TOQUE = 350;
let ultimoToque = -Infinity;

function registrarToque() {
  const agora = performance.now();
  if (agora - ultimoToque < INTERVALO_MINIMO_TOQUE) return;
  ultimoToque = agora;
  toquePendente = true;
}

function aoSelecionarXR() {
  diagnostico.toquesSelect++;
  registrarToque();
}

function aoSoltarDedo(evento) {
  if (!sessao) return;
  // Toques nos botões do painel não posicionam nada
  if (evento.target instanceof Element && evento.target.closest('button')) return;
  diagnostico.toquesTela++;
  registrarToque();
}
document.addEventListener('touchend', aoSoltarDedo);

// ------------------------------------------------------------------
// Modo simulação: câmera orbital e "hit test" com o mouse no chão virtual
// ------------------------------------------------------------------
const controles = new OrbitControls(camera, renderer.domElement);
controles.enableDamping = true;
controles.maxPolarAngle = Math.PI * 0.48; // não deixa a câmera passar para baixo do chão
controles.maxDistance = 8;

const raycaster = new THREE.Raycaster();
const ponteiro = new THREE.Vector2();
const planoChao = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const pontoChao = new THREE.Vector3();
let ponteiroNaTela = false;
let inicioDoClique = null;

function atualizarPonteiro(evento) {
  ponteiro.x = (evento.clientX / window.innerWidth) * 2 - 1;
  ponteiro.y = -(evento.clientY / window.innerHeight) * 2 + 1;
  ponteiroNaTela = true;
}

renderer.domElement.addEventListener('pointermove', atualizarPonteiro);
renderer.domElement.addEventListener('pointerleave', () => (ponteiroNaTela = false));
renderer.domElement.addEventListener('pointerdown', (evento) => {
  inicioDoClique = { x: evento.clientX, y: evento.clientY };
});
renderer.domElement.addEventListener('pointerup', (evento) => {
  if (!inicioDoClique || sessao) return;
  // Se o mouse andou, foi um "arrastar" para girar a câmera, não um clique
  const arrastou =
    Math.hypot(evento.clientX - inicioDoClique.x, evento.clientY - inicioDoClique.y) > 6;
  inicioDoClique = null;
  if (!arrastou) {
    atualizarPonteiro(evento);
    toquePendente = true;
  }
});

/** Ponto do chão virtual sob o mouse, ou null. */
function pontoNoChaoSimulado() {
  if (!ponteiroNaTela) return null;
  raycaster.setFromCamera(ponteiro, camera);
  const ponto = raycaster.ray.intersectPlane(planoChao, pontoChao);
  return ponto && ponto.length() < 7 ? ponto : null;
}

// ------------------------------------------------------------------
// Palete: posicionar e remover
// ------------------------------------------------------------------

/** Ângulo (em Y) para o objeto em `ponto` ficar de frente para quem está em `observador`. */
function anguloParaObservador(ponto, observador) {
  return Math.atan2(observador.x - ponto.x, observador.z - ponto.z);
}

/**
 * Coloca o palete onde está o retículo.
 * No AR (`frame` informado) também cria uma âncora para ele ficar estável.
 */
function posicionarPalete(frame, espacoReferencia) {
  removerPalete();

  const { grupo } = criarPalete();
  grupo.position.copy(reticulo.objeto.position);
  grupo.quaternion.copy(reticulo.objeto.quaternion);
  scene.add(grupo);

  const novaArea = { grupo, ancora: null };
  area = novaArea;
  reticulo.esconder();
  hud.mostrarReposicionar(true);
  hud.avisar('Palete posicionado! Use “Reposicionar palete” para mudar de lugar.', 'ok');

  if (frame) {
    criarAncora(frame, espacoReferencia, grupo).then((ancora) => {
      if (!ancora) return;
      // Se o palete foi removido enquanto a âncora era criada, ela não serve mais
      if (area === novaArea) novaArea.ancora = ancora;
      else apagarAncora(ancora);
    });
  }
}

function removerPalete() {
  if (!area) return;
  apagarAncora(area.ancora);
  scene.remove(area.grupo);
  descartar(area.grupo);
  area = null;
  tempoSemAcerto = Infinity; // o retículo só volta quando o hit test achar o chão de novo
  hud.mostrarReposicionar(false);
}

// ------------------------------------------------------------------
// Sessão de Realidade Aumentada
// ------------------------------------------------------------------
hud.btnAR.addEventListener('click', async () => {
  hud.btnAR.disabled = true;
  try {
    sessao = await iniciarSessaoAR(renderer, hud.raiz);
    aoIniciarSessao();
  } catch (erro) {
    console.error(erro);
    hud.mensagem(`Não foi possível iniciar o AR: ${erro.message}`, 'erro');
  } finally {
    hud.btnAR.disabled = false;
  }
});

hud.btnSair.addEventListener('click', () => sessao?.end());

hud.btnReposicionar.addEventListener('click', () => {
  removerPalete();
  if (!sessao) mensagemSimulacao();
});

function aoIniciarSessao() {
  document.body.classList.add('em-ar');
  cena.modoSimulacao(false);
  controles.enabled = false;
  removerPalete();
  reticulo.esconder();
  tempoSemAcerto = Infinity;
  Object.assign(diagnostico, { quadros: 0, comResultado: 0, toquesSelect: 0, toquesTela: 0 });
  hud.modoAR(true);

  // Toque na tela durante o AR: a WebXR dispara o evento 'select'
  sessao.addEventListener('select', aoSelecionarXR);
  sessao.addEventListener('end', aoEncerrarSessao);

  hitTest.iniciar(sessao).catch((erro) => {
    console.error(erro);
    hud.mensagem(`Hit test indisponível: ${erro.message}`, 'erro');
  });
}

function aoEncerrarSessao() {
  sessao = null;
  hitTest.descartar();
  document.body.classList.remove('em-ar');
  cena.modoSimulacao(true);
  // Durante o AR a WebXR mexe na câmera; ao sair, ela volta para a vista da simulação
  cena.reiniciarCamera();
  controles.target.set(0, 0.3, 0);
  controles.enabled = true;
  controles.update();
  removerPalete();
  hud.modoAR(false);
  mensagemSimulacao();
}

function mensagemSimulacao() {
  if (!window.isSecureContext) {
    hud.mensagem(
      'A Realidade Aumentada só funciona em HTTPS. Aqui você pode usar o modo simulação: clique no chão.',
      'aviso',
    );
  } else if (suporteAR) {
    hud.mensagem('Toque em “Iniciar AR” e aponte a câmera para o chão.');
  } else if (ehIOS()) {
    hud.mensagem(
      'No iPhone, o Safari não tem Realidade Aumentada. Abra este link no app HelloXR. Aqui você pode testar o modo simulação: toque no chão.',
      'aviso',
    );
  } else {
    hud.mensagem('Modo simulação: clique no chão para posicionar o palete. Arraste para girar a vista.');
  }
}

// ------------------------------------------------------------------
// Laço de renderização (roda a cada quadro, no AR ou na simulação)
// ------------------------------------------------------------------
let tempoAnterior = 0;

renderer.setAnimationLoop((tempo, frame) => {
  const dt = THREE.MathUtils.clamp((tempo - tempoAnterior) / 1000, 0, 0.1);
  tempoAnterior = tempo;

  // `frame` (XRFrame) só existe durante a sessão de AR
  if (frame) quadroAR(frame, dt);
  else quadroSimulacao();

  reticulo.animar(tempo / 1000);
  atualizarDiagnostico(tempo);
  renderer.render(scene, camera);
});

function quadroAR(frame, dt) {
  const espacoReferencia = renderer.xr.getReferenceSpace();

  // Palete já posicionado: só acompanha a âncora
  if (area) {
    if (area.ancora) seguirAncora(frame, espacoReferencia, area.ancora, area.grupo);
    reticulo.esconder();
    toquePendente = false;
    return;
  }

  const acerto = hitTest.testar(frame, espacoReferencia, INCLINACAO_MAXIMA);
  diagnostico.quadros++;
  if (acerto) diagnostico.comResultado++;

  if (acerto?.horizontal) {
    tempoSemAcerto = 0;
    // O palete fica de frente para o celular
    const viewer = frame.getViewerPose(espacoReferencia);
    const angulo = viewer
      ? anguloParaObservador(acerto.ponto, viewer.transform.position)
      : reticulo.objeto.rotation.y;
    reticulo.atualizar(acerto.ponto, angulo, dt);
    hud.mensagem('Toque na tela para posicionar o palete aqui.');
  } else {
    // Quadro sem resultado: o retículo só some depois de VALIDADE_ACERTO segundos
    tempoSemAcerto += dt;
    if (tempoSemAcerto > VALIDADE_ACERTO) {
      reticulo.esconder();
      if (acerto) {
        hud.mensagem('Essa superfície não é horizontal. Aponte para o chão ou uma mesa.', 'aviso');
      } else {
        hud.mensagem('Aponte a câmera para o chão e mova o celular devagar…');
      }
    }
  }

  // O toque usa o retículo que está na tela, mesmo que este quadro não tenha trazido
  // um resultado novo do hit test.
  if (toquePendente) {
    if (reticulo.objeto.visible) {
      posicionarPalete(frame, espacoReferencia);
    } else {
      hud.avisar('Ainda não encontrei o chão. Aponte para o chão e mova o celular devagar.', 'aviso');
    }
  }

  toquePendente = false;
}

/** Atualiza a linha de diagnóstico (modo ?debug) duas vezes por segundo. */
function atualizarDiagnostico(tempo) {
  if (!DEPURAR || tempo - diagnostico.ultimaAtualizacao < 500) return;
  diagnostico.ultimaAtualizacao = tempo;
  const { quadros, comResultado, toquesSelect, toquesTela } = diagnostico;
  const taxa = quadros ? Math.round((100 * comResultado) / quadros) : 0;
  const ancoras = typeof XRFrame !== 'undefined' && 'createAnchor' in XRFrame.prototype;
  hud.depuracao(
    `AR: ${sessao ? 'sim' : 'não'} | quadros: ${quadros} | com hit test: ${taxa}%\n` +
      `toques: select ${toquesSelect}, tela ${toquesTela} | palete: ${area ? 'sim' : 'não'}\n` +
      `âncora: ${area?.ancora ? 'sim' : ancoras ? 'suportada' : 'não suportada'}`,
  );
}

function quadroSimulacao() {
  controles.update();

  if (!area) {
    const ponto = pontoNoChaoSimulado();
    if (ponto) {
      reticulo.atualizar(ponto, anguloParaObservador(ponto, camera.position), 0, false);
      if (toquePendente) posicionarPalete(null, null);
    } else {
      reticulo.esconder();
    }
  }

  toquePendente = false;
}

// ------------------------------------------------------------------
// Início
// ------------------------------------------------------------------
async function iniciar() {
  controles.target.set(0, 0.3, 0);
  controles.update();
  hud.modoAR(false);

  suporteAR = await verificarSuporteAR();
  hud.definirSuporteAR(suporteAR);
  mensagemSimulacao();
}

iniciar();
