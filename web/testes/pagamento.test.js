import assert from 'node:assert/strict';
import test from 'node:test';
import { agirNoExemplo as agir } from '../src/lib/agir-no-exemplo.js';
import { situacao } from '../src/lib/contas.js';
import { abrirPlano, aceitarQueda, ajustarParcela, avisoDaFalta, calcularPlano, corrigirFeita, dizerSePagou, erroDoPlano, escreverTotal, jurosDe, lerPlano, maisUma, marcarParcela, montarParcelas, paraEnviar, parcelasIguais, partesDaFesta, semParcelaAberta, proximasParaVer, proximoVencimento, quandoVence, rascunhoDe, retratoDe, semPagarDeNovo, situacaoDaParte, taxaAoMes, tirarParcela, tituloDaFesta, tituloDoPagamento, trocarModo, umaAUma } from '../src/lib/pagamento.js';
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
test('corrigir o valor e depois dizer que não foi pago devolve a parcela inteira, e nenhuma queda fica calada', () => {
  const e = corrigirFeita(abrirPlano(dj, H), 0, 'valor', '10'); assert.deepEqual(ver(e).caiu, { de: 220000, para: 166000 });
  const solta = corrigirFeita(e, 0, 'desfeito', true), c = ver(solta); assert.deepEqual([c.lista[0].valor, c.lista[0].pagoEm, c.total, c.caiu], [55000, null, 220000, null]);
});
test('valor escrito em "De uma vez" vale mais que as parcelas ajustadas antes', () => {
  const e = trocarModo(umaAUma(abrirPlano(dj, H), H), H, 'vez'), volta = (p) => { const c = ver(trocarModo(p, H, 'parcelas')); return [c.soma || c.faltam.reduce((s, x) => s + x.valor, 0), c.faltam.map((x) => x.valor)]; };
  assert.deepEqual(volta(escreverTotal(e, '900'))[1], [30000, 30000, 30000]); assert.deepEqual(volta(e)[1], [55000, 55000, 55000]);
  const nova = trocarModo(escreverTotal(e, '900'), H, 'parcelas'); assert.equal(nova.fonte.texto, '900'); assert.equal(trocarModo(nova, H, 'vez').fonte.texto, '900');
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
test('a origem do que se marca agora nunca muda a do que já estava pago, nem depois de desistir', () => {
  const daqui = { ...dj, parcelas: [p(55000, '2026-12-05', '2026-12-01'), ...dj.parcelas.slice(1)] }, fora = { ...marcarParcela(abrirPlano(daqui, H), H, 'p0', true), porFora: true };
  assert.deepEqual(valores(fora).slice(0, 2), [[55000, '2026-12-05', '2026-12-01', false], [55000, '2027-01-05', H, true]]);
  assert.equal(retratoDe({ ...daqui, parcelas: ver(marcarParcela(fora, H, 'p0', false)).lista }), retratoDe(daqui));
});
test('de uma vez guarda a parcela paga que não era a primeira, e a origem da entrada', () => {
  const segunda = { ...dj, parcelas: [p(55000, '2026-12-05'), p(55000, '2027-01-05', '2026-12-20', true), p(110000, '2027-02-05')] };
  assert.deepEqual(valores(trocarModo(abrirPlano(segunda, H), H, 'vez')), [[165000, '2026-12-05', null, false], [55000, '2027-01-05', '2026-12-20', true]]);
});
test('com juros e sem o preço à vista a janela avisa antes, e reaberta não responde "Sem juros" pelo casal', () => {
  assert.equal(ver(nova({ juros: 'sim' })).jurosSemPreco, true); assert.equal(ver(nova({ juros: 'sim', aVista: '800' })).jurosSemPreco, false); assert.equal(ver(nova()).jurosSemPreco, false);
  assert.equal(abrirPlano(dj, H).juros, ''); assert.equal(abrirPlano(undefined, H).juros, 'nao'); assert.equal(abrirPlano({ ...dj, aVista: 200000 }, H).juros, 'sim');
});
test('ir e voltar entre já pagamos e ainda vamos pagar não adia conta vencida', () => {
  const vencida = abrirPlano({ ...dj, contratado: 90000, parcelas: [p(90000, '2026-12-05')] }, H), volta = dizerSePagou(dizerSePagou(vencida, H, true), H, false);
  assert.deepEqual(valores(volta), [[90000, '2026-12-05', null, false]]);
  const futura = { ...vencida, dia: '2027-03-10' }; assert.equal(dizerSePagou(dizerSePagou(futura, H, true), H, false).dia, '2027-03-10'); assert.equal(dizerSePagou(futura, H, true).dia, H);
  assert.equal(dizerSePagou(abrirPlano(undefined, H), H, false).dia, '2027-01-27');
});
test('mais uma parcela depois de mês curto volta ao dia combinado', () => {
  assert.deepEqual([['2027-01-31', '2027-02-28'], ['2027-01-30', '2027-02-28'], ['2027-02-28'], ['2027-01-31', '2027-02-10'], ['2027-03-31', '2027-04-30']].map(proximoVencimento), ['2027-03-31', '2027-03-30', '2027-03-28', '2027-03-10', '2027-05-31']);
  const mais = maisUma(maisUma(umaAUma(nova({ vezes: 2, primeira: '2027-01-31' }), H))); assert.deepEqual(ver(mais).lista.map((x) => x.vencimento), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
});
test('só o que muda o pagamento conta como não salvo', () => {
  const e = abrirPlano(dj, H), igual = (x) => rascunhoDe(x, H) === rascunhoDe(e, H);
  assert.ok(igual({ ...e, corrigindo: true })); assert.ok(igual(umaAUma(e, H))); assert.ok(igual(marcarParcela(marcarParcela(e, H, 'p0', true), H, 'p0', false)));
  for (const x of [{ ...e, vezes: 4 }, { ...e, forma: 'Pix' }, { ...e, juros: 'sim' }, marcarParcela(e, H, 'p0', true), corrigirFeita(e, 0, 'desfeito', true), maisUma(umaAUma(e, H)), trocarModo(e, H, 'vez')]) assert.ok(!igual(x));
  const vazia = nova({ fonte: { campo: 'total', texto: '' } }); assert.notEqual(rascunhoDe(vazia, H), rascunhoDe({ ...vazia, vezes: 4 }, H));
});
test('o aviso diz a maior falta, e se ela já existia', () => {
  const s = (pior) => ({ pior }), em = (mes, saldo) => ({ mes, saldo }), diz = (a, b) => avisoDaFalta(H, s(a), s(b))?.replaceAll('\u00a0', ' ');
  assert.equal(diz(null, null), undefined); assert.equal(diz(em(1, -5), null), undefined);
  assert.equal(diz(null, em(2, -715000)), 'Em fevereiro de 2027 vão faltar R$ 7.150 para as parcelas.');
  assert.equal(diz(em(2, -715000), em(2, -715000)), 'Em fevereiro de 2027 faltam R$ 7.150 para as parcelas. Já era assim antes.');
  assert.equal(diz(em(1, -15000), em(2, -715000)), 'Em fevereiro de 2027 vão faltar R$ 7.150 para as parcelas. Sem isto, já faltavam R$ 150.');
  assert.equal(diz(em(2, -715000), em(1, -15000)), 'Em janeiro de 2027 ainda faltam R$ 150 para as parcelas. Antes faltavam R$ 7.150.');
  // Duas parcelas que não cabem: a primeira falta é pequena, a segunda é a que importa.
  const d = painelDeExemplo(), duas = { ...d, evento: { ...d.evento, porMes: 0 }, aportes: d.aportes.map((a) => ({ ...a, data: '2020-01-01' })) }, depois = situacao(agir(duas, '/orcamento/foto/contrato', { lista: lista([[700000, somaMes(d.hoje, 1)], [700000, somaMes(d.hoje, 2)]]) }));
  assert.ok(depois.pior.saldo < depois.furo.saldo); assert.ok(avisoDaFalta(d.hoje, situacao(duas), depois).includes((-depois.pior.saldo / 100).toLocaleString('pt-BR')));
});
const somaMes = (iso, n) => montarParcelas({ total: 100, vezes: n + 1, primeira: iso })[n].vencimento;
test('o título do pagamento e o da festa não chamam de pago o que falta, nem de pagando o que acabou', () => {
  const sem = (x) => x.replaceAll('\u00a0', ' '), pago = { ...dj, parcelas: dj.parcelas.map((x) => ({ ...x, pagoEm: H })) }, aberto = { ...dj, parcelas: dj.parcelas.map((x) => ({ ...x, pagoEm: null })) };
  assert.deepEqual([pago, dj, aberto].map((i) => sem(tituloDoPagamento(i, H))), ['Pago: R$ 2.200', 'Pagando R$ 2.200', 'Fechado por R$ 2.200']);
  const d = painelDeExemplo(), jantar = d.itens.find((i) => i.porPessoa > 0), so = { ...d, itens: [jantar] }, titulo = (pessoas) => sem(tituloDaFesta(situacao(agir(so, `/orcamento/${jantar.id}/contrato`, { lista: lista([[1264000, '2026-01-10', true]]), pessoas }))));
  assert.equal(titulo('79'), 'Ainda faltam R$ 1.760'); assert.equal(titulo('90'), 'Está tudo pago'); assert.equal(tituloDaFesta(situacao(d)), '2 de 6 já fechados');
});
test('Festa e A pagar somam igual com gente a mais, e tudo quitado não esconde o que falta', () => {
  let d = painelDeExemplo(); const jantar = d.itens.find((i) => i.porPessoa > 0), sem = (t) => t.replaceAll('\u00a0', ' '), soma = (s) => partesDaFesta(s).reduce((t, x) => t + x.valor, 0);
  d = agir(d, `/orcamento/${jantar.id}/contrato`, { lista: lista([[1440000, '2026-01-10', true]]), pessoas: '80' });
  const s = situacao(d); assert.equal(s.aMais, 160000); assert.equal(soma(s), s.orcado); assert.match(partesDaFesta(s).at(-1).nome, /sem fechar, com quem entrou depois/);
  const so = situacao({ ...d, itens: d.itens.filter((i) => i.id === jantar.id) }); assert.equal(soma(so), so.orcado); assert.equal(partesDaFesta(so).at(-1).nome, 'de quem entrou depois na lista');
  assert.equal(sem(semParcelaAberta(so).titulo), 'Faltam R$ 1.600 de quem entrou depois'); assert.doesNotMatch(semParcelaAberta(so).texto, /resto da festa/); assert.match(semParcelaAberta(s).texto, /O resto da festa ainda não foi fechado/);
  assert.equal(semParcelaAberta(situacao({ ...d, convites: [] , itens: [] })).titulo, 'Nada para pagar agora');
});
test('a parcela marcada fica no lugar: o segundo toque não acerta a seguinte', () => {
  const d = painelDeExemplo(), antes = proximasParaVer(d, []), id = antes[0].id, depois = agir(d, `/parcelas/${id}`, { pago: 'sim' });
  assert.deepEqual(antes.map((x) => x.id), situacao(d).abertas.map((x) => x.id));
  assert.deepEqual(proximasParaVer(depois, [id]).map((x) => x.id), antes.map((x) => x.id)); assert.ok(proximasParaVer(depois, [id])[0].pagoEm);
  assert.ok(!proximasParaVer(depois, []).some((x) => x.id === id));   // ao voltar para a tela, só o que falta
  const pagar = { titulo: 'venceu', botao: 'Já pagamos', faz: { pagar: 'x' } }, outro = { botao: 'Contar', faz: { abrir: {} } };
  assert.equal(semPagarDeNovo(pagar, false), pagar); assert.deepEqual(semPagarDeNovo(pagar, true).faz, { ir: 'pagar' }); assert.equal(semPagarDeNovo(outro, true), outro); assert.equal(semPagarDeNovo(null, true), null);
});

// ----- O contrato não encolhe calado (D1)
const nada = (e = abrirPlano(dj, H)) => trocarModo(e, H, 'nada'), diz = (e) => erroDoPlano(e, ver(e))?.replaceAll('\u00a0', ' ') ?? null;
test('"não falta nada" com parcela em aberto não salva até o casal dizer o que houve, e nada muda enquanto isso', () => {
  const e = nada(); assert.match(diz(e), /já pagaram tudo ou o preço diminuiu/); assert.deepEqual(valores(e), valores(abrirPlano(dj, H))); assert.equal(ver(e).total, 220000);
  // Sem nada em aberto, segue como sempre.
  const quitado = { ...dj, parcelas: dj.parcelas.map((x) => ({ ...x, pagoEm: x.pagoEm ?? '2026-12-20' })) }, q = abrirPlano(quitado, H); assert.deepEqual([q.modo, ver(q).faltaDizer, diz(q), ver(q).total], ['nada', false, null, 220000]);
});
test('"já pagamos tudo" mantém o total e paga o que faltava no dia e com o dinheiro que o casal disser', () => {
  const e = { ...nada(), resto: 'pagas' }; assert.equal(diz(e), null); assert.equal(ver(e).caiu, null);
  assert.deepEqual(valores(e), [primeira, [55000, '2027-01-05', H, false], [55000, '2027-02-05', H, false], [55000, '2027-03-05', H, false]]);
  const outro = { ...e, restoEm: '2026-12-20', porFora: true }; assert.deepEqual(valores(outro).slice(1).map((x) => x.slice(2)), Array(3).fill(['2026-12-20', true])); assert.deepEqual(valores(outro)[0], primeira); assert.equal(ver(outro).total, 220000);
  assert.match(diz({ ...e, restoEm: '' }), /dia em que pagaram o resto/);
});
test('"o preço diminuiu" leva o total para o que já foi pago, e a janela diz de quanto para quanto', () => {
  const e = { ...nada(), resto: 'menos' }; assert.deepEqual([diz(e), valores(e), ver(e).caiu], [null, [primeira], { de: 220000, para: 55000 }]);
});
test('passar por "não falta nada" e voltar não perde nada, nem o valor por parcela nem o que foi ajustado', () => {
  const e = abrirPlano(dj, H), porCada = { ...e, fonte: { campo: 'cada', texto: '550' } }, ajustado = ajustarParcela(umaAUma(e, H), 'p1', 'valor', '700');
  for (const x of [e, porCada, ajustado, marcarParcela(e, H, 'p0', true), trocarModo(e, H, 'vez')]) assert.deepEqual(valores(trocarModo({ ...nada(x), resto: 'menos' }, H, x.modo)), valores(x));
  assert.equal(ver(trocarModo(nada(porCada), H, 'vez')).total, 220000); assert.equal(ver(trocarModo(nada(ajustado), H, 'vez')).total, 235000);
  assert.equal(nada(nada()).vinhaDe, 'parcelas');
});
test('escolher o que houve conta como mudança não salva', () => {
  const r = (x) => rascunhoDe(x, H), e = abrirPlano(dj, H), n = nada(), todos = [e, n, { ...n, resto: 'pagas' }, { ...n, resto: 'menos' }, { ...n, resto: 'pagas', restoEm: '2026-12-20' }, { ...n, resto: 'pagas', porFora: true }].map(r);
  assert.equal(new Set(todos).size, todos.length); assert.equal(r(trocarModo(n, H, 'parcelas')), r(e));
});
test('tirar parcela, menos vezes ou valor apagado não encolhem o contrato sem o casal confirmar', () => {
  const e = abrirPlano(dj, H), uma = umaAUma(e, H), caem = { tirar: tirarParcela(uma, H, 'p2'), vezes: { ...e, fonte: { campo: 'cada', texto: '550' }, vezes: 2 }, apagado: parcelasIguais(ajustarParcela(uma, 'p1', 'valor', ''), H), depoisDeUmaVez: trocarModo(tirarParcela(uma, H, 'p2'), H, 'vez') };
  for (const [nome, x] of Object.entries(caem)) {
    assert.deepEqual([ver(x).caiu, ver(x).perguntar], [{ de: 220000, para: 165000 }, true], nome); assert.match(diz(x), /vai cair/, nome);
    const sim = aceitarQueda(x, H, true); assert.equal(diz(sim), null, nome); assert.match(diz(aceitarQueda(sim, H, false)), /vai cair/, nome);
  }
  assert.match(diz(tirarParcela(aceitarQueda(caem.tirar, H, true), H, 'p1')), /vai cair/);   // o sim vale só para o total que estava na tela
  // Quem escreve o total menor já respondeu; apagar o que escreveu volta a perguntar.
  const escrito = escreverTotal(e, '1.100'); assert.deepEqual([diz(escrito), ver(escrito).caiu], [null, { de: 220000, para: 165000 }]); assert.equal(escreverTotal(escrito, '').piso, 165000);
  for (const x of [e, uma, maisUma(uma), { ...e, vezes: 2 }, trocarModo(e, H, 'vez'), tirarParcela(umaAUma(nova(), H), H, 'p1')]) assert.deepEqual([ver(x).caiu, diz(x)], [null, null]);
});
test('os dois caminhos salvam no exemplo, e Desfazer devolve o contrato como estava', () => {
  const d = painelDeExemplo(), item = (x) => x.itens.find((i) => i.id === 'dj'), antes = retratoDe(item(d)), rota = '/orcamento/dj/contrato';
  for (const [resto, total, abertas] of [['pagas', 220000, 0], ['menos', 55000, 0]]) {
    const p = { ...trocarModo(abrirPlano(item(d), d.hoje), d.hoje, 'nada'), resto }, c = calcularPlano(p, d.hoje), foi = agir(d, rota, { lista: paraEnviar(c.lista), antes: p.retrato, forma: p.forma });
    assert.deepEqual([item(foi).contratado, item(foi).parcelas.filter((x) => !x.pagoEm).length], [total, abertas]);
    assert.equal(retratoDe(item(agir(foi, rota, { lista: paraEnviar(item(d).parcelas), antes: retratoDe({ ...item(d), contratado: c.total, parcelas: c.lista }), forma: item(d).forma }))), antes);
  }
});

test('dizer que fechou não anota como pago; registrar uma coisa nova, sim', () => {
  assert.equal(abrirPlano({ id: 'a', nome: 'Jantar', previsto: 1440000, contratado: null, parcelas: [] }, '2026-12-29').jaFoi, false);
  assert.equal(abrirPlano(undefined, '2026-12-29').jaFoi, true);
});
