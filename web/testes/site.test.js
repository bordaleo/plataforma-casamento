import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { agirNoExemplo as agir } from '../src/lib/agir-no-exemplo.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';
import { ajustesDe, camposDoSite, formatosDeChave, mexer, oQueFalta, pixNoTexto, rascunhoDe, siteDe } from '../src/lib/site.js';

const evento = { nome: 'Marina e Davi', data: '2028-02-26', endereco: 'marina-e-davi', recado: 'Oi', local: null, hora: '16:00', publicado: true, pix: null };

test('convite: sai da tela só o campo mexido, e o resto acompanha a outra pessoa', () => {
  const r = mexer({}, evento, 'local', 'Sítio Boa Hora');
  assert.deepEqual(camposDoSite(r, evento), { local: 'Sítio Boa Hora' });
  const mudado = { ...evento, recado: 'A outra pessoa escreveu', publicado: false };
  assert.deepEqual(camposDoSite(r, mudado), { local: 'Sítio Boa Hora' });
  assert.equal({ ...siteDe(mudado), ...r }.recado, 'A outra pessoa escreveu');
});
test('convite: voltar ao que estava deixa de ser mudança, e apagar um texto é mudança', () => {
  assert.deepEqual(mexer({ recado: 'Oi!' }, evento, 'recado', 'Oi'), {});
  assert.deepEqual(mexer({}, evento, 'recado', ''), { recado: '' });
  assert.deepEqual(mexer({ local: 'x' }, evento, 'local', ''), {});
});
test('convite: publicado vai como sim ou não, e só quando tocado', () => {
  assert.equal(camposDoSite(mexer({}, evento, 'publicado', false), evento).publicado, 'nao');
  assert.equal(camposDoSite(mexer({}, { ...evento, publicado: false }, 'publicado', true), evento).publicado, 'sim');
  assert.equal('publicado' in camposDoSite({}, evento), false);
});
test('convite: o endereço sugerido só vai ao pôr no ar, e o digitado vai sempre', () => {
  const novo = { ...evento, endereco: null };
  assert.deepEqual(camposDoSite({ visual: 'visual=jornal' }, novo), { visual: 'visual=jornal' });
  assert.deepEqual(camposDoSite({ publicado: true }, novo), { endereco: 'marina-e-davi', sugerido: 'sim', publicado: 'sim' });
  assert.deepEqual(camposDoSite({ endereco: 'nossa-festa' }, novo), { endereco: 'nossa-festa' });
  assert.deepEqual(camposDoSite({}, evento), {});
});
test('convite: o que foi escrito durante o envio continua por salvar', () => {
  assert.deepEqual(oQueFalta({ recado: 'novo texto', local: 'Sítio' }, { recado: 'novo', local: 'Sítio' }), { recado: 'novo texto' });
});
test('convite: campo que saiu da tela não vai junto', () => {
  const r = { comoPresentear: 'chave a@b.com', publicado: true, local: 'Sítio' };
  assert.deepEqual(rascunhoDe(r, evento), r);
  assert.deepEqual(rascunhoDe(r, { ...evento, pix: { nome: 'Marina' }, data: null }), { local: 'Sítio' });
  assert.deepEqual(rascunhoDe(undefined, evento), {});
});

