// Programa principal: liga a cena Three.js, a sessão WebXR, o hit test e o painel.
//
// Fluxo no celular (Realidade Aumentada):
//   1. "Iniciar AR" abre a sessão 'immersive-ar';
//   2. o hit test procura o chão/mesa e o retículo mostra onde a área de carga
//      (palete ou caçamba, conforme o módulo escolhido) vai ficar;
//   3. um toque na tela posiciona a área, presa por uma âncora;
//   4. a mira no centro da tela aponta onde a caixa vai ficar. A caixa "fantasma"
//      mostra o lugar; um toque coloca a caixa, se as regras permitirem. Quando não
//      pode, o que impede o empilhamento pisca em amarelo e a mensagem explica o motivo.
//
// Módulo A (cubagem no palete): src/modulos/modulo-cubagem.js
// Módulo B (picking guiado na caçamba): src/modulos/modulo-picking.js
//
// Sem suporte a AR (computador), a mesma aplicação roda em modo de simulação:
// o mouse faz o papel da câmera, da mira e do hit test.

import './estilo.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { INCLINACAO_MAXIMA } from './config.js';
import { criarCena } from './cena/cena.js';
import { Reticulo } from './cena/reticulo.js';
import { ModuloCubagem } from './modulos/modulo-cubagem.js';
import { ModuloPicking } from './modulos/modulo-picking.js';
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

const hitTest = new HitTest();

// ------------------------------------------------------------------
// Estado da aplicação
// ------------------------------------------------------------------
// Cada módulo tem a sua área de carga e a sua carga; trocar de módulo não apaga nada.
const modulos = { palete: new ModuloCubagem(), cacamba: new ModuloPicking() };
let modulo = modulos.palete; // módulo ativo

const reticulo = new Reticulo(modulo.medidas.largura, modulo.medidas.profundidade);
scene.add(reticulo.objeto);

let suporteAR = false;
let sessao = null; // XRSession ativa (null = modo simulação)
let posicionando = true; // true enquanto a área não está no lugar (o retículo escolhe onde)
let toquePendente = false; // houve um toque/clique que o próximo quadro deve tratar
let posicionamentos = 0; // conta os posicionamentos, para descartar âncoras atrasadas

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
  if (evento.target instanceof Element && evento.target.closest('button, .abas')) return;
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
// Celular/tablet sem AR: não há mouse "passando por cima", só toques
const TELA_DE_TOQUE = window.matchMedia('(pointer: coarse)').matches;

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
// Mira: raio que sai do centro da tela (AR) ou do mouse (simulação)
// ------------------------------------------------------------------
const raioMira = new THREE.Ray();
const _matrizVista = new THREE.Matrix4();
const _projecaoInversa = new THREE.Matrix4();

function raioDeMira(frame, espacoReferencia) {
  if (frame) {
    const vista = frame.getViewerPose(espacoReferencia)?.views[0];
    if (!vista) return null;
    // Mesmo cálculo do Raycaster.setFromCamera, mas com a câmera do quadro atual:
    // o centro da tela (0, 0) é "desprojetado" e levado para o mundo.
    _matrizVista.fromArray(vista.transform.matrix);
    _projecaoInversa.fromArray(vista.projectionMatrix).invert();
    raioMira.origin.setFromMatrixPosition(_matrizVista);
    raioMira.direction
      .set(0, 0, 0.5)
      .applyMatrix4(_projecaoInversa)
      .applyMatrix4(_matrizVista)
      .sub(raioMira.origin)
      .normalize();
    return raioMira;
  }
  if (!ponteiroNaTela) return null;
  raycaster.setFromCamera(ponteiro, camera);
  return raioMira.copy(raycaster.ray);
}

// ------------------------------------------------------------------
// Área de carga (palete ou caçamba): posicionar, mover e trocar de módulo
// ------------------------------------------------------------------

/** Ângulo (em Y) para o objeto em `ponto` ficar de frente para quem está em `observador`. */
function anguloParaObservador(ponto, observador) {
  return Math.atan2(observador.x - ponto.x, observador.z - ponto.z);
}

/**
 * Coloca a área do módulo ativo (com a carga que já tiver) onde está o retículo.
 * No AR (`frame` informado) também cria uma âncora para ela ficar estável.
 */
function posicionarArea(frame, espacoReferencia) {
  const primeiraVez = !modulo.area;
  const area = modulo.area ?? modulo.criarArea();

  const { grupo } = area;
  grupo.position.copy(reticulo.objeto.position);
  grupo.quaternion.copy(reticulo.objeto.quaternion);
  scene.add(grupo);

  posicionando = false;
  reticulo.esconder();
  atualizarPainel();
  hud.avisar(primeiraVez ? modulo.textos.posicionado : modulo.textos.novoLugar, 'ok');

  if (frame) {
    const numero = ++posicionamentos;
    criarAncora(frame, espacoReferencia, grupo).then((ancora) => {
      if (!ancora) return;
      // Se a área foi movida (ou trocada) enquanto a âncora era criada, ela não serve mais
      if (numero === posicionamentos && !posicionando && sessao && modulo.area === area) {
        area.ancora = ancora;
      } else {
        apagarAncora(ancora);
      }
    });
  }
}

