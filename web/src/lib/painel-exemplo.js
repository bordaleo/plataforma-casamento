import { albumDoConvite } from './album.js';
import { temPlano } from './planos.js';
import { casal, itens, parcelasDoCartorio } from './exemplo.js';
import { erros } from './erros.js';
import { primeiroNome } from './festa.js';
import { juntar } from './frases.js';
import { comoPresente, doCatalogo, fotoDe } from './presentes.js';
import { chaveDe, montar, ocupacao, sentarTodos } from './salao.js';

const maisMeses = (n, d = 10) => { const h = new Date(); return new Date(Date.UTC(h.getFullYear(), h.getMonth() + n, d)).toISOString().slice(0, 10); };

const emDiasDe = (n) => { const h = new Date(); return new Date(Date.UTC(h.getFullYear(), h.getMonth(), h.getDate() + n)).toISOString().slice(0, 10); };

// Noventa pessoas inventadas. As 23 primeiras têm lugar com os R$ 7.400 do exemplo; a seguinte é a Prima Tati.
const familias = `Vó Dita, Seu Osmar|Tia Nice|Madrinha Ivone, Padrinho Zé|Bia, Rafa|Tia Lúcia, Tio Nando, Clara|Neide, Jairo|Paula, Téo, Iara|Marcos, Sônia|Dudu|Aline, Caetano|Dona Rita, Seu Valdir|Tio Jorge|Prima Tati|Beto da banda|Júlia, Caio|Dona Cida|Vera, Gustavo|Lia, Tomás|Renata, Otávio, Nina|Joana|Pedro, Marta|Seu Nelson, Dona Zilda|Camila, Igor|Fábio, Helena, Ravi|Sueli|Diego, Lara|Tereza, Mauro|Flávia, Bruno|Leandro|Rosa, Elias|Manu, Tiago|Regina, Paulo|Vanessa, André, Luna|Cauã|Elisa, Fred|Mônica, Sérgio|Gabi, Vítor|Cláudia, Hugo|Raul|Denise, Artur|Patrícia, Nilo|Alice, Joaquim|Simone, Edu, Theo|Yara|Luana, Mateus|Rogério, Ana|Cecília|Murilo, Duda, Zeca`.split('|').map((l) => l.split(', '));

/** Refaz os números que dependem da lista, como o servidor faz. */
export function comLista(d) {
  const nomes = d.convites.flatMap((c) => c.pessoas.filter((p) => p.resposta !== 'NaoVai').map((p) => p.nome));
  return { ...d, itens: d.itens.map((i) => (i.porPessoa == null ? { ...i, fixo: 0 } : { ...i, fixo: i.fixo ?? 0, previsto: nomes.length ? i.porPessoa * nomes.length + (i.fixo ?? 0) : 0, contratadas: i.contratado == null ? null : i.contratadas ?? null, unidades: nomes.length || null, nomes })) };
}

