import { useEffect, useRef, useState } from 'react';
import { emReais } from '../../lib/frases.js';
import { useVar } from '../Marca.jsx';
/** Quando o botão usado some da tela, o foco do teclado vai para o título da parte onde ele estava. */
export function useFoco(parte, titulo = 'h2') {
  const ultimo = useRef(null);
  useEffect(() => { const f = (e) => { ultimo.current = e.target; }; document.addEventListener('focusin', f); return () => document.removeEventListener('focusin', f); }, []);
  useEffect(() => {
    if (!ultimo.current || ultimo.current.isConnected || document.activeElement !== document.body) return;
    ultimo.current = null; const t = parte.current?.querySelector(titulo); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
  });
}
const DESENHOS = {
  cofre: 'M3 5h14v10H3zM5.500 15v2M14.500 15v2M11.500 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5M6 8.500v3', festa: 'M9 5h8M9 10h8M9 15h8M3 5l1 1 2-2M3 10l1 1 2-2M3 15l1 1 2-2', conversa: 'M3 4h14v9H9l-4 3.500V13H3z', gente: 'M7.500 9.500a2.800 2.800 0 1 0 0-5.600 2.800 2.800 0 0 0 0 5.600M2.500 16.500c.4-3 2.300-4.500 5-4.500s4.600 1.500 5 4.500M13 4.300a2.600 2.600 0 0 1 0 5M14.800 12.400c1.600.6 2.500 2 2.700 4.100', mesa: 'M10 9c4 0 7-1 7-2.200S14 4.600 10 4.600 3 5.600 3 6.800 6 9 10 9zM10 9v7.500M6.500 16.500h7', presente: 'M3 7h14v3H3zM4.500 10h11v7h-11zM10 7v10M10 7C8 7 6 6 6.500 4.500S9.500 4 10 7c.5-3 3-4 3.500-2.500S12 7 10 7', procurar: 'M9 3.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11M13 13l4 4', prato: 'M6 3v14M4 3v4a2 2 0 0 0 4 0V3M14.500 17V3c-1.700 0-2.500 2.200-2.500 5s1 4 2.500 4', girar: 'M16 10a6 6 0 1 1-1.800-4.300M16 3v3.500h-3.500', copiar: 'M7 7h10v10H7zM13 7V3H3v10h4', lixo: 'M4 6h12M8 6V4h4v2M5.500 6l1 11h7l1-11',
  lapis: 'M4 16l.8-3.400L13 4.400a1.700 1.700 0 0 1 2.500 2.500L7.300 15.200z', seta: 'M4 10h12M11 5l5 5-5 5', subir: 'M10 16V4M4.5 9.5 10 4l5.5 5.5', certo: 'm4.500 10.500 3.700 3.700L15.500 6', nao: 'm5.500 5.500 9 9M14.500 5.500l-9 9', mais: 'M10 4v12M4 10h12', papel: 'M5 3h7l3 3v11H5zM8 9h4M8 12.500h4', foto: 'M3 6h3l1.500-2h5L14 6h3v10H3zM10 8.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5',
};
export const Icone = ({ nome }) => <svg className="icone" viewBox="0 0 20 20" aria-hidden="true"><path d={DESENHOS[nome]} /></svg>;
/** O que se usa menos fica aqui dentro. Fecha ao escolher, ao tocar fora ou com Esc. */
export function Mais({ nome, rotulo = 'Mais', children }) {
  const ref = useRef(null);
  useEffect(() => {
    const f = (e) => { const m = ref.current; if (!m.open || (e.type === 'keydown' ? e.key !== 'Escape' : m.contains(e.target))) return; m.open = false; if (e.type === 'keydown') m.firstElementChild.focus(); };
    document.addEventListener('pointerdown', f); document.addEventListener('keydown', f);
    return () => { document.removeEventListener('pointerdown', f); document.removeEventListener('keydown', f); };
  }, []);
  // A janela que o botão abre devolve o foco a quem o tinha: por isso ele vai para "Mais" antes de o menu fechar.
  const escolheu = (e) => { if (!e.target.closest('button, a')) return; ref.current.firstElementChild.focus(); ref.current.open = false; };
  return <details className="mais" ref={ref} onClick={escolheu} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}><summary aria-label={nome && `${rotulo}: ${nome}`}>{rotulo}</summary><div>{children}</div></details>;
}
export const Trilha = ({ parte }) => <div className="trilha"><b ref={useVar('--parte', parte)}></b></div>;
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
