import { useRef, useState } from 'react';
import { maiorOuIgual, nomeDoPlano } from '../../lib/planos.js';
import CartoesDosPlanos from '../CartoesDosPlanos.jsx';
import { Pt } from '../Marca.jsx';
import { provandoVisual } from './NossoSite.jsx';

/** Os planos, para quem já está dentro. Ainda não há cobrança: no computador de teste dá para trocar sem pagar. */
export default function Planos({ d, prova, fazer }) {
  const { evento: { plano }, planos } = d, [indo, setIndo] = useState(null), titulo = useRef(null);
  if (!planos?.ligados) return <header className="cabeca-da-tela"><h1>Está tudo liberado<Pt /></h1><p>Hoje vocês usam o sistema inteiro, sem pagar nada.</p></header>;
  const passar = async (id) => { setIndo(id); const foi = await fazer('/plano', { plano: id }, { recado: `Agora vocês têm o plano ${nomeDoPlano[id]}.` }); setIndo(null); if (foi) { scrollTo(0, 0); titulo.current.focus({ preventScroll: true }); } };
  return (
    <>
      <header className="cabeca-da-tela"><h1 ref={titulo} tabIndex={-1}>Vocês têm o plano {nomeDoPlano[plano]}<Pt /></h1><p>{plano === 'FestaCompleta' ? 'É o mais completo. Está tudo liberado.' : 'O que ajuda a pagar a festa é de graça em todos. Os pagos cuidam do convite e das mesas.'}</p>
        {(provandoVisual(d.evento.id) || prova) && <p className="pede-plano">O que vocês estavam provando continua guardado aqui. {provandoVisual(d.evento.id) && <a className="elo" href="#site">Voltar ao convite</a>} {prova && <a className="elo" href="#aparencia">Voltar às cores do painel</a>}</p>}</header>
      <CartoesDosPlanos precos={planos.precos} atual={plano} acao={(id) => <>
        {id === plano ? <p className="e-este">É o plano de vocês</p> : planos.teste ? <button type="button" className={id === 'FestaCompleta' ? 'botao ouro' : 'quieto'} disabled={!!indo} onClick={() => passar(id)}>{indo === id ? 'Trocando' : 'Testar sem pagar'}</button> : !maiorOuIgual(plano, id) && <p className="e-este">A compra ainda não abriu</p>}
      </>} />
    </>
  );
}
