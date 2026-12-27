import { useDeferredValue, useMemo, useState } from 'react';
import { reais, situacao, taxaDoMes } from '../../lib/contas.js';
import { dia, emReais, fraseDaFalta, mesDe } from '../../lib/frases.js';
import { quemFaz } from '../../lib/fornecedores.js';
import { andamento, formas, jurosDe, noQue, partesDaFesta, proximasParaVer, quandoVence, semParcelaAberta } from '../../lib/pagamento.js';
import { Pt, useVar } from '../Marca.jsx';
import { Barras } from '../PodemosFechar.jsx';
import Regua from '../Regua.jsx';
import Curva from './Curva.jsx';
import { porAlto, rendimento } from './Inicio.jsx';
import { Parcelas } from './Pagamento.jsx';
import { Folhinha, Icone, Trilha } from './pecas.jsx';

const percento = (n) => `${n.toLocaleString('pt-BR')}%`;

function Onde({ d, s, abrir }) {
  const e = d.evento, onde = e.ondeGuarda || 'no banco de vocês', a100 = taxaDoMes({ rende: 'Cdi' }, d.taxas);
  const texto = e.rende === 'NaoInformado' ? 'Digam onde o dinheiro está para ver quanto ele rende por mês.'
    : e.rende === 'NaoRende' ? `Está parado${e.ondeGuarda ? ` em “${e.ondeGuarda}”` : ''}.${a100 && s.caixa > 0 ? ` Para comparar: a 100% do CDI, esse valor renderia ${rendimento(Math.floor(s.caixa * a100))} por mês.` : ''}`
    : `Está em “${onde}”, ${e.rende === 'Poupanca' ? 'na poupança' : `a ${percento(e.porcentoDoCdi)} do CDI`}. ${s.rendePorMes == null ? 'A taxa de hoje ainda não chegou do Banco Central.' : !s.rendePorMes ? 'Começa a render quando houver dinheiro na conta.' : 'O valor já está sem imposto.'}`;
  return <section className="cartao no-vinho"><h2>{e.rende === 'NaoInformado' ? 'Onde está?' : s.rendePorMes ? <>Rende {rendimento(s.rendePorMes)} por mês<Pt /></> : 'Quanto rende'}</h2><p>{texto}</p>{d.taxas && s.rendePorMes > 0 && <p className="miudo">Estimativa com a taxa de {dia(d.taxas.em)}. O valor certo é o que aparece no banco.</p>}
    <button className="botao ouro" onClick={() => abrir({ tipo: 'plano' })}>{e.rende === 'NaoInformado' ? 'Contar onde está' : 'Mudar onde guardamos'}</button></section>;
}

/** Quanto entrou neste mês, contra o combinado. */
function NesteMes({ d, s, abrir }) {
  const p = d.evento.porMes, falta = p - s.doMes;
  return <section className="cartao"><h2>{reais(s.doMes)} neste mês<Pt /></h2>{p > 0 ? <><Trilha parte={Math.min(1, s.doMes / p)} /><p>{falta > 0 ? `Faltam ${reais(falta)} para os ${reais(p)} que vocês combinaram.` : `Cumpriram os ${reais(p)} combinados.`}</p></> : <p>Combinem um valor por mês e vejam aonde ele chega.</p>}
    <button className="botao" onClick={() => abrir(p ? { tipo: 'saldo' } : { tipo: 'plano' })}>{p ? 'Conferir com o banco' : 'Combinar um valor'}</button></section>;
}

