import test from 'node:test';
import assert from 'node:assert/strict';
import { conferirSaldo, fluxo, pagaPeloBanco, lerEditando, lerReais, temPontoDaPessoa, maiorQueCabe, pagamentos, parcelar, podemosFechar, seFosseHoje, situacao, mesesRestantes, historico, projetar, taxaDoMes } from '../src/lib/contas.js';
import { casal, itens, parcelasDoCartorio, ritmo } from '../src/lib/exemplo.js';
import { agirNoExemplo } from '../src/lib/agir-no-exemplo.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';

test('o exemplo do site: 7.400 pagam cartório, DJ e 23 lugares; o próximo custa 140', () => {
  const f = seFosseHoje(casal.guardado, itens);
  assert.deepEqual(f.itens.map((i) => i.estado), ['coberto', 'coberto', 'em-parte', 'ainda-nao', 'ainda-nao', 'ainda-nao']);
  assert.equal(f.itens[2].cobertas, 23);
  assert.equal(f.proximo.falta, 14000);
  assert.equal(f.sobra, 2000);
});
test('para no primeiro que não cabe: nada menos importante passa na frente', () => {
  const f = seFosseHoje(100, [{ id: 1, valor: 200 }, { id: 2, valor: 50 }]);
  assert.deepEqual(f.itens.map((i) => i.estado), ['ainda-nao', 'ainda-nao']);
});
test('contrato assinado vem primeiro, mesmo no fim da lista', () => {
  const f = seFosseHoje(100, [{ id: 1, valor: 80 }, { id: 2, valor: 100, contratado: true }]);
  assert.deepEqual(f.itens.map((i) => i.estado), ['ainda-nao', 'coberto']);
});
test('o que foi usado nunca passa do guardado', () => {
  for (let g = 0; g < 4000; g += 7) {
    const f = seFosseHoje(g, [{ id: 1, valor: 333 }, { id: 2, valor: 1000, unidades: 7, minimo: 3 }, { id: 3, valor: 901 }]);
    assert.equal(f.itens.reduce((s, i) => s + i.usado, 0) + f.sobra, g);
    assert.ok(f.sobra >= 0);
  }
});
test('parcelas não perdem centavo', () => {
  assert.deepEqual(parcelar(10000, 3), [3334, 3333, 3333]);
  assert.equal(pagamentos(1440000, 200000, 7).reduce((s, p) => s + p.valor, 0), 1440000);
  assert.deepEqual(pagamentos(500, 900, 4), [{ mes: 1, valor: 500 }]);
});
test('o dinheiro novo entra do mês que vem até o mês da festa', () => {
  assert.deepEqual(fluxo(0, 10, 2, [{ mes: 4, valor: 5 }]).map((l) => l.saldo), [0, 10, 20, 20, 15]);
});
test('toda saída sugerida realmente faz o contrato caber', () => {
  let vistos = 0;
  for (const guardado of [0, 100000, 740000]) for (const porMes of [50000, 100000, 220000]) for (const vezes of [1, 4, 10]) for (const entrada of [0, 300000, 900000]) {
    const base = { guardado, porMes, meses: 14, total: 1440000, entrada, vezes };
    for (const s of podemosFechar(base).saidas) { vistos++; assert.equal(podemosFechar({ ...base, [s.tipo]: s.valor }).furo, null, JSON.stringify({ base, s })); }
  }
  assert.ok(vistos > 20);
});

