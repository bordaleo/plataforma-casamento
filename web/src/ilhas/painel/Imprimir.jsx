import '../../estilos/plaquinhas.css';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { contagem, doisNomes } from '../../lib/festa.js';
import { diaLongo } from '../../lib/frases.js';
import { folhasDe, linhasDe, tamanhoDe } from '../../lib/plaquinhas.js';
import { temPlano } from '../../lib/planos.js';
import { entreNomes, lerVisual, marcasDe, pintar } from '../../lib/visuais.js';
import { Pt } from '../Marca.jsx';

const tipos = { placas: ['Placas das mesas', 'Duas por folha. Uma em cada mesa.'], cartoes: ['Cartões de lugar', 'Dez por folha, com o nome e a mesa.'], lista: ['Lista da entrada', 'De A a Z, para cada um achar a sua mesa.'] };

function Folha({ qual, itens, casal, data }) {
  if (qual === 'placas') return itens.map((m) => <div key={m.id} className="placa"><i className="placa-enfeite" aria-hidden="true" /><strong data-tam={tamanhoDe(m.nome, [9, 20])}>{m.nome}</strong><p>{casal}{data && <span>{data}</span>}</p></div>);
  if (qual === 'cartoes') return itens.map((p) => <div key={p.id} className="cartao-de-lugar"><i className="placa-enfeite" aria-hidden="true" /><strong data-tam={tamanhoDe(p.nome, [11, 26])}>{p.nome}</strong><p>{p.mesa}</p></div>);
  return <><h2>Achem a mesa de vocês</h2><ul>{itens.map((p) => <li key={p.id} data-linhas={linhasDe(p)}><b>{p.nome}</b><span>{p.mesa}</span></li>)}</ul><p className="lista-pe">{casal}</p></>;
}

/** Cada visual tem a sua letra, e umas são bem mais largas: a palavra mais comprida é medida de verdade, e o nome encolhe até ela caber inteira. */
function encolher(folhas) {
  for (const [peca, largura] of [['.placa', 172], ['.cartao-de-lugar', 79]]) {
    const nomes = [...folhas.querySelectorAll(`${peca} strong`)]; if (!nomes.length) continue;
    const regua = document.createElement('strong'); regua.className = 'regua'; nomes[0].parentElement.append(regua);
    for (const el of nomes) {
      const maior = Math.max(...el.textContent.split(/\s+/).map((x) => { regua.textContent = x; return regua.offsetWidth / 100; })), tam = Number(getComputedStyle(el).getPropertyValue('--tam'));
      el.style.setProperty('--cabe', Math.min(1, largura / (maior * tam)));
    }
    regua.remove();
  }
}

/** Plaquinhas prontas, com a letra e as cores do convite. Na tela aparece a primeira folha; no papel saem todas. */
export default function Imprimir({ d, abrir, ir }) {
  const n = contagem(d.convites), pode = temPlano(d, 'FestaCompleta'), [qual, setQual] = useState('placas'), [todos, setTodos] = useState(!n.vao), peca = useRef(null);
  const v = useMemo(() => lerVisual(d.evento.visual), [d.evento.visual]), { folhas, fora } = useMemo(() => folhasDe(d, qual, todos), [d, qual, todos]);
  const casal = doisNomes(d.evento.nome).join(` ${entreNomes(v)} `), data = d.evento.data && diaLongo(d.evento.data), saem = pode ? folhas : folhas.slice(0, 1);
  useLayoutEffect(() => { pintar(peca.current, v); }, [v]);
  useLayoutEffect(() => {
    let vale = true; const medir = () => vale && peca.current && encolher(peca.current); medir();
    const quadro = requestAnimationFrame(() => document.fonts.ready.then(medir)); document.fonts.addEventListener('loadingdone', medir);
    return () => { vale = false; cancelAnimationFrame(quadro); document.fonts.removeEventListener('loadingdone', medir); };
  }, [folhas, v, pode]);
  // Sem margem na folha, só enquanto esta tela está aberta: as outras listas continuam com a margem da impressora.
  useEffect(() => { let folha; try { folha = new CSSStyleSheet(); folha.replaceSync('@page { size: A4 portrait; margin: 0; }'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, folha]; } catch { return; } return () => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter((x) => x !== folha); }; }, []);
  const semMesas = !folhasDe(d, 'placas').folhas.length;
  return (
    <>
      <header className="cabeca-da-tela"><h1>As plaquinhas da festa<Pt /></h1><p>{semMesas ? 'Elas saem das mesas de vocês. Montem o salão primeiro, e tudo aparece aqui pronto.' : 'Com a letra e as cores do convite, prontas para imprimir em casa ou na gráfica.'}</p>
        {semMesas ? <div className="botoes"><button type="button" className="botao" onClick={() => ir('mesas')}>Montar o salão</button></div> : !pode && <p className="pede-plano">Esta é uma amostra com as mesas de vocês. Para imprimir, ela pede o plano Festa Completa. <a className="elo" href="#planos">Ver os planos</a></p>}</header>
      {!semMesas && <div className="imprimir-escolhas">
        <fieldset className="opcoes"><legend>O que imprimir</legend><div className="imprimir-tipos">{Object.entries(tipos).map(([id, [nome, frase]]) => <label key={id}><input type="radio" name="o-que" checked={qual === id} onChange={() => setQual(id)} /><span>{nome}<small>{frase}</small></span></label>)}</div></fieldset>
        {qual !== 'placas' && <label className="marcar"><input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Pôr também quem ainda não respondeu</label>}
        {fora > 0 && <p>{fora === 1 ? 'Uma pessoa ainda não tem mesa e fica de fora.' : `${fora} pessoas ainda não têm mesa e ficam de fora.`} <a className="elo" href="#mesas">Sentar quem falta</a></p>}
        {folhas.length > 0 ? <><button type="button" className="botao" onClick={() => (pode ? print() : abrir({ tipo: 'subir', motivo: 'plaquinhas', plano: 'FestaCompleta' }))}>{folhas.length === 1 ? 'Imprimir 1 folha' : `Imprimir ${folhas.length} folhas`}</button><p className="miudo">Papel A4, em tamanho real, sem “ajustar à página”. Um papel mais grosso deixa melhor. Os traços finos mostram onde cortar.</p></> : <p>{todos ? 'Ninguém tem mesa ainda.' : 'Ninguém com mesa confirmou ainda. Marquem a caixa acima para pôr todo mundo.'}</p>}
      </div>}
      <div className="folhas-na-tela" data-pode={pode ? '' : undefined}><div ref={peca} className="do-casal folhas" {...marcasDe(v)}>{!semMesas && saem.map((itens, k) => <section key={`${qual} ${k}`} className="folha-a4" data-qual={qual} aria-label={`Folha ${k + 1} de ${folhas.length}`}><Folha qual={qual} itens={itens} casal={casal} data={data} /></section>)}</div>
        {folhas.length > 1 && <p className="miudo">Esta é a primeira de {folhas.length} folhas.</p>}</div>
      {!pode && <p className="para-imprimir">As plaquinhas são do plano Festa Completa.</p>}
    </>
  );
}
