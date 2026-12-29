import assert from 'node:assert/strict';
import test from 'node:test';
import { mudouNaProposta, propostaDe } from '../src/lib/fornecedores.js';
import { oQueMudou, reenvio } from '../src/lib/reenvio.js';
import { comoEsta, paraMandar } from '../src/lib/resposta.js';

const caiu = () => Object.assign(new Error('caiu'), { semResposta: true });
/** Um servidor de mentira: grava o que chega e, se `cai`, a resposta se perde. */
const servidor = (dados) => ({ dados, cai: 'depois', async recebe(c) { if (this.cai === 'antes') throw caiu(); for (const [k, v] of Object.entries(c)) if (!k.startsWith('de_')) this.dados[k] = v; if (this.cai) throw caiu(); return {}; } });

test('gravou, a resposta caiu e a tela releu: tocar de novo sem mudar nada não apaga a proposta', async () => {
  for (const [preco, porFora] of [['5000', ''], ['5000', '200'], ['', '200']]) {
    const s = servidor({ preco: '', porFora: '0' }), manda = reenvio(), tela = () => propostaDe({ preco: s.dados.preco ? 500000 : null, porFora: s.dados.porFora === '200' ? 20000 : 0 });
    const toca = () => manda(tela(), (b, foram) => mudouNaProposta(b, { preco, porFora }, foram), (c) => s.recebe(c));
    await assert.rejects(toca()); await assert.rejects(toca()); s.cai = ''; await toca();
    assert.deepEqual(s.dados, { preco, porFora: porFora || '0' });
  }
});
test('quem desfez depois da queda manda o que era, tenha gravado ou não', async () => {
  for (const cai of ['antes', 'depois']) {
    const s = servidor({ preco: '', porFora: '0' }), manda = reenvio(); s.cai = cai; let foi;
    const toca = (preco) => manda({ preco: '', porFora: '0' }, (b, foram) => mudouNaProposta(b, { preco, porFora: '' }, foram), (c) => { foi = c; return s.recebe(c); });
    await assert.rejects(toca('5000')); s.cai = ''; await toca('');
    assert.deepEqual([foi, s.dados.preco], [{ preco: '', de_preco: '', de_porFora: '0' }, '']);
  }
});
test('quem o casal pôs no convite com a página aberta não perde a alergia no segundo toque', async () => {
  const manda = reenvio(), chegou = [], pessoas = [{ id: 'a', resposta: 'Vai', restricao: null }, { id: 'teo', resposta: 'Pendente', restricao: null }], meus = { r_teo: 'Vai', c_teo: 'camarão, alergia grave' }; let cai = true;
  const toca = (v) => manda(comoEsta(v), (b, foram) => paraMandar(v.pessoas, b, meus, foram), async (c) => { chegou.push(c); if (cai) throw caiu(); return {}; });
  await assert.rejects(toca({ pessoas, recado: null })); cai = false;
  await toca({ pessoas: [pessoas[0], { id: 'teo', resposta: 'Vai', restricao: 'camarão, alergia grave' }], recado: null });
  assert.deepEqual(chegou[1], chegou[0]);
  assert.deepEqual([chegou[1].c_teo, chegou[1].de_c_teo, chegou[1].de_r_teo], ['camarão, alergia grave', '', 'Pendente']);
});
test('a base volta a andar quando dá certo e quando outra pessoa mudou', async () => {
  const manda = reenvio(), chegou = []; let faz = () => { throw caiu(); };
  const toca = (era, nome) => manda({ nome: era }, (b, foram) => oQueMudou(b, { nome }, foram), async (c) => { chegou.push(c); return faz(); });
  await assert.rejects(toca('Vó', 'Avós')); faz = () => { throw Object.assign(new Error('outra'), { codigo: 'mudouconvite' }); };
  await assert.rejects(toca('Avós', 'Avó')); faz = () => ({});
  await toca('Da outra', 'Avó'); await toca('Avó', 'Avó'); faz = () => undefined;   // gravou, e a tela não conseguiu reler
  await toca('Avó', 'Vovó'); await toca('Avó', 'Vovó'); 
  assert.deepEqual(chegou.map((c) => [c.nome, c.de_nome]), [['Avós', 'Vó'], ['Avó', 'Vó'], ['Avó', 'Da outra'], [undefined, 'Avó'], ['Vovó', 'Avó'], [undefined, 'Vovó']]);
});
