import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { reais, situacao, taxaDoMes } from '../../lib/contas.js';
import { dia, emReais, fraseDaFalta, mesDe } from '../../lib/frases.js';
import { quemFaz } from '../../lib/fornecedores.js';
import { andamento, formas, jurosDe, noQue, partesDaFesta, proximasParaVer, quandoVence, semParcelaAberta } from '../../lib/pagamento.js';
import { Pt } from '../Marca.jsx';
import { Barras } from '../PodemosFechar.jsx';
import Regua from '../Regua.jsx';
import Curva from './Curva.jsx';
import { porAlto, rendimento } from './Inicio.jsx';
import { Parcelas } from './Pagamento.jsx';
import { Folhinha, Icone, Trilha, useFoco } from './pecas.jsx';

const percento = (n) => `${n.toLocaleString('pt-BR')}%`;

/** O combinado do mês e onde o dinheiro está, uma linha para cada. */
function Combinado({ d, s, abrir }) {
  const e = d.evento, p = e.porMes, falta = p - s.doMes, a100 = taxaDoMes({ rende: 'Cdi' }, d.taxas), plano = () => abrir({ tipo: 'plano' });
  const onde = e.rende === 'NaoInformado' ? 'Digam onde ele está, e a gente mostra quanto rende por mês.'
    : e.rende === 'NaoRende' ? `Está parado${e.ondeGuarda ? ` em “${e.ondeGuarda}”` : ''}.${a100 && s.caixa > 0 ? ` A 100% do CDI, renderia ${rendimento(Math.floor(s.caixa * a100))} por mês.` : ''}`
    : `Está ${e.ondeGuarda ? `em “${e.ondeGuarda}”` : 'no banco de vocês'}, ${e.rende === 'Poupanca' ? 'na poupança' : `a ${percento(e.porcentoDoCdi)} do CDI`}. ${s.rendePorMes == null ? 'A taxa de hoje ainda não chegou do Banco Central.' : !s.rendePorMes ? 'Começa a render quando houver dinheiro na conta.' : `Estimativa já sem imposto${d.taxas ? `, com a taxa de ${dia(d.taxas.em)}` : ''}. Vale o que aparece no banco.`}`;
  return <ul className="linhas-do-combinado">
    <li><div><h2>{!p ? 'Quanto por mês?' : s.doMes ? `Neste mês, guardaram ${reais(s.doMes)}` : 'Neste mês, ainda nada'}</h2>{p ? <><Trilha parte={Math.max(0, Math.min(1, s.doMes / p))} /><p>O combinado é {reais(p)}. {falta > 0 ? `Faltam ${reais(falta)}.` : 'Está cumprido.'}</p></> : <p>Combinem um valor e vejam aonde ele chega.</p>}</div><button className="quieto" onClick={plano}>{p ? 'Mudar o combinado' : 'Combinar um valor'}</button></li>
    <li><div><h2>{e.rende === 'NaoInformado' ? 'Onde está o dinheiro?' : s.rendePorMes ? `Rende ${rendimento(s.rendePorMes)} por mês` : 'Quanto rende'}</h2><p>{onde}</p></div><button className="quieto" onClick={plano}>{e.rende === 'NaoInformado' ? 'Contar onde está' : 'Mudar onde guardamos'}</button></li></ul>;
}

