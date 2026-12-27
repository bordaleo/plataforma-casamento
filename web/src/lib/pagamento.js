// Como uma compra é paga: de uma vez ou em parcelas, por onde, com ou sem juros, e o que ainda vence. Centavos inteiros.
import { parcelar, reais } from './contas.js';
import { dia } from './frases.js';

export const formas = { Pix: { nome: 'Pix', no: 'no Pix' }, Cartao: { nome: 'Cartão', no: 'no cartão' }, Boleto: { nome: 'Boleto', no: 'no boleto' }, Dinheiro: { nome: 'Dinheiro', no: 'em dinheiro' } };
export const noQue = (forma) => formas[forma]?.no ?? '';

/** Mesmo dia do mês; quando ele não existe, o último. */
export const somarMeses = (iso, n) => { const [a, m, d] = iso.split('-').map(Number), ultimo = new Date(Date.UTC(a, m + n, 0)).getUTCDate(); return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo))).toISOString().slice(0, 10); };
const diasAte = (hoje, data) => Math.round((Date.parse(data) - Date.parse(hoje)) / 864e5);

/** As parcelas de um plano: a entrada no dia dela e o resto todo mês, a partir da primeira data. */
export function montarParcelas({ total, entrada = 0, entradaEm, vezes = 1, primeira }) {
  const resto = total - entrada, iguais = resto > 0 ? parcelar(resto, vezes).map((valor, n) => ({ valor, vencimento: somarMeses(primeira, n) })) : [];
  return entrada > 0 ? [{ valor: entrada, vencimento: entradaEm, entrada: true }, ...iguais] : iguais;
}

/** O plano por trás das parcelas que já existem, para abrir a janela preenchida. `iguais` é falso quando o casal ajustou uma a uma. */
export function lerPlano(parcelas) {
  if (!parcelas.length) return null;
  const total = parcelas.reduce((s, p) => s + p.valor, 0), [a, b] = parcelas;
  if (parcelas.length === 1) return { modo: 'vez', total, entrada: 0, vezes: 1, primeira: a.vencimento, iguais: true };
  const confere = (plano) => { const l = montarParcelas(plano); return l.length === parcelas.length && l.every((p, n) => p.valor === parcelas[n].valor && p.vencimento === parcelas[n].vencimento); };
  const sem = { modo: 'parcelas', total, entrada: 0, vezes: parcelas.length, primeira: a.vencimento }, com = { modo: 'parcelas', total, entrada: a.valor, entradaEm: a.vencimento, vezes: parcelas.length - 1, primeira: b.vencimento };
  return confere(sem) ? { ...sem, iguais: true } : confere(com) ? { ...com, iguais: true } : { ...sem, iguais: false };
}

/** Quanto as parcelas custam a mais do que pagar de uma vez. Nulo quando o casal não contou o preço à vista. */
export function jurosDe(total, aVista) {
  if (!(aVista > 0) || !(total > 0)) return null;
  const aMais = total - aVista;
  return { aMais, porcento: Math.round((aMais * 1000) / aVista) / 10 };
}

/** "vence amanhã", "vence em 12 dias", "venceu há 3 dias". */
export function quandoVence(hoje, data) {
  const n = diasAte(hoje, data);
  return n < -1 ? `venceu há ${-n} dias` : n === -1 ? 'venceu ontem' : n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : n <= 45 ? `vence em ${n} dias` : `vence em ${dia(data)}`;
}

/** Em que pé está o pagamento de um item já fechado. */
export function andamento(item, hoje) {
  const l = item.parcelas ?? [], pagas = l.filter((p) => p.pagoEm).length, proxima = l.filter((p) => !p.pagoEm).sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0] ?? null;
  return { pagas, quantas: l.length, proxima, atrasada: !!proxima && proxima.vencimento < hoje, total: l.reduce((s, p) => s + p.valor, 0), falta: l.reduce((s, p) => s + (p.pagoEm ? 0 : p.valor), 0) };
}

const forma = (i) => (i.forma ? ` ${noQue(i.forma)}` : '');
/** A situação de uma parte da festa em uma palavra e uma frase. `c` vem de `seFosseHoje`. */
export function situacaoDaParte(c, hoje) {
  const i = c.item;
  if (i.contratado) {
    const a = andamento(i, hoje);
    if (!a.proxima) return { estado: 'pago', nome: 'Pago', texto: `${reais(a.total)}${forma(i)}` };
    const vence = `${reais(a.proxima.valor)} ${quandoVence(hoje, a.proxima.vencimento)}`;
    if (a.atrasada) return { estado: 'atrasado', nome: 'Parcela atrasada', texto: vence };
    if (a.quantas === 1) return { estado: 'fechado', nome: 'Falta pagar', texto: `${vence}${forma(i)}` };
    return { estado: 'pagando', nome: a.pagas ? 'Pagando' : 'Fechado', texto: `${a.pagas} de ${a.quantas} parcelas pagas${forma(i)}. A próxima, de ${vence}` };
  }
  if (c.estado === 'sem-valor') return { estado: 'aberto', nome: 'Falta fechar', texto: i.porPessoa ? `${reais(i.porPessoa)} por pessoa. Falta a lista de convidados` : 'Quanto deve custar?' };
  return { estado: 'aberto', nome: 'Falta fechar', texto: c.estado === 'coberto' ? 'O que vocês guardaram já paga' : c.estado === 'em-parte' ? `O que vocês guardaram já paga ${i.porPessoa ? 'a parte de ' : ''}${c.cobertas} ${i.porPessoa ? `dos ${i.unidades} convidados` : `de ${i.unidades}`}` : c.usado || c.falta < i.valor ? `Faltam ${reais(c.falta)} para poder pagar` : 'Ainda vão guardar para isto' };
}
