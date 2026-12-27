// Como uma compra é paga: de uma vez ou em parcelas, por onde, com ou sem juros, e o que ainda vence. Centavos inteiros.
import { lerReais, parcelar, reais } from './contas.js';
import { dia, emReais } from './frases.js';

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
export function lerPlano(parcelas, aVista) {
  if (!parcelas.length) return null;
  const total = parcelas.reduce((s, p) => s + p.valor, 0), [a, b] = parcelas;
  // Uma parcela só, com preço à vista anotado, é um parcelado em 1 vez com juros: abrir como "de uma vez" apagaria os juros.
  if (parcelas.length === 1 && !(aVista > 0)) return { modo: 'vez', total, entrada: 0, vezes: 1, primeira: a.vencimento, iguais: true };
  if (parcelas.length === 1) return { modo: 'parcelas', total, entrada: 0, vezes: 1, primeira: a.vencimento, iguais: true };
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

/** Quantos meses há entre dois dias; o mesmo dia do mês seguinte é um mês inteiro. */
const mesesEntre = (de, ate) => { const [a, m, d] = de.split('-').map(Number), [x, y, z] = ate.split('-').map(Number); return (x - a) * 12 + y - m + (z - d) / 30; };
/** A taxa por mês que faz as parcelas valerem o preço à vista, como a que a loja anuncia. Sem entrada, a compra é contada um mês antes da primeira parcela. Nula sem juros. */
export function taxaAoMes(parcelas, aVista) {
  const total = parcelas.reduce((s, p) => s + p.valor, 0), l = [...parcelas].sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  if (!(aVista > 0) || total <= aVista) return null;
  const plano = lerPlano(l, aVista), compra = plano.entrada > 0 ? plano.entradaEm : somarMeses(l[0].vencimento, -1);
  const vale = (i) => l.reduce((s, p) => s + p.valor / (1 + i) ** mesesEntre(compra, p.vencimento), 0);
  let de = 0, ate = 10;
  if (vale(ate) > aVista) return null;   // mais de 1000% ao mês: é valor digitado errado
  for (let n = 0; n < 80; n++) { const meio = (de + ate) / 2; if (vale(meio) > aVista) de = meio; else ate = meio; }
  return Math.round(ate * 10000) / 100;
}

/** O pagamento inteiro em uma linha. A janela guarda a de quando abriu e o servidor compara com a gravada (RetratoDe, em RotasDeEvento.cs): qualquer diferença quer dizer que a outra pessoa mexeu. */
export const retratoDe = (i) => (i?.contratado == null ? '' : [[i.contratado, i.forma ?? '', i.aVista ?? '', i.porPessoa == null ? '' : i.contratadas ?? ''].join('|'), ...i.parcelas.map((p) => [p.valor, p.vencimento, p.pagoEm ?? '', p.pagoEm && p.porFora ? 'fora' : ''].join(','))].join(';'));
/** Os campos que gravam estas parcelas. */
export const paraEnviar = (lista) => JSON.stringify(lista.map((p) => ({ centavos: p.valor, vence: p.vencimento, pago: !!p.pagoEm, pagoEm: p.pagoEm ?? null, porFora: !!(p.pagoEm && p.porFora) })));

// ----- A janela de registrar. O estado é um objeto só, e cada toque devolve outro.
// `feitas` é o que já estava pago ao abrir: fica fora do plano, e só muda em "Corrigir". O plano vale para o que falta.

export function abrirPlano(item, hoje) {
  const eram = item?.parcelas ?? [], feitas = eram.filter((p) => p.pagoEm), faltam = eram.filter((p) => !p.pagoEm), plano = lerPlano(faltam, item?.aVista), sugerido = item?.contratado == null ? item?.previsto ?? 0 : 0;
  return {
    retrato: retratoDe(item), antigas: feitas, feitas: feitas.map((p) => ({ valor: emReais(p.valor), vencimento: p.vencimento, pagoEm: p.pagoEm, porFora: !!p.porFora })), corrigindo: false,
    modo: plano?.modo ?? (feitas.length ? 'nada' : 'vez'), fonte: { campo: 'total', texto: plano?.total || sugerido ? emReais(plano?.total || sugerido) : '' },
    entrada: plano?.entrada ? emReais(plano.entrada) : '', entradaEm: plano?.entradaEm ?? hoje, vezes: plano?.modo === 'parcelas' ? plano.vezes : 3, primeira: plano?.primeira ?? somarMeses(hoje, 1),
    jaFoi: !eram.length, dia: faltam[0]?.vencimento ?? (eram.length ? somarMeses(hoje, 1) : hoje), venceEm: faltam.length === 1 ? faltam[0].vencimento : null,
    marcas: eram.length ? [] : null, porFora: false, novas: 0, ajustes: plano && !plano.iguais ? faltam.map((p, k) => ({ chave: `p${k}`, valor: emReais(p.valor), vencimento: p.vencimento })) : null,
    forma: item?.forma ?? '', juros: item?.aVista > 0 ? 'sim' : 'nao', aVista: item?.aVista ? emReais(item.aVista) : '',
  };
}

/** O que a janela mostra e o que ela vai gravar. */
export function calcularPlano(p, hoje) {
  const feitas = p.feitas.map((f) => ({ ...f, valor: lerReais(f.valor) ?? 0, ...(f.desfeito && { pagoEm: null, porFora: false }) })), digitado = lerReais(p.fonte.texto) ?? 0, entrada = p.modo === 'parcelas' ? lerReais(p.entrada) ?? 0 : 0, vezes = Math.min(60, Math.max(1, Math.floor(Number(p.vezes)) || 1));
  const soma = p.modo === 'nada' ? 0 : p.modo === 'parcelas' && p.fonte.campo === 'cada' ? entrada + digitado * vezes : digitado;
  // Cada parcela tem um nome fixo, da entrada à última: a marca de paga segue a parcela certa quando outra entra ou sai.
  const cruas = p.modo === 'nada' ? [] : p.modo === 'vez' ? (soma ? [{ chave: 'unica', valor: soma, vencimento: (p.jaFoi && p.venceEm) || p.dia || hoje }] : [])
    : p.ajustes ? p.ajustes.map((a) => ({ chave: a.chave, valor: lerReais(a.valor) ?? 0, vencimento: a.vencimento }))
    : soma > entrada && p.primeira ? montarParcelas({ total: soma, entrada, entradaEm: p.entradaEm || hoje, vezes, primeira: p.primeira }).map((x, k) => ({ chave: x.entrada ? 'entrada' : `p${entrada > 0 ? k - 1 : k}`, valor: x.valor, vencimento: x.vencimento })) : [];
  // Sem o casal dizer nada, a parcela de um pagamento novo que já venceu aparece marcada, e a tela avisa.
  const paga = (x) => (p.modo === 'vez' ? p.jaFoi : p.marcas ? p.marcas.includes(x.chave) : x.vencimento < hoje);
  const faltam = cruas.map((x) => { const foi = paga(x); return { ...x, pagoEm: !foi ? null : p.modo === 'vez' ? p.dia || hoje : x.vencimento && x.vencimento < hoje ? x.vencimento : hoje, porFora: foi && p.porFora }; });
  const lista = [...feitas, ...faltam].sort((a, b) => a.vencimento.localeCompare(b.vencimento)), total = lista.reduce((t, x) => t + x.valor, 0);
  const comJuros = p.modo === 'parcelas' || lista.length > 1 || (feitas.length > 0 && p.juros === 'sim'), aVista = comJuros && p.juros === 'sim' ? lerReais(p.aVista) : null, juros = jurosDe(total, aVista);
  const correcoes = p.antigas.flatMap((a, k) => { const f = feitas[k], m = f.desfeito ? ['volta a ficar em aberto'] : [a.valor !== f.valor && `de ${reais(a.valor)} para ${reais(f.valor)}`, a.pagoEm !== f.pagoEm && f.pagoEm && `do dia ${dia(a.pagoEm)} para ${dia(f.pagoEm)}`, !!a.porFora !== f.porFora && (f.porFora ? 'agora com dinheiro de outro lugar' : 'agora com o que guardaram aqui')].filter(Boolean); return m.length ? [`${reais(a.valor)} pago em ${dia(a.pagoEm)}: ${m.join(', ')}.`] : []; });
  return { feitas, faltam, lista, total, soma, entrada, vezes, cada: faltam[entrada && !p.ajustes ? 1 : 0]?.valor ?? 0, comJuros, aVista: juros ? aVista : null, juros: juros && { ...juros, aoMes: lista.every((x) => x.vencimento) ? taxaAoMes(lista, aVista) : null }, correcoes };
}

/** O que impede de salvar, em português. Nulo quando está tudo certo. */
export function erroDoPlano(p, c) {
  if (!c.total || c.lista.some((x) => !x.valor || !x.vencimento) || (p.modo !== 'nada' && !c.faltam.length)) return 'Confiram os valores e as datas. Um valor vale assim: 1500 ou 1.500,50.';
  if (c.feitas.some((f) => !f.pagoEm && !f.desfeito)) return 'Falta o dia em que um dos pagamentos foi feito.';
  if (c.lista.length > 60) return 'Cabem até 60 parcelas, contando as que já foram pagas.';
  if (p.modo === 'parcelas' && !p.ajustes && p.entrada.trim() && lerReais(p.entrada) == null) return 'Não deu para entender a entrada. Um valor vale assim: 500 ou 1.500,50.';
  if (c.comJuros && p.juros === 'sim' && p.aVista.trim() && !c.juros) return 'Não deu para entender o preço à vista. Se não souberem, deixem em branco.';
  return c.juros?.aMais < 0 ? 'À vista está mais caro do que as parcelas somadas. Confiram os dois valores.' : null;
}

/** Trocar entre "de uma vez" e "parcelado" mantém o valor que falta, também quando o casal tinha escrito o de cada parcela. */
export const trocarModo = (p, hoje, modo) => { const falta = calcularPlano(p, hoje).faltam.reduce((s, x) => s + x.valor, 0); return { ...p, modo, ...(modo === 'vez' && falta && { fonte: { campo: 'total', texto: emReais(falta) } }) }; };
export const dizerSePagou = (p, hoje, sim) => ({ ...p, jaFoi: sim, dia: (sim ? p.dia > hoje : p.dia <= hoje) ? (sim ? hoje : p.venceEm > hoje ? p.venceEm : somarMeses(hoje, 1)) : p.dia });

const marcadas = (c) => c.faltam.filter((x) => x.pagoEm).map((x) => x.chave);
export const marcarParcela = (p, hoje, chave, sim) => { const m = marcadas(calcularPlano(p, hoje)).filter((x) => x !== chave); return { ...p, marcas: sim ? [...m, chave] : m }; };
/** Abre as parcelas uma a uma, para mudar datas e valores. */
export const umaAUma = (p, hoje) => { const c = calcularPlano(p, hoje); return { ...p, marcas: marcadas(c), ajustes: c.faltam.map((x) => ({ chave: x.chave, valor: emReais(x.valor), vencimento: x.vencimento })) }; };
export const ajustarParcela = (p, chave, campo, v) => ({ ...p, ajustes: p.ajustes.map((a) => (a.chave === chave ? { ...a, [campo]: v } : a)) });
export const tirarParcela = (p, hoje, chave) => ({ ...p, marcas: marcadas(calcularPlano(p, hoje)).filter((x) => x !== chave), ajustes: p.ajustes.filter((a) => a.chave !== chave) });
export const maisUma = (p) => { const u = p.ajustes.at(-1); return { ...p, novas: p.novas + 1, ajustes: [...p.ajustes, { chave: `nova${p.novas + 1}`, valor: u.valor, vencimento: u.vencimento ? somarMeses(u.vencimento, 1) : '' }] }; };
/** Volta às parcelas iguais, com o mesmo total e o mesmo número de vezes. */
export const parcelasIguais = (p, hoje) => { const c = calcularPlano(p, hoje); return { ...p, ajustes: null, entrada: '', fonte: { campo: 'total', texto: emReais(c.faltam.reduce((s, x) => s + x.valor, 0)) }, vezes: p.ajustes.length, primeira: p.ajustes[0].vencimento || p.primeira, marcas: c.faltam.flatMap((x, k) => (x.pagoEm ? [`p${k}`] : [])) }; };
export const corrigirFeita = (p, k, campo, v) => ({ ...p, feitas: p.feitas.map((f, n) => (n === k ? { ...f, [campo]: v } : f)) });
