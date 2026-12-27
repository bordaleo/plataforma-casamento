import { useEffect, useState } from 'react';
import { pedir } from '../lib/api.js';
import { useCasalDoSite } from '../lib/casal-do-site.js';
import { projetar, reais, seFosseHoje, taxaDoMes } from '../lib/contas.js';
import { itens as base } from '../lib/exemplo.js';
import { Disco, Pt, useVar } from './Marca.jsx';
import Regua from './Regua.jsx';

const itens = base.map((i) => ({ ...i, contratado: false }));
const total = itens.reduce((s, i) => s + i.valor, 0), porAlto = (c) => reais(Math.floor(c / 10000) * 10000);

/** Ouro cheio é o que já dá hoje; claro é o que ainda vai dar até a festa. */
function Linha({ hoje, dia }) {
  const parte = (c) => c.usado / c.item.valor, ref = useVar('--parte', parte(hoje)), dentro = useVar('--dia', parte(dia));
  const quando = hoje.estado === 'coberto' ? 'já dá' : hoje.estado === 'em-parte' ? `já dá para ${hoje.cobertas} de ${hoje.item.unidades}` : dia.estado === 'coberto' ? 'até o dia' : dia.estado === 'em-parte' ? `${dia.cobertas} de ${dia.item.unidades} até o dia` : 'ainda falta';
  return <li data-hoje={hoje.usado ? '' : undefined} data-estado={dia.usado ? undefined : 'ainda-nao'}><span className="dois-tempos" ref={dentro}><i className="ponto" ref={ref} aria-hidden="true"></i></span><strong>{hoje.item.nome}<small>{reais(hoje.item.valor)}</small></strong><span>{quando}</span></li>;
}

/** Três réguas e um disco: quanto têm hoje, quanto vão ter no dia e o que cada um paga. */
export default function QuantoJaDa() {
  const { valores: { guardado, porMes, meses }, mudar } = useCasalDoSite(), [taxas, setTaxas] = useState(null);
  useEffect(() => { pedir('/taxas').then((x) => setTaxas(x.taxas), () => {}); }, []);
  // Sem a taxa do dia, a conta segue sem rendimento em vez de inventar um.
  const taxa = taxaDoMes({ rende: 'Cdi' }, taxas), dia = projetar({ guardado, caixa: guardado, porMes, meses, taxa }).at(-1);
  const hoje = seFosseHoje(guardado, itens), festa = seFosseHoje(dia.junto, itens), falta = total - dia.junto, disco = useVar('--dia', Math.min(1, dia.junto / total));
  const levar = () => { try { localStorage.conta = JSON.stringify({ guardado, porMes, meses, itens: itens.map(({ nome, valor, unidades }) => ({ nome, valor, unidades })) }); } catch { /* navegador sem armazenamento */ } };
  return (
    <section className="quanto" id="quanto-ja-da">
      <div className="quanto-lado">
        <h2>Quanto já dá, e até onde vai<Pt /></h2>
        <Regua nome="Já guardamos" valor={guardado / 100} min={0} max={60000} passo={100} mostrar={(v) => reais(v * 100)} mudar={(v) => mudar({ guardado: v * 100 })} />
        <Regua nome="Guardamos por mês" valor={porMes / 100} min={0} max={8000} passo={50} mostrar={(v) => reais(v * 100)} mudar={(v) => mudar({ porMes: v * 100 })} />
        <Regua nome="A festa é daqui a" valor={meses} min={1} max={36} mostrar={(v) => (v === 1 ? '1 mês' : `${v} meses`)} mudar={(v) => mudar({ meses: v })} />
        <a className="botao" href="/criar-conta" onClick={levar}>Começar com estes números</a>
        <p className="miudo">É grátis. O dinheiro continua no banco de vocês.</p>
      </div>
      <div className="dois-tempos" ref={disco}><Disco parte={guardado / total}><p>Vocês já têm</p><strong>{reais(guardado)}</strong><p className="no-dia">e uns <b>{porAlto(dia.junto)}</b> no dia da festa</p></Disco></div>
      <div className="quanto-paga">
        <h3>O que isso paga</h3>
        <ul>{hoje.itens.map((c, n) => <Linha key={c.item.id} hoje={c} dia={festa.itens[n]} />)}</ul>
        <p aria-live="polite">{falta > 0 ? `Para a festa inteira, faltariam uns ${reais(Math.ceil(falta / 10000) * 10000)}.` : 'No dia, dá para a festa inteira.'}</p>
        <p className="miudo">Preços de exemplo, com jantar para 90 a R$ 160 por pessoa.{taxa > 0 && ' O valor do dia inclui um rendimento estimado a 100% do CDI, já sem imposto.'}</p>
      </div>
    </section>
  );
}
