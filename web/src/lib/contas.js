// Mesmas regras de src/Plataforma.Nucleo, em centavos inteiros. Os testes repetem os casos do C#.

const formato = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const semCentavos = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const reais = (c) => (c % 100 === 0 ? semCentavos : formato).format(c / 100);

/** Lê o que a pessoa digitou, com a mesma regra do C#. Devolve centavos, ou null se não der para entender. */
export function lerReais(texto) {
  const limpo = String(texto ?? '').replace(/R\$|\s/g, '');
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(limpo)) return null;
  const [inteiro, resto = ''] = limpo.replaceAll('.', '').split(',');
  const c = Number(inteiro) * 100 + Number(resto.padEnd(2, '0'));
  return Number.isSafeInteger(c) ? c : null;
}

/** A festa que o dinheiro guardado cobre: contratos primeiro, depois a ordem do casal, até o primeiro que não couber. */
export function seFosseHoje(guardado, itens) {
  let resto = Math.max(0, guardado);
  let parou = false;
  let proximo = null;
  const prontos = new Map();
  for (const item of [...itens].sort((a, b) => Number(!!b.contratado) - Number(!!a.contratado))) {
    const c = item.valor <= 0 ? { estado: 'sem-valor', cobertas: 0, usado: 0, falta: 0 }
      : parou ? { estado: 'ainda-nao', cobertas: 0, usado: 0, falta: item.valor }
      : cobrir(item, resto);
    resto -= c.usado;
    const pronto = { ...c, item };
    if (c.estado === 'em-parte' || c.estado === 'ainda-nao') { parou = true; proximo ??= pronto; }
    prontos.set(item.id, pronto);
  }
  return { itens: itens.map((i) => prontos.get(i.id)), sobra: resto, proximo };
}

function cobrir(item, dinheiro) {
  if (dinheiro >= item.valor) return { estado: 'coberto', cobertas: item.unidades ?? 1, usado: item.valor, falta: 0 };
  const n = item.unidades ?? 1;
  if (n <= 1) return { estado: 'ainda-nao', cobertas: 0, usado: 0, falta: item.valor - dinheiro };
  const minimo = Math.min(Math.max(item.minimo ?? 1, 1), n);
  const custo = (k) => (k === n ? item.valor : Math.min(item.valor, Math.ceil((item.valor * k) / n)));
  let cabem = Math.min(n - 1, Math.floor((dinheiro * n) / item.valor));
  while (cabem > 0 && custo(cabem) > dinheiro) cabem--;
  return cabem < minimo
    ? { estado: 'ainda-nao', cobertas: 0, usado: 0, falta: custo(minimo) - dinheiro }
    : { estado: 'em-parte', cobertas: cabem, usado: custo(cabem), falta: custo(cabem + 1) - dinheiro };
}

/** Divide sem perder centavos: os que sobram vão para as primeiras parcelas. */
export const parcelar = (total, vezes) =>
  Array.from({ length: vezes }, (_, i) => Math.floor(total / vezes) + (i < total % vezes ? 1 : 0));

/** Entrada no mês que vem; o resto nos meses seguintes. Sem entrada, a primeira parcela já é no mês que vem. */
export function pagamentos(total, entrada, vezes) {
  if (entrada <= 0) return parcelar(total, vezes).map((valor, i) => ({ mes: i + 1, valor }));
  if (entrada >= total) return [{ mes: 1, valor: total }];
  return [{ mes: 1, valor: entrada }, ...parcelar(total - entrada, vezes).map((valor, i) => ({ mes: i + 2, valor }))];
}

/** Saldo mês a mês. O mês 0 é o atual; o dinheiro novo entra do mês 1 até o mês da festa. */
export function fluxo(guardado, porMes, meses, contas) {
  const fim = Math.max(meses, ...contas.map((c) => c.mes));
  let saldo = guardado;
  return Array.from({ length: fim + 1 }, (_, mes) => {
    const entra = mes > 0 && mes <= meses ? porMes : 0;
    const sai = contas.filter((c) => c.mes === mes).reduce((s, c) => s + c.valor, 0);
    saldo += entra - sai;
    return { mes, entra, sai, saldo };
  });
}

