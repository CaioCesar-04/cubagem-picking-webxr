import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Carga } from '../../src/logica/carga.js';
import { criarCaixa } from '../../src/logica/caixas.js';

// Palete 1,20 x 1,00 m, pilha de até 1 m
const novaCarga = () => new Carga({ largura: 1.2, profundidade: 1.0, alturaMaxima: 1.0 });

// Caixas de exemplo (cor pelo volume, limites de 20 L e 45 L)
const VERMELHA = criarCaixa(0.5, 0.3, 0.4); // 60 L
const VERDE = criarCaixa(0.4, 0.2, 0.4); // 32 L
const AZUL = criarCaixa(0.2, 0.2, 0.2); // 8 L

test('as caixas de exemplo têm as cores esperadas', () => {
  assert.equal(VERMELHA.cor, 'vermelha');
  assert.equal(VERDE.cor, 'verde');
  assert.equal(AZUL.cor, 'azul');
});

test('caixa sobre o palete vazio fica na altura 0 e é válida', () => {
  const carga = novaCarga();
  const r = carga.avaliar(VERMELHA, 0, 0);
  assert.equal(r.valida, true);
  assert.equal(r.y, 0);
  assert.equal(r.fracaoApoio, 1);
});

test('encaixe na grade de 5 cm e sem sair do palete', () => {
  const carga = novaCarga();
  // centro pedido em x = 0,013: a caixa de 50 cm encaixa com o canto na grade
  const { x, z } = carga.encaixar(VERMELHA, 0.013, 0.0);
  assert.equal(x, 0); // canto em -0,25 (múltiplo de 5 cm a partir da borda -0,60)
  assert.equal(z, 0);
  // mirando fora do palete, a caixa fica encostada na borda
  const borda = carga.encaixar(VERMELHA, 5, -5);
  assert.equal(borda.x, 0.6 - 0.25);
  assert.equal(borda.z, -0.5 + 0.2);
});

test('azul sobre vermelha pode; a azul fica em cima da vermelha', () => {
  const carga = novaCarga();
  carga.colocar(VERMELHA, 0, 0);
  const { item, avaliacao } = carga.colocar(AZUL, 0, 0);
  assert.ok(item);
  assert.equal(avaliacao.y, 0.3);
  assert.equal(avaliacao.apoios.length, 1);
});

test('vermelha sobre verde não pode (motivo cor) e aponta a caixa em conflito', () => {
  const carga = novaCarga();
  carga.colocar(VERDE, 0, 0);
  const { item, avaliacao } = carga.colocar(VERMELHA, 0, 0);
  assert.equal(item, null);
  assert.equal(avaliacao.motivo, 'cor');
  assert.equal(avaliacao.conflitos.length, 1);
  assert.equal(avaliacao.conflitos[0].caixa, VERDE);
  assert.equal(carga.itens.length, 1, 'a caixa recusada não entra na carga');
});

test('verde sobre azul não pode', () => {
  const carga = novaCarga();
  const azulGrande = criarCaixa(0.5, 0.15, 0.25); // 18,75 L → azul
  assert.equal(azulGrande.cor, 'azul');
  carga.colocar(azulGrande, 0, 0);
  const r = carga.avaliar(criarCaixa(0.3, 0.3, 0.3), 0, 0); // 27 L, verde
  assert.equal(r.motivo, 'cor');
});

test('caixa grande sobre caixa pequena fica sem apoio suficiente', () => {
  const carga = novaCarga();
  carga.colocar(AZUL, 0, 0); // 20 x 20 cm
  const r = carga.avaliar(criarCaixa(0.4, 0.15, 0.3), 0, 0); // 18 L, azul, 40 x 30 cm
  assert.equal(r.motivo, 'apoio');
  assert.ok(r.fracaoApoio < 0.6);
});

test('caixa apoiada em duas caixas da mesma altura soma o apoio das duas', () => {
  const carga = novaCarga();
  const base = criarCaixa(0.3, 0.2, 0.4); // 24 L, verde
  carga.colocar(base, -0.15, 0); // x de -0,30 a 0,00
  carga.colocar(base, 0.15, 0); // x de 0,00 a 0,30
  const r = carga.avaliar(criarCaixa(0.5, 0.2, 0.4), 0, 0); // 40 L, verde, por cima das duas
  assert.equal(r.valida, true);
  assert.equal(r.apoios.length, 2);
  assert.equal(r.y, 0.2);
});

test('em cima de duas caixas, só a de cor errada aparece como conflito', () => {
  const carga = novaCarga();
  const vermelhaBaixa = criarCaixa(0.5, 0.2, 0.5); // 50 L
  const azulBaixa = criarCaixa(0.3, 0.2, 0.3); // 18 L
  carga.colocar(vermelhaBaixa, -0.25, 0); // x de -0,50 a 0,00
  carga.colocar(azulBaixa, 0.15, 0); // x de 0,00 a 0,30
  const r = carga.avaliar(criarCaixa(0.4, 0.3, 0.3), 0, 0); // 36 L, verde, sobre as duas
  assert.equal(r.motivo, 'cor');
  assert.equal(r.conflitos.length, 1);
  assert.equal(r.conflitos[0].caixa, azulBaixa);
});

test('não passa da altura máxima da pilha', () => {
  const carga = novaCarga();
  const alta = criarCaixa(0.5, 0.5, 0.5); // vermelha, 50 cm de altura
  assert.ok(carga.colocar(alta, 0, 0).item);
  assert.ok(carga.colocar(alta, 0, 0).item); // pilha com 1,00 m: no limite, pode
  const r = carga.avaliar(AZUL, 0, 0);
  assert.equal(r.motivo, 'altura');
});

test('caixas encostadas lado a lado não se apoiam uma na outra', () => {
  const carga = novaCarga();
  carga.colocar(VERDE, -0.4, 0); // x de -0,60 a -0,20
  const r = carga.avaliar(VERMELHA, 0.05, 0); // x de -0,20 a 0,30: só encosta na verde
  assert.equal(r.x, 0.05);
  assert.equal(r.y, 0);
  assert.equal(r.valida, true);
});

test('desfazer tira a última caixa e as estatísticas acompanham', () => {
  const carga = novaCarga();
  carga.colocar(VERMELHA, 0, 0);
  carga.colocar(AZUL, 0, 0);
  let e = carga.estatisticas();
  assert.equal(e.quantidade, 2);
  assert.equal(e.volume, 0.068);
  assert.equal(e.altura, 0.5);
  assert.deepEqual(e.porCor, { vermelha: 1, verde: 0, azul: 1 });
  assert.ok(Math.abs(e.ocupacao - 0.068 / 1.2) < 1e-9);

  const removida = carga.removerUltima();
  assert.equal(removida.caixa, AZUL);
  e = carga.estatisticas();
  assert.equal(e.quantidade, 1);
  assert.equal(e.altura, 0.3);

  carga.limpar();
  assert.equal(carga.estatisticas().quantidade, 0);
  assert.equal(carga.removerUltima(), null);
});
