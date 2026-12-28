import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { painelDeExemplo } from '../src/lib/painel-exemplo.js';
import { lerCara } from '../src/lib/cara.js';
import { situacao } from '../src/lib/contas.js';

// Os outros testes só olham as contas. Este desenha cada tela do painel de verdade: se uma delas quebrar ao abrir, falha aqui.
let vite, telas, desenhar;
before(async () => {
  globalThis.location = new URL('http://localhost/painel'); globalThis.localStorage = {};
  vite = await createServer({ configFile: false, root: fileURLToPath(new URL('..', import.meta.url)), appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true }, oxc: { jsx: { runtime: 'automatic' } } });
  const [{ createElement }, { renderToString }] = await Promise.all([import('react'), import('react-dom/server')]);
  ({ telas } = await vite.ssrLoadModule('/src/ilhas/painel/Painel.jsx'));
  desenhar = (Tela, p) => renderToString(createElement(Tela, p));
});
after(() => vite?.close());

const nada = () => {}, precos = { cerimonia: 1000, festaCompleta: 2000 };
const casos = [['exemplo', undefined, 'FestaCompleta'], ['chave desligada', { ligados: false, teste: false, precos }, 'FestaCompleta'], ...['Gratis', 'Cerimonia', 'FestaCompleta'].map((p) => [`plano ${p}`, { ligados: true, teste: false, precos }, p])];
const vazio = { itens: [], fornecedores: [], convites: [], salao: [], presentes: [], aportes: [] };

for (const [nome, planos, plano] of casos) for (const novo of [false, true]) test(`todas as telas do painel abrem: ${nome}${novo ? ', casal que acabou de chegar' : ''}`, () => {
  const cheio = painelDeExemplo(), d = { ...cheio, ...(novo && vazio), planos, evento: { ...cheio.evento, plano, visual: plano === 'FestaCompleta' ? 'visual=cor&cor=0f5c47' : null } };
  if (planos) delete d.exemplo;
  const p = { d, s: situacao(d), cara: lerCara(null), prova: '', provar: nada, enviando: false, setEnviando: nada, abrir: nada, ir: nada, agir: nada, fazer: nada, subir: nada, pagar: nada, avisar: nada };
  for (const [id, { Tela }] of Object.entries(telas)) {
    let html; assert.doesNotThrow(() => { html = desenhar(Tela, p); }, `a tela ${id} não abre`);
    assert.match(html, /<h1/, `a tela ${id} abriu sem título`);
    if (id === 'site') assert.equal(html.match(/id="cara-do-convite"/g)?.length, 1, 'a escolha do visual aparece uma vez só');
  }
});
