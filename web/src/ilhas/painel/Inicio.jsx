import { reais } from '../../lib/contas.js';
import { agora } from '../../lib/agora.js';
import { diaLongo, mesDe, oQueCabe } from '../../lib/frases.js';
import { Disco, Pt } from '../Marca.jsx';

/** O que rende por mês, sem escrever "R$ 0" quando são centavos. */
export const rendimento = (c) => (c < 100 ? 'menos de R$ 1' : `uns ${porAlto(c)}`);
export const porAlto = (c) => reais(c >= 100000 ? Math.floor(c / 1000) * 1000 : Math.floor(c / 100) * 100);

/** O que dá para pagar no dia, sem prometer o que não foi contado: parcela sem dinheiro e item sem preço aparecem aqui. */
function NoDia({ d, s, abrir, ir }) {
  const falta = reais(Math.ceil(s.faltaNoDia / 10000) * 10000);
  if (s.furo) return <button className="elo" onClick={() => ir('pagar')}>mas em {mesDe(d.hoje, s.furo.mes)} faltam {reais(-s.furo.saldo)}</button>;
  if (!s.orcado) return 'se continuarem assim';
  if (s.faltaNoDia) return <button className="elo" onClick={() => abrir({ tipo: 'plano' })}>faltariam {falta} para {s.semPreco ? 'o que já tem preço' : 'a festa'}</button>;
  if (s.semPreco) return <button className="elo" onClick={() => ir('festa')}>dá para o que já tem preço. Falta o valor de {s.semPreco === 1 ? '1 item' : `${s.semPreco} itens`}</button>;
  return 'dá para a festa inteira';
}
const quantoFalta = (s) => (s.mesesDeCaixa ? (s.mesesDeCaixa === 1 ? 'Falta 1 mês' : `Faltam ${s.mesesDeCaixa} meses`) : s.dias === 1 ? 'É amanhã' : `Faltam ${s.dias} dias`);

/** O dinheiro, três linhas e uma coisa para fazer. O resto mora nas outras telas. */
export default function Inicio({ d, s, abrir, ir, pagar }) {
  const e = d.evento, a = agora(d, s), cabe = oQueCabe(s.festa), foto = e.foto;
  const fazer = () => (a.faz.pagar ? pagar(a.faz.pagar, true) : a.faz.ir ? ir(a.faz.ir) : abrir(a.faz.abrir));
  return (
    <>
      <div className="inicio">
        <div className="aliancas" data-foto={foto ? '' : undefined}>
          <Disco parte={e.meta ? s.guardado / e.meta : 1}><p>Vocês já juntaram</p><strong>{reais(s.guardado)}</strong><p>{e.meta ? s.falta ? `de ${reais(e.meta)}` : 'a meta inteira' : ''}</p></Disco>
          {foto && <img src={foto} alt="" />}
        </div>
        <div className="inicio-lado">
          <h1>{s.meses == null ? 'Sem data ainda' : s.meses ? quantoFalta(s) : e.data === d.hoje ? 'É hoje' : 'O dia já passou'}<Pt /></h1>
          {e.data && <p className="miudo">{diaLongo(e.data)}</p>}
          <dl className="tres">
            <div><dt>Neste mês</dt><dd>{reais(s.doMes)}{e.porMes > 0 && <small>{s.doMes >= e.porMes ? `cumpriram os ${reais(e.porMes)}` : `de ${reais(e.porMes)} combinados`}</small>}</dd></div>
            <div><dt>Rendendo</dt><dd>{s.rendePorMes == null ? <button className="elo" onClick={() => abrir({ tipo: 'plano' })}>{e.rende === 'NaoInformado' ? 'Contar onde está' : 'Sem a taxa de hoje'}</button> : s.rendePorMes ? <>{s.rendePorMes < 100 ? 'Centavos' : porAlto(s.rendePorMes)}<small>por mês, estimativa já sem imposto</small></> : e.rende !== 'NaoRende' ? <>Ainda nada<small>começa quando houver dinheiro na conta</small></> : <>Nada<small><button className="elo" onClick={() => abrir({ tipo: 'plano' })}>o dinheiro está parado</button></small></>}</dd></div>
            {s.meses > 0 && (s.noDia > s.guardado || s.furo) && <div><dt>No dia da festa</dt><dd>{porAlto(s.noDia)}<small><NoDia d={d} s={s} abrir={abrir} ir={ir} /></small></dd></div>}
          </dl>
          <div className="botoes"><button className="botao" onClick={() => abrir({ tipo: 'aporte' })}>Guardar dinheiro</button><button className="quieto" onClick={() => abrir({ tipo: 'saldo' })}>Conferir o saldo</button></div>
        </div>
      </div>
      {a ? <section className="agora no-vinho"><div><h2>{a.titulo}{!/[?]$/.test(a.titulo) && <Pt />}</h2><p>{a.texto}</p></div><button className="botao ouro" onClick={fazer}>{a.botao}</button></section>
        : <section className="agora no-vinho"><div><h2>Tudo em dia<Pt /></h2><p>Nada para resolver hoje. Vão namorar.</p></div></section>}
      {cabe && <p className="ja-paga">O que juntaram já cobre {cabe}. <button className="elo" onClick={() => ir('festa')}>Ver a festa</button></p>}
    </>
  );
}