/** "E se guardarmos mais?": a régua muda a curva na hora e só vale quando o casal combina. */
function Simular({ d, s, porMes, mudar, fazer }) {
  const e = d.evento, sim = useDeferredValue(porMes), t = useMemo(() => situacao(d, sim), [d, sim]), mexeu = porMes !== (e.porMes || s.plano), teto = Math.max(500000, Math.ceil(s.plano * 2.5 / 100000) * 100000, s.paraAFesta);
  const combinar = () => fazer('/guardar', { porMes: emReais(porMes) }, { recado: `Combinado: ${reais(porMes)} por mês.` });
  const vai = !s.orcado ? null : t.pior ? 'Ainda não' : !t.faltaNoDia ? 'Vai' : t.faltaNoDia <= t.noDia / 3 ? 'Quase' : 'Ainda não';
  return <div className="simular">{vai && <><h2>Vai dar para {s.semPreco ? 'o que já tem preço' : 'a festa inteira'}? <b>{vai}<Pt /></b></h2>{!t.pior && <Trilha parte={t.faltaNoDia ? t.noDia / (t.noDia + t.faltaNoDia) : 1} />}</>}<p role="status">{sim ? `Guardando ${reais(sim)} por mês, no dia` : 'Sem guardar mais nada, no dia'} vocês teriam uns <b>{porAlto(t.noBancoNoDia)}</b>{t.pagoDaqui > 0 && t.orcado > t.pago ? ' para pagar o que falta' : ''}. {!s.orcado ? '' : t.pior ? `Mas ${fraseDaFalta(d.hoje, t)}.` : t.faltaNoDia ? `Faltariam uns ${reais(Math.ceil(t.faltaNoDia / 1000) * 1000)} para ${s.semPreco ? 'o que já tem preço' : 'a festa inteira'}.` : s.semPreco ? 'Dá para o que já tem preço.' : 'Dá para a festa inteira.'}</p>
    <details><summary>E se guardarmos mais?</summary><div><Regua nome="Guardando por mês" valor={porMes / 100} min={0} max={teto / 100} passo={50} mostrar={(v) => reais(v * 100)} mudar={(v) => mudar(v * 100)} />
    <div className="botoes">{mexeu && porMes > 0 && <button className="botao ouro" onClick={combinar}>Combinar este valor</button>}{mexeu ? <button className="quieto" onClick={() => mudar(e.porMes || s.plano)}>Voltar ao que era</button> : s.faltaNoDia > 0 && s.paraAFesta > 0 && <button className="quieto" onClick={() => mudar(s.paraAFesta)}>Ver quanto paga {s.semPreco ? 'o que já tem preço' : 'a festa inteira'}</button>}</div></div></details></div>;
}

/** O que já juntaram: aonde chega, quanto rende e de onde veio. */
export function Guardado({ d, s, abrir, fazer }) {
  const [tudo, setTudo] = useState(false), lista = tudo ? d.aportes : d.aportes.slice(0, 4), presentes = d.aportes.filter((a) => a.presente).reduce((t, a) => t + a.valor, 0);
  const [mexido, setMexido] = useState(null), porMes = mexido ?? (d.evento.porMes || s.plano), adiado = useDeferredValue(porMes), futuro = s.mesesDeCaixa > 0;
  const vista = useMemo(() => (mexido == null ? s : situacao(d, adiado)), [d, s, mexido, adiado]);
  const nomes = { Rendimento: () => 'Rendeu', Retirada: () => 'Saiu da conta', Inicial: () => 'Já tinham', Guardado: (a) => (a.presente ? `Presente: ${a.quem}` : a.quem) };
  return (
    <>
      <header className="cabeca-da-tela no-vinho"><h1>{s.semOrigem ? `${reais(s.guardado)} guardados` : `Vocês têm ${reais(s.caixa)}`}<Pt /></h1>
        <p>{[s.pagoDaqui > 0 && (s.semOrigem ? `${reais(s.pagoDaqui)} já pagaram contas: ${reais(s.semOrigem)} a mais do que está anotado aqui. De onde veio` : `Guardaram ${reais(s.guardado)} e já pagaram ${reais(s.pagoDaqui)} em contas`), !s.semOrigem && s.rendeu > 0 && `${reais(s.rendeu)} vieram de rendimento${presentes > 0 ? ` e ${reais(presentes)}, de presentes` : ''}`, !s.semOrigem && !s.rendeu && presentes > 0 && `${reais(presentes)} vieram de presentes`].filter(Boolean).join('. ') || 'Cada depósito que vocês anotarem aparece aqui.'}{(s.rendeu > 0 || presentes > 0 || s.pagoDaqui > 0) && (s.semOrigem ? '?' : '.')}</p>
        <div className="botoes"><button className="botao ouro" onClick={() => abrir({ tipo: 'aporte', valor: s.semOrigem })}>{s.semOrigem ? 'Anotar o que entrou' : 'Guardar dinheiro'}</button><button className="quieto" onClick={() => abrir({ tipo: 'saldo' })}>Conferir o saldo</button></div>
        {d.aportes.length > 0 && <>{futuro && <Simular d={d} s={s} porMes={porMes} mudar={setMexido} fazer={(...x) => fazer(...x).then((ok) => { if (ok) setMexido(null); })} />}<details className="ver-o-caminho" open={!futuro}><summary>Ver mês a mês</summary><Curva d={d} s={vista} /></details>{!d.evento.data && <p className="miudo">Sem a data da festa, o caminho mostra os próximos 12 meses.</p>}</>}</header>
      <Combinado d={d} s={s} abrir={abrir} />
      {d.aportes.length > 0 && <section><h2 className="subtitulo">O que entrou e saiu</h2>
        <ul className="contas">{lista.map((a) => <li key={a.id}><button className="abrir" onClick={() => abrir({ tipo: 'ver-aporte', id: a.id })}><Folhinha data={a.data} /><span className="quem"><strong>{nomes[a.tipo ?? 'Guardado'](a)}</strong><span>{a.nota && a.tipo !== 'Inicial' ? (a.nota.toLowerCase() === 'saldo conferido' ? 'Saldo conferido' : a.nota) : a.data.slice(0, 4) === d.hoje.slice(0, 4) ? 'Anotado por vocês' : dia(a.data)}</span></span><b>{reais(a.valor)}</b><Icone nome="lapis" /></button></li>)}</ul>
        {d.aportes.length > 4 && <button className="quieto" onClick={() => setTudo(!tudo)}>{tudo ? 'Mostrar só os últimos' : `Ver os ${d.aportes.length}`}</button>}</section>}
    </>
  );
}

