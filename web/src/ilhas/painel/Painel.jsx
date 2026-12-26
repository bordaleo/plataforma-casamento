import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { enviar, pedir } from '../../lib/api.js';
import { lerReais, reais, situacao } from '../../lib/contas.js';
import { emReais } from '../../lib/frases.js';
import { marca } from '../../lib/marca.js';
import { comLista, painelDeExemplo } from '../../lib/painel-exemplo.js';
import Convidados from './Convidados.jsx';
import Dinheiro from './Dinheiro.jsx';
import Festa from './Festa.jsx';
import Hoje from './Hoje.jsx';
import { Formulario } from './Janela.jsx';
import Janelas from './Janelas.jsx';
import NossoSite from './NossoSite.jsx';
import Presentes from './Presentes.jsx';

const icones = {
  hoje: <path d="M3 9.5 10 4l7 5.5V17H3z" />, festa: <path d="M3 5h9M3 10h14M3 15h6M15 4l1.5 1.5L15 7" />, dinheiro: <path d="M4 16v-5M8.5 16V8M13 16v-6M17 16V4" />,
  convidados: <path d="M7.5 9.5a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6M2.5 16.5c.4-3 2.3-4.5 5-4.5s4.6 1.5 5 4.5M13 4.3a2.6 2.6 0 0 1 0 5M14.8 12.4c1.6.6 2.5 2 2.7 4.1" />,
  presentes: <path d="M3 8h14v3H3zM4.5 11v6h11v-6M10 8v9M10 8C7 8 5.5 6.8 6 5.2S9 4 10 8c1-4 3.5-4.4 4-2.8S13 8 10 8" />, site: <path d="M6 3h8v14H6zM9 14.5h2" />,
};
const telas = { hoje: ['Hoje', Hoje], festa: ['Festa', Festa], dinheiro: ['Dinheiro', Dinheiro], convidados: ['Convidados', Convidados], presentes: ['Presentes', Presentes], site: ['Nosso site', NossoSite] };
const telaDaUrl = () => (location.hash.slice(1) in telas ? location.hash.slice(1) : 'hoje');

/** No exemplo, só guardar dinheiro, mudar a ordem e receber presente funcionam, e nada é gravado. */
function agirNoExemplo(d, caminho, c) {
  if (caminho === '/aportes') {
    const v = lerReais(c.valor);
    if (!(v > 0 && v <= 1e11)) throw new Error('Confiram o valor. Vale 1500 ou 1.500,50.');
    return { ...d, aportes: [{ id: String(Date.now()), quem: c.quem, valor: v, data: c.data, nota: c.nota || null }, ...d.aportes] };
  }
  const [, lista, id] = /^\/(orcamento|convites)\/(.+)\/mover$/.exec(caminho) ?? [], chave = lista === 'convites' ? 'convites' : 'itens', n = d[chave].findIndex((i) => i.id === id);
  if (n > 0) { const l = [...d[chave]]; [l[n - 1], l[n]] = [l[n], l[n - 1]]; return comLista({ ...d, [chave]: l }); }
  const promessa = /^\/promessas\/([^/]+)$/.exec(caminho)?.[1];
  if (promessa) {
    const p = d.presentes.flatMap((x) => x.promessas.map((y) => ({ ...y, presente: x.nome }))).find((x) => x.id === promessa), sim = c.recebido === 'sim';
    const presentes = d.presentes.map((x) => ({ ...x, promessas: x.promessas.map((y) => (y.id === promessa ? { ...y, recebidaEm: sim ? d.hoje : null } : y)) }));
    const aportes = d.aportes.filter((a) => a.id !== promessa);
    return { ...d, presentes, aportes: sim ? [{ id: promessa, quem: d.convites.find((v) => v.id === p.conviteId).nome, valor: p.valor, data: d.hoje, nota: `Presente: ${p.presente}`, presente: true }, ...aportes] : aportes };
  }
  throw new Error('Este é só um exemplo. Criem uma conta para guardar as mudanças de vocês.');
}

const contaDoSite = () => { try { const c = JSON.parse(localStorage.conta); return Array.isArray(c.itens) && c.guardado >= 0 ? c : null; } catch { return null; } };

/** Cria o casamento e, se a pessoa quiser, leva os números que ela montou no site. */
async function comecar({ levar, id, ...campos }, conta, nome) {
  const evento = await enviar('/eventos', { ...campos, tipo: 'Casamento' });
  let recado = 'Pronto. A conta de vocês começou.';
  if (levar && conta) try {
    if (conta.guardado) await enviar(`${evento}/aportes`, { quem: nome, valor: emReais(conta.guardado), data: new Date().toLocaleDateString('sv-SE'), nota: 'O que já tínhamos' });
    for (const i of conta.itens) await enviar(`${evento}/orcamento`, { categoria: 'Festa', descricao: i.nome, previsto: emReais(i.valor), unidades: i.unidades ?? '', minimo: 1 });
  } catch { recado = 'A conta começou, mas parte dos números do site não veio. Confiram a lista.'; }
  localStorage.removeItem('conta');
  return recado;
}

