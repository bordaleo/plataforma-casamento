import assert from 'node:assert/strict';
import test from 'node:test';
import { agora } from '../src/lib/agora.js';
import { situacao } from '../src/lib/contas.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';

const com = (muda) => { const d = painelDeExemplo(); muda?.(d); return agora(d, situacao(d)); };
const calmo = (d) => { d.itens.forEach((i) => { i.parcelas = []; }); d.presentes.forEach((p) => { p.promessas = []; }); };

test('parcela vencida passa na frente de tudo', () => assert.ok(com((d) => { d.itens[0].parcelas[0].vencimento = '2020-01-01'; d.evento.data = null; }).faz.pagar));
test('conta vazia começa pelo dinheiro, depois a data, depois a festa', () => {
  assert.equal(com((d) => { calmo(d); d.aportes = []; }).faz.abrir.tipo, 'aporte');
  assert.equal(com((d) => { calmo(d); d.evento.data = null; }).faz.abrir.tipo, 'ajustes');
  assert.equal(com((d) => { calmo(d); d.itens = []; }).faz.abrir.tipo, 'item');
});
test('parcela que vence nesta semana passa na frente do cadastro', () => {
  const amanha = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  assert.equal(com((d) => { d.itens[0].parcelas[0].vencimento = amanha; d.evento.rende = 'NaoInformado'; d.evento.data = null; }).faz.ir, 'pagar');
});
test('sem saber onde o dinheiro está ou quanto guardam, pergunta', () => {
  assert.equal(com((d) => { calmo(d); d.evento.rende = 'NaoInformado'; }).faz.abrir.tipo, 'plano');
  assert.equal(com((d) => { calmo(d); d.evento.porMes = 0; }).faz.abrir.tipo, 'plano');
});
test('saldo parado há mais de 30 dias pede conferência', () => assert.equal(com((d) => { calmo(d); d.evento.conferidoEm = '2020-01-01'; }).faz.abrir.tipo, 'saldo'));
test('com tudo em dia, não inventa tarefa', () => assert.equal(com((d) => { calmo(d); d.salao = [{ lugares: 8 }]; d.convites.forEach((c) => c.pessoas.forEach((p) => { p.resposta = 'Vai'; })); }), null));
test('dinheiro que não chega a uma parcela aparece antes do resto', () => {
  const a = com((d) => { calmo(d); const daqui = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10); d.itens[0].contratado = 9e8; d.itens[0].parcelas = [{ id: 'x', numero: 1, valor: 9e8, vencimento: daqui, pagoEm: null }]; });
  assert.match(a.titulo ?? JSON.stringify(a), /não chega em/);
});
test('depois da festa não sugere preparativos', () => assert.equal(com((d) => { calmo(d); d.evento.data = '2020-01-01'; d.salao = []; }), null));