test('ajustes: vai só o campo mexido, e a data e a meta da outra pessoa ficam', () => {
  const d = painelDeExemplo(), r = mexer({}, ajustesDe(d.evento), 'nome', 'Ana e Davi'), outra = agir(d, '/ajustes', { data: '2099-06-10', meta: '50.000' });
  assert.deepEqual(r, { nome: 'Ana e Davi' });
  assert.deepEqual([outra.evento.nome, outra.evento.data, outra.evento.meta], [d.evento.nome, '2099-06-10', 5000000]);
  assert.deepEqual(agir(outra, '/ajustes', r).evento, { ...outra.evento, nome: 'Ana e Davi' });
  assert.deepEqual(mexer(mexer({}, ajustesDe(d.evento), 'meta', ''), ajustesDe(d.evento), 'meta', ajustesDe(d.evento).meta), {});
});
test('ajustes: campo vazio apaga, e o site no ar não fica sem data', () => {
  const d = painelDeExemplo(), fora = { ...d, evento: { ...d.evento, publicado: false } };
  assert.deepEqual([agir(fora, '/ajustes', { data: '' }).evento.data, agir(d, '/ajustes', { meta: '' }).evento.meta], [null, 0]);
  assert.throws(() => agir(d, '/ajustes', { data: '' }), { codigo: 'semdata' }); assert.throws(() => agir(d, '/ajustes', { nome: ' ' }), { codigo: 'texto' });
});
test('exemplo: salvar um campo do site não apaga os outros nem tira do ar', () => {
  const d = painelDeExemplo(), depois = agir(d, '/site', { local: 'Casa da Vó' }).evento;
  assert.deepEqual(depois, { ...d.evento, local: 'Casa da Vó' });
  assert.equal(agir(d, '/site', { publicado: 'nao' }).evento.publicado, false);
  assert.equal(agir(d, '/site', { traje: ' ' }).evento.traje, null);
});
test('exemplo: o site recusa o que o servidor recusa', () => {
  const d = painelDeExemplo(), codigo = (c, x = d) => { try { agir(x, '/site', c); } catch (e) { return e.codigo; } };
  assert.equal(codigo({ endereco: 'a' }), 'endereco');
  assert.equal(codigo({ endereco: ' Marina-E-Davi ' }), undefined);
  assert.equal(codigo({ confirmarAte: '2099-01-01' }), 'prazodepois');
  assert.equal(codigo({ publicado: 'sim' }, { ...d, evento: { ...d.evento, publicado: false, data: null } }), 'semdata');
  assert.equal(codigo({ comoPresentear: 'Pix: marina@exemplo.com' }), 'pixnotexto');
  for (const campo of ['recado', 'local', 'enderecoDoLocal', 'traje']) assert.equal(codigo({ [campo]: 'Presentes por Pix: 31 98888-7777' }), 'pixnotexto', campo);
  assert.throws(() => agir(d, '/ajustes', { nome: 'Lia, Pix 31988887777' }), { codigo: 'pixnotexto' });
  // O texto antigo do casal continua valendo enquanto ninguém mexe nele.
  const antigo = { ...d, evento: { ...d.evento, comoPresentear: 'Pix: marina@exemplo.com' } };
  assert.equal(codigo({ comoPresentear: 'Pix: marina@exemplo.com', local: 'Sítio' }, antigo), undefined);
});
test('exemplo: nome e descrição do presente não levam chave, e o que já estava escrito continua valendo', () => {
  const d = painelDeExemplo(), p = { nome: 'Panelas', valor: '100', partes: '1' }, chave = 'Mandem no Pix 31 98888-7777';
  for (const c of [{ ...p, nome: chave }, { ...p, descricao: chave }]) { assert.throws(() => agir(d, '/presentes', c), { codigo: 'pixnotexto' }); assert.throws(() => agir(d, '/presentes/g3', c), { codigo: 'pixnotexto' }); assert.throws(() => agir(d, '/presentes/varios', { lista: JSON.stringify([c]) }), { codigo: 'pixnotexto' }); }
  const antigo = { ...d, presentes: d.presentes.map((x) => (x.id === 'g3' ? { ...x, descricao: chave } : x)) };
  assert.equal(agir(antigo, '/presentes/g3', { ...p, descricao: chave }).presentes.find((x) => x.id === 'g3').nome, 'Panelas');
});
test('chave, telefone ou conta em texto livre é reconhecida, e texto comum não', () => {
  for (const t of ['031 98888-7777', '(031) 98888-7777', '031988887777', '(31) 98888-7777', '31988887777', '+55 31 98888 7777', '(31) 3222-1111', '529.982.247-25', '52998224725', '11.222.333/0001-81', 'marina@exemplo.com', '123e4567-e89b-12d3-a456-426614174000', 'Agência 1234', 'conta corrente 12345-6', 'conta nº 123456', '31 98888 - 7777', '31/98888-7777', '111-444-777-35', '111.444.777 - 35', 'o telefone 31 3333 4444', 'a chave 3133334444', 'o 3133334444 que é o meu Pix', '３１９８８８８７７７７']) assert.equal(pixNoTexto(`Mandem para ${t}, por favor`), true, t);
  for (const t of ['Falem com a Marina, que ela explica', 'A sua presença basta', 'Até R$ 1.500,00 em 3 vezes', 'No dia 12/10/2027, às 16h30', '123.456.789-00', 'Rua das Flores, 1200', 'Sigam @marinaedavi', 'A agência 360 Viagens cuida da lua de mel', 'Pedido 21 3456-7890 na loja', 'https://loja.com/lista/11912345678', 'O número 3133334444 é do pedido']) assert.equal(pixNoTexto(t), false, t);
});
test('os mesmos casos do servidor dão a mesma resposta aqui', () => {
  const cs = readFileSync('../tests/Plataforma.Testes/RegrasSoltas.cs', 'utf8'), casos = (metodo) => [...cs.slice(0, cs.indexOf(metodo)).split('[Theory]').at(-1).matchAll(/InlineData\("([^"]+)"\)/g)].map((x) => x[1]);
  for (const [metodo, sim] of [['Reconhece_chave_e_conta_no_texto', true], ['Texto_comum_nao_e_confundido_com_chave', false]]) { const l = casos(metodo); assert.ok(l.length > 10, metodo); for (const t of l) assert.equal(pixNoTexto(t), sim, t); }
});
test('os formatos de chave são os mesmos do servidor', () => {
  const servidor = readFileSync('../src/Plataforma.Nucleo/Pix.cs', 'utf8');
  const usadas = [.../public static bool EstaNoTexto[^}]+/.exec(servidor)[0].matchAll(/([A-Z]\w+)\(\)\./g)].map((x) => x[1]);
  assert.deepEqual(usadas.sort(), Object.keys(formatosDeChave).sort());
  for (const [nome, formato] of Object.entries(formatosDeChave)) assert.equal(formato.source.replaceAll('\\/', '/'), new RegExp(`GeneratedRegex\\(@"([^"]+)"[^\\]]*\\] private static partial Regex ${nome}\\(`).exec(servidor)?.[1], nome);
});
test('exemplo: o endereço sugerido não troca o que já foi salvo, e o digitado troca', () => {
  const d = painelDeExemplo(), com = (endereco) => ({ ...d, evento: { ...d.evento, endereco } }), fica = (x, c) => agir(x, '/site', c).evento.endereco;
  const enviado = camposDoSite({ local: 'Sítio', publicado: true }, { ...evento, endereco: null });
  assert.equal(fica(com('nossa-festa'), enviado), 'nossa-festa'); assert.equal(agir(com('nossa-festa'), '/site', enviado).evento.local, 'Sítio');
  assert.equal(fica(com(null), enviado), 'marina-e-davi'); assert.equal(fica(com('nossa-festa'), camposDoSite({ endereco: 'outro' }, { ...evento, endereco: null })), 'outro');
});
