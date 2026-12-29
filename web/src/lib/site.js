// A aba Convite: sai da tela só o campo em que a pessoa mexeu, para não desfazer o que a outra mudou com esta tela aberta.
import { enderecoSugerido } from './festa.js';
import { emReais } from './frases.js';

/** O que o casal vê em cada campo. Sem endereço salvo, vale o sugerido. */
export const siteDe = (evento) => ({ ...evento, endereco: evento.endereco ?? enderecoSugerido(evento.nome) });

/** O mesmo para a janela Ajustes, com os valores como aparecem nos campos. */
export const ajustesDe = (evento) => ({ nome: evento.nome, data: evento.data ?? '', meta: evento.meta ? emReais(evento.meta) : '' });

/** O que ainda falta salvar. Campo que saiu da tela não vai junto: seria recusado sem ninguém ver onde. */
export function rascunhoDe(guardado, evento) {
  const { comoPresentear, publicado, ...resto } = guardado ?? {};
  return { ...resto, ...(comoPresentear !== undefined && !evento.pix && { comoPresentear }), ...(publicado !== undefined && evento.data && { publicado }) };
}

/** Anota um campo mexido. Voltar ao que já está salvo deixa de ser mudança. */
export function mexer(rascunho, evento, campo, valor) {
  const { [campo]: _, ...resto } = rascunho;
  return (siteDe(evento)[campo] ?? '') === valor ? resto : { ...resto, [campo]: valor };
}

/** O que vai para o servidor: só o que foi mexido. Ao pôr no ar sem endereço salvo, vai o sugerido: antes disso ele não faz falta, e se outro casal já o usa não pode impedir de salvar o visual. `sugerido` avisa que ninguém o digitou: ele não troca o que a outra pessoa acabou de salvar. */
export function camposDoSite(rascunho, evento) {
  const campos = { ...(!evento.endereco && rascunho.publicado && { endereco: siteDe(evento).endereco, ...(!('endereco' in rascunho) && { sugerido: 'sim' }) }), ...rascunho };
  return 'publicado' in campos ? { ...campos, publicado: campos.publicado ? 'sim' : 'nao' } : campos;
}

/** Depois de salvar, sobra só o que foi escrito enquanto o envio estava no ar. */
export const oQueFalta = (rascunho, salvo) => Object.fromEntries(Object.entries(rascunho).filter(([k, v]) => salvo[k] !== v));

