// O que sai em cada folha A4: placas das mesas, cartões de lugar e a lista da entrada. Sem React, para ter teste.
import { ocupacao, temLugares } from './salao.js';

/** Quantos cabem em uma folha. */
export const porFolha = { placas: 2, cartoes: 10, lista: 60 };
/** Na lista, um nome curto ocupa uma linha; com nome ou mesa compridos, a mesa desce para a linha de baixo. Nada é cortado: a folha é que leva menos gente. */
export const linhasDe = (p) => (p.nome.length > 32 ? 3 : p.nome.length + p.mesa.length > 30 ? 2 : 1);
const linhasPorColuna = porFolha.lista / 2;
function emColunas(l) {
  const folhas = []; let coluna = 2, usadas = linhasPorColuna;
  for (const p of l) {
    const n = linhasDe(p);
    if (usadas + n > linhasPorColuna) { usadas = 0; if (++coluna > 1) { coluna = 0; folhas.push([]); } }
    usadas += n; folhas.at(-1).push(p);
  }
  return folhas;
}
const emGrupos = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n));

/** `todos`: também quem ainda não respondeu. Quem avisou que não vai nunca entra. `fora` conta quem ficou sem papel por não ter mesa. */
export function folhasDe(d, qual, todos) {
  if (qual === 'placas') return { folhas: emGrupos(d.salao.filter(temLugares).map((m) => ({ id: m.id, nome: m.nome })), porFolha.placas), fora: 0 };
  const serve = (p) => p.resposta === 'Vai' || (todos && p.resposta !== 'NaoVai'), ocupadas = ocupacao(d.convites, d.salao);
  const sentados = d.salao.filter(temLugares).flatMap((m) => Array.from({ length: m.lugares }, (_, k) => ocupadas.get(`${m.id}:${k}`)?.pessoa).filter((p) => p && serve(p)).map((p) => ({ id: p.id, nome: p.nome, mesa: m.nome })));
  const vem = d.convites.flatMap((c) => c.pessoas).filter(serve).length;
  if (qual === 'lista') sentados.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
  return { folhas: qual === 'lista' ? emColunas(sentados) : emGrupos(sentados, porFolha[qual]), fora: vem - sentados.length };
}

/** O tamanho da letra: nome comprido encolhe até caber, e a palavra mais longa manda. */
export function tamanhoDe(texto, [grande, medio]) {
  const maior = Math.max(...texto.split(/\s+/).map((p) => p.length));
  return texto.length <= grande && maior <= grande ? 'grande' : texto.length <= medio && maior <= grande * 1.3 ? 'medio' : 'pequeno';
}
