import test from 'node:test';
import assert from 'node:assert/strict';
import { fluxo, lerReais, pagamentos, parcelar, podemosFechar, seFosseHoje, situacao, mesesRestantes } from '../src/lib/contas.js';
import { casal, itens, parcelasDoCartorio, ritmo } from '../src/lib/exemplo.js';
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
  assert.equal(s('2026-12-26', '2027-03-10').mesesDeCaixa, 3);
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
