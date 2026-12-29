// Fornecedores: quem procurar primeiro, o que perguntar e o que cada proposta muda na festa.
import { oQueMudou } from './reenvio.js';
import { lerReais, reais, situacao } from './contas.js';
import { contagem, paraWhatsApp, semPrefixo } from './festa.js';
import { diaLongo, emReais, maiorFalta } from './frases.js';
import { comLista } from './painel-exemplo.js';
import { gerais, perguntas } from './perguntas.js';

/** `meses`: com quanta antecedência se costuma fechar, da pesquisa em perguntas.js. `busca`: como se procura na internet. */
export const tipos = {
  espaco: { nome: 'Espaço', foto: 'mesa-longa', busca: 'espaço para festa de casamento', acha: /sal[ãa]o|s[íi]tio|espa[çc]o|ch[áa]cara|local|fazenda|casa de festa|igreja/i },
  comida: { nome: 'Comida e bebida', foto: 'mesa-varal', busca: 'buffet para casamento', acha: /jantar|almo[çc]o|buffet|buf[êe]|comida|churrasco|bebida|\bbar\b|chopp|drinks?/i },
  foto: { nome: 'Foto e vídeo', foto: 'fotografa', busca: 'fotógrafo de casamento', acha: /fot[oó]|v[íi]deo|filma|[áa]lbum/i },
  musica: { nome: 'Música', foto: 'pista-2', busca: 'DJ para casamento', acha: /\bdjs?\b|banda|m[úu]sica|\bsom\b|luz|ilumina/i },
  cerimonial: { nome: 'Cerimonialista', foto: 'confete-2', busca: 'cerimonialista de casamento', acha: /cerimonial|assessor|celebrante/i },
  roupa: { nome: 'Roupa dos noivos', foto: 'corrida', busca: 'vestido de noiva e traje', acha: /vestido|terno|roupa|traje|sapato/i },
  flores: { nome: 'Flores e decoração', foto: 'mesa-velas', busca: 'decoração de casamento', acha: /flor|decora|buqu[êe]|ambienta/i },
  bolo: { nome: 'Bolo e doces', foto: 'bolo', busca: 'bolo e doces de casamento', acha: /bolo|doce|brigadeiro|sobremesa/i },
  beleza: { nome: 'Cabelo e maquiagem', foto: 'noiva-braco', busca: 'maquiagem e penteado para noiva', acha: /cabelo|maqui|beleza|penteado|dia da noiva/i },
  convites: { nome: 'Convites e lembranças', foto: 'ladeira', busca: 'convite de casamento', acha: /convite|papelaria|lembran/i },
  outro: { nome: 'Outro', foto: 'varal', busca: 'fornecedor para casamento', acha: /$^/ },
};
export const tipoDe = (nome) => Object.keys(tipos).find((t) => tipos[t].acha.test(nome)) ?? 'outro';
/** Cartório e alianças não têm roteiro de perguntas nem fornecedor para comparar, mas têm foto. */
export const semFornecedor = (nome) => /cart[óo]rio|civil|alian[çc]a/i.test(nome);
export const fotoDoItem = (nome) => (semFornecedor(nome) ? 'maos-dadas' : tipos[tipoDe(nome)].foto);

export const situacoes = { Pensando: 'Pensando', Conversando: 'Conversando', Escolhido: 'Escolhido', Descartado: 'Não deu' };
export const pessoasNaConta = (d) => { const n = contagem(d.convites); return n.total - n.nao; };
/** O preço inteiro: a proposta mais o que apareceu por fora. Null sem proposta, ou quando é por pessoa e ainda não há lista. */
export function totalDe(f, pessoas) { return f.preco == null || (f.porPessoa && !pessoas) ? null : (f.porPessoa ? f.preco * pessoas : f.preco) + f.porFora; }

/** Quem vai fazer: o escolhido em Fornecedores ou, sem ele, o nome escrito no item. Toda tela pergunta aqui. O telefone de um nunca aparece com o nome do outro. */
export function quemFaz(d, item) {
  const f = d.fornecedores.find((x) => x.itemId === item.id && x.situacao === 'Escolhido');
  return f ? { nome: f.nome, contato: f.contato ?? (!item.fornecedor || item.fornecedor === f.nome ? item.contato : null), escolhido: f } : item.fornecedor ? { nome: item.fornecedor, contato: item.contato, escolhido: null } : null;
}
/** O recado de depois de escolher. Quem já assinou não é mandado assinar de novo. */
export const recadoDaEscolha = (d, f) => { const i = d.itens.find((x) => x.id === f.itemId); return i.contratado != null ? `${f.nome} ficou marcado em “${i.nome}”. O contrato que vocês já registraram não mudou.` : `${f.nome} vai fazer a festa. Quando fecharem, registrem o pagamento em Festa.`; };

