import { useEffect, useRef } from 'react';
import { doisNomes } from '../../lib/festa.js';
import { reais } from '../../lib/contas.js';
import { marca } from '../../lib/marca.js';

const deIso = (iso) => new Date(iso + 'T12:00:00');
const hora = (h) => h && h.replace(':00', 'h').replace(':', 'h');
const dias = (de, ate) => Math.round((deIso(ate) - deIso(de)) / 864e5);

/** Os nomes ocupam a largura toda, sejam curtos ou longos. */
function Nomes({ nome }) {
  const ref = useRef(null), partes = doisNomes(nome);
  useEffect(() => { ref.current.style.setProperty('--letras', Math.max(5, ...partes.map((p) => p.length))); }, [nome]);
  return <h1 ref={ref}><span>{partes[0]}</span>{partes[1] && <span><em>e</em> {partes[1]}</span>}</h1>;
}

/** O site do casal. O painel usa esta mesma peça para mostrar como está ficando. */
export default function Site({ dados, presenca, dar }) {
  const { casamento: c, presentes, hoje, convite } = dados;
  const pendente = convite?.pessoas.some((p) => p.resposta === 'Pendente');
  const mapa = c.enderecoDoLocal || c.local;
  const faltam = c.data ? dias(hoje, c.data) : null;
  return (
    <div className="casamento">
      <header className="cartaz">
        <img src={c.foto ?? '/fotos/mesa-longa-1280.webp'} alt="" />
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
      {presentes.length > 0 && <section className="dar" id="presentes">
        <h2>Um presente <em>no mês que der</em></h2>
        <p className="dar-explica">{convite ? 'Escolha o presente e o mês. Nada é cobrado aqui: fica combinado, e você manda direto para o casal.' : 'Para escolher um presente, abra o link que o casal mandou para você.'}</p>
        <ul>{presentes.map((p) => <li key={p.id} data-acabou={p.livres < 1 ? '' : undefined}>
          <div><h3>{p.nome}</h3>{p.descricao && <p>{p.descricao}</p>}</div>
          <p className="dar-valor">{reais(p.valor)}{p.partes > 1 && <span>{p.livres < 1 ? 'todas as partes escolhidas' : `cada uma das ${p.partes} partes. ${p.livres === 1 ? 'Resta 1' : `Restam ${p.livres}`}`}</span>}</p>
          {p.livres < 1 ? <b>Já escolhido</b> : convite && dar && <button type="button" className="botao" onClick={() => dar(p)}>Dar este</button>}
        </li>)}</ul>
      </section>}
      <footer><p>Feito com <a className="elo" href="/">{marca.nome}</a></p></footer>
    </div>
  );
}
