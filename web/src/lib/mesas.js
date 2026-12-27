// As mesas do casal: o que a tela decide antes de mandar. Sem React, para ter teste.
import { juntar } from './frases.js';
import { mesasNoExemplo } from './painel-exemplo.js';
import { cabe, chaveDe, encaixar, ocupacao, sentarTodos, temLugares } from './salao.js';

/** Quem está onde e quem falta sentar. */
export function lerSalao(d) {
  const pecas = d.salao ?? [], convites = d.convites, ocupadas = ocupacao(convites, pecas), pessoas = new Map(convites.flatMap((c) => c.pessoas).map((p) => [p.id, p]));
  const lugar = new Map([...ocupadas].map(([k, o]) => [o.pessoa.id, k])), cadeiraDe = (id) => lugar.get(id) ?? '', peca = (id) => pecas.find((p) => p.id === id);
  const gente = (mesaId) => Array.from({ length: peca(mesaId)?.lugares ?? 0 }, (_, k) => ocupadas.get(chaveDe(mesaId, k))).filter(Boolean), livresEm = (mesaId) => (peca(mesaId)?.lugares ?? 0) - gente(mesaId).length;
  const emPe = convites.map((c) => ({ c, pessoas: c.pessoas.filter((p) => p.resposta !== 'NaoVai' && !lugar.has(p.id)) })).filter((x) => x.pessoas.length);
  return { pecas, convites, ocupadas, pessoas, cadeiraDe, peca, gente, livresEm, emPe, faltam: emPe.reduce((t, x) => t + x.pessoas.length, 0) };
}

/**
 * Uma coisa por vez, na ordem dos toques. Cada tarefa lê `salao()` quando chega a vez dela, e não quando a pessoa tocou: assim os toques seguidos somam.
 * `ver(d)` recebe o que a tela mostra. O que já foi gravado vale para a próxima tarefa mesmo antes de a tela mudar.
 */
export function criarFila() {
  let d, visto, ultima = Promise.resolve();
  return {
    ver(novo) { if (novo !== visto) visto = d = novo; },
    salao: () => lerSalao(d),
    naVez(tarefa) { const vez = ultima.then(tarefa); ultima = vez.catch(() => {}); return vez; },
    async mandar(fazer, caminho, campos, opcoes) {
      const antes = d, foi = await fazer(caminho, campos, opcoes);
      await new Promise((r) => setTimeout(r));   // dá tempo de a tela receber o que veio do servidor
      // A tela pode ainda mostrar o de antes deste envio. Repetir a mudança por cima não estraga nada, menos em peça nova, que entraria duas vezes.
      if (foi && !(caminho === '/salao' && d.salao.length > antes.salao.length)) try { d = mesasNoExemplo(d, caminho, campos) ?? d; } catch { /* fica com o que a tela mostra */ }
      return foi;
    },
  };
}

/** O servidor lê até 1.024 campos por envio, e cada pessoa usa até dois. Uma troca tem duas pessoas, então nunca se divide. */
export function emPartes(lugares, de, porVez = 400) {
  const todos = Object.entries(lugares);
  return Array.from({ length: Math.ceil(todos.length / porVez) }, (_, i) => Object.fromEntries(todos.slice(i * porVez, (i + 1) * porVez).flatMap(([id, l]) => [[`l_${id}`, l], ...(de ? [[`de_${id}`, de[id]]] : [])])));
}

/** Os campos novos de uma peça, a partir de como ela está agora, sem subir nas vizinhas. `muda(m, s)` diz o que muda; nulo não muda nada. */
export function mudarPeca(s, id, muda) {
  const m = s.peca(id), campos = m && muda(m, s); if (!campos) return null;
  // O lugar só vai no envio se mudou: o outro pode ter acabado de mover esta peça, e girar não a traz de volta.
  const nova = { ...m, ...campos }, onde = cabe(nova, s.pecas) ? {} : encaixar(nova, nova.x, nova.y, s.pecas), depois = { ...campos, ...onde };
  if (!cabe({ ...nova, ...onde }, s.pecas)) return { m };
  return { m, campos: depois, antes: Object.fromEntries(Object.keys(depois).map((k) => [k, m[k] ?? 0])) };
}
export const maisLugares = (n) => (m, s) => { const lugares = m.lugares + n; return lugares < 1 || lugares > 20 || lugares < s.gente(m.id).length ? null : { lugares }; };
export const girar = (m) => ({ giro: ((m.giro ?? 0) + 45) % 360 });
/** Só volta a peça que ainda está como ficou: o que veio depois não se perde. */
export const voltarPeca = (ficou, antes) => (m) => (Object.entries(ficou).every(([k, v]) => (m[k] ?? 0) === v) ? antes : null);

