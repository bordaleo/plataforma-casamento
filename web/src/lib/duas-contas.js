// O que as duas contas do site dizem em palavras: o que o dinheiro já paga, e se um contrato cabe.
import { fluxo, pagamentos, projetar, reais, seFosseHoje } from './contas.js';

/** As partes da festa em três montes: o que dá hoje, o que vai dar até o dia e o que ainda falta. A ordem do casal continua dentro de cada um. */
export function tresMontes({ guardado, porMes, meses, taxa }, itens) {
  const noDia = projetar({ guardado, caixa: guardado, porMes, meses, taxa }).at(-1).junto, hoje = seFosseHoje(guardado, itens), dia = seFosseHoje(noDia, itens), total = itens.reduce((s, i) => s + i.valor, 0);
  const montes = { hoje: [], ate: [], naoDa: [] };
  hoje.itens.forEach((h, n) => {
    const d = dia.itens[n], onde = h.estado === 'coberto' ? 'hoje' : d.estado === 'coberto' ? 'ate' : 'naoDa';
    const nota = onde === 'ate' && h.estado === 'em-parte' ? `Hoje já paga ${h.cobertas} de ${h.item.unidades} pessoas` : onde === 'naoDa' && d.estado === 'em-parte' ? `Vai pagar ${d.cobertas} de ${d.item.unidades} pessoas` : '';
    montes[onde].push({ item: h.item, nota });
  });
  return { ...montes, noDia, total, falta: Math.max(0, total - noDia) };
}

/** O menor valor por mês, de 50 em 50 reais, que paga tudo até o dia. Nulo quando passa do teto que a tela aceita. */
export function porMesParaTudo({ guardado, meses, taxa }, itens, teto = 3000000) {
  const total = itens.reduce((s, i) => s + i.valor, 0), chega = (n) => projetar({ guardado, caixa: guardado, porMes: n * 5000, meses, taxa }).at(-1).junto >= total;
  let de = 0, ate = Math.floor(teto / 5000);
  if (!chega(ate)) return null;
  while (de < ate) { const meio = Math.floor((de + ate) / 2); if (chega(meio)) ate = meio; else de = meio + 1; }
  return de * 5000;
}

const vezesDe = (n) => `${n} ${n === 1 ? 'vez' : 'vezes'}`;
/** Uma saída vira um botão com o que fazer e, embaixo, o que isso muda no bolso. */
export function dizerSaida({ tipo, valor }, { total, entrada, vezes, porMes }) {
  const parcela = (e, v) => reais(Math.ceil(pagamentos(total, e, v).at(e ? 1 : 0).valor / 100) * 100);
  if (tipo === 'vezes') return { faz: `Dividir em ${vezesDe(valor)}`, muda: `Cada parcela fica em ${parcela(entrada, valor)}` };
  if (tipo === 'entrada') return { faz: valor ? `Dar ${reais(valor)} de entrada` : 'Não dar entrada', muda: `Fica${vezes === 1 ? '' : 'm'} ${vezesDe(vezes)} de ${parcela(valor, vezes)}` };
  return { faz: `Guardar ${reais(valor)} por mês`, muda: !porMes ? 'Hoje vocês não têm um valor combinado' : valor > porMes ? `São ${reais(valor - porMes)} a mais do que hoje` : valor === porMes ? 'É o que vocês já guardam hoje' : 'É menos do que vocês guardam hoje' };
}

/** Quando mudar uma coisa só não resolve, procura entrada e parcelas juntas, das mais comuns, com o mesmo preço. Fica com a primeira que cabe: a maior entrada e o menor número de vezes. */
export function outroJeito({ guardado, porMes, meses, total, entrada, vezes, outras = [], festa = meses }) {
  for (const parte of [.5, .3, .2, .1, 0]) for (const v of [3, 6, 10, 12, 18, 24]) {
    const e = Math.floor((total * parte) / 10000) * 10000;
    if (e > entrada || (e ? v + 1 : v) > festa || (e === entrada && v === vezes)) continue;
    if (fluxo(guardado, porMes, meses, [...outras, ...pagamentos(total, e, v)]).every((l) => l.saldo >= 0)) return { entrada: e, vezes: v };
  }
  return null;
}
