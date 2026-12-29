import assert from 'node:assert/strict';
import test from 'node:test';
import { agirNoExemplo as agir } from '../src/lib/agir-no-exemplo.js';
import { agora } from '../src/lib/agora.js';
import { caminhoAte, contagemDoDia, sabadosAte } from '../src/lib/caminho.js';
import { situacao } from '../src/lib/contas.js';
import { efeito, escolher, falarCom, fotoDoItem, frasesDoEfeito, juntarRespostas, mudouNaProposta, pessoasNaConta, propostaDe, quemFaz, quemProcurar, recadoDaEscolha, roteiro, semResposta, tipoDe, tipos, totalDe } from '../src/lib/fornecedores.js';
import { retratoDe } from '../src/lib/pagamento.js';
import { painelDeExemplo as doExemplo } from '../src/lib/painel-exemplo.js';
/** O exemplo com o DJ ainda por contratar. */
const painelDeExemplo = () => { const d = agir(doExemplo(), '/parcelas/dj0', { pago: 'nao' }); return agir(d, '/orcamento/dj/contrato/excluir', { antes: retratoDe(d.itens.find((i) => i.id === 'dj')) }); };
import { perguntas } from '../src/lib/perguntas.js';

const novo = (d, campos) => { const n = agir(d, '/fornecedores', { nome: 'Som da Vila', tipo: 'musica', preco: '', porFora: '', ...campos }); return [n, n.fornecedores.at(-1)]; };

