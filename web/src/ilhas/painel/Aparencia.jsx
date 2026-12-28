import { useEffect, useId, useRef } from 'react';
import { contagemDoDia } from '../../lib/caminho.js';
import { coresDaCara, lerCara, opcoesDaCara, partesDoInicio, tonsDaCara } from '../../lib/cara.js';
import { reais } from '../../lib/contas.js';
import { doisNomes } from '../../lib/festa.js';
import { temPlano } from '../../lib/planos.js';
import { juntarVisual, mudarVisual } from '../../lib/visuais.js';
import { Cores } from '../casamento/Cores.jsx';
import { Pt } from '../Marca.jsx';
import { Opcoes } from './EscolherVisual.jsx';
import { Formulario } from './Janela.jsx';
import { Trilha } from './pecas.jsx';

/** As duas cores que cada escolha põe no painel. */
function Par({ cara, visual }) {
  const ref = useRef(null), t = tonsDaCara(cara, visual);
  useEffect(() => { ref.current.style.setProperty('--a', t.vinho ?? '#4a0e22'); ref.current.style.setProperty('--b', t.ouro ?? '#ffc422'); }, [t.vinho, t.ouro]);
  return <i className="par-de-cores" ref={ref} aria-hidden="true" />;
}

/** O casal veste o painel. A tela inteira já muda enquanto escolhe, e só fica depois de salvar. O que está em prova mora no Painel: dá para passear pelas telas e voltar. */
export default function Aparencia({ d, s, cara: v, prova, provar, enviando, setEnviando, agir, avisar, abrir }) {
  const e = d.evento, id = useId(), titulo = useRef(null), nomes = doisNomes(e.nome), conta = contagemDoDia(d.hoje, e.data, s.mesesDeCaixa);
  const trocar = (o) => provar((r) => mudarVisual(r, e.cara, o, enviando, lerCara));
  const pode = temPlano(d, 'FestaCompleta');
  const salvar = async () => { const foi = prova; if (foi && !pode) return abrir({ tipo: 'subir', motivo: 'cara', plano: 'FestaCompleta', desistir: () => provar('') }); setEnviando(true); try { if (foi) await agir('/ajustes', { cara: foi }); } finally { setEnviando(false); } provar((r) => (r === foi ? '' : r)); };
  // A prova sai antes do envio: o que o casal escolher enquanto a resposta não chega continua de pé. Se falhar, ela volta.
  const deAntes = e.cara, voltar = async () => {
    const foi = prova; provar(''); setEnviando(true);
    try { await agir('/ajustes', { cara: '' }, { recado: 'O painel voltou ao que era no começo.', desfazer: () => agir('/ajustes', { cara: deAntes }) }); titulo.current?.focus({ preventScroll: true }); }   // o botão some: quem usa o teclado continua no título
    catch (x) { provar((r) => juntarVisual(foi, r)); avisar(x.message); } finally { setEnviando(false); }
  };
  return (
    <>
      <header className="cabeca-da-tela"><h1 ref={titulo} tabIndex={-1}>O painel do jeito de vocês<Pt /></h1><p>Mexam à vontade e passeiem pelas outras telas para ver como fica. Só vale depois de salvar. O convidado não vê.</p>{!pode && <p className="pede-plano">Experimentem à vontade. Para ficar assim, o painel pede o plano Festa Completa. <a className="elo" href="#planos">Ver os planos</a></p>}</header>
      <div className="vestir">
        <aside className="amostra-do-painel no-vinho" aria-hidden="true"><p className="grande-dia-nomes">{nomes.join(' e ')}</p><h2>{conta ? conta.grande : 'Quando vai ser?'}</h2><div><p>{reais(s.guardado)} guardados</p><Trilha parte={e.meta ? Math.min(1, s.guardado / e.meta) : .5} /><span className="botao">Um botão</span></div></aside>
        <Formulario botao="Salvar" enviar={salvar}>
          <fieldset className="opcoes temas"><legend>Cores</legend><div>{opcoesDaCara.tema.opcoes.map(([x, nome]) => <label key={x}><input type="radio" name={id} checked={v.tema === x} onChange={() => trocar({ tema: x })} /><span><Par cara={{ ...v, tema: x }} visual={e.visual} />{nome}</span></label>)}</div></fieldset>
          {v.tema === 'nossa' && <><fieldset className="linha-de-cores"><legend>Cor principal</legend><Cores valor={coresDaCara(v, e.visual).cor} mudar={(cor) => trocar({ cor })} /></fieldset>
            <fieldset className="linha-de-cores"><legend>Cor de destaque</legend><Cores valor={v.cor2} mudar={(cor2) => trocar({ cor2 })} nenhuma="Automática" /></fieldset></>}
          <Opcoes qual="letra" lista={opcoesDaCara} v={v} trocar={trocar} desenho={(x) => <b className="amostra-de-letra" data-letra={x} aria-hidden="true">{nomes.join(' e ')}</b>} />
          <Opcoes qual="fundo" lista={opcoesDaCara} v={v} trocar={trocar} />
          <Opcoes qual="botao" lista={opcoesDaCara} v={v} trocar={trocar} />
          <fieldset className="opcoes"><legend>O que aparece no Início</legend><div>{partesDoInicio.map(([x, nome]) => <label key={x} className="liga"><input type="checkbox" checked={!v['sem' + x]} onChange={(ev) => trocar({ ['sem' + x]: ev.target.checked ? '' : '1' })} /><span>{nome}</span></label>)}</div><small>O que sair daqui continua no menu.</small></fieldset>
          {prova && <p className="miudo">Vocês mudaram algo e ainda não salvaram.</p>}
        </Formulario>
        {e.cara && <button type="button" className="quieto" onClick={voltar}>Voltar tudo ao que era no começo</button>}
      </div>
    </>
  );
}
