export const juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
const minusculo = (n) => (n === n.toUpperCase() ? n : n[0].toLowerCase() + n.slice(1));
const deIso = (iso) => new Date(iso + 'T12:00:00');
export const dia = (iso) => deIso(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll(' de ', ' ').replace('.', '');
export const diaLongo = (iso) => deIso(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
export const emReais = (c) => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: c % 100 ? 2 : 0 });

/** "cartório, DJ e 23 lugares": o que o dinheiro de hoje paga. */
export function oQueCabe(festa) {
  const l = festa.itens.filter((c) => c.estado === 'coberto').map((c) => minusculo(c.item.nome));
  const p = festa.itens.find((c) => c.estado === 'em-parte');
  if (p) l.push(p.item.nomes?.length ? `${minusculo(p.item.nome)} para ${p.cobertas}` : `${minusculo(p.item.nome)} (${p.cobertas} de ${p.item.unidades})`);
  return juntar(l);
}
export const situacaoDoItem = (c) => ({
  coberto: 'Já cabe', 'em-parte': `${c.cobertas} de ${c.item.unidades} já cabem`, 'ainda-nao': 'Ainda não', 'sem-valor': 'Coloquem um valor',
})[c.estado];
