import assert from 'node:assert/strict';
import test from 'node:test';
import { conviteDeExemplo, mesasNoExemplo, painelDeExemplo } from '../src/lib/painel-exemplo.js';
import { primeiroNome } from '../src/lib/festa.js';
import { ocupacao } from '../src/lib/salao.js';

test('no exemplo, a troca vale, a cadeira de outra pessoa não', () => {
  const d = painelDeExemplo(), [a, b] = [...ocupacao(d.convites, d.salao).values()].map((o) => o.pessoa), l = (p) => `${p.mesaId}:${p.cadeira}`;
  assert.throws(() => mesasNoExemplo(d, '/lugares', { [`l_${a.id}`]: l(b) }));
  const x = mesasNoExemplo(d, '/lugares', { [`l_${a.id}`]: l(b), [`l_${b.id}`]: l(a) });
  assert.equal(ocupacao(x.convites, x.salao).get(l(a)).pessoa.id, b.id);
});
test('tirar a mesa levanta quem estava nela', () => {
  const d = painelDeExemplo(), [{ pessoa }] = ocupacao(d.convites, d.salao).values(), x = mesasNoExemplo(d, `/salao/${pessoa.mesaId}/excluir`, {});
  assert.ok(x.convites.flatMap((c) => c.pessoas).every((p) => p.mesaId !== pessoa.mesaId));
});
test('o convite de exemplo não mostra o nome de quem ainda não confirmou', () => assert.ok(conviteDeExemplo().salao.ocupadas.every((o) => o.confirmada || o.nome === null)));
test('quem se move de um lugar que já mudou é recusado', () => {
  const d = painelDeExemplo(), p = d.convites.flatMap((c) => c.pessoas).find((x) => x.mesaId);
  assert.throws(() => mesasNoExemplo(d, '/lugares', { [`l_${p.id}`]: '', [`de_${p.id}`]: 'outra:0' }), { codigo: 'lugar' });
});
test('"Vó Dita" não vira só "Vó"', () => assert.deepEqual(['Vó Dita Reis', 'Dona  Cida', 'Lia Souza', 'Vó'].map(primeiroNome), ['Vó Dita', 'Dona Cida', 'Lia', 'Vó']));
