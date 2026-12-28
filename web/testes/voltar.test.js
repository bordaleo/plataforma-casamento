import assert from 'node:assert/strict';
import test from 'node:test';
import { conviteEsperando, daqui, depoisDeConfirmar, ehConvite, paraOnde } from '../src/lib/voltar.js';

test('quem trocou a senha no meio do convite volta para o convite', () => {
  assert.equal(paraOnde(null, '/convite/aB3-x_9'), '/convite/aB3-x_9');
  assert.equal(paraOnde('/painel', '/convite/aB3'), '/painel');   // o endereço pede outro lugar
  assert.equal(paraOnde(null, null), '/painel');
});
test('depois de confirmar o e-mail, só se vai a um caminho deste site', () => {
  for (const x of ['/painel', '/convite/aB3-x_9', '/painel?e=1#mesas']) assert.equal(daqui(x), x);
  for (const x of ['//site.exemplo', '/\\site.exemplo', '/\t/site.exemplo', 'https://site.exemplo', 'javascript:1', '', null]) assert.equal(daqui(x), '/painel', String(x));
});
test('quem veio do convite e voltou pelo painel ainda cai no convite', () => {
  for (const x of ['/painel', '/eventos', '', null]) assert.equal(depoisDeConfirmar(x, '/convite/aB3'), '/convite/aB3', String(x));
  assert.equal(depoisDeConfirmar('/convite/outro', '/convite/aB3'), '/convite/outro');   // o convite de agora vale mais
  assert.equal(depoisDeConfirmar('/painel?e=1', '/convite/aB3'), '/painel?e=1');
  for (const x of [null, '//site.exemplo/convite/a']) assert.equal(depoisDeConfirmar('/painel', x), '/painel');
});
test('só um convite daqui fica esperando: endereço de fora não entra', () => {
  for (const x of ['//site.exemplo/convite/a', 'https://site.exemplo/convite/a', '/convite/', '/convite/a?b=1', '/convite/a/b', 'javascript:1', null]) {
    assert.equal(ehConvite(x), false, String(x));
    assert.equal(paraOnde(null, x), '/painel', String(x));
  }
});
test('o convite que espera é guardado, trocado e apagado', () => {
  const m = new Map();
  globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  conviteEsperando.por('/convite/abc'); assert.equal(conviteEsperando.ler(), '/convite/abc');
  conviteEsperando.por('/convite/abc', 1000); assert.deepEqual([1000, 7200999, 7201000, 999].map((x) => conviteEsperando.ler(x)), ['/convite/abc', '/convite/abc', null, null]);   // vale 2 horas
  m.set('convite', '/convite/abc'); assert.equal(conviteEsperando.ler(), null);   // o que uma versão antiga guardou, sem prazo
  conviteEsperando.por(null); assert.equal(conviteEsperando.ler(), null);
  delete globalThis.localStorage;
  assert.doesNotThrow(() => { conviteEsperando.por('/convite/abc'); conviteEsperando.ler(); });
});
