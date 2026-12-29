// Os números que o casal digita no site valem em todas as partes da página, e não só onde foram digitados.
import { useSyncExternalStore } from 'react';
import { casal, ritmo } from './exemplo.js';

const inicio = { guardado: casal.guardado, porMes: ritmo, meses: 13 }, ouvintes = new Set();
let valores = inicio;
const ouvir = (f) => { ouvintes.add(f); return () => ouvintes.delete(f); };
const mudar = (novo) => { valores = { ...valores, ...novo }; ouvintes.forEach((f) => f()); };

export const useCasalDoSite = () => {
  const v = useSyncExternalStore(ouvir, () => valores, () => inicio);
  return { valores: v, mudar, deles: v !== inicio };
};
