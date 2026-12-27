import { useEffect, useRef } from 'react';

/** Controle deslizante com o valor à vista. O nome vai no próprio controle: dentro de um rótulo, ele nomearia o número ao lado. `mostrar` formata o número. */
export default function Regua({ nome, valor, min, max, passo = 1, mostrar = String, mudar }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.style.setProperty('--cheio', `${((valor - min) / (max - min)) * 100}%`); }, [valor, min, max]);
  return (
    <div className="regua">
      <span aria-hidden="true">{nome}</span><output aria-hidden="true">{mostrar(valor)}</output>
      <input ref={ref} type="range" aria-label={nome} min={min} max={max} step={passo} value={valor} aria-valuetext={mostrar(valor)} onChange={(e) => mudar(Number(e.target.value))} />
    </div>
  );
}
