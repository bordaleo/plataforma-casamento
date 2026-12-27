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
test('idade não vira gente, total já conta quem está escrito, e na dúvida não abre', () => {
  for (const [texto, pessoas] of [['Ana, Bento 3 anos', 2], ['Tia Nice 2 lugares', 2], ['Tia Nice com 2 lugares', 2], ['Família Souza 4 pessoas', 4], ['Ana e 2 filhos', 3], ['Rita +1', 2], ['Ana e 3 pessoas', 4], ['Tia Nice 1 lugar', 1], ['2 casais', 4], ['Ana e um casal', 3], ['Rita 2 filhos', 3],
    ['Lia com 8 meses', 1], ['Ana e 2 filhos de 3 anos', 3], ['Rita e 2 filhos e 3 netos', 6], ['3 mosqueteiros', 1], ['Casa 2 fundos', 1], ['Família Souza 4 pessoas e 1 bebê', 5], ['Ana e 2 coleguinhas', 3],
    ['Ana e 2 filhos de 3 e 5 anos', 3], ['2 crianças de 3 e 5 anos', 2], ['João e Maria e 2 filhos de 3 e 5 anos', 3], ['Ana, 2 filhos de 3 e 5 anos', 3], ['Rita e 2 filhos, 3 e 5 anos', 3], ['Rita e 3 filhos de 2, 4 e 6 anos', 4], ['Rita e 4 filhos de 2, 4, 6 e 8 anos', 5], ['2 crianças, 5 anos', 2], ['Ana, Bento, 3 anos', 2], ['Rita e dois filhos de três e cinco anos', 3], ['2 filhos de 3 anos e Lia', 3], ['Bento 3 anos e Lia 5 anos', 1],
    ['Família Lima 5 pessoas sendo 2 crianças', 5], ['Família Lima 5 pessoas com 2 crianças', 5], ['Família Lima com 5 pessoas', 5], ['Família Souza 2 adultos e 2 crianças', 4], ['Família Souza e 2 filhos', 3], ['Ana e 2 filhos, Beto', 4],
    ['Família Souza 2 adultos 2 crianças', 4], ['Família Lima com 2 adultos 1 criança', 3], ['Família Souza com 2 adultos e 2 crianças', 4], ['Família Souza 4 pessoas 2 crianças', 4], ['Família Souza 1 criança', 2],
    ['Rita e 2 filhos, de 3 e 5 anos', 3], ['Rita, Bento, 1 ano e 6 meses', 2], ['Rita, Bento, de 3 anos', 2], ['Rita e 2 filhos, um de 3 e outro de 5 anos', 3], ['Rita e 2 filhos de 1 ano e meio', 3], ['Rita e 2 filhos de 3 anos, Lia', 4]]) assert.equal(lerLista(texto).pessoas, pessoas, texto);
  const casos = { '3 homens': ['Homem 1', 'Homem 2', 'Homem 3'], '2 mulheres': ['Mulher 1', 'Mulher 2'], '2 irmãos': ['Irmão 1', 'Irmão 2'], '2 rapazes': ['Rapaz 1', 'Rapaz 2'], '2 casais': ['Pessoa 1', 'Pessoa 2', 'Pessoa 3', 'Pessoa 4'], '2 lugares': ['Acompanhante 1', 'Acompanhante 2'], 'Bento 3 anos': ['Bento 3 anos'], 'Família Souza 3 pessoas': ['Família Souza', 'Acompanhante 1', 'Acompanhante 2'] };
  for (const [de, para] of Object.entries(casos)) { assert.deepEqual(abrirGrupo(de), para, de); assert.deepEqual(para.flatMap(abrirGrupo), para, `${de}, aberto de novo`); }
});
test('o aviso conta todos os grupos e diz quando um número não foi entendido', () => {
  for (const x of ['Bento 3 anos', '1 filho', 'Dom Pedro 2 da Silva']) assert.equal(avisoDeGrupos(x), '', x); assert.match(avisoDeGrupos('Família Silva 5'), /uma pessoa só/); assert.match(avisoDeGrupos('Ana (2 filhos)'), /uma pessoa só/); assert.equal(avisoDeGrupos('3 mosqueteiros'), '“3 mosqueteiros” entra como uma pessoa só.');
  assert.match(avisoDeGrupos('2 filhos\n2 netos\n2 tios\n2 primos\n2 amigos'), /Tio 1 e Tio 2\. E mais 2 nomes assim: confiram o total\.$/);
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
