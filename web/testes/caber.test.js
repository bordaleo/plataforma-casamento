import assert from 'node:assert/strict';
import test from 'node:test';
import { quantoEncolher } from '../src/ilhas/casamento/caber.js';

test('o nome só encolhe quando não cabe, e a área mais apertada manda', () => {
  assert.equal(quantoEncolher([{ ocupa: 300, livre: 350 }, { ocupa: 350, livre: 350 }]), 1);
  const k = quantoEncolher([{ ocupa: 400, livre: 350 }, { ocupa: 700, livre: 350 }]);
  assert.ok(700 * k < 350 && 700 * k > 340);
  assert.equal(quantoEncolher([{ ocupa: 400, livre: 0 }]), 1);   // capa escondida: não há o que medir
});
