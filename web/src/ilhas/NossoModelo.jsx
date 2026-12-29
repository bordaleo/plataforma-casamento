import '../estilos/visuais.css';
import { useLayoutEffect, useRef, useState } from 'react';
import { levarParaAConta } from '../lib/casal-do-site.js';
import { reais } from '../lib/contas.js';
import { ajustes, escreverVisual, lerVisual, pintar, umaIdeia } from '../lib/visuais.js';
import Aparelho from './Aparelho.jsx';
import { Cores } from './casamento/Cores.jsx';
import { Pt } from './Marca.jsx';
import { usarPlanos } from './usarPlanos.js';

const comeco = { ...lerVisual(''), visual: 'cor', cor: '#a99ac7', montagem: 'moldura', letra: 'classica', foto: 'arco' };

/** O casal monta o convite ali mesmo: a seção inteira veste a cor escolhida, e o celular muda na hora. */
export default function NossoModelo() {
  const [v, setV] = useState(comeco), peca = useRef(null), p = usarPlanos(), trocar = (o) => setV((x) => ({ ...x, ...o }));
  useLayoutEffect(() => { pintar(peca.current, v); }, [v]);
  // Quem mexeu no modelo e criou a conta por outro botão também o encontra lá.
  const levar = () => levarParaAConta('modelo', () => escreverVisual(v));
  useLayoutEffect(() => { if (v !== comeco) levar(); }, [v]);
  const opcoes = (qual, desenho) => <fieldset data-qual={qual}><legend>{ajustes[qual].nome}</legend><div>{ajustes[qual].opcoes.map(([id, nome]) => <label key={id}><input type="radio" name={`modelo-${qual}`} checked={v[qual] === id} onChange={() => trocar({ [qual]: id })} /><span>{desenho(id)}{nome}</span></label>)}</div></fieldset>;
  return (
    <section className="modelo" id="nosso-modelo" ref={peca}>
      <header><h2>Façam o convite com a cara de vocês<Pt /></h2><p className="chamada">Toquem para mudar. O celular mostra na hora como o convidado vai ver.</p></header>
      <div className="modelo-previa"><Aparelho visual={escreverVisual(v)} /></div>
      <div className="modelo-escolhas">
        <fieldset className="modelo-cores"><legend>A cor de vocês</legend><div><Cores valor={v.cor} mudar={(cor) => trocar({ cor })} /></div></fieldset>
        {opcoes('montagem', (id) => <i className="mini" data-mini={id} aria-hidden="true" />)}
        {opcoes('letra', (id) => <b className="amostra-de-letra" data-letra={id} aria-hidden="true">Aa</b>)}
        <button type="button" className="quieto" onClick={() => setV({ ...comeco, ...umaIdeia({ cor: v.cor, cor2: '' }) })}>Mostrar outra ideia</button>
      </div>
      <div className="modelo-fim"><p>{p?.ligados ? <>Montar o próprio modelo é da <b>Festa Completa</b>{p.precos?.festaCompleta != null && `, ${reais(p.precos.festaCompleta)} uma vez só`}. No Grátis, vocês escolhem entre 3 visuais prontos.</> : 'O painel de vocês também pode vestir as mesmas cores.'}</p><a className="botao" href="/criar-conta" onClick={levar}>Começar com este modelo</a></div>
    </section>
  );
}
