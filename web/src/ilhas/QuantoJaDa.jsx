import { useEffect, useState } from 'react';
import { pedir } from '../lib/api.js';
import { useCasalDoSite } from '../lib/casal-do-site.js';
import { projetar, reais, seFosseHoje, taxaDoMes } from '../lib/contas.js';
import { itens as base } from '../lib/exemplo.js';
import { Pt, useVar } from './Marca.jsx';
import Regua from './Regua.jsx';

const itens = base.map((i) => ({ ...i, contratado: false }));
const total = itens.reduce((s, i) => s + i.valor, 0), porAlto = (c) => reais(Math.floor(c / 10000) * 10000);

const FOTOS = { cartorio: 'maos-dadas', dj: 'pista-2', jantar: 'mesa-varal', foto: 'fotografa', roupa: 'corrida', salao: 'mesa-longa' };

/** Cada parte da festa é uma foto. A cor entra com o que já dá hoje; o ouro, com o que ainda vai dar até o dia. */
function Parte({ hoje, dia }) {
  const parte = (c) => c.usado / c.item.valor, ref = useVar('--parte', parte(hoje)), dentro = useVar('--dia', parte(dia)), { id, nome, valor, unidades } = hoje.item;
  const quando = hoje.estado === 'coberto' ? 'já dá' : hoje.estado === 'em-parte' ? `já dá para ${hoje.cobertas} de ${unidades}` : dia.estado === 'coberto' ? 'até o dia' : dia.estado === 'em-parte' ? `${dia.cobertas} de ${unidades} até o dia` : 'ainda falta';
  const foto = `/fotos/${FOTOS[id]}-640.webp`;
  return <li data-estado={hoje.estado === 'coberto' ? 'hoje' : hoje.usado ? 'em-parte' : dia.usado ? 'dia' : 'falta'} data-foto={id} ref={dentro}><div ref={ref} aria-hidden="true"><img src={foto} alt="" loading="lazy" /><img className="no-dia" src={foto} alt="" loading="lazy" /><img className="acesa" src={foto} alt="" loading="lazy" /></div><strong>{nome}</strong><small>{reais(valor)}</small><span>{quando}</span></li>;
}

/** Três réguas e seis fotos: a festa vai acendendo com o que têm hoje e com o que vão juntar. */
export default function QuantoJaDa() {
  const { valores: { guardado, porMes, meses }, mudar } = useCasalDoSite(), [taxas, setTaxas] = useState(null);
  useEffect(() => { pedir('/taxas').then((x) => setTaxas(x.taxas), () => {}); }, []);
  // Sem a taxa do dia, a conta segue sem rendimento em vez de inventar um.
  const taxa = taxaDoMes({ rende: 'Cdi' }, taxas), dia = projetar({ guardado, caixa: guardado, porMes, meses, taxa }).at(-1);
  const hoje = seFosseHoje(guardado, itens), festa = seFosseHoje(dia.junto, itens), falta = total - dia.junto;
  const levar = () => { try { localStorage.conta = JSON.stringify({ guardado, porMes, meses, itens: itens.map(({ nome, valor, unidades }) => ({ nome, valor, unidades })) }); } catch { /* navegador sem armazenamento */ } };
  return (
    <section className="quanto no-ouro" id="quanto-ja-da">
      <h2>Arrastem e vejam a festa acender<Pt /></h2>
      <div className="quanto-reguas">
        <Regua nome="Já guardamos" valor={guardado / 100} min={0} max={60000} passo={100} mostrar={(v) => reais(v * 100)} mudar={(v) => mudar({ guardado: v * 100 })} />
        <Regua nome="Guardamos por mês" valor={porMes / 100} min={0} max={8000} passo={50} mostrar={(v) => reais(v * 100)} mudar={(v) => mudar({ porMes: v * 100 })} />
        <Regua nome="A festa é daqui a" valor={meses} min={1} max={36} mostrar={(v) => (v === 1 ? '1 mês' : `${v} meses`)} mudar={(v) => mudar({ meses: v })} />
      </div>
      <ul className="partes">{hoje.itens.map((c, n) => <Parte key={c.item.id} hoje={c} dia={festa.itens[n]} />)}</ul>
      <div className="quanto-fim">
        <p aria-live="polite">{falta > 0 ? <>No dia, vocês teriam uns <b>{porAlto(dia.junto)}</b>. Para a festa inteira, faltariam uns {reais(Math.ceil(falta / 10000) * 10000)}.</> : <>No dia, vocês teriam uns <b>{porAlto(dia.junto)}</b>. Dá para a festa inteira.</>}</p>
        <a className="botao" href="/criar-conta" onClick={levar}>Começar com estes números</a>
        <p className="miudo">Preços de exemplo, com jantar para 90 a R$ 160 por pessoa.{taxa > 0 && ' O valor do dia inclui um rendimento estimado a 100% do CDI, já sem imposto.'} O dinheiro continua no banco de vocês.</p>
      </div>
    </section>
  );
}
