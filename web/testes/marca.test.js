import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { letrasDoLogo, marca } from '../src/lib/marca.js';

test('o logo sai do nome, com o ponto de ouro no último "i"', () => {
  assert.deepEqual(letrasDoLogo('Daqui ao Altar'), { antes: 'daqu', i: true, depois: ' ao altar' });
  assert.deepEqual(letrasDoLogo('Sim e Ponto'), { antes: 's', i: true, depois: 'm e ponto' });
  assert.deepEqual(letrasDoLogo('Casa Boa'), { antes: 'casa boa', i: false, depois: '' });
});
test('trocar o nome em marca.js troca no site inteiro', () => {
  const quem = readdirSync('src', { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.(jsx?|astro|css)$/.test(f.name)).map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/')).filter((f) => readFileSync(f, 'utf8').toLowerCase().includes(marca.nome.toLowerCase()));
  assert.deepEqual(quem, ['src/lib/marca.js']);
});
test('o nome dos e-mails é o mesmo do site', () => {
  assert.equal(JSON.parse(readFileSync('../src/Plataforma.Web/appsettings.json', 'utf8').replace(/^\uFEFF/, '')).Marca.Nome, marca.nome);
});
test('a página de privacidade cita cada serviço de fora que o servidor procura', () => {
  const pasta = '../src/Plataforma.Web', codigo = readdirSync(pasta, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.cs$|^appsettings\.json$/.test(f.name) && !/[\\/](bin|obj|Migrations)([\\/]|$)/.test(f.parentPath)).map((f) => readFileSync(`${f.parentPath}/${f.name}`, 'utf8')).join('\n');
  const nomes = { 'brasilapi.com.br': 'BrasilAPI', 'api.brevo.com': 'Brevo', 'api.cloudinary.com': 'Cloudinary', 'res.cloudinary.com': 'Cloudinary', 'api.bcb.gov.br': 'Banco Central' }, pagina = readFileSync('src/pages/privacidade.astro', 'utf8');
  const procurados = [...new Set([...codigo.matchAll(/https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/g)].map((m) => m[1]))];
  assert.ok(procurados.length >= 4);
  for (const x of procurados) assert.ok(nomes[x] && pagina.includes(nomes[x]), `falta dizer que o servidor fala com ${x}`);
});
