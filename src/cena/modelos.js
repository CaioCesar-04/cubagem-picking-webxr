import * as THREE from 'three';
import { PALETE, CACAMBA, COR_DESTAQUE } from '../config.js';

// Tons de madeira, alternados entre as tábuas para não parecer tudo "chapado"
const TONS_MADEIRA = [0xc8a06a, 0xbb915c, 0xd2ad78, 0xb58a55];

const criarMadeiras = () =>
  TONS_MADEIRA.map((cor) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.85 }));

const criarArestaMadeira = () =>
  new THREE.LineBasicMaterial({ color: 0x5e4126, transparent: true, opacity: 0.55 });

/**
 * Adiciona ao grupo uma peça em forma de caixa e a devolve.
 * `[x, y, z]` é o centro da BASE da peça (fica mais fácil empilhar peças).
 * Com `materialAresta`, as arestas são desenhadas: deixam as peças nítidas sobre a
 * imagem da câmera.
 */
function adicionarPeca(grupo, material, [largura, altura, profundidade], [x, y, z], materialAresta) {
  const geometria = new THREE.BoxGeometry(largura, altura, profundidade);
  const malha = new THREE.Mesh(geometria, material);
  malha.position.set(x, y + altura / 2, z);
  if (materialAresta) {
    malha.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometria), materialAresta));
  }
  grupo.add(malha);
  return malha;
}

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

  const madeiras = criarMadeiras();
  const arestaMadeira = criarArestaMadeira();
  let contador = 0;
  /** Peça de madeira; (x, y, z) = centro da base da peça. */
  const peca = (largura, altura, profundidade, x, y, z) =>
    adicionarPeca(
      grupo,
      madeiras[contador++ % madeiras.length],
      [largura, altura, profundidade],
      [x, y, z],
      arestaMadeira,
    );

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
 * Caminhão com caçamba de madeira, gerado por código (Módulo B):
 *   1. chassi, eixos e rodas;
 *   2. piso de tábuas (onde as caixas apoiam);
 *   3. paredes laterais e da frente, de tábuas com frestas, e colunas de metal;
 *   4. cabine na frente (lado -Z), com vidros e faróis;
 *   5. moldura do limite de altura da carga ("gabarito").
 * A traseira (lado +Z) fica aberta, para as caixas entrarem.
 *
 * A origem fica no centro da caçamba, rente ao chão. Retorna o grupo 3D, a altura
 * do piso da caçamba e a moldura do limite de altura (que pisca em amarelo quando
 * a carga passaria dele, ver `destacarLimite`).
 */
