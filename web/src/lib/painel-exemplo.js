import { casal, itens, nomes } from './exemplo.js';

const maisMeses = (n, d = 10) => { const h = new Date(); return new Date(Date.UTC(h.getFullYear(), h.getMonth() + n, d)).toISOString().slice(0, 10); };

/** Painel de demonstração: mesmo formato que o servidor devolve, sem precisar de cadastro. */
export function painelDeExemplo() {
  const convidados = Array.from({ length: 23 }, (_, i) => nomes[i] ?? `Convidado ${i + 1}`);
  [convidados[3], convidados[22]] = [convidados[22], 'Tio Jorge'];
  convidados[23] = 'Prima Tati'; convidados[24] = 'Beto da banda';
  const h = new Date();
  return {
    exemplo: true,
    hoje: new Date(Date.UTC(h.getFullYear(), h.getMonth(), h.getDate())).toISOString().slice(0, 10),
    evento: { id: 'exemplo', nome: casal.nomes, data: maisMeses(14, 26), meta: casal.meta, foto: '/fotos/mirante-1280.webp', convite: null, pessoas: ['Marina', 'Davi'] },
    aportes: [
      { id: 'a1', quem: 'Marina', valor: 120000, data: maisMeses(0, 1), nota: null }, { id: 'a2', quem: 'Davi', valor: 100000, data: maisMeses(0, 1), nota: null },
      { id: 'a3', quem: 'Marina', valor: 120000, data: maisMeses(-1, 5), nota: 'Décimo terceiro' }, { id: 'a4', quem: 'Davi', valor: 100000, data: maisMeses(-1, 5), nota: null },
      { id: 'a5', quem: 'Os dois', valor: 300000, data: maisMeses(-5, 12), nota: 'O que já tínhamos' },
    ],
    itens: itens.map((i) => ({
      id: i.id, nome: i.nome, categoria: 'Festa', fornecedor: null, contato: null, previsto: i.valor, contratado: i.contratado ? i.valor : null,
      unidades: i.unidades ?? null, minimo: 1, nomes: i.id === 'jantar' ? convidados : [],
      parcelas: i.contratado ? [{ id: 'p1', numero: 1, valor: 75000, vencimento: maisMeses(1), pagoEm: null }, { id: 'p2', numero: 2, valor: 75000, vencimento: maisMeses(2), pagoEm: null }] : [],
    })),
  };
}