test('o maior contrato que cabe realmente cabe, e R$ 100 a mais já não cabe', () => {
  const base = { guardado: 740000, porMes: 150000, meses: 10, total: 9000000, entrada: 4500000, vezes: 3 }, m = maiorQueCabe(base);
  assert.ok(m.total > 0 && m.total < base.total); assert.equal(podemosFechar({ ...base, ...m }).furo, null);
  assert.ok(podemosFechar({ ...base, total: m.total + 20000, entrada: m.entrada + 10000 }).furo);
  assert.equal(maiorQueCabe({ ...base, guardado: 0, porMes: 0 }).total, 0);
});
test('a entrada que arredonda para zero não esconde o maior contrato, e o mês da festa é o do calendário', () => {
  assert.equal(maiorQueCabe({ guardado: 30000, porMes: 240000, meses: 5, total: 5200000, entrada: 70000, vezes: 2 }).total, 750000);
  const r = podemosFechar({ guardado: 900000, porMes: 0, meses: 13, festa: 14, total: 140000, entrada: 0, vezes: 14 }); assert.equal(r.depois.length, 0); assert.equal(r.linhas.at(-1).mes, 14);
});
test('simular zero é não guardar nada, e não o ritmo de antes', () => {
  const d = painelDeExemplo(); assert.equal(situacao(d, 0).plano, 0); assert.ok(situacao(d, 0).noDia < situacao(d, 50000).noDia);
});
test('parcela depois da festa e folga pequena aparecem', () => {
  const r = podemosFechar({ guardado: 100000, porMes: 0, meses: 2, total: 98000, entrada: 0, vezes: 4 }); assert.equal(r.depois.length, 2); assert.equal(r.furo, null); assert.equal(r.apertado, true);
  assert.equal(podemosFechar({ guardado: 900000, porMes: 0, meses: 6, total: 100000, entrada: 0, vezes: 2 }).apertado, false);
});
test('a taxa fixa é paga antes do primeiro lugar', () => {
  const i = { id: 1, porPessoa: 10000, fixo: 50000, unidades: 10, valor: 150000 };
  assert.equal(seFosseHoje(40000, [i]).itens[0].cobertas, 0); assert.equal(seFosseHoje(75000, [i]).itens[0].cobertas, 2);
});

test('meses restantes seguem a regra do C#', () => {
  assert.equal(mesesRestantes('2026-12-26', '2028-02-26'), 14);
  assert.equal(mesesRestantes('2026-12-26', '2028-02-25'), 13);
  assert.equal(mesesRestantes('2026-12-26', '2026-12-27'), 1);
  assert.equal(mesesRestantes('2026-12-26', '2026-12-26'), 0);
});
test('a situação do painel separa guardado, pago e o que está em aberto', () => {
  const s = situacao({ hoje: '2026-12-26', evento: { meta: 3800000, data: '2028-02-26' },
    aportes: [{ valor: 600000, data: '2026-12-01' }, { valor: 140000, data: '2026-09-26' }],
    itens: [{ id: 1, nome: 'Cartório', previsto: 100000, contratado: 150000, parcelas: [{ numero: 1, valor: 50000, vencimento: '2026-11-01', pagoEm: '2026-11-01' }, { numero: 2, valor: 100000, vencimento: '2027-02-01', pagoEm: null }] }] });
  assert.deepEqual([s.guardado, s.pago, s.caixa, s.porMes, s.ritmo, s.percentual], [740000, 50000, 690000, 218572, 200000, 19]);
  assert.deepEqual(s.outras, [{ mes: 2, valor: 100000 }]);
});
test('os contratos que já existem entram na conta de um contrato novo', () => {
  const base = { guardado: 100000, porMes: 0, meses: 5, total: 60000, entrada: 0, vezes: 1 };
  assert.equal(podemosFechar(base).furo, null);
  assert.equal(podemosFechar({ ...base, outras: [{ mes: 3, valor: 50000 }] }).furo.mes, 3);
});

