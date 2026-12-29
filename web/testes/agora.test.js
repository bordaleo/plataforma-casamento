import assert from 'node:assert/strict';
import test from 'node:test';
import { agora } from '../src/lib/agora.js';
import { reais, situacao } from '../src/lib/contas.js';
import { efeito, frasesDoEfeito } from '../src/lib/fornecedores.js';
import { fraseDaFalta, mesDe, noDia } from '../src/lib/frases.js';
import { avisoDaFalta, somarMeses } from '../src/lib/pagamento.js';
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
  assert.equal(com((d) => { d.itens[0].parcelas[0].vencimento = amanha; d.evento.rende = 'NaoInformado'; d.evento.data = null; }).botao, 'Já pagamos');
  assert.equal(com((d) => { d.itens[0].parcelas[0].vencimento = amanha; d.itens[0].parcelas[0].valor = 900000000; }).faz.ir, 'pagar', 'sem o dinheiro, o botão mostra as contas em vez de dar por paga');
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
test('toda tela fala da maior falta e do mês dela, e não da primeira', () => {
  const d = painelDeExemplo(), mais = (n) => somarMeses(d.hoje, n); d.evento.porMes = 0; d.aportes = d.aportes.map((a) => ({ ...a, data: '2020-01-01' })); d.itens.forEach((i) => { i.parcelas = []; });
  Object.assign(d.itens[0], { contratado: 1600000, parcelas: [2, 3].map((n) => ({ id: `x${n}`, numero: n, valor: 800000, vencimento: mais(n), pagoEm: null })) });
  const s = situacao(d); assert.ok(s.furo.mes < s.pior.mes);
  const mes = mesDe(d.hoje, s.pior.mes), quanto = reais(-s.pior.saldo), a = agora(d, s), foto = d.fornecedores.find((f) => f.itemId === 'foto'), textos = { inicio: `${a.titulo} ${a.texto}`, festa: noDia(d, s), guardado: fraseDaFalta(d.hoje, s), fornecedores: frasesDoEfeito(efeito(d, foto)).join(' '), janela: avisoDaFalta(d.hoje, s, s) };
  for (const [onde, t] of Object.entries(textos)) { assert.ok(t.includes(mes) && t.includes(quanto), `${onde}: ${t}`); assert.ok(!t.includes(reais(-s.furo.saldo)), onde); }
  assert.equal(fraseDaFalta(d.hoje, { pior: null }), null);
});
test('tudo pago com gente a mais na lista não vira "tudo em dia"', () => {
  const s = { ...situacao(painelDeExemplo()), abertas: [], pior: null }, d = painelDeExemplo(); calmo(d); d.fornecedores = []; d.salao = [{ lugares: 8 }]; d.convites.forEach((c) => c.pessoas.forEach((p) => { p.resposta = 'Vai'; }));
  assert.equal(agora(d, s), null); assert.match(agora(d, { ...s, aMais: 100, foraDoContrato: [{ id: 'jantar', nome: 'Jantar', contratadas: 80, lista: 90, aMais: 10, porPessoa: 10 }] }).texto, /é para 80, e a lista tem 90/);
});
test('o mês de outro ano diz o ano', () => {
  assert.equal(mesDe('2026-12-29', 0), 'dezembro'); assert.equal(mesDe('2026-12-29', 3), 'março de 2027'); assert.equal(mesDe('2026-12-29', 15), 'março de 2028');
});
