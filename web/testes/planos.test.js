import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faltaParaOVisual, planoDoVisual, planos, quantoPaga, temPlano } from '../src/lib/planos.js';
import { comoConvidado, painelDeExemplo } from '../src/lib/painel-exemplo.js';
import { visuais } from '../src/lib/visuais.js';

const casal = (plano, ligados = true) => ({ planos: { ligados }, evento: { plano } });

test('a tela e o servidor concordam sobre o plano de cada visual', () => {
  const cs = readFileSync(new URL('../../src/Plataforma.Web/Dominio/Planos.cs', import.meta.url), 'utf8'), doServidor = {};
  for (const [, nomes, plano] of cs.matchAll(/^\s*("visual=[^=>]*(?:"visual=[^=>]*)*) => Plano\.(\w+),/gm)) for (const [, id] of nomes.matchAll(/"visual=(\w+)"/g)) doServidor[id] = plano;
  assert.deepEqual(doServidor, { jornal: 'Cerimonia', cinema: 'Cerimonia', cor: 'FestaCompleta' });
  for (const { id } of visuais) assert.equal(planoDoVisual(id), doServidor[id] ?? 'Gratis', id);
});
test('o texto dos planos bate com quantos visuais cada um tem', () => {
  const quantos = (plano) => visuais.filter(({ id }) => !faltaParaOVisual(casal(plano), id)).length;
  assert.deepEqual([quantos('Gratis'), quantos('Cerimonia'), quantos('FestaCompleta')], [3, 5, 6]);
  assert.match(planos.find((p) => p.id === 'Gratis').tem.join(), /3 visuais/); assert.match(planos.find((p) => p.id === 'Cerimonia').tem.join(), /5 visuais/); assert.match(planos[0].tem.join(), /outros 5 visuais/);
});
test('desligados, e no casal de exemplo, está tudo liberado', () => {
  assert.ok(temPlano(casal('Gratis', false), 'FestaCompleta')); assert.ok(temPlano({ evento: {} }, 'FestaCompleta'));
  assert.ok(!temPlano(casal('Cerimonia'), 'FestaCompleta')); assert.ok(temPlano(casal('Cerimonia'), 'Cerimonia'));
});
test('quem tem o do meio paga só a diferença, e sem preço não se inventa um', () => {
  const p = { cerimonia: 1000, festaCompleta: 1500 };
  assert.equal(quantoPaga(p, 'Cerimonia', 'FestaCompleta'), 500); assert.equal(quantoPaga(p, 'Gratis', 'FestaCompleta'), 1500);
  assert.equal(quantoPaga({ cerimonia: 1000, festaCompleta: null }, 'Gratis', 'FestaCompleta'), null); assert.equal(quantoPaga(undefined, 'Gratis', 'Cerimonia'), null);
});
test('na prévia, como no convite de verdade, o mapa só aparece na Festa Completa', () => {
  const d = painelDeExemplo(); assert.ok(comoConvidado(d).salao);
  assert.ok(!comoConvidado({ ...d, planos: { ligados: true }, evento: { ...d.evento, plano: 'Cerimonia' } }).salao);
});
