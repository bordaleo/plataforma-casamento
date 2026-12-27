import { useDeferredValue, useMemo, useState } from 'react';
import { reais, situacao, taxaDoMes } from '../../lib/contas.js';
import { dia, emReais, mesDe } from '../../lib/frases.js';
import { Pt } from '../Marca.jsx';
import { Barras } from '../PodemosFechar.jsx';
import Regua from '../Regua.jsx';
import Curva from './Curva.jsx';
import { porAlto, rendimento } from './Inicio.jsx';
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
    <p role="status">{!sim ? 'Sem guardar mais nada, ' : ''}{sim ? 'No' : 'no'} dia vocês teriam uns <b>{porAlto(t.noDia)}</b>. {!s.orcado ? '' : t.furo ? `Mas em ${mesDe(d.hoje, t.furo.mes)} faltam ${reais(-t.furo.saldo)} para as parcelas.` : t.faltaNoDia ? `Faltariam uns ${reais(Math.ceil(t.faltaNoDia / 1000) * 1000)} para ${s.semPreco ? 'o que já tem preço' : 'a festa inteira'}.` : s.semPreco ? 'Dá para o que já tem preço.' : 'Dá para a festa inteira.'}</p>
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
        <p>{[s.rendeu > 0 && `${reais(s.rendeu)} vieram de rendimento`, presentes > 0 && `${reais(presentes)} de presentes`, s.pago > 0 && (s.semOrigem ? `${reais(s.pago)} já pagaram contas: ${reais(s.semOrigem)} a mais do que está anotado aqui. De onde veio` : `${reais(s.pago)} já pagaram contas, então no banco há ${reais(s.caixa)}`)].filter(Boolean).join('. ') || 'Cada depósito que vocês anotarem aparece aqui.'}{(s.rendeu > 0 || presentes > 0 || s.pago > 0) && (s.semOrigem ? '?' : '.')}</p>
        <div className="botoes"><button className="botao ouro" onClick={() => abrir({ tipo: 'aporte', valor: s.semOrigem })}>{s.semOrigem ? 'Anotar o que entrou' : 'Guardar dinheiro'}</button><button className="quieto" onClick={() => abrir({ tipo: 'saldo' })}>Conferir o saldo</button></div>
        {d.aportes.length > 0 && <><Curva d={d} s={vista} />{futuro && <Simular d={d} s={s} porMes={porMes} mudar={setMexido} fazer={(...x) => fazer(...x).then((ok) => { if (ok) setMexido(null); })} />}{!d.evento.data && <p className="miudo">Sem a data da festa, o caminho mostra os próximos 12 meses.</p>}</>}</header>
      <div className="cartoes"><NesteMes d={d} s={s} abrir={abrir} /><Onde d={d} s={s} abrir={abrir} /></div>
      {d.aportes.length > 0 && <section><h2 className="subtitulo">O que entrou e saiu</h2>
        <ul className="contas">{lista.map((a) => <li key={a.id}><button className="abrir" onClick={() => abrir({ tipo: 'ver-aporte', id: a.id })}><Folhinha data={a.data} /><span className="quem"><strong>{nomes[a.tipo ?? 'Guardado'](a)}</strong><span>{a.nota && a.tipo !== 'Inicial' ? (a.nota.toLowerCase() === 'saldo conferido' ? 'Saldo conferido' : a.nota) : a.data.slice(0, 4) === d.hoje.slice(0, 4) ? 'Anotado por vocês' : dia(a.data)}</span></span><b>{reais(a.valor)}</b><Icone nome="lapis" /></button></li>)}</ul>
        {d.aportes.length > 5 && <button className="quieto" onClick={() => setTudo(!tudo)}>{tudo ? 'Mostrar só os últimos' : `Ver os ${d.aportes.length}`}</button>}</section>}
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
      <header className="cabeca-da-tela no-vinho"><h1>{furo ? `${pior === furo ? 'Faltam' : 'Faltam até'} ${reais(-pior.saldo)}` : s.abertas.length ? `Falta pagar ${reais(s.comprometido)}` : 'Nada para pagar'}<Pt /></h1>
        <p>{furo ? `${so}, o dinheiro acaba em ${mesDe(d.hoje, furo.mes)}${pior === furo ? '' : `, e o mês mais apertado é ${mesDe(d.hoje, pior.mes)}`}.${passou ? '' : ` Dá tempo de mudar as parcelas${s.mesesDeCaixa ? ' ou o quanto guardam' : ''}.`}` : s.abertas.length ? `${so}, o dinheiro chega a tempo em todos os meses.` : 'As parcelas aparecem aqui quando vocês registram um contrato na festa.'}</p>
        <div className="botoes">{!s.abertas.length ? <button className="botao ouro" onClick={() => ir('festa')}>Registrar um contrato na festa</button> : furo && !d.evento.porMes && s.mesesDeCaixa > 0 && <button className="botao ouro" onClick={() => abrir({ tipo: 'plano' })}>Combinar quanto guardar</button>}<button className={s.abertas.length && !furo ? 'botao ouro' : 'quieto'} onClick={() => ir('fechar')}>Testar um contrato novo</button></div>
        {s.abertas.length > 0 && <div className="meses-do-caixa"><h2>Quanto sobra no banco em cada mês</h2><Barras linhas={linhas} inicio={inicio} furo={pior} festa={d.evento.data ? s.ateLa : null} /><p className="miudo">{guardando ? `Contando ${reais(s.plano)} por mês` : 'Contando só o que já está guardado'} e as parcelas já assinadas, sem o rendimento.{!d.evento.data && ' São 12 meses, porque ainda não há data.'}</p></div>}</header>
      {s.abertas.length > 0 && <section><h2 className="subtitulo">Para pagar</h2>
        <ul className="contas">{s.abertas.map((p) => <li key={p.id}><button className="abrir" onClick={() => abrir({ tipo: 'item', id: p.itemId })} aria-label={`Ver o contrato: ${p.item}`}><Folhinha data={p.vencimento} /><span className="quem"><strong>{p.item}</strong><span data-atrasada={p.vencimento < d.hoje ? '' : undefined}>{p.vencimento < d.hoje ? `Venceu em ${dia(p.vencimento)}` : `Parcela ${p.numero}, vence em ${dia(p.vencimento)}`}</span></span><b>{reais(p.valor)}</b></button><button className="botao" onClick={() => pagar(p.id, true)} aria-label={`Marcar como paga: ${p.item}, ${dia(p.vencimento)}`}>Já pagamos</button></li>)}</ul></section>}
      {pagas.length > 0 && <details className="pagas"><summary>Já pagas</summary><ul className="contas">{pagas.map((p) => <li key={p.id}><div><strong>{p.item}</strong><span>Paga em {dia(p.pagoEm)}</span></div><b>{reais(p.valor)}</b><button className="quieto" onClick={() => pagar(p.id, false)}>Desfazer</button></li>)}</ul></details>}
    </>
  );
}
