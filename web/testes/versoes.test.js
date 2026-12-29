import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { agirNoExemplo } from '../src/lib/agir-no-exemplo.js';
import { comoBuffet, linkIncerto, mudarLink, resumoDoBuffet } from '../src/lib/buffet.js';
import { mesasNoExemplo, painelDeExemplo } from '../src/lib/painel-exemplo.js';
import { folhasDe, linhasDe, porFolha, tamanhoDe } from '../src/lib/plaquinhas.js';
import { planos } from '../src/lib/planos.js';
import { aoTrocar, comVersao, confirmados, desenhoDe, maximoDeVersoes, nomeDoSalao, numeroEsperado } from '../src/lib/versoes.js';

const pessoas = (d) => d.convites.flatMap((c) => c.pessoas), sentadas = (d) => pessoas(d).filter((p) => p.mesaId);
const comUma = () => agirNoExemplo(painelDeExemplo(), '/versoes', { id: 'v', nome: 'Se chover' });
/** Uma mudança no salão da versão, como a tela Mesas faz. */
const naVersao = (d, caminho, campos) => { const v = d.versoes.find((x) => x.id === 'v'); return agirNoExemplo(d, '/versoes/v', { numero: v.numero, desenho: JSON.stringify(desenhoDe(mesasNoExemplo(comVersao(d, v), caminho, campos))) }); };

