import { useEffect, useRef, useState } from 'react';
import { podemosFechar, reais } from '../lib/contas.js';
import { casal, itens, parcelasDoCartorio, ritmo } from '../lib/exemplo.js';
import { useCasalDoSite } from '../lib/casal-do-site.js';
import { Pt } from './Marca.jsx';
import Regua from './Regua.jsx';

const jantar = itens.find((i) => i.id === 'jantar').valor;
const inicial = { guardado: casal.guardado, porMes: ritmo, meses: 14, total: jantar, entrada: jantar / 2, vezes: 3 };
const teto = (minimo, v) => Math.max(minimo, Math.ceil((v * 1.5) / 500000) * 5000);
export const nomeDoMes = (inicio, n, tipo) => new Date(inicio.getFullYear(), inicio.getMonth() + n, 1).toLocaleDateString('pt-BR', { month: tipo }).replace('.', '');

export function Barras({ linhas, inicio, furo }) {
  const ref = useRef(null);
  const alto = Math.max(0, ...linhas.map((l) => l.saldo)), baixo = Math.max(0, ...linhas.map((l) => -l.saldo));
  useEffect(() => {
    ref.current.style.setProperty('--zero', baixo / (alto + baixo || 1));
    ref.current.querySelectorAll('b').forEach((b, i) => { const v = linhas[i].saldo; b.style.setProperty('--altura', v < 0 ? -v / baixo : v / (alto || 1)); });
  }, [linhas, alto, baixo]);
  const ultimo = linhas.length - 1, onde = furo ? linhas.indexOf(furo) : -9;
  const aVista = (n) => n === onde || ((n === 0 || n === ultimo) && Math.abs(n - onde) > 3);
  return (
    <ol className="barras" ref={ref} aria-label="Quanto sobra em cada mês">
      {linhas.map((l, n) => (
        <li key={l.mes} data-falta={l.saldo < 0 ? '' : undefined} data-furo={n === onde ? '' : undefined} data-valor={aVista(n) ? '' : undefined}>
          <span className="so-leitor">{inicio && nomeDoMes(inicio, l.mes, 'long')}: {l.saldo < 0 ? 'faltam' : 'sobram'} {reais(Math.abs(l.saldo))}</span>
          <small aria-hidden="true">{reais(l.saldo)}</small><div className="area"><b></b></div><i aria-hidden="true">{inicio && nomeDoMes(inicio, l.mes, 'short')}</i>
        </li>
      ))}
    </ol>
  );
}

