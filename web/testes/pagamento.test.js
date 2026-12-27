import assert from 'node:assert/strict';
import test from 'node:test';
import { agirNoExemplo as agir } from '../src/lib/agir-no-exemplo.js';
import { situacao } from '../src/lib/contas.js';
import { jurosDe, lerPlano, montarParcelas, quandoVence, situacaoDaParte } from '../src/lib/pagamento.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';

test('entrada em um dia e o resto a partir da primeira data, sem perder centavo', () => {
  const l = montarParcelas({ total: 100000, entrada: 10000, entradaEm: '2027-01-10', vezes: 7, primeira: '2027-01-31' });
  assert.equal(l.reduce((s, p) => s + p.valor, 0), 100000);
  assert.deepEqual(l.slice(0, 3).map((p) => p.vencimento), ['2027-01-10', '2027-01-31', '2027-02-28']);
});
test('o plano se lê de volta das parcelas, com e sem entrada, e as ajustadas ficam como estão', () => {
  const p = { total: 100000, entrada: 10000, entradaEm: '2027-01-10', vezes: 7, primeira: '2027-01-31' }, lido = lerPlano(montarParcelas(p));
  assert.deepEqual([lido.entrada, lido.vezes, lido.primeira, lido.iguais], [10000, 7, '2027-01-31', true]);
  assert.deepEqual([lerPlano(montarParcelas({ total: 1000, vezes: 3, primeira: '2027-01-31' })).entrada], [0]);
  assert.equal(lerPlano([{ valor: 100, vencimento: '2027-01-01' }, { valor: 900, vencimento: '2027-01-05' }, { valor: 50, vencimento: '2027-09-05' }]).iguais, false);
  assert.equal(lerPlano([{ valor: 100, vencimento: '2027-01-01' }]).modo, 'vez');
});
test('juros são a diferença para o preço à vista', () => {
  assert.deepEqual(jurosDe(150000, 135000), { aMais: 15000, porcento: 11.1 });
  assert.equal(jurosDe(150000, null), null);
});
test('quando vence, em palavras', () => {
  assert.deepEqual(['2027-01-07', '2027-01-09', '2027-01-10', '2027-01-11', '2027-01-20'].map((x) => quandoVence('2027-01-10', x)), ['venceu há 3 dias', 'venceu ontem', 'vence hoje', 'vence amanhã', 'vence em 10 dias']);
});
const lista = (l) => JSON.stringify(l.map(([centavos, vence, pago = false, porFora = false]) => ({ centavos, vence, pago, porFora })));
test('parcelas pagas saem do dinheiro, e as pagas por fora não', () => {
  const d = painelDeExemplo(), antes = situacao(d);
  const paga = agir(d, '/orcamento/foto/contrato', { lista: lista([[200000, '2026-01-10', true], [230000, '2099-01-10']]), pagasAntes: '0', forma: 'Pix' }), s = situacao(paga);
  assert.equal(s.caixa, antes.caixa - 200000); assert.equal(s.comprometido, antes.comprometido + 230000);
  const fora = agir(d, '/orcamento/foto/contrato', { lista: lista([[200000, '2026-01-10', true, true], [230000, '2099-01-10']]), pagasAntes: '0' }), f = situacao(fora);
  assert.equal(f.caixa, antes.caixa); assert.equal(f.guardado, antes.guardado); assert.equal(f.faltaNoDia, Math.max(0, antes.faltaNoDia - 200000));
  assert.throws(() => agir(paga, '/orcamento/foto/contrato', { lista: lista([[430000, '2099-01-10']]), pagasAntes: '0' }), { codigo: 'mudoupagamento' });
  assert.throws(() => agir(paga, '/orcamento/foto/contrato/excluir'), { codigo: 'pago' });
});
test('cada parte da festa diz em que pé está', () => {
  const d = painelDeExemplo(), de = (dd, id) => situacaoDaParte(situacao(dd).festa.itens.find((c) => c.item.id === id), dd.hoje);
  assert.equal(de(d, 'dj').estado, 'pagando'); assert.equal(de(d, 'foto').nome, 'Falta fechar');
  const p = agir(d, '/orcamento/foto/contrato', { lista: lista([[430000, '2026-01-10', true]]), pagasAntes: '0', forma: 'Pix' });
  assert.deepEqual([de(p, 'foto').nome, de(p, 'foto').texto], ['Pago', 'R$\u00a04.300 no Pix']);
  assert.equal(de(agir(d, '/orcamento/foto/contrato', { lista: lista([[430000, '2026-01-10']]), pagasAntes: '0' }), 'foto').estado, 'atrasado');
});
test('desmarcar e marcar de novo devolve a parcela como estava, também a paga por fora', () => {
  const d = agir(painelDeExemplo(), '/orcamento/foto/contrato', { lista: lista([[430000, '2026-01-10', true, true]]), pagasAntes: '0' }), p = d.itens.find((i) => i.id === 'foto').parcelas[0], s = situacao(d);
  const solta = agir(d, `/parcelas/${p.id}`, { pago: 'nao' }), volta = agir(solta, `/parcelas/${p.id}`, { pago: 'sim', pagoEm: p.pagoEm }), q = volta.itens.find((i) => i.id === 'foto').parcelas[0];
  assert.deepEqual([q.pagoEm, q.porFora, situacao(volta).caixa], ['2026-01-10', true, s.caixa]);
});
test('o dia do pagamento se corrige sem mexer no vencimento', () => {
  const um = (pagoEm) => JSON.stringify([{ centavos: 430000, vence: '2099-01-10', pago: true, pagoEm }]), d = agir(painelDeExemplo(), '/orcamento/foto/contrato', { lista: um('2026-01-05'), pagasAntes: '0' }), i = d.itens.find((x) => x.id === 'foto');
  assert.deepEqual([i.parcelas[0].vencimento, i.parcelas[0].pagoEm], ['2099-01-10', '2026-01-05']);
  assert.equal(agir(painelDeExemplo(), '/orcamento/foto/contrato', { lista: um('2099-01-01'), pagasAntes: '0' }).itens.find((x) => x.id === 'foto').parcelas[0].pagoEm, d.hoje);
});
test('mesa menor guarda quem estava na última cadeira', () => {
  const d = painelDeExemplo(), m = d.salao.find((p) => p.lugares > 3), livre = { ...d, convites: d.convites.map((c, n) => ({ ...c, pessoas: c.pessoas.map((p, k) => ({ ...p, mesaId: n + k === 0 ? m.id : null, cadeira: n + k === 0 ? m.lugares - 1 : null })) })) };
  const p = agir(livre, `/salao/${m.id}`, { lugares: m.lugares - 1 }).convites[0].pessoas[0];
  assert.deepEqual([p.mesaId, p.cadeira], [m.id, 0]);
});
