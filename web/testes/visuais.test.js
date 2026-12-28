import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { visuais, visualDe } from '../src/lib/visuais.js';

test('um visual desconhecido vira o Cartaz, o de sempre', () => {
  for (const id of [undefined, null, '', 'nada', '"><script>']) assert.equal(visualDe(id), 'cartaz');
  for (const v of visuais) assert.equal(visualDe(v.id), v.id);
});

test('cada visual tem estilo próprio, e nome que não se repete', () => {
  const css = readFileSync(new URL('../src/estilos/visuais.css', import.meta.url), 'utf8');
  for (const v of visuais.slice(1)) assert.ok(css.includes(`[data-visual=${v.id}] {`), v.id);
  assert.equal(new Set(visuais.map((v) => v.nome)).size, visuais.length);
});
