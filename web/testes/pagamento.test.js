import assert from 'node:assert/strict';
import test from 'node:test';
import { agirNoExemplo as agir } from '../src/lib/agir-no-exemplo.js';
import { situacao } from '../src/lib/contas.js';
import { abrirPlano, ajustarParcela, calcularPlano, corrigirFeita, erroDoPlano, jurosDe, lerPlano, maisUma, marcarParcela, montarParcelas, paraEnviar, parcelasIguais, quandoVence, retratoDe, situacaoDaParte, taxaAoMes, tirarParcela, trocarModo, umaAUma } from '../src/lib/pagamento.js';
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
  const paga = agir(d, '/orcamento/foto/contrato', { lista: lista([[200000, '2026-01-10', true], [230000, '2099-01-10']]), forma: 'Pix' }), s = situacao(paga);
  assert.equal(s.caixa, antes.caixa - 200000); assert.equal(s.comprometido, antes.comprometido + 230000);
  const fora = agir(d, '/orcamento/foto/contrato', { lista: lista([[200000, '2026-01-10', true, true], [230000, '2099-01-10']]) }), f = situacao(fora);
  assert.equal(f.caixa, antes.caixa); assert.equal(f.guardado, antes.guardado); assert.equal(f.faltaNoDia, Math.max(0, antes.faltaNoDia - 200000));
  assert.throws(() => agir(paga, '/orcamento/foto/contrato', { lista: lista([[430000, '2099-01-10']]) }), { codigo: 'mudoupagamento' });
  assert.throws(() => agir(paga, '/orcamento/foto/contrato/excluir'), { codigo: 'pago' });
});
test('cada parte da festa diz em que pé está', () => {
  const d = painelDeExemplo(), de = (dd, id) => situacaoDaParte(situacao(dd).festa.itens.find((c) => c.item.id === id), dd.hoje);
  assert.equal(de(d, 'dj').estado, 'pagando'); assert.equal(de(d, 'foto').nome, 'Falta fechar');
  const p = agir(d, '/orcamento/foto/contrato', { lista: lista([[430000, '2026-01-10', true]]), forma: 'Pix' });
  assert.deepEqual([de(p, 'foto').nome, de(p, 'foto').texto], ['Pago', 'R$\u00a04.300 no Pix']);
  assert.equal(de(agir(d, '/orcamento/foto/contrato', { lista: lista([[430000, '2026-01-10']]) }), 'foto').estado, 'atrasado');
});
test('desmarcar e marcar de novo devolve a parcela como estava, também a paga por fora', () => {
  const d = agir(painelDeExemplo(), '/orcamento/foto/contrato', { lista: lista([[430000, '2026-01-10', true, true]]) }), p = d.itens.find((i) => i.id === 'foto').parcelas[0], s = situacao(d);
  const solta = agir(d, `/parcelas/${p.id}`, { pago: 'nao' }), volta = agir(solta, `/parcelas/${p.id}`, { pago: 'sim', pagoEm: p.pagoEm }), q = volta.itens.find((i) => i.id === 'foto').parcelas[0];
  assert.deepEqual([q.pagoEm, q.porFora, situacao(volta).caixa], ['2026-01-10', true, s.caixa]);
});
test('o dia do pagamento se corrige sem mexer no vencimento', () => {
  const um = (pagoEm) => JSON.stringify([{ centavos: 430000, vence: '2099-01-10', pago: true, pagoEm }]), d = agir(painelDeExemplo(), '/orcamento/foto/contrato', { lista: um('2026-01-05') }), i = d.itens.find((x) => x.id === 'foto');
  assert.deepEqual([i.parcelas[0].vencimento, i.parcelas[0].pagoEm], ['2099-01-10', '2026-01-05']);
  assert.equal(agir(painelDeExemplo(), '/orcamento/foto/contrato', { lista: um('2099-01-01') }).itens.find((x) => x.id === 'foto').parcelas[0].pagoEm, d.hoje);
});
test('mesa menor guarda quem estava na última cadeira', () => {
  const d = painelDeExemplo(), m = d.salao.find((p) => p.lugares > 3), livre = { ...d, convites: d.convites.map((c, n) => ({ ...c, pessoas: c.pessoas.map((p, k) => ({ ...p, mesaId: n + k === 0 ? m.id : null, cadeira: n + k === 0 ? m.lugares - 1 : null })) })) };
  const p = agir(livre, `/salao/${m.id}`, { lugares: m.lugares - 1 }).convites[0].pessoas[0];
  assert.deepEqual([p.mesaId, p.cadeira], [m.id, 0]);
});

