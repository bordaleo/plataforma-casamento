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

/**
 * Quem mexe em "7.400" escreve ou apaga algarismos, e não os pontos: no meio da edição, "7.4000" é 74.000 e ".000" ainda espera o primeiro algarismo.
 * Isso só vale enquanto os pontos são os que a tela pôs. O ponto que a pessoa escreveu ou colou pode ser de centavos ("5000.50"), e aí vale a regra de sempre.
 */
export const lerEditando = (texto, pontoDaPessoa) => {
  const [inteiro, ...resto] = texto.split(',');
  return lerReais(!pontoDaPessoa && /^[\d.]*\d[\d.]*$/.test(inteiro) ? [inteiro.replaceAll('.', ''), ...resto].join(',') : texto);
};

/** Verdade se há no texto um ponto que a pessoa escreveu ou colou. Com todos os pontos no lugar certo, tanto faz quem os pôs. `antes` é o texto de antes desta tecla. */
export function temPontoDaPessoa(texto, antes, jaTinha, colou) {
  if (!texto.includes('.') || /^\d{1,3}(\.\d{3})+(,\d*)?$/.test(texto)) return false;
  if (jaTinha || colou) return true;
  let i = 0, f = 0;
  const cabe = Math.min(texto.length, antes.length);
  while (i < cabe && texto[i] === antes[i]) i++;
  while (f < cabe - i && texto.at(-1 - f) === antes.at(-1 - f)) f++;
  return texto.slice(i, texto.length - f).includes('.');
}

/**
 * A festa que o dinheiro guardado cobre: contratos primeiro, depois a ordem do casal, até o primeiro que não couber.
 * O que já foi pago (`pago`) é de cada contrato e não volta para a fila: só o que sobrou na conta é distribuído.
 */