test('lê valores com a mesma regra do C#', () => {
  assert.deepEqual(['1500', '1.500,50', 'R$ 38.000', '0,5', '1.5', '1,555', '-3', '', '1.50.000'].map(lerReais), [150000, 150050, 3800000, 50, null, null, null, null, null]);
});
test('conta mês a mês por mês de calendário, como o C#', () => {
  const s = (hoje, data) => situacao({ hoje, evento: { data, meta: 100 }, aportes: [], itens: [] });
  assert.equal(s('2026-12-26', '2027-03-10').mesesDeCaixa, 2);   // os depósitos seguem o "Faltam 2 meses"
  assert.equal(s('2026-12-26', '2027-03-10').meses, 2);
  assert.equal(s('2027-01-10', '2027-01-25').mesesDeCaixa, 0);
});
test('no site, o exemplo do contrato mostra um furo e pelo menos duas saídas', () => {
  const r = podemosFechar({ guardado: casal.guardado, porMes: ritmo, meses: 14, total: 1440000, entrada: 720000, vezes: 3, outras: parcelasDoCartorio });
  assert.ok(r.furo); assert.ok(r.saidas.length >= 2);
  assert.equal(casal.guardado, painelDeExemplo().aportes.reduce((t, a) => t + a.valor, 0));
});
test('o dinheiro que já existia não vira média mensal', () => {
  const s = (aportes) => situacao({ hoje: '2026-12-26', evento: { data: null, meta: 0 }, aportes, itens: [] }).ritmo;
  assert.equal(s([{ data: '2026-12-26', valor: 740000 }]), 0);
  assert.equal(s([{ data: '2026-12-26', valor: 30000 }, { data: '2026-11-01', valor: 740000 }]), 10000);
});

test('o rendimento estimado desconta o maior imposto e nunca é inventado sem taxa', () => {
  const taxas = { cdi: 13.65, poupanca: 0.6694 };
  const cdb = taxaDoMes({ rende: 'Cdi', porcentoDoCdi: 100 }, taxas);
  assert.ok(cdb > 0.0082 && cdb < 0.0084, String(cdb));          // 1,07% ao mês menos 22,5%
  assert.equal(taxaDoMes({ rende: 'Poupanca' }, taxas), 0.006694);
  assert.equal(taxaDoMes({ rende: 'NaoRende' }, null), 0);
  assert.equal(taxaDoMes({ rende: 'Cdi' }, null), null);
  assert.equal(taxaDoMes({ rende: 'NaoInformado' }, taxas), null);
});
test('a projeção soma o combinado do mês e só rende sobre o que ainda está na conta', () => {
  assert.deepEqual(projetar({ guardado: 100000, caixa: 100000, porMes: 10000, meses: 2, taxa: 0.01 }).map((l) => l.junto), [100000, 111000, 122110]);
  assert.equal(projetar({ guardado: 100000, caixa: 0, porMes: 0, meses: 3, taxa: 0.01 }).at(-1).junto, 100000);
  const gasta = projetar({ guardado: 100000, caixa: 100000, porMes: 0, meses: 2, taxa: 0.01, contas: [{ mes: 1, valor: 101000 }] });
  assert.deepEqual(gasta.map((l) => l.rendeu), [0, 1000, 1000]);
});
test('rendimento, valor inicial, retirada e presente não viram esforço do mês', () => {
  const s = situacao({ hoje: '2026-12-26', taxas: null, evento: { data: '2027-02-26', meta: 1000000, porMes: 50000, rende: 'Cdi' }, itens: [], aportes: [
    { tipo: 'Inicial', data: '2026-12-01', valor: 300000 }, { tipo: 'Guardado', data: '2026-12-02', valor: 20000 }, { tipo: 'Guardado', data: '2026-11-02', valor: 40000 },
    { tipo: 'Rendimento', data: '2026-12-20', valor: 2500 }, { tipo: 'Retirada', data: '2026-12-21', valor: -10000 }, { tipo: 'Guardado', presente: true, data: '2026-12-22', valor: 7000 }] });
  assert.deepEqual([s.guardado, s.doMes, s.ritmo, s.rendeu, s.rendePorMes, s.plano, s.noDia], [359500, 20000, 20000, 2500, null, 50000, 459500]);
});
test('dois depósitos no primeiro dia já contam no mês, sem virar média', () => {
  const s = situacao({ hoje: '2026-12-26', evento: { data: '2028-02-26', meta: 1000000 }, itens: [], aportes: [{ tipo: 'Guardado', data: '2026-12-26', valor: 50000 }, { tipo: 'Guardado', data: '2026-12-26', valor: 100000 }] });
  assert.deepEqual([s.guardado, s.doMes, s.ritmo], [150000, 150000, 0]);
});
test('marcar a parcela deste mês como paga não muda a previsão', () => {
  const com = (pagoEm) => situacao({ hoje: '2026-12-20', taxas: { cdi: 13.65, poupanca: 0.6694 }, evento: { data: '2027-12-26', meta: 0, porMes: 100000, rende: 'Cdi', porcentoDoCdi: 100 }, aportes: [{ tipo: 'Inicial', data: '2026-11-01', valor: 2000000 }],
    itens: [{ id: 1, nome: 'Sítio', previsto: 1500000, contratado: 1500000, parcelas: [{ numero: 1, valor: 1500000, vencimento: '2026-12-28', pagoEm }] }] }).noDia;
  assert.equal(com(null), com('2026-12-20'));
});
test('a previsão usa os mesmos meses que o título mostra e diz o que falta para a festa', () => {
  const s = situacao({ hoje: '2026-12-27', evento: { data: '2028-02-26', meta: 3000000, porMes: 150000 }, aportes: [{ tipo: 'Inicial', data: '2026-12-01', valor: 130000 }], itens: [{ id: 1, nome: 'Festa', previsto: 2200000, contratado: null, parcelas: [] }] });
  assert.deepEqual([s.meses, s.noDia, s.faltaNoDia, s.paraAFesta], [13, 130000 + 13 * 150000, 120000, 160000]);
  assert.equal(situacao({ hoje: '2026-12-01', evento: { data: '2026-12-26', meta: 0, porMes: 150000 }, aportes: [{ data: '2026-11-01', valor: 1000 }], itens: [] }).noDia, 1000);
});
test('o contrato que não cabe mostra o pior mês, e não só o primeiro', () => {
  const r = podemosFechar({ guardado: casal.guardado, porMes: ritmo, meses: 14, total: 1440000, entrada: 720000, vezes: 3, outras: parcelasDoCartorio });
  assert.ok(r.pior.saldo < r.furo.saldo); assert.equal(r.pior.saldo, r.menor);
});
test('o histórico acumula por mês e termina no total de hoje', () => {
  assert.deepEqual(historico([{ data: '2026-10-05', valor: 100 }, { data: '2026-12-01', valor: 50 }], '2026-12-26'), [{ mes: -2, junto: 100 }, { mes: -1, junto: 100 }, { mes: 0, junto: 150 }]);
});