/** Põe cada pessoa na cadeira pedida, com as mesmas recusas do servidor. */
export function sentarNoExemplo(convites, pecas, lugares, de = {}) {
  const recusa = () => { throw Object.assign(new Error(erros.lugar), { codigo: 'lugar' }); };
  if (convites.flatMap((c) => c.pessoas).some((p) => { const agora = p.mesaId ? chaveDe(p.mesaId, p.cadeira) : ''; return p.id in de && de[p.id] !== agora && lugares[p.id] !== agora; })) recusa();
  const pede = (p) => (p.id in lugares ? (([m, c]) => ({ ...p, mesaId: m || null, cadeira: m ? Number(c) : null }))(lugares[p.id].split(':')) : p);
  const novos = convites.map((c) => ({ ...c, pessoas: c.pessoas.map(pede) })), sentadas = novos.flatMap((c) => c.pessoas).filter((p) => p.mesaId && p.resposta !== 'NaoVai');
  if (new Set(sentadas.map((p) => chaveDe(p.mesaId, p.cadeira))).size < sentadas.length || ocupacao(novos, pecas).size < sentadas.length) recusa();
  return novos;
}
/** O que muda no salão do exemplo. Devolve null quando o caminho não é daqui. */
export function mesasNoExemplo(d, caminho, c) {
  if (caminho === '/salao') return { ...d, salao: [...d.salao, ...JSON.parse(c.pecas).map((p, i) => ({ ...p, id: `n${Date.now()}-${i}` }))] };
  if (caminho === '/salao/regras') return { ...d, evento: { ...d.evento, escolherLugar: c.escolher === 'sim', mostrarNomes: c.nomes === 'sim' } };
  if (caminho === '/lugares') return { ...d, convites: sentarNoExemplo(d.convites, d.salao, ...['l_', 'de_'].map((x) => Object.fromEntries(Object.entries(c).filter(([k]) => k.startsWith(x)).map(([k, v]) => [k.slice(x.length), v])))) };
  if (caminho === '/salao/nome') {
    const nome = c.nome.trim(), falha = (codigo) => { throw Object.assign(new Error(erros[codigo]), { codigo }); };
    if (!nome || nome.length > 40) falha('texto'); if (nome !== d.evento.nomeDoSalao && (c.antes ?? '') !== (d.evento.nomeDoSalao ?? '')) falha('versao');
    return { ...d, evento: { ...d.evento, nomeDoSalao: nome } };
  }
  const [, id, tirar] = /^\/salao\/([^/]+)(\/excluir)?$/.exec(caminho) ?? [];
  if (!id) return null;
  const salao = tirar ? d.salao.filter((p) => p.id !== id) : d.salao.map((p) => (p.id === id ? { ...p, ...c, lugares: Number(c.lugares ?? p.lugares), giro: Number(c.giro ?? p.giro ?? 0), x: Number(c.x ?? p.x), y: Number(c.y ?? p.y) } : p)), lugares = new Map(salao.map((p) => [p.id, p.lugares]));
  // Mesa menor: quem estava nas últimas cadeiras passa para uma livre da mesma mesa.
  const usadas = new Set(d.convites.flatMap((v) => v.pessoas).filter((p) => p.mesaId === id).map((p) => p.cadeira)), vagas = Array.from({ length: lugares.get(id) ?? 0 }, (_, k) => k).filter((k) => !usadas.has(k));
  return { ...d, salao, convites: d.convites.map((v) => ({ ...v, pessoas: v.pessoas.map((p) => (!p.mesaId || p.cadeira < lugares.get(p.mesaId) ? p : vagas.length ? { ...p, cadeira: vagas.shift() } : { ...p, mesaId: null, cadeira: null })) })) };
}

