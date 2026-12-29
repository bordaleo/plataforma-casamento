import assert from 'node:assert/strict';
import test from 'node:test';
import { agirNoExemplo as agir } from '../src/lib/agir-no-exemplo.js';
import { situacao } from '../src/lib/contas.js';
import { montarParcelas, paraEnviar } from '../src/lib/pagamento.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';

const jantar = (d) => d.itens.find((i) => i.id === 'jantar');

test('promessa de quem avisou que pagou só se apaga depois de procurar no banco', () => {
  let d = painelDeExemplo();
  assert.throws(() => agir(d, '/promessas/m2/excluir'), { codigo: 'avisou' });
  assert.throws(() => agir(agir(d, '/promessas/m2', { recebido: 'sim' }), '/promessas/m2/excluir'), { codigo: 'recebido' });
  d = agir(d, '/promessas/m2', { recebido: 'procurar' });
  const m2 = d.presentes.flatMap((p) => p.promessas).find((x) => x.id === 'm2'); assert.equal(m2.avisadaEm, null); assert.ok(m2.naoAchadaEm);
  assert.throws(() => agir(d, '/promessas/m2/soltar'), { codigo: 'avisou' });
  d = agir(d, '/promessas/m2/excluir');
  assert.ok(!d.presentes.some((p) => p.promessas.some((x) => x.id === 'm2')));
});

test('item, contrato, parcela paga e desfazer', () => {
  let d = agir(painelDeExemplo(), '/orcamento', { descricao: 'Banda', previsto: '3.000', contato: 'Ana' });
  const banda = d.itens.at(-1);
  assert.deepEqual([banda.nome, banda.previsto, banda.contato], ['Banda', 300000, 'Ana']);
  d = agir(d, `/orcamento/${banda.id}/contrato`, { lista: paraEnviar(montarParcelas({ total: 300000, entrada: 100000, entradaEm: '2027-01-31', vezes: 3, primeira: '2027-02-28' })) });
  assert.throws(() => agir(d, `/orcamento/${banda.id}/contrato`, { valor: '3.000', entrada: '0', parcelas: '3', primeira: '2027-01-31' }), { codigo: 'parcelas' });   // o contrato só vem pela lista
  assert.deepEqual(d.itens.at(-1).parcelas.map((p) => [p.valor, p.vencimento]), [[100000, '2027-01-31'], [66667, '2027-02-28'], [66667, '2027-03-28'], [66666, '2027-04-28']]);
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
test('o exemplo recusa e guarda como o servidor', () => {
  const d = painelDeExemplo(), codigo = (caminho, campos) => { try { agir(d, caminho, campos); return null; } catch (x) { return x.codigo; } }, golpe = 'Pix golpe@exemplo.com', v = d.convites[0], f = d.fornecedores[0];
  const g = agir(d, '/guardar', { porMes: '1.234' }).evento;
  assert.deepEqual([g.porMes, g.ondeGuarda, g.rende, g.porcentoDoCdi], [123400, d.evento.ondeGuarda, d.evento.rende, d.evento.porcentoDoCdi]);
  assert.equal(codigo('/guardar', { rende: 'Cdi', porcento: '1,1' }), 'porcento');
  assert.equal(codigo(`/fornecedores/${f.id}`, { nome: 'Lu', reuniaoHora: '15:00' }), 'horasemdia');
  assert.equal(codigo(`/fornecedores/${f.id}/proposta`, { preco: '100000000', porFora: '1' }), 'valor');
  assert.equal(codigo('/aportes', { quem: 'Lu', valor: '100000001', data: d.hoje }), 'valor');
  assert.equal(codigo('/convites', { lista: golpe }), 'nomecomchave');
  assert.equal(codigo('/versoes/x', { desenho: JSON.stringify({ pecas: [{ nome: golpe }] }) }), 'nomecomchave');
  const so = agir(d, `/fornecedores/${f.id}/proposta`, { porFora: '300' }).fornecedores.find((x) => x.id === f.id);
  assert.deepEqual([so.preco, so.porFora], [f.preco, 30000]);
  assert.equal(codigo(`/convites/${v.id}`, { nome: golpe }), 'nomecomchave');
  assert.equal(codigo(`/salao/${d.salao[0].id}`, { nome: golpe }), 'nomecomchave');
  const depois = agir(d, `/convites/${v.id}`, { [`r_${v.pessoas[0].id}`]: 'NaoVai' }).convites[0];
  assert.deepEqual([depois.nome, depois.pessoas[0].nome, depois.pessoas[0].resposta], [v.nome, v.pessoas[0].nome, 'NaoVai']);
});
test('fechar a partir da proposta dá o mesmo que escolher antes e registrar depois', () => {
  const base = agir(painelDeExemplo(), '/orcamento', { id: 'novo', descricao: 'Banda', previsto: '3.000' }), item = 'novo';
  const f = { id: 'f9', itemId: item, nome: 'Buffet Bom', tipo: 'comida', preco: 30000, porPessoa: true, porFora: 0, situacao: 'Conversando', respostas: [] }, d = { ...base, fornecedores: [...base.fornecedores, f] };
  const lista = paraEnviar(montarParcelas({ total: 300000, entrada: 0, entradaEm: null, vezes: 1, primeira: '2027-02-28' })), contrato = { lista, pessoas: '10' };
  const junto = agir(d, `/orcamento/${item}/contrato`, { ...contrato, fornecedor: 'f9' }), separado = agir(agir(d, '/fornecedores/f9/escolher'), `/orcamento/${item}/contrato`, contrato);
  const ver = (x) => { const { parcelas, ...i } = x.itens.find((y) => y.id === item); return [i, parcelas.map((p) => p.valor), x.fornecedores.find((y) => y.id === 'f9').situacao, situacao(x).orcado]; };
  assert.deepEqual(ver(junto), ver(separado));
  assert.deepEqual([ver(junto)[0].porPessoa, ver(junto)[0].contratadas, ver(junto)[2]], [30000, 10, 'Escolhido']);
});
