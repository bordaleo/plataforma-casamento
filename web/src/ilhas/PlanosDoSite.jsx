import CartoesDosPlanos from './CartoesDosPlanos.jsx';
import { usarPlanos } from './usarPlanos.js';

/** Enquanto a venda não abre, tudo é de graça e a página diz isso. Quem decide é o servidor. A lista de `hoje` só tem o que é de graça em qualquer caso: aparece já, sem esperar por ele. */
export default function PlanosDoSite({ hoje }) {
  const p = usarPlanos();
  if (p?.ligados) return <><div className="planos-abertura"><h2>Comecem de graça<i className="pt">.</i></h2><p className="chamada">O que ajuda a pagar a festa não custa nada, e ninguém pede cartão. Para o convite e as mesas do jeito de vocês, é só subir de plano.</p><a className="botao ouro" href="/criar-conta">Começar de graça</a></div>
    <CartoesDosPlanos precos={p.precos} acao={(id) => <a className={id === 'FestaCompleta' ? 'botao ouro' : 'quieto'} href="/criar-conta">{{ FestaCompleta: 'Quero a Festa Completa', Cerimonia: 'Quero a Cerimônia', Gratis: 'Começar de graça' }[id]}</a>} /></>;
  return <div className="de-graca"><div><h2>Comecem de graça<i className="pt">.</i></h2>
    <p className="chamada">{p ? 'Hoje está tudo liberado, e ninguém pede cartão. Vai haver mais de um plano, e os preços ainda estão sendo definidos.' : 'O que ajuda a pagar a festa não custa nada, e ninguém pede cartão.'}</p>
    <a className="botao ouro" href="/criar-conta">Criar nossa conta</a></div>
    <div className="liberado"><h3>Já podem usar</h3><ul>{hoje.map((x) => <li key={x}>{x}</li>)}</ul></div></div>;
}
