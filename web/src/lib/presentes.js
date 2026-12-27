// A lista de presentes: o que sugerir, que foto combina, como comparar com a loja e que conselho dar. Vale igual para o casal e o convidado.
import { catalogo, PRECOS_VISTOS_EM } from './catalogo.js';
import { reais } from './contas.js';
import { ehComida, nomeDoMes } from './festa.js';

const limpo = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const doCatalogo = (id) => catalogo.find((c) => c.id === id);
export const fotoDe = (id) => `/presentes/${id}.webp`;
export const dadas = (p) => p.promessas.reduce((s, x) => s + x.partes, 0);

/** Divide um valor sem deixar centavo quebrado: se não der exato, arredonda cada parte para o real de cima. */
export const parteDe = (total, n) => (total % n === 0 ? total / n : Math.ceil(total / n / 100) * 100);
/** Em quantas pessoas dividir para cada uma dar por volta de R$ 150. */
export function divisaoBoa(total) {
  if (total <= 25000) return 1;
  // Entre as vizinhas, vence a que divide sem sobra: aí a soma das partes é o próprio preço.
  const n = Math.min(40, Math.max(2, Math.round(total / 15000)));
  return [n, n + 1, n - 1, n + 2, n - 2].find((x) => x >= 2 && x <= 40 && total % x === 0) ?? n;
}

/** "Jogo de panela" acha as panelas do catálogo. Vence o termo mais comprido: "panela de pressão" ganha de "panela". */
export function parecidoCom(nome) {
  const t = ` ${limpo(nome).replace(/[^a-z0-9]+/g, ' ')} `;
  let achou = null, tamanho = 0;
  for (const c of catalogo) for (const termo of c.termos) if (termo.length > tamanho && new RegExp(` ${termo}(s|es)? `).test(t)) [achou, tamanho] = [c, termo.length];
  return achou;
}

/** O preço de loja só entra sozinho quando é o mesmo produto: "Capa de sofá" lembra o sofá na foto, mas não custa igual. */
export function mesmoProduto(nome, c) {
  const um = (t) => limpo(t).replace(/[^a-z0-9]+/g, ' ').trim().replace(/s\b/g, '');
  return !!c?.loja && [c.nome, ...(c.mesmos ?? [])].some((n) => um(n) === um(nome));
}

export const paraEnviar = (reaisEmCentavos) => (reaisEmCentavos / 100).toFixed(2).replace('.', ',');
/** Um item do catálogo no formato que a lista usa. A `chave` separa dois presentes de mesmo nome. */
export function comoPresente(c) {
  return { chave: c.id, nome: c.nome, descricao: c.descricao, valor: parteDe(c.total, c.partes), partes: c.partes, foto: fotoDe(c.id), loja: c.loja ? { de: c.loja[0], ate: c.loja[1], vistoEm: PRECOS_VISTOS_EM } : null };
}
/** A lista pronta para enviar. Cada presente leva um id só dele, guardado em `ids`: repetir o envio não duplica nada. */
export const paraALista = (l, ids) => l.map((p) => { if (!ids.has(p.chave)) ids.set(p.chave, crypto.randomUUID()); return { ...campos(p), id: ids.get(p.chave) }; });
export const campos = (p) => ({ nome: p.nome, descricao: p.descricao ?? '', valor: paraEnviar(p.valor), partes: String(p.valorLivre ? 1 : p.partes), foto: p.foto ?? '', lojaDe: p.loja ? paraEnviar(p.loja.de) : '', lojaAte: p.loja ? paraEnviar(p.loja.ate) : '', lojaVistoEm: p.loja?.vistoEm ?? '', livre: p.valorLivre ? 'sim' : '', link: p.link ?? '' });

/** O presente em que cada pessoa escolhe quanto dar. O valor é o mínimo. */
export const LIVRE = { nome: 'O valor que você quiser', descricao: 'Qualquer valor deixa a festa mais perto.', valor: 2000, partes: 1, valorLivre: true, foto: fotoDe('festa-mesa'), loja: null };

/** Escolhido e nunca pago: o mês combinado passou, ou era para agora e já faz uma semana. Quem avisou que pagou não entra. */
export function parada(x, hoje) {
  if (x.recebidaEm || x.avisadaEm || x.naoAchadaEm) return false;
  if (x.mes.slice(0, 7) < hoje.slice(0, 7)) return true;
  const escolheu = x.criadaEm && new Date(x.criadaEm).toLocaleDateString('sv-SE');
  return !!escolheu && x.mes.slice(0, 7) === escolheu.slice(0, 7) && (new Date(hoje) - new Date(escolheu)) / 864e5 >= 7;
}

/** Por que estão parados. O mês combinado pode ser este mesmo: aí ele não passou. */
export function motivoDaParada(paradas, hoje) {
  const passou = paradas.filter((x) => x.mes.slice(0, 7) < hoje.slice(0, 7)).length;
  return passou === paradas.length ? 'O mês combinado passou e ninguém avisou que pagou.' : passou ? 'Já era para ter chegado, e ninguém avisou que pagou.' : `${paradas.length === 1 ? 'Era' : 'Eram'} para agora, já faz uma semana e ninguém avisou que pagou.`;
}

