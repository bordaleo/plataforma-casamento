import { useState } from 'react';
import { reais, taxaDoMes } from '../../lib/contas.js';
import { dia, mesDe } from '../../lib/frases.js';
import { Pt } from '../Marca.jsx';
import { Barras } from '../PodemosFechar.jsx';
import Curva from './Curva.jsx';
import { rendimento } from './Inicio.jsx';

const percento = (n) => `${n.toLocaleString('pt-BR')}%`;

function Onde({ d, s, abrir }) {
  const e = d.evento, onde = e.ondeGuarda || 'no banco de vocês', a100 = taxaDoMes({ rende: 'Cdi' }, d.taxas);
  const texto = e.rende === 'NaoInformado' ? 'Digam onde o dinheiro está para ver quanto ele rende por mês.'
    : e.rende === 'NaoRende' ? `Está parado${e.ondeGuarda ? ` em “${e.ondeGuarda}”` : ''}.${a100 && s.caixa > 0 ? ` Para comparar: a 100% do CDI, esse valor renderia ${rendimento(Math.floor(s.caixa * a100))} por mês.` : ''}`
    : `Está em “${onde}”, ${e.rende === 'Poupanca' ? 'na poupança' : `a ${percento(e.porcentoDoCdi)} do CDI`}. ${s.rendePorMes == null ? 'A taxa de hoje ainda não chegou do Banco Central.' : !s.rendePorMes ? 'Começa a render quando houver dinheiro na conta.' : `Rende ${rendimento(s.rendePorMes)} por mês, já sem imposto.`}`;
  return <section className="onde"><div><h2>{e.rende === 'NaoInformado' ? 'Onde está?' : s.rendePorMes ? <>{rendimento(s.rendePorMes).replace(/^./, (l) => l.toUpperCase())} por mês<Pt /></> : 'Quanto rende'}</h2><p>{texto}</p>{d.taxas && s.rendePorMes > 0 && <p className="miudo">Estimativa com a taxa de {dia(d.taxas.em)}. O valor certo é o que aparece no banco.</p>}</div>
    <button className="quieto" onClick={() => abrir({ tipo: 'plano' })}>{e.rende === 'NaoInformado' ? 'Contar' : 'Mudar'}</button></section>;
}

/** O que já juntaram: de onde veio, quanto rende e aonde chega. */
export function Guardado({ d, s, abrir }) {
  const [tudo, setTudo] = useState(false), lista = tudo ? d.aportes : d.aportes.slice(0, 5), presentes = d.aportes.filter((a) => a.presente).reduce((t, a) => t + a.valor, 0);
  const nomes = { Rendimento: () => 'Rendeu', Retirada: () => 'Saiu da conta', Inicial: () => 'Já tinham', Guardado: (a) => (a.presente ? `Presente: ${a.quem}` : a.quem) };
  return (
    <>
      <header className="cabeca-da-tela"><h1>{reais(s.guardado)} guardados<Pt /></h1>
        <p>{[s.rendeu > 0 && `${reais(s.rendeu)} vieram de rendimento`, presentes > 0 && `${reais(presentes)} de presentes`, s.pago > 0 && (s.semOrigem ? `${reais(s.pago)} já pagaram contas: ${reais(s.semOrigem)} a mais do que está anotado aqui. De onde veio` : `${reais(s.pago)} já pagaram contas, então no banco há ${reais(s.caixa)}`)].filter(Boolean).join('. ') || 'Cada depósito que vocês anotarem aparece aqui.'}{(s.rendeu > 0 || presentes > 0 || s.pago > 0) && (s.semOrigem ? '?' : '.')}</p>
        <div className="botoes"><button className="botao" onClick={() => abrir({ tipo: 'aporte', valor: s.semOrigem })}>{s.semOrigem ? 'Anotar o que entrou' : 'Guardar dinheiro'}</button><button className="quieto" onClick={() => abrir({ tipo: 'saldo' })}>Conferir o saldo</button></div></header>
      {d.aportes.length > 0 && <Curva d={d} s={s} />}{d.aportes.length > 0 && !d.evento.data && <p className="miudo">Sem a data da festa, o caminho mostra os próximos 12 meses.</p>}
      <Onde d={d} s={s} abrir={abrir} />
      {d.aportes.length > 0 && <section><h2 className="subtitulo">O que entrou e saiu</h2>
        <ul className="contas">{lista.map((a) => <li key={a.id}><button className="abrir" onClick={() => abrir({ tipo: 'ver-aporte', id: a.id })}><strong>{nomes[a.tipo ?? 'Guardado'](a)}</strong><span>{dia(a.data)}{a.nota && a.tipo !== 'Inicial' && `, ${a.nota.toLowerCase() === 'saldo conferido' ? 'saldo conferido' : a.nota}`}</span></button><b>{reais(a.valor)}</b></li>)}</ul>
        {d.aportes.length > 5 && <button className="elo" onClick={() => setTudo(!tudo)}>{tudo ? 'Mostrar só os últimos' : `Ver os ${d.aportes.length}`}</button>}</section>}
    </>
  );
}

