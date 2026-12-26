import { fluxo, reais } from '../../lib/contas.js';
import { dia } from '../../lib/frases.js';
import { Barras, nomeDoMes } from '../PodemosFechar.jsx';

export default function Dinheiro({ d, s, abrir, pagar }) {
  const inicio = new Date(d.hoje + 'T12:00:00');
  const linhas = fluxo(s.caixa, s.ritmo, s.mesesDeCaixa, s.outras), furo = linhas.find((l) => l.saldo < 0);
  const pagas = d.itens.flatMap((i) => i.parcelas.filter((p) => p.pagoEm).map((p) => ({ ...p, item: i.nome })));
  return (
    <>
      <header className="cabeca-da-tela"><h1>{furo ? <>Em {nomeDoMes(inicio, furo.mes, 'long')} faltam {reais(-furo.saldo)}</> : <>{reais(s.caixa)} <em>na mão.</em></>}</h1>
        <p>{furo ? 'Se continuarem guardando como nos últimos três meses. Dá tempo de mudar a parcela ou o ritmo.' : `${s.comprometido ? `Desse valor, ${reais(s.comprometido)} já têm dono em contratos. ${s.caixa >= s.comprometido ? `Livres de verdade: ${reais(s.caixa - s.comprometido)}.` : 'O resto ainda precisa ser guardado.'}` : 'Nenhum contrato em aberto: tudo isso está livre.'} Até hoje guardaram ${reais(s.guardado)} e pagaram ${reais(s.pago)}.`}</p>
        <button className="botao" onClick={() => abrir({ tipo: 'aporte' })}>Anotar dinheiro</button></header>
      <section className="meses-do-caixa" data-falta={furo ? '' : undefined}><h2>Quanto sobra em cada mês</h2><Barras linhas={linhas} inicio={inicio} furo={furo} /><p>{s.ritmo ? `Contando ${reais(s.ritmo)} por mês e as parcelas já assinadas.` : 'Por enquanto só com o que vocês já têm e as parcelas assinadas. Quando anotarem mais, a média do mês entra aqui.'}</p></section>
      <div className="colunas iguais">
        <section><header className="titulo"><h2>Entrou</h2></header>
          {d.aportes.length ? <ul className="contas">{d.aportes.map((a) => <li key={a.id}><button className="abrir" onClick={() => abrir({ tipo: 'ver-aporte', id: a.id })}><strong>{a.quem}</strong><span>{dia(a.data)}{a.nota && `, ${a.nota}`}</span></button><b>{reais(a.valor)}</b></li>)}</ul> : <p className="vazio">O primeiro valor já mostra a festa que cabe.</p>}</section>
        <section><header className="titulo"><h2>A pagar</h2></header>
          {s.abertas.length ? <ul className="contas">{s.abertas.map((p) => <li key={p.id}><div><strong>{p.item}</strong><span data-atrasada={p.vencimento < d.hoje ? '' : undefined}>{p.vencimento < d.hoje ? `Venceu em ${dia(p.vencimento)}` : dia(p.vencimento)}</span></div><b>{reais(p.valor)}</b><button className="quieto" onClick={() => pagar(p.id, true)} aria-label={`Marcar como paga: ${p.item}, ${dia(p.vencimento)}`}>Paguei</button></li>)}</ul> : <p className="vazio">Nenhuma parcela em aberto.</p>}
          {pagas.length > 0 && <details className="pagas"><summary>Já pagas</summary><ul className="contas">{pagas.map((p) => <li key={p.id}><div><strong>{p.item}</strong><span>Paga em {dia(p.pagoEm)}</span></div><b>{reais(p.valor)}</b><button className="quieto" onClick={() => pagar(p.id, false)}>Desfazer</button></li>)}</ul></details>}</section>
      </div>
    </>
  );
}
