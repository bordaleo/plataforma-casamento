import { useEffect, useRef, useState } from 'react';
import { emReais } from '../../lib/frases.js';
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
const DESENHOS = {
  lapis: 'M4 16l.8-3.400L13 4.400a1.700 1.700 0 0 1 2.500 2.500L7.300 15.200z', seta: 'M4 10h12M11 5l5 5-5 5', subir: 'M10 16V4M4.5 9.5 10 4l5.5 5.5', certo: 'm4.500 10.500 3.700 3.700L15.500 6', nao: 'm5.500 5.500 9 9M14.500 5.500l-9 9', mais: 'M10 4v12M4 10h12', papel: 'M5 3h7l3 3v11H5zM8 9h4M8 12.500h4', foto: 'M3 6h3l1.500-2h5L14 6h3v10H3zM10 8.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5',
};
export const Icone = ({ nome }) => <svg className="icone" viewBox="0 0 20 20" aria-hidden="true"><path d={DESENHOS[nome]} /></svg>;
export const Trilha = ({ parte }) => <div className="trilha"><b ref={useVar('--parte', parte)}></b></div>;
export const Subir = ({ nome, primeiro, subir }) => <button type="button" className="subir" aria-disabled={primeiro} onClick={() => primeiro || subir()} aria-label={`Subir ${nome} na ordem`} title="Subir na ordem"><Icone nome="subir" /></button>;
/** O dia como numa folhinha. */
export const Folhinha = ({ data }) => { const x = new Date(data + 'T12:00:00'); return <time className="folhinha" dateTime={data}><b>{x.getDate()}</b><span>{x.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span></time>; };

/** Um valor que se corrige ali mesmo: toca, escreve e salva. `salvar(texto)` devolve se deu certo. */
export function ValorNaHora({ valor, nome, salvar, sufixo, vazio = 'Pôr o valor' }) {
  const [abriu, setAbriu] = useState(false), [indo, setIndo] = useState(false), botao = useRef(null);
  const fechar = () => { setAbriu(false); requestAnimationFrame(() => botao.current?.focus()); };
  if (!abriu) return <button type="button" className="valor-na-hora" ref={botao} onClick={() => setAbriu(true)} aria-label={`${valor ? 'Mudar' : 'Pôr'} o valor de ${nome}`}><span>{valor ? <><b>R$ {emReais(valor)}</b>{sufixo && <small>{sufixo}</small>}</> : <b>{vazio}</b>}</span><Icone nome="lapis" /></button>;
  return <form className="valor-na-hora" onSubmit={async (e) => { e.preventDefault(); setIndo(true); if (await salvar(new FormData(e.currentTarget).get('valor'))) fechar(); setIndo(false); }} onKeyDown={(e) => { if (e.key === 'Escape') fechar(); }}>
    <label><span className="so-leitor">Valor de {nome}{sufixo && ` ${sufixo}`}</span>R$<input name="valor" inputMode="decimal" autoComplete="off" autoFocus onFocus={(e) => e.target.select()} defaultValue={valor ? emReais(valor) : ''} required /></label>
    <button className="certo" disabled={indo} aria-label="Salvar o valor"><Icone nome="certo" /></button><button type="button" onClick={fechar} aria-label="Deixar como estava"><Icone nome="nao" /></button></form>;
}
