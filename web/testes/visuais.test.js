import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contraste, corDe, cores, tonsDe, visuais, visualDe } from '../src/lib/visuais.js';

test('um visual desconhecido vira o Cartaz, o de sempre', () => {
  for (const id of [undefined, null, '', 'nada', 'bossa', '"><script>']) assert.equal(visualDe(id), 'cartaz');
  for (const v of visuais) assert.equal(visualDe(v.id), v.id);
});

test('cada visual tem estilo próprio, e nome que não se repete', () => {
  const css = readFileSync(new URL('../src/estilos/visuais.css', import.meta.url), 'utf8');
  for (const v of visuais.slice(1)) assert.ok(css.includes(`[data-visual=${v.id}] {`), v.id);
  assert.equal(new Set(visuais.map((v) => v.nome)).size, visuais.length);
});

test('a cor que vem do endereço só passa se for uma cor', () => {
  for (const x of [undefined, '', 'red', '#fff', 'url(x)', '#12345g', '1234567']) assert.equal(corDe(x), cores[0].cor);
  assert.equal(corDe('1F2F55'), '#1f2f55');
});

test('qualquer cor escolhida dá para ler: prontas e uma grade do preto ao branco', () => {
  const grade = []; for (const r of '0369cf') for (const g of '0369cf') for (const b of '0369cf') grade.push('#' + r + r + g + g + b + b);
  for (let v = 0; v < 256; v++) grade.push('#' + v.toString(16).padStart(2, '0').repeat(3));
  for (const c of [...cores.map((x) => x.cor), ...grade]) {
    const t = tonsDe(c);
    assert.ok(contraste(t.sobre, t.cor) >= 4.5, `${c} sobre`);
    for (const fundo of [t.clara, t.papel]) { assert.ok(contraste(t.escura, fundo) >= 10, `${c} escura`); assert.ok(contraste(t.viva, fundo) >= 4.5, `${c} viva`); }
  }
});
