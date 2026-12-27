import assert from 'node:assert/strict';
import test from 'node:test';
import { agirNoExemplo as agir } from '../src/lib/agir-no-exemplo.js';
import { situacao } from '../src/lib/contas.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';

const jantar = (d) => d.itens.find((i) => i.id === 'jantar');

test('item, contrato, parcela paga e desfazer', () => {
  let d = agir(painelDeExemplo(), '/orcamento', { descricao: 'Banda', previsto: '3.000', contato: 'Ana' });
  const banda = d.itens.at(-1);
  assert.deepEqual([banda.nome, banda.previsto, banda.contato], ['Banda', 300000, 'Ana']);
  d = agir(d, `/orcamento/${banda.id}/contrato`, { valor: '3.000', entrada: '1.000', parcelas: '3', primeira: '2027-01-31' });
  assert.deepEqual(d.itens.at(-1).parcelas.map((p) => [p.valor, p.vencimento]), [[100000, '2027-01-31'], [66667, '2027-02-28'], [66667, '2027-03-31'], [66666, '2027-04-30']]);
  const antes = situacao(d).caixa, p = d.itens.at(-1).parcelas[0];
  d = agir(d, `/parcelas/${p.id}`, { pago: 'sim' });
  assert.equal(situacao(d).caixa, antes - 100000);
  assert.throws(() => agir(d, `/orcamento/${banda.id}/excluir`), /parcela paga/);
  d = agir(agir(d, `/parcelas/${p.id}`, { pago: 'nao' }), `/orcamento/${banda.id}/excluir`);
  assert.equal(d.itens.some((i) => i.id === banda.id), false);
});
test('convite novo e resposta mudam a conta do jantar e soltam a cadeira', () => {
  let d = painelDeExemplo(); const antes = jantar(d).previsto;
  d = agir(d, '/convites', { lista: 'Zeca, Nina\n\nTonho' });
  assert.equal(jantar(d).previsto, antes + 3 * 16000);
  const c = d.convites[0], p = c.pessoas[0];
  d = agir(d, `/convites/${c.id}`, { nome: c.nome, [`p_${p.id}`]: p.nome, [`r_${p.id}`]: 'NaoVai', novas: '' });
  assert.equal(jantar(d).previsto, antes + 2 * 16000);
  assert.equal(d.convites[0].pessoas[0].mesaId, null);
  d = agir(d, `/convites/${d.convites[9].id}/mover`, { para: '1' });
  assert.equal(d.convites[1].id, c.id);
});
test('presente criado, com promessa e recebido', () => {
  let d = agir(painelDeExemplo(), '/presentes', { nome: 'Bolo', valor: '800', partes: '2' });
  assert.equal(d.presentes.at(-1).valor, 80000);
  d = agir(d, `/presentes/${d.presentes.at(-1).id}/excluir`);
  assert.throws(() => agir(d, '/presentes/g1/excluir'), /promessa/i);
  const antes = situacao(d).guardado, com = agir(d, '/promessas/m2', { recebido: 'sim' });
  assert.equal(situacao(com).guardado, antes + 44000);
  assert.equal(situacao(agir(com, '/aportes/m2/excluir')).guardado, antes);
});
test('valor errado, data futura e saldo trocado são recusados como no servidor', () => {
  const d = painelDeExemplo();
  assert.throws(() => agir(d, '/aportes', { quem: 'Davi', valor: '1.5', data: d.hoje }), { codigo: 'valor' });
  assert.throws(() => agir(d, '/aportes', { quem: 'Davi', valor: '10', data: '2999-01-01' }), { codigo: 'futuro' });
  assert.throws(() => agir(d, '/saldo', { saldo: '1', foi: 'Rendimento', quem: 'Os dois' }), { codigo: 'saldo' });
  assert.throws(() => agir(d, '/foto', {}), /conta de vocês/);
});