/** Presentes que pagam a própria festa, tirados do que o casal ainda não contratou. */
export function daFesta(itens) {
  const foto = (n) => fotoDe(/dj|banda|som|pista|m[uú]sica/i.test(n) ? 'festa-pista' : /foto|v[ií]deo|film/i.test(n) ? 'festa-foto' : /bolo|doce/i.test(n) ? 'festa-bolo' : 'festa-mesa');
  const mesa = itens.find((i) => i.unidades > 1 && (i.porPessoa != null || ehComida(i)));
  const um = mesa && { chave: `lugar ${mesa.id}`, nome: /^(jantar|almoço|churrasco|buffet|bufê)$/i.test(mesa.nome) ? `Um lugar no ${mesa.nome.toLowerCase()}` : `Um lugar em “${mesa.nome}”`, descricao: 'Alguém de quem a gente gosta come por sua conta.', valor: Math.ceil(mesa.valor / mesa.unidades), partes: 20, foto: fotoDe('festa-mesa'), loja: null };
  return [um, ...itens.filter((i) => i !== mesa && !i.contratado && i.valor >= 20000).slice(0, 5).map((i) => { const partes = Math.max(2, divisaoBoa(i.valor)); return { chave: `parte ${i.id}`, nome: `Uma parte: ${i.nome}`, descricao: 'Ajuda direto na conta da festa.', valor: parteDe(i.valor, partes), partes, foto: foto(i.nome), loja: null }; })].filter((x) => x?.valor > 0);
}

export const gostos = [
  { id: 'casa', nome: 'Vamos montar a casa', grupos: ['cozinha', 'casa', 'grandes'], foto: 'panelas' },
  { id: 'pronta', nome: 'Já temos casa', grupos: ['comeco', 'casa'], foto: 'cafe-na-cama' },
  { id: 'viagem', nome: 'Queremos viajar', grupos: ['viagem'], foto: 'viagem-praia' },
  { id: 'festa', nome: 'Ajudar a pagar a festa', grupos: ['festa'], foto: 'festa-mesa' },
];
const faixa = (v) => (v <= 15000 ? 0 : v <= 30000 ? 1 : 2);

/**
 * Monta uma lista equilibrada: quatro em cada dez até R$ 150, quatro até R$ 300 e o resto acima, e com pelo menos uma opção livre por convite.
 * Pega um de cada assunto por vez, para a lista não ficar só com panela.
 */
export function montarLista(escolhidos, { convites = 0, itens = [], jaTem = [] } = {}) {
  const usadas = new Set(jaTem.map((p) => limpo(p.nome))), grupos = [...new Set(gostos.filter((g) => escolhidos.includes(g.id)).flatMap((g) => g.grupos))];
  const filas = grupos.map((g) => (g === 'festa' ? daFesta(itens) : catalogo.filter((c) => c.grupo === g).map(comoPresente)).filter((p) => !usadas.has(limpo(p.nome))));
  const quantos = Math.min(24, Math.max(10, Math.ceil(convites / 3))), cota = [Math.ceil(quantos * .4), Math.ceil(quantos * .4), Math.ceil(quantos * .3)];
  const lista = [], tira = (fila, serve) => { const i = fila.findIndex(serve); return i < 0 ? null : fila.splice(i, 1)[0]; };
  for (let rodada = 0; rodada < 60 && lista.length < quantos && filas.some((f) => f.length); rodada++) {
    const f = filas[rodada % filas.length], p = tira(f, (x) => cota[faixa(x.valor)] > 0) ?? (rodada >= 30 ? f.shift() : null);
    if (p) { cota[faixa(p.valor)]--; lista.push(p); }
  }
  // Quem monta a lista não pode deixar faltar: se as partes não cobrem os convites, divide mais os presentes que aguentam.
  let vagas = lista.reduce((s, p) => s + p.partes, 0);
  for (const p of [...lista].sort((a, b) => b.valor - a.valor)) {
    const total = p.valor * p.partes; let n = Math.min(p.partes * 2, Math.floor(total / 4000), p.partes + convites - vagas);
    while (n > p.partes && total % (n * 100)) n--;
    if (vagas < convites && n > p.partes) { vagas += n - p.partes; [p.valor, p.partes] = [total / n, n]; }
  }
  return lista.sort((a, b) => a.valor - b.valor);
}

