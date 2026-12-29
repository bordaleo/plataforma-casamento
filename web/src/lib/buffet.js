// O que o buffet vê, e como a página dele arruma isso. Sem React, para ter teste.
import { ocupacao, temLugares } from './salao.js';

/** O mesmo que o servidor manda em /api/buffet/{codigo}, montado com o casal de exemplo. */
export function comoBuffet(d) {
  const uma = (p) => ({ nome: p.nome, restricao: p.restricao ?? null, confirmada: p.resposta === 'Vai' }), ocupadas = ocupacao(d.convites, d.salao), sentadas = new Set([...ocupadas.values()].map((o) => o.pessoa.id));
  return { hoje: d.hoje, nome: d.evento.nome, data: d.evento.data, hora: d.evento.hora, local: d.evento.local,
    mesas: d.salao.filter(temLugares).map((m) => ({ nome: m.nome, pessoas: Array.from({ length: m.lugares }, (_, k) => ocupadas.get(`${m.id}:${k}`)?.pessoa).filter(Boolean).map(uma) })),
    semMesa: d.convites.flatMap((c) => c.pessoas).filter((p) => p.resposta !== 'NaoVai' && !sentadas.has(p.id)).map(uma) };
}

/** O resumo do alto da página: quantos vêm, quem falta responder e quem não come alguma coisa. */
export function resumoDoBuffet(b) {
  const todas = [...b.mesas.flatMap((m) => m.pessoas.map((p) => ({ ...p, mesa: m.nome }))), ...b.semMesa.map((p) => ({ ...p, mesa: null }))];
  return { vem: todas.filter((p) => p.confirmada).length, faltam: todas.filter((p) => !p.confirmada).length, comRestricao: todas.filter((p) => p.restricao) };
}
