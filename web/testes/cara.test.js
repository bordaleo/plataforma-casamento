import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { agirNoExemplo } from '../src/lib/agir-no-exemplo.js';
import { lerCara, opcoesDaCara, tonsDaCara, tonsDoPainel } from '../src/lib/cara.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';
import { contraste, cores, juntarVisual, lerVisual, misturar, mudarVisual, tonsDe, visuais } from '../src/lib/visuais.js';

test('sem escolher nada, o painel fica com as cores da casa', () => {
  for (const t of ['', null, undefined, 'tema=x&cor=red&cor2=url(a)&letra=toString&semd=2']) { const c = lerCara(t); assert.deepEqual(c, lerCara('')); assert.deepEqual(tonsDaCara(c, null), {}); }
});
test('cada opção vai e volta, no formato que o servidor aceita', () => {
  const cs = readFileSync('../src/Plataforma.Web/Rotas/Aparencia.cs', 'utf8'), regra = new RegExp(/GeneratedRegex\(@"([^"]+)"/.exec(cs)[1].replace('\\z', '$'));
  const tudo = { cor: '#1f2f55', cor2: '#d8c3a0', semd: '1', semf: '1', semn: '1', semc: '1', semk: '1' };
  for (const [k, { opcoes }] of Object.entries(opcoesDaCara)) for (const [x] of opcoes) { const m = mudarVisual('', '', { ...tudo, [k]: x }, false, lerCara), v = lerCara(juntarVisual('', m)); assert.match(m, regra); assert.ok(m.length <= 200); assert.equal(v[k], x); assert.equal(v.semd + v.semk, '11'); assert.equal(v.cor2, '#d8c3a0'); }
  const salvo = 'tema=nossa&cor=1f2f55&cor2=d8c3a0&semn=1', c = lerCara(juntarVisual(salvo, mudarVisual('', salvo, { cor2: '', semn: '' }, false, lerCara))); assert.deepEqual([c.cor, c.cor2, c.semn], ['#1f2f55', '', '']);
  // Duas pessoas, cada uma escondendo uma parte: valem as duas.
  const duas = lerCara(['n', 'k'].reduce((t, x) => juntarVisual(t, mudarVisual('', '', { ['sem' + x]: '1' }, false, lerCara)), '')); assert.equal(duas.semn + duas.semk, '11');
});
test('qualquer cor deixa o painel legível', () => {
  const h = (n) => n.toString(16).padStart(2, '0'), duas = ['', '#ffffff', '#000000', '#ff0000', '#d39a2a', '#1f2f55', '#fff7c0'];
  let n = 0;
  for (let r = 0; r < 256; r += 51) for (let g = 0; g < 256; g += 51) for (let b = 0; b < 256; b += 51) { const cor = '#' + h(r) + h(g) + h(b), cor2 = duas[n++ % duas.length], t = tonsDoPainel({ cor, cor2 }), onde = `${cor} ${cor2}`;
    assert.ok(contraste('#ffffff', t.vinho) >= 6.4, onde + ' faixa'); const aba = misturar(t.vinho, '#ffffff', .11); assert.ok(contraste('#ffffff', aba) >= 4.5, onde + ' texto da aba'); assert.ok(contraste(t.barra, misturar(t.vinho, '#ffffff', .9)) >= 1.35, onde + ' barra');
    assert.ok(contraste(t.ouro, t.vinho) >= 4.4 && contraste(t.ouro, t.tinta) >= 4.4, onde + ' destaque'); assert.ok(contraste(t.ouro, '#ffffff') >= 1.15, onde + ' destaque some no branco');
    for (const f of [t.chao, t.janela, '#ffffff', '#eeeeef', '#f5eee2']) { assert.ok(contraste(t.tinta, f) >= 7, onde + ' texto'); assert.ok(contraste(t.apagado, f) >= 4.5, onde + ' apagado'); assert.ok(contraste(t.borda, f) >= 2.9, onde + ' borda'); }
    assert.ok(contraste('#b3201b', t.chao) >= 4.5, onde + ' erro'); }
});
test('o painel pode seguir as cores de qualquer visual do convite', () => {
  for (const { id } of visuais) { const t = tonsDaCara(lerCara('tema=convite'), 'visual=' + id); assert.ok(contraste('#ffffff', t.vinho) >= 6.4, id); }
  assert.deepEqual(tonsDaCara(lerCara('tema=convite'), 'visual=cor&cor=1f2f55'), tonsDoPainel({ cor: '#1f2f55', cor2: '' }));
  assert.deepEqual(tonsDaCara(lerCara('tema=nossa'), 'visual=classico'), tonsDoPainel({ cor: '#1f4a38', cor2: '' }));
});
test('o Nossa cor é o modelo de quem ainda não escolheu', () => { assert.equal(lerVisual(null).visual, 'cor'); assert.equal(visuais[0].id, 'cor'); assert.equal(lerVisual('').cor, cores[0].cor); });
test('no exemplo, a cara junta só o que mudou', () => {
  const d = painelDeExemplo(), a = agirNoExemplo(d, '/ajustes', { cara: 'tema=nossa&cor=1f2f55' }), b = agirNoExemplo(a, '/ajustes', { cara: 'letra=alta' });
  assert.equal(b.evento.cara, 'tema=nossa&cor=1f2f55&letra=alta'); assert.equal(b.evento.nome, d.evento.nome); assert.equal(agirNoExemplo(b, '/ajustes', { cara: '' }).evento.cara, null);
});
test('a cor padrão escrita no estilo é a mesma que o programa calcula', () => { const css = readFileSync('src/estilos/visuais.css', 'utf8'); for (const [k, x] of Object.entries(tonsDe(cores[0].cor))) for (const g of ['casal', 'segunda']) assert.ok(css.includes(`--${g}-${k}: ${x};`), k); });
