import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { agirNoExemplo } from '../src/lib/agir-no-exemplo.js';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';
import { ajustes, contraste, corDe, cores, entreNomes, escreverVisual, juntarVisual, lerVisual, marcasDe, mudarVisual, tonsDe, umaIdeia, visuais, visualDe } from '../src/lib/visuais.js';

test('um visual desconhecido vira o Nossa cor, o nosso modelo', () => {
  for (const id of [undefined, null, '', 'nada', 'bossa', '"><script>']) assert.equal(visualDe(id), 'cor');
  for (const v of visuais) assert.equal(visualDe(v.id), v.id);
});

test('cada visual tem estilo próprio, e nome que não se repete', () => {
  const css = readFileSync(new URL('../src/estilos/visuais.css', import.meta.url), 'utf8');
  for (const v of visuais.filter((x) => x.id !== 'cartaz')) assert.ok(css.includes(`[data-visual=${v.id}] {`), v.id);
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

test('o visual vai e volta do texto sem perder nada, e o padrão é vazio', () => {
  assert.equal(escreverVisual(lerVisual('')), ''); assert.equal(escreverVisual(lerVisual(null)), '');
  for (const [k, { opcoes }] of Object.entries(ajustes)) for (const [x] of opcoes) assert.equal(lerVisual(escreverVisual({ ...lerVisual('visual=cor'), [k]: x }))[k], x);
  let n = 0; const sorte = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647;
  // A mesma regra do servidor: o que a tela escreve, ele aceita.
  const cs = readFileSync('../src/Plataforma.Web/Rotas/Aparencia.cs', 'utf8'), regra = new RegExp(/GeneratedRegex\(@"([^"]+)"\)\]\s+private static partial Regex Aceito/.exec(cs)[1].replace('\\z', '$'));
  for (let i = 0; i < 300; i++) { const v = umaIdeia({ cor: cores[i % 10].cor, cor2: i % 3 ? '' : '#123456' }, sorte), t = escreverVisual(v); assert.deepEqual(lerVisual(t), v); assert.match(t, regra); assert.ok(t.length <= 200); assert.notEqual(v.cor, v.cor2); }
});
test('texto estranho no visual vira o padrão, e trocar de visual guarda os ajustes', () => {
  assert.deepEqual(lerVisual('visual=x&cor=red&cor2=url(a)&letra=%22%3E&montagem=toString&foto=__proto__'), lerVisual(''));
  const v = lerVisual('visual=cor&cor=1f2f55&letra=alta&entre=ecom');
  assert.equal(entreNomes(v), '&'); assert.equal(marcasDe(v)['data-letra'], 'alta');
  const outro = lerVisual(escreverVisual({ ...v, visual: 'jornal' }));
  assert.equal(entreNomes(outro), 'e'); assert.deepEqual(Object.keys(marcasDe(outro)), ['data-visual']); assert.equal(outro.letra, 'alta');
});
test('no exemplo, salvar o visual não mexe no resto', () => {
  const d = painelDeExemplo(), e = agirNoExemplo(d, '/site', { visual: 'visual=cor&cor=1f2f55' }).evento;
  assert.deepEqual(e, { ...d.evento, visual: 'visual=cor&cor=1f2f55' }); assert.equal(agirNoExemplo(d, '/site', { visual: '' }).evento.visual, null);
});

test('duas pessoas mexendo ao mesmo tempo: cada uma manda só o que trocou', () => {
  const salvo = 'visual=cor&letra=alta&cor2=d8c3a0';
  const a = mudarVisual('', salvo, { cor: '#1f2f55' }), b = mudarVisual('', salvo, { estampa: 'xadrez', cor2: '' });
  assert.equal(a, 'cor=1f2f55'); assert.equal(b, 'estampa=xadrez&cor2=sem');
  const v = lerVisual(juntarVisual(juntarVisual(salvo, a), b));
  assert.deepEqual([v.cor, v.estampa, v.cor2, v.letra], ['#1f2f55', 'xadrez', '', 'alta']);
  assert.equal(mudarVisual('estampa=xadrez', salvo, { estampa: 'liso' }, true), 'estampa=liso');   // com o envio no ar, desfazer continua valendo
  assert.equal(mudarVisual(a, salvo, { cor: cores[0].cor }), '');   // voltar ao que está salvo deixa de ser mudança
});
test('fundo, estampa e letra aparecem em qualquer cor, até no branco e no preto', () => {
  for (const c of ['#ffffff', '#fff7c0', '#fdfdfd', '#000000', '#0a0a0a', '#f4f4f4', '#f00000', '#ff0000', '#e60a00', ...cores.map((x) => x.cor)]) {
    const t = tonsDe(c);
    assert.ok(contraste(t.risco, t.cor) >= 1.08, c + ' risco'); assert.ok(contraste(t.clara, t.papel) >= 1.06, c + ' clara');
    assert.ok(contraste(t.sobre, t.risco) >= 4.5 && contraste(t.sobre, t.cor) >= 4.5, c + ' letra');
  }
});
test('a letra se lê sobre a estampa em toda a roda de cores', () => {
  const h = (n) => n.toString(16).padStart(2, '0');
  for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) { const c = '#' + h(r) + h(g) + h(b), t = tonsDe(c); assert.ok(contraste(t.sobre, t.risco) >= 4.5 && contraste(t.sobre, t.cor) >= 4.5 && contraste(t.risco, t.cor) >= 1.08, c); }
});
test('o recorte da foto só vale onde o casal consegue mudar', () => {
  for (const [m, espera] of [['lado', 'oval'], ['moldura', 'oval'], ['cheia', 'reta'], ['letras', 'reta']]) assert.equal(marcasDe(lerVisual('visual=cor&foto=oval&montagem=' + m))['data-foto'], espera);
});
