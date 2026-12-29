import { useEffect, useRef, useState } from 'react';
import { maiorQueCabe, podemosFechar, reais } from '../lib/contas.js';
import { casal, itens, parcelasDoCartorio, ritmo } from '../lib/exemplo.js';
import { useCasalDoSite } from '../lib/casal-do-site.js';
import { Pt } from './Marca.jsx';
import Regua from './Regua.jsx';

const jantar = itens.find((i) => i.id === 'jantar').valor;
const inicial = { guardado: casal.guardado, porMes: ritmo, meses: 14, total: jantar, entrada: jantar / 2, vezes: 3 };
const teto = (minimo, v) => Math.max(minimo, Math.ceil((v * 1.5) / 500000) * 5000);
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

/** No site usa um exemplo; no painel recebe os números do casal e os contratos que já existem. */
export default function PodemosFechar({ base, outras = parcelasDoCartorio, noPainel = false, nomes = casal.nomes, combinado = true, semData = false }) {
  // Só fica guardado aqui o que a pessoa mexeu; o resto acompanha a conta, que a outra pessoa pode mudar.
  const [mexido, setMexido] = useState({}), site = useCasalDoSite(), d = { ...inicial, ...(noPainel ? base : site.valores), ...mexido };
  d.entrada = Math.min(d.entrada, d.total);
  const [inicio, setInicio] = useState(null);
  const [copiou, setCopiou] = useState(false), [abriu, setAbriu] = useState(false);
  useEffect(() => setInicio(new Date()), []);
  const mudar = (campo, vezes = 1) => (v) => { setCopiou(false); if (!noPainel && campo in site.valores) site.mudar({ [campo]: v * vezes }); else setMexido((x) => ({ ...x, [campo]: v * vezes })); };
  const r = podemosFechar({ ...d, outras }), mes = (l) => { const ano = new Date(inicio.getFullYear(), inicio.getMonth() + l.mes, 1).getFullYear(); return nomeDoMes(inicio, l.mes, 'long') + (ano === inicio.getFullYear() ? '' : ` de ${ano}`); };
  // A página vem pronta do servidor, que não sabe que dia é para quem lê: até ela abrir, diz daqui a quantos meses.
  const daqui = (l) => (l.mes ? `daqui a ${l.mes} ${l.mes === 1 ? 'mês' : 'meses'}` : 'já neste mês'), em = (l) => (inicio ? `em ${mes(l)}` : daqui(l)), desde = (l) => (inicio ? `a partir de ${mes(l)}` : daqui(l));
  const dinheiro = (v) => reais(v * 100);
  const aVista = d.entrada >= d.total, guarda = d.meses > 0 && d.porMes > 0;
  const frase = aVista ? `Fechamos em ${reais(d.total)}, à vista.` : `Fechamos em ${reais(d.total)}, com ${d.entrada ? `${reais(d.entrada)} de entrada e o resto` : 'o valor'} em ${d.vezes} ${d.vezes === 1 ? 'vez' : 'vezes'}.`;
  // Guardar o dobro do que já guardam não é um ajuste: aí o caminho é um contrato menor.
  const saidas = r.saidas.filter((s) => s.tipo !== 'porMes' || s.valor <= Math.max(d.porMes * 2, 200000)), cabe = r.furo && !saidas.length ? maiorQueCabe({ ...d, outras }) : null;
  const depois = !semData && r.depois.length ? `${r.depois.length === 1 ? 'Uma parcela vence' : `${r.depois.length} parcelas vencem`} depois da festa. A conta só considera o que vocês guardarem até o dia.` : '';
  const nomeDaSaida = { vezes: (v) => `Dividir em ${v} vezes`, entrada: (v) => (v ? `Baixar a entrada para ${reais(v)}` : 'Tirar a entrada'), porMes: (v) => `Guardar ${reais(v)} por mês` };

  const Titulo = noPainel ? 'h2' : 'h3';
  return (
    <section className="fechar no-ouro" id="podemos-fechar" data-cabe={r.furo ? undefined : ''} data-no-painel={noPainel ? '' : undefined}>
      <div className="contrato">
        {!noPainel && <><h2>Podemos fechar?</h2><p className="chamada">Ponham aqui o contrato do buffet antes de assinar. A conta anda mês a mês até a festa.</p></>}
        <div className="papel"><Titulo>{noPainel ? 'O contrato' : 'Contrato do buffet'}</Titulo>
          <Regua nome="Valor total" valor={d.total / 100} min={500} max={teto(80000, noPainel ? Math.max(d.guardado, base.total) : 0)} passo={100} mostrar={dinheiro} mudar={mudar('total', 100)} />
          <Regua nome="Entrada" valor={d.entrada / 100} min={0} max={Math.ceil(d.total / 10000) * 100} passo={100} mostrar={dinheiro} mudar={mudar('entrada', 100)} />
          {!aVista && <Regua nome="O resto em" valor={d.vezes} min={1} max={24} mostrar={(v) => `${v} ${v === 1 ? 'vez' : 'vezes'}`} mudar={mudar('vezes')} />}
          <p className="assinatura-do-contrato"><span>{nomes}</span><small>{r.furo ? 'Ainda não assinem' : r.apertado ? 'Pensem mais um pouco' : 'Podem assinar'}</small></p></div>
        <p className="voces">Na conta: {reais(d.guardado)} guardados{d.meses > 0 && ` e ${reais(d.porMes)} por mês`}. <button type="button" className="elo" aria-expanded={abriu} onClick={() => setAbriu(!abriu)}>{abriu ? 'Pronto' : 'Mudar'}</button></p>
        {abriu && <div className="voces-reguas"><Regua nome="Já guardamos" valor={d.guardado / 100} min={Math.min(0, Math.floor((base?.guardado ?? 0) / 100))} max={teto(60000, base?.guardado ?? d.guardado / 1.5)} passo={100} mostrar={dinheiro} mudar={mudar('guardado', 100)} />
          {d.meses > 0 && <Regua nome={combinado ? 'Guardamos por mês' : 'Se guardarem por mês'} valor={d.porMes / 100} min={0} max={teto(8000, base?.porMes ?? 0)} passo={50} mostrar={dinheiro} mudar={mudar('porMes', 100)} />}</div>}
      </div>
      <div className="veredito">
          <div aria-live="polite">
            <p className="grande">{r.furo ? <>{r.pior === r.furo ? 'Faltam' : 'Faltam até'} {reais(-r.menor)}<Pt /></> : r.apertado ? <>Cabe, mas apertado.</> : <>Podem fechar.</>}</p>
            <p>{r.furo ? `${r.pior === r.furo ? `O dinheiro não chega ${em(r.furo)}` : `O dinheiro não chega ${desde(r.furo)}, e o mês mais apertado é ${inicio ? mes(r.pior) : daqui(r.pior)}`}. ${depois && `${depois} `}${saidas.length > 1 ? 'Qualquer um destes ajustes resolve:' : saidas.length ? 'Este ajuste resolve:' : ''}` : `${guarda ? `Se guardarem ${reais(d.porMes)} todo mês.` : 'Só com o que já está guardado.'} No mês mais apertado ${r.apertado ? `${r.menor ? `sobram só ${reais(r.menor)}` : 'não sobra nada'}: qualquer imprevisto já falta` : `ainda sobram ${reais(r.menor)}`}.${depois && ` ${depois}`} A proposta para o fornecedor:`}</p>
          </div>
          {r.furo ? (
            <div className="saidas">
              {saidas.map((s) => <button type="button" key={s.tipo} onClick={() => mudar(s.tipo)(s.valor)}>{nomeDaSaida[s.tipo](s.valor)}</button>)}
              {!saidas.length && (cabe.total > 0 ? <><p>Este contrato não cabe com nenhum ajuste simples. O maior que cabe, nessas condições, é de {reais(cabe.total)}.</p><button type="button" onClick={() => { mudar('total')(cabe.total); mudar('entrada')(cabe.entrada); }}>Ver com {reais(cabe.total)}</button></> : <p>Este contrato ainda não cabe, nem um menor nessas condições.</p>)}
            </div>
          ) : (
            <div className="saidas"><q>{frase}</q><button type="button" onClick={() => navigator.clipboard?.writeText(frase).then(() => setCopiou(true), () => {})}>{copiou ? 'Copiado' : 'Copiar'}</button></div>
          )}
          <Barras linhas={r.linhas} inicio={inicio} furo={r.furo && r.pior} festa={semData ? null : d.festa ?? d.meses} />
          <p className="miudo">{noPainel ? `É uma simulação. ${outras.length ? 'As parcelas dos contratos que vocês já têm estão na conta.' : 'Vocês ainda não têm outros contratos na conta.'}${semData ? ' A conta usa 12 meses, porque ainda não há data.' : ''}` : `${site.deles ? 'Com os números que vocês puseram' : 'Exemplo de Marina e Davi'}, já contando as duas parcelas do cartório. É uma simulação: no painel, entram todos os contratos de vocês.`}</p>
      </div>
    </section>
  );
}
