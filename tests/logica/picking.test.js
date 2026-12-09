import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Carga } from '../../src/logica/carga.js';
import { criarCaixa, sortearCaixa } from '../../src/logica/caixas.js';
import {
  gerarPedido,
  melhorOrientacao,
  ordenarParaCarregar,
  posicaoIndicada,
} from '../../src/logica/picking.js';

// Caçamba 1,40 x 2,00 m, carga de até 1 m de altura
const novaCacamba = () => new Carga({ largura: 1.4, profundidade: 2.0, alturaMaxima: 1.0 });

const VERMELHA = criarCaixa(0.5, 0.3, 0.4); // 60 L
const VERDE = criarCaixa(0.4, 0.2, 0.4); // 32 L
const AZUL = criarCaixa(0.2, 0.2, 0.2); // 8 L

/** Gerador pseudoaleatório com semente, para o teste dar sempre o mesmo resultado. */
function aleatorioComSemente(semente) {
  let s = semente;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

test('ordem de carregamento: vermelhas, verdes e azuis; maiores primeiro', () => {
  const MAIOR_VERMELHA = criarCaixa(0.5, 0.5, 0.5); // 125 L
  const ordem = ordenarParaCarregar([AZUL, VERDE, VERMELHA, MAIOR_VERMELHA]);
  assert.deepEqual(ordem, [MAIOR_VERMELHA, VERMELHA, VERDE, AZUL]);
});

test('o pedido tem a quantidade pedida e já vem ordenado', () => {
  const pedido = gerarPedido(30, aleatorioComSemente(7));
  assert.equal(pedido.length, 30);
  assert.deepEqual(pedido, ordenarParaCarregar(pedido));
});

test('caçamba vazia: a caixa vai no canto da frente (cabine), à esquerda, no piso', () => {
  const indicada = posicaoIndicada(novaCacamba(), VERMELHA);
  assert.equal(indicada.valida, true);
  assert.equal(indicada.y, 0);
  assert.equal(indicada.x, -0.45); // encostada na lateral esquerda (-0,70)
  assert.equal(indicada.z, -0.8); // encostada na frente (-1,00)
});

test('com o piso da frente livre, a próxima vai ao lado, e não em cima', () => {
  const carga = novaCacamba();
  carga.colocar(VERMELHA, -0.45, -0.8);
  const indicada = posicaoIndicada(carga, VERMELHA);
  assert.equal(indicada.y, 0);
  assert.equal(indicada.x, 0.05); // logo depois da primeira (de -0,20 a 0,30)
  assert.equal(indicada.z, -0.8);
});

test('a indicação respeita as cores: vermelha não vai sobre azul', () => {
  const carga = novaCacamba();
  // fileira da frente toda de azuis baixinhas
  for (let x = -0.6; x <= 0.6; x += 0.2) carga.colocar(AZUL, x, -0.9);
  const indicada = posicaoIndicada(carga, VERMELHA);
  assert.equal(indicada.valida, true);
  assert.equal(indicada.y, 0); // não ficou em cima das azuis
  assert.ok(indicada.z - VERMELHA.profundidade / 2 >= -0.8 - 1e-9); // ficou atrás delas
});

test('a indicação nunca é um lugar proibido', () => {
  const aleatorio = aleatorioComSemente(42);
  const carga = novaCacamba();
  for (const caixa of gerarPedido(25, aleatorio)) {
    const indicada = posicaoIndicada(carga, caixa);
    if (!indicada) continue;
    const { item, avaliacao } = carga.colocar(caixa, indicada.x, indicada.z);
    assert.ok(item, `a caixa deveria caber: motivo ${avaliacao.motivo}`);
  }
  assert.ok(carga.itens.length > 15);
});

test('sem lugar válido, a indicação é null', () => {
  // área do tamanho de uma caixa, já ocupada por uma azul: a vermelha não tem onde ir
  const carga = new Carga({ largura: 0.5, profundidade: 0.4, alturaMaxima: 1.0 });
  carga.colocar(criarCaixa(0.5, 0.15, 0.4), 0, 0); // 30 L → verde
  carga.colocar(AZUL, 0, 0);
  assert.equal(posicaoIndicada(carga, VERMELHA), null);
  assert.deepEqual(melhorOrientacao(carga, VERMELHA), { caixa: VERMELHA, indicada: null });
});

test('melhor orientação: gira a caixa quando só assim ela cabe', () => {
  // corredor de 40 cm de largura: a caixa de 50 x 40 cm só entra girada
  const carga = new Carga({ largura: 0.4, profundidade: 1.0, alturaMaxima: 1.0 });
  const { caixa, indicada } = melhorOrientacao(carga, VERMELHA);
  assert.equal(caixa.largura, 0.4);
  assert.equal(caixa.profundidade, 0.5);
  assert.equal(indicada.valida, true);
});

test('melhor orientação não muda caixas de base quadrada', () => {
  const quadrada = sortearCaixa(() => 0.5); // 35 x 35 x 35
  const { caixa } = melhorOrientacao(novaCacamba(), quadrada);
  assert.equal(caixa, quadrada);
});
