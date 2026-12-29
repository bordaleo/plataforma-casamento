import { useEffect, useId, useRef, useState } from 'react';
import { lerReais } from '../lib/contas.js';

/** Um número que se muda de três jeitos: menos, mais ou escrevendo. Em dinheiro, `valor` e `passo` vêm em centavos. */
export default function Degrau({ nome, ajuda, valor, min = 0, max, passo, dinheiro = false, unidade, mudar, children }) {
  const id = useId(), escrito = dinheiro ? (valor / 100).toLocaleString('pt-BR') : String(valor), [texto, setTexto] = useState(null), [erro, setErro] = useState(''), meu = useRef(null);
  // O valor que mudou por fora apaga o texto e o aviso velhos; o que a própria pessoa está escrevendo, não.
  useEffect(() => { if (meu.current !== valor) { setTexto(null); setErro(''); } meu.current = null; }, [valor]);
  const ler = (t) => (dinheiro ? lerReais(t) : /^\d+$/.test(t.trim()) ? Number(t) : null);
  const cabe = (v) => Math.max(min, Math.min(max, v));
  // O passo para no próximo número redondo: de 7.430, o mais vai a 7.500, e não a 7.930.
  const andar = (sinal) => mudar(cabe(sinal > 0 ? Math.floor(valor / passo + 1) * passo : Math.ceil(valor / passo - 1) * passo));
  const valer = () => {
    if (texto == null) return;
    const v = ler(texto);
    if (v == null) return setErro(dinheiro ? 'Escrevam só o valor, como 5.000.' : 'Escrevam só o número.');
    const certo = cabe(v); setTexto(null); setErro(certo === v ? '' : v > max ? `Aqui a conta vai até ${dinheiro ? 'R$ ' : ''}${(dinheiro ? max / 100 : max).toLocaleString('pt-BR')}.` : ''); if (certo !== valor) { meu.current = certo; mudar(certo); }
  };
  return (
    <div className="degrau">
      <label htmlFor={id}>{nome}{ajuda && <small>{ajuda}</small>}</label>
      <div className="degrau-conta">
        <button type="button" onClick={() => andar(-1)} aria-disabled={valor <= min || undefined} aria-label={`Diminuir: ${nome}`}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg></button>
        <span className="degrau-valor" data-longo={(texto ?? escrito).length > 9 ? 'muito' : (texto ?? escrito).length > 7 ? '' : undefined}>{dinheiro && <i aria-hidden="true">R$</i>}<input id={id} inputMode={dinheiro ? 'decimal' : 'numeric'} autoComplete="off" value={texto ?? escrito} size={Math.max(1, (texto ?? escrito).length)} aria-invalid={!!erro} aria-describedby={erro ? `${id}-e` : undefined}
          onFocus={(e) => e.target.select()} onChange={(e) => { const t = e.target.value, v = ler(t); setTexto(t); setErro(''); if (v != null && v !== valor && cabe(v) === v) { meu.current = v; mudar(v); } }} onBlur={valer} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); valer(); } if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); andar(e.key === 'ArrowUp' ? 1 : -1); } }} />{unidade && <span aria-hidden="true">{unidade}</span>}</span>
        <button type="button" onClick={() => andar(1)} aria-disabled={valor >= max || undefined} aria-label={`Aumentar: ${nome}`}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg></button>
      </div>
      {children}
      {erro && <p className="erro" id={`${id}-e`} role="alert">{erro}</p>}
    </div>
  );
}