// ——— Achados da segunda revisão ———
const festaDe = (muda = {}, evento = {}) => situacao({ hoje: '2026-12-27', taxas: null, evento: { data: '2027-12-27', meta: 0, ...evento }, aportes: [], itens: [], ...muda });
const contrato = (id, valor, parcelas) => ({ id, nome: `Contrato ${id}`, previsto: valor, contratado: valor, parcelas: parcelas.map(([v, vencimento, pagoEm = null], i) => ({ numero: i + 1, valor: v, vencimento, pagoEm })) });
test('o contrato já pago continua pago, mesmo quando outro vem antes na ordem', () => {
  const s = festaDe({ aportes: [{ tipo: 'Inicial', data: '2026-12-01', valor: 1000000 }], itens: [contrato(1, 800000, [[800000, '2027-06-01']]), contrato(2, 500000, [[500000, '2026-12-02', '2026-12-02']])] });
  const [a, b] = s.festa.itens;
  assert.equal(b.estado, 'coberto'); assert.notEqual(a.estado, 'coberto');
  assert.equal(a.falta, 300000);
});
test('o fluxo aponta o mês em que falta dinheiro, mesmo quando o total fecha', () => {
  const s = festaDe({ aportes: [{ tipo: 'Inicial', data: '2026-12-01', valor: 100000 }], itens: [contrato(1, 900000, [[900000, '2027-02-10']])] }, { porMes: 100000 });
  assert.equal(s.faltaNoDia, 0); assert.equal(s.furo.mes, 2); assert.equal(s.pior.saldo, -600000);
  assert.ok(s.paraAFesta >= 400000);
});
test('item sem preço é contado à parte', () => assert.equal(festaDe({ itens: [{ id: 1, nome: 'DJ', previsto: 0, contratado: null, parcelas: [] }] }).semPreco, 1));
test('quem passa do contrato por pessoa conta como valor a mais', () => {
  const s = festaDe({ itens: [{ ...contrato(1, 160000, []), porPessoa: 40000, unidades: 8, contratadas: 4 }] });
  assert.deepEqual([s.orcado, s.foraDoContrato[0].aMais], [320000, 4]);
});
test('faltando menos de um mês, a previsão não inventa um mês inteiro', () => {
  const s = festaDe({ aportes: [{ tipo: 'Inicial', data: '2026-12-01', valor: 100000 }] }, { data: '2027-01-10', porMes: 50000 });
  assert.deepEqual([s.mesesDeCaixa, s.noDia, s.dias, s.meses], [0, 100000, 14, 1]);
});
test('pagar mais do que está anotado vira pergunta, e não dívida', () => {
  const s = festaDe({ aportes: [{ tipo: 'Inicial', data: '2026-12-01', valor: 100000 }], itens: [contrato(1, 300000, [[300000, '2026-12-02', '2026-12-02']])] });
  assert.deepEqual([s.semOrigem, s.naConta, s.furo], [200000, 0, null]);
});
test('sem o número do contrato por pessoa, a conta pergunta em vez de adivinhar', () => {
  const s = festaDe({ itens: [{ ...contrato(1, 1300000, []), porPessoa: 16000, unidades: 90, contratadas: null }] });
  assert.deepEqual([s.orcado, s.foraDoContrato.length, s.semNumero.length], [1300000, 0, 1]);
});
test('tudo pago com dinheiro não anotado não vira falta para a festa', () => {
  const s = festaDe({ aportes: [{ tipo: 'Inicial', data: '2026-12-01', valor: 100000 }], itens: [contrato(1, 300000, [[300000, '2026-12-02', '2026-12-02']])] }, { porMes: 10000 });
  assert.deepEqual([s.faltaNoDia, s.paraAFesta], [0, 0]);
});
test('contrato com desconto ou taxa: quem está nele tem lugar, e só quem passa paga o preço por pessoa', () => {
  const lugaresDe = (total, por, contratadas, lista) => festaDe({ aportes: [{ tipo: 'Inicial', data: '2026-12-01', valor: total }], itens: [{ ...contrato(1, total, [[total, '2026-12-02', '2026-12-02']]), porPessoa: por, contratadas, unidades: lista, minimo: 1 }] }).festa.itens[0];
  assert.deepEqual([[300000, 40000, 10, 20], [450000, 16000, 10, 20], [1200000, 16000, 80, 90]].map((x) => { const c = lugaresDe(...x); return [c.cobertas, c.falta]; }), [[10, 40000], [10, 16000], [80, 16000]]);
});
test('conferir o saldo: a parcela que já foi paga por fora entra agora como paga pelo banco, sem retirada falsa', () => {
  let d = agirNoExemplo(painelDeExemplo(), '/orcamento/foto/contrato', { lista: JSON.stringify([{ centavos: 100000, vence: '2026-01-10', pago: true, porFora: true }, { centavos: 330000, vence: '2099-01-10' }]) });
  const id = d.itens.find((i) => i.id === 'foto').parcelas[0].id; d = agirNoExemplo(d, `/parcelas/${id}`, { pago: 'nao' });
  const antes = situacao(d), saldo = antes.caixa - 100000, c = conferirSaldo(antes, saldo);
  assert.deepEqual([c.mudou, c.pagas.map((x) => x.id), c.resta], [-100000, [id], 0]);
  for (const x of c.pagas) d = agirNoExemplo(d, `/parcelas/${x.id}`, pagaPeloBanco);
  assert.equal(situacao(d).caixa, saldo);
  d = agirNoExemplo(d, '/saldo', { saldo: String(saldo / 100), foi: 'Retirada', quem: 'Os dois' });
  assert.deepEqual([situacao(d).guardado, d.aportes.some((a) => a.tipo === 'Retirada')], [antes.guardado, false]);
});
test('conferir o saldo: o que sobra da diferença, e o que o casal desmarca', () => {
  const s = { caixa: 50000, abertas: [{ id: 'a', valor: 10000 }, { id: 'b', valor: 30000 }, { id: 'c', valor: 90000 }] }, c = (saldo, m) => { const x = conferirSaldo(s, saldo, m); return [x.mudou, x.cabem.map((p) => p.id).join(''), x.pagas.map((p) => p.id).join(''), x.resta]; };
  assert.deepEqual(c(20000), [-30000, 'ba', 'b', 0]); assert.deepEqual(c(20000, new Set()), [-30000, 'ba', '', -30000]); assert.deepEqual(c(20000, new Set(['a', 'b'])), [-30000, 'ba', 'ba', 10000]);
  assert.deepEqual(c(60000), [10000, '', '', 10000]); assert.equal(conferirSaldo(s, null).mudou, null);
});
test('dividir em mais vezes nunca passa das 24 que a tela oferece', () => {
  for (const meses of [30, 60]) for (let total = 1000000; total <= 9000000; total += 250000) {
    const s = podemosFechar({ guardado: 0, porMes: 200000, meses, total, entrada: 0, vezes: 3 }).saidas.find((x) => x.tipo === 'vezes');
    assert.ok(!s || s.valor <= 24, `${meses} meses, ${total}: ${s?.valor}`);
  }
});

