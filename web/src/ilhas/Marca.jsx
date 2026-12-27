import { useEffect, useRef } from 'react';
import { letrasDoLogo, marca } from '../lib/marca.js';

const { antes, i, depois } = letrasDoLogo();
export const Logo = ({ href = '/' }) => <a className="logo" href={href} aria-label={marca.nome}><span>{antes}{i && <i>ı</i>}{depois}</span></a>;
export const Pt = () => <i className="pt">.</i>;

/** Liga um número a uma variável do CSS: a página não permite estilo escrito no HTML. */
export function useVar(nome, valor) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.style.setProperty(nome, valor); }, [nome, valor]);
  return ref;
}
export function Disco({ parte, children }) {
  return <div className="disco" ref={useVar('--cheio', Math.max(0, Math.min(1, parte)))}>{children}</div>;
}
export function Ponto({ c }) {
  return <i className="ponto" ref={useVar('--parte', c.item.valor ? c.usado / c.item.valor : 0)} aria-hidden="true"></i>;
}