/** O preço do presente inteiro perto do preço de loja. Sem preço de loja, não há comparação. */
export function comparar(p) {
  if (!p.loja) return null;
  const total = p.valor * p.partes, { de, ate, vistoEm } = p.loja, arredondou = p.partes > 1 ? p.partes * 100 - 1 : 0;   // parteDe sobe cada parte em menos de R$ 1: isso não é cobrar acima da loja
  return { total, de, ate, vistoEm, faixa: de === ate ? reais(de) : `${reais(de)} a ${reais(ate)}`, quando: `${nomeDoMes(vistoEm)} de ${vistoEm.slice(0, 4)}`, como: total > ate + arredondou ? 'acima' : total < de ? 'abaixo' : 'dentro' };
}

/** O que cabe no que o convidado pensou em dar, com o melhor aproveitamento na frente. Sem valor, a lista fica na ordem do casal. */
export function cabeEm(presentes, quanto) {
  const livre = (p) => p.livres > 0;
  if (!quanto) return [...presentes.filter(livre), ...presentes.filter((p) => !livre(p))].map((p) => ({ p, partes: 1 }));
  const cabem = presentes.filter((p) => livre(p) && p.valor <= quanto);
  // O de valor livre sempre cabe, então fica no fim: na frente vem o que ajuda a escolher.
  return [...cabem.filter((p) => !p.valorLivre).map((p) => ({ p, partes: Math.min(p.livres, Math.floor(quanto / p.valor)) })).sort((a, b) => b.p.valor * b.partes - a.p.valor * a.partes), ...cabem.filter((p) => p.valorLivre).map((p) => ({ p, partes: 1, quanto }))];
}
/** As faixas que fazem sentido para esta lista. Menos de duas não ajudam ninguém a escolher. */
export function valoresParaEscolher(presentes) {
  const l = presentes.filter((p) => p.livres > 0 && !p.valorLivre), uteis = [10000, 15000, 20000, 30000, 50000].filter((v) => l.some((p) => p.valor <= v) && l.some((p) => p.valor > v));
  return l.length > 4 && uteis.length > 1 ? uteis.slice(0, 4) : [];
}

/** Conselhos tirados da lista do casal, o mais importante na frente. Cada um diz por quê e o que fazer. */
export function dicas(d) {
  const l = d.presentes, r = [], por = (id, titulo, texto, botao, faz) => r.push({ id, titulo, texto, botao, faz });
  if (!l.length) return r;
  const livres = l.filter((p) => dadas(p) < p.partes), vagas = livres.reduce((s, p) => s + p.partes - dadas(p), 0), semPresente = d.convites.filter((c) => !(c.pessoas?.length && c.pessoas.every((p) => p.resposta === 'NaoVai')) && !l.some((p) => p.promessas.some((x) => x.conviteId === c.id))).length;
  const caro = l.find((p) => p.partes === 1 && p.valor > 40000 && !dadas(p));
  if (caro) { const n = divisaoBoa(caro.valor); por('dividir', `Dividam “${caro.nome}”`, `Pouca gente dá ${reais(caro.valor)} de uma vez. Em ${n} partes, fica ${reais(parteDe(caro.valor, n))} para cada pessoa.`, `Dividir em ${n}`, { editar: caro.id, campos: campos({ ...caro, valor: parteDe(caro.valor, n), partes: n }) }); }
  if (semPresente > vagas) por('vagas', 'Vai faltar presente', `São ${semPresente} convites que ainda não escolheram e só ${vagas} ${vagas === 1 ? 'opção livre' : 'opções livres'}.`, 'Pôr mais opções', { abrir: { tipo: 'catalogo' } });
  const baratos = livres.filter((p) => p.valor <= 15000);
  if (livres.length > 3 && baratos.length < 3) por('baratos', 'Ponham opções até R$ 150', baratos.length ? `Só há ${baratos.length} assim. Quem está apertado também quer dar alguma coisa.` : 'Não há nenhuma. Quem está apertado também quer dar alguma coisa.', 'Ver ideias até R$ 150', { abrir: { tipo: 'catalogo', ate: 15000 } });
  const alto = l.map((p) => ({ p, c: comparar(p) })).find(({ p, c }) => c && c.total > c.ate * 1.15 && !dadas(p));
  if (alto) por('acima', `“${alto.p.nome}” está acima da loja`, `Vocês pedem ${reais(alto.c.total)}, e nas lojas custa de ${alto.c.faixa}. O convidado vê essa comparação.`, 'Rever o valor', { abrir: { tipo: 'presente', id: alto.p.id } });
  const semFoto = l.filter((p) => !p.foto);
  if (semFoto.length) por('foto', semFoto.length === 1 ? `Falta a foto de “${semFoto[0].nome}”` : `${semFoto.length} presentes estão sem foto`, 'Com foto, o convidado entende na hora o que está dando.', 'Escolher a foto', { abrir: { tipo: 'presente', id: semFoto[0].id } });
  if (!l.some((p) => p.valorLivre)) por('livre', 'Deixem um presente de valor livre', 'Tem gente que quer ajudar e não se encaixa em nenhum valor. Neste, cada um escolhe quanto dar.', 'Criar um', { abrir: { tipo: 'presente', ideia: LIVRE } });
  return r;
}
