import { reais } from '../../lib/contas.js';
import { dia, diaLongo, oQueCabe } from '../../lib/frases.js';
import { contagem, nomeDoMes, somaDosPresentes } from '../../lib/festa.js';
import Fila from './Fila.jsx';
import { Trilha } from './pecas.jsx';

function Proximo({ s, abrir }) {
  const p = s.festa.proximo;
  if (!s.festa.itens.length) return <><h2>Qual é a primeira coisa da festa?</h2><p>Pode ser o cartório, a música ou a comida da avó.</p><button className="botao claro" onClick={() => abrir({ tipo: 'item' })}>Pôr na festa</button></>;
  if (!p) return <><h2>O dinheiro já <em>cobre tudo.</em></h2><p>{s.comprometido > 0 && `Ainda faltam pagar ${reais(s.comprometido)} em parcelas. `}{s.festa.sobra ? `Ainda sobram ${reais(s.festa.sobra)}.` : 'A conta fechou certinho.'}</p><button className="botao claro" onClick={() => abrir({ tipo: 'aporte' })}>Anotar mais</button></>;
  const pessoa = p.item.nomes?.[p.cobertas];
  return (
    <>
      <h2>{pessoa ?? (p.cobertas ? `Mais um lugar` : p.item.nome)} <span>faltam {reais(p.falta)}</span></h2>
      <p>{pessoa ? `O próximo lugar em “${p.item.nome}” tem esse nome. É o número ${p.cobertas + 1}.` : p.cobertas ? `É o número ${p.cobertas + 1} em “${p.item.nome}”.` : 'É o que entra na festa assim que esse valor chegar.'}</p>
      <div className="avanco"><Trilha parte={s.festa.sobra / (s.festa.sobra + p.falta || 1)} /><p>Já tem {reais(s.festa.sobra)} de {reais(s.festa.sobra + p.falta)}</p></div>
      <button className="botao claro" onClick={() => abrir({ tipo: 'aporte' })}>Anotar dinheiro</button>
    </>
  );
}

export default function Hoje({ d, s, abrir, ir }) {
  const cabe = oQueCabe(s.festa), vence = s.abertas.slice(0, 3), gente = contagem(d.convites), presentes = somaDosPresentes(d.presentes).abertas;
  return (
    <>
      <div className="abre">
        <section className="retrato">
          <img src={d.evento.foto ?? '/fotos/mesa-longa-1280.webp'} alt="" />
          <div>
            <p>Se fosse hoje, a festa de {d.evento.nome.replace(/^casamento d[aeo]s? /i, '')} teria</p>
            <h1>{cabe ? <em>{cabe}.</em> : 'uma mesa esperando o primeiro valor.'}</h1>
          </div>
        </section>
        <section className="proximo"><Proximo s={s} abrir={abrir} /></section>
      </div>
      <section className="rumo">
        <div className="rumo-guardado"><p>Guardado</p><strong>{reais(s.guardado)}</strong><Trilha parte={s.percentual / 100} /><p>{d.evento.meta ? `${s.percentual}% de ${reais(d.evento.meta)}` : 'Sem meta ainda'}</p></div>
        <div><p>Para chegar lá</p>{s.meses == null ? <button className="elo" onClick={() => abrir({ tipo: 'ajustes' })}>Escolher a data</button> : s.falta === 0 ? <strong>Meta batida</strong> : <><strong>{reais(s.porMes)}</strong><p>{s.meses ? `por mês, por ${s.meses} ${s.meses === 1 ? 'mês' : 'meses'}` : 'e a data já chegou'}</p></>}</div>
        <div><p>Vocês têm guardado</p>{s.ritmo ? <><strong>{reais(s.ritmo)}</strong><p>por mês, na média dos últimos três</p></> : <p>A média aparece a partir do segundo dia em que vocês anotarem dinheiro.</p>}</div>
      </section>
      <div className="colunas">
        <section><header className="titulo"><h2>A festa, na ordem de vocês</h2><button className="elo" onClick={() => ir('festa')}>Mudar a ordem</button></header>
          {s.festa.itens.length ? <Fila festa={s.festa} abrir={(id) => abrir({ tipo: 'item', id })} /> : <p className="vazio">A lista começa com o que vocês não abrem mão.</p>}</section>
        <section><header className="titulo"><h2>O que vence</h2><button className="elo" onClick={() => ir('dinheiro')}>Ver tudo</button></header>
          {vence.length ? <ul className="contas">{vence.map((p) => <li key={p.id}><div><strong>{p.item}</strong><span>{p.vencimento < d.hoje ? `Venceu em ${dia(p.vencimento)}` : dia(p.vencimento)}</span></div><b>{reais(p.valor)}</b></li>)}</ul>
            : <p className="vazio">Nenhuma parcela em aberto.</p>}
          <header className="titulo segundo"><h2>Convidados</h2><button className="elo" onClick={() => ir('convidados')}>{gente.total ? 'Ver a lista' : 'Começar a lista'}</button></header>
          <p>{gente.total ? `${gente.vao} de ${gente.total} já disseram que vão. ${gente.faltam ? `${gente.faltam} ${gente.faltam === 1 ? 'ainda não respondeu' : 'ainda não responderam'}.` : 'Todo mundo respondeu.'}` : 'A ordem da lista decide quem ganha lugar primeiro.'}{presentes.length > 0 && ` Próximo presente: ${reais(presentes[0].valor)} em ${nomeDoMes(presentes[0].mes)}.`}</p>
          {d.evento.data && <p className="data">O dia é <strong>{diaLongo(d.evento.data)}</strong>.</p>}</section>
      </div>
    </>
  );
}
