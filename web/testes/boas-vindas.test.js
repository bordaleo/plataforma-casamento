import assert from 'node:assert/strict';
import test from 'node:test';
import { esquecerModelo, modeloDoSite, mostrarBoasVindas, mudancasDoModelo, oQuePodem, viuBoasVindas } from '../src/lib/boas-vindas.js';
import { escreverVisual, juntarVisual, lerVisual } from '../src/lib/visuais.js';

const aparelho = (x = {}) => ({ getItem: (k) => x[k] ?? null, setItem: (k, v) => { x[k] = v; }, removeItem: (k) => { delete x[k]; } });
const casal = (evento = {}, planos = { ligados: true }) => ({ planos, evento: { id: 'a', plano: 'Gratis', visual: null, cara: null, ...evento } });

test('o aviso aparece uma vez por casamento', () => {
  const onde = aparelho();
  assert.ok(mostrarBoasVindas(casal(), onde));
  viuBoasVindas('a', onde);
  assert.ok(!mostrarBoasVindas(casal(), onde));
  assert.ok(mostrarBoasVindas(casal({ id: 'b' }), onde), 'outro casamento ainda não viu');
});
test('quem já mexeu no convite ou no painel não recebe o aviso, nem o casal de exemplo', () => {
  assert.ok(!mostrarBoasVindas(casal({ visual: 'visual=jornal' }), aparelho()));
  assert.ok(!mostrarBoasVindas(casal({ cara: 'fundo=creme' }), aparelho()));
  assert.ok(!mostrarBoasVindas({ ...casal(), exemplo: true }, aparelho()));
});
test('sem onde guardar, o aviso não aparece toda vez; com lixo guardado, não quebra', () => {
  assert.ok(!mostrarBoasVindas(casal(), null));
  assert.ok(mostrarBoasVindas(casal(), aparelho({ 'boas-vindas': '{ruim' })));
  viuBoasVindas('a', null);
});
test('só promete o que o plano tem', () => {
  assert.deepEqual(oQuePodem(casal()), { quantos: 3, tudo: false });
  assert.deepEqual(oQuePodem(casal({ plano: 'Cerimonia' })), { quantos: 5, tudo: false });
  assert.deepEqual(oQuePodem(casal({ plano: 'FestaCompleta' })), { quantos: 6, tudo: true });
  assert.ok(oQuePodem(casal({}, { ligados: false })).tudo, 'com a venda desligada, tudo está liberado');
});
test('o modelo do site chega inteiro ao convite', () => {
  const v = { ...lerVisual(''), visual: 'cor', cor: '#1f2f55', cor2: '#d8c3a0', letra: 'revista', montagem: 'moldura' }, onde = aparelho({ modelo: escreverVisual(v) });
  const modelo = modeloDoSite(onde);
  assert.deepEqual(lerVisual(juntarVisual(null, mudancasDoModelo(modelo, null))), v);
  assert.deepEqual(lerVisual(juntarVisual('visual=cor&letra=alta', mudancasDoModelo(modelo, 'visual=cor&letra=alta'))), v);
  esquecerModelo(onde);
  assert.equal(modeloDoSite(onde), null);
});
test('o que não é um modelo não vira oferta', () => {
  assert.equal(modeloDoSite(aparelho({ modelo: '<b>oi</b>' })), null);
  assert.equal(modeloDoSite(aparelho({ modelo: 'visual=jornal' })), null);
  assert.equal(modeloDoSite(null), null);
});
