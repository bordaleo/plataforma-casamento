import { useCallback, useEffect, useMemo, useState } from 'react';
import { enviar, pedir } from '../../lib/api.js';
import { situacao } from '../../lib/contas.js';
import { marca } from '../../lib/marca.js';
import { painelDeExemplo } from '../../lib/painel-exemplo.js';
import Dinheiro from './Dinheiro.jsx';
import Festa from './Festa.jsx';
import Hoje from './Hoje.jsx';
import { Formulario } from './Janela.jsx';
import Janelas from './Janelas.jsx';

const icones = {
  hoje: <path d="M3 9.5 10 4l7 5.5V17H3z" />, festa: <path d="M3 5h9M3 10h14M3 15h6M15 4l1.5 1.5L15 7" />, dinheiro: <path d="M4 16v-5M8.5 16V8M13 16v-6M17 16V4" />,
};
const telas = { hoje: ['Hoje', Hoje], festa: ['Festa', Festa], dinheiro: ['Dinheiro', Dinheiro] };
const telaDaUrl = () => (location.hash.slice(1) in telas ? location.hash.slice(1) : 'hoje');

/** No exemplo, só guardar dinheiro e mudar a ordem funcionam, e nada é gravado. */
function agirNoExemplo(d, caminho, c) {
  if (caminho === '/aportes') {
    const v = Math.round(Number(c.valor.replace(/\./g, '').replace(',', '.')) * 100);
    if (!(v > 0 && v <= 1e11)) throw new Error('Confiram o valor. Vale 1500 ou 1.500,50.');
    return { ...d, aportes: [{ id: String(Date.now()), quem: c.quem, valor: v, data: c.data, nota: c.nota || null }, ...d.aportes] };
  }
  const id = /^\/orcamento\/(.+)\/mover$/.exec(caminho)?.[1], n = d.itens.findIndex((i) => i.id === id);
  if (n > 0) { const itens = [...d.itens]; [itens[n - 1], itens[n]] = [itens[n], itens[n - 1]]; return { ...d, itens }; }
  throw new Error('Este é só um exemplo. Criem uma conta para guardar as mudanças de vocês.');
}

function Primeiro({ nome, pronto }) {
  return <main className="primeiro"><h1>{nome ? `Oi, ${nome}.` : 'Oi.'} <em>Quem vai casar?</em></h1><Formulario botao="Começar" enviar={async (c) => { await enviar('/eventos', { ...c, tipo: 'Casamento' }); await pronto(); }}>
    <label>Nomes do casal<input name="nome" maxLength="120" placeholder="Marina e Davi" required /></label><label>Data<input name="data" type="date" /><small>Se ainda não sabem, deixem em branco.</small></label>
    <label>Quanto querem juntar<span className="com-cifra">R$<input name="meta" inputMode="decimal" placeholder="38.000" /></span><small>Um chute serve. Dá para mudar quando quiserem.</small></label></Formulario></main>;
}

export default function Painel() {
  const [d, setD] = useState(null);
  const [eu, setEu] = useState(null);
  const [falhou, setFalhou] = useState(false);
  const [tela, setTela] = useState(telaDaUrl);
  const [janela, setJanela] = useState(null);
  const [recado, setRecado] = useState('');
  const exemplo = useMemo(() => new URLSearchParams(location.search).has('exemplo'), []);

  const carregar = useCallback(async (id) => {
    if (exemplo) return setD(painelDeExemplo());
    try {
      const quem = await pedir('/eu');
      if (!quem.nome) return location.replace('/entrar?voltar=/painel');
      setEu(quem);
      const escolhido = id ?? quem.eventos.find((e) => e.id === localStorage.evento)?.id ?? quem.eventos[0]?.id;
      if (escolhido) { localStorage.evento = escolhido; setD(await pedir(`/e/${escolhido}`)); }
      setFalhou(false);
    } catch { setFalhou(true); }
  }, [exemplo]);
  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => { const f = () => { setTela(telaDaUrl()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { if (!recado) return; const t = setTimeout(() => setRecado(''), 4500); return () => clearTimeout(t); }, [recado]);

  if (falhou) return <main className="primeiro"><h1>Não deu para abrir.</h1><p>Pode ser a conexão. O que vocês guardaram continua salvo.</p><button className="botao" onClick={() => carregar()}>Tentar de novo</button></main>;
  if (!d) return eu && !eu.eventos.length ? <Primeiro nome={eu.nome} pronto={carregar} /> : <p className="abrindo">Abrindo a conta de vocês</p>;

  const s = situacao(d), Tela = telas[tela][1];
  const agir = async (caminho, campos) => {
    if (exemplo) setD(agirNoExemplo(d, caminho, campos));
    else { await enviar(`/e/${d.evento.id}${caminho}`, campos); setD(await pedir(`/e/${d.evento.id}`)); }
    setJanela(null);
    setRecado(caminho === '/aportes' ? 'Guardado. A conta já mudou.' : caminho.endsWith('/excluir') ? 'Apagado.' : 'Salvo.');
  };
  const semJanela = (p) => p.catch((x) => setRecado(x.message));
  const sair = async () => { if (!exemplo) await enviar('/conta/sair').catch(() => {}); location.href = '/'; };

  return (
    <div className="sistema">
      <aside className="lateral">
        <a className="marca" href={exemplo ? '/' : '#hoje'}>{marca.nome}</a>
        <nav aria-label="Partes do painel">{Object.entries(telas).map(([id, [nome]]) => <a key={id} href={`#${id}`} aria-current={tela === id ? 'page' : undefined}><svg viewBox="0 0 20 20" aria-hidden="true">{icones[id]}</svg>{nome}</a>)}</nav>
        <button className="botao abrir-fechar" onClick={() => setJanela({ tipo: 'fechar' })}>Podemos fechar?</button>
        <div className="quem">
          {eu?.eventos.length > 1 ? <select aria-label="Casamento aberto" value={d.evento.id} onChange={(e) => carregar(e.target.value)}>{eu.eventos.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select> : <strong>{d.evento.nome}</strong>}
          <button className="elo" onClick={() => setJanela({ tipo: 'ajustes' })}>Ajustes</button>
        </div>
      </aside>
      <main className="conteudo">
        {exemplo && <p className="faixa">Este é um exemplo, com um casal inventado. Mexam à vontade: nada é gravado. <a className="elo" href="/criar-conta">Criar nossa conta</a></p>}
        <Tela d={d} s={s} abrir={setJanela} ir={(t) => { location.hash = t; }} subir={(id) => semJanela(agir(`/orcamento/${id}/mover`, { para: 'cima' }))} pagar={(id, sim) => semJanela(agir(`/parcelas/${id}`, { pago: sim ? 'sim' : 'nao', voltar: '/painel' }))} />
      </main>
      <p className="recado" role="status" data-visivel={recado ? '' : undefined}>{recado}</p>
      <Janelas qual={janela} d={d} s={s} fechar={() => setJanela(null)} agir={agir} sair={sair} />
    </div>
  );
}