test('mexer em um valor com pontos vale pelos algarismos, sem tocar no texto', () => {
  // Cada linha: o texto depois de cada tecla, começando pelo que a tela mostrava, e o valor em reais no fim.
  for (const [passos, vale] of [
    [['7.000', '.000', '8.000'], 8000], [['10.000', '0.000', '20.000'], 20000], [['20.500', '0.500', '30.500'], 30500], [['7.000', '.000'], 0],
    [['7.400', '7.4000'], 74000], [['7.400', '7.40', '7.4', '7.'], 7], [['7.400', '7.40', '7.4', '7.45', '7.450'], 7450], [['7.400', '7400', '400'], 400],
    [['7.400', '17.400'], 17400], [['1.000.000', '1.000.0000'], 10000000], [['7.400,50', '7.4000,50'], 74000.5], [['7.400', '7.400,', '7.400,5'], 7400.5],
    [['7.400', '5', '5.', '5.0', '5.00', '5.000', '5.0000'], 50000],
    [['7.400', '5', '50', '500', '5000', '5000.', '5000.5', '5000.50'], null], [['7', '7.', '7.5'], null], [['7.400', '7.400.', '7.400.5'], null], [['7.400', '7..400'], null], [['7.400', '7.400a'], null], [['7.400', ''], null],
  ]) {
    let dela = false; for (let n = 1; n < passos.length; n++) dela = temPontoDaPessoa(passos[n], passos[n - 1], dela);
    assert.equal(lerEditando(passos.at(-1), dela), vale == null ? null : vale * 100, passos.join(' > '));
  }
  for (const [colado, vale] of [['5000.50', null], ['7.40', null], ['7.5', null], ['5.000', 500000], ['5000', 500000], ['5.000,50', 500050]]) assert.equal(lerEditando(colado, temPontoDaPessoa(colado, '7.400', false, true)), vale, `colar ${colado}`);
});
test('o que haverá no banco no dia parte do que há hoje, e não do que já foi pago', () => {
  const d = { hoje: '2026-06-10', evento: { meta: 0, data: '2027-07-10', porMes: 50000, rende: 'NaoRende' }, aportes: [{ quem: 'A', valor: 1000000, data: '2026-01-10', tipo: 'Inicial' }], itens: [{ id: 'j', nome: 'Jantar', previsto: 0, contratado: 600000, nomes: [], minimo: 1, parcelas: [{ id: 'p', numero: 1, valor: 600000, vencimento: '2026-06-01', pagoEm: '2026-06-01' }] }] };
  const s = situacao(d); assert.equal(s.mesesDeCaixa, 13);
  assert.deepEqual([s.caixa, s.noBancoNoDia, s.noDia], [400000, 1050000, 1650000]);
  d.aportes = []; assert.equal(situacao(d).noBancoNoDia, 650000);   // sem dizer de onde veio, a conta parte do zero
});
