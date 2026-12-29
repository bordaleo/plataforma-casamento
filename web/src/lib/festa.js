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

/** Como o convite chama quem vai junto. Se não couber em 80 letras, só os primeiros nomes; se ainda não couber, "e mais 3". É a mesma regra do servidor. */
export function nomeDoConvite(l) {
  const curtos = l.map(primeiroNome), tenta = [l, ...l.map((_, k) => (k ? [...curtos.slice(0, -k), `mais ${k}`] : curtos))];
  return tenta.map(juntar).find((x) => x.length <= 80) ?? l[0].slice(0, 80);
}

/** "Casamento da Marina e do Davi" vira ["Marina", "Davi"]. */
export const doisNomes = (nome) => { const p = semPrefixo(nome).split(/\s+(?:e|&)\s+(?:d[aeo]s? )?/i); return p.length === 2 ? p : [semPrefixo(nome)]; };
export const enderecoSugerido = (nome) => doisNomes(nome).join(' e ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-|-$/g, '');

export const ehComida = (i) => /jantar|almo[cç]o|buffet|bufê|comida|churrasco/i.test(i.nome);

// "2 filhos", "Rita +1", "Rita e dois filhos", "os 3 netos da Ana": quantas pessoas são e como chamar cada uma até o casal pôr o nome.
// Só abre um grupo simples: um número e no máximo uma ligação no trecho. O resto fica como foi escrito, e a tela avisa. Todo nome digitado chega ao servidor.
const porExtenso = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, três: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
const numeros = new RegExp(`(?<![\\p{L}\\d])(?:\\d{1,3}|${Object.keys(porExtenso).join('|')})(?![\\p{L}\\d])`, 'giu'), ligacoes = /(?<!\S)(?:e mais|e com|e|com|mais)(?!\S)|\+/gi;
const ligaNoFim = /(?:^|\s)(e mais|e com|e|com|mais)$|\+$/i, artigo = /(?:^|\s)(?:os|as|meus|minhas|seus|suas)$/i, idade = /^(?:anos?|aninhos?|m[eê]s|meses)\)?$/i, soIdade = /^\d{1,3} (?:anos?|aninhos?|m[eê]s|meses)$/i, daquem = /^d[aeo]s?\s/i;
const vaga = /^(lugar|cadeira|convite)$/, daFamilia = /^(?:a\s+)?fam[ií]lia(?=\s|$)/i, parteDaFamilia = /^(adult[oa]|homem|mulher|jovem|idos[oa]|convidad[oa]|pessoa)$/;
const gente = new Set('filho filha filhinho filhinha neto neta bisneto bisneta sobrinho sobrinha primo prima irmao irma tio tia avo cunhado cunhada afilhado afilhada enteado enteada genro nora sogro sogra pai mae namorado namorada noivo noiva marido esposa padrinho madrinha dama pajem amigo amiga colega vizinho vizinha crianca bebe adolescente jovem adulto adulta idoso idosa homem mulher menino menina rapaz moca garoto garota senhor senhora gemeo gemea convidado convidada acompanhante pessoa casal lugar cadeira convite'.split(' '));
const singular = (p) => p.toLowerCase().replace(/^casais$/, 'casal').replace(/ões$/, 'ão').replace(/ns$/, 'm').replace(/([rz])es$/, '$1').replace(/s$/, '');
const semSinais = (p) => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const chaveDe = (palavra) => semSinais(singular(palavra));
const lugaresPara = (n, nome, deQuem = '') => Array.from({ length: n }, (_, k) => `${nome}${n > 1 ? ` ${k + 1}` : ''}${deQuem}`);

/** As partes de um trecho com um número só: "Rita e | 2 | filhos | da Ana". Nulo se não há número; { varios } se há mais de um. */
function partesDe(trecho) {
  const l = [...trecho.matchAll(numeros)]; if (!l.length) return null; if (l.length > 1) return { varios: true };
  const [{ 0: numero, index }] = l, antes = trecho.slice(0, index).trim().replace(artigo, ''), depois = trecho.slice(index + numero.length).trim();
  const palavra = daquem.test(depois) ? '' : depois.split(' ')[0], deQuem = depois.slice(palavra.length).trim();
  return { algarismo: /\d/.test(numero), quantos: Number(porExtenso[numero.toLowerCase()] ?? numero), ligacao: ligaNoFim.exec(antes)?.[0].trim().toLowerCase(), quem: antes.replace(ligaNoFim, '').trim(), palavra, deQuem };
}