/** Responde se o contrato cabe e, se não couber, procura a menor mudança que faz caber. */
export function podemosFechar({ guardado, porMes, meses, total, entrada, vezes, outras = [] }) {
  entrada = Math.min(entrada, total);
  const linhas = fluxo(guardado, porMes, meses, [...outras, ...pagamentos(total, entrada, vezes)]);
  const furo = linhas.find((l) => l.saldo < 0) ?? null;
  const cabe = (e, v) => fluxo(guardado, porMes, meses, [...outras, ...pagamentos(total, e, v)]).every((l) => l.saldo >= 0);
  const saidas = [];
  if (furo) {
    for (let v = vezes + 1; v <= Math.max(vezes, meses - 1); v++) if (cabe(entrada, v)) { saidas.push({ tipo: 'vezes', valor: v }); break; }
    for (let e = Math.floor((entrada - 1) / 10000) * 10000; e >= 0; e -= 10000) if (cabe(e, vezes)) { saidas.push({ tipo: 'entrada', valor: e }); break; }
    let soma = 0, minimo = 0;
    for (const l of linhas) {
      soma += l.sai;
      const entradas = Math.min(l.mes, meses);
      if (soma > guardado) minimo = entradas ? Math.max(minimo, Math.ceil((soma - guardado) / entradas)) : Infinity;
    }
    if (Number.isFinite(minimo)) saidas.push({ tipo: 'porMes', valor: Math.ceil(minimo / 1000) * 1000 });
  }
  return { linhas, furo, menor: Math.min(...linhas.map((l) => l.saldo)), saidas };
}

const partes = (iso) => iso.split('-').map(Number);
/** Quantos meses de calendário separam duas datas. Atrasados contam no mês atual. */
export const mesesEntre = (de, ate) => { const [a, m] = partes(de), [b, n] = partes(ate); return Math.max(0, (b - a) * 12 + n - m); };

/** Quantas vezes ainda dá para guardar: pelo menos 1 enquanto a data não chegou; 0 depois dela. */
export function mesesRestantes(hoje, data) {
  if (data <= hoje) return 0;
  return Math.max(1, mesesEntre(hoje, data) - (partes(data)[2] < partes(hoje)[2] ? 1 : 0));
}

/** Todos os números do painel, a partir do que está guardado no banco. */
export function situacao({ evento, hoje, aportes, itens }) {
  const soma = (l, f) => l.reduce((s, x) => s + f(x), 0);
  const parcelas = itens.flatMap((i) => i.parcelas.map((p) => ({ ...p, item: i.nome, itemId: i.id })));
  const guardado = soma(aportes, (a) => a.valor), pago = soma(parcelas.filter((p) => p.pagoEm), (p) => p.valor);
  const abertas = parcelas.filter((p) => !p.pagoEm).sort((a, b) => a.vencimento.localeCompare(b.vencimento) || a.numero - b.numero);
  const daFesta = itens.map((i) => ({ ...i, valor: i.contratado ?? i.previsto, contratado: i.contratado != null }));
  const falta = Math.max(0, evento.meta - guardado), meses = evento.data ? mesesRestantes(hoje, evento.data) : null;
  const [a, m, d] = partes(hoje), dias = new Date(Date.UTC(a, m - 3, 0)).getUTCDate();
  const desde = new Date(Date.UTC(a, m - 4, Math.min(d, dias))).toISOString().slice(0, 10);
  // O primeiro valor é o que vocês já tinham, não o ritmo do mês: contar os dois juntos prometeria dinheiro que não vem.
  // Presente recebido também fica fora: é dinheiro guardado, mas não se repete todo mês.
  const primeiro = aportes.reduce((m, x) => (x.data < m ? x.data : m), '9999');
  const ritmo = Math.floor(soma(aportes.filter((x) => !x.presente && x.data > primeiro && x.data > desde && x.data <= hoje), (x) => x.valor) / 3);
  return {
    guardado, pago, caixa: guardado - pago, falta, meses, ritmo, abertas, orcado: soma(daFesta, (i) => i.valor),
    porMes: meses == null || !falta ? 0 : meses ? Math.ceil(falta / meses) : falta,
    percentual: evento.meta > 0 ? Math.min(100, Math.floor((guardado * 100) / evento.meta)) : 0,
    festa: seFosseHoje(guardado, daFesta),
    comprometido: soma(abertas, (p) => p.valor),
    // Meses de calendário até a festa: é assim que o dinheiro novo entra na conta mês a mês, igual ao C#.
    mesesDeCaixa: evento.data ? mesesEntre(hoje, evento.data) : 12,
    outras: abertas.map((p) => ({ mes: mesesEntre(hoje, p.vencimento), valor: p.valor })),
  };
}
