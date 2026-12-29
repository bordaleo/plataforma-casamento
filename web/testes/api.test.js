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
globalThis.location ??= { origin: 'http://localhost' };
const semToken = (posts) => async (url, o) => { if (o?.method !== 'POST') return Response.json({ token: 't' }); return posts(Object.fromEntries(o.body)); };
const salvou = () => new Response(null, { status: 204, headers: { 'X-Para': '/?aviso=salvo' } });
test('o envio seguinte leva o que ficou sem resposta, para a pessoa não ter conflito com ela mesma', async () => {
  const chegou = []; let resposta;
  globalThis.fetch = semToken((c) => { chegou.push(c); return resposta(); });
  const cai = () => { throw new TypeError('caiu'); };
  resposta = cai; await assert.rejects(enviar('/e/1/orcamento/2', { id: 'j1', versao: 'v0', nome: 'A' }), (x) => x.semResposta);
  resposta = () => new Response(null, { status: 502 }); await assert.rejects(enviar('/e/1/orcamento/2', { id: 'j1', versao: 'v0', nome: 'B' }), (x) => x.semResposta);
  resposta = salvou; await enviar('/e/1/orcamento/2', { id: 'j1', versao: 'v0', nome: 'C' });
  assert.deepEqual(JSON.parse(chegou[2].semResposta).map((x) => [x.nome, x.semResposta]), [['A', undefined], ['B', undefined]]);
  await enviar('/e/1/orcamento/2', { id: 'j1', versao: 'v1', nome: 'D' });
  await enviar('/e/1/orcamento/2', { id: 'outra', versao: 'v0', nome: 'E' });
  assert.deepEqual(chegou.slice(3).map((c) => 'semResposta' in c), [false, false]);
});
test('outra janela não herda nada, e o que mandar é o formulário que diz', async () => {
  const chegou = []; let resposta = () => { throw new TypeError('caiu'); };
  globalThis.fetch = semToken((c) => { chegou.push(c); return resposta(); });
  await assert.rejects(enviar('/e/1/convites/9', { id: 'j2', nome: 'Avós', de_nome: 'Vó' }));
  resposta = salvou;
  await enviar('/e/1/convites/9', { id: 'j3', r_1: 'Vai', de_r_1: 'Pendente' });
  await enviar('/e/1/convites/9', { id: 'j2', de_nome: 'Vó', novas: '' });
  assert.deepEqual([chegou[1].semResposta, 'nome' in chegou[2], JSON.parse(chegou[2].semResposta)[0].nome], [undefined, false, 'Avós']);
});
test('quando a outra pessoa gravou depois, a conta recomeça do que ela deixou', async () => {
  const chegou = []; let resposta = () => { throw new TypeError('caiu'); };
  globalThis.fetch = semToken((c) => { chegou.push(c); return resposta(); });
  const manda = () => enviar('/c/x/y/presenca', { id: 'j4', recado: 'Oi', de_recado: '' });
  await assert.rejects(manda());
  resposta = () => new Response(null, { status: 204, headers: { 'X-Para': '/?erro=jarespondido' } });
  await assert.rejects(manda(), (x) => x.codigo === 'jarespondido' && !x.semResposta);
  resposta = salvou; await manda();
  assert.deepEqual(chegou.map((c) => 'semResposta' in c), [false, true, false]);
});