// ----- A janela de registrar
const H = '2026-12-27', p = (valor, vencimento, pagoEm = null, porFora = false) => ({ id: vencimento, valor, vencimento, pagoEm, porFora });
const dj = { id: 'dj', nome: 'DJ', previsto: 220000, contratado: 220000, forma: 'Boleto', aVista: null, parcelas: [p(55000, '2026-12-05', '2026-12-01', true), p(55000, '2027-01-05'), p(55000, '2027-02-05'), p(55000, '2027-03-05')] };
const ver = (e) => calcularPlano(e, H), valores = (e) => ver(e).lista.map((x) => [x.valor, x.vencimento, x.pagoEm, x.porFora]), pagas = (e) => ver(e).faltam.filter((x) => x.pagoEm).map((x) => [x.valor, x.vencimento]);
const primeira = [55000, '2026-12-05', '2026-12-01', true];
const nova = (x) => ({ ...abrirPlano(undefined, H), modo: 'parcelas', fonte: { campo: 'total', texto: '900' }, vezes: 3, primeira: '2027-01-10', ...x });

test('abrir e salvar sem mexer não muda nada', () => {
  const pago = { ...dj, parcelas: [p(220000, '2026-12-05', '2026-12-01')] }, desigual = { ...dj, contratado: 90000, parcelas: [p(10000, '2027-01-05'), p(50000, '2027-01-20'), p(30000, '2027-05-01')] }, comEntrada = { ...dj, contratado: 100000, parcelas: [p(40000, '2027-01-02'), p(30000, '2027-01-31'), p(30000, '2027-02-28')] };
  for (const i of [dj, pago, desigual, comEntrada]) { const e = abrirPlano(i, H), c = ver(e); assert.equal(retratoDe({ ...i, parcelas: c.lista, contratado: c.total, aVista: c.aVista }), retratoDe(i)); assert.equal(erroDoPlano(e, c), null); }
});
test('mudar o plano não toca no que já foi pago: nem valor, nem dia, nem de onde saiu', () => {
  const e = abrirPlano(dj, H);
  assert.deepEqual(valores(trocarModo(e, H, 'vez')), [primeira, [165000, '2027-01-05', null, false]]);
  assert.deepEqual(valores({ ...e, vezes: 2 }), [primeira, [82500, '2027-01-05', null, false], [82500, '2027-02-05', null, false]]);
  assert.deepEqual(valores({ ...e, fonte: { campo: 'total', texto: '3.000' }, vezes: 1 })[0], primeira);
  assert.deepEqual(valores(marcarParcela({ ...e, porFora: false }, H, 'p0', true)).slice(0, 2), [primeira, [55000, '2027-01-05', H, false]]);   // origem mista: cada uma com a sua
  assert.equal(ver(trocarModo(e, H, 'vez')).total, 220000);
});
test('corrigir o que já foi pago é um gesto à parte, e a janela diz o que vai mudar', () => {
  const e = abrirPlano(dj, H); assert.deepEqual(ver({ ...e, vezes: 2 }).correcoes, []);
  const c = ver(corrigirFeita(e, 0, 'valor', '500')); assert.deepEqual([c.lista[0].valor, c.total], [50000, 215000]); assert.match(c.correcoes[0], /de R\$\s550 para R\$\s500/);
  assert.match(erroDoPlano(e, ver(corrigirFeita(e, 0, 'valor', 'x'))), /valores/);
  const solta = corrigirFeita(e, 0, 'desfeito', true), s = ver(solta); assert.deepEqual([s.lista[0], s.total, erroDoPlano(solta, s)].map((x) => x?.pagoEm === undefined ? x : [x.valor, x.vencimento, x.pagoEm, x.porFora]), [[55000, '2026-12-05', null, false], 220000, null]); assert.match(s.correcoes[0], /em aberto/); assert.deepEqual(ver(corrigirFeita(solta, 0, 'desfeito', false)).correcoes, []);
  assert.match(ver(corrigirFeita(e, 0, 'porFora', false)).correcoes[0], /o que guardaram aqui/);
});
test('a marca de paga segue a parcela quando outra sai, entra ou vira entrada', () => {
  const e = marcarParcela(marcarParcela(nova(), H, 'p0', true), H, 'p2', true); assert.deepEqual(pagas(e), [[30000, '2027-01-10'], [30000, '2027-03-10']]);
  const semMeio = tirarParcela(umaAUma(e, H), H, 'p1'); assert.deepEqual(pagas(semMeio), [[30000, '2027-01-10'], [30000, '2027-03-10']]);
  const semPrimeira = tirarParcela(umaAUma(e, H), H, 'p0'); assert.deepEqual(pagas(semPrimeira), [[30000, '2027-03-10']]);
  assert.deepEqual(pagas(parcelasIguais(semPrimeira, H)), [[30000, '2027-03-10']]);
  const comEntrada = { ...e, entrada: '300', entradaEm: '2027-01-02' }; assert.deepEqual(pagas(comEntrada), [[20000, '2027-01-10'], [20000, '2027-03-10']]); assert.equal(ver(comEntrada).total, 90000);
  const mais = maisUma(umaAUma(e, H)); assert.deepEqual([ver(mais).lista.length, ver(mais).lista.at(-1).vencimento, pagas(mais).length], [4, '2027-04-10', 2]);
  assert.equal(ver(ajustarParcela(umaAUma(e, H), 'p1', 'valor', '450')).total, 105000);
});
test('trocar de parcelado para de uma vez leva o total, e não o valor de uma parcela', () => {
  const e = trocarModo(nova({ fonte: { campo: 'cada', texto: '300' } }), H, 'vez'); assert.equal(ver(e).total, 90000);
});
test('parcela vencida de pagamento novo vem marcada; de pagamento que já existia, não', () => {
  assert.equal(pagas(nova({ primeira: '2026-11-10' })).length, 2);
  assert.equal(pagas(abrirPlano({ ...dj, parcelas: [p(55000, '2026-11-05'), p(55000, '2026-12-05')] }, H)).length, 0);
});
test('uma vez só com juros continua com juros ao reabrir', () => {
  const i = { ...dj, contratado: 150000, aVista: 130000, parcelas: [p(150000, '2027-02-10')] }, c = ver(abrirPlano(i, H));
  assert.deepEqual([c.aVista, c.juros.aMais, c.total], [130000, 20000, 150000]);
  const paga = { ...i, parcelas: [p(150000, '2026-12-10', '2026-12-10')] }; assert.equal(ver(abrirPlano(paga, H)).aVista, 130000);
  const resta = { ...i, parcelas: [p(75000, '2026-12-10', '2026-12-10'), p(75000, '2027-01-10')] }; assert.equal(ver(abrirPlano(resta, H)).aVista, 130000);
});
test('a taxa por mês bate com a da tabela Price', () => {
  const de = (x) => montarParcelas({ primeira: '2027-01-10', ...x });
  assert.equal(taxaAoMes(de({ total: 9456 * 12, vezes: 12 }), 100000), 2);        // R$ 1.000 em 12 de R$ 94,56: 2% ao mês
  assert.equal(taxaAoMes(de({ total: 110000, vezes: 1 }), 100000), 10);
  assert.equal(taxaAoMes(de({ total: 50000 + 55000, entrada: 50000, entradaEm: '2026-12-10', vezes: 1 }), 100000), 10);   // entrada no dia da compra não rende juros
  assert.equal(taxaAoMes(de({ total: 100000, vezes: 3 }), 100000), null);
  assert.equal(taxaAoMes(de({ total: 100000, vezes: 3 }), 100), null);
});
test('o que impede de salvar', () => {
  const e = (x) => { const s = nova(x); return erroDoPlano(s, ver(s)); };
  assert.equal(e(), null); assert.match(e({ entrada: 'abc' }), /entrada/); assert.match(e({ juros: 'sim', aVista: 'abc' }), /à vista/); assert.match(e({ juros: 'sim', aVista: '2.000' }), /mais caro/); assert.match(e({ fonte: { campo: 'total', texto: '' } }), /valores/);
});
test('janela velha é recusada mesmo com o mesmo número de parcelas pagas, e quando só o plano mudou', () => {
  const base = painelDeExemplo(), rota = '/orcamento/dj/contrato', item = (d) => d.itens.find((i) => i.id === 'dj'), antes = retratoDe(item(base)), minha = { lista: paraEnviar(item(base).parcelas.map((x) => ({ ...x, valor: x.valor + 100 }))), antes, forma: 'Pix' };
  assert.equal(item(agir(base, rota, minha)).forma, 'Pix');
  const [a, b] = item(base).parcelas, trocada = agir(agir(base, `/parcelas/${a.id}`, { pago: 'nao' }), `/parcelas/${b.id}`, { pago: 'sim' });
  assert.throws(() => agir(trocada, rota, minha), { codigo: 'mudoupagamento' });
  const outroPlano = agir(base, rota, { ...minha, forma: 'Cartao' }); assert.throws(() => agir(outroPlano, rota, minha), { codigo: 'mudoupagamento' });
  assert.throws(() => agir(base, rota, { ...minha, antes: undefined }), { codigo: 'mudoupagamento' });
  const aberto = agir(base, '/orcamento/foto/contrato', { lista: lista([[430000, '2099-01-10']]) }); assert.throws(() => agir(aberto, '/orcamento/foto/contrato/excluir', {}), { codigo: 'mudoupagamento' });
  assert.throws(() => agir(base, '/orcamento/foto/contrato', { lista: lista([[430000, '2099-01-10']]), avista: '9.000' }), { codigo: 'valor' });
});
test('contrato por pessoa pago mostra o que foi pago, e não o preço de quem entrou depois na lista', () => {
  const d = painelDeExemplo(), jantar = d.itens.find((i) => i.porPessoa > 0), n = agir(d, `/orcamento/${jantar.id}/contrato`, { lista: lista([[1280000, '2026-01-10', true]]), pessoas: '80' });
  const c = situacao(n).festa.itens.find((x) => x.item.id === jantar.id); assert.ok(c.item.valor > 1280000); assert.equal(situacaoDaParte(c, n.hoje).texto.trim(), 'R$\u00a012.800');
});
