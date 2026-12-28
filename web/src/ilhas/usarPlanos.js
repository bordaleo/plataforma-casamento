import { useEffect, useState } from 'react';
import { pedir } from '../lib/api.js';

let pedido;
/** Os planos, para quem ainda não entrou. Fica `null` enquanto o servidor não respondeu: aí a página só diz o que vale sempre. */
export function usarPlanos() {
  const [p, setP] = useState(null);
  useEffect(() => { let aqui = true; (pedido ??= pedir('/planos').catch(() => null)).then((x) => aqui && setP(x)); return () => { aqui = false; }; }, []);
  return p;
}
