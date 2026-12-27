import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cabe, cabeNoSalao, cadeiras, encaixar, encosta, medidas, montar, ocupacao, passoNaTela, SALAO, sentarTodos, temLugares } from '../src/lib/salao.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';

const comId = (pecas) => pecas.map((p, i) => ({ ...p, id: `m${i}` }));
const mesa = (id, lugares, x = 0, y = 0, tipo = 'Redonda', giro = 0) => ({ id, tipo, nome: id, lugares, x, y, giro });
const convite = (id, ...pessoas) => ({ id, pessoas: pessoas.map((p, i) => ({ id: `${id}${i}`, resposta: 'Pendente', mesaId: null, cadeira: null, ...p })) });
const semBater = (pecas, aviso) => pecas.forEach((a, i) => { assert.ok(cabeNoSalao(a), `${aviso}: ${a.nome} saiu do salão`); pecas.slice(i + 1).forEach((b) => assert.ok(!encosta(a, b, 0.05), `${aviso}: ${a.nome} encosta em ${b.nome}`)); });

test('de 1 a 300 pessoas: há lugar para todas, nada se encosta e nada sai do salão', () => {
  for (let n = 1; n <= 300; n++) {
    const pecas = montar(n), mesas = pecas.filter(temLugares);
    assert.ok(mesas.reduce((s, m) => s + m.lugares, 0) >= n, `${n}: faltou lugar`);
    assert.ok(pecas.length <= 80 && mesas.every((m) => m.lugares <= 12));
    assert.deepEqual(pecas.slice(0, 4).map((p) => p.tipo), ['Pista', 'Palco', 'Bolo', 'Bar']);
    semBater(pecas, `${n} pessoas`);
  }
});
test('300 pessoas cabem em 38 mesas de 8', () => assert.equal(montar(300).filter(temLugares).length, 38));
test('outras quantidades por mesa também cabem', () => {
  for (const porMesa of [1, 2, 4, 6, 10, 12, 20]) for (const n of [1, 37, 120, 300]) {
    const pecas = montar(n, porMesa);
    assert.ok(pecas.reduce((s, m) => s + m.lugares, 0) >= n, `${n} de ${porMesa} em ${porMesa}`);
    semBater(pecas, `${n} de ${porMesa} em ${porMesa}`);
  }
});
test('as peças saem no formato que o servidor recebe', () => {
  for (const p of montar(300)) {
    assert.deepEqual(Object.keys(p).sort(), ['giro', 'lugares', 'nome', 'tipo', 'x', 'y']);
    assert.ok(Number.isInteger(p.giro) && p.giro >= 0 && p.giro < 360);
    assert.ok([p.x, p.y].every((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6));
  }
});
test('cada cadeira olha para a mesa, não encosta na vizinha e fica dentro da área da peça', () => {
  for (const tipo of ['Redonda', 'Retangular']) for (let n = 1; n <= 20; n++) for (const giro of [0, 37, 270]) {
    const m = mesa('a', n, 3, -2, tipo, giro), todas = cadeiras(m), { raio, l, p } = medidas(m);
    assert.equal(todas.length, n);
    todas.forEach((c, i) => {
      assert.equal(c.cadeira, i);
      const g = (c.giro * Math.PI) / 180, frente = [Math.sin(g), -Math.cos(g)];
      assert.ok(Math.hypot(c.x - m.x, c.y - m.y) <= (raio ?? Math.hypot(l, p)));
      if (tipo === 'Redonda') assert.ok(frente[0] * (m.x - c.x) + frente[1] * (m.y - c.y) > 0.99 * Math.hypot(m.x - c.x, m.y - c.y));
      todas.slice(i + 1).forEach((o) => assert.ok(Math.hypot(c.x - o.x, c.y - o.y) > 0.5, `${tipo} de ${n}`));
    });
  }
  assert.deepEqual(cadeiras({ tipo: 'Pista', lugares: 0, x: 0, y: 0, giro: 0 }), []);
});
test('peças retas giradas: encosta de verdade, não pela caixa em volta', () => {
  const a = mesa('a', 12, 0, 0, 'Retangular', 45);
  assert.ok(encosta(a, mesa('b', 12, 1, 1, 'Retangular', 45)));
  assert.ok(!encosta(a, mesa('c', 12, 2.2, -2.2, 'Retangular', 45)));
  assert.ok(encosta(a, mesa('d', 8, 1.2, 1.2)) && !encosta(a, mesa('e', 8, 2, -2)));
});
test('arrastar encaixa de 25 em 25 cm, para no limite e não sobe em outra peça', () => {
  const a = mesa('a', 8), b = mesa('b', 8, 5, 5);
  assert.deepEqual(encaixar(a, 1.1, -2.4, [a, b]), { x: 1, y: -2.5 });
  const fora = encaixar(a, 99, 99, [a, b]);
  assert.ok(cabeNoSalao({ ...a, ...fora }) && fora.x > SALAO.x - 2);
  const perto = encaixar(a, 5, 5.2, [a, b]);
  assert.ok(!encosta({ ...a, ...perto }, b) && Math.hypot(perto.x - 5, perto.y - 5) < 3.2);
});
test('as quatro direções da tela valem com a planta normal e com ela deitada no celular', () => {
  const passo = (...a) => passoNaTela(...a).map((v) => Math.round(v) + 0);
  assert.deepEqual([[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => passo(x, y)), [[1, 0], [-1, 0], [0, 1], [0, -1]]);
  // Deitada: o palco (y negativo) fica à direita e o bar (x negativo) fica no alto.
  assert.deepEqual([[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => passo(x, y, Math.PI / 2)), [[0, -1], [0, 1], [1, 0], [-1, 0]]);
});
test('ocupação: vai é confirmada, pendente é reservada, quem não vai solta a cadeira', () => {
  const c = convite('c', { resposta: 'Vai', mesaId: 'a', cadeira: 0 }, { mesaId: 'a', cadeira: 1 }, { resposta: 'NaoVai', mesaId: 'a', cadeira: 2 }, { mesaId: 'sumiu', cadeira: 0 }, { mesaId: 'a', cadeira: 9 });
  assert.deepEqual([...ocupacao([c], [mesa('a', 8)])].map(([k, v]) => [k, v.estado, v.pessoa.id]), [['a:0', 'confirmada', 'c0'], ['a:1', 'reservada', 'c1']]);
});
test('sentar todos: convite junto, lado a lado, sem mexer em quem já tem lugar', () => {
  const pecas = [mesa('a', 4), mesa('b', 6)];
  const lista = [convite('x', { mesaId: 'a', cadeira: 1 }), convite('y', {}, {}, {}), convite('z', {}, { resposta: 'NaoVai' }), convite('w', { mesaId: 'b', cadeira: 5 }, {})];
  const r = sentarTodos(lista, pecas);
  assert.deepEqual(Object.keys(r).sort(), ['w1', 'y0', 'y1', 'y2', 'z0']);
  assert.deepEqual([r.y0, r.y1, r.y2], ['a:2', 'a:3', 'a:0']);
  assert.ok(['b:4', 'b:0'].includes(r.w1), r.w1);
  assert.equal(new Set(Object.values(r)).size, 5);
});
test('sentar todos: grupo maior que a mesa se divide e, sem cadeira, sobra gente em vez de repetir lugar', () => {
  const r = sentarTodos([convite('x', {}, {}, {}, {}, {})], [mesa('a', 2), mesa('b', 2)]);
  assert.equal(new Set(Object.values(r)).size, 4);
  assert.deepEqual(sentarTodos([convite('x', {})], []), {});
});
test('exemplo: as 90 pessoas ficam em mesas inteiras, nenhum convite separado', () => {
  const { convites } = painelDeExemplo(), r = sentarTodos(convites, comId(montar(90)));
  assert.equal(new Set(Object.values(r)).size, 90);
  for (const c of convites) assert.equal(new Set(c.pessoas.map((p) => r[p.id].split(':')[0])).size, 1);
});
test('salão grande: um toque acha o lugar livre em outro canto, e quem arrastou fica perto de onde soltou', () => {
  const pecas = montar(250).map((p, n) => ({ id: `m${n}`, giro: 0, ...p })), nova = { id: 'nova', tipo: 'Redonda', lugares: 8, giro: 0, x: 0, y: 6 };
  assert.equal(cabe({ ...nova, ...encaixar(nova, 0, 6, pecas) }, pecas), false);
  assert.equal(cabe({ ...nova, ...encaixar(nova, 0, 6, pecas, true) }, pecas), true);
});
