import { useEffect, useRef, useState } from 'react';
import { podemosFechar, reais } from '../lib/contas.js';
import { casal, itens, parcelasDoCartorio, ritmo } from '../lib/exemplo.js';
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
export default function PodemosFechar({ base, outras = parcelasDoCartorio, noPainel = false }) {
  const [d, setD] = useState({ ...inicial, ...base });
  const [inicio, setInicio] = useState(null);
  const [copiou, setCopiou] = useState(false);
  useEffect(() => setInicio(new Date()), []);
  const mudar = (campo, vezes = 1) => (v) => { setCopiou(false); setD((x) => { const y = { ...x, [campo]: v * vezes }; y.entrada = Math.min(y.entrada, y.total); return y; }); };
  const r = podemosFechar({ ...d, outras });
  const dinheiro = (v) => reais(v * 100);
  const frase = `Fechamos em ${reais(d.total)}, com ${d.entrada ? `${reais(d.entrada)} de entrada e o resto` : 'o valor'} em ${d.vezes} ${d.vezes === 1 ? 'vez' : 'vezes'}.`;
  const nomeDaSaida = { vezes: (v) => `Dividir em ${v} vezes`, entrada: (v) => (v ? `Baixar a entrada para ${reais(v)}` : 'Tirar a entrada'), porMes: (v) => `Guardar ${reais(v)} por mês` };

  return (
    <section className="fechar" id="podemos-fechar" data-cabe={r.furo ? undefined : ''}>
      {!noPainel && <div className="cabeca">
        <h2>Podemos <em>fechar?</em></h2>
        <p>Antes de assinar com o buffet, ponham o contrato aqui. A conta anda mês a mês até a festa.</p>
      </div>}
      <div className="mesa">
        <div className="contrato">
          <h3>O contrato</h3>
          <Regua nome="Valor total" valor={d.total / 100} min={500} max={teto(80000, noPainel ? d.guardado : 0)} passo={100} mostrar={dinheiro} mudar={mudar('total', 100)} />
          <Regua nome="Entrada" valor={d.entrada / 100} min={0} max={d.total / 100} passo={100} mostrar={dinheiro} mudar={mudar('entrada', 100)} />
          <Regua nome="O resto em" valor={d.vezes} min={1} max={24} mostrar={(v) => `${v} ${v === 1 ? 'vez' : 'vezes'}`} mudar={mudar('vezes')} />
          <h3>Vocês</h3>
          <Regua nome="Já guardamos" valor={d.guardado / 100} min={Math.min(0, Math.floor((base?.guardado ?? 0) / 100))} max={teto(60000, base?.guardado ?? 0)} passo={100} mostrar={dinheiro} mudar={mudar('guardado', 100)} />
          <Regua nome="Guardamos por mês" valor={d.porMes / 100} min={0} max={teto(8000, base?.porMes ?? 0)} passo={50} mostrar={dinheiro} mudar={mudar('porMes', 100)} />
        </div>
        <div className="veredito">
          <div aria-live="polite">
            <p className="grande">{r.furo ? <>Em {inicio ? nomeDoMes(inicio, r.furo.mes, 'long') : `${r.furo.mes} meses`} <span className="faltam">faltam {reais(-r.furo.saldo)}.</span></> : <>Este contrato <em>cabe.</em></>}</p>
            <p>{r.furo ? 'Do jeito que está, o dinheiro acaba antes das parcelas. Qualquer um destes ajustes resolve:' : `Se guardarem ${reais(d.porMes)} todo mês. No mês mais apertado ainda sobram ${reais(r.menor)}. A proposta para o fornecedor:`}</p>
          </div>
          {r.furo ? (
            <div className="saidas">
              {r.saidas.map((s) => <button type="button" key={s.tipo} onClick={() => mudar(s.tipo)(s.valor)}>{nomeDaSaida[s.tipo](s.valor)}</button>)}
              {!r.saidas.length && <p>Nenhum ajuste simples resolve. Este contrato ainda não cabe.</p>}
            </div>
          ) : (
            <div className="saidas"><q>{frase}</q><button type="button" onClick={() => navigator.clipboard?.writeText(frase).then(() => setCopiou(true), () => {})}>{copiou ? 'Copiado' : 'Copiar'}</button></div>
          )}
          <Barras linhas={r.linhas} inicio={inicio} furo={r.furo} />
          <p className="miudo">{noPainel ? `É uma simulação. ${outras.length ? 'As parcelas dos contratos que vocês já têm estão na conta.' : 'Vocês ainda não têm outros contratos na conta.'}` : 'Exemplo de Marina e Davi, já contando as duas parcelas do cartório. É uma simulação: no painel, entram todos os contratos de vocês.'}</p>
        </div>
      </div>
    </section>
  );
}