function Primeiro({ nome, pronto }) {
  const conta = useMemo(contaDoSite, []);
  return <main className="primeiro"><h1>{nome ? `Oi, ${nome}.` : 'Oi.'} <em>Quem vai casar?</em></h1><Formulario botao="Começar" enviar={async (c) => pronto(await comecar(c, conta, nome))}>
    {conta && <label className="marcar"><input type="checkbox" name="levar" defaultChecked /> Levar a conta que montei no site: {reais(conta.guardado)} e {conta.itens.length} itens</label>}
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

  const aberta = useRef(null);
  aberta.current = !exemplo && !janela && d ? d.evento.id : null;

  const carregar = useCallback(async (id) => {
    if (exemplo) return setD(painelDeExemplo());
    try {
      const quem = await pedir('/eu');
      if (!quem.nome) return location.replace('/entrar?voltar=/painel');
      setEu(quem);
      const pedido = new URLSearchParams(location.search).get('e');
      const escolhido = id ?? quem.eventos.find((e) => e.id === pedido)?.id ?? quem.eventos.find((e) => e.id === localStorage.evento)?.id ?? quem.eventos[0]?.id;
      if (escolhido) { localStorage.evento = escolhido; setD(await pedir(`/e/${escolhido}`)); }
      setFalhou(false);
    } catch { setFalhou(true); }
  }, [exemplo]);
  useEffect(() => {
    if (new URLSearchParams(location.search).get('aviso') === 'entrou') setRecado('Agora vocês dois cuidam desta conta.');
    carregar().then(() => { if (!exemplo && location.search) history.replaceState(null, '', '/painel' + location.hash); });
  }, [carregar]);
  // A conta é de duas pessoas: ao voltar para a aba ou trocar de tela, busca o que a outra e os convidados mudaram. E uma página guardada pelo navegador não reaparece depois de sair.
  useEffect(() => {
    const voltou = () => { const id = aberta.current; if (document.visibilityState === 'visible' && id) pedir(`/e/${id}`).then((x) => aberta.current === id && setD(x), () => {}); };
    const guardada = (e) => { if (e.persisted) location.reload(); };
    document.addEventListener('visibilitychange', voltou); addEventListener('hashchange', voltou); addEventListener('pageshow', guardada);
    return () => { document.removeEventListener('visibilitychange', voltou); removeEventListener('hashchange', voltou); removeEventListener('pageshow', guardada); };
  }, []);
  useEffect(() => { const f = () => { setTela(telaDaUrl()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { if (!recado) return; const t = setTimeout(() => setRecado(''), 4500); return () => clearTimeout(t); }, [recado]);

  if (falhou) return <main className="primeiro"><h1>Não deu para abrir.</h1><p>Pode ser a conexão. O que vocês guardaram continua salvo.</p><button className="botao" onClick={() => carregar()}>Tentar de novo</button></main>;
  if (!d) return eu && !eu.eventos.length ? <Primeiro nome={eu.nome} pronto={async (r) => { await carregar(); setRecado(r); }} /> : <p className="abrindo">Abrindo a conta de vocês</p>;

  const s = situacao(d), Tela = telas[tela][1];
  const agir = async (caminho, campos, manter = false) => {
    if (exemplo) setD(agirNoExemplo(d, caminho, campos));
    else await enviar(`/e/${d.evento.id}${caminho}`, campos);
    // Daqui para baixo já está gravado: falha ao atualizar a tela não pode parecer falha ao salvar.
    if (!manter) setJanela(null);
    setRecado(caminho === '/aportes' || campos?.recebido === 'sim' ? 'Anotado. A conta já mudou.' : caminho.endsWith('/excluir') ? 'Apagado.' : 'Salvo.');
    if (!exemplo) try { setD(await pedir(`/e/${d.evento.id}`)); } catch { setRecado('Salvo, mas a tela não atualizou. Recarreguem a página.'); }
  };
  const semJanela = (p) => p.catch((x) => setRecado(x.message));
  const sair = async () => {
    try { if (!exemplo) await enviar('/conta/sair'); location.href = '/'; }
    catch { setJanela(null); setRecado('Não deu para sair. Tentem de novo.'); }
  };

  return (
    <div className="sistema">
      <aside className="lateral">
        <a className="marca" href={exemplo ? '/' : '#hoje'}>{marca.nome}</a>
        <nav aria-label="Partes do painel">{Object.entries(telas).map(([id, [nome]]) => <a key={id} href={`#${id}`} data-tela={id} aria-current={tela === id ? 'page' : undefined} data-dentro={id === 'hoje' && tela === 'festa' ? '' : undefined}><svg viewBox="0 0 20 20" aria-hidden="true">{icones[id]}</svg>{nome}</a>)}</nav>
        <button className="botao abrir-fechar" onClick={() => setJanela({ tipo: 'fechar' })}>Podemos fechar?</button>
        <div className="quem">
          {eu?.eventos.length > 1 ? <select aria-label="Casamento aberto" value={d.evento.id} onChange={(e) => carregar(e.target.value)}>{eu.eventos.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select> : <strong>{d.evento.nome}</strong>}
          <button className="elo" onClick={() => setJanela({ tipo: 'ajustes' })}>Ajustes</button>
        </div>
      </aside>
      <main className="conteudo">
        {exemplo && <p className="faixa">Este é um exemplo, com um casal inventado. Mexam à vontade: nada é gravado. <a className="elo" href="/criar-conta">Criar nossa conta</a></p>}
        <Tela key={d.evento.id} d={d} s={s} abrir={setJanela} ir={(t) => { location.hash = t; }} agir={agir} fazer={(caminho, campos) => semJanela(agir(caminho, campos))} subir={(id) => semJanela(agir(`/orcamento/${id}/mover`, { para: 'cima' }))} pagar={(id, sim) => semJanela(agir(`/parcelas/${id}`, { pago: sim ? 'sim' : 'nao', voltar: '/painel' }))} />
      </main>
      <p className="recado" role="status" data-visivel={recado ? '' : undefined}>{recado}</p>
      <Janelas qual={janela} d={d} s={s} fechar={() => setJanela(null)} agir={agir} sair={sair} />
    </div>
  );
}