/** Painel de demonstração: mesmo formato que o servidor devolve, sem precisar de cadastro. */
export function painelDeExemplo() {
  let resta = casal.convidados;
  const convites = familias.map((l) => l.slice(0, resta)).filter((l) => { resta -= l.length; return l.length; }).map((l, n) => ({
    id: `c${n}`, nome: juntar(l), codigo: 'exemplo', recado: n === 0 ? 'Já separei o vestido azul.' : null, respondidoEm: n < 9 ? '2026-01-01' : null,
    pessoas: l.map((nome, k) => ({ id: `c${n}p${k}`, nome, resposta: n < 9 ? 'Vai' : 'Pendente', restricao: nome === 'Bia' ? 'Não come carne' : nome === 'Tia Lúcia' ? 'Alergia a camarão' : null })),
  }));
  const salao = montar(casal.convidados).map((p, i) => ({ ...p, id: `s${i}` }));
  // Os primeiros convites já têm mesa; o resto fica para quem abrir o exemplo sentar.
  const sentados = sentarNoExemplo(convites, salao, sentarTodos(convites.slice(0, 30), salao));
  const promessa = (id, dono, partes, valor, mes, recado = null) => ({ criadaEm: null, naoAchadaEm: null, id, conviteId: convites.find((c) => c.nome.includes(dono)).id, partes, valor, mes: maisMeses(mes, 1), recado, codigo: `PRESENTE${id.toUpperCase()}`, avisadaEm: null, recebidaEm: null });
  const h = new Date();
  return comLista({
    exemplo: true,
    album: ['ladeira', 'maos-dadas', 'porta-perto', 'porta'].map((nome) => ({ id: nome, foto: `/fotos/${nome}-1280.webp`, proporcao: 667 })),
    versoes: [],
    buffet: null,
    convites: sentados,
    salao,
    taxas: { cdi: 13.65, poupanca: 0.6694, em: maisMeses(0, 1) },
    presentes: [
      { id: 'g1', nome: 'Um lugar no jantar', descricao: 'Alguém de quem a gente gosta janta por sua conta.', valor: 16000, partes: 20, foto: fotoDe('festa-mesa'), loja: null, promessas: [promessa('m1', 'Tio Jorge', 2, 32000, 5, 'Nesse mês fica fácil para mim.')] },
      { id: 'g2', nome: 'Uma hora de pista', descricao: 'O DJ toca mais uma.', valor: 44000, partes: 5, foto: fotoDe('festa-pista'), loja: null, promessas: [{ ...promessa('m2', 'Bia', 1, 44000, 0, 'Quero ouvir Tim Maia!'), avisadaEm: new Date().toISOString() }] },
      { id: 'g3', nome: 'A primeira foto do álbum', descricao: 'Entra na parte da fotógrafa.', valor: 10000, partes: 10, foto: fotoDe('festa-foto'), loja: null, promessas: [] },
      ...['panelas', 'airfryer', 'jogo-cama', 'viagem-praia', 'viagem-hotel', 'tacas'].map((id) => ({ id: `g-${id}`, ...comoPresente(doCatalogo(id)), promessas: [] })),
    ],
    fornecedores: [
      { id: 'f1', itemId: 'foto', tipo: 'foto', nome: 'Estúdio Lume', contato: '@estudiolume.exemplo', cnpj: null, preco: 410000, porPessoa: false, porFora: 45000, situacao: 'Conversando', reuniaoDia: emDiasDe(6), reuniaoHora: '19:30', nota: 'Indicação da prima da Marina.', respostas: [] },
      { id: 'f2', itemId: 'foto', tipo: 'foto', nome: 'Bruna Retratos', contato: null, cnpj: null, preco: 390000, porPessoa: false, porFora: 0, situacao: 'Pensando', reuniaoDia: null, reuniaoHora: null, nota: null, respostas: [] },
      { id: 'f3', itemId: 'jantar', tipo: 'comida', nome: 'Panela de Barro Buffet', contato: null, cnpj: null, preco: 15200, porPessoa: true, porFora: 60000, situacao: 'Pensando', reuniaoDia: null, reuniaoHora: null, nota: 'Serve comida mineira. Pedir para provar.', respostas: [] },
    ],
    hoje: new Date(Date.UTC(h.getFullYear(), h.getMonth(), h.getDate())).toISOString().slice(0, 10),
    evento: { id: 'exemplo', nome: casal.nomes, data: maisMeses(14, 26), meta: casal.meta, porMes: 150000, ondeGuarda: 'Caixinha do banco', rende: 'Cdi', porcentoDoCdi: 100, conferidoEm: maisMeses(0, 1), escolherLugar: true, mostrarNomes: true, foto: '/fotos/mirante-1280.webp', convite: null, pessoas: ['Marina', 'Davi'], membros: [{ id: 'marina', nome: 'Marina', criou: true, eu: true, podeTirar: false }, { id: 'davi', nome: 'Davi', criou: false, eu: false, podeTirar: true }], endereco: 'marina-e-davi', publicado: true, hora: '16:00', local: 'Sítio Boa Hora', enderecoDoLocal: 'Tiradentes, MG', traje: 'Confortável para dançar', recado: 'A gente se conheceu numa festa em que ninguém queria ir embora. Queremos outra igual, com vocês.', comoPresentear: null, pix: { nome: 'Marina Alves', tipo: 'Email', chave: 'ma…@exemplo.com', quem: 'Marina', minha: true }, pixNovo: null, confirmarAte: maisMeses(13, 26) },
    aportes: [
      { id: 'a1', quem: 'Marina', valor: 120000, data: maisMeses(0, 1), nota: null }, { id: 'a2', quem: 'Davi', valor: 100000, data: maisMeses(0, 1), nota: null },
      { id: 'a3', quem: 'Marina', valor: 120000, data: maisMeses(-1, 5), nota: 'Décimo terceiro' }, { id: 'a4', quem: 'Davi', valor: 110000, data: maisMeses(-1, 5), nota: null },
      { id: 'a6', quem: 'Os dois', valor: 6000, data: maisMeses(-1, 1), nota: 'Saldo conferido', tipo: 'Rendimento' },
      { id: 'a7', quem: 'Davi', valor: 72000, data: maisMeses(-4, 6), nota: null }, { id: 'a5', quem: 'Os dois', valor: 212000, data: maisMeses(-5, 12), nota: 'O que já tínhamos', tipo: 'Inicial' },
    ],
    itens: itens.map((i) => ({
      id: i.id, nome: i.nome, categoria: 'Festa', fornecedor: null, contato: null, previsto: i.valor, contratado: i.contratado || i.id === 'dj' ? i.valor : null,
      unidades: i.unidades ?? null, minimo: 1, nomes: [], porPessoa: i.id === 'jantar' ? 16000 : null, forma: { cartorio: 'Cartao', dj: 'Boleto' }[i.id] ?? null, aVista: null,
      parcelas: i.contratado ? parcelasDoCartorio.map((p, n) => ({ id: `p${n}`, numero: n + 1, valor: p.valor, vencimento: maisMeses(p.mes), pagoEm: null, porFora: false })) : i.id === 'dj' ? [0, 1, 2, 3].map((n) => ({ id: `dj${n}`, numero: n + 1, valor: i.valor / 4, vencimento: maisMeses(n, 5), pagoEm: n ? null : maisMeses(0, 1), porFora: false })) : [],
    })),
  });
}

