import { useEffect, useId, useRef, useState } from 'react';

const PERGUNTA = 'Sair sem salvar o que vocês mudaram?';
// `data-mexeu` vem do que foi digitado ou escolhido; `data-mudou`, de botões que mudam a conta sem passar por um campo.
const temMudanca = (janela) => !!janela?.querySelector('form:is([data-mexeu], [data-mudou])');
/** Antes de trocar uma janela por outra: o que não foi salvo só se perde se a pessoa disser que sim. */
export const podeSair = () => !temMudanca(document.querySelector('dialog.janela[open]')) || confirm(PERGUNTA);

/** Janela que não perde o que foi escrito: tocar fora ou apertar Esc pergunta antes, e o foco volta para onde estava. */
export function Janela({ titulo, larga, fechar, children }) {
  const ref = useRef(null), foraDesde = useRef(false), liberada = useRef(false);
  useEffect(() => {
    const antes = document.activeElement;
    ref.current.showModal();
    ref.current.querySelector('[data-foco]')?.focus();
    return () => antes?.focus?.();
  }, []);
  const mexeu = () => temMudanca(ref.current);
  const pode = () => (liberada.current = !mexeu() || confirm(PERGUNTA));
  const tentar = () => pode() && ref.current.close();
  // O navegador só deixa impedir o segundo Esc seguido se a tecla for tratada antes; no gesto de voltar do celular, a janela reabre.
  const fechou = () => { if (!liberada.current && mexeu()) ref.current.showModal(); else fechar(); };
  return (
    <dialog ref={ref} className={larga ? 'janela larga' : 'janela'} onClose={fechou} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); tentar(); } }} onInput={(e) => e.target.form?.setAttribute('data-mexeu', '')} onCancel={(e) => { if (!pode()) e.preventDefault(); }}
      onPointerDown={(e) => { foraDesde.current = e.target === ref.current; }} onClick={(e) => foraDesde.current && e.target === ref.current && tentar()} aria-label={titulo}>
      <div className="janela-dentro">
        <header><h2>{titulo}</h2><button type="button" className="fechar-janela" onClick={tentar} aria-label="Fechar"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg></button></header>
        {children}
      </div>
    </dialog>
  );
}

/** `enviar` recebe os campos; se lançar erro, a mensagem aparece e nada se perde. O id evita gravar duas vezes o mesmo envio. `escolha` é o que a pessoa escolheu fora do formulário: quando muda, o erro antigo sai. `mudou` avisa de mudança feita por botão, que não é campo do formulário. */
export function Formulario({ enviar, botao, fazendo = 'Salvando', rodape, mudou, escolha, nome, children }) {
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const id = useRef(null);
  // O erro fala do que estava escrito: quando a pessoa muda algo, por campo ou por botão, ele sai. Tela que se atualiza sozinha não o tira.
  const limpar = () => setErro('');
  useEffect(limpar, [escolha]);
  // O botão desligado durante o envio perde o foco: quem usa o teclado continua de onde estava.
  const focado = useRef(null);
  useEffect(() => { if (indo || !focado.current) return; if (document.activeElement === document.body) focado.current.focus({ preventScroll: true }); focado.current = null; }, [indo]);
  async function mandar(e) {
    e.preventDefault();
    const form = e.currentTarget;
    focado.current = document.activeElement;
    id.current ??= crypto.randomUUID?.();
    setErro(''); setIndo(true);
    try { await enviar({ ...Object.fromEntries(new FormData(form)), id: id.current }); form.removeAttribute('data-mexeu'); id.current = null; } catch (x) { setErro(x.message); }
    setIndo(false);
  }
  return <form className="formulario" id={nome} method="post" data-mudou={mudou ? '' : undefined} onSubmit={mandar} onInput={limpar} onClick={(e) => { if (e.target.closest('button')?.type === 'button') limpar(); }}>{children}{rodape !== undefined ? <div className="pe-da-janela">{rodape}<p className="erro" role="alert">{erro}</p><button className="botao" disabled={indo}>{indo ? fazendo : botao}</button></div> : <><p className="erro" role="alert">{erro}</p><button className="botao" disabled={indo}>{indo ? fazendo : botao}</button></>}</form>;
}

/** Botão que pede um segundo toque antes de apagar. `ocupado`: outra ação da mesma tela ainda está indo. */
export function Apagar({ children, pergunta, confirma = 'Apagar', agir, ocupado = false }) {
  const [certeza, setCerteza] = useState(false), [indo, setIndo] = useState(false);
  const [erro, setErro] = useState('');
  const id = useId(), ref = useRef(null), abriu = useRef(false);
  // O botão tocado dá lugar à pergunta, e a pergunta a ele: quem usa o teclado não perde o lugar.
  useEffect(() => { if (certeza) { abriu.current = true; ref.current.querySelector('.quieto').focus(); } else if (abriu.current && document.activeElement === document.body) ref.current.querySelector('.quieto').focus(); }, [certeza]);
  const apagar = async () => { setErro(''); setIndo(true); try { await agir(); } catch (x) { setErro(x.message); } setIndo(false); setCerteza(false); };
  return (
    <div className="apagar" ref={ref}>
      {certeza ? <><p id={id}>{pergunta}</p><button type="button" className="perigo" aria-describedby={id} aria-disabled={indo || ocupado} onClick={() => !indo && !ocupado && apagar()}>{confirma}</button><button type="button" className="quieto" aria-describedby={id} aria-disabled={indo} onClick={() => !indo && setCerteza(false)}>Deixar como está</button></>
        : <button type="button" className="quieto" onClick={() => setCerteza(true)}>{children}</button>}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </div>
  );
}