/** "E se guardarmos mais?": a régua muda a curva na hora e só vale quando o casal combina. */
function Simular({ d, s, porMes, mudar, fazer }) {
  const e = d.evento, sim = useDeferredValue(porMes), t = useMemo(() => situacao(d, sim), [d, sim]), mexeu = porMes !== (e.porMes || s.plano), teto = Math.max(500000, Math.ceil(s.plano * 2.5 / 100000) * 100000, s.paraAFesta);
  const combinar = () => fazer('/guardar', { porMes: emReais(porMes), onde: e.ondeGuarda ?? '', rende: e.rende, porcento: emReais(Math.round(e.porcentoDoCdi * 100)) }, { recado: `Combinado: ${reais(porMes)} por mês.` });
  return <div className="simular"><Regua nome="Guardando por mês" valor={porMes / 100} min={0} max={teto / 100} passo={50} mostrar={(v) => reais(v * 100)} mudar={(v) => mudar(v * 100)} />
    <p role="status">{!sim ? 'Sem guardar mais nada, ' : ''}{sim ? 'No' : 'no'} dia vocês teriam uns <b>{porAlto(t.noDia)}</b>. {!s.orcado ? '' : t.pior ? `Mas ${fraseDaFalta(d.hoje, t)}.` : t.faltaNoDia ? `Faltariam uns ${reais(Math.ceil(t.faltaNoDia / 1000) * 1000)} para ${s.semPreco ? 'o que já tem preço' : 'a festa inteira'}.` : s.semPreco ? 'Dá para o que já tem preço.' : 'Dá para a festa inteira.'}</p>
    <div className="botoes">{mexeu && porMes > 0 && <button className="botao ouro" onClick={combinar}>Combinar este valor</button>}{mexeu ? <button className="quieto" onClick={() => mudar(e.porMes || s.plano)}>Voltar ao que era</button> : s.faltaNoDia > 0 && s.paraAFesta > 0 && <button className="quieto" onClick={() => mudar(s.paraAFesta)}>Ver quanto paga {s.semPreco ? 'o que já tem preço' : 'a festa inteira'}</button>}</div></div>;
}

/** O que já juntaram: aonde chega, quanto rende e de onde veio. */
export function Guardado({ d, s, abrir, fazer }) {
  const [tudo, setTudo] = useState(false), lista = tudo ? d.aportes : d.aportes.slice(0, 5), presentes = d.aportes.filter((a) => a.presente).reduce((t, a) => t + a.valor, 0);
  const [mexido, setMexido] = useState(null), porMes = mexido ?? (d.evento.porMes || s.plano), adiado = useDeferredValue(porMes), futuro = s.mesesDeCaixa > 0;
  const vista = useMemo(() => (mexido == null ? s : situacao(d, adiado)), [d, s, mexido, adiado]);
  const nomes = { Rendimento: () => 'Rendeu', Retirada: () => 'Saiu da conta', Inicial: () => 'Já tinham', Guardado: (a) => (a.presente ? `Presente: ${a.quem}` : a.quem) };
  return (
    <>
      <header className="cabeca-da-tela no-vinho"><h1>{reais(s.guardado)} guardados<Pt /></h1>
        <p>{[s.rendeu > 0 && `${reais(s.rendeu)} vieram de rendimento`, presentes > 0 && `${reais(presentes)} de presentes`, s.pagoDaqui > 0 && (s.semOrigem ? `${reais(s.pagoDaqui)} já pagaram contas: ${reais(s.semOrigem)} a mais do que está anotado aqui. De onde veio` : `${reais(s.pagoDaqui)} já pagaram contas, então no banco há ${reais(s.caixa)}`)].filter(Boolean).join('. ') || 'Cada depósito que vocês anotarem aparece aqui.'}{(s.rendeu > 0 || presentes > 0 || s.pagoDaqui > 0) && (s.semOrigem ? '?' : '.')}</p>
        <div className="botoes"><button className="botao ouro" onClick={() => abrir({ tipo: 'aporte', valor: s.semOrigem })}>{s.semOrigem ? 'Anotar o que entrou' : 'Guardar dinheiro'}</button><button className="quieto" onClick={() => abrir({ tipo: 'saldo' })}>Conferir o saldo</button></div>
        {d.aportes.length > 0 && <><Curva d={d} s={vista} />{futuro && <Simular d={d} s={s} porMes={porMes} mudar={setMexido} fazer={(...x) => fazer(...x).then((ok) => { if (ok) setMexido(null); })} />}{!d.evento.data && <p className="miudo">Sem a data da festa, o caminho mostra os próximos 12 meses.</p>}</>}</header>
      <div className="cartoes"><NesteMes d={d} s={s} abrir={abrir} /><Onde d={d} s={s} abrir={abrir} /></div>
      {d.aportes.length > 0 && <section><h2 className="subtitulo">O que entrou e saiu</h2>
        <ul className="contas">{lista.map((a) => <li key={a.id}><button className="abrir" onClick={() => abrir({ tipo: 'ver-aporte', id: a.id })}><Folhinha data={a.data} /><span className="quem"><strong>{nomes[a.tipo ?? 'Guardado'](a)}</strong><span>{a.nota && a.tipo !== 'Inicial' ? (a.nota.toLowerCase() === 'saldo conferido' ? 'Saldo conferido' : a.nota) : a.data.slice(0, 4) === d.hoje.slice(0, 4) ? 'Anotado por vocês' : dia(a.data)}</span></span><b>{reais(a.valor)}</b><Icone nome="lapis" /></button></li>)}</ul>
        {d.aportes.length > 5 && <button className="quieto" onClick={() => setTudo(!tudo)}>{tudo ? 'Mostrar só os últimos' : `Ver os ${d.aportes.length}`}</button>}</section>}
    </>
  );
}

