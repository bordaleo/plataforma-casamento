import { reais } from './contas.js';
export const juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
const minusculo = (n) => (n === n.toUpperCase() ? n : n[0].toLowerCase() + n.slice(1));
const deIso = (iso) => new Date(iso + 'T12:00:00');
export const dia = (iso) => deIso(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll(' de ', ' ').replace('.', '');
export const diaLongo = (iso) => deIso(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
export const diaDaSemana = (iso) => deIso(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace('-feira', '');
export const emReais = (c) => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: c % 100 ? 2 : 0 });

/** Mês, por extenso, `n` meses depois de hoje. */
export const mesDe = (hoje, n) => { const [a, m] = hoje.split('-').map(Number); return new Date(a, m - 1 + n, 15).toLocaleDateString('pt-BR', { month: 'long' }); };
/** Quem está na lista e não entrou no contrato por pessoa. */
export const foraDoContrato = (i) => `O contrato de “${i.nome}” é para ${i.contratadas}, e a lista tem ${i.lista}. São mais ${reais(i.aMais * i.porPessoa)}.`;

/** "cartório, DJ e 23 lugares": o que o dinheiro de hoje paga. */
export function oQueCabe(festa) {
  const l = festa.itens.filter((c) => c.estado === 'coberto').map((c) => minusculo(c.item.nome));
  const p = festa.itens.find((c) => c.estado === 'em-parte');
  if (p) l.push(p.item.nomes?.length ? `${minusculo(p.item.nome)} para ${p.cobertas}` : `${minusculo(p.item.nome)} (${p.cobertas} de ${p.item.unidades})`);
  return juntar(l);
}
export const situacaoDoItem = (c) => (c.estado === 'coberto' && c.item.pago >= c.item.valor ? 'Já pago' : c.estado === 'sem-valor' && c.item.porPessoa ? `${reais(c.item.porPessoa)} por pessoa. Falta a lista de convidados` : {
  coberto: 'Já cabe', 'em-parte': `${c.cobertas} de ${c.item.unidades} já cabem`, 'ainda-nao': 'Ainda não', 'sem-valor': 'Coloquem um valor',
}[c.estado]);