/** Um nome da lista, ou os vários lugares que ele esconde: "2 filhos" vira ["Filho 1", "Filho 2"]. */
export function abrirGrupo(nome) {
  const so = [nome.trim().replace(/\s+/g, ' ')], p = partesDe(so[0]);
  if (!p || p.varios || !p.quantos || (so[0].match(ligacoes) ?? []).length > 1) return so;
  const { algarismo, quantos, ligacao, quem, palavra, deQuem } = p, chave = chaveDe(palavra), conhecida = gente.has(chave), casal = chave === 'casal';
  // O que sobra depois do grupo precisa ser "da Ana", sem outra ligação. "2 filhos Beto" não abre: o Beto sumiria.
  if ((deQuem && !daquem.test(deQuem)) || (deQuem.match(ligacoes) ?? []).length || idade.test(palavra) || (palavra && !conhecida && !/^\p{Ll}+$/u.test(palavra))) return so;
  const n = Math.min(21, quantos * (casal ? 2 : 1)), sufixo = deQuem && ` ${deQuem}`;   // 21 já passa do limite de um convite, e a recusa aparece
  // "Família Souza 4 pessoas" e "Tia Nice com 2 lugares" dizem o total, já com quem está escrito antes.
  const total = quem && (!ligacao || ligacao === 'com') && (vaga.test(chave) || (daFamilia.test(quem) ? parteDaFamilia.test(chave) : chave === 'pessoa' && !ligacao));
  if (total) return n === 1 && deQuem ? so : [quem, ...lugaresPara(n - 1, 'Acompanhante', sufixo)];
  // "Beto Quatro" é nome de gente, "Dom Pedro 2 da Silva" também; "Um amigo" já é uma pessoa só.
  if (!ligacao && (quem ? !conhecida || !algarismo : (quantos === 1 && !casal) || (palavra ? !conhecida : !deQuem))) return so;
  const s = casal ? 'pessoa' : !palavra || vaga.test(chave) ? 'acompanhante' : singular(palavra);
  return [...(quem ? [quem] : []), ...lugaresPara(n, s[0].toUpperCase() + s.slice(1), sufixo)];
}
/** Se um trecho que ficou inteiro tem um número que pode ser gente. "Bento 3 anos", "Um amigo", "Filho 2" e "Dom Pedro 2 da Silva" não têm. */
function naDuvida(trecho) {
  const p = partesDe(trecho); if (!p || p.varios) return !!p;
  const { algarismo, quantos, ligacao, quem, palavra, deQuem } = p;
  if (!quem || /^(?:de|tem)$/i.test(quem)) return !(quantos === 1 && gente.has(chaveDe(palavra)) && (!deQuem || daquem.test(deQuem)));
  if (idade.test(palavra)) return !!deQuem;
  return !!ligacao || (algarismo && !(!palavra && (deQuem ? daquem.test(deQuem) : gente.has(semSinais(quem.toLowerCase())))));
}
/** A vírgula separa pessoas. Só seguem juntos "Família Souza, 4 pessoas", para contar como sem a vírgula, e "Bento, 3 anos", que é a idade do Bento. */
const nomesDe = (linha) => linha.split(/[,;]/).map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean)
  .reduce((l, x) => (l.length && !partesDe(l.at(-1)) && (daFamilia.test(l.at(-1)) ? /^\d/ : soIdade).test(x) ? [...l.slice(0, -1), `${l.at(-1)} ${x}`] : [...l, x]), []);
/** A lista pronta para enviar, com os grupos simples abertos. */
export const abrirGrupos = (texto) => texto.split('\n').map((l) => nomesDe(l).flatMap(abrirGrupo).join(', ')).join('\n');
/** Um convite que já existe recebe uma pessoa por linha, com os grupos abertos. */
export const umaPorLinha = (texto) => texto.split('\n').flatMap(nomesDe).flatMap(abrirGrupo).join('\n');
/** "Rita e Paulo" pode ser um casal, e "Rita e filhos", mais gente. Não separa sozinho, porque "Ana e Silva" também é nome: só avisa. */
const juntaGente = (x) => /(?:^|\s)e\s+(?:os\s+|as\s+|(?:seu|sua|meu|minha)s?\s+)?\p{L}+/iu.test(x);
/** O que dizer enquanto o casal escreve. Vazio quando cada nome é uma pessoa. Também avisa do trecho que ficou inteiro e pode ser mais gente. */
export function avisoDeGrupos(texto) {
  const l = texto.split('\n').flatMap(nomesDe).map((x) => [x, abrirGrupo(x)]).filter(([x, g]) => g.length > 1 || g[0] !== x || naDuvida(x) || juntaGente(x)), resto = l.length - 3;
  const inteiro = ([x, g]) => g.length === 1 && g[0] === x;
  return [...l.slice(0, 3).map(([x, g]) => (g.length > 20 ? `“${x}” passa de 20 pessoas, o limite de um convite.` : `“${x}” entra como ${inteiro([x, g]) ? 'uma pessoa só' : g.length > 4 ? `${g.length} pessoas, de ${g[0]} a ${g.at(-1)}` : juntar(g)}.`)),
    ...(resto > 0 ? [`E mais ${resto} ${resto === 1 ? 'nome' : 'nomes'} assim: confiram o total.`] : []), ...(l.some(inteiro) ? ['Se for mais gente, separem cada nome com vírgula.'] : [])].join(' ');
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
