import assert from 'node:assert/strict';
import test from 'node:test';
import { agirNoExemplo as agir } from '../src/lib/agir-no-exemplo.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';

test('quem criou a conta tira a outra pessoa, com a senha; o contrário é recusado', () => {
  const d = painelDeExemplo(), tirar = (x, id, senha = 'qualquer') => agir(x, `/pessoas/${id}/tirar`, { senha }), fica = tirar(d, 'davi');
  assert.deepEqual([fica.evento.pessoas, fica.evento.membros.map((m) => m.id), fica.aportes.length], [['Marina'], ['marina'], d.aportes.length]);
  assert.throws(() => tirar(d, 'davi', ''), { codigo: 'senha' }); assert.throws(() => tirar(d, 'marina'), { codigo: 'naopode' });
  const como = (membros) => ({ ...d, evento: { ...d.evento, membros } }), [ela, ele] = d.evento.membros;
  assert.throws(() => tirar(como([{ ...ela, eu: false }, { ...ele, eu: true }]), 'marina'), { codigo: 'naopode' }); assert.throws(() => tirar(como([{ ...ela, criou: false }, { ...ele, podeTirar: false }]), 'davi'), { codigo: 'semcriador' });
  // Dois igualmente antigos e uma terceira pessoa que entrou depois: só ela sai.
  const tres = como([{ ...ela, criou: false }, { ...ele, podeTirar: false }, { id: 'novo', nome: 'Beto', criou: false, eu: false, podeTirar: true }]);
  assert.deepEqual(tirar(tres, 'novo').evento.pessoas, ['Marina', 'Davi']); assert.throws(() => tirar(tres, 'davi'), { codigo: 'semcriador' });
});
