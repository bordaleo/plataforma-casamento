// Convidados, site do casal e presentes: o que o painel e a página do convidado calculam igual.
import { mesesEntre } from './contas.js';

export const semPrefixo = (nome) => nome.replace(/^casamento d[aeo]s? /i, '');
/** O nome que os outros convidados veem. "Vó Dita" não vira só "Vó". É a mesma regra do servidor. */
const tratamento = /^(v[óô]|av[óô]|tia|tio|titia|titio|seu|dona|do[nm]|sr|sra|dr|dra|padre|pastor|pastora|prim[oa]|madrinha|padrinho|irmã|irmão)\.?$/i;
export const primeiroNome = (nome) => { const p = nome.trim().split(/\s+/); return tratamento.test(p[0]) && p[1] ? `${p[0]} ${p[1]}` : p[0]; };

/** "Casamento da Marina e do Davi" vira ["Marina", "Davi"]. */
export const doisNomes = (nome) => { const p = semPrefixo(nome).split(/\s+(?:e|&)\s+(?:d[aeo]s? )?/i); return p.length === 2 ? p : [semPrefixo(nome)]; };
export const enderecoSugerido = (nome) => doisNomes(nome).join(' e ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-|-$/g, '');

export const ehComida = (i) => /jantar|almo[cç]o|buffet|bufê|comida|churrasco/i.test(i.nome);

/** Cada linha é um convite; vírgulas separam quem vai junto. */
export function lerLista(texto) { const l = texto.split('\n').map((x) => x.split(/[,;]/).filter((n) => n.trim()).length).filter(Boolean); return { convites: l.length, pessoas: l.reduce((s, n) => s + n, 0) }; }

export function contagem(convites) {
  const p = convites.flatMap((c) => c.pessoas), n = (r) => p.filter((x) => x.resposta === r).length;
  return { total: p.length, vao: n('Vai'), nao: n('NaoVai'), faltam: n('Pendente') };
}

/** Quantas pessoas de cada convite já têm lugar, na ordem do casal. Quem não vai não ocupa lugar. */
export function lugares(convites, festa) {
  const c = festa.itens.find((x) => x.item.porPessoa != null);
  if (!c) return null;
  let livres = c.estado === 'coberto' ? Infinity : c.cobertas, cortou = false;
  const linhas = new Map();
  for (const v of convites) {
    const contam = v.pessoas.filter((p) => p.resposta !== 'NaoVai').length, tem = Math.min(contam, livres);
    livres -= tem;
    const corte = !cortou && tem < contam;
    cortou ||= corte;
    linhas.set(v.id, { contam, tem, corte });
  }
  // Se o dinheiro parou antes do jantar, o que falta é para esse outro item.
  const antes = c.cobertas === 0 && festa.proximo && festa.proximo.item.id !== c.item.id ? festa.proximo : null;
  return { item: c.item, cabem: c.cobertas, falta: c.falta, antes, linhas };
}

export function somaDosPresentes(presentes) {
  const todas = presentes.flatMap((p) => p.promessas.map((x) => ({ ...x, presente: p.nome, foto: p.foto })));
  const soma = (l) => l.reduce((s, x) => s + x.valor, 0);
  const abertas = todas.filter((x) => !x.recebidaEm).sort((a, b) => a.mes.localeCompare(b.mes)), recebidas = todas.filter((x) => x.recebidaEm);
  return { abertas, recebidas, prometido: soma(abertas), recebido: soma(recebidas) };
}

/** Do mês atual até o mês da festa, no formato 2027-05. */
export function mesesParaDar(hoje, data) {
  const [a, m] = hoje.split('-').map(Number);
  return Array.from({ length: mesesEntre(hoje, data) + 1 }, (_, i) => new Date(Date.UTC(a, m - 1 + i, 1)).toISOString().slice(0, 7));
}
export const nomeDoMes = (mes, formato = 'long') => new Date(`${mes.slice(0, 7)}-15T12:00:00`).toLocaleDateString('pt-BR', { month: formato }).replace('.', '');
export const mesComAno = (mes) => `${nomeDoMes(mes)} de ${mes.slice(0, 4)}`;
export const paraWhatsApp = (texto) => `https://wa.me/?text=${encodeURIComponent(texto)}`;

/** As mesas de quem já tem o lugar pago pelo que o casal guardou: é nelas que a vela acende. */
export function mesasAcesas(d, s, ocupadas) {
  const conta = lugares(d.convites, s.festa), pagos = new Set();
  if (!conta) return new Set();
  for (const c of d.convites) c.pessoas.filter((p) => p.resposta !== 'NaoVai').slice(0, conta.linhas.get(c.id)?.tem ?? 0).forEach((p) => pagos.add(p.id));
  const gente = [...ocupadas.values()].map((o) => o.pessoa), apagadas = new Set(gente.filter((p) => !pagos.has(p.id)).map((p) => p.mesaId));
  return new Set(gente.map((p) => p.mesaId).filter((id) => !apagadas.has(id)));
}
