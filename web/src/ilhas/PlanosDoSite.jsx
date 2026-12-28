import { useEffect, useState } from 'react';
import { pedir } from '../lib/api.js';
import CartoesDosPlanos from './CartoesDosPlanos.jsx';

/** Enquanto a venda não abre, tudo é de graça e a página diz isso. Quem decide é o servidor. */
export default function PlanosDoSite({ hoje }) {
  const [p, setP] = useState(null);
  useEffect(() => { pedir('/planos').then(setP, () => {}); }, []);
  if (p?.ligados) return <><div className="planos-abertura"><h2>Comecem de graça<i className="pt">.</i></h2><p className="chamada">O que ajuda a pagar a festa não custa nada, e ninguém pede cartão. Quando quiserem o convite e as mesas do jeito de vocês, é só subir de plano.</p></div>
    <CartoesDosPlanos precos={p.precos} acao={(id) => <a className={id === 'FestaCompleta' ? 'botao ouro' : 'quieto'} href="/criar-conta">{id === 'FestaCompleta' ? 'Criar nossa conta' : 'Começar por aqui'}</a>} /></>;
  return <div className="de-graca"><div><h2>Comecem de graça<i className="pt">.</i></h2>
    <p className="chamada">Hoje está tudo liberado, e ninguém pede cartão. Vai haver mais de um plano, e os preços ainda estão sendo definidos.</p>
    <a className="botao" href="/criar-conta">Criar nossa conta</a></div>
    <div className="liberado no-vinho"><h3>Já podem usar</h3><ul>{hoje.map((x) => <li key={x}>{x}</li>)}</ul></div></div>;
}
