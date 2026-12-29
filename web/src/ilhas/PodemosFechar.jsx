import { useEffect, useRef, useState } from 'react';
import { maiorQueCabe, podemosFechar, reais } from '../lib/contas.js';
import { casal, itens, parcelasDoCartorio, ritmo } from '../lib/exemplo.js';
import { useCasalDoSite } from '../lib/casal-do-site.js';
import { dizerSaida, outroJeito } from '../lib/duas-contas.js';
import Degrau from './Degrau.jsx';

const jantar = itens.find((i) => i.id === 'jantar').valor;
const inicial = { guardado: casal.guardado, porMes: ritmo, meses: 13, total: jantar, entrada: jantar / 2, vezes: 3 };
export const nomeDoMes = (inicio, n, tipo) => new Date(inicio.getFullYear(), inicio.getMonth() + n, 1).toLocaleDateString('pt-BR', { month: tipo }).replace('.', '');

export function Barras({ linhas, inicio, furo, festa = null }) {
  const ref = useRef(null);
  const alto = Math.max(0, ...linhas.map((l) => l.saldo)), baixo = Math.max(0, ...linhas.map((l) => -l.saldo));
  useEffect(() => {
    ref.current.style.setProperty('--zero', baixo / (alto + baixo || 1));
    ref.current.querySelectorAll('b').forEach((b, i) => { const v = linhas[i].saldo; b.style.setProperty('--altura', v < 0 ? -v / baixo : v / (alto || 1)); });
  }, [linhas, alto, baixo]);
  const ultimo = linhas.length - 1, onde = furo ? linhas.indexOf(furo) : -9;
  const aVista = (n) => n === onde || ((n === 0 || n === ultimo) && Math.abs(n - onde) > 3);
  // Com muitos meses, só alguns levam nome; o primeiro e cada janeiro dizem o ano, e o mês da festa sempre aparece.
  const passo = Math.max(1, Math.ceil(linhas.length / 8)), rotulo = (l, n) => { if (l.mes === festa) return 'festa'; if (!inicio || n % passo || (festa != null && Math.abs(l.mes - festa) < passo)) return ''; const quando = new Date(inicio.getFullYear(), inicio.getMonth() + l.mes, 1), antes = new Date(inicio.getFullYear(), inicio.getMonth() + l.mes - passo, 1); return nomeDoMes(inicio, l.mes, 'short') + (n && quando.getFullYear() !== antes.getFullYear() ? ` ${String(quando.getFullYear()).slice(2)}` : ''); };
  return (
    <ol className="barras" ref={ref} aria-label="Quanto sobra em cada mês">
      {linhas.map((l, n) => (
        <li key={l.mes} data-perto={n === 0 && onde > 0 && onde < 6 ? '' : undefined} data-festa={l.mes === festa ? '' : undefined} data-falta={l.saldo < 0 ? '' : undefined} data-furo={n === onde ? '' : undefined} data-valor={aVista(n) ? '' : undefined}>
          <span className="so-leitor">{inicio && nomeDoMes(inicio, l.mes, 'long')}: {l.saldo < 0 ? 'faltam' : 'sobram'} {reais(Math.abs(l.saldo))}</span>
          <small aria-hidden="true">{reais(l.saldo)}</small><div className="area"><b></b></div><i aria-hidden="true">{rotulo(l, n)}</i>
        </li>
      ))}
    </ol>
  );
}

/** Na resposta, os centavos só atrapalham: o que falta sobe e o que sobra desce para o real inteiro. */
const inteiro = (v, para = Math.floor) => reais(v < 100 ? v : para(v / 100) * 100);