const Parte = ({ id, valor, nome }) => <span ref={useVar('--peso', valor)} data-fatia={id}><b>{reais(valor)}</b><span>{nome}</span></span>;

/** Uma compra e as parcelas dela, que se marcam ali mesmo. */
function Compra({ d, i, abrir, marcar }) {
  const hoje = d.hoje, quem = quemFaz(d, i), a = andamento(i, hoje), juros = jurosDe(i.contratado, i.aVista);
  return <li className="compra" id={`c-${i.id}`} data-paga={a.proxima ? undefined : ''}>
    <header><div><h3>{i.nome}</h3><p>{a.quantas > 1 ? `${a.quantas} vezes` : 'De uma vez'}{i.forma ? ` ${noQue(i.forma)}` : ''}{juros?.aMais > 0 ? `, com ${reais(juros.aMais)} de juros` : ''}{quem ? `. ${quem.nome}` : ''}</p></div>
      <div className="compra-total"><b>{reais(i.contratado)}</b><span>{!a.proxima ? 'Tudo pago' : a.falta === i.contratado ? 'Nada pago ainda' : `Faltam ${reais(a.falta)}`}</span></div>
      <button className="quieto" onClick={() => abrir({ tipo: 'pagamento', id: i.id })} aria-label={`Mudar o pagamento de ${i.nome}`}><Icone nome="lapis" />Mudar</button></header>
    <Parcelas lista={i.parcelas} hoje={hoje} nome={i.nome} marcar={(p, n, sim) => marcar(p.id, sim)} />
  </li>;
}