/** A festa se este fosse o escolhido: a mesma conta de RotasDosFornecedores. Contrato assinado não muda, e o nome e o contato escritos no item também não: quemFaz mostra o escolhido por cima. */
export function escolher(d, f) {
  return aplicar({ ...d, fornecedores: d.fornecedores.map((x) => (x.id === f.id ? { ...x, situacao: 'Escolhido' } : x.itemId === f.itemId && x.situacao === 'Escolhido' ? { ...x, situacao: 'Conversando' } : x)) }, f);
}
/** Fechar a partir de uma proposta: a janela já conta o item como ele fica com ela, e o servidor escolhe e registra no mesmo envio. O preço que a tela mostrava vai junto. */
export const daProposta = (f) => ({ fornecedor: f.id, de_preco: emReais(f.preco), de_porFora: emReais(f.porFora), de_porPessoa: f.porPessoa ? 'sim' : 'nao' });
/** A proposta vira o valor do item. Sem lista, o preço por pessoa não troca um total que já existe. */
export const aplicar = (d, f) => comLista({ ...d, itens: d.itens.map((i) => {
  if (i.id !== f.itemId || i.contratado != null || f.preco == null) return i;
  if (!f.porPessoa) return { ...i, previsto: f.preco + f.porFora, porPessoa: null, fixo: 0, ...(i.porPessoa != null && { unidades: null, nomes: [] }) };
  return i.porPessoa == null && !pessoasNaConta(d) ? i : { ...i, porPessoa: f.preco, fixo: f.porFora };
}) });
/** Os dois podem escrever na mesma pergunta: nenhuma resposta some. A mesma regra de Juntar, no servidor. */
export function juntarRespostas(guardada, nova, antes) {
  if (antes == null || guardada === antes || !guardada || nova.includes(guardada)) return nova;
  if (antes && guardada.includes(antes)) return guardada.replace(antes, () => nova).trim();
  return nova ? `${guardada}\n${nova}` : guardada;
}

/** O que muda em relação ao valor que está na festa, e se o dinheiro do dia continua dando. */
export function efeito(d, f) {
  const item = d.itens.find((i) => i.id === f.itemId), total = totalDe(f, pessoasNaConta(d));
  if (!item || total == null) return null;
  const antes = item.contratado ?? item.previsto, s = situacao(escolher(d, f));
  return { total, antes, diferenca: antes ? total - antes : null, faltaNoDia: s.faltaNoDia, semPreco: s.semPreco, furo: maiorFalta(d.hoje, s), contratado: item.contratado != null, semData: !d.evento.data, naFesta: item.previsto === total };
}
/** A proposta no formato do formulário da reunião. */
export const propostaDe = (f) => ({ preco: f.preco != null ? emReais(f.preco) : '', porFora: emReais(f.porFora) });
/** Só o que mudou nesta tela, com o que ela mostrava: a outra pessoa pode ter corrigido a proposta com a reunião aberta. O que não dá para ler como valor vai assim mesmo, para o servidor dizer que não entendeu. */
export function mudouNaProposta(base, { preco = '', porFora = '' }, foram) {
  const ler = (t) => (t.trim() ? lerReais(t) ?? NaN : null);
  return oQueMudou(base, { preco, porFora: porFora.trim() || '0' }, foram, (a, b) => ler(a) === ler(b));
}

export const frasesDoEfeito = (e) => [
  e.contratado ? 'Já há um contrato assinado para este item' : e.diferenca == null ? null : !e.diferenca ? 'Igual ao que está na festa' : `${reais(Math.abs(e.diferenca))} ${e.diferenca > 0 ? 'acima' : 'abaixo'} do que está na festa`,
  e.contratado || e.semData ? null : e.furo ? `Mas em ${e.furo.mes} faltam ${reais(e.furo.falta)} para as parcelas que vocês já têm` : e.faltaNoDia ? `No dia, faltariam uns ${reais(Math.ceil(e.faltaNoDia / 1000) * 1000)} para a festa` : e.semPreco ? 'No dia, dá para o que já tem preço' : 'No dia, dá para a festa inteira',
].filter(Boolean);

