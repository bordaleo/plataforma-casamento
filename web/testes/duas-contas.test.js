import assert from 'node:assert/strict';
import test from 'node:test';
import { podemosFechar, projetar } from '../src/lib/contas.js';
import { dizerSaida, outroJeito, porMesParaTudo, tresMontes } from '../src/lib/duas-contas.js';
import { itens as base } from '../src/lib/exemplo.js';

const itens = base.map((i) => ({ ...i, contratado: false })), casal = { guardado: 740000, porMes: 150000, meses: 14, taxa: 0 };
const nomes = (l) => l.map((x) => x.item.nome);

test('cada parte da festa cai em um monte só, na ordem do casal', () => {
  const m = tresMontes(casal, itens);
  assert.deepEqual([nomes(m.hoje), nomes(m.ate), nomes(m.naoDa)], [['Cartório', 'DJ'], ['Jantar', 'Fotógrafa', 'Vestido e terno'], ['Salão do sítio']]);
  assert.equal(m.ate[0].nota, 'Hoje já paga 23 de 90 pessoas');
  assert.equal(m.naoDa[0].nota, '');
  assert.equal(m.noDia, 2840000); assert.equal(m.naoDa.length + m.ate.length + m.hoje.length, itens.length);
});

test('sem dinheiro nada dá; com tudo guardado, nada falta', () => {
  const nada = tresMontes({ guardado: 0, porMes: 0, meses: 1, taxa: 0 }, itens), tudo = tresMontes({ ...casal, guardado: 9000000 }, itens);
  assert.deepEqual([nada.hoje.length, nada.ate.length, nada.naoDa.length], [0, 0, 6]);
  assert.deepEqual([tudo.hoje.length, tudo.naoDa.length], [6, 0]);
});

test('o jantar que só dá em parte até o dia diz para quantas pessoas', () => {
  const m = tresMontes({ guardado: 370000, porMes: 50000, meses: 6, taxa: 0 }, itens);
  assert.equal(nomes(m.naoDa)[0], 'Jantar'); assert.match(m.naoDa[0].nota, /^Vai pagar \d+ de 90 pessoas$/);
});

test('o valor por mês sugerido paga tudo, e 50 reais a menos não pagam', () => {
  for (const taxa of [0, 0.008]) for (const meses of [1, 14, 36]) {
    const v = porMesParaTudo({ guardado: 740000, meses, taxa }, itens), fim = (porMes) => projetar({ guardado: 740000, caixa: 740000, porMes, meses, taxa }).at(-1).junto;
    assert.ok(fim(v) >= 3210000); assert.ok(fim(v - 5000) < 3210000); assert.equal(v % 5000, 0);
  }
  assert.equal(porMesParaTudo({ guardado: 0, meses: 1, taxa: 0 }, itens, 100000), null);
  assert.equal(porMesParaTudo({ guardado: 9000000, meses: 1, taxa: 0 }, itens), 0);
});

test('cada saída diz o que fazer e o que muda no bolso', () => {
  const d = { guardado: 740000, porMes: 150000, meses: 14, total: 1440000, entrada: 720000, vezes: 3 }, r = podemosFechar(d);
  const ditas = r.saidas.map((s) => dizerSaida(s, d));
  assert.ok(ditas.length >= 1); for (const x of ditas) assert.ok(x.faz && x.muda && !/NaN|undefined/.test(x.faz + x.muda));
  assert.deepEqual(dizerSaida({ tipo: 'vezes', valor: 5 }, d), { faz: 'Dividir em 5 vezes', muda: 'Cada parcela fica em R$\u00a01.440' });
  assert.deepEqual(dizerSaida({ tipo: 'entrada', valor: 0 }, { ...d, vezes: 1 }), { faz: 'Não dar entrada', muda: 'Fica 1 vez de R$\u00a014.400' });
  assert.deepEqual(dizerSaida({ tipo: 'porMes', valor: 213000 }, d), { faz: 'Guardar R$\u00a02.130 por mês', muda: 'São R$\u00a0630 a mais do que hoje' });
});

test('à vista não cabe, mas dividido cabe: a conta mostra como, e nada vence depois da festa', () => {
  const d = { guardado: 740000, porMes: 150000, meses: 14, total: 1440000, entrada: 1440000, vezes: 3, outras: [{ mes: 1, valor: 75000 }, { mes: 2, valor: 75000 }] }, j = outroJeito(d), r = podemosFechar({ ...d, ...j });
  assert.ok(j.entrada < d.entrada); assert.equal(r.furo, null); assert.equal(r.depois.length, 0);
  assert.equal(outroJeito({ ...d, total: 90000000, entrada: 0 }), null);
  assert.equal(outroJeito({ ...d, meses: 0 }), null);
});
