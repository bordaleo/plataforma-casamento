import assert from 'node:assert/strict';
import test from 'node:test';
import { enviar, pedir, saiuDaConta } from '../src/lib/api.js';

test('só a resposta 404 diz que a pessoa saiu da conta: sem rede ou com o servidor falhando, não', async () => {
  const com = async (f) => { globalThis.fetch = f; return pedir('/e/x').then(() => 'abriu', saiuDaConta); };
  assert.deepEqual([await com(async () => new Response(null, { status: 404 })), await com(async () => new Response(null, { status: 503 })), await com(async () => new Response(null, { status: 401 })), await com(async () => { throw new TypeError('sem rede'); })], [true, false, false, false]);
});
test('o que foi apagado por outra pessoa diz isso, em vez de pedir para tentar de novo', async () => {
  globalThis.fetch = async (url, o) => (o?.method === 'POST' ? new Response(null, { status: 404 }) : Response.json({ token: 't' }));
  await assert.rejects(enviar('/c/marina-e-davi/abc/presentes/x', {}), (e) => e.codigo === 'sumiu' && !/tentem de novo/i.test(e.message));
});
