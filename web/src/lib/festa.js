// Convidados, site do casal e presentes: o que o painel e a página do convidado calculam igual.
import { mesesEntre } from './contas.js';
import { juntar } from './frases.js';

/** O dia que fica a `n` meses cheios de hoje. Se o mês não tem o dia 29, 30 ou 31, vale o dia 1 do seguinte: antes dele o último mês ainda não fechou. */
export function daquiAMeses(hoje, n) {
  const [a, m, d] = hoje.split('-').map(Number), ultimo = new Date(Date.UTC(a, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo + 1))).toISOString().slice(0, 10);
}

export const semPrefixo = (nome) => nome.replace(/^casamento d[aeo]s? /i, '');
/** O nome que os outros convidados veem. "Vó Dita" não vira só "Vó". É a mesma regra do servidor. */
const tratamento = /^(v[óô]|av[óô]|tia|tio|titia|titio|seu|dona|do[nm]|sr|sra|dr|dra|padre|pastor|pastora|prim[oa]|madrinha|padrinho|irmã|irmão)\.?$/i;
export const primeiroNome = (nome) => { const p = nome.trim().split(/\s+/); return tratamento.test(p[0]) && p[1] ? `${p[0]} ${p[1]}` : p[0]; };

/** "Casamento da Marina e do Davi" vira ["Marina", "Davi"]. */
export const doisNomes = (nome) => { const p = semPrefixo(nome).split(/\s+(?:e|&)\s+(?:d[aeo]s? )?/i); return p.length === 2 ? p : [semPrefixo(nome)]; };
export const enderecoSugerido = (nome) => doisNomes(nome).join(' e ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-|-$/g, '');

export const ehComida = (i) => /jantar|almo[cç]o|buffet|bufê|comida|churrasco/i.test(i.nome);

// "2 filhos", "Rita +1", "Rita e dois filhos", "os 3 netos da Ana": quantas pessoas são e como chamar cada uma até o casal pôr o nome.
// Na dúvida não abre: só com uma ligação ("e 2 filhos", "+1") ou com uma palavra de gente. "Bento 3 anos" é uma pessoa, e "Tia Nice 2 lugares" são duas.
const porExtenso = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, três: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
const grupo = new RegExp(`^(?:(.*\\s|.*\\+))?(\\d{1,3}|${Object.keys(porExtenso).join('|')})(?:\\s+(\\p{L}+)(.*))?$`, 'iu'), liga = /(^|\s)(e|com|mais|\+)$|\+$/i, artigo = /(^|\s)(os|as|meus|minhas|seus|suas)$/i;
const idade = /^(anos?|aninhos?|m[eê]s|meses|semanas?|dias?)$/i, vaga = /^(lugar|cadeira|convite)$/;
const gente = new Set('filho filha filhinho filhinha neto neta bisneto bisneta sobrinho sobrinha primo prima irmao irma tio tia avo cunhado cunhada afilhado afilhada enteado enteada genro nora sogro sogra pai mae namorado namorada noivo noiva marido esposa padrinho madrinha dama pajem amigo amiga colega vizinho vizinha crianca bebe adolescente jovem adulto adulta idoso idosa homem mulher menino menina rapaz moca garoto garota senhor senhora gemeo gemea convidado convidada acompanhante pessoa casal lugar cadeira convite'.split(' '));
const singular = (p) => p.toLowerCase().replace(/^casais$/, 'casal').replace(/ões$/, 'ão').replace(/ns$/, 'm').replace(/([rz])es$/, '$1').replace(/s$/, '');
const semSinais = (p) => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const lugaresPara = (n, nome, deQuem = '') => Array.from({ length: n }, (_, k) => `${nome}${n > 1 ? ` ${k + 1}` : ''}${deQuem}`);

const umNumero = `(?:\\d{1,3}|${Object.keys(porExtenso).join('|')})`, tempo = '(?:anos?|aninhos?|m[eê]s|meses|semanas?|dias?)', quanto = `${umNumero}(?:\\s*(?:e|ou|a)\\s+${umNumero})*\\s+${tempo}(?:\\s+cada)?(?:\\s+e\\s+mei[oa])?`;
const umDeCada = `uma?\\s+(?:de|com)\\s+${umNumero}(?:\\s+${tempo})?\\s+e\\s+(?:uma?|outr[oa])\\s+(?:de|com)\\s+${umNumero}\\s+${tempo}`, umaIdade = `(?:${umDeCada}|${quanto}(?:\\s+e\\s+${quanto})*)`;
/** "2 filhos de 3 e 5 anos": as idades do fim não são gente. */
const idadesNoFim = new RegExp(`(?:\\s+(?:de|com|e|tem|têm))*\\s+${umaIdade}$`, 'iu');
/** "5 pessoas sendo 2 crianças": as crianças já estão nas 5. */
const jaContados = /^(.*\d.*?)\s+(?:sendo|incluindo|inclusive|contando|d[oa]s quais)\s.*$/i, pessoasCom = /^(.*\d+\s+pessoas)\s+(?:com\s|(?=\d)).*$/i;
const daFamilia = /^(?:a\s+)?fam[ií]lia(?=\s|$)/i, parteDaFamilia = /^(adult[oa]|homem|mulher|jovem|idos[oa]|convidad[oa]|pessoa)$/;

/** Um nome da lista, ou os vários lugares que ele esconde: "2 filhos" vira ["Filho 1", "Filho 2"]. */
export function abrirGrupo(nome) {
  const so = [nome.trim()], semDetalhe = (jaContados.exec(so[0]) ?? pessoasCom.exec(so[0]))?.[1] ?? so[0].replace(idadesNoFim, '');
  if (semDetalhe && semDetalhe !== so[0]) { const l = abrirGrupo(semDetalhe); return l.length > 1 ? l : so; }
  const [, comeco = '', numero, oque, resto = ''] = grupo.exec(so[0]) ?? [];
  if (!numero) return so;
  // "2 filhos de 3 anos e Lia": as idades saem, e quem vem depois fica.
  if (idade.test(oque ?? '')) { const antes = abrirGrupo(comeco.trim().replace(/(^|\s)(de|com|e)$/i, '').trim()), depois = /^\s+(?:e|mais|com)\s+(.+)$/i.exec(resto)?.[1]; return antes.length > 1 ? [...antes, ...(depois ? abrirGrupo(depois) : [])] : so; }
  const emAlgarismo = /\d/.test(numero), quantos = emAlgarismo ? Number(numero) : porExtenso[numero.toLowerCase()];
  const antes = comeco.trim().replace(artigo, '').trim(), ligacao = liga.exec(antes)?.[0].trim().toLowerCase(), quem = antes.replace(liga, '').trim(), daquem = /^d[aeo]s?$/i.test(oque ?? '');
  const palavra = oque && !daquem ? singular(oque) : '', chave = semSinais(palavra), conhecida = gente.has(chave), casal = chave === 'casal', n = Math.min(21, quantos * (casal ? 2 : 1));   // 21 já passa do limite de um convite, e a recusa aparece
  if (!n) return so;
  // "Família Souza 4 pessoas" e "Tia Nice com 2 lugares" dizem o total, já com quem está escrito antes.
  if (quem && ((vaga.test(chave) && (!ligacao || ligacao === 'com')) || (chave === 'pessoa' && !ligacao) || (daFamilia.test(quem) && !/\d/.test(quem) && parteDaFamilia.test(chave) && (!ligacao || ligacao === 'com')))) return [quem, ...lugaresPara(n - 1, 'Acompanhante')];
  // "Beto Quatro" é nome de gente, "Dom Pedro 2 da Silva" também; "Um amigo" já é uma pessoa só.
  if (!ligacao && (quem ? !conhecida || !emAlgarismo : palavra ? !conhecida : !oque && !emAlgarismo)) return so;
  if (n === 1 && !ligacao && !quem) return so;
  const s = casal ? 'pessoa' : !palavra || vaga.test(chave) ? 'acompanhante' : palavra, deQuem = daquem ? ` ${oque}${resto}` : /^\s+d[aeo]s?\s/i.test(resto) ? resto : '';
  return [...(quem ? abrirGrupo(quem) : []), ...lugaresPara(n, s[0].toUpperCase() + s.slice(1), deQuem)];
}
/** A vírgula separa pessoas, mas não as idades: "2 filhos, 3 e 5 anos" e "3 filhos de 2, 4 e 6 anos". */
const entreIdades = new RegExp(`(?<=\\s${umNumero})\\s*,\\s*(?=(?:${umNumero}\\s*,\\s*)*${umaIdade}\\s*(?:[,;]|$))`, 'giu'), antesDaIdade = new RegExp(`[,;]\\s*(?=(?:(?:de|com|tem|têm)\\s+)?${umaIdade}\\s*(?:[,;]|$))`, 'giu');
const nomesDe = (linha) => linha.replace(entreIdades, ' e ').replace(antesDaIdade, ' ').split(/[,;]/).map((x) => x.trim()).filter(Boolean);
/** A lista pronta para enviar: nenhum grupo entra como uma pessoa só. */
export const abrirGrupos = (texto) => texto.split('\n').map((l) => nomesDe(l).flatMap(abrirGrupo).join(', ')).join('\n');
/** Um convite que já existe recebe uma pessoa por linha, com os grupos abertos. */
export const umaPorLinha = (texto) => texto.split('\n').flatMap(nomesDe).flatMap(abrirGrupo).join('\n');
/** O que dizer enquanto o casal escreve. Vazio quando cada nome é uma pessoa. Também avisa do número que não foi entendido como gente. */
export function avisoDeGrupos(texto) {
  const naoEntendi = (x) => (daFamilia.test(x) && /\d\)?$/.test(x)) || [...x.replace(idadesNoFim, '').matchAll(/(?<![\d\p{L}])(\d{1,3})\s+(\p{L}+)/gu)].some(([, n, oque]) => Number(n) > 1 && !idade.test(oque) && !/^(d[aeo]s?|e|ou|a)$/i.test(oque));
  const l = texto.split('\n').flatMap(nomesDe).map((x) => [x, abrirGrupo(x)]).filter(([x, g]) => g.length > 1 || g[0] !== x || naoEntendi(x)), resto = l.length - 3;
  return [...l.slice(0, 3).map(([x, g]) => (g.length > 20 ? `“${x}” passa de 20 pessoas, o limite de um convite.` : `“${x}” entra como ${g.length === 1 && g[0] === x ? 'uma pessoa só' : g.length > 4 ? `${g.length} pessoas, de ${g[0]} a ${g.at(-1)}` : juntar(g)}.`)), ...(resto > 0 ? [`E mais ${resto} ${resto === 1 ? 'nome' : 'nomes'} assim: confiram o total.`] : [])].join(' ');
}