export function criarCacamba() {
  const { largura: L, profundidade: P, alturaPiso, alturaLaterais, alturaMaximaCarga } = CACAMBA;
  const grupo = new THREE.Group();
  grupo.name = 'caçamba';

  const material = (cor, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, ...extra });
  const metal = material(0x3b4149, { roughness: 0.55, metalness: 0.4 });
  const borracha = material(0x1c1d20, { roughness: 0.95 });
  const pintura = material(0xeef1f4, { roughness: 0.35 });
  const vidro = material(0x1f3446, { roughness: 0.1, metalness: 0.6 });
  const farol = material(0xfff4cc, { emissive: 0xfff0b0, emissiveIntensity: 0.6 });
  const lanterna = material(0xff6a2b, { emissive: 0xff4a10, emissiveIntensity: 0.5 });
  const arestaPintura = new THREE.LineBasicMaterial({ color: 0x59616b, transparent: true, opacity: 0.6 });

  /** Peça (caixa) com o centro da base em `posicao`. */
  const peca = (mat, medidas, posicao, aresta) => adicionarPeca(grupo, mat, medidas, posicao, aresta);
  const madeiras = criarMadeiras();
  const arestaMadeira = criarArestaMadeira();
  let contador = 0;
  const tabua = (medidas, posicao) =>
    peca(madeiras[contador++ % madeiras.length], medidas, posicao, arestaMadeira);

  const e = 0.04; // espessura das paredes
  const espessuraPiso = 0.05;
  const yChassi = alturaPiso - espessuraPiso - 0.12; // base das longarinas
  const cabine = 0.8; // comprimento da cabine
  const zCabine = -(P / 2 + e + 0.05 + cabine / 2); // centro da cabine
  const frenteCabine = zCabine - cabine / 2;
  const xLateral = L / 2 + e / 2; // centro das paredes laterais
  const zFrente = -(P / 2 + e / 2); // centro da parede da frente
  const zTraseira = P / 2 - 0.026; // colunas da traseira (4 mm para fora, sem "brigar" com o piso)
  const comprimentoTotal = P / 2 - frenteCabine; // da traseira até a frente da cabine
  const zMeio = P / 2 - comprimentoTotal / 2;

  // 1. Chassi (duas longarinas), eixos e rodas
  for (const x of [-0.45, 0.45]) peca(metal, [0.1, 0.12, comprimentoTotal], [x, yChassi, zMeio]);
  const raioRoda = 0.15;
  const cilindroDeitado = (raio, comprimento, lados) =>
    new THREE.CylinderGeometry(raio, raio, comprimento, lados).rotateZ(Math.PI / 2);
  for (const z of [zCabine, P / 2 - 0.75, P / 2 - 0.4]) {
    const eixo = new THREE.Mesh(cilindroDeitado(0.03, L, 12), metal);
    eixo.position.set(0, raioRoda, z);
    grupo.add(eixo);
    for (const lado of [-1, 1]) {
      const roda = new THREE.Mesh(cilindroDeitado(raioRoda, 0.14, 28), borracha);
      roda.position.set(lado * 0.65, raioRoda, z);
      const calota = new THREE.Mesh(cilindroDeitado(0.07, 0.01, 20), metal);
      calota.position.x = lado * 0.075;
      roda.add(calota);
      grupo.add(roda);
    }
  }

  // 2. Piso: tábuas ao longo do comprimento
  const tabuasPiso = 8;
  const larguraTabuaPiso = (L + 2 * e) / tabuasPiso;
  for (let i = 0; i < tabuasPiso; i++) {
    const x = -(L / 2 + e) + larguraTabuaPiso * (i + 0.5);
    tabua([larguraTabuaPiso - 0.006, espessuraPiso, P + e], [x, alturaPiso - espessuraPiso, -e / 2]);
  }

  // 3. Paredes: três tábuas com frestas entre elas (dá para ver a carga por elas)
  const tabuasParede = 3;
  const fresta = 0.035;
  const alturaTabua = (alturaLaterais - fresta * (tabuasParede - 1)) / tabuasParede;
  for (let i = 0; i < tabuasParede; i++) {
    const y = alturaPiso + i * (alturaTabua + fresta);
    for (const lado of [-1, 1]) tabua([e, alturaTabua, P + e], [lado * xLateral, y, -e / 2]);
    tabua([L, alturaTabua, e], [0, y, zFrente]); // parede da frente
  }
  // Colunas de metal nos cantos e no meio das laterais
  const alturaColuna = alturaLaterais + espessuraPiso + 0.02;
  for (const lado of [-1, 1]) {
    for (const z of [zFrente, 0, zTraseira]) {
      peca(metal, [0.06, alturaColuna, 0.06], [lado * xLateral, alturaPiso - espessuraPiso, z]);
    }
  }
  // Para-choque traseiro com lanternas
  peca(metal, [L + 2 * e, 0.07, 0.06], [0, 0.14, zTraseira]);
  for (const lado of [-1, 1]) peca(lanterna, [0.12, 0.05, 0.02], [lado * 0.6, 0.15, P / 2 + 0.005]);

  // 4. Cabine (estilo "cara chata"), com vidros, grade, faróis e para-choque
  const alturaCabine = alturaPiso + 0.9 - yChassi;
  const yTeto = yChassi + alturaCabine;
  const naFrente = frenteCabine - 0.005; // um pouco à frente da cabine, para não "brigar" com ela
  peca(pintura, [L + 2 * e, alturaCabine, cabine], [0, yChassi, zCabine], arestaPintura);
  peca(vidro, [L - 0.1, 0.36, 0.02], [0, yTeto - 0.46, naFrente]); // para-brisa
  peca(vidro, [0.9, 0.24, 0.02], [0, yTeto - 0.36, zCabine + cabine / 2 + 0.005]); // vidro de trás
  for (const lado of [-1, 1]) {
    peca(vidro, [0.02, 0.32, 0.42], [lado * (L / 2 + e + 0.005), yTeto - 0.44, zCabine - 0.12]);
    peca(farol, [0.2, 0.08, 0.02], [lado * 0.5, yChassi + 0.18, naFrente]);
  }
  peca(metal, [0.6, 0.2, 0.02], [0, yChassi + 0.12, naFrente]); // grade
  peca(metal, [L + 2 * e + 0.04, 0.12, 0.08], [0, yChassi - 0.04, frenteCabine - 0.03]);

  // 5. Moldura do limite de altura: colunas finas nos cantos + retângulo no topo
  const gabarito = new THREE.Group();
  gabarito.userData.material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const fio = (medidas, posicao) =>
    adicionarPeca(gabarito, gabarito.userData.material, medidas, posicao);
  const f = 0.014; // espessura do fio
  const topoLaterais = alturaPiso + alturaLaterais;
  const yLimite = alturaPiso + alturaMaximaCarga;
  for (const x of [-xLateral, xLateral]) {
    for (const z of [zFrente, zTraseira]) fio([f, yLimite - topoLaterais, f], [x, topoLaterais, z]);
    fio([f, f, zTraseira - zFrente], [x, yLimite, (zFrente + zTraseira) / 2]);
  }
  for (const z of [zFrente, zTraseira]) fio([2 * xLateral, f, f], [0, yLimite, z]);
  grupo.add(gabarito);

  // Sombra que cobre caçamba e cabine
  const sombra = criarSombra(L + 2 * e, comprimentoTotal);
  sombra.position.z = zMeio;
  grupo.add(sombra);

  return { grupo, alturaCarga: alturaPiso, gabarito };
}

const _branco = new THREE.Color(0xffffff);
const _amarelo = new THREE.Color(COR_DESTAQUE);

/** Destaca a moldura do limite de altura: k = 0 → branca e discreta; k = 1 → amarela. */
export function destacarLimite(gabarito, k) {
  const { material } = gabarito.userData;
  material.color.lerpColors(_branco, _amarelo, k);
  material.opacity = 0.45 + 0.5 * k;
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
