import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { catalogo, outrasFotos } from '../src/lib/catalogo.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';
import { cabeEm, comoPresente, comparar, dicas, divisaoBoa, gostos, montarLista, parecidoCom, parteDe } from '../src/lib/presentes.js';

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
  assert.deepEqual(ids, ['dividir', 'vagas', 'acima', 'foto']);
  assert.deepEqual(dicas({ presentes: [], convites: [] }), []);
});
