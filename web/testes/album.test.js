import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { albumDoConvite, emFileiras, maximoDeFotos } from '../src/lib/album.js';
import { agirNoExemplo } from '../src/lib/agir-no-exemplo.js';
import { comoConvidado, painelDeExemplo } from '../src/lib/painel-exemplo.js';

const fotos = (...l) => l.map((proporcao, i) => ({ foto: `f${i}`, proporcao }));
const quantas = (l, cabe) => emFileiras(l, cabe).map((f) => f.fotos.length);

test('foto em pé não vira tirinha ao lado de uma panorâmica', () => {
  for (const cabe of [1.6, 3.4]) assert.deepEqual(quantas(fotos(5000, 667), cabe), [1, 1]);
  assert.deepEqual(quantas(fotos(3000, 667), 1.6), [1, 1]);   // no celular, 3:1 já basta
  assert.deepEqual(quantas(fotos(1500, 667), 1.6), [2]);   // o par comum continua junto
});
test('as fileiras levam todas as fotos, na ordem do casal', () => {
  for (let n = 1; n <= maximoDeFotos; n++) for (const cabe of [1.6, 3.4]) for (const semente of [1, 2, 3]) {
    const l = fotos(...Array.from({ length: n }, (_, i) => [667, 1500, 1000, 750, 3500, 300][(i * semente + semente) % 6])), f = emFileiras(l, cabe);
    assert.deepEqual(f.flatMap((x) => x.fotos), l);
    assert.ok(f.every((x) => x.parte > 0 && x.parte <= 1 && x.fotos.length));
  }
  assert.deepEqual(emFileiras([], 1.6), []);
});
test('em pé vão duas a duas no celular, e quatro lado a lado no computador', () => {
  assert.deepEqual(quantas(fotos(667, 667, 667, 667), 1.6), [2, 2]); assert.deepEqual(quantas(fotos(667, 667, 667, 667), 3.4), [4]);
  assert.deepEqual(quantas(fotos(1500, 1500), 1.6), [1, 1]);
});
test('uma foto em pé sozinha não passa da altura da tela no computador', () => {
  const [f] = emFileiras(fotos(667), 3.4); assert.ok(f.parte < .4); assert.equal(emFileiras(fotos(667), 1.6)[0].parte.toFixed(2), '0.76');
});
test('sem o plano as fotos saem do convite e continuam no painel', () => {
  const d = painelDeExemplo(), sem = { ...d, planos: { ligados: true }, evento: { ...d.evento, plano: 'Gratis' } };
  assert.equal(comoConvidado(d).casamento.album.length, d.album.length); assert.ok(d.album.length);
  assert.deepEqual(comoConvidado(sem).casamento.album, []); assert.equal(albumDoConvite({ ...sem, evento: { plano: 'Cerimonia' } }).length, d.album.length);
});
test('no exemplo dá para pôr, mudar de lugar e tirar, com o mesmo limite do servidor', () => {
  const cs = readFileSync(new URL('../../src/Plataforma.Web/Rotas/RotasDoAlbum.cs', import.meta.url), 'utf8');
  assert.equal(Number(/Maximo = (\d+)/.exec(cs)[1]), maximoDeFotos);
  let d = agirNoExemplo(painelDeExemplo(), '/album', { id: 'nova', previa: 'data:x', proporcao: 1500 }); const n = d.album.length;
  assert.deepEqual(d.album.at(-1), { id: 'nova', foto: 'data:x', proporcao: 1500 });
  d = agirNoExemplo(d, '/album/nova/mover', { para: 1 }); assert.equal(d.album[0].id, 'nova');
  d = agirNoExemplo(d, '/album/nova/excluir'); assert.equal(d.album.length, n - 1);
  while (d.album.length < maximoDeFotos) d = agirNoExemplo(d, '/album', { previa: 'data:x' });
  assert.throws(() => agirNoExemplo(d, '/album', { previa: 'data:x' }), { codigo: 'muitasfotos' });
});
