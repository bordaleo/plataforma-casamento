import { useEffect, useRef } from 'react';
import { cores } from '../../lib/visuais.js';

/** Cores prontas e a escolha livre. Com `nenhuma`, a primeira opção é ficar sem. */
export function Cores({ valor, mudar, nenhuma }) {
  const pronta = cores.find((c) => c.cor === valor), livre = useRef(null), propria = valor && !pronta;
  useEffect(() => { livre.current.style.setProperty('--amostra', propria ? valor : 'transparent'); }, [valor]);
  return (
    <>
      {nenhuma && <button type="button" className="sem-cor" aria-pressed={!valor} onClick={() => mudar('')}>{nenhuma}</button>}
      {cores.map((c) => <button key={c.cor} type="button" className="cor-pronta" ref={(el) => { el?.style.setProperty('--amostra', c.cor); }} aria-label={c.nome} title={c.nome} aria-pressed={c === pronta} onClick={() => mudar(c.cor)} />)}
      <label className="cor-livre" ref={livre} data-ativa={propria ? '' : undefined}>Outra cor<input type="color" value={valor || cores[0].cor} onChange={(e) => mudar(e.target.value)} /></label>
    </>
  );
}