/** Tira a área do lugar (a carga vai junto) para posicioná-la de novo. */
function pegarArea() {
  posicionando = true;
  posicionamentos++; // âncora que ainda estiver sendo criada não vale mais
  tempoSemAcerto = Infinity; // o retículo só volta quando o hit test achar o chão de novo
  const { area } = modulo;
  if (area) {
    apagarAncora(area.ancora);
    area.ancora = null;
    area.esconderMira();
    scene.remove(area.grupo);
  }
  atualizarPainel();
}

/** Troca entre o Módulo A (palete) e o Módulo B (caçamba). */
function trocarModulo(id) {
  if (modulo === modulos[id]) return;
  pegarArea(); // a área atual sai de cena (a carga dela fica guardada)
  modulo = modulos[id];
  reticulo.esconder();
  reticulo.definirTamanho(modulo.medidas.largura, modulo.medidas.profundidade);
  hud.mostrarModulo(modulo.id, modulo.textos.mover);
  atualizarPainel();
  hud.avisar(
    id === 'palete'
      ? 'Módulo A — cubagem: posicione o palete e empilhe as caixas.'
      : 'Módulo B — picking guiado: posicione a caçamba e carregue as caixas do pedido.',
    'info',
  );
}

// ------------------------------------------------------------------
// Caixas: girar, trocar/pular, desfazer
// ------------------------------------------------------------------
const montando = () => Boolean(modulo.area) && !posicionando;

function girarCaixa() {
  if (!montando()) return;
  modulo.girar();
  atualizarPainel();
}

function trocarCaixa() {
  if (!montando()) return;
  modulo.trocar();
  atualizarPainel();
}

function desfazer() {
  if (!montando()) return;
  if (!modulo.desfazer()) return;
  hud.avisar('Última caixa retirada. Ela volta a ser a próxima.', 'info', 1500);
  atualizarPainel();
}

/** Mostra/esconde botões, mira e cartão conforme o estado. */
function atualizarPainel() {
  const painel = montando() ? modulo.painel() : null;
  hud.mostrarFerramentas(painel);
  hud.mostrarCarga(painel);
  hud.mostrarMira(Boolean(painel?.caixa) && Boolean(sessao));
}

hud.btnGirar.addEventListener('click', girarCaixa);
hud.btnTrocar.addEventListener('click', trocarCaixa);
hud.btnDesfazer.addEventListener('click', desfazer);
hud.btnReposicionar.addEventListener('click', pegarArea);
for (const [id, botao] of Object.entries(hud.btnModulos)) {
  botao.addEventListener('click', () => trocarModulo(id));
}

// Atalhos de teclado (simulação no computador)
window.addEventListener('keydown', (evento) => {
  if (evento.repeat) return;
  const tecla = evento.key.toLowerCase();
  if (tecla === 'r') girarCaixa();
  else if (tecla === 't') trocarCaixa();
  else if (tecla === 'z' || tecla === 'backspace') desfazer();
});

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
    hud.avisar(`Não foi possível iniciar o AR: ${erro.message}`, 'erro', 8000);
  } finally {
    hud.btnAR.disabled = false;
  }
});

hud.btnSair.addEventListener('click', () => sessao?.end());

