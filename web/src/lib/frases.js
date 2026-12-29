import { reais } from './contas.js';
export const juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
const minusculo = (n) => (n === n.toUpperCase() ? n : n[0].toLowerCase() + n.slice(1));
const deIso = (iso) => new Date(iso + 'T12:00:00');
export const dia = (iso) => deIso(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll(' de ', ' ').replace('.', '');
/** "10 jan", com o ano só quando ele não é o de hoje. */
export const diaCurto = (iso, hoje) => deIso(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', ...(iso.slice(0, 4) !== hoje.slice(0, 4) && { year: '2-digit' }) }).replaceAll(' de ', ' ').replace('.', '');
export const diaLongo = (iso) => deIso(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
export const diaDaSemana = (iso) => deIso(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace('-feira', '');
export const emReais = (c) => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: c % 100 ? 2 : 0 });

/** Mês, por extenso, `n` meses depois de hoje. Em outro ano, diz qual: "março" sozinho pareceria o próximo. */
export const mesDe = (hoje, n) => { const [a, m] = hoje.split('-').map(Number), x = new Date(a, m - 1 + n, 15), mes = x.toLocaleDateString('pt-BR', { month: 'long' }); return x.getFullYear() === a ? mes : `${mes} de ${x.getFullYear()}`; };
/** A maior falta e o mês dela. Toda tela que fala de dinheiro que não chega usa esta: a primeira falta pode ser bem menor. Nulo quando o dinheiro chega. */
export const maiorFalta = (hoje, s) => (s.pior ? { mes: mesDe(hoje, s.pior.mes), falta: -s.pior.saldo } : null);
export const fraseDaFalta = (hoje, s) => { const f = maiorFalta(hoje, s); return f && `em ${f.mes} faltam ${reais(f.falta)} para as parcelas`; };
/** Se o combinado chega até a festa. Nunca diz "tudo" quando falta preço ou quando uma parcela vence sem dinheiro. */
export function noDia(d, s) {
  if (!s.orcado || !(s.meses > 0)) return '';
  if (s.pior) return `Mas ${fraseDaFalta(d.hoje, s)}.`;
  if (!s.plano || !s.mesesDeCaixa) return '';
  return `Guardando ${reais(s.plano)} por mês, no dia ${s.faltaNoDia ? `ainda faltariam uns ${reais(Math.ceil(s.faltaNoDia / 1000) * 1000)}` : s.semPreco ? 'dá para o que já tem preço' : 'dá para tudo'}.`;
}
/** Quem está na lista e não entrou no contrato por pessoa. */
/** O dinheiro que o casal tem hoje: o que guardou menos o que já pagou. Quem pagou mais do que anotou vê o que anotou, com o aviso ao lado. */
export const noBanco = (s) => (s.semOrigem ? s.guardado : s.caixa);
export const foraDoContrato = (i) => `O contrato de “${i.nome}” é para ${i.contratadas}, e a lista tem ${i.lista}. São mais ${reais(i.aMais * i.porPessoa)}.`;

/** "cartório, DJ e 23 lugares": o que o dinheiro de hoje paga. */
export function oQueCabe(festa) {
  const l = festa.itens.filter((c) => c.estado === 'coberto').map((c) => minusculo(c.item.nome));
  const p = festa.itens.find((c) => c.estado === 'em-parte');
  if (p) l.push(p.item.nomes?.length ? `${minusculo(p.item.nome)} para ${p.cobertas}` : `${minusculo(p.item.nome)} (${p.cobertas} de ${p.item.unidades})`);
  return juntar(l);
}
