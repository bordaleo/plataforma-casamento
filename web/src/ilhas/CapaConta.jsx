import { useState } from 'react';
import { useCasalDoSite } from '../lib/casal-do-site.js';
import { lerReais, reais, seFosseHoje } from '../lib/contas.js';
import { itens } from '../lib/exemplo.js';
import { emReais, juntar } from '../lib/frases.js';

/** A primeira resposta já sai na capa. O número vale também para o resto da página. */
export default function CapaConta() {
  const { valores: { guardado }, mudar } = useCasalDoSite(), [texto, setTexto] = useState(null), errado = texto != null && !!texto.trim() && !(lerReais(texto) >= 0 && lerReais(texto) != null), festa = seFosseHoje(guardado, itens.map((i) => ({ ...i, contratado: false })));
  const l = festa.itens.filter((c) => c.usado).map((c) => (c.estado === 'coberto' ? (c.item.unidades ? `${c.item.nome.toLowerCase()} para ${c.item.unidades}` : c.item.nome === 'DJ' ? 'DJ' : c.item.nome.toLowerCase()) : `${c.item.nome.toLowerCase()} para ${c.cobertas}`));
  const resposta = festa.itens.every((c) => c.estado === 'coberto') ? 'Já paga a festa inteira do nosso exemplo.' : l.length ? `Já paga ${juntar(l)}.` : `Faltam ${reais(itens[0].valor - guardado)} para o cartório.`;
  return <form className="capa-conta" onSubmit={(e) => { e.preventDefault(); location.hash = 'quanto-ja-da'; }}>
    <label>Quanto vocês já guardaram?<span>R$<input inputMode="decimal" autoComplete="off" aria-invalid={errado} value={texto ?? emReais(guardado)} onFocus={(e) => e.target.select()} onBlur={() => setTexto(null)}
      onChange={(e) => { setTexto(e.target.value); const v = e.target.value.trim() ? lerReais(e.target.value) : 0; if (v != null && v >= 0) mudar({ guardado: Math.min(v, 100000000) }); }} /></span></label>
    <p role="status">{errado ? 'Escrevam só o número, como 5.000.' : resposta}</p><button className="botao">Ver a festa acender</button>
  </form>;
}
