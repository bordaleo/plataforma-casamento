import { useCallback, useEffect, useRef, useState } from 'react';
import { pedir } from '../lib/api.js';
import { comoBuffet, resumoDoBuffet } from '../lib/buffet.js';
import { diaLongo } from '../lib/frases.js';
import { semPrefixo } from '../lib/festa.js';
import { painelDeExemplo } from '../lib/painel-exemplo.js';
import { Logo } from './Marca.jsx';

const quinzeMinutos = 15 * 60e3;
// Com o dia: a folha impressa na segunda não se confunde com a de sexta.
const agora = () => { const x = new Date(); return `${x.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${x.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`; };

function Pessoa({ p }) {
  return <li data-atencao={p.restricao ? '' : undefined}><span>{p.nome}{!p.confirmada && <small> ainda não respondeu</small>}</span>{p.restricao && <b>{p.restricao}</b>}</li>;
}

/** O que o buffet abre no celular, na cozinha: quem senta onde e o que não pode ir ao prato. Só leitura. */
export default function Buffet() {
  const [b, setB] = useState(null), [erro, setErro] = useState(''), [visto, setVisto] = useState(''), [indo, setIndo] = useState(false), ultima = useRef(0);
  const codigo = location.pathname.split('/').filter(Boolean)[1], exemplo = !codigo;
  const buscar = useCallback(async () => {
    ultima.current = Date.now(); setIndo(true);
    try { setB(exemplo ? comoBuffet(painelDeExemplo()) : await pedir(`/buffet/${encodeURIComponent(codigo)}`)); setErro(''); setVisto(agora()); }
    catch (x) { if (x.status === 404) setB(null); setErro(x.status === 404 ? 'fora' : 'conexao'); }
    setIndo(false);
  }, []);
  useEffect(() => {
    buscar();
    // Ao voltar para a página, e de tempos em tempos com ela aberta. Com a tela apagada, não pergunta nada.
    const talvez = (espera) => () => { if (document.visibilityState === 'visible' && Date.now() - ultima.current > espera) buscar(); };
    const voltou = talvez(20e3), relogio = setInterval(talvez(quinzeMinutos - 5e3), quinzeMinutos);
    document.addEventListener('visibilitychange', voltou);
    return () => { clearInterval(relogio); document.removeEventListener('visibilitychange', voltou); };
  }, []);
  if (erro === 'fora') return <main className="primeiro"><h1>Este link não vale mais.</h1><p>O casal pode ter trocado o link ou desligado a página. Peça o link novo a eles.</p></main>;
  if (!b) return erro ? <main className="primeiro"><h1>Não deu para abrir.</h1><p>Pode ser a conexão.</p><button className="botao" onClick={buscar}>Tentar de novo</button></main> : <p className="abrindo">Abrindo as mesas</p>;
  const { vem, faltam, comRestricao } = resumoDoBuffet(b);
  return (
    <main className="do-buffet">
      {exemplo && <p className="faixa do-exemplo">Página de exemplo, com um casal inventado.</p>}
      <header><p>{semPrefixo(b.nome)}</p><h1>{vem ? `${vem} ${vem === 1 ? 'pessoa confirmada' : 'pessoas confirmadas'}` : 'Ninguém confirmou ainda'}</h1>
        <p>{[b.data && diaLongo(b.data), b.hora && b.hora.replace(':00', 'h').replace(':', 'h'), b.local].filter(Boolean).join(', ')}{faltam > 0 && <><br />{faltam === 1 ? 'Mais 1 ainda não respondeu.' : `Mais ${faltam} ainda não responderam.`}</>}</p>
        <div className="buffet-visto"><p role="status">{indo ? 'Atualizando' : erro ? `Sem conexão. Isto é de ${visto}.` : `Atualizado em ${visto}`}</p><button type="button" className="quieto" onClick={buscar} disabled={indo}>Atualizar</button><button type="button" className="quieto" onClick={() => print()}>Imprimir</button></div></header>
      <section className="buffet-atencao"><h2>{comRestricao.length ? 'Atenção no prato' : 'Nenhuma restrição avisada'}</h2>
        {comRestricao.length ? <ul>{comRestricao.map((p, n) => <li key={n}><b>{p.restricao}</b><span>{p.nome}, {p.mesa ?? 'ainda sem mesa'}{!p.confirmada && ', ainda não respondeu'}</span></li>)}</ul> : <p>Se alguém avisar que não come algo, aparece aqui.</p>}</section>
      <section className="buffet-mesas"><h2>Mesa por mesa</h2>
        <ul>{b.mesas.map((m, n) => <li key={n}><h3>{m.nome}<small>{m.pessoas.length ? `${m.pessoas.length} ${m.pessoas.length === 1 ? 'pessoa' : 'pessoas'}` : 'vazia'}</small></h3><ul>{m.pessoas.map((p, k) => <Pessoa key={k} p={p} />)}</ul></li>)}
          {b.semMesa.length > 0 && <li><h3>Ainda sem mesa<small>{b.semMesa.length} {b.semMesa.length === 1 ? 'pessoa' : 'pessoas'}</small></h3><ul>{b.semMesa.map((p, k) => <Pessoa key={k} p={p} />)}</ul></li>}</ul></section>
      <footer><p>Feito com <Logo /></p></footer>
    </main>
  );
}
