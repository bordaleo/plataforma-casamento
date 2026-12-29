// Os números que o casal digita no site valem em todas as partes da página, e não só onde foram digitados.
import { useSyncExternalStore } from 'react';
import { casal, itens, ritmo } from './exemplo.js';

/** O que o casal montou na página e ainda não está em conta nenhuma: os números, o modelo do convite. Só vai para o aparelho quando ele toca em um botão de criar a conta, seja qual for. */
const montado = {};
const guardar = (e) => { if (!e.target.closest?.('a[href^="/criar-conta"]')) return; try { for (const [chave, texto] of Object.entries(montado)) localStorage[chave] = texto(); } catch { /* navegador sem armazenamento */ } };
export function levarParaAConta(chave, texto) { if (!Object.keys(montado).length) document.addEventListener('click', guardar); montado[chave] = texto; }
const daFesta = itens.map(({ nome, valor, unidades }) => ({ nome, valor, unidades }));
export const contaDoSite = () => JSON.stringify({ ...valores, itens: daFesta });

const inicio = { guardado: casal.guardado, porMes: ritmo, meses: 13 }, ouvintes = new Set();
let valores = inicio;
const ouvir = (f) => { ouvintes.add(f); return () => ouvintes.delete(f); };
const mudar = (novo) => { valores = { ...valores, ...novo }; ouvintes.forEach((f) => f()); levarParaAConta('conta', contaDoSite); };

export const useCasalDoSite = () => {
  const v = useSyncExternalStore(ouvir, () => valores, () => inicio);
  return { valores: v, mudar, deles: v !== inicio };
};