/** No site usa um exemplo; no painel recebe os números do casal e os contratos que já existem. */
export default function PodemosFechar({ base, outras = parcelasDoCartorio, noPainel = false, combinado = true, semData = false }) {
  // Só fica guardado aqui o que a pessoa mexeu; o resto acompanha a conta, que a outra pessoa pode mudar.
  const [mexido, setMexido] = useState({}), site = useCasalDoSite(), d = { ...inicial, ...(noPainel ? base : site.valores), ...mexido };
  d.entrada = Math.min(d.entrada, d.total);
  const [inicio, setInicio] = useState(null);
  const [copiou, setCopiou] = useState(false);
  useEffect(() => setInicio(new Date()), []);
  const mudar = (campo, vezes = 1) => (v) => { setCopiou(false); if (!noPainel && campo in site.valores) site.mudar({ [campo]: v * vezes }); else setMexido((x) => ({ ...x, [campo]: v * vezes })); };
  const r = podemosFechar({ ...d, outras }), mes = (l) => (inicio ? nomeDoMes(inicio, l.mes, 'long') : `${l.mes} meses`);
  const dinheiro = (v) => reais(v * 100);
  const aVista = d.entrada >= d.total, guarda = d.meses > 0 && d.porMes > 0;
  const frase = aVista ? `Fechamos em ${reais(d.total)}, à vista.` : `Fechamos em ${reais(d.total)}, com ${d.entrada ? `${reais(d.entrada)} de entrada e o resto` : 'o valor'} em ${d.vezes} ${d.vezes === 1 ? 'vez' : 'vezes'}.`;
  const nomeDaSaida = { vezes: (v) => `Dividir em ${v} vezes`, entrada: (v) => (v ? `Baixar a entrada para ${reais(v)}` : 'Tirar a entrada'), porMes: (v) => `Guardar ${reais(v)} por mês` };

  return (
    <section className="fechar" id="podemos-fechar" data-cabe={r.furo ? undefined : ''}>
      {!noPainel && <div className="cabeca">
        <h2>Podemos fechar?</h2>
        <p className="chamada">Antes de assinar com o buffet, ponham o contrato aqui. A conta anda mês a mês até a festa.</p>
      </div>}
      <div className="mesa">
        <div className="contrato">
          <h3>O contrato</h3>
          <Regua nome="Valor total" valor={d.total / 100} min={500} max={teto(80000, noPainel ? d.guardado : 0)} passo={100} mostrar={dinheiro} mudar={mudar('total', 100)} />
          <Regua nome="Entrada" valor={d.entrada / 100} min={0} max={d.total / 100} passo={100} mostrar={dinheiro} mudar={mudar('entrada', 100)} />
          {!aVista && <Regua nome="O resto em" valor={d.vezes} min={1} max={24} mostrar={(v) => `${v} ${v === 1 ? 'vez' : 'vezes'}`} mudar={mudar('vezes')} />}
          <h3>Vocês</h3>
          <Regua nome="Já guardamos" valor={d.guardado / 100} min={Math.min(0, Math.floor((base?.guardado ?? 0) / 100))} max={teto(60000, base?.guardado ?? 0)} passo={100} mostrar={dinheiro} mudar={mudar('guardado', 100)} />
          {d.meses > 0 && <Regua nome={combinado ? 'Guardamos por mês' : 'Se guardarem por mês'} valor={d.porMes / 100} min={0} max={teto(8000, base?.porMes ?? 0)} passo={50} mostrar={dinheiro} mudar={mudar('porMes', 100)} />}
        </div>
        <div className="veredito">
          <div aria-live="polite">
            <p className="grande">{r.furo ? <>{r.pior === r.furo ? 'Faltam' : 'Faltam até'} {reais(-r.menor)}<Pt /></> : <>Podem fechar.</>}</p>
            <p>{r.furo ? `O dinheiro acaba em ${mes(r.furo)}${r.pior === r.furo ? '' : `, e o mês mais apertado é ${mes(r.pior)}`}. ${r.saidas.length > 1 ? 'Qualquer um destes ajustes resolve:' : r.saidas.length ? 'Este ajuste resolve:' : ''}` : `${guarda ? `Se guardarem ${reais(d.porMes)} todo mês.` : 'Só com o que já está guardado.'} No mês mais apertado ainda sobram ${reais(r.menor)}. A proposta para o fornecedor:`}</p>
          </div>
          {r.furo ? (
            <div className="saidas">
              {r.saidas.map((s) => <button type="button" key={s.tipo} onClick={() => mudar(s.tipo)(s.valor)}>{nomeDaSaida[s.tipo](s.valor)}</button>)}
              {!r.saidas.length && <p>Nenhum ajuste simples resolve. Este contrato ainda não cabe.</p>}
            </div>
          ) : (
            <div className="saidas"><q>{frase}</q><button type="button" onClick={() => navigator.clipboard?.writeText(frase).then(() => setCopiou(true), () => {})}>{copiou ? 'Copiado' : 'Copiar'}</button></div>
          )}
          <Barras linhas={r.linhas} inicio={inicio} furo={r.furo && r.pior} />
          <p className="miudo">{noPainel ? `É uma simulação. ${outras.length ? 'As parcelas dos contratos que vocês já têm estão na conta.' : 'Vocês ainda não têm outros contratos na conta.'}${semData ? ' A conta usa 12 meses, porque ainda não há data.' : ''}` : 'Exemplo de Marina e Davi, já contando as duas parcelas do cartório. É uma simulação: no painel, entram todos os contratos de vocês.'}</p>
        </div>
      </div>
    </section>
  );
}
