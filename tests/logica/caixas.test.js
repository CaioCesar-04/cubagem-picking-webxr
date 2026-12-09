import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  volume,
  classificar,
  podeEmpilhar,
  criarCaixa,
  sortearMedida,
  sortearCaixa,
  girar,
} from '../../src/logica/caixas.js';

const vermelha = { cor: 'vermelha' };
const verde = { cor: 'verde' };
const azul = { cor: 'azul' };

test('volume é largura × altura × profundidade, sem sobras de ponto flutuante', () => {
  assert.equal(volume(0.2, 0.25, 0.4), 0.02);
  assert.equal(volume(0.5, 0.5, 0.5), 0.125);
  assert.equal(volume(0.15, 0.15, 0.15), 0.003375);
});

test('cor pelo volume: vermelha V > X, verde entre Y e X, azul V < Y', () => {
  const limites = { X: 0.045, Y: 0.02 };
  assert.equal(classificar(0.046, limites), 'vermelha');
  assert.equal(classificar(0.03, limites), 'verde');
  assert.equal(classificar(0.019, limites), 'azul');
  // empates ficam no meio (verde)
  assert.equal(classificar(0.045, limites), 'verde');
  assert.equal(classificar(0.02, limites), 'verde');
});

test('regras de empilhamento do enunciado', () => {
  // mesma cor sobre mesma cor
  assert.ok(podeEmpilhar(vermelha, vermelha));
  assert.ok(podeEmpilhar(verde, verde));
  assert.ok(podeEmpilhar(azul, azul));
  // azul sobre verde ou vermelha
  assert.ok(podeEmpilhar(azul, verde));
  assert.ok(podeEmpilhar(azul, vermelha));
  // verde sobre vermelha
  assert.ok(podeEmpilhar(verde, vermelha));
  // o resto é proibido
  assert.ok(!podeEmpilhar(verde, azul));
  assert.ok(!podeEmpilhar(vermelha, verde));
  assert.ok(!podeEmpilhar(vermelha, azul));
});

test('criarCaixa calcula volume e cor', () => {
  const grande = criarCaixa(0.5, 0.4, 0.3); // 60 L
  assert.equal(grande.volume, 0.06);
  assert.equal(grande.cor, 'vermelha');
  assert.equal(criarCaixa(0.3, 0.3, 0.3).cor, 'verde'); // 27 L
  assert.equal(criarCaixa(0.2, 0.2, 0.3).cor, 'azul'); // 12 L
});

test('medidas sorteadas vão de 15 a 50 cm, em passos de 5 cm', () => {
  assert.equal(sortearMedida(() => 0), 0.15);
  assert.equal(sortearMedida(() => 0.999999), 0.5);
  const vistas = new Set();
  for (let i = 0; i < 2000; i++) {
    const medida = sortearMedida();
    assert.ok(medida >= 0.15 && medida <= 0.5, `medida fora da faixa: ${medida}`);
    const centimetros = Math.round(medida * 100);
    assert.equal(centimetros % 5, 0, `medida fora da grade: ${medida}`);
    vistas.add(medida);
  }
  assert.equal(vistas.size, 8, 'todas as 8 medidas possíveis devem aparecer');
});

test('sortearCaixa gera as três cores', () => {
  const cores = new Set();
  for (let i = 0; i < 500; i++) cores.add(sortearCaixa().cor);
  assert.deepEqual([...cores].sort(), ['azul', 'verde', 'vermelha']);
});

test('girar troca largura e profundidade e mantém volume e cor', () => {
  const caixa = criarCaixa(0.5, 0.2, 0.3);
  const girada = girar(caixa);
  assert.equal(girada.largura, 0.3);
  assert.equal(girada.profundidade, 0.5);
  assert.equal(girada.altura, 0.2);
  assert.equal(girada.volume, caixa.volume);
  assert.equal(girada.cor, caixa.cor);
});
