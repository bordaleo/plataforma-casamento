import { useEffect, useRef } from 'react';

/** Controle deslizante com o valor à vista. `mostrar` formata o número. */
export default function Regua({ nome, valor, min, max, passo = 1, mostrar = String, mudar }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.style.setProperty('--cheio', `${((valor - min) / (max - min)) * 100}%`); }, [valor, min, max]);
  return (
    <label className="regua">
      <span>{nome}</span><output>{mostrar(valor)}</output>
      <input ref={ref} type="range" min={min} max={max} step={passo} value={valor} aria-valuetext={mostrar(valor)} onChange={(e) => mudar(Number(e.target.value))} />
    </label>
  );
}
