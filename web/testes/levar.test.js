import assert from 'node:assert/strict';
import test from 'node:test';
import { agirNoExemplo } from '../src/lib/agir-no-exemplo.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';
import { enviosDaConta, levarConta } from '../src/lib/levar.js';

const evento = '0199b1c2-0000-7000-8000-0000000000aa';
const conta = { guardado: 300000, porMes: 150000, meses: 14, itens: [{ nome: 'Jantar', valor: 900000, unidades: 90 }, { nome: 'DJ', valor: 200000 }, { nome: 'Foto', valor: 400000 }] };
/** Um servidor de mentira que guarda por id, como o de verdade, e recusa o que `cai` disser. */
function servidor(cai = () => false) {
  const gravado = new Map(), x = { gravado, guardada: undefined, pedidos: 0 };
  return Object.assign(x, { com: { evento, quem: 'Marina', hoje: async () => '2026-12-27', guardar: (c) => { x.guardada = c && structuredClone(c); }, enviar: async (caminho, campos) => { x.pedidos++; if (cai(caminho, campos)) throw new Error('caiu'); gravado.set(campos.id ?? caminho, campos); } } });
}

test('conta do site: tudo chegou, e só então ela sai do aparelho', async () => {
  const s = servidor();
  assert.equal(await levarConta(conta, s.com), true);
  assert.equal(s.gravado.size, 5);
  assert.equal(s.guardada, null);
  assert.equal(s.gravado.get(enviosDaConta(conta, s.com)[0].campos.id).data, '2026-12-27');
});
test('conta do site: um envio que falha não corta os outros, e tentar de novo manda só o que faltou', async () => {
  let caido = true;
  const s = servidor((caminho, c) => caido && (caminho === '/aportes' || c.descricao === 'DJ'));
  assert.equal(await levarConta(conta, s.com), false);
  assert.equal(s.gravado.size, 3);
  assert.equal(s.guardada.itens.length, 3, 'a conta continua inteira no aparelho');
  caido = false; s.pedidos = 0;
  assert.equal(await levarConta(s.guardada, s.com), true);
  assert.deepEqual([s.pedidos, s.gravado.size, s.guardada], [2, 5, null]);
});
test('conta do site: a resposta que se perdeu não grava duas vezes', async () => {
  const s = servidor(), enviar = s.com.enviar;
  await levarConta(conta, { ...s.com, enviar: async (...x) => { await enviar(...x); throw new Error('a resposta não chegou'); } });
  assert.equal(await levarConta(s.guardada, s.com), true);
  assert.equal(s.gravado.size, 5);
});
test('conta do site: o que já chegou não é trocado, e cada item leva o seu lugar', async () => {
  const envios = enviosDaConta(conta, { evento, quem: 'Marina', hoje: '2026-12-27' }), de = (x) => envios.filter((e) => e.caminho === x).map((e) => e.campos);
  assert.deepEqual(de('/orcamento').map((c) => [c.descricao, c.lugar, c.soSeFaltar]), [['Jantar', 1, 'sim'], ['DJ', 2, 'sim'], ['Foto', 3, 'sim']]);
  assert.equal(de('/aportes')[0].soSeFaltar, 'sim'); assert.equal(de('/guardar')[0].soSeFaltar, 'sim');
});
test('exemplo: o valor por mês do site só completa, e onde o casal guarda fica', () => {
  const d = painelDeExemplo(), com = (porMes) => ({ ...d, evento: { ...d.evento, porMes, ondeGuarda: 'Nubank', rende: 'Cdi', porcentoDoCdi: 110 } }), c = { porMes: '500', onde: '', rende: 'NaoInformado', soSeFaltar: 'sim' };
  for (const [antes, fica] of [[90000, 90000], [0, 50000]]) assert.deepEqual(agirNoExemplo(com(antes), '/guardar', c).evento, com(fica).evento);
});
test('conta do site: sem saber o dia do servidor nada é enviado, e nada se perde', async () => {
  const s = servidor();
  assert.equal(await levarConta(conta, { ...s.com, hoje: async () => { throw new Error('sem conexão'); } }), false);
  assert.deepEqual([s.pedidos, s.guardada.itens.length], [0, 3]);
});
test('conta do site: o que foi para um casamento não conta como enviado em outro', async () => {
  const s = servidor(), outro = { ...conta, levada: { evento: 'outro', foram: enviosDaConta(conta, s.com).map((x) => x.chave) } };
  assert.equal(await levarConta(outro, s.com), true);
  assert.equal(s.gravado.size, 5);
});
