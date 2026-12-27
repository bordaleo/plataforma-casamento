import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirGrupo, abrirGrupos, avisoDeGrupos, contagem, daquiAMeses, doisNomes, enderecoSugerido, lerLista, listaVazia, lugares, mesesParaDar, oQueSaiu, umaPorLinha } from '../src/lib/festa.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';
import { mesesRestantes, situacao } from '../src/lib/contas.js';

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
test('"2 filhos" ocupa dois lugares, e nome de gente não é partido', () => {
  const casos = {
    '2 filhos': ['Filho 1', 'Filho 2'], 'dois filhos': ['Filho 1', 'Filho 2'], 'os 2 filhos': ['Filho 1', 'Filho 2'], 'Tia Rita e 2 filhos': ['Tia Rita', 'Filho 1', 'Filho 2'],
    'Rita +1': ['Rita', 'Acompanhante'], '+2': ['Acompanhante 1', 'Acompanhante 2'], 'Rita com três netos da Ana': ['Rita', 'Neto 1 da Ana', 'Neto 2 da Ana', 'Neto 3 da Ana'], '2 da firma': ['Acompanhante 1 da firma', 'Acompanhante 2 da firma'],
  };
  for (const [de, para] of Object.entries(casos)) assert.deepEqual(abrirGrupo(de), para, de);
  for (const nome of ['Vó Dita', 'Seu Osmar', 'Um amigo', '1 filho', 'Dom Pedro 2 da Silva', 'Beto Quatro', 'Maria Dois Irmãos', '3º Sargento', 'João e Maria', 'Tomás']) assert.deepEqual(abrirGrupo(nome), [nome], nome);
});
test('a lista mostra e envia o mesmo número de pessoas', () => {
  const texto = 'Tia Rita, 2 filhos\nVó Dita; Seu Osmar';
  assert.deepEqual(lerLista(texto), { convites: 2, pessoas: 5 });
  assert.equal(abrirGrupos(texto), 'Tia Rita, Filho 1, Filho 2\nVó Dita, Seu Osmar');
  assert.equal(avisoDeGrupos(texto), '“2 filhos” entra como Filho 1 e Filho 2.');
  assert.equal(avisoDeGrupos('Vó Dita, Seu Osmar'), '');
  assert.match(avisoDeGrupos('40 pessoas'), /passa de 20/);
});
test('o palpite de data fica exatamente a tantos meses, também nos dias 29 a 31', () => {
  assert.equal(daquiAMeses('2026-12-27', 14), '2028-02-27');
  for (const hoje of ['2027-01-28', '2027-01-29', '2027-01-30', '2027-01-31', '2026-12-31', '2027-08-31', '2028-02-29']) for (let n = 1; n <= 36; n++) assert.equal(mesesRestantes(hoje, daquiAMeses(hoje, n)), n, `${hoje} + ${n}`);
});
test('a lista vazia diz por que está vazia', () => {
  assert.equal(listaVazia('', 'Pendente'), 'Todo mundo já respondeu.');
  assert.equal(listaVazia('rita', 'Todos'), 'Ninguém com este nome.');
  assert.equal(listaVazia('rita', 'Vai'), 'Ninguém com este nome nesta parte da lista.');
  assert.doesNotMatch(listaVazia(' ', 'NaoVai'), /nome/);
});
test('o convidado sabe o que o casal tirou', () => {
  assert.match(oQueSaiu('/presentes/a1'), /presente da lista/);
  assert.match(oQueSaiu('/promessas/p1/paguei'), /Se já pagou, fale com o casal/);
  assert.match(oQueSaiu('/presenca'), /mudou este convite/);
});
test('em um convite que já existe, cada pessoa vai em uma linha e "2 filhos" são duas', () => {
  assert.equal(umaPorLinha('Rita e 2 filhos\n\nPaulo, Bia\n Nina '), 'Rita\nFilho 1\nFilho 2\nPaulo\nBia\nNina'); assert.equal(umaPorLinha(''), '');
});
