import { reais } from '../../lib/contas.js';
import Fila from './Fila.jsx';

export default function Festa({ d, s, abrir, subir }) {
  const folga = d.evento.meta - s.orcado;
  return (
    <>
      <header className="cabeca-da-tela"><h1>O que vem <em>primeiro?</em></h1>
        <p>O dinheiro paga de cima para baixo e para no primeiro item que não couber. Contrato assinado passa na frente.</p>
        <button className="botao" onClick={() => abrir({ tipo: 'item' })}>Pôr na festa</button></header>
      {s.festa.itens.length > 0 && <p className="resumo-da-festa">A festa inteira custa <strong>{reais(s.orcado)}</strong>. {d.evento.meta > 0 && (folga >= 0 ? <>Na meta de {reais(d.evento.meta)} ainda sobram {reais(folga)}.</> : <>Passa {reais(-folga)} da meta de {reais(d.evento.meta)}.</>)}</p>}
      {s.festa.itens.length ? <Fila festa={s.festa} abrir={(id) => abrir({ tipo: 'item', id })} subir={subir} /> : <p className="vazio">Nada na lista ainda.</p>}
    </>
  );
}
