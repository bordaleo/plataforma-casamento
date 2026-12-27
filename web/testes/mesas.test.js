import assert from 'node:assert/strict';
import test from 'node:test';
import { cabimento, criarFila, emPartes, escolhidos, girar, lerSalao, maisLugares, mudarPeca, ondeSentar, sentarNaMesa, sentarQuemFalta, voltarPeca } from '../src/lib/mesas.js';
import { mesasNoExemplo } from '../src/lib/painel-exemplo.js';
import { cabe } from '../src/lib/salao.js';

const mesa = (id, lugares, x = 0, y = 0) => ({ id, tipo: 'Redonda', nome: `Mesa ${id}`, lugares, x, y, giro: 0 });
const convite = (id, ...lugares) => ({ id, nome: id, pessoas: lugares.map((l, i) => ({ id: `${id}${i}`, nome: `${id}${i}`, resposta: l === 'nao' ? 'NaoVai' : 'Pendente', mesaId: l && l !== 'nao' ? l.split(':')[0] : null, cadeira: l && l !== 'nao' ? Number(l.split(':')[1]) : null })) });
const salao = (pecas, ...convites) => ({ salao: pecas, convites });

/** Um servidor de mentira que demora. Sem `mostra`, a tela nunca recebe o resultado. */
function servidor(d, mostra) {
  const fila = criarFila(), s = { d, erros: 0, envios: 0 }; fila.ver(d);
  const fazer = async (caminho, campos) => { s.envios++; await new Promise((r) => setTimeout(r, 5)); try { s.d = mesasNoExemplo(s.d, caminho, campos); } catch { s.erros++; return false; } if (mostra) setTimeout(() => fila.ver(s.d), 3); return true; };
  s.mudar = (id, muda) => fila.naVez(async () => { const r = mudarPeca(fila.salao(), id, muda); return !!r?.campos && fila.mandar(fazer, `/salao/${id}`, r.campos); });
  s.sentar = (ids, mesaId) => fila.naVez(async () => { const x = fila.salao(), r = sentarNaMesa(x, ids, mesaId); return !!r?.lugares && fila.mandar(fazer, '/lugares', emPartes(r.lugares, Object.fromEntries(ids.map((id) => [id, x.cadeiraDe(id)])))[0]); });
  return s;
}