/** Uma compra e as parcelas dela, que se marcam ali mesmo. */
function Compra({ d, i, abrir, marcar }) {
  const hoje = d.hoje, quem = quemFaz(d, i), a = andamento(i, hoje), juros = jurosDe(i.contratado, i.aVista);
  return <li className="compra" id={`c-${i.id}`} data-paga={a.proxima ? undefined : ''}><details>
    <summary><h3>{i.nome}</h3><span>{!a.proxima ? <b className="tudo-pago"><Icone nome="certo" />Pago</b> : a.falta === i.contratado ? <>Nada pago de <b>{reais(i.contratado)}</b></> : <>Faltam <b>{reais(a.falta)}</b> de {reais(i.contratado)}</>}</span>{a.quantas > 1 && <Trilha parte={a.pagas / a.quantas} />}</summary>
    <div className="compra-dentro"><p>{a.quantas > 1 ? `${a.quantas} vezes` : 'De uma vez'}{i.forma ? ` ${noQue(i.forma)}` : ''}{juros?.aMais > 0 ? `, com ${reais(juros.aMais)} de juros` : ''}{quem ? `. ${quem.nome}` : ''}. Toquem em uma parcela para dizer que foi paga. Tocar de novo desfaz.</p>
    <Parcelas lista={i.parcelas} hoje={hoje} nome={i.nome} marcar={(p, n, sim) => marcar(p.id, sim)} />
    <button className="quieto" onClick={() => abrir({ tipo: 'pagamento', id: i.id })} aria-label={`Mudar o pagamento de ${i.nome}`}><Icone nome="lapis" />Mudar o pagamento</button></div></details>
  </li>;
}

