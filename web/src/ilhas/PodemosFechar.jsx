import { useEffect, useRef, useState } from 'react';
import { podemosFechar, reais } from '../lib/contas.js';
import Regua from './Regua.jsx';

const inicial = { guardado: 740000, porMes: 120000, meses: 14, total: 1440000, entrada: 720000, vezes: 3 };
export const nomeDoMes = (inicio, n, tipo) => new Date(inicio.getFullYear(), inicio.getMonth() + n, 1).toLocaleDateString('pt-BR', { month: tipo }).replace('.', '');

export function Barras({ linhas, inicio, furo }) {
  const ref = useRef(null);
  const maior = Math.max(...linhas.map((l) => Math.abs(l.saldo)), 1);
  useEffect(() => { ref.current.querySelectorAll('b').forEach((b, i) => b.style.setProperty('--altura', Math.abs(linhas[i].saldo) / maior)); }, [linhas, maior]);
  return (
    <ol className="barras" ref={ref} aria-label="Quanto sobra em cada mês">
      {linhas.map((l) => (
        <li key={l.mes} data-falta={l.saldo < 0 ? '' : undefined} data-furo={furo?.mes === l.mes ? '' : undefined}>
          <span className="so-leitor">{inicio && nomeDoMes(inicio, l.mes, 'long')}: {l.saldo < 0 ? 'faltam' : 'sobram'} {reais(Math.abs(l.saldo))}</span>
          <b></b><i aria-hidden="true">{inicio && nomeDoMes(inicio, l.mes, 'short')}</i>
        </li>
      ))}
    </ol>
  );
}

/** No site usa um exemplo; no painel recebe os números do casal e os contratos que já existem. */
export default function PodemosFechar({ base, outras = [], noPainel = false }) {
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
          <Regua nome="Valor total" valor={d.total / 100} min={500} max={50000} passo={100} mostrar={dinheiro} mudar={mudar('total', 100)} />
          <Regua nome="Entrada" valor={d.entrada / 100} min={0} max={d.total / 100} passo={100} mostrar={dinheiro} mudar={mudar('entrada', 100)} />
          <Regua nome="O resto em" valor={d.vezes} min={1} max={24} mostrar={(v) => `${v} ${v === 1 ? 'vez' : 'vezes'}`} mudar={mudar('vezes')} />
          <h3>Vocês</h3>
          <Regua nome="Já guardamos" valor={d.guardado / 100} min={0} max={60000} passo={100} mostrar={dinheiro} mudar={mudar('guardado', 100)} />
          <Regua nome="Guardamos por mês" valor={d.porMes / 100} min={0} max={8000} passo={50} mostrar={dinheiro} mudar={mudar('porMes', 100)} />
        </div>
        <div className="veredito">
          <div aria-live="polite">
            <p className="grande">{r.furo ? <>Em {inicio ? nomeDoMes(inicio, r.furo.mes, 'long') : `${r.furo.mes} meses`} <em>faltam {reais(-r.furo.saldo)}.</em></> : <>Cabe. <em>Podem assinar.</em></>}</p>
            <p>{r.furo ? 'Do jeito que está, o dinheiro acaba antes das parcelas. Qualquer um destes ajustes resolve:' : `No mês mais apertado ainda sobram ${reais(r.menor)}. Mandem assim para o fornecedor:`}</p>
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
          <p className="miudo">{noPainel ? `É uma simulação. ${outras.length ? 'As parcelas dos contratos que vocês já têm estão na conta.' : 'Vocês ainda não têm outros contratos na conta.'}` : 'É uma simulação com o que vocês digitaram. Outros contratos entram na conta depois do cadastro.'}</p>
        </div>
      </div>
    </section>
  );
}