/** O que já foi fechado, o que vence e se o dinheiro chega até lá. */
export function Pagar({ d, s, pagar, ir, abrir }) {
  // Nada muda de lugar depois do toque: a parcela marcada continua onde estava, já como paga, e o segundo toque não acerta a seguinte.
  const [marcadas, setMarcadas] = useState([]), marcar = (id, sim) => { if (sim) setMarcadas((l) => [...l, id]); return pagar(id, sim); }, lista = proximasParaVer(d, marcadas);
  const inicio = new Date(d.hoje + 'T12:00:00'), { linhas, furo, pior } = s, passou = d.evento.data && d.evento.data < d.hoje, [todas, setTodas] = useState(false);
  // Só fala em combinado quando existe um, e só quando ainda dá tempo de guardar.
  const guardando = !s.mesesDeCaixa || !s.plano ? null : d.evento.porMes ? `guardando os ${reais(s.plano)} por mês` : `no ritmo dos últimos três meses, de ${reais(s.plano)} por mês`;
  const maiuscula = (t) => t[0].toUpperCase() + t.slice(1), so = maiuscula(guardando ?? 'só com o que já está guardado');
  const fechados = d.itens.filter((i) => i.contratado != null), p = s.abertas[0], livre = semParcelaAberta(s), de = p && d.itens.find((i) => i.id === p.itemId);
  const [ordem] = useState(() => [...fechados].sort((a, b) => (andamento(a, d.hoje).proxima?.vencimento ?? '9999').localeCompare(andamento(b, d.hoje).proxima?.vencimento ?? '9999')).map((i) => i.id));
  const ordenados = [...fechados].sort((a, b) => ordem.indexOf(a.id) - ordem.indexOf(b.id));   // o que acabou de ser registrado vem na frente
  const registrar = <button className="botao ouro grande" onClick={() => abrir({ tipo: 'pagamento' })}><Icone nome="mais" />Registrar pagamento</button>;
  if (!fechados.length) return <header className="cabeca-da-tela no-vinho"><h1>O que vocês já fecharam?</h1><p>Anotem cada contrato ou compra: quanto foi, se foi no Pix ou em parcelas, e quando vence. O dinheiro de vocês se ajusta sozinho.</p><div className="botoes">{registrar}<button className="quieto" onClick={() => ir('fechar')}>Testar uma proposta antes</button></div></header>;
  return (
    <>
      <header className="cabeca-da-tela no-vinho"><h1>{!p ? livre.titulo : p.vencimento < d.hoje ? 'Tem parcela atrasada' : `A próxima parcela ${quandoVence(d.hoje, p.vencimento)}`}<Pt /></h1>
        <p>{p ? `${p.item}: ${reais(p.valor)}${de.forma ? ` ${noQue(de.forma)}` : ''}, no dia ${dia(p.vencimento)}.` : livre.texto}</p>
        <div className="botoes">{registrar}{p && !marcadas.length && <button className="quieto" onClick={() => marcar(p.id, true)}>Já pagamos esta</button>}</div>
        <div className="respostas do-dinheiro">{partesDaFesta(s).map((x) => <Parte key={x.id} {...x} />)}</div></header>
      {furo && <div className="faixa alerta"><p><strong>{maiuscula(fraseDaFalta(d.hoje, s))}.</strong> {so}, o dinheiro não chega{pior === furo ? '' : ` a partir de ${mesDe(d.hoje, furo.mes)}`}.{passou ? '' : ` Ainda dá para mudar as parcelas${s.mesesDeCaixa ? ' ou o quanto guardam' : ''}.`}</p>{s.mesesDeCaixa > 0 && <button className="botao" onClick={() => abrir({ tipo: 'plano' })}>Mudar o quanto guardamos</button>}</div>}
      {lista.length > 1 && <section><h2 className="subtitulo">As próximas a vencer</h2>
        <ul className="contas">{lista.slice(0, todas ? undefined : 3).map((x) => { const paga = !!x.pagoEm, i = d.itens.find((y) => y.id === x.itemId); return <li key={x.id}><button className="abrir" onClick={() => abrir({ tipo: 'pagamento', id: x.itemId })} aria-label={`Ver o pagamento de ${x.item}`}><Folhinha data={x.vencimento} /><span className="quem"><strong>{x.item}</strong><span data-atrasada={!paga && x.vencimento < d.hoje ? '' : undefined}>{i.parcelas.length > 1 ? `${x.numero}ª de ${i.parcelas.length}` : 'Parcela única'}{i.forma ? `, ${formas[i.forma].nome}` : ''}. {paga ? 'Anotada como paga' : maiuscula(quandoVence(d.hoje, x.vencimento))}</span></span><b>{reais(x.valor)}</b></button><button className="botao" aria-disabled={paga || undefined} onClick={() => paga || marcar(x.id, true)} aria-label={paga ? `${x.item}, ${dia(x.vencimento)}: paga` : `Marcar como paga: ${x.item}, ${dia(x.vencimento)}`}><Icone nome="certo" />{paga ? 'Paga' : 'Já pagamos'}</button></li>; })}</ul>
        {lista.length > 3 && <button className="quieto" onClick={() => setTodas(!todas)}>{todas ? 'Mostrar só as próximas' : `Ver as ${lista.length}`}</button>}</section>}
      <section><h2 className="subtitulo">Tudo o que vocês fecharam</h2><p className="como-funciona">Toquem em uma parcela para dizer que ela foi paga. Tocar de novo desfaz.</p>
        <ul className="compras">{ordenados.map((i) => <Compra key={i.id} d={d} i={i} abrir={abrir} marcar={marcar} />)}</ul></section>
      {s.abertas.length > 0 && <section className="cartao no-vinho meses-do-caixa"><h2>Quanto sobra no banco em cada mês</h2><Barras linhas={linhas} inicio={inicio} furo={pior} festa={d.evento.data ? s.ateLa : null} /><p className="miudo">{guardando ? `Contando ${reais(s.plano)} por mês` : 'Contando só o que já está guardado'} e as parcelas daqui, sem o rendimento.{!d.evento.data && ' São 12 meses, porque ainda não há data.'}</p><button className="botao ouro" onClick={() => ir('fechar')}>Testar uma proposta nova</button></section>}
    </>
  );
}