export function seFosseHoje(guardado, itens) {
  let resto = Math.max(0, guardado - itens.reduce((s, i) => s + (i.pago ?? 0), 0));
  let parou = false;
  let proximo = null;
  const prontos = new Map();
  for (const item of [...itens].sort((a, b) => Number(!!b.contratado) - Number(!!a.contratado))) {
    const pago = item.pago ?? 0, c = item.valor <= 0 ? { estado: 'sem-valor', cobertas: 0, usado: 0, falta: 0 }
      : parou && !pago ? { estado: 'ainda-nao', cobertas: 0, usado: 0, falta: item.valor }
      : cobrir(item, pago + (parou ? 0 : resto));
    resto -= Math.max(0, c.usado - pago);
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
  // Com gente além do contrato, são dois preços: o do contrato até o número assinado, e o preço por pessoa daí em diante.
  const c = item.aMais ? item.contratadas : n, base = item.aMais ? item.valor - item.aMais * item.porPessoa : item.valor;
  // A taxa que não depende da lista é paga antes do primeiro lugar.
  const fixo = item.contratado ? 0 : item.fixo ?? 0;
  const custo = (k) => (k === n ? item.valor : k > c ? base + (k - c) * item.porPessoa : Math.min(base, fixo + Math.ceil(((base - fixo) * k) / c)));
  let cabem = Math.min(n - 1, dinheiro >= base ? c + Math.floor((dinheiro - base) / (item.porPessoa || 1)) : Math.max(0, Math.floor(((dinheiro - fixo) * c) / (base - fixo || 1))));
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

/** O menor valor por mês que paga todas as contas em dia. Infinity quando alguma vence antes de dar tempo de guardar. */
export function minimoPorMes(guardado, meses, contas) {
  let soma = 0, minimo = 0;
  for (const l of fluxo(guardado, 0, meses, contas)) {
    soma += l.sai;
    const entradas = Math.min(l.mes, meses);
    if (soma > guardado) minimo = entradas ? Math.max(minimo, Math.ceil((soma - guardado) / entradas)) : Infinity;
  }
  return minimo;
}

/** O maior total que cabe com a mesma parte de entrada e o mesmo número de parcelas, em centenas de reais. Zero quando nem isso cabe. */
export function maiorQueCabe({ guardado, porMes, meses, total, entrada, vezes, outras = [] }) {
  const parte = total ? Math.min(1, entrada / total) : 0, entradaDe = (t) => Math.floor((t * parte) / 10000) * 10000;
  const cabe = (t) => fluxo(guardado, porMes, meses, [...outras, ...pagamentos(t, entradaDe(t), vezes)]).every((l) => l.saldo >= 0);
  // Quando a entrada chega a zero, a primeira parcela vem para o mês que vem: são duas buscas, com e sem entrada.
  const maior = (de, ate) => { const menos = de - 1; de = menos; while (de < ate) { const meio = Math.ceil((de + ate) / 2); if (cabe(meio * 10000)) de = meio; else ate = meio - 1; } return de === menos ? 0 : de; };
  const fim = Math.floor(total / 10000), comEntrada = parte ? Math.min(fim + 1, Math.ceil(1 / parte)) : fim + 1, n = maior(comEntrada, fim) || maior(1, comEntrada - 1);
  return { total: n * 10000, entrada: entradaDe(n * 10000) };
}

/** Responde se o contrato cabe e, se não couber, procura a menor mudança que faz caber. */
export function podemosFechar({ guardado, porMes, meses, total, entrada, vezes, outras = [], festa = meses }) {
  entrada = Math.min(entrada, total);
  // `festa` é o mês de calendário do dia, que pode vir um depois do último mês inteiro de guardar.
  const linhas = fluxo(guardado, porMes, meses, [...outras, ...pagamentos(total, entrada, vezes), { mes: festa, valor: 0 }]);
  const furo = linhas.find((l) => l.saldo < 0) ?? null;
  const cabe = (e, v) => fluxo(guardado, porMes, meses, [...outras, ...pagamentos(total, e, v)]).every((l) => l.saldo >= 0);
  const saidas = [];
  if (furo) {
    // Até 24 vezes, que é o que a régua da tela oferece.
    for (let v = vezes + 1; v <= Math.max(vezes, Math.min(24, meses - 1)); v++) if (cabe(entrada, v)) { saidas.push({ tipo: 'vezes', valor: v }); break; }
    for (let e = Math.floor((entrada - 1) / 10000) * 10000; e >= 0; e -= 10000) if (cabe(e, vezes)) { saidas.push({ tipo: 'entrada', valor: e }); break; }
    const minimo = minimoPorMes(guardado, meses, [...outras, ...pagamentos(total, entrada, vezes)]);
    if (Number.isFinite(minimo)) saidas.push({ tipo: 'porMes', valor: Math.ceil(minimo / 1000) * 1000 });
  }
  const menor = Math.min(...linhas.map((l) => l.saldo));
  const depois = pagamentos(total, entrada, vezes).filter((p) => p.mes > festa);
  return { linhas, furo, menor, pior: linhas.find((l) => l.saldo === menor), saidas, depois, apertado: !furo && menor < Math.max(50000, total * 0.03) };
}

const partes = (iso) => iso.split('-').map(Number);
/** Quantos meses de calendário separam duas datas. Atrasados contam no mês atual. */
export const mesesEntre = (de, ate) => { const [a, m] = partes(de), [b, n] = partes(ate); return Math.max(0, (b - a) * 12 + n - m); };

/** Meses inteiros até a data: 0 quando falta menos de um. */
const mesesInteiros = (hoje, data) => (data <= hoje ? 0 : Math.max(0, mesesEntre(hoje, data) - (partes(data)[2] < partes(hoje)[2] ? 1 : 0)));
/** Quantas vezes ainda dá para guardar: pelo menos 1 enquanto a data não chegou; 0 depois dela. Serve para dividir a meta, e não para prever. */
export const mesesRestantes = (hoje, data) => (data <= hoje ? 0 : Math.max(1, mesesInteiros(hoje, data)));

/** Maior imposto de renda sobre o que rende (até 180 dias). A estimativa usa sempre o maior, para não prometer demais. */
export const IMPOSTO = 0.225;

/** Quanto o dinheiro rende em um mês, já sem imposto, em fração. Null quando falta saber onde está ou qual é a taxa. */
export function taxaDoMes({ rende, porcentoDoCdi = 100 }, taxas) {
  if (rende === 'NaoRende') return 0;
  if (!taxas) return null;
  if (rende === 'Poupanca') return taxas.poupanca / 100;
  if (rende !== 'Cdi') return null;
  const porDia = ((1 + taxas.cdi / 100) ** (1 / 252) - 1) * (porcentoDoCdi / 100);
  return ((1 + porDia) ** 21 - 1) * (1 - IMPOSTO);
}

/** O total juntado mês a mês, até a festa: o que já existe, mais o combinado do mês, mais o rendimento do que ainda não foi gasto. Só mês inteiro (`depositos`) recebe e rende. */
export function projetar({ guardado, caixa, porMes, meses, depositos = meses, taxa, contas = [] }) {
  // O que vence neste mês, ou já venceu, sai antes de render.
  let junto = guardado, saldo = caixa - contas.filter((c) => c.mes === 0).reduce((s, c) => s + c.valor, 0), rendeu = 0;
  const linhas = [{ mes: 0, junto, rendeu }];
  for (let mes = 1; mes <= meses; mes++) {
    const juros = mes <= depositos ? Math.floor(Math.max(0, saldo) * (taxa ?? 0)) : 0;
    const entra = mes <= depositos ? porMes : 0;
    rendeu += juros; junto += juros + entra;
    saldo += juros + entra - contas.filter((c) => c.mes === mes).reduce((s, c) => s + c.valor, 0);
    linhas.push({ mes, junto, rendeu });
  }
  return linhas;
}

/** O total juntado no fim de cada mês que já passou, do primeiro depósito até hoje. */
export function historico(aportes, hoje) {
  if (!aportes.length) return [];
  const primeiro = aportes.reduce((m, a) => (a.data < m ? a.data : m), hoje), n = mesesEntre(primeiro, hoje);
  return Array.from({ length: n + 1 }, (_, i) => ({ mes: i - n, junto: aportes.filter((a) => mesesEntre(primeiro, a.data) <= i).reduce((s, a) => s + a.valor, 0) }));
}

/**
 * O valor e as pessoas que contam em um item. No contrato por pessoa, quem passa do número contratado é um valor a mais.
 * Só o casal sabe para quantas pessoas assinou: sem esse número, vale o contrato inteiro e a tela pergunta.
 */
function contar(i) {
  const pago = i.parcelas.reduce((s, p) => s + (p.pagoEm ? p.valor : 0), 0), fechado = i.contratado != null;
  if (!fechado || !(i.porPessoa > 0)) return { ...i, pago, contratado: fechado, valor: i.contratado ?? i.previsto };
  if (!i.contratadas) return { ...i, pago, contratado: true, semNumero: true, valor: i.contratado };
  const lista = i.unidades ?? 0, contratadas = i.contratadas, aMais = Math.max(0, lista - contratadas);
  return { ...i, pago, contratado: true, contratadas, lista, aMais, unidades: Math.max(lista, contratadas), valor: i.contratado + aMais * i.porPessoa };
}

/** Conferir com o banco: a diferença vira parcela paga, rendimento ou dinheiro que saiu. `marcadas` são as parcelas que o casal tocou; nulo antes de tocar. */
export function conferirSaldo(s, saldo, marcadas = null) {
  if (saldo == null) return { mudou: null, cabem: [], pagas: [], resta: null };
  // A parcela de valor igual vem primeiro: nada é marcado como pago sem aparecer na tela.
  const mudou = saldo - s.caixa, servem = mudou < 0 ? s.abertas.filter((p) => p.valor <= -mudou) : [], igual = servem.find((p) => p.valor === -mudou), cabem = igual ? [igual, ...servem.filter((p) => p !== igual)] : servem;
  const pagas = cabem.filter((p) => (marcadas ? marcadas.has(p.id) : p === igual));
  return { mudou, cabem, pagas, resta: mudou + pagas.reduce((t, p) => t + p.valor, 0) };
}
/** O dinheiro saiu do banco. É preciso dizer: a parcela em aberto pode guardar a marca de quando foi paga com dinheiro de outro lugar. */
export const pagaPeloBanco = { pago: 'sim', porFora: 'nao', voltar: '/painel' };

/** Todos os números do painel, a partir do que está guardado no banco. */
export function situacao({ evento, hoje, aportes, itens, taxas = null }, simulado = null) {
  const soma = (l, f = (x) => x.valor) => l.reduce((s, x) => s + f(x), 0), tipo = (a) => a.tipo ?? 'Guardado';
  const parcelas = itens.flatMap((i) => i.parcelas.map((p) => ({ ...p, item: i.nome, itemId: i.id })));
  const guardado = soma(aportes), pago = soma(parcelas.filter((p) => p.pagoEm));
  // O que foi pago por fora nunca esteve guardado aqui: paga a festa, mas não sai da conta.
  const porFora = soma(parcelas.filter((p) => p.pagoEm && p.porFora)), pagoDaqui = pago - porFora, caixa = guardado - pagoDaqui;
  const abertas = parcelas.filter((p) => !p.pagoEm).sort((a, b) => a.vencimento.localeCompare(b.vencimento) || a.numero - b.numero);
  const daFesta = itens.map(contar);
  const falta = Math.max(0, evento.meta - guardado), meses = evento.data ? mesesRestantes(hoje, evento.data) : null;
  const [a, m, d] = partes(hoje), dias = new Date(Date.UTC(a, m - 3, 0)).getUTCDate();
  const desde = new Date(Date.UTC(a, m - 4, Math.min(d, dias))).toISOString().slice(0, 10);
  // Só o esforço do casal conta como ritmo: o que já existia, o rendimento, a retirada e o presente não se repetem todo mês.
  const doCasal = aportes.filter((x) => tipo(x) === 'Guardado' && !x.presente);
  // Sem nenhum valor marcado como inicial, o primeiro depósito pode ser o que já tinham: ele não vira média mensal, para a previsão não prometer demais.
  const primeiro = aportes.some((x) => tipo(x) === 'Inicial') ? '' : aportes.reduce((n, x) => (x.data < n ? x.data : n), '9999');
  const ritmo = Math.floor(soma(doCasal.filter((x) => x.data > primeiro && x.data > desde && x.data <= hoje)) / 3);
  const doMes = soma(doCasal.filter((x) => x.data.slice(0, 7) === hoje.slice(0, 7)));
  // Quantos depósitos ainda cabem até a festa: a mesma conta do "Faltam N meses". Sem data, a conta anda 12 meses, e a tela avisa.
  const ateLa = evento.data ? mesesEntre(hoje, evento.data) : 12, mesesDeCaixa = evento.data ? mesesInteiros(hoje, evento.data) : 12, outras = abertas.map((p) => ({ mes: mesesEntre(hoje, p.vencimento), valor: p.valor }));
  const taxa = taxaDoMes(evento, taxas), plano = simulado ?? (evento.porMes || ritmo);
  // Pagaram mais do que está anotado: esse dinheiro existiu, então a conta parte do zero, e não de uma dívida, e ele não falta para a festa.
  const semOrigem = Math.max(0, -caixa), naConta = Math.max(0, caixa);
  const projecao = projetar({ guardado, caixa: naConta, porMes: plano, meses: ateLa, depositos: mesesDeCaixa, taxa, contas: outras });
  const orcado = soma(daFesta), foraDoContrato = daFesta.filter((i) => i.aMais > 0), noDia = projecao.at(-1).junto;
  const linhas = fluxo(naConta, plano, mesesDeCaixa, [...outras, { mes: ateLa, valor: 0 }]), furo = linhas.find((l) => l.saldo < 0) ?? null, minimo = minimoPorMes(naConta, mesesDeCaixa, outras);
  const paraTudo = mesesDeCaixa && Number.isFinite(minimo) ? Math.max(minimo, (orcado - guardado - semOrigem - porFora) / mesesDeCaixa) : 0;
  return {
    guardado, pago, porFora, pagoDaqui, caixa, falta, meses, ritmo, abertas, orcado, doMes, plano, taxa, projecao, mesesDeCaixa, ateLa, outras,
    rendeu: soma(aportes.filter((x) => tipo(x) === 'Rendimento')), rendePorMes: taxa == null ? null : Math.floor(Math.max(0, caixa) * taxa), noDia, noBancoNoDia: noDia - pagoDaqui + semOrigem, faltaNoDia: Math.max(0, orcado - noDia - semOrigem - porFora),
    paraAFesta: Math.max(0, Math.ceil(paraTudo / 1000) * 1000),
    linhas, furo, pior: furo && linhas.reduce((a, l) => (l.saldo < a.saldo ? l : a)), semOrigem, naConta,
    semPreco: daFesta.filter((i) => i.valor <= 0).length, foraDoContrato, aMais: soma(foraDoContrato, (i) => i.aMais * i.porPessoa), semNumero: daFesta.filter((i) => i.semNumero),
    dias: evento.data ? Math.max(0, Math.round((Date.parse(evento.data) - Date.parse(hoje)) / 864e5)) : null,
    porMes: meses == null || !falta ? 0 : meses ? Math.ceil(falta / meses) : falta,
    percentual: evento.meta > 0 ? Math.max(0, Math.min(100, Math.floor((guardado * 100) / evento.meta))) : 0,
    festa: seFosseHoje(guardado + porFora, daFesta),
    comprometido: soma(abertas),
  };
}
