import '../estilos/casamento.css';
import '../estilos/visuais.css';
import { useEffect, useMemo, useRef } from 'react';
import { conviteDeExemplo } from '../lib/painel-exemplo.js';
import Site from './casamento/Site.jsx';

/** O convite de verdade, dentro de um celular: desenhado em 390 de largura e reduzido inteiro, para nada ficar cortado. */
export default function Aparelho() {
  const d = useMemo(conviteDeExemplo, []), tela = useRef(null);
  useEffect(() => { const o = new ResizeObserver(([x]) => tela.current.style.setProperty('--escala', x.contentRect.width / 390)); o.observe(tela.current); return () => o.disconnect(); }, []);
  return <figure className="aparelho reduzido" aria-label="Convite de exemplo de Marina e Davi"><div inert suppressHydrationWarning ref={tela}><Site dados={d} /></div></figure>;
}
