import { useEffect, useRef, useState } from 'react';

/** Janela com formulário. `enviar` recebe os campos; se lançar erro, a mensagem aparece e nada se perde. */
export function Janela({ titulo, larga, fechar, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className={larga ? 'janela larga' : 'janela'} onClose={fechar} onClick={(e) => e.target === ref.current && !larga && ref.current.close()} aria-label={titulo}>
      <div className="janela-dentro">
        <header><h2>{titulo}</h2><button type="button" className="fechar-janela" onClick={() => ref.current.close()} aria-label="Fechar"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg></button></header>
        {children}
      </div>
    </dialog>
  );
}

export function Formulario({ enviar, botao, children }) {
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  async function mandar(e) {
    e.preventDefault();
    setErro(''); setIndo(true);
    try { await enviar(Object.fromEntries(new FormData(e.currentTarget))); } catch (x) { setErro(x.message); setIndo(false); }
  }
  return <form className="formulario" onSubmit={mandar}>{children}<p className="erro" role="alert">{erro}</p><button className="botao" disabled={indo}>{indo ? 'Salvando' : botao}</button></form>;
}

/** Botão que pede um segundo toque antes de apagar. */
export function Apagar({ children, pergunta, agir }) {
  const [certeza, setCerteza] = useState(false);
  const [erro, setErro] = useState('');
  return (
    <div className="apagar">
      {certeza ? <><p>{pergunta}</p><button type="button" className="perigo" onClick={() => agir().catch((x) => { setErro(x.message); setCerteza(false); })}>Apagar</button><button type="button" className="quieto" onClick={() => setCerteza(false)}>Deixar como está</button></>
        : <button type="button" className="quieto" onClick={() => setCerteza(true)}>{children}</button>}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </div>
  );
}
