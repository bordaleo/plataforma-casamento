// O salão em metros: o centro é 0,0 e o y positivo fica perto de quem olha. Giros em graus, no sentido do relógio visto de cima.

export const SALAO = { x: 14, y: 10 };
export const temLugares = (p) => p.tipo === 'Redonda' || p.tipo === 'Retangular';
export const chaveDe = (mesaId, cadeira) => `${mesaId}:${cadeira}`;

const rad = Math.PI / 180, limitar = (v, m) => Math.min(m, Math.max(-m, v)), casas = (v, n = 100) => Math.round(v * n) / n + 0;
const FIXAS = { Pista: { raio: 3.5 }, Palco: { l: 3.3, p: 1.5 }, Bolo: { l: 1.4, p: 0.9 }, Bar: { l: 1.8, p: 1.1 } };
const ENTRA = 0.12, SOBRA = 0.4; // a cadeira entra um pouco embaixo da toalha; do tampo ao encosto são 40 cm

/** Só o tampo da mesa: 8 pessoas dão 1,8 m de diâmetro. */
export const tampo = ({ tipo, lugares: n }) => (tipo === 'Retangular' ? { l: Math.max(0.5, Math.ceil(n / 2) * 0.33), p: 0.45 } : { raio: Math.max(0.55, 0.9 + (n - 8) * 0.075) });

/** O chão que a peça ocupa, com as cadeiras: raio, ou metade da largura (l) e da profundidade (p). */
export function medidas(peca) {
  if (!temLugares(peca)) return FIXAS[peca.tipo];
  const t = tampo(peca);
  return t.raio ? { raio: t.raio + SOBRA } : { l: t.l + 0.05, p: t.p + SOBRA };
}

const girar = (x, y, g) => { const c = Math.cos(g * rad), s = Math.sin(g * rad); return [x * c - y * s, x * s + y * c]; };

/** Um passo na tela (direita, para baixo) em direções do salão, com a câmera em `az`: em tela em pé a planta fica deitada. */
export const passoNaTela = (dx, dy, az = 0) => [dx * Math.cos(az) + dy * Math.sin(az), dy * Math.cos(az) - dx * Math.sin(az)];

/** Onde fica cada cadeira. Os números seguem a volta da mesa, então cadeira 2 e 3 são vizinhas. Giro 0 olha para o fundo (y negativo). */
export function cadeiras(peca) {
  if (!temLugares(peca)) return [];
  const n = peca.lugares, t = tampo(peca), frente = Math.ceil(n / 2);
  return Array.from({ length: n }, (_, i) => {
    let x, y, g;
    if (t.raio) { g = (i * 360) / n; [x, y] = girar(0, t.raio + ENTRA, g); }
    else if (i < frente) { g = 0; x = (frente - 1) / 2 - i; y = 1; }
    else { g = 180; x = i - frente - (n - frente - 1) / 2; y = -1; }
    if (!t.raio) { x *= 0.66; y *= t.p + ENTRA; }
    [x, y] = girar(x, y, peca.giro ?? 0);
    return { cadeira: i, x: casas(peca.x + x, 1000), y: casas(peca.y + y, 1000), giro: casas((g + (peca.giro ?? 0)) % 360) };
  });
}

const cantos = (p, m) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const [x, y] = girar(a * m.l, b * m.p, p.giro ?? 0); return [p.x + x, p.y + y]; });

/** Se duas peças ficam a menos de `folga` metros uma da outra. */
export function encosta(a, b, folga = 0) {
  const A = medidas(a), B = medidas(b);
  if (A.raio && B.raio) return Math.hypot(a.x - b.x, a.y - b.y) < A.raio + B.raio + folga;
  if (A.raio) return encosta(b, a, folga);
  if (B.raio) {
    const [x, y] = girar(b.x - a.x, b.y - a.y, -(a.giro ?? 0));
    return Math.hypot(Math.max(0, Math.abs(x) - A.l), Math.max(0, Math.abs(y) - A.p)) < B.raio + folga;
  }
  const ca = cantos(a, A), cb = cantos(b, B);
  return [a, b].every((p) => [0, 90].every((q) => {
    const [ex, ey] = girar(1, 0, (p.giro ?? 0) + q), sombra = (c) => c.map(([x, y]) => x * ex + y * ey), sa = sombra(ca), sb = sombra(cb);
    return Math.max(...sa) + folga > Math.min(...sb) && Math.max(...sb) + folga > Math.min(...sa);
  }));
}

/** Metade da largura e da altura da caixa reta em volta da peça girada. */
function caixa(peca) {
  const m = medidas(peca);
  if (m.raio) return [m.raio, m.raio];
  const c = Math.abs(Math.cos((peca.giro ?? 0) * rad)), s = Math.abs(Math.sin((peca.giro ?? 0) * rad));
  return [m.l * c + m.p * s, m.l * s + m.p * c];
}
export const cabeNoSalao = (p) => { const [l, a] = caixa(p); return Math.abs(p.x) + l <= SALAO.x + 0.011 && Math.abs(p.y) + a <= SALAO.y + 0.011; };

