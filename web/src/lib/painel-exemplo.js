import { casal, itens, parcelasDoCartorio } from './exemplo.js';
import { juntar } from './frases.js';

const maisMeses = (n, d = 10) => { const h = new Date(); return new Date(Date.UTC(h.getFullYear(), h.getMonth() + n, d)).toISOString().slice(0, 10); };

// Noventa pessoas inventadas. As 23 primeiras têm lugar com os R$ 7.400 do exemplo; a seguinte é a Prima Tati.
const familias = `Vó Dita, Seu Osmar|Tia Nice|Madrinha Ivone, Padrinho Zé|Bia, Rafa|Tia Lúcia, Tio Nando, Clara|Neide, Jairo|Paula, Téo, Iara|Marcos, Sônia|Dudu|Aline, Caetano|Dona Rita, Seu Valdir|Tio Jorge|Prima Tati|Beto da banda|Júlia, Caio|Dona Cida|Vera, Gustavo|Lia, Tomás|Renata, Otávio, Nina|Joana|Pedro, Marta|Seu Nelson, Dona Zilda|Camila, Igor|Fábio, Helena, Ravi|Sueli|Diego, Lara|Tereza, Mauro|Flávia, Bruno|Leandro|Rosa, Elias|Manu, Tiago|Regina, Paulo|Vanessa, André, Luna|Cauã|Elisa, Fred|Mônica, Sérgio|Gabi, Vítor|Cláudia, Hugo|Raul|Denise, Artur|Patrícia, Nilo|Alice, Joaquim|Simone, Edu, Theo|Yara|Luana, Mateus|Rogério, Ana|Cecília|Murilo, Duda, Zeca`.split('|').map((l) => l.split(', '));

/** Refaz os números que dependem da lista, como o servidor faz. */
export function comLista(d) {
  const nomes = d.convites.flatMap((c) => c.pessoas.filter((p) => p.resposta !== 'NaoVai').map((p) => p.nome));
  return { ...d, itens: d.itens.map((i) => (i.porPessoa == null ? i : { ...i, previsto: i.porPessoa * nomes.length, unidades: nomes.length || null, nomes })) };
}

/** Painel de demonstração: mesmo formato que o servidor devolve, sem precisar de cadastro. */
export function painelDeExemplo() {
  let resta = casal.convidados;
  const convites = familias.map((l) => l.slice(0, resta)).filter((l) => { resta -= l.length; return l.length; }).map((l, n) => ({
    id: `c${n}`, nome: juntar(l), codigo: 'exemplo', recado: n === 0 ? 'Já separei o vestido azul.' : null, respondidoEm: n < 9 ? '2026-01-01' : null,
    pessoas: l.map((nome, k) => ({ id: `c${n}p${k}`, nome, resposta: n < 9 ? 'Vai' : 'Pendente', restricao: nome === 'Bia' ? 'Não come carne' : nome === 'Tia Lúcia' ? 'Alergia a camarão' : null })),
  }));
  const promessa = (id, dono, partes, valor, mes, recado = null) => ({ id, conviteId: convites.find((c) => c.nome.includes(dono)).id, partes, valor, mes: maisMeses(mes, 1), recado, recebidaEm: null });
  const h = new Date();
  return comLista({
    exemplo: true,
    convites,
    presentes: [
      { id: 'g1', nome: 'Um lugar no jantar', descricao: 'Alguém de quem a gente gosta janta por sua conta.', valor: 16000, partes: 20, promessas: [promessa('m1', 'Tio Jorge', 2, 32000, 5, 'Nesse mês fica fácil para mim.')] },
      { id: 'g2', nome: 'Uma hora de pista', descricao: 'O DJ toca mais uma.', valor: 44000, partes: 5, promessas: [promessa('m2', 'Bia', 1, 44000, 0)] },
      { id: 'g3', nome: 'A primeira foto do álbum', descricao: 'Entra na parte da fotógrafa.', valor: 10000, partes: 10, promessas: [] },
    ],
    hoje: new Date(Date.UTC(h.getFullYear(), h.getMonth(), h.getDate())).toISOString().slice(0, 10),
    evento: { id: 'exemplo', nome: casal.nomes, data: maisMeses(14, 26), meta: casal.meta, foto: '/fotos/mirante-1280.webp', convite: null, pessoas: ['Marina', 'Davi'], endereco: 'marina-e-davi', publicado: true, hora: '16:00', local: 'Sítio Boa Hora', enderecoDoLocal: 'Tiradentes, MG', traje: 'Confortável para dançar', recado: 'A gente se conheceu numa festa em que ninguém queria ir embora. Queremos outra igual, com vocês.', comoPresentear: 'Pix de exemplo, no nome da Marina', confirmarAte: maisMeses(13, 26) },
    aportes: [
      { id: 'a1', quem: 'Marina', valor: 120000, data: maisMeses(0, 1), nota: null }, { id: 'a2', quem: 'Davi', valor: 100000, data: maisMeses(0, 1), nota: null },
      { id: 'a3', quem: 'Marina', valor: 120000, data: maisMeses(-1, 5), nota: 'Décimo terceiro' }, { id: 'a4', quem: 'Davi', valor: 110000, data: maisMeses(-1, 5), nota: null },
      { id: 'a5', quem: 'Os dois', valor: 290000, data: maisMeses(-5, 12), nota: 'O que já tínhamos' },
    ],
    itens: itens.map((i) => ({
      id: i.id, nome: i.nome, categoria: 'Festa', fornecedor: null, contato: null, previsto: i.valor, contratado: i.contratado ? i.valor : null,
      unidades: i.unidades ?? null, minimo: 1, nomes: [], porPessoa: i.id === 'jantar' ? 16000 : null,
      parcelas: i.contratado ? parcelasDoCartorio.map((p, n) => ({ id: `p${n}`, numero: n + 1, valor: p.valor, vencimento: maisMeses(p.mes), pagoEm: null })) : [],
    })),
  });
}

/** O convite que o site mostra sem cadastro. */
export function conviteDeExemplo() {
  const d = painelDeExemplo(), c = d.convites[0];
  return { hoje: d.hoje, aberto: true, casamento: d.evento, convite: { ...c, respondido: false, recado: null, comoPresentear: d.evento.comoPresentear, pessoas: c.pessoas.map((p) => ({ ...p, resposta: 'Pendente' })), promessas: [] },
    presentes: d.presentes.map((p) => ({ ...p, livres: p.partes - p.promessas.reduce((s, x) => s + x.partes, 0) })) };
}