/** No site usa um exemplo; no painel recebe os números do casal e os contratos que já existem. */
export default function PodemosFechar({ base, outras = parcelasDoCartorio, noPainel = false, combinado = true, semData = false, nome, fechou, combinar }) {
  // Só fica guardado aqui o que a pessoa mexeu; o resto acompanha a conta, que a outra pessoa pode mudar.
  const [mexido, setMexido] = useState({}), site = useCasalDoSite(), d = { ...inicial, ...(noPainel ? base : site.valores), ...mexido };
  d.entrada = Math.min(d.entrada, d.total);
  const [inicio, setInicio] = useState(null), [copiou, setCopiou] = useState(false);
  useEffect(() => setInicio(new Date()), []);
  const mudar = (campo) => (v) => { setCopiou(false); if (!noPainel && campo in site.valores) site.mudar({ [campo]: v }); else setMexido((x) => ({ ...x, [campo]: v })); };
  const r = podemosFechar({ ...d, outras }), mes = (l) => { const ano = new Date(inicio.getFullYear(), inicio.getMonth() + l.mes, 1).getFullYear(); return nomeDoMes(inicio, l.mes, 'long') + (ano === inicio.getFullYear() ? '' : ` de ${ano}`); };
  // A página vem pronta do servidor, que não sabe que dia é para quem lê: até ela abrir, diz daqui a quantos meses.
  const em = (l) => (inicio ? `Em ${mes(l)}` : l.mes ? `Daqui a ${l.mes} ${l.mes === 1 ? 'mês' : 'meses'}` : 'Já neste mês');
  const aVista = d.entrada >= d.total;
  const frase = aVista ? `Fechamos em ${reais(d.total)}, à vista.` : `Fechamos em ${reais(d.total)}, com ${d.entrada ? `${reais(d.entrada)} de entrada e o resto` : 'o valor'} em ${d.vezes} ${d.vezes === 1 ? 'vez' : 'vezes'}.`;
  // Guardar o dobro do que já guardam não é um ajuste: aí o caminho é um contrato menor.
  const saidas = r.saidas.filter((s) => s.tipo !== 'porMes' || s.valor <= Math.max(d.porMes * 2, 200000)), jeito = r.furo && !saidas.length ? outroJeito({ ...d, outras }) : null, cabe = r.furo && !saidas.length && !jeito ? maiorQueCabe({ ...d, outras }) : null;
  const depois = !semData && r.depois.length ? `${r.depois.length === 1 ? 'Uma parcela vence' : `${r.depois.length} parcelas vencem`} depois da festa. A conta só considera o que vocês guardarem até o dia.` : '';
  // No painel, a conta pode estar usando números que ainda não são os do casal. Quem fecha precisa saber.
  const outroRitmo = noPainel && d.meses > 0 && d.porMes !== base.porMes, outroGuardado = noPainel && d.guardado !== base.guardado;
  const como = r.furo ? 'nao' : r.apertado ? 'quase' : 'sim', Titulo = noPainel ? 'h2' : 'h3';
  const metade = Math.round(d.total / 20000) * 10000, atalhos = [['Sem entrada', 0], ['Metade', metade], ['À vista', d.total]];
  return (
    <section className="fechar" id="podemos-fechar" data-no-painel={noPainel ? '' : undefined}>
      {!noPainel && <header><h2>Podemos fechar?</h2><p className="chamada">O dinheiro pode dar até a festa e faltar no mês em que o buffet cobra. Ponham aqui o que pediram, antes de assinar.</p></header>}
      <div className="fechar-conta">
        <div className="proposta-pedida"><Titulo>{!noPainel ? 'O que o buffet pediu' : nome ?? 'O que pediram'}</Titulo>
          <Degrau nome="Preço" dinheiro valor={d.total} min={10000} max={100000000} passo={50000} mudar={mudar('total')} />
          <Degrau nome="Entrada" dinheiro valor={d.entrada} max={d.total} passo={50000} mudar={mudar('entrada')}>
            <div className="atalhos" role="group" aria-label="Entradas mais comuns">{atalhos.map(([nome, v]) => <button key={nome} type="button" aria-pressed={d.entrada === v} onClick={() => mudar('entrada')(v)}>{nome}</button>)}</div></Degrau>
          {!aVista && <Degrau nome={d.entrada ? 'O resto em' : 'Dividido em'} valor={d.vezes} min={1} max={24} passo={1} unidade={d.vezes === 1 ? 'vez' : 'vezes'} mudar={mudar('vezes')} />}
          <details className="de-onde"><summary>Contamos com {reais(d.guardado)} guardados{d.meses > 0 && ` e ${reais(d.porMes)} por mês`}<span>Mudar</span></summary><div>
            <Degrau nome="Já guardaram" dinheiro valor={d.guardado} min={Math.min(0, base?.guardado ?? 0)} max={100000000} passo={50000} mudar={mudar('guardado')} />
            {d.meses > 0 && <Degrau nome={combinado ? 'Guardam por mês' : 'Se guardarem por mês'} dinheiro valor={d.porMes} max={5000000} passo={10000} mudar={mudar('porMes')} />}</div></details>
        </div>
        <div className="resposta-da-conta" data-como={como}>
          <div aria-live="polite">
            <p className="sinal"><svg viewBox="0 0 20 20" aria-hidden="true"><path d={como === 'nao' ? 'm5.500 5.500 9 9M14.500 5.500l-9 9' : como === 'sim' ? 'm4.500 10.500 3.700 3.700L15.500 6' : 'M10 4.500v7M10 15.200v.1'} /></svg>{como === 'nao' ? 'Desse jeito, não' : como === 'quase' ? 'Cabe, mas apertado' : 'Podem fechar'}</p>
            <p className="porque">{r.furo ? <>{em(r.pior)}, faltariam <b>{inteiro(-r.menor, Math.ceil)}</b>.</> : r.apertado ? <>No mês mais difícil, {r.menor ? <>sobram só <b>{inteiro(r.menor)}</b></> : 'não sobra nada'}. Um imprevisto já faz falta.</> : <>{d.meses > 0 && d.porMes > 0 ? `Guardando ${reais(d.porMes)} por mês, ainda sobram ` : 'Só com o que já está guardado, ainda sobram '}<b>{inteiro(r.menor)}</b> no mês mais difícil.</>}{semData && ' Contamos 12 meses, porque ainda não há data.'}{depois && ` ${depois}`}</p>
          </div>
          {r.furo ? <div className="saidas">
            {saidas.length > 0 && <><h4>O que resolve</h4>{saidas.map((s) => { const x = dizerSaida(s, { ...d, porMes: noPainel ? base.porMes : d.porMes }); return <button type="button" key={s.tipo} onClick={() => mudar(s.tipo)(s.valor)}><strong>{x.faz}</strong><span>{x.muda}</span></button>; })}</>}
            {jeito && <><h4>O que resolve</h4><button type="button" onClick={() => { mudar('entrada')(jeito.entrada); mudar('vezes')(jeito.vezes); }}><strong>{jeito.entrada ? `Dar ${reais(jeito.entrada)} e dividir em ${jeito.vezes} vezes` : `Dividir tudo em ${jeito.vezes} vezes`}</strong><span>{dizerSaida({ tipo: 'vezes', valor: jeito.vezes }, { ...d, ...jeito }).muda}</span></button></>}
            {cabe && (cabe.total > 0 ? <><h4>O que resolve</h4><button type="button" onClick={() => { mudar('total')(cabe.total); mudar('entrada')(cabe.entrada); }}><strong>Um contrato de {reais(cabe.total)}</strong><span>É o maior que cabe pagando deste jeito</span></button></> : <p>Pagando deste jeito, nem um contrato menor cabe por enquanto.</p>)}
          </div> : <div className="combinado"><h4>O que mandar ao fornecedor</h4><p>“{frase}”</p><button type="button" className="quieto" onClick={() => navigator.clipboard?.writeText(frase).then(() => setCopiou(true), () => {})}>{copiou ? 'Copiado' : 'Copiar'}</button></div>}
          {(outroRitmo || outroGuardado) && <div className="so-na-conta"><p>{outroRitmo && <>Esta conta usa {reais(d.porMes)} por mês. {base.porMes ? `Hoje vocês guardam ${reais(base.porMes)}.` : 'Hoje vocês não têm um valor combinado.'}</>} {outroGuardado && <>Ela conta com {reais(d.guardado)} guardados, e hoje há {reais(base.guardado)}.</>}</p>{outroRitmo && combinar && <button type="button" className="quieto" onClick={() => combinar(d.porMes)}>Combinar {reais(d.porMes)} por mês</button>}</div>}
          {fechou && <button type="button" className={r.furo ? 'quieto' : 'botao'} onClick={() => fechou({ total: d.total, entrada: d.entrada, vezes: d.vezes })}>{r.furo ? 'Já fechamos assim mesmo' : 'Fechamos assim'}</button>}
          <details className="mes-a-mes"><summary>Ver mês a mês</summary><p>Quanto sobra no banco em cada mês, se fecharem assim.</p>
            <Barras linhas={r.linhas} inicio={inicio} furo={r.furo && r.pior} festa={semData ? null : d.festa ?? d.meses} /></details>
        </div>
      </div>
      <p className="miudo">{noPainel ? `É uma simulação. ${outras.length ? 'As parcelas que vocês já têm estão na conta.' : 'Vocês ainda não têm outros contratos na conta.'}` : `${site.deles ? 'Com os números que vocês puseram' : 'Exemplo de Marina e Davi'}, já contando as duas parcelas do cartório. É uma simulação.`}</p>
    </section>
  );
}