/** Dentro do salão e sem subir em outra peça. */
export const cabe = (peca, pecas) => cabeNoSalao(peca) && !pecas.some((o) => o.id !== peca.id && encosta(peca, o));

/** O lugar livre mais perto de x,y, de 25 em 25 cm, sem sair do salão nem subir em outra peça. Procura até 4 m em volta; com `longe`, no salão inteiro. */
export function encaixar(peca, x, y, pecas, longe = false) {
  const [l, a] = caixa(peca), passo = 0.25, outras = pecas.filter((o) => o.id !== peca.id);
  const prende = (v, m) => limitar(Math.round(v / passo) * passo, Math.max(0, Math.floor(m / passo) * passo));
  const livre = (px, py) => { const p = { ...peca, x: px, y: py }; return !outras.some((o) => encosta(p, o)); };
  const cx = prende(x, SALAO.x - l), cy = prende(y, SALAO.y - a);
  if (livre(cx, cy)) return { x: cx, y: cy };
  let melhor = null;
  const salto = longe ? passo * 2 : passo, ate = longe ? Math.ceil((2 * SALAO.x) / salto) : 16;
  for (let i = -ate; i <= ate; i++) for (let j = -ate; j <= ate; j++) {
    const px = prende(cx + i * salto, SALAO.x - l), py = prende(cy + j * salto, SALAO.y - a), d = Math.hypot(px - x, py - y);
    if ((!melhor || d < melhor.d) && livre(px, py)) melhor = { x: px, y: py, d };
  }
  return melhor ? { x: melhor.x, y: melhor.y } : { x: peca.x, y: peca.y };
}

/** Reparte `total` conforme a capacidade de cada um, sem passar dela. */
function repartir(total, caps) {
  const soma = caps.reduce((s, c) => s + c, 0), partes = caps.map((c) => Math.floor((total * c) / soma));
  const ordem = caps.map((c, i) => [(total * c) / soma - partes[i], i]).sort((a, b) => b[0] - a[0]);
  let falta = total - partes.reduce((s, c) => s + c, 0);
  while (falta) for (const [, i] of ordem) if (falta && partes[i] < caps[i]) { partes[i]++; falta--; }
  return partes;
}

/** Mesas em círculos em volta da pista. Devolve null se não couberem com essa folga. */
function aneis(quantas, lugares, folga, fixas) {
  const mesa = { tipo: 'Redonda', lugares, giro: 0 }, raio = medidas(mesa).raio, passo = 2 * raio + folga, lista = [];
  const em = (R, g) => ({ ...mesa, x: casas(R * Math.cos(g * rad)), y: casas(R * Math.sin(g * rad)) });
  for (let R = FIXAS.Pista.raio + raio + Math.min(folga, 0.5), soma = 0; soma < quantas; R += passo) {
    if (R > Math.hypot(SALAO.x, SALAO.y)) return null;
    // Trechos livres do círculo, andando do fundo, pela direita, frente e esquerda.
    const arcos = [], cabe = (g) => { const m = em(R, g); return cabeNoSalao(m) && !fixas.some((f) => encosta(m, f, Math.min(folga, 0.4))); };
    for (let g = -90, dentro = false; g <= 270; g++) { const ok = cabe(g); if (ok && !dentro) arcos.push([g, g]); else if (ok) arcos.at(-1)[1] = g; dentro = ok; }
    const angulo = (2 * Math.asin(passo / 2 / R)) / rad, inteiro = arcos.length === 1 && arcos[0][1] - arcos[0][0] === 360;
    if (inteiro) arcos[0][1] -= angulo; // a volta completa: a última mesa não pode cair em cima da primeira
    else {
      if (arcos.length > 1 && arcos[0][0] === -90 && arcos.at(-1)[1] === 270) arcos[0][0] = arcos.pop()[0] - 360;
      const vaos = arcos.map(([, b], i) => Math.max(0, angulo - ((arcos[i + 1]?.[0] ?? arcos[0][0] + 360) - b)) / 2);
      arcos.forEach((a, i) => { a[1] -= vaos[i]; a[0] += vaos.at(i - 1); });
    }
    const caps = arcos.map(([a, b]) => (b < a ? 0 : Math.floor((b - a) / angulo + 1e-6) + 1)), cap = caps.reduce((s, c) => s + c, 0);
    if (cap) lista.push({ R, arcos, caps, cap }); soma += cap;
  }
  const porAnel = repartir(quantas, lista.map((a) => a.cap));
  return lista.flatMap(({ R, arcos, caps }, i) => (porAnel[i] ? repartir(porAnel[i], caps) : []).flatMap((k, j) => {
    const [a, b] = arcos[j], cheio = k === caps[j] && k > 1;
    return Array.from({ length: k }, (_, n) => { const g = cheio ? a + (n * (b - a)) / (k - 1) : a + ((n + 0.5) * (b - a)) / k; return { ...em(R, g), giro: Math.round(g + 450) % 360 }; });
  }));
}