/** Por que a lista ficou vazia: a busca não achou, ou ninguém está nesta parte dela. */
export const listaVazia = (busca, filtro) => (busca.trim() ? (filtro === 'Todos' ? 'Ninguém com este nome.' : 'Ninguém com este nome nesta parte da lista.') : { Pendente: 'Todo mundo já respondeu.', Vai: 'Ninguém disse que vai por enquanto.', NaoVai: 'Ninguém disse que não vai.' }[filtro]);

/** Cada linha é um convite; vírgulas separam quem vai junto. */
export function lerLista(texto) { const l = abrirGrupos(texto).split('\n').map((x) => x.split(/[,;]/).filter((n) => n.trim()).length).filter(Boolean); return { convites: l.length, pessoas: l.reduce((s, n) => s + n, 0) }; }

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

/** O que dizer ao convidado quando o casal tirou aquilo em que ele estava mexendo. */
export const oQueSaiu = (rota) => (/^\/presentes\//.test(rota) ? 'O casal tirou este presente da lista. Escolha outro.' : /^\/promessas\//.test(rota) ? 'Este presente saiu do seu convite. Se já pagou, fale com o casal.' : 'O casal mudou este convite. Confira como ficou.');

/** As mesas de quem já tem o lugar pago pelo que o casal guardou: é nelas que a vela acende. */
export function mesasAcesas(d, s, ocupadas) {
  const conta = lugares(d.convites, s.festa), pagos = new Set();
  if (!conta) return new Set();
  for (const c of d.convites) c.pessoas.filter((p) => p.resposta !== 'NaoVai').slice(0, conta.linhas.get(c.id)?.tem ?? 0).forEach((p) => pagos.add(p.id));
  const gente = [...ocupadas.values()].map((o) => o.pessoa), apagadas = new Set(gente.filter((p) => !pagos.has(p.id)).map((p) => p.mesaId));
  return new Set(gente.map((p) => p.mesaId).filter((id) => !apagadas.has(id)));
}