function aoIniciarSessao() {
  document.body.classList.add('em-ar');
  cena.modoSimulacao(false);
  controles.enabled = false;
  reticulo.esconder();
  // A carga montada continua; só falta escolher o lugar da área no mundo real
  pegarArea();
  Object.assign(diagnostico, { quadros: 0, comResultado: 0, toquesSelect: 0, toquesTela: 0 });
  hud.modoAR(true);
  atualizarPainel();

  // Toque na tela durante o AR: a WebXR dispara o evento 'select'
  sessao.addEventListener('select', aoSelecionarXR);
  sessao.addEventListener('end', aoEncerrarSessao);

  hitTest.iniciar(sessao).catch((erro) => {
    console.error(erro);
    hud.avisar(`Hit test indisponível: ${erro.message}`, 'erro', 8000);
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
  reticulo.esconder();

  // A carga montada no AR aparece no centro do chão virtual
  const { area } = modulo;
  if (area) {
    apagarAncora(area.ancora);
    area.ancora = null;
    area.grupo.position.set(0, 0, 0);
    area.grupo.quaternion.identity();
    scene.add(area.grupo);
    posicionando = false;
  }
  hud.modoAR(false);
  atualizarPainel();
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
    hud.mensagem(
      `Modo simulação: clique no chão para posicionar ${modulo.textos.nome}. Arraste para girar a vista.`,
    );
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
  const espacoReferencia = frame ? renderer.xr.getReferenceSpace() : null;
  if (!frame) controles.update();

  if (posicionando) procurarLugarDaArea(frame, espacoReferencia, dt);
  else mirarCaixa(frame, espacoReferencia);

  if (toquePendente) tratarToque(frame, espacoReferencia);
  toquePendente = false;

  modulo.area?.animar(tempo / 1000, dt);
  reticulo.animar(tempo / 1000);
  atualizarDiagnostico(tempo);
  renderer.render(scene, camera);
});

/** O retículo procura o chão (hit test no AR, mouse na simulação). */
function procurarLugarDaArea(frame, espacoReferencia, dt) {
  if (!frame) {
    const ponto = pontoNoChaoSimulado();
    if (ponto) reticulo.atualizar(ponto, anguloParaObservador(ponto, camera.position), 0, false);
    else reticulo.esconder();
    mensagemSimulacao();
    return;
  }

  const acerto = hitTest.testar(frame, espacoReferencia, INCLINACAO_MAXIMA);
  diagnostico.quadros++;
  if (acerto) diagnostico.comResultado++;

  if (acerto?.horizontal) {
    tempoSemAcerto = 0;
    // A área fica de frente para o celular (a traseira da caçamba fica virada para você)
    const viewer = frame.getViewerPose(espacoReferencia);
    const angulo = viewer
      ? anguloParaObservador(acerto.ponto, viewer.transform.position)
      : reticulo.objeto.rotation.y;
    reticulo.atualizar(acerto.ponto, angulo, dt);
    hud.mensagem(`Toque na tela para posicionar ${modulo.textos.nome} aqui.`);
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
}

/** A mira (centro da tela ou mouse) escolhe onde a caixa vai; o módulo diz o que mostrar. */
function mirarCaixa(frame, espacoReferencia) {
  const { area } = modulo;
  if (frame && area.ancora) seguirAncora(frame, espacoReferencia, area.ancora, area.grupo);

  const avaliacao = modulo.mirar(raioDeMira(frame, espacoReferencia));
  const [texto, tipo] = modulo.mensagem(avaliacao, { ar: Boolean(frame), toque: TELA_DE_TOQUE });
  hud.mensagem(texto, tipo);
}

function tratarToque(frame, espacoReferencia) {
  if (posicionando) {
    if (reticulo.objeto.visible) posicionarArea(frame, espacoReferencia);
    else if (frame) {
      hud.avisar('Ainda não encontrei o chão. Aponte para o chão e mova o celular devagar.', 'aviso');
    }
    return;
  }
  if (!modulo.caixa) return; // pedido completo: não há caixa para colocar

  const caixa = modulo.caixa;
  const resultado = modulo.colocar();
  if (!resultado) {
    hud.avisar(frame ? modulo.textos.foraAR : modulo.textos.foraSimulacao, 'aviso', 1500);
  } else if (resultado.item) {
    hud.avisar(`Caixa ${caixa.cor} colocada!`, 'ok', 900);
    atualizarPainel();
  } else {
    hud.avisar(modulo.textoMotivo(resultado.avaliacao), 'erro', 1500);
  }
}

/** Atualiza a linha de diagnóstico (modo ?debug) duas vezes por segundo. */
function atualizarDiagnostico(tempo) {
  if (!DEPURAR || tempo - diagnostico.ultimaAtualizacao < 500) return;
  diagnostico.ultimaAtualizacao = tempo;
  const { quadros, comResultado, toquesSelect, toquesTela } = diagnostico;
  const { area } = modulo;
  const taxa = quadros ? Math.round((100 * comResultado) / quadros) : 0;
  const ancoras = typeof XRFrame !== 'undefined' && 'createAnchor' in XRFrame.prototype;
  hud.depuracao(
    `AR: ${sessao ? 'sim' : 'não'} | quadros: ${quadros} | com hit test: ${taxa}%\n` +
      `toques: select ${toquesSelect}, tela ${toquesTela} | caixas: ${area?.carga.itens.length ?? 0}\n` +
      `${modulo.id}: ${posicionando ? 'posicionando' : 'no lugar'} | mira: ${area?.avaliacao ? 'na área' : 'fora'} | ` +
      `âncora: ${area?.ancora ? 'sim' : ancoras ? 'suportada' : 'não suportada'}`,
  );
}

// ------------------------------------------------------------------
// Início
// ------------------------------------------------------------------
async function iniciar() {
  controles.target.set(0, 0.3, 0);
  controles.update();
  hud.modoAR(false);
  hud.mostrarModulo(modulo.id, modulo.textos.mover);
  atualizarPainel();

  suporteAR = await verificarSuporteAR();
  hud.definirSuporteAR(suporteAR);
}

iniciar();