test('o nome do item diz o tipo, com e sem acento', () => {
  for (const [nome, tipo] of [['Fotógrafa', 'foto'], ['Fotografia', 'foto'], ['DJ', 'musica'], ['Salão do sítio', 'espaco'], ['Buffet', 'comida'], ['Vestido e terno', 'roupa'], ['Buquê', 'flores'], ['Barraca', 'outro'], ['Cartório', 'outro']]) assert.equal(tipoDe(nome), tipo, nome);
  assert.equal(fotoDoItem('Cartório'), 'maos-dadas');
  for (const t of Object.keys(tipos)) if (t !== 'outro') assert.ok(perguntas[t]?.lista.length >= 6, t);
});
test('preço por pessoa soma o que vem por fora, e sem lista não há total', () => {
  assert.equal(totalDe({ preco: 15000, porPessoa: true, porFora: 90000 }, 90), 1440000);
  assert.equal(totalDe({ preco: 15000, porPessoa: true, porFora: 0 }, 0), null);
  assert.equal(totalDe({ preco: null, porPessoa: false, porFora: 100 }, 5), null);
});
test('escolher muda o item, solta o escolhido anterior e não toca em contrato assinado', () => {
  let d = painelDeExemplo(), a, b; const dj = d.itens.find((i) => i.nome === 'DJ');
  [d, a] = novo(d, { item: dj.id, preco: '2.000', porFora: '300' }); [d, b] = novo(d, { item: dj.id, nome: 'Outro', preco: '1.900' });
  assert.equal(efeito(d, a).diferenca, 230000 - dj.previsto);
  d = agir(d, `/fornecedores/${a.id}/escolher`, {}); assert.equal(d.itens.find((i) => i.id === dj.id).previsto, 230000);
  d = agir(d, `/fornecedores/${b.id}/escolher`, {});
  assert.deepEqual([a, b].map((x) => d.fornecedores.find((f) => f.id === x.id).situacao), ['Conversando', 'Escolhido']);
  const cartorio = d.itens.find((i) => i.contratado != null);
  assert.equal(escolher(d, { ...b, itemId: cartorio.id }).itens.find((i) => i.id === cartorio.id).contratado, cartorio.contratado);
});
test('quando alguém não vai, sai só o prato: taxa e valor fechado ficam', () => {
  let d = painelDeExemplo(), f, g; const jantar = d.itens.find((i) => i.porPessoa != null), conta = () => d.itens.find((i) => i.id === jantar.id).previsto, n = pessoasNaConta(d);
  [d, f] = novo(d, { item: jantar.id, preco: '150', porFora: '600', porPessoa: 'sim' }); [d, g] = novo(d, { item: jantar.id, preco: '10.000' });
  d = agir(d, `/fornecedores/${f.id}/escolher`, {}); assert.equal(conta(), 15000 * n + 60000); assert.equal(conta(), totalDe(f, n));
  const v = d.convites.find((c) => c.pessoas.length === 1), p = v.pessoas[0], nao = () => agir(d, `/convites/${v.id}`, { nome: v.nome, [`p_${p.id}`]: p.nome, [`r_${p.id}`]: 'NaoVai' });
  d = nao(); assert.equal(conta(), 15000 * (n - 1) + 60000);
  d = agir(d, `/fornecedores/${g.id}/escolher`, {}); assert.equal(conta(), 1000000);
});
test('sem lista, escolher por pessoa não apaga o valor da festa', () => {
  let d = { ...painelDeExemplo(), convites: [] }, f; const dj = d.itens.find((i) => i.nome === 'DJ');
  [d, f] = novo(d, { item: dj.id, preco: '20', porPessoa: 'sim' }); assert.equal(escolher(d, f).itens.find((i) => i.id === dj.id).previsto, dj.previsto);
});
test('proposta nova do escolhido muda a festa, e a escolha se desfaz', () => {
  let d = painelDeExemplo(), f; const id = d.itens.find((i) => i.nome === 'DJ').id, item = () => d.itens.find((i) => i.id === id);
  [d, f] = novo(d, { item: id, preco: '2.000', porFora: '300' }); const mudar = (rota, c) => { d = agir(d, `/fornecedores/${f.id}${rota}`, c); };
  mudar('/escolher', {}); mudar('/proposta', { preco: '2.100', porFora: '300' }); assert.equal(item().previsto, 240000);
  mudar('/situacao', { para: 'Conversando' }); assert.deepEqual([item().previsto, item().fornecedor], [240000, null]);
  mudar('/escolher', {}); mudar('/excluir', {}); assert.equal(item().fornecedor, null);
});
test('o efeito nunca diz que dá para tudo com parcela sem dinheiro ou item sem preço', () => {
  const e = { total: 1, diferenca: 0, faltaNoDia: 0 };
  assert.match(frasesDoEfeito({ ...e, furo: { mes: 'março', falta: 100 } })[1], /Mas em março faltam/); assert.match(frasesDoEfeito({ ...e, semPreco: 2 })[1], /já tem preço/); assert.match(frasesDoEfeito(e)[1], /festa inteira/);
});
test('duas pessoas na mesma pergunta: nada some', () => {
  for (const [g, n, a, fica] of [['', 'x', '', 'x'], ['Cinco', 'Seis', 'Cinco', 'Seis'], ['Cinco', 'Até 2h', '', 'Cinco\nAté 2h'], ['Cinco\nAté 2h', 'Até 2h da manhã', 'Até 2h', 'Cinco\nAté 2h da manhã'], ['Cinco', '', '', 'Cinco'], ['Cinco', '', 'Cinco', ''], ['Cinco', 'Seis', undefined, 'Seis']]) assert.equal(juntarRespostas(g, n, a), fica);
});
test('roteiro junta as prontas e as do casal, e a resposta some da contagem', () => {
  const f = { tipo: 'musica', respostas: [] }, q = roteiro(f)[0].p, faltam = semResposta(f).length;
  const g = { ...f, respostas: [{ p: q, r: 'Sim' }, { p: 'Toca samba?', r: '', minha: true }] };
  assert.equal(semResposta(g).length, faltam); assert.equal(roteiro(g).at(-1).minha, true);
  assert.equal(new Set(roteiro(g).map((x) => x.p)).size, roteiro(g).length);
});
test('procurar primeiro: sem ninguém escolhido e fora o cartório', () => {
  const d = painelDeExemplo(), l = quemProcurar(d, 13); assert.ok(l.length && !l.some((x) => x.item.nome === 'Cartório'));
  assert.equal(quemProcurar(escolher(d, { ...d.fornecedores[0] }), 13).some((x) => x.item.id === d.fornecedores[0].itemId), false);
});
test('o contato vira o jeito certo de falar', () => {
  assert.match(falarCom('(32) 99999-0000', 'oi').href, /^https:\/\/wa\.me\/5532999990000\?/); assert.match(falarCom('+55 32 99999-0000').href, /wa\.me\/5532999990000/);
  assert.equal(falarCom('Bruna @bruna.fotos, manhã').href, 'https://www.instagram.com/bruna.fotos/'); assert.equal(falarCom('instagram.com/ana_flor/?hl=pt').href, 'https://www.instagram.com/ana_flor/');
  assert.equal(falarCom('@som.da_vila').href, 'https://www.instagram.com/som.da_vila/'); assert.equal(falarCom('a@b.test').nome, 'E-mail');
  for (const x of [null, '', 'Ana do sítio', 'javascript:alert(1)']) assert.equal(falarCom(x), null, String(x));
});
test('a contagem do dia, dos meses até depois da festa', () => {
  const c = (hoje, data, m) => { const x = contagemDoDia(hoje, data, m); return [x.antes, x.grande].filter(Boolean).join(' '); };
  assert.equal(contagemDoDia('2026-12-27', null, 0), null); assert.equal(c('2026-12-27', '2028-02-26', 13), 'Faltam 13 meses'); assert.equal(c('2026-12-27', '2027-01-28', 1), 'Falta 1 mês');
  assert.equal(c('2026-12-27', '2027-01-10', 0), 'Faltam 14 dias'); assert.equal(c('2026-12-27', '2026-12-28', 0), 'É amanhã'); assert.equal(c('2026-12-27', '2026-12-27', 0), 'É hoje'); assert.equal(c('2026-12-27', '2026-12-20', 0), 'Casados');
  assert.equal(sabadosAte('2026-12-27', '2027-01-09'), 1); assert.equal(sabadosAte('2026-12-26', '2027-01-02'), 0); assert.equal(sabadosAte('2026-12-27', '2026-12-28'), 0);
});
test('o caminho vem em ordem de data e termina na festa', () => {
  const d = painelDeExemplo(), l = caminhoAte(d, situacao(d)); assert.ok(l.length > 1); assert.equal(l.at(-1).festa, true);
  assert.deepEqual(l.map((x) => x.dia), l.map((x) => x.dia).sort());
  const s = situacao(d); s.abertas.push({ item: 'Depois', valor: 100, vencimento: '2099-01-01' }); assert.ok(!caminhoAte(d, s, 50).some((x) => x.titulo.includes('Depois')));
});
test('conta vazia e festa passada não quebram a tela inicial', () => {
  const d = { ...painelDeExemplo(), itens: [], aportes: [], convites: [], presentes: [], fornecedores: [] }; d.evento = { ...d.evento, data: null };
  assert.deepEqual(caminhoAte(d, situacao(d)), []); assert.ok(agora(d, situacao(d))); assert.deepEqual(quemProcurar(d, null), []);
  d.evento.data = '2020-01-01'; assert.deepEqual(caminhoAte(d, situacao(d)), []);
});
test('escolher e desfazer não mexe no nome nem no contato escritos à mão, com e sem contrato', () => {
  for (const assinado of [false, true]) for (const contato of ['', '@bruna']) {
    let d = painelDeExemplo(), f; const id = d.itens.find((i) => i.nome === 'DJ').id, item = () => d.itens.find((i) => i.id === id), escrito = () => [item().fornecedor, item().contato];
    d = { ...d, itens: d.itens.map((i) => (i.id === id ? { ...i, fornecedor: 'Ana Fotos', contato: '(31) 98888-7777' } : i)) }; [d, f] = novo(d, { item: id, nome: 'Bruna Retratos', contato });
    if (assinado) d = agir(d, `/orcamento/${id}/contrato`, { lista: JSON.stringify([{ centavos: 1000, vence: '2099-01-01' }]) });
    const mao = ['Ana Fotos', '(31) 98888-7777'], vai = (rota, c) => { d = agir(d, `/fornecedores/${f.id}${rota}`, c); };
    vai('/escolher'); assert.deepEqual(escrito(), mao);
    assert.deepEqual([quemFaz(d, item()).nome, quemFaz(d, item()).contato], ['Bruna Retratos', contato || null], 'o telefone da Ana não aparece com o nome da Bruna');
    vai('', { nome: 'Bruna Foto', tipo: 'foto', contato: '@nova' }); assert.deepEqual(escrito(), mao); assert.equal(quemFaz(d, item()).contato, '@nova');
    vai('/situacao', { para: 'Conversando' }); assert.deepEqual([escrito(), quemFaz(d, item()).nome], [mao, 'Ana Fotos']);
    vai('/escolher'); vai('/excluir'); assert.deepEqual([escrito(), quemFaz(d, item()).nome], [mao, 'Ana Fotos']);
  }
});
test('ficha sem contato usa o do item só quando o nome é o mesmo ou está vazio', () => {
  let d = painelDeExemplo(), f; const id = d.itens.find((i) => i.nome === 'DJ').id; [d, f] = novo(d, { item: id }); d = agir(d, `/fornecedores/${f.id}/escolher`);
  const contato = (fornecedor) => quemFaz(d, { ...d.itens.find((i) => i.id === id), fornecedor, contato: '32 9999-0000' }).contato;
  assert.deepEqual([contato(null), contato('Som da Vila'), contato('Outro')], ['32 9999-0000', '32 9999-0000', null]);
});
test('quem vai fazer é um só em todas as telas: o escolhido ou, sem ele, o nome escrito no item', () => {
  let d = painelDeExemplo(), f; const id = d.itens.find((i) => i.nome === 'DJ').id, item = () => d.itens.find((i) => i.id === id), escrito = (nome) => { d = { ...d, itens: d.itens.map((i) => (i.id === id ? { ...i, fornecedor: nome } : i)) }; };
  assert.equal(quemFaz(d, item()), null); escrito('Beto'); assert.equal(quemFaz(d, item()).nome, 'Beto'); assert.ok(!quemProcurar(d, 13).some((x) => x.item.id === id));
  [d, f] = novo(d, { item: id }); d = agir(d, `/fornecedores/${f.id}/escolher`); escrito('Nome antigo');
  assert.deepEqual([quemFaz(d, item()).nome, quemFaz(d, item()).escolhido.id], ['Som da Vila', f.id]);
});
test('quem já tem contrato não é mandado registrar de novo', () => {
  let d = painelDeExemplo(), f; const id = d.itens.find((i) => i.nome === 'DJ').id; [d, f] = novo(d, { item: id }); assert.match(recadoDaEscolha(d, f), /registrem o pagamento/);
  d = agir(d, `/orcamento/${id}/contrato`, { lista: JSON.stringify([{ centavos: 1000, vence: '2099-01-01' }]) }); assert.doesNotMatch(recadoDaEscolha(d, f), /registrem/);
});
test('um valor que não dá para ler vai ao servidor, em vez de sumir como se nada tivesse mudado', () => {
  const f = { preco: null, porFora: 0 };
  for (const preco of ['5 mil', '4500.00', '4,500']) assert.deepEqual(mudouNaProposta(propostaDe(f), { preco, porFora: '' }), { preco, de_preco: '', de_porFora: '0' });
  assert.deepEqual(mudouNaProposta(propostaDe(f), { preco: '', porFora: '' }), { de_preco: '', de_porFora: '0' });
  assert.deepEqual(mudouNaProposta(propostaDe({ preco: 300000, porFora: 5000 }), { preco: '3.000,00', porFora: '' }), { de_preco: '3.000', porFora: '0', de_porFora: '50' });
  assert.deepEqual(mudouNaProposta(propostaDe({ preco: 300000, porFora: 0 }), { preco: '', porFora: 'uns 50' }), { preco: '', de_preco: '3.000', porFora: 'uns 50', de_porFora: '0' });
});