for (const mostra of [true, false]) {
  const atraso = mostra ? '' : ', mesmo com a tela atrasada';
  test(`toques seguidos em "+", "−" e "Girar" somam${atraso}`, async () => {
    const s = servidor(salao([mesa('1', 8), mesa('2', 8, 3, 0)]), mostra);
    await Promise.all([s.mudar('1', maisLugares(1)), s.mudar('1', maisLugares(1)), s.mudar('1', girar), s.mudar('1', maisLugares(1)), s.mudar('1', girar), s.mudar('1', maisLugares(-1))]);
    const m = s.d.salao[0]; assert.deepEqual([m.lugares, m.giro], [10, 90]);
    assert.ok(cabe(m, s.d.salao), 'a mesa não pode ficar sobre a vizinha');
  });
  test(`sentar duas pessoas em toques seguidos não põe uma na cadeira da outra${atraso}`, async () => {
    const s = servidor(salao([mesa('1', 4)], convite('a', ''), convite('b', '')), mostra);
    assert.deepEqual(await Promise.all([s.sentar(['a0'], '1'), s.sentar(['b0'], '1'), s.sentar(['b0'], '1')]), [true, true, false]);
    assert.deepEqual([s.erros, s.envios, s.d.convites.every((c) => c.pessoas[0].mesaId === '1')], [0, 2, true]);
  });
}
test('um envio que falha não trava a fila', async () => {
  const fila = criarFila(), cai = fila.naVez(async () => { throw new Error('caiu'); });
  await assert.rejects(cai); assert.equal(await fila.naVez(() => 'foi'), 'foi');
});
test('mais e menos param no limite e em quem já está sentado', () => {
  const s = lerSalao(salao([mesa('1', 20), mesa('2', 2, 6, 6), mesa('3', 1, -6, 6)], convite('a', '2:0', '2:1')));
  assert.deepEqual([maisLugares(1)(s.peca('1'), s), maisLugares(-1)(s.peca('2'), s), maisLugares(-1)(s.peca('3'), s)], [null, null, null]);
  assert.deepEqual(maisLugares(-1)(s.peca('1'), s), { lugares: 19 });
});
test('a mesa que não cabe não vai para cima da vizinha', () => {
  // Um salão tomado de mesas grandes: não sobra canto para a pequena crescer.
  const cheio = []; for (let x = -11.5; x <= 11.5; x += 4.6) for (let y = -7.7; y <= 7.7; y += 5.1) cheio.push(mesa(`${x},${y}`, 20, x, y));
  const r = mudarPeca(lerSalao(salao([...cheio, mesa('p', 1, -9.2, -5.15)])), 'p', () => ({ lugares: 20 }));
  assert.ok(r.m && !r.campos);
});
test('girar, "+" e "−" não trazem de volta a mesa que o outro moveu', () => {
  const tela = salao([mesa('1', 8), mesa('2', 8, 6, 0)]), noServidor = mesasNoExemplo(tela, '/salao/1', { x: -5, y: 3 });   // esta tela ainda não sabe
  for (const muda of [girar, maisLugares(1), maisLugares(-1)]) { const m = mesasNoExemplo(noServidor, '/salao/1', mudarPeca(lerSalao(tela), '1', muda).campos).salao[0]; assert.deepEqual([m.x, m.y], [-5, 3]); }
  const apertada = salao([mesa('1', 8), mesa('2', 8, 2.6, 0)]), r = mudarPeca(lerSalao(apertada), '1', maisLugares(12)); assert.ok(r.campos.x != null && cabe({ ...apertada.salao[0], ...r.campos }, apertada.salao), 'se não cabe onde está, o lugar novo vai junto');
});
test('depois de tirar uma mesa, sentar todos já conta sem ela', async () => {
  const fila = criarFila(); fila.ver(salao([mesa('1', 2), mesa('2', 2, 6, 0)], convite('a', '1:0', '1:1')));
  await fila.naVez(() => fila.mandar(async () => true, '/salao/1/excluir', undefined));
  const r = await fila.naVez(() => sentarQuemFalta(fila.salao())); assert.equal(r.n, 2); assert.ok(Object.values(r.lugares).every((l) => l.startsWith('2:')));
});
test('só pede uma mesa com ✓ quando alguma tem', () => {
  const s = (...l) => lerSalao(salao([mesa('1', 2), mesa('2', 2, 6, 0)], ...l));
  assert.match(ondeSentar(s(convite('a', '', '')), ['a0', 'a1']), /com ✓: nela cabem os 2/); assert.match(ondeSentar(s(convite('a', '')), ['a0']), /com ✓: nela tem lugar/);
  assert.match(ondeSentar(s(convite('a', '', ''), convite('b', '1:0'), convite('c', '2:0')), ['a0', 'a1']), /^Nenhuma mesa tem lugar para os 2 juntos/);
  assert.match(ondeSentar(s(convite('a', ''), convite('b', '1:0', '1:1', '2:0', '2:1')), ['a0']), /^Não há cadeira livre/);
});
test('desfazer a mesa só vale enquanto ela está como ficou', () => {
  const d = salao([mesa('1', 8, 0.13, 0.07), mesa('2', 8, 6, 0)]), r = mudarPeca(lerSalao(d), '1', maisLugares(1)), depois = mesasNoExemplo(d, '/salao/1', r.campos);
  assert.deepEqual(mudarPeca(lerSalao(depois), '1', voltarPeca(r.campos, r.antes)).campos, { lugares: 8 });
  assert.equal(mudarPeca(lerSalao(mesasNoExemplo(depois, '/salao/1', { lugares: 12 })), '1', voltarPeca(r.campos, r.antes)), null);
});
test('sentar todos só diz "cada família junta" quando é verdade', () => {
  const junta = 'Todos sentados, cada família junta.', diz = (...x) => sentarQuemFalta(lerSalao(salao(...x))).recado;
  assert.equal(diz([mesa('1', 4), mesa('2', 4)], convite('a', '', ''), convite('b', '')), junta);
  // Um já estava sentado e o outro só coube em outra mesa.
  assert.equal(diz([mesa('1', 1), mesa('2', 4)], convite('a', '1:0', '')), 'Todos sentados. Uma família está em mais de uma mesa.');
  // Já estavam divididas antes do toque.
  assert.equal(diz([mesa('1', 4), mesa('2', 4)], convite('a', '1:0', '2:0'), convite('c', '1:1', '2:1'), convite('b', '')), 'Todos sentados. 2 famílias estão em mais de uma mesa.');
  assert.equal(diz([mesa('1', 4)], convite('a', '1:0', 'nao'), convite('b', '')), junta);
  assert.equal(diz([mesa('1', 1)], convite('a', '', '', '')), '1 sentou. Faltam 2 cadeiras: ponham mais uma mesa.');
});
test('sentar todos e desfazer com 1.500 pessoas cabem no limite de campos do servidor', () => {
  const lugares = Object.fromEntries(Array.from({ length: 1500 }, (_, i) => [`p${i}`, ''])), de = Object.fromEntries(Object.keys(lugares).map((id) => [id, 'm:1']));
  const partes = emPartes(lugares, de);
  assert.ok(partes.every((p) => Object.keys(p).length + 2 <= 1024));   // o código de segurança e o emPe vão junto
  assert.equal(partes.flatMap((p) => Object.keys(p)).filter((k) => k.startsWith('l_')).length, 1500);
  assert.ok(partes.every((p) => Object.keys(p).every((k) => !k.startsWith('l_') || `de_${k.slice(2)}` in p)));
});
test('com uma família escolhida, cada mesa diz se cabem todos, parte ou ninguém', () => {
  const s = lerSalao(salao([mesa('1', 4), mesa('2', 2), mesa('3', 1), mesa('4', 5)], convite('f', '', '', ''), convite('x', '2:0', '3:0'), convite('g', '4:0', '4:1', '4:2')));
  const cabem = (ids) => ['1', '2', '3', '4'].map((m) => cabimento(s, ids, m)?.cabem);
  assert.deepEqual(cabem(['f0', 'f1', 'f2']), ['todos', 'parte', 'cheia', 'parte']);
  assert.deepEqual(cabem(['f0']), ['todos', 'todos', 'cheia', 'todos']);
  assert.deepEqual(cabem(['g0', 'g1', 'g2']), ['todos', 'parte', 'cheia', undefined]);
  assert.deepEqual(['2', '4'].map((m) => cabimento(s, ['f0', 'f1', 'f2'], m).texto), ['Cabe só 1 dos 3', 'Cabem só 2 dos 3']);
});
test('quem saiu da lista ou não vai deixa de estar escolhido', () => {
  const { pessoas } = lerSalao(salao([], convite('a', '', 'nao')));
  assert.deepEqual(escolhidos(['a0', 'a1', 'sumiu'], pessoas), ['a0']);
  assert.equal(escolhidos(['sumiu'], pessoas), null); assert.equal(escolhidos(null, pessoas), null);
});
