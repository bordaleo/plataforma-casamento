import assert from 'node:assert/strict';
import test from 'node:test';
import { comoEsta, doOutro, paraMandar } from '../src/lib/resposta.js';

const convite = (rita, bruno, recado) => ({ recado, pessoas: [{ id: 'a', resposta: rita[0], restricao: rita[1] }, { id: 'b', resposta: bruno[0], restricao: bruno[1] }] });
const vazio = convite(['Pendente', null], ['Pendente', null], null), pessoas = vazio.pessoas;

test('vai a resposta de cada um e, do resto, só o que a pessoa mudou, com o que ela tinha visto', () => {
  assert.deepEqual(paraMandar(pessoas, comoEsta(convite(['Vai', 'Leite'], ['Vai', null], 'Oi')), { r_b: 'NaoVai', c_a: ' Leite ', recado: 'Oi, gente' }),
    { r_a: 'Vai', de_r_a: 'Vai', de_c_a: 'Leite', r_b: 'NaoVai', de_r_b: 'Vai', de_c_b: '', recado: 'Oi, gente', de_recado: 'Oi' });
});
test('quem não vai deixa de ter restrição, e isso vai escrito: se o envio se perder, o próximo sabe', () => {
  const x = paraMandar(pessoas, comoEsta(convite(['Vai', 'Leite'], ['Vai', null], null)), { r_a: 'NaoVai' });
  assert.deepEqual([x.c_a, x.de_c_a, 'c_b' in x], ['', 'Leite', false]);
});
test('depois de um conflito, o que a pessoa escreveu continua e o próximo envio parte do que está gravado', () => {
  const base = comoEsta(vazio), meus = { r_a: 'Vai', r_b: 'NaoVai', c_a: 'camarão, alergia grave', recado: 'Um beijo' };
  const primeiro = paraMandar(pessoas, base, meus), gravado = comoEsta(convite(['Vai', 'Leite'], ['Vai', null], 'Que alegria'));
  assert.deepEqual(doOutro(base, gravado, meus, [primeiro]), { r_b: 'Vai', c_a: 'Leite', recado: 'Que alegria' });
  const segundo = paraMandar(pessoas, gravado, meus);
  assert.deepEqual([segundo.c_a, segundo.de_c_a, segundo.recado, segundo.de_recado, segundo.r_b, segundo.de_r_b], ['camarão, alergia grave', 'Leite', 'Um beijo', 'Que alegria', 'NaoVai', 'Vai']);
});
test('o que a própria pessoa já mandou não aparece como de outra', () => {
  const base = comoEsta(vazio), gravado = comoEsta(convite(['Vai', 'Leite'], ['Vai', null], 'Primeira versão'));
  assert.deepEqual(doOutro(base, gravado, { c_a: 'Ovo', recado: 'Primeira versão, com mais' }, [{ recado: 'Primeira versão' }]), { c_a: 'Leite' });
});
test('um segundo conflito seguido não esconde o que o primeiro mostrou', () => {
  const base = comoEsta(convite(['Vai', 'Leite'], ['Vai', null], 'Que alegria')), gravado = comoEsta(convite(['Vai', 'Leite'], ['NaoVai', null], 'Que alegria')), meus = { c_a: 'camarão', recado: 'Um beijo', r_b: 'Vai' };
  assert.deepEqual(doOutro(base, gravado, meus, [], { c_a: 'Leite', recado: 'Que alegria' }), { c_a: 'Leite', recado: 'Que alegria', r_b: 'NaoVai' });
});
