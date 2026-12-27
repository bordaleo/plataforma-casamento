import assert from 'node:assert/strict';
import test from 'node:test';
import { conviteEsperando, ehConvite, paraOnde } from '../src/lib/voltar.js';

test('quem trocou a senha no meio do convite volta para o convite', () => {
  assert.equal(paraOnde(null, '/convite/aB3-x_9'), '/convite/aB3-x_9');
  assert.equal(paraOnde('/painel', '/convite/aB3'), '/painel');   // o endereço pede outro lugar
  assert.equal(paraOnde(null, null), '/painel');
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
