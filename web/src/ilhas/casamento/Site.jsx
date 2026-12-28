import { useEffect, useRef } from 'react';
import { doisNomes } from '../../lib/festa.js';
import { pintar, visualDe } from '../../lib/visuais.js';
import { Logo } from '../Marca.jsx';
import { ListaDePresentes } from './Presentear.jsx';

const deIso = (iso) => new Date(iso + 'T12:00:00');
const hora = (h) => h && h.replace(':00', 'h').replace(':', 'h');
const dias = (de, ate) => Math.round((deIso(ate) - deIso(de)) / 864e5);

/** Os nomes ocupam a largura toda, sejam curtos ou longos. */
function Nomes({ nome }) {
  const ref = useRef(null), partes = doisNomes(nome);
  useEffect(() => { ref.current.style.setProperty('--letras', Math.max(5, ...partes.map((p) => p.length))); ref.current.style.setProperty('--todas', Math.max(8, partes.join(' e ').length)); ref.current.style.setProperty('--palavra', Math.max(4, ...nome.split(/\s+/).map((p) => p.length))); }, [nome]);
  return <h1 ref={ref}><span>{partes[0]}</span>{partes[1] && <span><em>e</em> {partes[1]}</span>}</h1>;
}

/** O site do casal. O painel usa esta mesma peça para mostrar como está ficando. */
export default function Site({ dados, presenca, dar, lugares, meus, passou, visual, cor }) {
  const { casamento: c, presentes, hoje, convite } = dados;
  const peca = useRef(null); useEffect(() => { pintar(peca.current, cor); }, [cor]);
  const pendente = convite?.pessoas.some((p) => p.resposta === 'Pendente');
  const mapa = c.enderecoDoLocal || c.local;
  const faltam = c.data ? dias(hoje, c.data) : null;
  return (
    <div className="casamento" ref={peca} data-visual={visualDe(visual)}>
      <header className="cartaz">
        <img src={c.foto ?? '/fotos/mesa-longa-1280.webp'} alt="" />
        <i className="enfeite" aria-hidden="true" />
        <div className="cartaz-texto">
          {convite && <p className="para">Para {convite.nome}</p>}
          <Nomes nome={c.nome} />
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
      {presenca ?? <section className="sem-convite"><h2>Você <em>vai?</em></h2><p>Para responder, abra o link que o casal mandou para você. Ele é só seu. Não achou? Peça a eles.</p></section>}
      {lugares}
      {meus}
      {presentes.length > 0 && <ListaDePresentes presentes={presentes} convite={convite} pix={convite?.pix} dar={dar} passou={passou} />}
      <footer><p>Feito com <Logo /></p></footer>
    </div>
  );
}