// A mesma regra de Pix.EstaNoTexto, no servidor, com as mesmas expressões. O número solto de um telefone fixo só vale perto de "Pix", "telefone" ou "zap": sozinho, parece número de pedido.
const telefone = /(?<![0-9])(?:(?:\+?55[ ./-]{0,3}|0)?(?:\(0?[1-9][0-9]\)|[1-9][0-9])[ ./-]{0,3}9[ .-]?[0-9]{4}[ ./-]{0,3}[0-9]{4}|\(0?[1-9][0-9]\)[ ./-]{0,3}[2-5][0-9]{3}[ ./-]{0,3}[0-9]{4})(?![0-9])/;
const fixoComContexto = /\b(?:pix|chave|tel(?:efone)?|fone(?! de ouvido)|cel(?:ular)?|zap|whats(?:app)?)\b[^0-9]{0,30}(?:\+?55[ ./-]{0,3}|0)?[1-9][0-9][ ./-]{0,3}(?:[2-5][0-9]{3}[ ./-]{0,3}[0-9]{4}|9(?:[ .-]{0,3}[0-9]){8})(?![0-9])|(?<![0-9])[1-9][0-9][ ./-]{0,3}(?:[2-5][0-9]{3}[ ./-]{0,3}[0-9]{4}|9(?:[ .-]{0,3}[0-9]){8})(?![0-9])[^0-9.,;!?\n]{0,30}\b(?:pix|chave|tel(?:efone)?|fone(?! de ouvido)|cel(?:ular)?|zap|whats(?:app)?)\b/i;
const cpf = /(?<![0-9])[0-9]{3}[ ./-]{0,3}[0-9]{3}[ ./-]{0,3}[0-9]{3}[ ./-]{0,3}[0-9]{2}(?![0-9])/g, cnpj = /(?<![0-9A-Z])(?:[0-9A-Z]{2}\.?[0-9A-Z]{3}\.?[0-9A-Z]{3}\/?[0-9A-Z]{4}-?[0-9]{2}|[0-9]{2}[ ./-]{0,3}[0-9]{3}[ ./-]{0,3}[0-9]{3}[ ./-]{0,3}[0-9]{4}[ ./-]{0,3}[0-9]{2})(?![0-9])/ig;
const outraChave = /[0-9a-z_.+%'-]@[^@\s]+\.[a-z]{2,}|[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}|br\.gov\.bcb\.pix|\bc\/c[ :]*[0-9]{3,}|\bag(?:[êe]ncia|\.)?(?:[ :]*n(?:[úu]mero|[.o°]{0,3}))?[ :.]*(?:[0-9]{5,}|[0-9]{1,3}(?:\.[0-9]{3})+-[0-9x]|[0-9]{4}(?![0-9]| +[a-zà-ÿ]))|\bconta(?: corrente| poupan[çc]a)?(?:[ :]*n(?:[úu]mero|[.o°]{0,3}))?[ :]*(?:[0-9]{5,}|[0-9]{1,3}(?:\.[0-9]{3})+-[0-9x]|[0-9]{4}(?![0-9]| +[a-zà-ÿ]))/i;
const numeroAbreviado = /nº/ig;   // o NFKC troca "nº" por "no", que é outra palavra
const codigoDaLoja = /(?<!\b(?:pix|chave)\b[^0-9.;!?\n]{0,40})\b(?:c[óo]digo|pedido|protocolo)(?: (?:d[aeo]s?|n(?:[úu]mero|[.°]{1,2}|\.o)|lista|casamento|presentes?|loja|site|compra|noivos)(?![a-zà-ÿ])){0,8}(?:(?<=\blista\b[^0-9.;!?\n]{0,30}) (?:n[ao]|d[ao]|em) [a-zà-ÿ]+(?: [a-zà-ÿ]+)?)?[ :#]{0,3}[0-9]{5,}(?![0-9]|[ ./-]{1,3}[0-9])(?![^0-9.,;!?\n]{0,30}\b(?:tel|telefone|fone|cel|celular|zap|whats|whatsapp|conta|banco)\b|[^0-9.;!?\n]{0,30}\b(?:pix|chave)\b)/ig;   // o código da lista ou do pedido pode ter o tamanho de um telefone
const enderecoDePagina = /https?:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#:][^\s]*)?|(?<![@a-z0-9.-])(?!(?:[a-z0-9-]+\.)*(?:wa\.me|whatsapp\.com)\/)(?:[a-z0-9-]+\.)+[a-z]{2,}\/[a-z][^\s]*/ig;
const tracos = /[_\u2010-\u2015\u2212]/g;   // o celular troca o hífen por um traço longo
/** Para o teste conferir que o servidor usa as mesmas. */
export const formatosDeChave = { Telefone: telefone, FixoComContexto: fixoComContexto, CpfNoTexto: cpf, CnpjNoTexto: cnpj, OutraChave: outraChave, EnderecoDePagina: enderecoDePagina, Tracos: tracos, CodigoDaLoja: codigoDaLoja, NumeroAbreviado: numeroAbreviado };

/** Os dois números finais do CPF e do CNPJ saem dos anteriores. */
function confere(texto, tamanho, pesoMaximo) {
  const t = texto.toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (new Set(t).size < 2) return false;
  for (let n = tamanho; n < tamanho + 2; n++) {
    let soma = 0;
    for (let i = n - 1, peso = 2; i >= 0; i--, peso = peso === pesoMaximo ? 2 : peso + 1) soma += (t.charCodeAt(i) - 48) * peso;
    if (t.charCodeAt(n) - 48 !== (soma % 11 < 2 ? 0 : 11 - (soma % 11))) return false;
  }
  return true;
}

/** Se o texto livre traz uma chave Pix, um telefone ou uma conta de banco. */
export function pixNoTexto(texto) {
  const t = texto.replace(numeroAbreviado, 'n.').normalize('NFKC').replace(enderecoDePagina, ' ').replace(tracos, '-'), semCodigo = t.replace(codigoDaLoja, ' ');   // o número dentro do endereço de uma página é da página
  return outraChave.test(t) || telefone.test(semCodigo) || fixoComContexto.test(semCodigo) || (t.match(cpf) ?? []).some((x) => confere(x, 9, 11)) || (t.match(cnpj) ?? []).some((x) => confere(x, 12, 9));
}