/** Itens ainda sem ninguém escolhido, na ordem em que o mercado costuma encher a agenda. */
export const antecedencia = ([de, ate]) => (de === ate ? `uns ${ate} meses` : `de ${de} a ${ate} meses`);
export function quemProcurar(d, meses) {
  return d.itens.filter((i) => i.contratado == null && !semFornecedor(i.nome) && !quemFaz(d, i))
    .map((i) => ({ item: i, tipo: tipoDe(i.nome), prazo: perguntas[tipoDe(i.nome)]?.meses ?? null, tem: d.fornecedores.filter((f) => f.itemId === i.id && f.situacao !== 'Descartado').length }))
    .map((x) => ({ ...x, naHora: x.prazo != null && meses != null && meses <= x.prazo[1] }))
    .sort((a, b) => a.tem - b.tem || (b.prazo?.[1] ?? 0) - (a.prazo?.[1] ?? 0) || (b.prazo?.[0] ?? 0) - (a.prazo?.[0] ?? 0));
}

/** O roteiro da reunião: as do tipo, as que valem para todos e as que o casal escreveu, cada uma com a resposta que já tiver. */
export function roteiro(f) {
  const dadas = new Map(f.respostas.map((r) => [r.p, r])), doTipo = perguntas[f.tipo], prontas = [...(doTipo?.lista ?? []), ...gerais.filter((q) => !doTipo?.sem?.includes(q.tema))], conhecidas = new Set(prontas.map((q) => q.p));
  return [...prontas.map((q) => ({ ...q, r: dadas.get(q.p)?.r ?? '' })), ...f.respostas.filter((r) => !conhecidas.has(r.p)).map((r) => ({ ...r, minha: true }))];
}
export const semResposta = (f) => roteiro(f).filter((q) => !q.r);
export const textoDasPerguntas = (f, item) => `Perguntas para ${f.nome} (${item}):\n\n${roteiro(f).map((q, n) => `${n + 1}. ${q.p}${q.r ? `\n   ${q.r}` : ''}`).join('\n')}`;

/** Com o que o casal anotou no contato, o jeito mais curto de falar. */
export function falarCom(contato, texto = '') {
  const c = (contato ?? '').trim(), numeros = c.replace(/\D/g, ''), arroba = /(?:instagram\.com\/|(?:^|\s)@)([a-z0-9._]{3,30})/i.exec(c);
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c)) return { nome: 'E-mail', href: `mailto:${c}?body=${encodeURIComponent(texto)}` };
  if (/^[\d\s()+.-]+$/.test(c) && /^(55)?[1-9]\d9?\d{8}$/.test(numeros)) return { nome: 'WhatsApp', href: `https://wa.me/${numeros.length > 11 ? numeros : `55${numeros}`}?text=${encodeURIComponent(texto)}` };
  if (arroba) return { nome: 'Instagram', href: `https://www.instagram.com/${arroba[1].replace(/\.+$/, '')}/` };
  return null;
}
export function primeiraMensagem(d, item) {
  const e = d.evento, n = pessoasNaConta(d), onde = e.enderecoDoLocal || e.local;
  return `Oi! Vamos nos casar${e.data ? ` em ${diaLongo(e.data)}` : ''}${onde ? `, em ${onde}` : ''}${n ? `, com cerca de ${n} ${n === 1 ? 'convidado' : 'convidados'}` : ''}. ${e.data ? 'Vocês têm essa data livre? ' : ''}Podem mandar o preço de “${item}”, já com tudo o que costuma ser cobrado por fora?`;
}
export const pedirIndicacao = (d, item) => paraWhatsApp(`Oi! ${semPrefixo(d.evento.nome)} aqui. Estamos procurando “${item}” para o casamento. Você conhece alguém bom, que cumpre o que combina?`);
/** Três lugares para procurar. A busca abre fora daqui, e ninguém paga para aparecer. */
export const ondeProcurar = (tipo, cidade) => { const q = `${tipos[tipo].busca}${cidade ? ` em ${cidade}` : ''}`; return [
  ['No mapa', 'Quem fica perto, com as notas de quem já contratou', `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`],
  ['No Instagram', 'Para ver o trabalho antes de falar', `https://www.google.com/search?q=${encodeURIComponent(`site:instagram.com ${q}`)}`],
  ['No Casamentos.com.br', 'Com opinião de outros casais', `https://www.google.com/search?q=${encodeURIComponent(`site:casamentos.com.br ${q}`)}`],
]; };
