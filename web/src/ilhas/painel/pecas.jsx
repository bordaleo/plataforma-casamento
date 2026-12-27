import { useEffect, useRef } from 'react';
import { useVar } from '../Marca.jsx';
/** Quando o botão usado some da tela, o foco do teclado vai para o título da parte onde ele estava. */
export function useFoco(parte) {
  const ultimo = useRef(null);
  useEffect(() => { const f = (e) => { ultimo.current = e.target; }; document.addEventListener('focusin', f); return () => document.removeEventListener('focusin', f); }, []);
  useEffect(() => {
    if (!ultimo.current || ultimo.current.isConnected || document.activeElement !== document.body) return;
    ultimo.current = null; const t = parte.current?.querySelector('h2'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
  });
}
export const Trilha = ({ parte }) => <div className="trilha"><b ref={useVar('--parte', parte)}></b></div>;
export const Subir = ({ nome, primeiro, subir }) => <button type="button" className="subir" aria-disabled={primeiro} onClick={() => primeiro || subir()} aria-label={`Subir ${nome} na ordem`}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16V4M4.5 9.5 10 4l5.5 5.5" /></svg></button>;
