import { erros } from './erros.js';

let token, dono;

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
export async function enviar(caminho, campos = {}, repetindo = false) {
  if (!token) await pedir('/eu').catch(() => {});
  const corpo = Object.values(campos).some((v) => v instanceof File) ? new FormData() : new URLSearchParams();
  corpo.set('__RequestVerificationToken', token ?? '');
  for (const [k, v] of Object.entries(campos)) if (v != null) corpo.set(k, v);
  let r;
  try { r = await fetch('/api' + caminho, { method: 'POST', body: corpo }); }
  catch { throw new Error('A conexão falhou. Podem tocar de novo: nada entra duas vezes.'); }
  if (r.status === 401) throw Object.assign(new Error('A sessão terminou. Entrem de novo em outra aba e voltem aqui: o que está escrito continua.'), { status: 401 });
  if (r.status === 400 && !repetindo) {   // o código de segurança venceu: busca outro, se a conta ainda for a mesma
    const antes = dono;
    await pedir('/eu').catch(() => {});
    if (dono === antes) return enviar(caminho, campos, true);
  }
  if (r.status === 409) throw Object.assign(new Error('Outra pessoa mexeu nisto agora mesmo. Confiram como ficou e tentem de novo.'), { codigo: 'conflito' });
  if (r.status === 429) throw new Error('Muitas tentativas seguidas. Esperem um minuto.');
  if (r.status === 404) throw Object.assign(new Error(erros.sumiu), { codigo: 'sumiu' });   // tentar de novo não traz de volta o que foi apagado
  if (!r.ok) throw new Error('Não deu para salvar. Tentem de novo.');
  if (r.status === 200) return r.json();   // só responde, sem gravar nada
  const para = r.headers.get('X-Para') ?? '/', erro = new URL(para, location.origin).searchParams.get('erro');
  if (erro) throw Object.assign(new Error(erros[erro] ?? 'Não deu para salvar. Confiram os campos.'), { codigo: erro });
  return para;
}
