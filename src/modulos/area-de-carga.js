import * as THREE from 'three';
import { Carga } from '../logica/carga.js';
import { criarMalhaCaixa, destacar, Fantasma, Indicador } from '../cena/caixas3d.js';
import { descartar, destacarLimite } from '../cena/modelos.js';

const PLANO_DE_CARGA = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); // y = 0 na área
const ALTURA_QUEDA = 0.12; // a caixa nova "cai" de 12 cm até o lugar dela

const _inversa = new THREE.Matrix4();
const _raioLocal = new THREE.Ray();
const _ponto = new THREE.Vector3();

/**
 * Área de carga em 3D: junta o modelo (palete ou caçamba), a lógica da carga
 * (src/logica/carga.js) e as caixas desenhadas.
 *
 * As caixas ficam dentro de `raizCarga`, um grupo filho do modelo posicionado na
 * superfície de carga. Assim, quando o modelo se move (âncora, "Mover"), a carga
 * inteira vai junto, e as coordenadas de `raizCarga` são as mesmas da lógica.
 */
export class AreaDeCarga {
  /**
   * @param {object} opcoes
   * @param {THREE.Object3D} opcoes.grupo modelo 3D, com a origem no chão
   * @param {number} opcoes.alturaCarga altura da superfície onde as caixas apoiam
   * @param {number} opcoes.largura medidas da superfície de carga (m)
   * @param {number} opcoes.profundidade
   * @param {number} opcoes.alturaMaxima altura máxima da pilha (m)
   * @param {number} [opcoes.margemMira] quanto fora da área a mira ainda vale (m)
   * @param {THREE.Object3D} [opcoes.gabarito] moldura do limite de altura (caçamba),
   *   que pisca quando a carga passaria dele
   */
  constructor({
    grupo,
    alturaCarga,
    largura,
    profundidade,
    alturaMaxima,
    margemMira = 0.25,
    gabarito = null,
  }) {
    this.grupo = grupo;
    this.raizCarga = new THREE.Group();
    this.raizCarga.position.y = alturaCarga;
    grupo.add(this.raizCarga);

    this.carga = new Carga({ largura, profundidade, alturaMaxima });
    this.malhas = new Map(); // item da carga → malha 3D
    this.fantasma = new Fantasma();
    this.indicador = new Indicador(); // lugar indicado pelo picking guiado (Módulo B)
    this.raizCarga.add(this.fantasma.objeto, this.indicador.objeto);
    this.posicaoIndicada = null; // {x, z} do lugar indicado (só no Módulo B)
    this.gabarito = gabarito;
    this.limiteEmAlerta = false; // a moldura do limite pisca (ex.: a caixa não cabe)

    this.margemMira = margemMira;
    this.raycaster = new THREE.Raycaster();
    this.avaliacao = null; // resultado da última mira (null = não está mirando a área)
    this.destacadas = new Set(); // caixas que impedem o empilhamento
    this.ancora = null; // XRAnchor que prende o modelo no mundo real (só no AR)
  }

  /**
   * Mira a área com um raio (coordenadas do mundo): mostra a prévia da `caixa`
   * e destaca as caixas que impedem o empilhamento.
   * Retorna a avaliação das regras (ver Carga.avaliar) ou null se o raio não
   * passa pela área.
   */
  mirar(raio, caixa) {
    // A âncora pode ter mexido no modelo neste quadro: atualiza as matrizes antes
    this.grupo.updateWorldMatrix(true, true);
    this.raycaster.ray.copy(raio);

    const alvo = this.mirandoIndicacao() ? this.posicaoIndicada : this.pontoMirado(caixa);
    if (!alvo) {
      this.esconderMira();
      return null;
    }
    this.avaliacao = this.carga.avaliar(caixa, alvo.x, alvo.z);
    this.fantasma.mostrar(caixa, this.avaliacao, this.avaliacao.valida);
    this.atualizarDestaques(this.avaliacao.conflitos);
    return this.avaliacao;
  }

  esconderMira() {
    this.avaliacao = null;
    this.fantasma.esconder();
    this.atualizarDestaques([]);
  }

  /**
   * Detecção da posição indicada (Módulo B): o raio da mira passa pelo contorno
   * ciano, sem nenhuma caixa na frente? Então a mira "gruda" no lugar indicado.
   * Sem isso, no celular seria quase impossível acertar a casa exata da grade de 5 cm.
   */
  mirandoIndicacao() {
    if (!this.posicaoIndicada) return false;
    const [naIndicacao] = this.raycaster.intersectObject(this.indicador.contorno, false);
    if (!naIndicacao) return false;
    const [naCaixa] = this.raycaster.intersectObjects([...this.malhas.values()], false);
    return !naCaixa || naIndicacao.distance <= naCaixa.distance;
  }