/** De quem está escolhido, só quem ainda está na lista e vai à festa. */
export function escolhidos(ids, pessoas) { const l = (ids ?? []).filter((id) => pessoas.has(id) && pessoas.get(id).resposta !== 'NaoVai'); return l.length ? l : null; }
export const mesmos = (a, b) => a?.length === b?.length && !!a?.every((id) => b.includes(id));

/** Quantos dos escolhidos cabem em uma mesa. Quem já está nela não conta; nulo se já estão todos. */
export function cabimento(s, ids, mesaId) {
  const vao = ids.filter((id) => !s.cadeiraDe(id).startsWith(`${mesaId}:`)).length, livres = s.livresEm(mesaId); if (!vao) return null;
  if (livres >= vao) return { cabem: 'todos', curto: '✓', texto: vao > 1 ? `Cabem os ${vao}` : 'Tem lugar' };
  return livres ? { cabem: 'parte', curto: `só ${livres}`, texto: `${livres === 1 ? 'Cabe' : 'Cabem'} só ${livres} dos ${vao}` } : { cabem: 'cheia', curto: 'cheia', texto: 'Cheia' };
}

/** O que pedir a quem escolheu um nome. Só fala no ✓ quando alguma mesa tem. */
export function ondeSentar(s, ids) {
  const cabem = s.pecas.filter(temLugares).map((m) => cabimento(s, ids, m.id)).filter(Boolean), n = ids.length;
  if (cabem.some((c) => c.cabem === 'todos')) return n > 1 ? `Toquem em uma mesa com ✓: nela cabem os ${n}.` : 'Toquem em uma mesa com ✓: nela tem lugar.';
  if (cabem.some((c) => c.cabem === 'parte')) return `Nenhuma mesa tem lugar para os ${n} juntos. Escolham um nome por vez, ou ponham mais uma mesa em “Arrumar o salão”.`;
  return 'Não há cadeira livre em outra mesa. Ponham mais uma em “Arrumar o salão”.';
}

/** As cadeiras livres mais juntas da mesa para estas pessoas. { aviso } se não couberem; nulo se não há o que mudar. */
export function sentarNaMesa(s, ids, mesaId) {
  const m = s.peca(mesaId), vao = ids.filter((id) => s.pessoas.has(id) && !s.cadeiraDe(id).startsWith(`${mesaId}:`)); if (!m || !vao.length) return null;
  const livres = s.livresEm(mesaId); if (livres < vao.length) return { aviso: livres ? `A ${m.nome} só tem ${livres} ${livres === 1 ? 'lugar livre' : 'lugares livres'}.` : `A ${m.nome} está cheia.` };
  return { lugares: sentarTodos(s.convites, s.pecas, { mesa: mesaId, estes: new Set(vao) }), recado: `${juntar(vao.map((id) => s.pessoas.get(id).nome))}: ${m.nome}.` };
}

/** Senta quem falta e conta a verdade: quem ficou sem cadeira e quantas famílias estão divididas, também as que já estavam. */
export function sentarQuemFalta(s) {
  const lugares = sentarTodos(s.convites, s.pecas), n = Object.keys(lugares).length, sobram = s.faltam - n;
  const divididas = s.convites.filter((c) => new Set(c.pessoas.map((p) => (lugares[p.id] ?? s.cadeiraDe(p.id)).split(':')[0]).filter(Boolean)).size > 1).length;
  return { lugares, n, recado: sobram ? `${n} ${n === 1 ? 'sentou' : 'sentaram'}. ${sobram === 1 ? 'Falta 1 cadeira' : `Faltam ${sobram} cadeiras`}: ponham mais uma mesa.`
    : divididas ? `Todos sentados. ${divididas === 1 ? 'Uma família está' : `${divididas} famílias estão`} em mais de uma mesa.` : 'Todos sentados, cada família junta.' };
}
