// O painel de exemplo funciona de verdade, só que em memória: nada é enviado nem gravado. As recusas são as mesmas do servidor.
import { maximoDeFotos } from './album.js';
import { juntarVisual } from './visuais.js';
import { lerReais, situacao } from './contas.js';
import { erros } from './erros.js';
import { juntar } from './frases.js';
import { aplicar, escolher, juntarRespostas } from './fornecedores.js';
import { nomeDoConvite } from './festa.js';
import { formas, retratoDe } from './pagamento.js';
import { comLista, mesasNoExemplo } from './painel-exemplo.js';
import { pixNoTexto } from './site.js';
import { comVersao, desenhoDe, maximoDeVersoes } from './versoes.js';

const falha = (codigo) => { throw Object.assign(new Error(erros[codigo]), { codigo }); };
let ultimo = 0;
const novoId = () => `x${++ultimo}`;
const dinheiro = (t, zero = false) => { const v = zero && !String(t ?? '').trim() ? 0 : lerReais(t); return v != null && v <= 1e10 && (zero ? v >= 0 : v > 0) ? v : falha('valor'); };
const texto = (t) => String(t ?? '').trim() || falha('texto'), opcional = (t) => String(t ?? '').trim() || null;
const inteiro = (t, de, ate, erro = 'quantidade') => { const n = Number(t); return Number.isInteger(n) && n >= de && n <= ate ? n : falha(erro); };
const trocar = (l, id, f) => l.map((x) => (x.id === id ? f(x) : x)), sem = (l, id) => l.filter((x) => x.id !== id);
const linhas = (t) => String(t ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
const pessoa = (nome) => ({ id: novoId(), nome: nome.slice(0, 80), resposta: 'Pendente', restricao: null, mesaId: null, cadeira: null });

function lerItem(c) {
  const porPessoa = c.porPessoa ? dinheiro(c.porPessoa) : null, unidades = c.unidades ? inteiro(c.unidades, 1, 5000) : null;
  return { nome: texto(c.descricao), fornecedor: opcional(c.fornecedor), contato: opcional(c.contato), previsto: dinheiro(c.previsto, true), porPessoa, fixo: porPessoa ? dinheiro(c.fixo, true) : 0, unidades, nomes: linhas(c.nomes) };
}
const lerFornecedor = (c) => semExagero({ tipo: c.tipo || 'outro', nome: texto(c.nome), contato: opcional(c.contato), cnpj: opcional(c.cnpj)?.replace(/[^0-9a-z]/gi, '').toUpperCase() ?? null, preco: c.preco ? dinheiro(c.preco) : null, porPessoa: c.porPessoa === 'sim', porFora: dinheiro(c.porFora, true), reuniaoDia: c.reuniaoDia || null, reuniaoHora: c.reuniaoHora ? (c.reuniaoDia ? c.reuniaoHora : falha('horasemdia')) : null, nota: opcional(c.nota) });
const semExagero = (f) => ((f.preco ?? 0) + f.porFora > 1e10 ? falha('valor') : f);
const lerPresente = (c, hoje) => {
  const de = c.lojaDe ? dinheiro(c.lojaDe) : null, ate = c.lojaAte ? dinheiro(c.lojaAte) : de;
  if (c.livre === 'sim' && dinheiro(c.valor) > 5e6) falha('minimolivre');
  return { nome: texto(c.nome), descricao: opcional(c.descricao), valor: dinheiro(c.valor), partes: c.livre === 'sim' ? 500 : inteiro(c.partes, 1, 500), valorLivre: c.livre === 'sim', link: c.link || null, loja: de && c.livre !== 'sim' ? { de: Math.min(de, ate), ate: Math.max(de, ate), vistoEm: c.lojaVistoEm || hoje } : null, ...('foto' in c && { foto: c.foto || null }) };
};
/** Nome e descrição aparecem para os convidados: chave Pix neles é recusada. Só confere o que mudou. */
const semChave = (novo, antes = {}) => (['nome', 'descricao'].some((k) => novo[k] && novo[k] !== antes[k] && pixNoTexto(novo[k])) ? falha('pixnotexto') : novo);
/** Proposta nova de quem já foi escolhido muda a festa junto. Corrigir só o nome ou o telefone não mexe no valor. */
function mudarProposta(d, id, campos) {
  const antes = d.fornecedores.find((f) => f.id === id), f = { ...antes, ...campos }, escolhido = antes.situacao === 'Escolhido', mudou = ['preco', 'porPessoa', 'porFora'].some((k) => antes[k] !== f[k]);
  const novo = { ...d, fornecedores: trocar(d.fornecedores, id, () => f) };
  return escolhido && mudou ? aplicar(novo, f) : novo;
}
function mover(l, id, para) {
  const de = l.findIndex((x) => x.id === id), resto = sem(l, id), n = Number(para);
  resto.splice(para !== 'cima' && Number.isInteger(n) ? Math.min(Math.max(n, 1), l.length) - 1 : Math.max(0, de - 1), 0, l[de]);
  return resto;
}

const rotas = [
  [/^\/aportes$/, (d, c) => { const a = { id: c.id ?? novoId(), quem: texto(c.quem), valor: dinheiro(c.valor), data: c.data > d.hoje ? falha('futuro') : c.data, nota: opcional(c.nota), tipo: c.tipo ?? 'Guardado' }; return { ...d, aportes: d.aportes.some((x) => x.id === a.id) ? trocar(d.aportes, a.id, () => a) : [a, ...d.aportes] }; }],
  [/^\/aportes\/([^/]+)\/excluir$/, (d, c, id) => ({ ...d, aportes: sem(d.aportes, id), presentes: d.presentes.map((x) => ({ ...x, promessas: trocar(x.promessas, id, (p) => ({ ...p, recebidaEm: null })) })) })],
  [/^\/saldo$/, (d, c) => {
    const v = lerReais(c.saldo) ?? falha('valor'), mudou = v - situacao(d).caixa;
    if (mudou && (mudou < 0) !== (c.foi === 'Retirada')) falha('saldo');
    return { ...d, evento: { ...d.evento, conferidoEm: d.hoje }, aportes: mudou ? [{ id: novoId(), quem: c.quem, valor: mudou, data: d.hoje, nota: 'Saldo conferido', tipo: c.foi }, ...d.aportes] : d.aportes };
  }],
  [/^\/guardar$/, (d, c) => {
    const porcento = c.rende === 'Cdi' ? (lerReais(c.porcento) ?? 0) / 100 : 100;
    if (!(porcento >= 10 && porcento <= 300)) falha('porcento');
    if (c.soSeFaltar === 'sim') return { ...d, evento: { ...d.evento, porMes: d.evento.porMes > 0 ? d.evento.porMes : dinheiro(c.porMes, true) } };
    return { ...d, evento: { ...d.evento, ...('porMes' in c && { porMes: dinheiro(c.porMes, true) }), ...('onde' in c && { ondeGuarda: opcional(c.onde) }), ...('rende' in c && { rende: c.rende, porcentoDoCdi: porcento }) } };
  }],
  [/^\/ajustes$/, (d, c) => {
    // Só muda o campo que veio, como no servidor.
    const e = { ...d.evento, ...('nome' in c && { nome: texto(c.nome) }), ...('data' in c && { data: c.data || null }), ...('meta' in c && { meta: dinheiro(c.meta, true) }), ...('cara' in c && { cara: c.cara ? juntarVisual(d.evento.cara, c.cara) : null }) };
    if (e.nome !== d.evento.nome && pixNoTexto(e.nome)) falha('pixnotexto');
    if (e.publicado && !e.data) falha('semdata');
    return { ...d, evento: { ...e, confirmarAte: e.data && e.confirmarAte > e.data ? e.data : e.confirmarAte } };
  }],
  [/^\/pessoas\/([^/]+)\/tirar$/, (d, c, id) => {
    if (!d.evento.membros.find((m) => m.id === id)?.podeTirar) falha(d.evento.membros.some((m) => m.criou) ? 'naopode' : 'semcriador');
    if (!c.senha) falha('senha');
    const membros = sem(d.evento.membros, id);
    return { ...d, buffet: null, evento: { ...d.evento, membros, pessoas: membros.map((m) => m.nome) } };   // a pessoa podia ter guardado o link do buffet
  }],
  [/^\/site$/, (d, c) => {
    // Só muda o campo que veio, como no servidor.
    // O endereço que a tela sugeriu, e ninguém digitou, não troca o que já está gravado.
    const comEndereco = 'endereco' in c && !(c.sugerido === 'sim' && d.evento.endereco), e = { ...d.evento, ...Object.fromEntries(['recado', 'hora', 'confirmarAte', 'local', 'enderecoDoLocal', 'traje', 'comoPresentear'].filter((k) => k in c).map((k) => [k, opcional(c[k])])) };
    if (comEndereco) e.endereco = c.endereco.trim().toLowerCase();
    if ('visual' in c) e.visual = c.visual ? juntarVisual(e.visual, c.visual) : null;
    if ('publicado' in c) e.publicado = c.publicado === 'sim';
    if (['comoPresentear', 'recado', 'local', 'enderecoDoLocal', 'traje'].some((k) => e[k] && e[k] !== d.evento[k] && pixNoTexto(e[k]))) falha('pixnotexto');
    if ((comEndereco || e.publicado) && !/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(e.endereco ?? '')) falha('endereco');
    if (e.publicado && !e.data) falha('semdata');
    if (e.data && e.confirmarAte > e.data) falha('prazodepois');
    return { ...d, evento: e };
  }],
  [/^\/orcamento$/, (d, c) => ({ ...d, itens: [...sem(d.itens, c.id), { id: c.id ?? novoId(), categoria: 'Festa', contratado: null, minimo: 1, parcelas: [], ...lerItem(c) }] })],
  [/^\/orcamento\/([^/]+)$/, (d, c, id) => ({ ...d, itens: trocar(d.itens, id, (i) => ({ ...i, ...lerItem(c) })) })],
  [/^\/orcamento\/([^/]+)\/contrato$/, (antes, c, id) => {
    const quem = c.fornecedor && antes.fornecedores.find((f) => f.id === c.fornecedor && f.itemId === id), d = quem ? escolher(antes, quem) : antes;
    if (c.forma && !formas[c.forma]) falha('texto');
    const como = { forma: c.forma || null, aVista: c.avista ? dinheiro(c.avista) : null }, contratadas = (i) => (i.porPessoa == null ? null : c.pessoas ? inteiro(c.pessoas, 1, 5000, 'quantidade') : i.contratadas ?? null);
    const lista = c.lista ? JSON.parse(c.lista) : [];
    if (!lista.length || lista.length > 60 || lista.some((p) => !(p.centavos > 0) || !p.vence)) falha('parcelas');
    return { ...d, itens: trocar(d.itens, id, (i) => {
      if (como.aVista > lista.reduce((s, p) => s + p.centavos, 0)) falha('valor');
      if ((c.antes ?? '') !== retratoDe(i)) falha('mudoupagamento');
      return { ...i, ...como, contratado: lista.reduce((s, p) => s + p.centavos, 0), contratadas: contratadas(i), parcelas: lista.map((p, n) => ({ id: novoId(), numero: n + 1, valor: p.centavos, vencimento: p.vence, porFora: !!(p.pago && p.porFora), pagoEm: p.pago ? (p.pagoEm && p.pagoEm <= d.hoje ? p.pagoEm : null) ?? i.parcelas.find((x) => x.id === p.id)?.pagoEm ?? (p.vence < d.hoje ? p.vence : d.hoje) : null })) };
    }) };
  }],
  [/^\/orcamento\/([^/]+)\/contrato\/excluir$/, (d, c, id) => ({ ...d, itens: trocar(d.itens, id, (i) => (i.parcelas.some((p) => p.pagoEm) ? falha('pago') : i.contratado != null && (c?.antes ?? '') !== retratoDe(i) ? falha('mudoupagamento') : { ...i, contratado: null, contratadas: null, forma: null, aVista: null, parcelas: [] })) })],
  [/^\/orcamento\/([^/]+)\/pessoas$/, (d, c, id) => ({ ...d, itens: trocar(d.itens, id, (i) => ({ ...i, contratadas: inteiro(c.pessoas, 1, 5000, 'quantidade') })) })],
  [/^\/orcamento\/([^/]+)\/excluir$/, (d, c, id) => (d.itens.find((i) => i.id === id)?.parcelas.some((p) => p.pagoEm) ? falha('pago') : { ...d, itens: sem(d.itens, id), fornecedores: d.fornecedores.filter((f) => f.itemId !== id) })],
  [/^\/orcamento\/([^/]+)\/mover$/, (d, c, id) => ({ ...d, itens: mover(d.itens, id, c.para) })],
  [/^\/parcelas\/([^/]+)$/, (d, c, id) => ({ ...d, itens: d.itens.map((i) => ({ ...i, parcelas: trocar(i.parcelas, id, (p) => ({ ...p, pagoEm: c.pago !== 'sim' ? null : c.pagoEm && c.pagoEm <= d.hoje ? c.pagoEm : p.pagoEm ?? d.hoje, porFora: 'porFora' in c ? c.porFora === 'sim' : !!p.porFora })) })) })],
  [/^\/fornecedores$/, (d, c) => {
    const novo = c.item ? null : { id: novoId(), categoria: 'Festa', contratado: null, minimo: 1, parcelas: [], ...lerItem({ descricao: c.novoItem }) };
    return { ...d, itens: novo ? [...d.itens, novo] : d.itens, fornecedores: [...d.fornecedores, { id: c.id ?? novoId(), itemId: c.item || novo.id, situacao: 'Pensando', respostas: [], ...lerFornecedor(c) }] };
  }],
  [/^\/fornecedores\/cnpj$/, () => { throw new Error('A consulta de CNPJ funciona na conta de vocês. Aqui os fornecedores são inventados.'); }],
  [/^\/fornecedores\/([^/]+)$/, (d, c, id) => mudarProposta(d, id, lerFornecedor(c))],
  [/^\/fornecedores\/([^/]+)\/proposta$/, (d, c, id) => { const f = d.fornecedores.find((x) => x.id === id); return mudarProposta(d, id, semExagero({ preco: 'preco' in c ? (c.preco ? dinheiro(c.preco) : null) : f.preco, porFora: 'porFora' in c ? dinheiro(c.porFora, true) : f.porFora })); }],
  [/^\/fornecedores\/([^/]+)\/situacao$/, (d, c, id) => ({ ...d, fornecedores: trocar(d.fornecedores, id, (f) => ({ ...f, situacao: c.para })) })],
  [/^\/fornecedores\/([^/]+)\/respostas$/, (d, c, id) => ({ ...d, fornecedores: trocar(d.fornecedores, id, (f) => {
    let l = f.respostas;
    for (const n of JSON.parse(c.respostas)) { const tem = l.find((y) => y.p === n.p), x = { p: n.p, r: juntarRespostas(tem?.r ?? '', n.r.trim(), n.antes?.trim()), minha: !!n.minha }; l = !x.r && !x.minha ? l.filter((y) => y.p !== x.p) : tem ? l.map((y) => (y.p === x.p ? x : y)) : [...l, x]; }
    return { ...f, respostas: l };
  }) })],
  [/^\/fornecedores\/([^/]+)\/escolher$/, (d, c, id) => escolher(d, d.fornecedores.find((f) => f.id === id))],
  [/^\/fornecedores\/([^/]+)\/excluir$/, (d, c, id) => ({ ...d, fornecedores: sem(d.fornecedores, id) })],
  [/^\/convites$/, (d, c) => {
    const novos = linhas(texto(c.lista)).map((l) => l.split(/[,;]/).map((n) => n.trim()).filter(Boolean)).filter((l) => l.length);
    if (!novos.length) falha('texto');
    if (novos.some((l) => l.length > 20)) falha('pessoas');
    if (novos.flat().some(pixNoTexto)) falha('nomecomchave');
    return { ...d, convites: [...d.convites, ...novos.map((l) => ({ id: novoId(), nome: nomeDoConvite(l), codigo: 'exemplo', recado: null, respondidoEm: null, pessoas: l.map(pessoa) }))] };
  }],
  [/^\/convites\/([^/]+)$/, (d, c, id) => ({ ...d, convites: trocar(d.convites, id, (v) => {
    const pessoas = v.pessoas.filter((p) => c[`p_${p.id}`] == null || c[`p_${p.id}`].trim()).map((p) => {
      const resposta = c[`r_${p.id}`] ?? p.resposta;
      return { ...p, nome: opcional(c[`p_${p.id}`]) ?? p.nome, resposta, restricao: `c_${p.id}` in c ? opcional(c[`c_${p.id}`]) : p.restricao, ...(resposta === 'NaoVai' && { mesaId: null, cadeira: null }) };
    });
    const todas = [...pessoas, ...linhas(c.novas).map(pessoa)], nome = 'nome' in c ? texto(c.nome) : v.nome, tinha = [v.nome, ...v.pessoas.map((p) => p.nome)];
    if ([nome, ...todas.map((p) => p.nome)].some((x) => !tinha.includes(x) && pixNoTexto(x))) falha('nomecomchave');
    return todas.length && todas.length <= 20 ? { ...v, nome, pessoas: todas } : falha('pessoas');
  }) })],
  [/^\/convites\/([^/]+)\/link$/, (d) => d],   // o link do exemplo é um só
  [/^\/convites\/([^/]+)\/mover$/, (d, c, id) => ({ ...d, convites: mover(d.convites, id, c.para) })],
  [/^\/convites\/([^/]+)\/excluir$/, (d, c, id) => (d.presentes.some((p) => p.promessas.some((x) => x.conviteId === id)) ? falha('promessa') : { ...d, convites: sem(d.convites, id) })],
  [/^\/versoes$/, (d, c) => (d.versoes.length >= maximoDeVersoes ? falha('muitasversoes') : !d.salao.some((p) => p.lugares > 0) ? falha('semsalao') : { ...d, versoes: [...d.versoes, { id: c.id ?? novoId(), nome: texto(c.nome), numero: 1, ...desenhoDe(d) }] })],
  [/^\/versoes\/([^/]+)$/, (d, c, id) => ({ ...d, versoes: trocar(d.versoes, id, (v) => (Number(c.numero) !== v.numero ? falha('versao') : { ...v, ...('nome' in c && { nome: texto(c.nome) }), ...('desenho' in c && { ...JSON.parse(c.desenho), numero: v.numero + 1 }) })) })],
  [/^\/versoes\/([^/]+)\/usar$/, (d, c, id) => {
    const v = d.versoes.find((x) => x.id === id) ?? falha('sumiu'); if (Number(c.numero) !== v.numero) falha('versao');
    // Salão vazio não tem o que guardar: a versão usada sai da lista.
    return { ...comVersao(d, v), evento: { ...d.evento, nomeDoSalao: v.nome }, versoes: !d.salao.length ? sem(d.versoes, id) : trocar(d.versoes, id, () => ({ id, nome: d.evento.nomeDoSalao ?? 'Salão de antes', numero: v.numero + 1, ...desenhoDe(d) })) };
  }],
  [/^\/versoes\/([^/]+)\/excluir$/, (d, c, id) => (d.versoes.some((v) => v.id === id && v.numero !== Number(c.numero)) ? falha('versao') : { ...d, versoes: sem(d.versoes, id) })],
  [/^\/buffet$/, (d, c) => (c.link !== 'nao' && !d.evento.data ? falha('buffetsemdata') : c.link !== 'nao' && (Date.parse(d.hoje) - Date.parse(d.evento.data)) / 864e5 > 7 ? falha('buffetfim') : { ...d, buffet: c.link === 'nao' ? null : 'exemplo' })],
  [/^\/album$/, (d, c) => (d.album.length >= maximoDeFotos ? falha('muitasfotos') : { ...d, album: [...sem(d.album, c.id), { id: c.id ?? novoId(), foto: c.previa, proporcao: Number(c.proporcao) || 1000 }] })],
  [/^\/album\/([^/]+)\/mover$/, (d, c, id) => ({ ...d, album: mover(d.album, id, c.para) })],
  [/^\/album\/([^/]+)\/excluir$/, (d, c, id) => ({ ...d, album: sem(d.album, id) })],
  [/^\/presentes$/, (d, c) => ({ ...d, presentes: [...d.presentes, { id: c.id ?? novoId(), foto: null, promessas: [], ...semChave(lerPresente(c, d.hoje)) }] })],
  [/^\/presentes\/varios$/, (d, c) => ({ ...d, presentes: [...d.presentes, ...JSON.parse(c.lista).map((x) => ({ id: x.id, promessas: [], ...semChave(lerPresente(x, d.hoje)) }))] })],
  [/^\/presentes\/([^/]+)\/foto$/, (d, c, id) => ({ ...d, presentes: trocar(d.presentes, id, (p) => ({ ...p, foto: c.previa })) })],
  [/^\/pix$/, (d, c) => {
    if (c.acao === 'tirar') return { ...d, evento: { ...d.evento, pix: null } };
    const chave = texto(c.chave), [antes, depois] = chave.split('@');
    return { ...d, evento: { ...d.evento, pix: { nome: texto(c.nome), tipo: c.tipo, chave: depois ? `${antes.slice(0, 2)}…@${depois}` : `${chave.slice(0, 3)}…${chave.slice(-2)}`, quem: 'Marina', minha: true } } };
  }],
  [/^\/presentes\/([^/]+)$/, (d, c, id) => ({ ...d, presentes: trocar(d.presentes, id, (p) => { const novo = semChave(lerPresente(c, d.hoje), p); return novo.partes < p.promessas.reduce((s, x) => s + x.partes, 0) ? falha('partes') : { ...p, ...novo }; }) })],
  [/^\/presentes\/([^/]+)\/excluir$/, (d, c, id) => (d.presentes.find((p) => p.id === id)?.promessas.length ? falha('promessa') : { ...d, presentes: sem(d.presentes, id) })],
  [/^\/promessas\/([^/]+)$/, (d, c, id) => {
    const p = d.presentes.flatMap((x) => x.promessas.map((y) => ({ ...y, presente: x.nome }))).find((x) => x.id === id), sim = c.recebido === 'sim', aportes = sem(d.aportes, id);
    return { ...d, presentes: d.presentes.map((x) => ({ ...x, promessas: trocar(x.promessas, id, (y) => ({ ...y, recebidaEm: sim ? d.hoje : null, ...(c.recebido === 'procurar' && { avisadaEm: null, naoAchadaEm: y.avisadaEm ? d.hoje : y.naoAchadaEm }) })) })),
      aportes: sim ? [{ id, quem: d.convites.find((v) => v.id === p.conviteId).nome, valor: p.valor, data: d.hoje, nota: `Presente: ${p.presente}`, presente: true }, ...aportes] : aportes };
  }],
  [/^\/promessas\/([^/]+)\/soltar$/, (d, c, id) => (d.presentes.some((x) => x.promessas.some((y) => y.id === id && (y.avisadaEm || y.recebidaEm || y.naoAchadaEm))) ? falha('avisou') : { ...d, presentes: d.presentes.map((x) => ({ ...x, promessas: sem(x.promessas, id) })) })],
  [/^\/promessas\/([^/]+)\/excluir$/, (d, c, id) => { const p = d.presentes.flatMap((x) => x.promessas).find((x) => x.id === id); return p?.recebidaEm ? falha('recebido') : p?.avisadaEm ? falha('avisou') : { ...d, presentes: d.presentes.map((x) => ({ ...x, promessas: sem(x.promessas, id) })) }; }],
];

export function agirNoExemplo(d, caminho, campos = {}) {
  // O nome da mesa também aparece para o convidado.
  if (/^\/(salao|versoes)(\/[^/]+)?$/.test(caminho) && [/^\/salao/.test(caminho) && campos?.nome, ...(campos?.pecas ? JSON.parse(campos.pecas) : campos?.desenho ? JSON.parse(campos.desenho).pecas ?? [] : []).map((p) => p.nome)].some((x) => x && pixNoTexto(x))) falha('nomecomchave');
  const c = campos ?? {}, mesas = mesasNoExemplo(d, caminho, c);
  if (mesas) return mesas;
  for (const [rota, faz] of rotas) { const m = rota.exec(caminho); if (m) return comLista(faz(d, c, m[1])); }
  throw new Error('Isto só funciona na conta de vocês. Dá para criar uma de graça.');
}