/** O que já foi fechado, o que vence e se o dinheiro chega até lá. */
export function Pagar({ d, s, pagar, ir, abrir }) {
  const topo = useRef(null); useFoco(topo, 'h1');
  // Nada muda de lugar depois do toque: a parcela marcada continua onde estava, já como paga, e o segundo toque não acerta a seguinte.
  const [marcadas, setMarcadas] = useState([]), marcou = d.itens.some((i) => i.parcelas.some((x) => x.pagoEm && marcadas.includes(x.id))), marcar = (id, sim) => { if (sim) setMarcadas((l) => [...l, id]); return pagar(id, sim); }, lista = proximasParaVer(d, marcadas);
  const inicio = new Date(d.hoje + 'T12:00:00'), { linhas, furo, pior } = s, passou = d.evento.data && d.evento.data < d.hoje, [todas, setTodas] = useState(false);
  // Só fala em combinado quando existe um, e só quando ainda dá tempo de guardar.
  const guardando = !s.mesesDeCaixa || !s.plano ? null : d.evento.porMes ? `guardando os ${reais(s.plano)} por mês` : `no ritmo dos últimos três meses, de ${reais(s.plano)} por mês`;
  const fora = partesDaFesta(s).find((x) => x.id === 'Fora'), maiuscula = (t) => t[0].toUpperCase() + t.slice(1), so = maiuscula(guardando ?? 'só com o que já está guardado');
  const fechados = d.itens.filter((i) => i.contratado != null), p = s.abertas[0], livre = semParcelaAberta(s), de = p && d.itens.find((i) => i.id === p.itemId);
  const [ordem] = useState(() => [...fechados].sort((a, b) => (andamento(a, d.hoje).proxima?.vencimento ?? '9999').localeCompare(andamento(b, d.hoje).proxima?.vencimento ?? '9999')).map((i) => i.id));
  const ordenados = [...fechados].sort((a, b) => ordem.indexOf(a.id) - ordem.indexOf(b.id));   // o que acabou de ser registrado vem na frente
  const jaPagamos = p && !marcou, registrar = <button className={jaPagamos ? 'quieto' : 'botao ouro grande'} onClick={() => abrir({ tipo: 'pagamento' })}><Icone nome="mais" />Registrar pagamento</button>;
  if (!fechados.length) return <header className="cabeca-da-tela no-vinho"><h1>O que vocês já fecharam?</h1><p>Anotem cada contrato ou compra: quanto foi, se foi no Pix ou em parcelas, e quando vence. O dinheiro de vocês se ajusta sozinho.</p><div className="botoes">{registrar}<button className="quieto" onClick={() => ir('fechar')}>Testar uma proposta antes</button></div></header>;
  return (
    <>
      <header className="cabeca-da-tela no-vinho" ref={topo}><h1>{!p ? livre.titulo : p.vencimento < d.hoje ? 'Tem parcela atrasada' : `A próxima parcela ${quandoVence(d.hoje, p.vencimento)}`}<Pt /></h1>
        <p>{p ? `${p.item}: ${reais(p.valor)}${de.forma ? ` ${noQue(de.forma)}` : ''}, no dia ${dia(p.vencimento)}.` : livre.texto}</p>
        <div className="botoes">{jaPagamos && <button className="botao ouro grande" onClick={() => marcar(p.id, true)}><Icone nome="certo" />Já pagamos: {p.item}, {reais(p.valor)}</button>}{registrar}</div>
        {s.pago + s.comprometido > 0 && <div className="quanto-pagamos"><Trilha parte={s.pago / (s.pago + s.comprometido)} /><p>{reais(s.pago)} pagos de {reais(s.pago + s.comprometido)} fechados.{fora && ` Mais ${reais(fora.valor)} ${fora.nome}.`}</p></div>}</header>
      {furo && <div className="faixa alerta"><p><strong>{maiuscula(fraseDaFalta(d.hoje, s))}.</strong> {so}, o dinheiro não chega{pior === furo ? '' : ` a partir de ${mesDe(d.hoje, furo.mes)}`}.{passou ? '' : ` Ainda dá para mudar as parcelas${s.mesesDeCaixa ? ' ou o quanto guardam' : ''}.`}</p>{s.mesesDeCaixa > 0 && <button className="botao" onClick={() => abrir({ tipo: 'plano' })}>Mudar o quanto guardamos</button>}</div>}
      {lista.length > 1 && <section><h2 className="subtitulo">As próximas a vencer</h2>
        <ul className="contas">{lista.slice(0, todas ? undefined : 3).map((x) => { const paga = !!x.pagoEm, i = d.itens.find((y) => y.id === x.itemId); return <li key={x.id}><button className="abrir" onClick={() => abrir({ tipo: 'pagamento', id: x.itemId })} aria-label={`Ver o pagamento de ${x.item}`}><Folhinha data={x.vencimento} /><span className="quem"><strong>{x.item}</strong><span data-atrasada={!paga && x.vencimento < d.hoje ? '' : undefined}>{i.parcelas.length > 1 ? `${x.numero}ª de ${i.parcelas.length}` : 'Parcela única'}{i.forma ? `, ${formas[i.forma].nome}` : ''}. {paga ? 'Anotada como paga' : maiuscula(quandoVence(d.hoje, x.vencimento))}</span></span><b>{reais(x.valor)}</b></button><button className="botao" aria-disabled={paga || undefined} onClick={() => paga || marcar(x.id, true)} aria-label={paga ? `${x.item}, ${dia(x.vencimento)}: paga` : `Marcar como paga: ${x.item}, ${dia(x.vencimento)}`}><Icone nome="certo" />{paga ? 'Paga' : 'Já pagamos'}</button></li>; })}</ul>
        {lista.length > 3 && <button className="quieto" onClick={() => setTodas(!todas)}>{todas ? 'Mostrar só as próximas' : `Ver as ${lista.length}`}</button>}</section>}
      <section><h2 className="subtitulo">Tudo o que vocês fecharam</h2>
        <ul className="compras">{ordenados.map((i) => <Compra key={i.id} d={d} i={i} abrir={abrir} marcar={marcar} />)}</ul></section>
      {s.abertas.length > 0 && <details className="recolhido meses-do-caixa"><summary>Quanto sobra no banco em cada mês</summary><Barras linhas={linhas} inicio={inicio} furo={pior} festa={d.evento.data ? s.ateLa : null} /><p className="miudo">{guardando ? `Contando ${reais(s.plano)} por mês` : 'Contando só o que já está guardado'} e as parcelas daqui, sem o rendimento.{!d.evento.data && ' São 12 meses, porque ainda não há data.'}</p><button className="quieto" onClick={() => ir('fechar')}>Testar uma proposta nova</button></details>}
    </>
  );
}