  /**
   * Ponto (x, z) da área para onde o raio (já em `this.raycaster`) aponta, nas
   * coordenadas da carga.
   *   1. Se o raio acerta a tampa de uma caixa: a nova vai em cima dela.
   *   2. Se acerta a lateral de uma caixa: a nova vai ao lado, encostada.
   *   3. Senão, vale o ponto onde o raio cruza a superfície de carga.
   */
  pontoMirado(caixa) {
    const [acerto] = this.raycaster.intersectObjects([...this.malhas.values()], false);
    if (acerto) {
      const p = this.raizCarga.worldToLocal(_ponto.copy(acerto.point));
      // As caixas não giram dentro da área, então a normal da face já está nas
      // coordenadas da carga
      const n = acerto.face.normal;
      if (n.y > 0.5) return { x: p.x, z: p.z };
      if (Math.abs(n.y) < 0.5) {
        return {
          x: p.x + (n.x * caixa.largura) / 2,
          z: p.z + (n.z * caixa.profundidade) / 2,
        };
      }
    }

    // Leva o raio para as coordenadas da carga e cruza com o plano y = 0
    _inversa.copy(this.raizCarga.matrixWorld).invert();
    _raioLocal.copy(this.raycaster.ray).applyMatrix4(_inversa);
    if (!_raioLocal.intersectPlane(PLANO_DE_CARGA, _ponto)) return null;

    const { largura, profundidade } = this.carga;
    const dentro =
      Math.abs(_ponto.x) <= largura / 2 + this.margemMira &&
      Math.abs(_ponto.z) <= profundidade / 2 + this.margemMira;
    return dentro ? { x: _ponto.x, z: _ponto.z } : null;
  }

  /**
   * Coloca a `caixa` no lugar mirado por último.
   * Retorna null se não está mirando a área; senão { item, avaliacao }, com
   * `item` null quando as regras não permitem.
   */
  colocar(caixa) {
    if (!this.avaliacao) return null;
    const resultado = this.carga.colocar(caixa, this.avaliacao.x, this.avaliacao.z);
    if (resultado.item) {
      const { x, y, z } = resultado.item;
      const malha = criarMalhaCaixa(caixa);
      malha.position.set(x, y + ALTURA_QUEDA, z);
      malha.userData.alturaFinal = y;
      this.raizCarga.add(malha);
      this.malhas.set(resultado.item, malha);
      this.esconderMira(); // a prévia volta no próximo quadro, já com a próxima caixa
    }
    return resultado;
  }

  /** Mostra onde a `caixa` deve ir (`posicao` = {x, y, z}); com `posicao` null, esconde. */
  indicar(caixa, posicao) {
    this.posicaoIndicada = posicao ? { x: posicao.x, z: posicao.z } : null;
    if (posicao) this.indicador.mostrar(caixa, posicao);
    else this.indicador.esconder();
  }

  /** Tira a última caixa colocada. Retorna o item removido ou null. */
  desfazer() {
    const item = this.carga.removerUltima();
    if (!item) return null;
    const malha = this.malhas.get(item);
    this.malhas.delete(item);
    this.destacadas.delete(malha);
    this.raizCarga.remove(malha);
    descartar(malha);
    this.esconderMira();
    return item;
  }

  /** Tira todas as caixas da área. */
  limpar() {
    for (const malha of this.malhas.values()) {
      this.raizCarga.remove(malha);
      descartar(malha);
    }
    this.malhas.clear();
    this.carga.limpar();
    this.esconderMira();
  }

  atualizarDestaques(conflitos) {
    const novas = new Set(conflitos.map((item) => this.malhas.get(item)));
    for (const malha of this.destacadas) {
      if (!novas.has(malha)) destacar(malha, 0);
    }
    this.destacadas = novas;
  }

  /** Animações: caixas caindo no lugar, destaques piscando, prévia e indicação. */
  animar(t, dt) {
    for (const malha of this.malhas.values()) {
      const final = malha.userData.alturaFinal;
      if (malha.position.y > final) malha.position.y = Math.max(final, malha.position.y - dt * 0.9);
    }
    const piscar = 0.5 + 0.5 * Math.sin(t * 8); // vai de 0 a 1 e volta, ~1,3 vez por segundo
    for (const malha of this.destacadas) destacar(malha, piscar);
    if (this.gabarito) {
      const passouDoLimite = this.avaliacao?.motivo === 'altura';
      destacarLimite(this.gabarito, passouDoLimite || this.limiteEmAlerta ? piscar : 0);
    }
    this.fantasma.animar(t);
    this.indicador.animar(t);
  }

  /** Libera a memória da GPU (modelo, caixas e prévia). */
  descartar() {
    descartar(this.grupo);
  }
}
