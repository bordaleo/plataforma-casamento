import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contagem, doisNomes, enderecoSugerido, lugares, mesesParaDar } from '../src/lib/festa.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';
import { situacao } from '../src/lib/contas.js';

test('exemplo: 90 pessoas, 23 com lugar e a Prima Tati é a próxima', () => {
  const d = painelDeExemplo(), s = situacao(d), l = lugares(d.convites, s.festa);
  assert.equal(contagem(d.convites).total, 90);
  assert.equal(d.itens.find((i) => i.id === 'jantar').previsto, 1440000);
  assert.equal([...l.linhas.values()].reduce((n, x) => n + x.tem, 0), 23);
  assert.equal(d.convites.find((c) => l.linhas.get(c.id).corte).nome, 'Prima Tati');
  assert.equal(l.falta, 14000);
});
test('quem não vai não ocupa lugar', () => {
  const d = painelDeExemplo();
  d.convites[0].pessoas[0].resposta = 'NaoVai';
  assert.equal(lugares(d.convites, situacao(d).festa).linhas.get(d.convites[0].id).contam, 1);
});
test('presente recebido entra no guardado e não no ritmo do mês', () => {
  const d = painelDeExemplo(), antes = situacao(d);
  d.aportes.push({ id: 'x', quem: 'Tio', valor: 30000, data: d.hoje, presente: true });
  const depois = situacao(d);
  assert.equal(depois.guardado, antes.guardado + 30000);
  assert.equal(depois.ritmo, antes.ritmo);
});
test('nomes, endereço e meses', () => {
  assert.deepEqual(doisNomes('Casamento da Marina e do Davi'), ['Marina', 'Davi']);
  assert.equal(enderecoSugerido('Conceição & João'), 'conceicao-e-joao');
  assert.deepEqual(mesesParaDar('2026-11-30', '2027-01-02'), ['2026-11', '2026-12', '2027-01']);
});
