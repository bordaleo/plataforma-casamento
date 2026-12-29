import { erros } from './erros.js';

let token, dono;

/** O que cada janela mandou e ficou sem resposta. A conexão pode ter caído depois de gravar: no envio seguinte isto vai junto, e o servidor sabe que quem mudou foi esta mesma pessoa. */
const pendentes = new Map();
/** O próximo envio da janela, com os que ficaram sem resposta. Um campo que tinha ido e voltou a ser como era vai de novo: aquele envio pode ter gravado. */
export function comOsPendentes(campos, antes) {
  if (!antes?.length) return campos;
  const voltou = {};
  for (const x of antes) for (const k of Object.keys(x)) { const c = k.startsWith('de_') && k.slice(3); if (c && c in x && !(c in campos)) Object.assign(voltou, { [c]: x[k], [k]: x[k] }); }
  return { ...voltou, ...campos, semResposta: JSON.stringify(antes) };
}
const semAResposta = (texto) => Object.assign(new Error(texto), { semResposta: true });
const deOutraPessoa = ['mudouaqui', 'mudouconvite', 'mudouproposta', 'mudoupagamento', 'jarespondido'];
const compara = (campos) => campos.id && ('versao' in campos || 'ficou' in campos || Object.keys(campos).some((k) => k.startsWith('de_')));

export async function pedir(caminho) {
  const r = await fetch('/api' + caminho, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw Object.assign(new Error('pedido'), { status: r.status });
  const dados = await r.json();
  if (dados.token) { token = dados.token; dono = dados.id; }
  return dados;
}

/** O servidor respondeu que esta conta não é mais da pessoa. Sem rede não há resposta, e nada se conclui. */
export const saiuDaConta = (erro) => erro?.status === 404;

/** Envia um formulário. Devolve para onde o servidor mandou ir ou lança um erro já em português. */
export async function enviar(caminho, campos = {}) {
  const chave = `${caminho} ${campos.id}`, antes = pendentes.get(chave) ?? [];
  if (!antes.length && !compara(campos)) return mandar(caminho, campos);
  const vai = comOsPendentes(campos, antes);
  try { const r = await mandar(caminho, vai); pendentes.delete(chave); return r; }
  catch (x) {
    if (x.semResposta) { const { semResposta: _, ...foi } = vai; pendentes.set(chave, [...antes, foi].slice(-5)); }
    else if (deOutraPessoa.includes(x.codigo)) pendentes.delete(chave);   // outra pessoa gravou depois: a conta recomeça do que ela deixou
    throw x;
  }
}

async function mandar(caminho, campos, repetindo = false) {
  if (!token) await pedir('/eu').catch(() => {});
  const corpo = Object.values(campos).some((v) => v instanceof File) ? new FormData() : new URLSearchParams();
  corpo.set('__RequestVerificationToken', token ?? '');
  for (const [k, v] of Object.entries(campos)) if (v != null) corpo.set(k, v);
  let r;
  try { r = await fetch('/api' + caminho, { method: 'POST', body: corpo }); }
  catch { throw semAResposta('A conexão falhou. Podem tocar de novo: nada entra duas vezes.'); }
  if (r.status === 401) throw Object.assign(new Error('A sessão terminou. Entrem de novo em outra aba e voltem aqui: o que está escrito continua.'), { status: 401 });
  if (r.status === 400 && !repetindo) {   // o código de segurança venceu: busca outro, se a conta ainda for a mesma
    const antes = dono;
    await pedir('/eu').catch(() => {});
    if (dono === antes) return mandar(caminho, campos, true);
  }
  if (r.status === 409) throw Object.assign(new Error('Outra pessoa mexeu nisto agora mesmo. Confiram como ficou e tentem de novo.'), { codigo: 'conflito' });
  if (r.status === 429) throw new Error('Muitas tentativas seguidas. Esperem um minuto.');
  if (r.status === 404) throw Object.assign(new Error(erros.sumiu), { codigo: 'sumiu' });   // tentar de novo não traz de volta o que foi apagado
  if (!r.ok) throw semAResposta('Não deu para salvar. Tentem de novo.');
  if (r.status === 200) return r.json();   // só responde, sem gravar nada
  const para = r.headers.get('X-Para') ?? '/', erro = new URL(para, location.origin).searchParams.get('erro');
  if (erro) throw Object.assign(new Error(erros[erro] ?? 'Não deu para salvar. Confiram os campos.'), { codigo: erro });
  return para;
}
