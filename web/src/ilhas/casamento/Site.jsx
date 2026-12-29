import { useLayoutEffect, useMemo, useRef } from 'react';
import { doisNomes } from '../../lib/festa.js';
import { entreNomes, lerVisual, marcasDe, pintar } from '../../lib/visuais.js';
import { Logo } from '../Marca.jsx';
import { fazerCaber } from './caber.js';
import { Fotos } from './Fotos.jsx';
import { ListaDePresentes } from './Presentear.jsx';

const deIso = (iso) => new Date(iso + 'T12:00:00');
const hora = (h) => h && h.replace(':00', 'h').replace(':', 'h');
const dias = (de, ate) => Math.round((deIso(ate) - deIso(de)) / 864e5);

/** Os nomes ocupam a largura toda. Os muito longos quebram em linhas, em vez de ficar menores que a data. `jeito` é o visual: mudou a letra ou a montagem, mede de novo. */
function Nomes({ nome, entre, preso, jeito }) {
  const ref = useRef(null), partes = doisNomes(nome);
  useLayoutEffect(() => { ref.current.style.setProperty('--letras', Math.min(18, Math.max(5, ...partes.map((p) => p.length)))); ref.current.style.setProperty('--todas', Math.min(30, Math.max(8, partes.join(' e ').length))); ref.current.style.setProperty('--linha', Math.max(5, partes[0].length, partes[1] ? partes[1].length + 3 : 0)); ref.current.style.setProperty('--palavra', Math.max(5, ...partes.join(' ').split(/\s+/).map((p) => p.length), partes[1] ? partes[1].split(/\s+/)[0].length + (entre === '&' ? 3 : 2) : 0)); }, [nome, entre]);
  useLayoutEffect(() => {
    const h1 = ref.current; let antes = fazerCaber(h1);
    const mudou = () => { antes = fazerCaber(h1, antes); }, chegouLetra = () => { antes = fazerCaber(h1); };
    const vigia = new ResizeObserver(mudou);
    vigia.observe(h1.closest('.cartaz')); addEventListener('resize', mudou); document.fonts?.addEventListener('loadingdone', chegouLetra);
    return () => { vigia.disconnect(); removeEventListener('resize', mudou); document.fonts?.removeEventListener('loadingdone', chegouLetra); };
  }, [nome, entre, jeito]);
  return <h1 ref={ref}><span>{partes[0]}</span>{partes[1] && <span><em>{entre}</em>{preso ? '\u00a0' : ' '}{partes[1]}</span>}</h1>;
}

/** O site do casal. O painel usa esta mesma peça para mostrar como está ficando. */
export default function Site({ dados, presenca, dar, lugares, meus, passou, visual }) {
  const { casamento: c, presentes, hoje, convite } = dados;
  const texto = visual ?? c.visual, v = useMemo(() => lerVisual(texto), [texto]), peca = useRef(null);
  useLayoutEffect(() => { pintar(peca.current, v); }, [v]);
  const pendente = convite?.pessoas.some((p) => p.resposta === 'Pendente');
  const mapa = c.enderecoDoLocal || c.local;
  const faltam = c.data ? dias(hoje, c.data) : null;
  return (
    <div className="casamento" ref={peca} {...marcasDe(v)} data-longo={doisNomes(c.nome).join(' e ').length > 22 ? '' : undefined}>
      <header className="cartaz">
        <img src={c.foto ?? '/fotos/mesa-longa-1280.webp'} alt="" />
        <i className="enfeite" aria-hidden="true" />
        <div className="cartaz-texto">
          {convite && <p className="para">Para {convite.nome}</p>}
          <Nomes nome={c.nome} entre={entreNomes(v)} preso={v.visual === 'cor'} jeito={texto} />
          <p className="quando-e-onde">{[c.data && deIso(c.data).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }), c.local].filter(Boolean).join(', ')}</p>
          {convite && (dados.aberto && pendente ? <a className="botao claro" href="#presenca">Responder</a> : convite.respondido && <a className="botao claro" href="#presenca">Ver a resposta</a>)}
        </div>
      </header>
      {c.recado && <section className="recado-do-casal"><p>{c.recado}</p></section>}
      <section className="o-dia">
        <h2>{c.data ? <>{deIso(c.data).toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '')}, <em>{deIso(c.data).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</em></> : 'A data vem aí'}</h2>
        <dl>
          {c.hora && <div><dt>Horário</dt><dd>{hora(c.hora)}</dd></div>}
          {mapa && <div><dt>Lugar</dt><dd>{c.local}{c.enderecoDoLocal && <span>{c.enderecoDoLocal}</span>}<a className="elo" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([c.local, c.enderecoDoLocal].filter(Boolean).join(', '))}`} target="_blank" rel="noreferrer">Abrir no mapa</a></dd></div>}
          {c.traje && <div><dt>Traje</dt><dd>{c.traje}</dd></div>}
          {faltam > 0 && <div><dt>Faltam</dt><dd>{faltam === 1 ? '1 dia' : `${faltam} dias`}</dd></div>}
        </dl>
      </section>
      {c.album?.length > 0 && <Fotos fotos={c.album} />}
      {presenca ?? <section className="sem-convite"><h2>Você <em>vai?</em></h2><p>Para responder, abra o link que o casal mandou para você. Ele é só seu. Não achou? Peça a eles.</p></section>}
      {lugares}
      {meus}
      {presentes.length > 0 && <ListaDePresentes presentes={presentes} convite={convite} pix={convite?.pix} dar={dar} passou={passou} />}
      {c.assinatura !== false && <footer><p>Feito com <Logo /></p></footer>}
    </div>
  );
}