test('a versão nasce igual à que vale, e mexer nela não muda nada para o convidado', () => {
  const d = comUma(), v = d.versoes[0]; assert.deepEqual(desenhoDe(comVersao(d, v)), desenhoDe(d));
  const mesa = d.salao.find((p) => p.lugares), alguem = sentadas(d)[0];
  let x = naVersao(d, `/salao/${mesa.id}`, { x: 9, nome: 'Tenda' }); x = naVersao(x, '/lugares', { [`l_${alguem.id}`]: '' });
  assert.deepEqual([x.salao, x.convites, x.versoes[0].numero], [d.salao, d.convites, 3]);
  assert.equal(x.versoes[0].pecas.find((p) => p.id === mesa.id).nome, 'Tenda'); assert.equal(x.versoes[0].lugares[alguem.id], undefined);
  assert.throws(() => agirNoExemplo(x, '/versoes/v', { numero: 1, desenho: '{}' }), { codigo: 'versao' });
});
test('usar troca as duas de lugar, e usar de novo volta ao que era', () => {
  const d = comUma(), alguem = sentadas(d)[0], x = naVersao(d, '/lugares', { [`l_${alguem.id}`]: '' });
  const y = agirNoExemplo(x, '/versoes/v/usar', { numero: 2 });
  assert.equal(sentadas(y).length, sentadas(d).length - 1); assert.deepEqual([nomeDoSalao(y.evento), y.versoes[0].nome, y.versoes.length], ['Se chover', 'Salão de antes', 1]);
  assert.throws(() => agirNoExemplo(y, '/versoes/v/usar', { numero: 2 }), { codigo: 'versao' });
  assert.deepEqual(desenhoDe(agirNoExemplo(y, '/versoes/v/usar', { numero: 3 })), desenhoDe(d));
});
test('antes de trocar, a tela conta quem já confirmou e perde o lugar ou muda de mesa', () => {
  const d = comUma(), [a, b] = sentadas(d).filter((p) => p.resposta === 'Vai'), livre = sentadas(d).find((p) => p.resposta === 'Pendente');
  assert.deepEqual(aoTrocar(d, d.versoes[0]), { semLugar: [], mudam: [], mudamDeCadeira: [] });
  const outra = { id: 'z', tipo: 'Redonda', nome: 'Mesa nova', lugares: 4, x: 0, y: 0, giro: 0 }, v = { ...d.versoes[0], pecas: [...d.versoes[0].pecas, outra], lugares: { ...d.versoes[0].lugares, [b.id]: 'z:0', [livre?.id]: undefined } }; delete v.lugares[a.id];
  assert.deepEqual(aoTrocar(d, v), { semLugar: [a.nome], mudam: [b.nome], mudamDeCadeira: [] });
  const [mesa] = d.versoes[0].lugares[b.id].split(':'), livres = [...Array(d.salao.find((p) => p.id === mesa).lugares).keys()].map((k) => `${mesa}:${k}`), outro = Object.fromEntries(Object.entries(d.versoes[0].lugares).filter(([, l]) => !livres.includes(l) || l === d.versoes[0].lugares[b.id]));
  outro[b.id] = livres.find((l) => l !== d.versoes[0].lugares[b.id]); assert.deepEqual(aoTrocar(d, { ...d.versoes[0], lugares: outro }).mudamDeCadeira, [b.nome]);
});
test('quem avisou que não vai não volta para a cadeira na outra versão', () => {
  const d = comUma(), alguem = sentadas(d)[0], x = { ...d, convites: d.convites.map((c) => ({ ...c, pessoas: c.pessoas.map((p) => (p.id === alguem.id ? { ...p, resposta: 'NaoVai', mesaId: null, cadeira: null } : p)) })) };
  assert.equal(pessoas(comVersao(x, x.versoes[0])).find((p) => p.id === alguem.id).mesaId, null);
});
test('uma tela parada não apaga nem renomeia o salão que a troca guardou no mesmo lugar', () => {
  const y = agirNoExemplo(comUma(), '/versoes/v/usar', { numero: 1 });
  for (const [caminho, c] of [['/versoes/v/excluir', {}], ['/versoes/v', { nome: 'X' }]]) assert.throws(() => agirNoExemplo(y, caminho, { ...c, numero: 1 }), { codigo: 'versao' });
  assert.equal(agirNoExemplo(y, '/versoes/v/excluir', { numero: 2 }).versoes.length, 0);
});
test('o retrato de quem confirmou só leva quem vai e tem cadeira', () => {
  const p = (id, resposta, mesaId, cadeira) => ({ id, resposta, mesaId, cadeira });
  assert.equal(confirmados({ convites: [{ pessoas: [p('b', 'Vai', 'm', 2), p('a', 'Vai', 'm', 0), p('c', 'Pendente', 'm', 1), p('d', 'Vai', null, null)] }] }), 'a=m:0;b=m:2');
});
test('o limite de versões é o mesmo do servidor', () => {
  const cs = readFileSync(new URL('../../src/Plataforma.Web/Rotas/RotasDasVersoes.cs', import.meta.url), 'utf8'); assert.equal(Number(/int Maximo = (\d+)/.exec(cs)[1]), maximoDeVersoes);
  let d = painelDeExemplo(); for (let i = 0; i < maximoDeVersoes; i++) d = agirNoExemplo(d, '/versoes', { nome: `V${i}` }); assert.throws(() => agirNoExemplo(d, '/versoes', { nome: 'x' }), { codigo: 'muitasversoes' });
  assert.equal(agirNoExemplo(d, '/salao/nome', { nome: 'No jardim', antes: '' }).evento.nomeDoSalao, 'No jardim');
  assert.throws(() => agirNoExemplo(d, '/salao/nome', { nome: '  ', antes: '' }), { codigo: 'texto' }); assert.throws(() => agirNoExemplo(d, '/salao/nome', { nome: 'X', antes: 'Outro' }), { codigo: 'versao' });
});
test('o buffet vê mesa, nome e comida, e nada além disso', () => {
  const d = painelDeExemplo(), b = comoBuffet(d), r = resumoDoBuffet(b);
  assert.deepEqual(Object.keys(b), ['hoje', 'nome', 'data', 'hora', 'local', 'mesas', 'semMesa']);
  for (const p of [...b.mesas.flatMap((m) => m.pessoas), ...b.semMesa]) assert.deepEqual(Object.keys(p), ['nome', 'restricao', 'confirmada']);
  assert.equal(r.vem + r.faltam, pessoas(d).filter((p) => p.resposta !== 'NaoVai').length); assert.deepEqual(r.comRestricao.map((p) => p.nome).sort(), ['Bia', 'Tia Lúcia']);
  assert.equal(agirNoExemplo(agirNoExemplo(d, '/buffet', { link: 'sim' }), '/buffet', { link: 'nao' }).buffet, null);
});
test('sem ler como ficou, a janela do buffet não confirma nem oferece o link de antes', async () => {
  const d = { buffet: 'velho' }, novo = { buffet: 'novo' }, pedidos = [];
  for (const como of ['sim', 'novo', 'nao']) {
    const r = await mudarLink(novo, async (...x) => { pedidos.push(x); return novo; }, como); assert.equal(r.certo, true); assert.doesNotMatch(r.recado, /Recarreguem/);
  }
  assert.equal(linkIncerto(novo), false); assert.deepEqual(pedidos[1], ['/buffet', { link: 'novo' }, { manter: true, recado: '' }]);
  for (const como of ['sim', 'novo', 'nao']) { const x = { ...d }, r = await mudarLink(x, async () => undefined, como); assert.equal(r.certo, false); assert.match(r.recado, /Recarreguem a página/); assert.doesNotMatch(r.recado, /pronto/); assert.equal(linkIncerto(x), true); }
  const y = { ...d }; await assert.rejects(mudarLink(y, async () => { throw new Error('plano'); }, 'novo')); assert.equal(linkIncerto(y), false);
});
test('toques em fila seguem o que esta tela mudou, e param se a outra pessoa mexeu no meio', () => {
  assert.equal(numeroEsperado(4, new Set()), 4); assert.equal(numeroEsperado(4, new Set([4, 5])), 6);
  assert.equal(numeroEsperado(4, new Set([4, 6])), 5);   // o 5 virou 6 pela mão da outra pessoa: o esperado não bate e nada é gravado
});
test('o exemplo recusa e apaga o mesmo que o servidor', () => {
  const d = painelDeExemplo(), soPista = { ...d, salao: d.salao.filter((p) => !p.lugares) };
  assert.throws(() => agirNoExemplo(soPista, '/versoes', { nome: 'x' }), { codigo: 'semsalao' });
  assert.equal(agirNoExemplo({ ...comUma(), salao: [] }, '/versoes/v/usar', { numero: 1 }).versoes.length, 0);
  const ha = (dias) => ({ ...d, evento: { ...d.evento, data: new Date(Date.parse(d.hoje) - dias * 864e5).toISOString().slice(0, 10) } });
  assert.equal(agirNoExemplo(ha(7), '/buffet', { link: 'sim' }).buffet, 'exemplo'); assert.throws(() => agirNoExemplo(ha(8), '/buffet', { link: 'sim' }), { codigo: 'buffetfim' });
  assert.throws(() => agirNoExemplo({ ...d, evento: { ...d.evento, data: null } }, '/buffet', { link: 'sim' }), { codigo: 'buffetsemdata' });
});
test('quem avisou que não vai não conta como alguém sem mesa', () => {
  const d = painelDeExemplo(), solto = { id: 's', nome: 'Solto', resposta: 'NaoVai', mesaId: null, cadeira: null }, antes = folhasDe(d, 'cartoes', true).fora;
  assert.equal(folhasDe({ ...d, convites: [...d.convites, { pessoas: [solto] }] }, 'cartoes', true).fora, antes);
});
test('as folhas levam todo mundo que tem mesa, uma vez só, e contam quem ficou de fora', () => {
  const d = painelDeExemplo(), mesas = d.salao.filter((p) => p.lugares), nomes = (qual, todos) => folhasDe(d, qual, todos).folhas.flat();
  assert.equal(nomes('placas').length, mesas.length);
  for (const qual of ['cartoes', 'lista']) {
    const { folhas, fora } = folhasDe(d, qual, true); assert.ok(folhas.every((f) => f.length <= porFolha[qual]));
    assert.equal(new Set(folhas.flat().map((p) => p.id)).size, sentadas(d).length); assert.equal(fora, pessoas(d).length - sentadas(d).length);
    assert.ok(nomes(qual, false).every((p) => pessoas(d).find((x) => x.id === p.id).resposta === 'Vai'));
  }
  const l = nomes('lista', true).map((p) => p.nome); assert.deepEqual(l, [...l].sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })));
  assert.deepEqual(folhasDe({ ...d, salao: [] }, 'placas'), { folhas: [], fora: 0 });
});
test('na lista da entrada, nome e mesa compridos ganham mais linhas e a folha não transborda', () => {
  assert.deepEqual([['Bia', 'Mesa 1'], ['Maria Aparecida dos Santos', 'Amigos da faculdade do Davi'], ['Maria Fernanda de Vasconcelos Albuquerque', 'Mesa 1']].map(([nome, mesa]) => linhasDe({ nome, mesa })), [1, 2, 3]);
  const d = painelDeExemplo(), mesa = { id: 'm', tipo: 'Redonda', lugares: 20, nome: 'Amigos da faculdade do Davi', x: 0, y: 0 }, salao = Array.from({ length: 5 }, (_, k) => ({ ...mesa, id: `m${k}` }));
  const gente = Array.from({ length: 100 }, (_, k) => ({ id: `p${k}`, nome: `Pessoa de nome comprido ${k}`, resposta: 'Vai', mesaId: `m${Math.floor(k / 20)}`, cadeira: k % 20 }));
  const { folhas } = folhasDe({ ...d, salao, convites: [{ pessoas: gente }] }, 'lista'); assert.deepEqual(folhas.map((f) => f.length), [30, 30, 30, 10]);
});
test('nome comprido sai em letra menor', () => {
  assert.deepEqual(['Mesa 12', 'Mesa da família', 'Mesa dos amigos da faculdade', 'Constantinopolitana'].map((x) => tamanhoDe(x, [9, 20])), ['grande', 'medio', 'pequeno', 'pequeno']);
});
test('os cartões dos planos falam de cada item no plano certo', () => {
  const tem = (id) => planos.find((p) => p.id === id).tem.join(' ');
  assert.match(tem('Cerimonia'), /12 fotos/); assert.doesNotMatch(tem('Cerimonia'), /buffet|versão|Plaquinhas/); assert.doesNotMatch(tem('Gratis'), /12 fotos|buffet|Plaquinhas/);
  for (const x of [/12 fotos/, /versão do salão/, /buffet/, /Plaquinhas/]) assert.match(tem('FestaCompleta'), x);
});
