import { useEffect, useId, useRef, useState } from 'react';
import { doisNomes } from '../../lib/festa.js';
import { ajustes, entreNomes, lerVisual, temRecorte, umaIdeia, visuais } from '../../lib/visuais.js';
import { faltaParaOVisual, nomeDoPlano } from '../../lib/planos.js';
import { Cores } from '../casamento/Cores.jsx';

/** Uma linha de opções. No teclado funciona como qualquer grupo de opções: setas trocam. */
export function Opcoes({ qual, v, trocar, desenho, lista = ajustes }) {
  const id = useId(), { nome, opcoes } = lista[qual];
  return <fieldset className="opcoes" data-qual={qual}><legend>{nome}</legend><div>{opcoes.map(([x, rotulo]) => <label key={x}><input type="radio" name={id} checked={v[qual] === x} onChange={() => trocar({ [qual]: x })} /><span data-opcao={x}>{desenho?.(x)}{rotulo}</span></label>)}</div></fieldset>;
}

/** `mudar` recebe só as opções trocadas. `rascunho` é o que este aparelho ainda não salvou, e `repor` o troca inteiro. */
export default function EscolherVisual({ valor, mudar, nomes, rascunho, repor, salvos, d }) {
  const v = lerVisual(valor), id = useId(), [um, outro] = doisNomes(nomes), falta = faltaParaOVisual(d, v.visual);
  // O que havia antes da primeira ideia: pedir várias seguidas não perde o que o casal montou.
  // Guarda só o rascunho: voltar não pode desfazer o que a outra pessoa salvou nesse meio-tempo.
  const ideia = useRef(null), [antes, setAntes] = useState(null), [naIdeia, setNaIdeia] = useState(false);
  // Salvou: a ideia agora é o convite do casal, e não há mais rascunho para onde voltar.
  useEffect(() => { setAntes(null); setNaIdeia(false); }, [salvos]);
  const trocar = (o) => { setNaIdeia(false); mudar(o); };
  const sortear = () => { if (!naIdeia) setAntes(rascunho); setNaIdeia(true); mudar(umaIdeia(v)); };
  return (
    <section className="escolher-visual" id="cara-do-convite">
      <h2 tabIndex="-1">A cara do convite</h2>
      <fieldset className="visuais"><legend className="so-leitor">Visual</legend>{visuais.map((x) => <label key={x.id}><input type="radio" name={id} checked={v.visual === x.id} onChange={() => trocar({ visual: x.id })} /><span><img src={`/telas/visual-${x.id}.webp`} width="240" height="380" alt="" loading="lazy" /><strong>{x.nome}</strong>{faltaParaOVisual(d, x.id) && <small className="do-plano">{nomeDoPlano[faltaParaOVisual(d, x.id)]}</small>}</span></label>)}</fieldset>
      {falta && <p className="pede-plano">Experimentem à vontade. Para o convidado ver assim, este visual pede o plano {nomeDoPlano[falta]}. <a className="elo" href="#planos">Ver os planos</a></p>}
      {v.visual === 'cor' && <div className="do-nosso-jeito">
        <fieldset className="linha-de-cores"><legend>A cor de vocês</legend><Cores valor={v.cor} mudar={(cor) => trocar({ cor })} /></fieldset>
        <Opcoes qual="montagem" v={v} trocar={trocar} desenho={(x) => <i className="mini" data-mini={x} aria-hidden="true" />} />
        <Opcoes qual="letra" v={v} trocar={trocar} desenho={(x) => <b className="amostra-de-letra" data-letra={x} aria-hidden="true">{um}{outro && ` ${entreNomes(v)} ${outro}`}</b>} />
        <details><summary>Mais detalhes: segunda cor, foto, fundo e botões</summary><div>
          <fieldset className="linha-de-cores"><legend>Segunda cor</legend><Cores valor={v.cor2} mudar={(cor2) => trocar({ cor2 })} nenhuma="Nenhuma" /></fieldset>
          {temRecorte(v) && <Opcoes qual="foto" v={v} trocar={trocar} />}
          <Opcoes qual="estampa" v={v} trocar={trocar} />
          {outro && <Opcoes qual="entre" v={v} trocar={trocar} />}
          <Opcoes qual="botao" v={v} trocar={trocar} />
        </div></details>
        <div className="botoes"><button ref={ideia} type="button" className="quieto" onClick={sortear}>Mostrar uma ideia pronta</button>{antes !== null && <button type="button" className="elo" onClick={() => { repor(antes); setNaIdeia(false); setAntes(null); ideia.current.focus(); }}>Voltar ao que estava</button>}</div>
      </div>}
      <button type="button" className="quieto ver-previa" data-mexeu={rascunho ? '' : undefined} onClick={() => { const p = document.getElementById('previa-do-convite'); p.scrollIntoView({ block: 'end' }); p.querySelector('[role=region]').focus({ preventScroll: true }); }}>Ver como ficou</button>
    </section>
  );
}
