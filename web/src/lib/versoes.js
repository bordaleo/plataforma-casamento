// Outras versões do salão. O que está em `salao` e `convites` é a que vale; as outras vêm em `versoes`. Sem React, para ter teste.
import { ocupacao } from './salao.js';

/** Além da que vale. O servidor tem o mesmo limite em RotasDasVersoes.Maximo. */
export const maximoDeVersoes = 3;
export const nomeDoSalao = (evento) => evento.nomeDoSalao ?? 'Salão de agora';

/** O salão desta tela no formato que o servidor guarda: as peças e onde cada pessoa está. */
export const desenhoDe = (d) => ({
  pecas: d.salao.map(({ id, tipo, nome, lugares, x, y, giro }) => ({ id, tipo, nome, lugares: lugares ?? 0, x, y, giro: giro ?? 0 })),
  lugares: Object.fromEntries([...ocupacao(d.convites, d.salao)].map(([lugar, o]) => [o.pessoa.id, lugar])),
});

/** O painel como se esta versão valesse. Quem avisou que não vai continua sem lugar. */
export function comVersao(d, v) {
  const senta = (p) => { const [mesaId, cadeira] = (p.resposta !== 'NaoVai' && v.lugares[p.id]?.split(':')) || []; return { ...p, mesaId: mesaId ?? null, cadeira: mesaId ? Number(cadeira) : null }; };
  return { ...d, salao: v.pecas, convites: d.convites.map((c) => ({ ...c, pessoas: c.pessoas.map(senta) })) };
}

/** O número que a versão deve ter se, depois do que a pessoa via ao tocar, só esta tela mexeu nela. `meus` guarda de que número partiu cada envio daqui. */
export function numeroEsperado(visto, meus) { let n = visto; while (meus.has(n)) n++; return n; }

/** Quem confirmou e onde está, no mesmo texto que o servidor monta: se não bater, alguém confirmou depois que a tela leu. */
export const confirmados = (d) => d.convites.flatMap((c) => c.pessoas).filter((p) => p.resposta === 'Vai' && p.mesaId).map((p) => `${p.id}=${p.mesaId}:${p.cadeira}`).sort().join(';');

/** O que muda para quem já confirmou, se esta versão passar a valer: quem perde o lugar, quem troca de mesa e quem só troca de cadeira. */
export function aoTrocar(d, v) {
  const mesas = (x) => { const nomes = new Map(x.salao.map((p) => [p.id, p.nome])); return new Map([...ocupacao(x.convites, x.salao).values()].map((o) => [o.pessoa.id, { mesa: nomes.get(o.pessoa.mesaId), cadeira: o.pessoa.cadeira }])); };
  const antes = mesas(d), depois = mesas(comVersao(d, v)), vao = d.convites.flatMap((c) => c.pessoas).filter((p) => p.resposta === 'Vai' && antes.has(p.id));
  const nomes = (serve) => vao.filter((p) => serve(antes.get(p.id), depois.get(p.id))).map((p) => p.nome);
  return { semLugar: nomes((a, b) => !b), mudam: nomes((a, b) => b && b.mesa !== a.mesa), mudamDeCadeira: nomes((a, b) => b && b.mesa === a.mesa && b.cadeira !== a.cadeira) };
}