/** O convite que o site mostra sem cadastro. */
export function conviteDeExemplo() {
  const d = painelDeExemplo();
  return comoConvidado(d);
}

/** O convite como um convidado abriria, montado com o que está no painel. Nada do que for tocado nele é gravado. */
export function comoConvidado(d) {
  const e = d.evento, c = d.convites[0] ?? { id: 'teste', nome: 'Convidado de teste', pessoas: [{ id: 'teste', nome: 'Convidado de teste', restricao: null }] };
  const ocupadas = [...ocupacao(d.convites.slice(1), d.salao).values()].map(({ pessoa: p, estado }) => ({ mesaId: p.mesaId, cadeira: p.cadeira, nome: e.mostrarNomes && estado === 'confirmada' ? primeiroNome(p.nome) : null, confirmada: estado === 'confirmada' }));
  return { hoje: d.hoje, aberto: !!e.data && d.hoje <= (e.confirmarAte && e.confirmarAte < e.data ? e.confirmarAte : e.data), salao: temPlano(d, 'FestaCompleta') && d.salao.some((p) => p.lugares > 0) ? { pecas: d.salao, escolher: e.escolherLugar, ocupadas } : null, casamento: { ...e, album: albumDoConvite(d) }, convite: { ...c, respondido: false, recado: null, comoPresentear: e.pix ? null : e.comoPresentear, pix: e.pix && { nome: d.exemplo ? 'Marina Alves, pessoa inventada' : e.pix.nome }, pessoas: c.pessoas.map((p) => ({ ...p, resposta: 'Pendente', mesaId: null, cadeira: null })), promessas: [] },
    presentes: d.presentes.map((p) => ({ ...p, livres: p.partes - p.promessas.reduce((s, x) => s + x.partes, 0) })) };
}