/** As parcelas e se o dinheiro chega até elas. */
export function Pagar({ d, s, pagar, ir, abrir }) {
  const inicio = new Date(d.hoje + 'T12:00:00'), { linhas, furo, pior } = s, passou = d.evento.data && d.evento.data < d.hoje;
  // Só fala em combinado quando existe um, e só quando ainda dá tempo de guardar.
  const guardando = !s.mesesDeCaixa || !s.plano ? null : d.evento.porMes ? `guardando os ${reais(s.plano)} por mês` : `no ritmo dos últimos três meses, de ${reais(s.plano)} por mês`;
  const maiuscula = (t) => t[0].toUpperCase() + t.slice(1), so = maiuscula(guardando ?? 'só com o que já está guardado');
  const pagas = d.itens.flatMap((i) => i.parcelas.filter((p) => p.pagoEm).map((p) => ({ ...p, item: i.nome })));
  return (
    <>
      <header className="cabeca-da-tela"><h1>{furo ? `${pior === furo ? 'Faltam' : 'Faltam até'} ${reais(-pior.saldo)}` : s.abertas.length ? `Falta pagar ${reais(s.comprometido)}` : 'Nada para pagar'}<Pt /></h1>
        <p>{furo ? `${so}, o dinheiro acaba em ${mesDe(d.hoje, furo.mes)}${pior === furo ? '' : `, e o mês mais apertado é ${mesDe(d.hoje, pior.mes)}`}.${passou ? '' : ` Dá tempo de mudar as parcelas${s.mesesDeCaixa ? ' ou o quanto guardam' : ''}.`}` : s.abertas.length ? `${so}, o dinheiro chega a tempo em todos os meses.` : 'As parcelas aparecem aqui quando vocês registram um contrato na festa.'}</p>
        {!s.abertas.length ? <button className="botao" onClick={() => ir('festa')}>Ir para a festa</button> : furo && !d.evento.porMes && s.mesesDeCaixa > 0 && <button className="botao" onClick={() => abrir({ tipo: 'plano' })}>Combinar quanto guardar</button>}</header>
      {s.abertas.length > 0 && <>
        <ul className="contas">{s.abertas.map((p) => <li key={p.id}><div><strong>{p.item}</strong><span data-atrasada={p.vencimento < d.hoje ? '' : undefined}>{p.vencimento < d.hoje ? `Venceu em ${dia(p.vencimento)}` : dia(p.vencimento)}</span></div><b>{reais(p.valor)}</b><button className="quieto" onClick={() => pagar(p.id, true)} aria-label={`Marcar como paga: ${p.item}, ${dia(p.vencimento)}`}>Pagamos</button></li>)}</ul>
        <section className="meses-do-caixa"><h2 className="subtitulo">Quanto sobra no banco em cada mês</h2><Barras linhas={linhas} inicio={inicio} furo={pior} /><p className="miudo">{guardando ? `Contando ${reais(s.plano)} por mês` : 'Contando só o que já está guardado'} e as parcelas já assinadas, sem o rendimento.{!d.evento.data && ' São 12 meses, porque ainda não há data.'}</p></section></>}
      {pagas.length > 0 && <details className="pagas"><summary>Já pagas</summary><ul className="contas">{pagas.map((p) => <li key={p.id}><div><strong>{p.item}</strong><span>Paga em {dia(p.pagoEm)}</span></div><b>{reais(p.valor)}</b><button className="quieto" onClick={() => pagar(p.id, false)}>Desfazer</button></li>)}</ul></details>}
    </>
  );
}
