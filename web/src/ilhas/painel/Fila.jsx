import { useEffect, useRef } from 'react';
import { reais } from '../../lib/contas.js';
import { situacaoDoItem } from '../../lib/frases.js';

function Linha({ c, primeiro, abrir, subir }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.style.setProperty('--parte', c.item.valor ? c.usado / c.item.valor : 0); }, [c]);
  return (
    <li ref={ref} data-estado={c.estado}>
      <button type="button" className="abrir" onClick={abrir}><strong>{c.item.nome}</strong><span className="situacao">{situacaoDoItem(c)}{c.item.contratado ? ', contrato assinado' : ''}</span></button>
      <span className="preco">{reais(c.item.valor)}</span>
      {subir && <button type="button" className="subir" aria-disabled={primeiro} onClick={() => primeiro || subir()} aria-label={`Subir ${c.item.nome} na ordem`}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16V4M4.5 9.5 10 4l5.5 5.5" /></svg></button>}
    </li>
  );
}

/** Itens na ordem do casal. O fundo de cada linha enche conforme o dinheiro alcança. */
export default function Fila({ festa, abrir, subir }) {
  return <ol className="fila">{festa.itens.map((c, n) => <Linha key={c.item.id} c={c} primeiro={n === 0} abrir={() => abrir(c.item.id)} subir={subir && (() => subir(c.item.id))} />)}</ol>;
}