/** Um salão pronto para tantas pessoas: pista no centro, palco no fundo, bar e bolo nos cantos e as mesas em volta. */
export function montar(pessoas, porMesa = 8) {
  const total = Math.max(1, Math.min(300, Math.floor(pessoas) || 1)), peca = (tipo, x, y) => ({ tipo, nome: tipo, lugares: 0, x, y, giro: 0 });
  const fixas = [peca('Pista', 0, 0), peca('Palco', 0, -8.4), peca('Bolo', 12.2, -8.9), peca('Bar', -12, -8.7)];
  const pedido = Math.max(1, Math.min(20, Math.floor(porMesa) || 8));
  // Mesa pequena demais para tanta gente cresce até 12; grande demais para o espaço volta para 12.
  for (const n of [pedido, ...[4, 5, 6, 7, 8, 10, 12].filter((x) => x > pedido), 12, 10, 8])
    for (const folga of [1.1, 0.8, 0.5, 0.3, 0.14]) {
      const mesas = Math.ceil(total / n), onde = mesas <= 76 && aneis(mesas, n, folga, fixas);
      if (onde) return [...fixas, ...onde.map((m, i) => ({ ...m, nome: `Mesa ${i + 1}` }))];
    }
  return fixas;
}

/** Quem está em cada cadeira. Quem disse que não vai não ocupa lugar. */
export function ocupacao(convites, pecas) {
  const lugares = new Map(pecas.filter(temLugares).map((p) => [p.id, p.lugares])), mapa = new Map();
  for (const convite of convites) for (const pessoa of convite.pessoas)
    if (pessoa.mesaId != null && pessoa.cadeira != null && pessoa.resposta !== 'NaoVai' && pessoa.cadeira < (lugares.get(pessoa.mesaId) ?? 0))
      mapa.set(chaveDe(pessoa.mesaId, pessoa.cadeira), { pessoa, convite, estado: pessoa.resposta === 'Vai' ? 'confirmada' : 'reservada' });
  return mapa;
}

/** As `k` cadeiras livres mais juntas da mesa: a menor volta que as contém, de preferência perto de `perto`. */
function juntas(livres, n, k, perto) {
  let melhor = null;
  for (let i = 0; i < livres.length; i++) {
    const grupo = Array.from({ length: k }, (_, j) => livres[(i + j) % livres.length]), volta = (grupo[k - 1] - grupo[0] + n) % n;
    const longe = perto.length ? Math.min(...perto.flatMap((p) => grupo.map((c) => Math.min((c - p + n) % n, (p - c + n) % n)))) : 0;
    if (!melhor || volta + longe < melhor.nota) melhor = { grupo, volta, nota: volta + longe };
  }
  return melhor;
}

/** Dá lugar a quem ainda não tem, convite por convite: todos na mesma mesa e lado a lado sempre que couber. Com `estes` e `mesa`, só essas pessoas, e só nessa mesa. */
export function sentarTodos(convites, pecas, { mesa = null, estes = null } = {}) {
  const cheias = new Set(ocupacao(convites, pecas).keys()), mesas = pecas.filter((p) => temLugares(p) && (!mesa || p.id === mesa)), saida = {};
  const livresDe = (m) => Array.from({ length: m.lugares }, (_, i) => i).filter((i) => !cheias.has(chaveDe(m.id, i)));
  for (const { pessoas } of convites) {
    const jaTem = (p) => !estes?.has(p.id) && p.mesaId != null && p.cadeira != null && cheias.has(chaveDe(p.mesaId, p.cadeira));
    const vem = pessoas.filter((p) => p.resposta !== 'NaoVai'), sentados = vem.filter(jaTem);
    let faltam = vem.filter((p) => (estes ? estes.has(p.id) : !jaTem(p)));
    const perto = (m) => sentados.filter((p) => p.mesaId === m.id).map((p) => p.cadeira);
    while (faltam.length) {
      const k = faltam.length, opcoes = mesas.map((mesa) => ({ mesa, livres: livresDe(mesa), perto: perto(mesa) })).filter((o) => o.livres.length);
      if (!opcoes.length) return saida;
      const cabem = opcoes.filter((o) => o.livres.length >= k), comGrupo = cabem.map((o) => ({ ...o, ...juntas(o.livres, o.mesa.lugares, k, o.perto) }));
      const o = comGrupo.find((x) => x.perto.length) ?? comGrupo.find((x) => x.volta === k - 1) ?? comGrupo[0] ?? opcoes.reduce((a, b) => (b.livres.length > a.livres.length ? b : a));
      const grupo = o.grupo ?? o.livres;
      grupo.forEach((c, i) => { saida[faltam[i].id] = chaveDe(o.mesa.id, c); cheias.add(chaveDe(o.mesa.id, c)); });
      faltam = faltam.slice(grupo.length);
    }
  }
  return saida;
}
