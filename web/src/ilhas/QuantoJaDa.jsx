import { useEffect, useState } from 'react';
import { pedir } from '../lib/api.js';
import { levarParaAConta, contaDoSite, useCasalDoSite } from '../lib/casal-do-site.js';
import { reais, taxaDoMes } from '../lib/contas.js';
import { porMesParaTudo, tresMontes } from '../lib/duas-contas.js';
import { itens as base } from '../lib/exemplo.js';
import Degrau from './Degrau.jsx';
import { Pt } from './Marca.jsx';

const itens = base.map((i) => ({ ...i, contratado: false }));
const FOTOS = { cartorio: 'maos-dadas', dj: 'pista-2', jantar: 'mesa-varal', foto: 'fotografa', roupa: 'corrida', salao: 'mesa-longa' };
const MONTES = [['hoje', 'Já dá para pagar'], ['ate', 'Vai dar até a festa'], ['naoDa', 'Ainda falta dinheiro']];

/** Uma pergunta, o resto recolhido, e a festa dividida em três montes: o que dá hoje, o que vai dar e o que falta. */
export default function QuantoJaDa() {
  const { valores: { guardado, porMes, meses }, mudar } = useCasalDoSite(), [taxas, setTaxas] = useState(null);
  useEffect(() => { pedir('/taxas').then((x) => setTaxas(x.taxas), () => {}); }, []);
  // Sem a taxa do dia, a conta segue sem rendimento em vez de inventar um.
  const taxa = taxaDoMes({ rende: 'Cdi' }, taxas), m = tresMontes({ guardado, porMes, meses, taxa }, itens), paraTudo = m.falta > 0 ? porMesParaTudo({ guardado, meses, taxa }, itens) : null, dao = m.hoje.length + m.ate.length;
  // O toque guarda os números mesmo que ninguém tenha mudado nada: o botão diz "com estes números". O modelo do convite, se montaram um, vai junto.
  const levar = () => levarParaAConta('conta', contaDoSite);
  const partes = (n) => (n === itens.length ? 'a festa inteira' : `${n} das ${itens.length} partes da festa`), ja = m.hoje.length, guardando = porMes > 0 ? `Guardando ${reais(porMes)} por mês` : 'Só com o que já guardaram';
  return (
    <section className="quanto" id="quanto-ja-da">
      <header><h2>O que o dinheiro de vocês já paga?</h2><p className="chamada">Troquem o valor deste exemplo pelo de vocês.</p></header>
      <div className="quanto-perguntas">
        <Degrau nome="Quanto já guardaram?" dinheiro valor={guardado} max={100000000} passo={50000} mudar={(v) => mudar({ guardado: v })} />
        <details className="de-onde"><summary>Contamos com {reais(porMes)} por mês, por {meses} {meses === 1 ? 'mês' : 'meses'}<span>Mudar</span></summary><div>
          <Degrau nome="Quanto guardam por mês?" dinheiro valor={porMes} max={5000000} passo={10000} mudar={(v) => mudar({ porMes: v })} />
          <Degrau nome="Faltam quantos meses?" valor={meses} min={1} max={36} passo={1} unidade={meses === 1 ? 'mês' : 'meses'} mudar={(v) => mudar({ meses: v })} /></div></details>
      </div>
      <p className="quanto-resposta" aria-live="polite"><b>{ja ? `Hoje já paga ${partes(ja)}` : 'Hoje ainda não paga nenhuma parte'}<Pt /></b>{ja < itens.length && <> {guardando}, até o dia {dao === ja ? 'continua assim' : `vai dar para ${dao === itens.length ? 'a festa inteira' : dao}`}.{m.falta > 0 && ` Para a festa inteira, faltariam uns ${reais(Math.ceil(m.falta / 10000) * 10000)}.`}</>}</p>
      <div className="montes">{MONTES.filter(([id]) => m[id].length).map(([id, nome]) => <section key={id} data-monte={id} data-quantos={m[id].length}>
        <h3><svg viewBox="0 0 20 20" aria-hidden="true"><path d={id === 'hoje' ? 'm4.5 10.500 3.700 3.700L15.500 6' : id === 'ate' ? 'M10 4v6l4 2.500' : 'M4.5 10h11'} /></svg>{nome}</h3>
        <ul>{m[id].map(({ item, nota }) => <li key={item.id} data-foto={item.id}><img src={`/fotos/${FOTOS[item.id]}-640.webp`} alt="" loading="lazy" /><strong>{item.nome}</strong><span>{reais(item.valor)}</span>{nota && <small>{nota}</small>}</li>)}</ul></section>)}</div>
      <div className="quanto-fim">
        <div className="acoes">{paraTudo && paraTudo <= Math.max(porMes * 2, 200000) && <button type="button" className="quieto" onClick={() => mudar({ porMes: paraTudo })}>E se guardássemos {reais(paraTudo)} por mês?</button>}<a className="botao" href="/criar-conta" onClick={levar}>Começar com estes números</a></div>
        <p className="miudo">Preços de exemplo, com jantar para 90 pessoas, na ordem do que importa mais.{taxa > 0 && ' A conta inclui o que o dinheiro rende guardado no banco.'} O dinheiro continua no banco de vocês.</p>
      </div>
    </section>
  );
}
