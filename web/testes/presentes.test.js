import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { catalogo, outrasFotos } from '../src/lib/catalogo.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';
import { LIVRE, cabeEm, campos, comoPresente, comparar, daFesta, dicas, divisaoBoa, gostos, mesmoProduto, montarLista, motivoDaParada, paraALista, parada, parecidoCom, parteDe } from '../src/lib/presentes.js';

test('todo item do catálogo tem foto e custa o que custa na loja', () => {
  for (const c of catalogo) {
    assert.ok(existsSync(`public/presentes/${c.id}.webp`), `sem foto: ${c.id}`);
    const p = comoPresente(c), total = p.valor * p.partes;
    if (c.loja) assert.ok(total >= c.loja[0] && total <= c.loja[1], `${c.id}: ${total}`);
  }
  for (const f of outrasFotos) assert.ok(existsSync(`public/presentes/${f}.webp`), f);
  for (const g of gostos) assert.ok(existsSync(`public/presentes/${g.foto}.webp`), g.foto);
  assert.equal(new Set(catalogo.map((c) => c.id)).size, catalogo.length);
});
test('o nome escrito acha a foto certa', () => {
  const acha = (n) => parecidoCom(n)?.id;
  assert.equal(acha('Panela'), 'panelas');
  assert.equal(acha('Panela de pressão 6 L'), 'panela-pressao');
  assert.equal(acha('Máquina de lavar'), 'lavadora');
  assert.equal(acha('Copos'), 'tacas');
  assert.equal(acha('Ventilador'), undefined);
});
test('o preço de loja só entra sozinho quando é o mesmo produto', () => {
  const vale = (n) => mesmoProduto(n, parecidoCom(n));
  for (const n of ['Sofá', 'jogo de panelas', 'Jogo de panela', 'Air fryer', 'TV', 'Micro-ondas']) assert.ok(vale(n), n);
  for (const n of ['Capa de sofá', 'Panela de arroz', 'Frigideira', 'Garrafa de vinho', 'Cooktop', 'Lava e seca', 'Toalha de mesa', 'Ventilador']) assert.ok(!vale(n), n);
});
test('a lista sugerida cobre os convites sem mudar o total de cada presente', () => {
  for (const g of [['casa'], ['pronta'], ['viagem']]) {
    const antes = new Map(catalogo.map((c) => [c.nome, comoPresente(c)])), l = montarLista(g, { convites: 48 });
    assert.ok(l.reduce((s, p) => s + p.partes, 0) >= 48, g.join() + l.reduce((s, p) => s + p.partes, 0));
    for (const p of l) assert.equal(p.valor * p.partes, antes.get(p.nome).valor * antes.get(p.nome).partes, p.nome);
  }
});
test('dividir nunca deixa centavo quebrado nem falta dinheiro', () => {
  assert.equal(parteDe(39000, 3), 13000); assert.equal(parteDe(40000, 3), 13400); assert.equal(divisaoBoa(15000), 1);
  for (const t of [30000, 59900, 300000]) assert.ok(parteDe(t, divisaoBoa(t)) * divisaoBoa(t) >= t);
});
test('a lista sugerida é variada, tem opção barata e não repete o que já existe', () => {
  const d = painelDeExemplo();
  for (const g of [['casa'], ['pronta'], ['viagem'], ['festa'], ['casa', 'viagem', 'festa'], gostos.map((x) => x.id)]) {
    const l = montarLista(g, { convites: 50, itens: d.itens.map((i) => ({ ...i, valor: i.contratado ?? i.previsto })) });
    assert.ok(l.length >= 3, g.join() + l.length); assert.equal(new Set(l.map((p) => p.nome)).size, l.length);
    assert.ok(l.some((p) => p.valor <= 15000), g.join());
  }
  const l = montarLista(['casa'], { convites: 60 });
  assert.ok(l.some((p) => p.nome === 'Jogo de panelas') && l.length === 20);
  assert.ok(!montarLista(['casa'], { convites: 60, jaTem: [{ nome: 'jogo de panelas' }] }).some((p) => p.nome === 'Jogo de panelas'));
});
test('o valor do convidado escolhe quantas partes cabem', () => {
  const l = [{ valor: 13000, partes: 5, livres: 2 }, { valor: 9000, partes: 9, livres: 9 }, { valor: 60000, partes: 1, livres: 1 }, { valor: 5000, partes: 1, livres: 0 }];
  assert.deepEqual(cabeEm(l, 30000).map((x) => [x.p.valor, x.partes]), [[9000, 3], [13000, 2]]);
  assert.equal(cabeEm(l, 0).at(-1).p.livres, 0);
});
test('comparação e conselhos dizem a verdade sobre a lista', () => {
  const p = { id: 'a', nome: 'Panelas', valor: 60000, partes: 1, foto: null, promessas: [], loja: { de: 28500, ate: 49000, vistoEm: '2026-12-27' } };
  assert.equal(comparar(p).como, 'acima'); assert.equal(comparar({ ...p, loja: null }), null);
  const d = { presentes: [p], convites: [{ id: 'c1' }, { id: 'c2' }] }, ids = dicas(d).map((x) => x.id);
  assert.deepEqual(ids, ['dividir', 'vagas', 'acima', 'foto', 'livre']);
  assert.deepEqual(dicas({ presentes: [], convites: [] }), []);
});

test('valor livre: fica no fim do "quanto cabe", leva o valor pensado e nunca se compara', () => {
  const l = [{ ...LIVRE, id: 'v', livres: 500, partes: 500 }, { id: 'a', nome: 'Tacas', valor: 4000, partes: 1, livres: 1 }];
  const c = cabeEm(l, 5000);
  assert.deepEqual(c.map((x) => x.p.id), ['a', 'v']); assert.equal(c[1].quanto, 5000);
  assert.deepEqual(cabeEm(l, 1000), []);   // abaixo do mínimo do casal
  assert.equal(campos({ ...LIVRE, partes: 500 }).livre, 'sim');
});
test('presente parado: o mês passou, ou era para agora e já faz uma semana; quem avisou não entra', () => {
  const x = { mes: '2027-03-01', criadaEm: '2027-01-10T15:00:00Z', avisadaEm: null, naoAchadaEm: null, recebidaEm: null };
  assert.equal(parada(x, '2027-03-31'), false);   // o mês combinado ainda não acabou
  assert.equal(parada(x, '2027-04-01'), true);
  assert.equal(parada({ ...x, avisadaEm: '2027-03-02T00:00:00Z' }, '2027-04-01'), false);
  assert.equal(parada({ ...x, naoAchadaEm: '2027-03-02T00:00:00Z' }, '2027-04-01'), false);
  const agora = { ...x, criadaEm: '2027-03-05T15:00:00Z' };
  assert.equal(parada(agora, '2027-03-11'), false); assert.equal(parada(agora, '2027-03-12'), true);
  assert.equal(parada({ ...x, criadaEm: null }, '2027-03-31'), false);
});
test('dois itens da festa com o mesmo nome são dois presentes', () => {
  const l = daFesta([{ id: 'a', nome: 'Doces', valor: 60000 }, { id: 'b', nome: 'Doces', valor: 90000 }]);
  assert.equal(l.length, 2);
  assert.equal(new Set(l.map((p) => p.chave)).size, 2);
  const ids = new Map(), envio = paraALista(l, ids);
  assert.notEqual(envio[0].id, envio[1].id);
  assert.deepEqual(paraALista(l, ids).map((x) => x.id), envio.map((x) => x.id), 'repetir o envio usa os mesmos ids');
  assert.equal(new Set(catalogo.map((c) => comoPresente(c).chave)).size, catalogo.length);
});
test('a divisão sugerida não faz o presente parecer mais caro que a loja', () => {
  for (let total = 25100; total <= 700000; total += 700) {
    const n = divisaoBoa(total), como = comparar({ valor: parteDe(total, n), partes: n, loja: { de: total, ate: total, vistoEm: '2026-10' } }).como;
    assert.equal(como, 'dentro', `${total} em ${n}`);
  }
  assert.equal(comparar({ valor: 11000, partes: 4, loja: { de: 40000, ate: 40000, vistoEm: '2026-10' } }).como, 'acima');
  assert.equal(comparar({ valor: 40100, partes: 1, loja: { de: 40000, ate: 40000, vistoEm: '2026-10' } }).como, 'acima');
});
test('presente parado: só diz que o mês passou quando passou', () => {
  assert.match(motivoDaParada([{ mes: '2026-11-01' }], '2026-12-27'), /mês combinado passou/);
  assert.doesNotMatch(motivoDaParada([{ mes: '2026-12-01' }], '2026-12-27'), /passou/);
  assert.doesNotMatch(motivoDaParada([{ mes: '2026-12-01' }, { mes: '2026-11-01' }], '2026-12-27'), /mês combinado passou/);
});
