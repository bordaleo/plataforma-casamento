import '../../estilos/salao.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { contagem, mesasAcesas } from '../../lib/festa.js';
import { juntar } from '../../lib/frases.js';
import { cabe, chaveDe, encaixar, montar, ocupacao, sentarTodos, temLugares } from '../../lib/salao.js';
import { Pt } from '../Marca.jsx';
import Mapa from '../salao/Mapa.jsx';
import { useArrastar } from './arrastar.js';
import { Apagar, Formulario } from './Janela.jsx';
import { Icone, useFoco } from './pecas.jsx';

const novas = { Redonda: ['Mesa redonda', 8], Retangular: ['Mesa comprida', 10], Bar: ['Bar', 0], Bolo: ['Bolo', 0], Palco: ['Palco', 0], Pista: ['Pista', 0] };

function Mesa({ m, ocupadas, pegar, levantar, arrumar, fechar }) {
  const gente = Array.from({ length: m.lugares }, (_, k) => ocupadas.get(chaveDe(m.id, k))).filter(Boolean), livres = m.lugares - gente.length, restricoes = gente.filter((o) => o.pessoa.restricao);
  return (
    <>
      <header><h2>{m.nome}</h2><button type="button" className="quieto" onClick={fechar}>Ver o salão</button></header>
      {temLugares(m) && <p>{livres ? `${livres} ${livres === 1 ? 'lugar livre' : 'lugares livres'} de ${m.lugares}.` : 'Mesa cheia.'}{restricoes.length > 0 && ` Para o buffet: ${restricoes.map((o) => `${o.pessoa.nome} (${o.pessoa.restricao.toLowerCase()})`).join(', ')}.`}</p>}
      <ul className="sentados">{gente.map((o) => <li key={o.pessoa.id} data-estado={o.estado}><button type="button" className="abrir" onClick={() => pegar(o.pessoa.id)}><strong>{o.pessoa.nome}</strong><span>{o.estado === 'confirmada' ? 'confirmou' : 'ainda não respondeu'}</span></button><button type="button" className="quieto" onClick={() => levantar(o.pessoa.id)} aria-label={`Tirar ${o.pessoa.nome} da mesa`}>Tirar</button></li>)}</ul>
      <button type="button" className="quieto" onClick={arrumar}>Mudar o lugar ou o tamanho da mesa</button>
    </>
  );
}

/** A peça escolhida, com o que mais se faz nela em um toque só. */
function Arrumar({ m, pecas, gente, fazer, por, fechar, agir }) {
  const mudar = (campos, recado) => { const nova = { ...m, ...campos }, onde = encaixar(nova, m.x, m.y, pecas); return cabe({ ...nova, ...onde }, pecas) ? fazer(`/salao/${m.id}`, { ...campos, ...onde }, { recado, desfazer: () => fazer(`/salao/${m.id}`, { ...Object.fromEntries(Object.keys(campos).map((k) => [k, m[k] ?? 0])), x: m.x, y: m.y }, { recado: 'lugares' in campos ? 'O número de lugares voltou.' : 'Voltou como estava.' }) }) : fazer(`/salao/${m.id}`, { x: m.x, y: m.y }, { recado: 'Não cabe aqui. Afastem as vizinhas.' }); };
  const sobra = gente === m.lugares;
  return <div className="arrumar-peca"><header><h2>{m.nome}</h2><button type="button" className="quieto" onClick={fechar}>Pronto</button></header>
    {temLugares(m) && <div className="arrumar-lugares"><span>Lugares</span><span className="contador"><button type="button" disabled={m.lugares < 2 || sobra} onClick={() => mudar({ lugares: m.lugares - 1 }, `${m.nome}: ${m.lugares - 1} lugares.`)} aria-label="Um lugar a menos">−</button><b role="status">{m.lugares}</b><button type="button" disabled={m.lugares > 19} onClick={() => mudar({ lugares: m.lugares + 1 }, `${m.nome}: ${m.lugares + 1} lugares.`)} aria-label="Um lugar a mais">+</button></span></div>}
    <div className="arrumar-acoes"><button type="button" className="quieto" onClick={() => mudar({ giro: ((m.giro ?? 0) + 45) % 360 }, `${m.nome} girou.`)}><Icone nome="girar" />Girar</button>
      {temLugares(m) && <button type="button" className="quieto" onClick={() => por(m.tipo, m.lugares, m)}><Icone nome="copiar" />Mais uma igual</button>}</div>
    <details key={m.id}><summary>Mudar o nome</summary><Formulario botao="Salvar" enviar={({ id, ...c }) => agir(`/salao/${m.id}`, c)}><label>Nome<input name="nome" maxLength="40" defaultValue={m.nome} required /></label></Formulario></details>
    <Apagar key={`a${m.id}`} pergunta={gente ? `${gente === 1 ? 'Quem está nela volta' : `As ${gente} pessoas dela voltam`} para a lista de quem falta sentar.` : 'Sai do salão.'} confirma="Tirar" agir={async () => { await agir(`/salao/${m.id}/excluir`); fechar(); }}>Tirar do salão</Apagar></div>;
}

export default function Mesas({ d, s, agir, fazer, abrir, ir, avisar }) {
  const [foco, setFoco] = useState(null), [quem, setQuem] = useState(null), [arrumar, setArrumar] = useState(false), [indo, setIndo] = useState(false), [busca, setBusca] = useState(''), [todosNomes, setTodosNomes] = useState(false), mapa = useRef(null), maquete = useRef(null), envio = useRef({}), lado = useRef(null), barra = useRef(null), noAr = useRef(null);
  useFoco(lado);
  /** Um envio por vez, com o mesmo número até dar certo: dois toques não põem duas peças. */
  const porPecas = async (novas, inicio, recado) => {
    if (indo) return;
    const conteudo = JSON.stringify(novas); if (envio.current.conteudo !== conteudo || pecas.some((p) => p.id === envio.current.id)) envio.current = { conteudo, id: crypto.randomUUID() };
    setIndo(true);
    if (await fazer('/salao', { id: envio.current.id, pecas: conteudo, ...(inicio && { inicio: 'sim' }) }, recado && { recado })) envio.current = {};
    setIndo(false);
  };
  // No celular a lista fica embaixo do mapa: ao escolher um nome, o mapa volta para a tela.
  useEffect(() => { if (quem && mapa.current && matchMedia('(max-width: 1020px)').matches) { const r = mapa.current.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight / 3) mapa.current.scrollIntoView({ block: 'start' }); } else if (quem) barra.current?.scrollIntoView({ block: 'nearest' }); }, [quem]);
  const pecas = d.salao ?? [], um = quem?.length === 1 ? quem[0] : null, n = contagem(d.convites), vem = n.total - n.nao;
  const ocupadas = useMemo(() => ocupacao(d.convites, pecas), [d]), acesas = useMemo(() => mesasAcesas(d, s, ocupadas), [d]);
  const estados = useMemo(() => new Map([...ocupadas].map(([k, o]) => [k, !quem?.includes(o.pessoa.id) ? o.estado : o.estado === 'confirmada' ? 'escolhida' : 'chamada'])), [ocupadas, quem]);
  const nomes = useMemo(() => new Map([...ocupadas].map(([k, o]) => [k, o.pessoa.nome])), [ocupadas]), cheias = useMemo(() => new Set(pecas.filter((m) => temLugares(m) && Array.from({ length: m.lugares }).every((_, k) => ocupadas.has(chaveDe(m.id, k)))).map((m) => m.id)), [ocupadas]);
  const deTodos = d.convites.flatMap((c) => c.pessoas), chamadas = (quem ?? []).map((id) => deTodos.find((p) => p.id === id)).filter(Boolean), pessoa = chamadas[0], sentadas = new Set([...ocupadas.values()].map((o) => o.pessoa.id));
  const emPe = d.convites.map((c) => ({ c, pessoas: c.pessoas.filter((p) => p.resposta !== 'NaoVai' && !sentadas.has(p.id)) })).filter((x) => x.pessoas.length), faltam = emPe.reduce((t, x) => t + x.pessoas.length, 0);
  const cadeiras = pecas.reduce((t, m) => t + (m.lugares || 0), 0), mesa = pecas.find((m) => m.id === foco);

  // Os gestos usam o que esta tela calcula logo abaixo; o gancho fica antes da saída, para valer também no salão vazio.
  const gestos = useRef({}), { levando, fantasma, pegar, foiToque } = useArrastar({ alvoEm: (...a) => gestos.current.alvoEm?.(...a), soltar: async (...a) => { while (noAr.current) { await noAr.current.envio; await new Promise((r) => setTimeout(r)); } gestos.current.soltar?.(...a); }, mudou: (a) => maquete.current?.realcar(a?.mesaId ?? null) });

  if (!cadeiras) return <header className="cabeca-da-tela"><h1>Quem senta com quem?</h1>
    <p>{vem ? `A lista tem ${vem} ${vem === 1 ? 'pessoa' : 'pessoas'}. A gente põe as mesas em volta da pista, e vocês mudam o que quiserem.` : 'Montem o salão agora ou comecem pela lista de convidados.'}</p>
    <div className="botoes"><button className="botao" disabled={indo} onClick={() => porPecas(montar(vem || 80).filter((p) => temLugares(p) || !pecas.some((q) => q.tipo === p.tipo)), true)}>Montar o salão</button>{!vem && <button className="quieto" onClick={() => ir('convidados')}>Ir para a lista</button>}</div></header>;

  const cadeiraDe = (p) => (sentadas.has(p.id) ? chaveDe(p.mesaId, p.cadeira) : '');
  /** Vai junto de onde esta tela acha que cada pessoa sai: se alguém já mexeu, o servidor recusa em vez de bagunçar. */
  const pedir = async (campos, opcoes) => {
    const chave = JSON.stringify(campos); if (noAr.current?.chave === chave) return false;   // o mesmo toque duas vezes vale um; outro pedido espera a vez
    while (noAr.current) await noAr.current.envio;
    const este = { chave, envio: fazer('/lugares', campos, opcoes) }; noAr.current = este;
    try { return await este.envio; } finally { if (noAr.current === este) noAr.current = null; }
  };
  const mudar = (lugares, opcoes) => pedir(Object.fromEntries(Object.entries(lugares).flatMap(([id, l]) => [[`l_${id}`, l], [`de_${id}`, cadeiraDe(deTodos.find((p) => p.id === id))]])), opcoes);
  const nomeDe = (ids) => juntar(ids.map((id) => deTodos.find((p) => p.id === id).nome)), pronto = () => { setQuem(null); setBusca(''); };
  /** Volta cada pessoa para onde estava antes, se ninguém mexeu nisso depois. */
  const volta = (lugares) => { const antes = Object.keys(lugares).map((id) => [id, cadeiraDe(deTodos.find((p) => p.id === id))]); return async () => { await pedir(Object.fromEntries(antes.flatMap(([id, l]) => [[`l_${id}`, l], [`de_${id}`, lugares[id]]])), { recado: 'Tudo como estava.' }); }; };
  const levantar = (...ids) => { const l = Object.fromEntries(ids.map((id) => [id, ''])); return mudar(l, { recado: `${nomeDe(ids)} ${ids.length > 1 ? 'voltaram' : 'voltou'} para a lista.`, desfazer: volta(l) }); };
  /** Põe uma pessoa, ou a família inteira, nas cadeiras livres mais juntas de uma mesa. */
  const sentarNaMesa = async (ids, mesaId) => {
    const m = pecas.find((p) => p.id === mesaId), vao = ids.filter((id) => !cadeiraDe(deTodos.find((p) => p.id === id)).startsWith(`${mesaId}:`)); if (!vao.length) return pronto();
    const livres = m.lugares - [...ocupadas.keys()].filter((k) => k.startsWith(`${mesaId}:`)).length;
    if (livres < vao.length) return avisar(livres ? `A ${m.nome} só tem ${livres} ${livres === 1 ? 'lugar livre' : 'lugares livres'}.` : `A ${m.nome} está cheia.`);
    const l = sentarTodos(d.convites, pecas, { mesa: mesaId, estes: new Set(vao) });
    if (await mudar(l, { recado: `${nomeDe(vao)}: ${m.nome}.`, desfazer: volta(l) })) pronto();
  };
  const sentar = async (id, mesaId, cadeira, arrastado = false) => {
    const p = deTodos.find((x) => x.id === id), dono = ocupadas.get(chaveDe(mesaId, cadeira))?.pessoa;
    if (dono?.id === id) return pronto();
    const novo = chaveDe(mesaId, cadeira), antigo = cadeiraDe(p);
    // Cadeira ocupada: os dois trocam de lugar; se quem chega estava em pé, o outro volta para a lista, e a tela diz isso.
    if (dono?.resposta === 'Vai' && !confirm(`${dono.nome} já confirmou presença e está nesta cadeira. ${antigo ? 'Trocar os dois de lugar?' : `Pôr ${p.nome} no lugar?`}`)) return;
    // Quem veio da lista chama o próximo nome; quem só trocou de cadeira, não.
    const proximo = dono ? (antigo ? null : dono.id) : antigo ? null : emPe.flatMap((x) => x.pessoas).find((x, i, l) => l[i - 1]?.id === id)?.id ?? null;
    const desfazer = async () => { await pedir({ [`l_${id}`]: antigo, [`de_${id}`]: novo, [`l_${dono.id}`]: novo, [`de_${dono.id}`]: antigo }, { recado: 'Tudo como estava.' }); setQuem(null); };
    const ok = await mudar({ [id]: novo, ...(dono && { [dono.id]: antigo }) }, dono ? { recado: antigo ? `${p.nome} e ${dono.nome} trocaram de lugar.` : `${p.nome} ficou no lugar de ${dono.nome}, que voltou para a lista.`, desfazer } : { recado: `${p.nome}: ${pecas.find((x) => x.id === mesaId).nome}.`, desfazer: volta({ [id]: novo }) });
    setQuem((agora) => (agora?.[0] !== id || !ok ? agora : proximo && !arrastado ? [proximo] : null));   // recusado: a pergunta continua sobre a mesma pessoa
  };
  /** Senta quem falta e conta a verdade: quem ficou sem cadeira e se alguma família se dividiu. */
  const sentarTodosJa = () => {
    const l = sentarTodos(d.convites, pecas), n = Object.keys(l).length; if (!n) return abrir({ tipo: 'sem-cadeira' });
    const sobram = faltam - n, dividiu = emPe.some((x) => new Set(x.pessoas.filter((p) => l[p.id]).map((p) => l[p.id].split(':')[0])).size > 1);
    pronto(); pedir({ emPe: 'sim', ...Object.fromEntries(Object.entries(l).map(([k, v]) => [`l_${k}`, v])) }, { recado: sobram ? `${n} ${n === 1 ? 'sentou' : 'sentaram'}. ${sobram === 1 ? 'Falta 1 cadeira' : `Faltam ${sobram} cadeiras`}: ponham mais uma mesa.` : dividiu ? 'Todos sentados. Uma família ficou em mais de uma mesa.' : 'Todos sentados, cada família junta.', desfazer: volta(l) });
  };
  const tocarCadeira = (mesaId, cadeira) => {
    if (um) return sentar(um, mesaId, cadeira);
    if (quem) return sentarNaMesa(quem, mesaId);
    const dono = ocupadas.get(chaveDe(mesaId, cadeira));
    if (dono) { setArrumar(false); setQuem([dono.pessoa.id]); } else setFoco(mesaId);
  };
  /** `onde`: perto de quem ela nasce. Sem isso, na frente da pista. */
  const por = (tipo, quantos, onde = { x: 0, y: 6 }) => {
    const [nome, padrao] = novas[tipo], base = { id: 'nova', tipo, lugares: quantos ?? padrao, x: onde.x, y: onde.y, giro: onde.giro ?? 0 }, solta = !quantos && onde.id == null && onde.lista;
    let lugar = encaixar(base, base.x, base.y, pecas); if (!solta && !cabe({ ...base, ...lugar }, pecas)) lugar = encaixar(base, base.x, base.y, pecas, true);   // quem arrastou escolheu o canto; quem só tocou aceita qualquer um
    if (!cabe({ ...base, ...lugar }, pecas)) return avisar(solta ? 'Não sobrou espaço aí. Soltem em outro canto ou afastem uma peça.' : 'O salão está cheio. Tirem ou diminuam uma peça antes.');
    const numeros = pecas.map((p) => Number(/^mesa (\d+)$/i.exec(p.nome)?.[1] ?? 0)), titulo = padrao ? `Mesa ${Math.max(0, ...numeros) + 1}` : nome; porPecas([{ ...base, id: undefined, nome: titulo, ...lugar }], false, `${titulo} entrou no salão.`);
  };
  const alvoEm = (x, y, coisa) => {
    const el = document.elementFromPoint(x, y); if (!el) return null;
    if (coisa.peca) { const a = el.closest('.salao-tela') && maquete.current?.apontado(x, y); return a?.x != null ? { x: a.x, y: a.y, lista: 'aqui' } : null; }
    const cartao = el.closest('[data-mesa]'); if (cartao) return { mesaId: cartao.dataset.mesa, cadeira: null };
    if (el.closest('[data-em-pe]')) return coisa.ids.some((id) => sentadas.has(id)) ? { lista: 'em-pe' } : null;
    const a = el.closest('.salao-tela') && maquete.current?.apontado(x, y); return a?.mesaId ? a : null;
  };
  /** Soltar em cima de uma cadeira: vale a cadeira quando ela está livre, ou para trocar. Quem vem da lista só tira alguém do lugar se a mesa estiver cheia. */
  const trocaCom = (coisa, a) => {
    if (a?.cadeira == null || coisa.ids?.length !== 1) return undefined;
    const dono = ocupadas.get(chaveDe(a.mesaId, a.cadeira))?.pessoa; if (!dono || dono.id === coisa.ids[0]) return null;
    return sentadas.has(coisa.ids[0]) || !livresEm(a.mesaId) ? dono : undefined;
  };
  const rotulo = ({ coisa, alvo }) => {
    if (!alvo) return null; if (alvo.lista) return alvo.lista === 'em-pe' ? 'Tirar da mesa' : 'Soltem aqui';
    const dono = trocaCom(coisa, alvo), nome = pecas.find((p) => p.id === alvo.mesaId)?.nome, n = livresEm(alvo.mesaId);
    return dono ? `${sentadas.has(coisa.ids[0]) ? 'Trocar com' : 'No lugar de'} ${dono.nome}` : `${nome}, ${n ? `${n} ${n === 1 ? 'livre' : 'livres'}` : 'cheia'}`;
  };
  gestos.current = { alvoEm, soltar: (coisa, a) => {
    if (coisa.peca) return por(coisa.peca, undefined, a);
    if (a.lista) return levantar(...coisa.ids.filter((id) => sentadas.has(id)));
    return trocaCom(coisa, a) !== undefined ? sentar(coisa.ids[0], a.mesaId, a.cadeira, true) : sentarNaMesa(coisa.ids, a.mesaId);
  } };
  const livresEm = (id) => { const m = pecas.find((p) => p.id === id); return m.lugares - [...ocupadas.keys()].filter((k) => k.startsWith(`${id}:`)).length; };
  /** Um nome que se toca ou se arrasta. */
  const nomeSolto = (p) => <button key={p.id} type="button" className="nome-solto" data-estado={p.resposta === 'Vai' ? 'confirmada' : undefined} aria-pressed={!!quem?.includes(p.id)} onPointerDown={(e) => pegar(e, { ids: [p.id], nome: p.nome })} onClick={() => foiToque() && setQuem(quem?.includes(p.id) ? null : [p.id])}><i aria-hidden="true"></i>{p.nome}</button>;
  const semAcento = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), achados = emPe.filter((x) => semAcento(x.pessoas.map((p) => p.nome).join(' ')).includes(semAcento(busca)));
  const cartao = (id) => { const m = pecas.find((x) => x.id === id), g = [...ocupadas].filter(([k]) => k.startsWith(id + ':')).map(([, o]) => o); return m && <><strong>{m.nome}</strong>{temLugares(m) && <span>{g.length ? `${g.filter((o) => o.estado === 'confirmada').length} de ${m.lugares} confirmados` : `${m.lugares} lugares livres`}</span>}</>; };
  const modo = (sim) => { setArrumar(sim); setFoco(null); setQuem(null); };
  return (
    <>
      <header className="cabeca-da-tela"><h1>{faltam ? `Falta sentar ${faltam}` : 'Todo mundo tem lugar'}<Pt /></h1>
        <p>{faltam ? 'Toquem em um nome e depois na mesa. Ou arrastem o nome até ela.' : 'Para trocar alguém de lugar, toquem no nome e depois na outra mesa. No computador, dá para arrastar.'}</p>
        <div className="botoes">{faltam > 0 && <button className="botao" onClick={sentarTodosJa}>Sentar todo mundo por nós</button>}</div></header>
      {cadeiras < vem && <p className="faixa">Há {cadeiras} cadeiras para {vem} pessoas. Ponham mais uma mesa em “Arrumar o salão”.</p>}
      <div className="modos" role="group" aria-label="O que fazer no salão"><button type="button" aria-pressed={!arrumar} onClick={() => modo(false)}><Icone nome="gente" />Sentar as pessoas</button><button type="button" aria-pressed={arrumar} onClick={() => modo(true)}><Icone nome="mesa" />Arrumar o salão</button></div>
      <div className="salao-do-casal" ref={mapa} data-arrumar={arrumar ? '' : undefined}>
        <Mapa ref={maquete} semLista cheias={cheias} pecas={pecas} estados={estados} acesas={acesas} nomes={nomes} cartao={cartao} foco={foco} aoFocar={(id) => (id && quem && temLugares(pecas.find((p) => p.id === id)) ? sentarNaMesa(quem, id) : setFoco(id))} aoCadeira={tocarCadeira} sentando={pessoa?.id}
          podePegar={(m, c) => !arrumar && ocupadas.has(chaveDe(m, c))} aoPegar={(m, c, e) => { const p = ocupadas.get(chaveDe(m, c)).pessoa; pegar(e, { ids: [p.id], nome: p.nome }, true); }}
          aoMover={arrumar ? (id, x, y) => { const m = pecas.find((p) => p.id === id); return fazer(`/salao/${id}`, { x, y }, { recado: `${m.nome} mudou de lugar.`, desfazer: () => fazer(`/salao/${id}`, { x: m.x, y: m.y }, { recado: 'Voltou para onde estava.' }) }); } : undefined} planta={arrumar} />
        <aside className="ao-lado" ref={lado}>
          {pessoa && <p ref={barra} className="aviso quem-senta-agora" role="status"><span>Onde <strong>{juntar(chamadas.map((p) => p.nome))}</strong> {chamadas.length > 1 ? 'sentam' : 'senta'}? Toquem em uma mesa. As de número apagado estão cheias.</span> <button type="button" className="elo" onClick={() => setQuem(null)}>Parar</button></p>}
          {arrumar ? (mesa ? <Arrumar key={mesa.id} m={mesa} pecas={pecas} gente={[...ocupadas.keys()].filter((k) => k.startsWith(`${mesa.id}:`)).length} fazer={fazer} por={por} agir={agir} fechar={() => setFoco(null)} />
              : <><h2>Pôr no salão</h2><p>Toquem, ou arrastem até o lugar.</p><div className="por-peca">{Object.entries(novas).map(([t, [nome]]) => <button key={t} type="button" disabled={indo} onPointerDown={(e) => pegar(e, { peca: t, nome })} onClick={() => foiToque() && por(t)}><i data-peca={t} aria-hidden="true"></i>{nome}</button>)}</div><h2>Já no salão</h2><div className="ja-no-salao">{[...pecas.filter(temLugares), ...pecas.filter((p) => !temLugares(p))].map((p) => <button key={p.id} type="button" onClick={() => setFoco(p.id)}>{p.nome}</button>)}</div></>)
            : mesa ? <Mesa m={mesa} ocupadas={ocupadas} pegar={(id) => setQuem([id])} levantar={(id) => levantar(id)} arrumar={() => { setQuem(null); setArrumar(true); }} fechar={() => setFoco(null)} />
            : <div className="sem-lugar" data-em-pe="" data-alvo={levando?.alvo?.lista === 'em-pe' ? '' : undefined}><h2>{faltam ? `Sem lugar: ${faltam}` : 'Tudo no lugar'}</h2>
              {!faltam && <p>Quando alguém confirma, a cadeira fica verde.</p>}
              {faltam > 8 && <label className="procurar-nome"><Icone nome="procurar" /><span className="so-leitor">Procurar um nome</span><input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar um nome" /></label>}
              <ul className="em-pe" data-todos={todosNomes ? '' : undefined}>{achados.map(({ c, pessoas }) => { const ids = pessoas.map((p) => p.id), juntos = ids.length > 1 && ids.every((id) => quem?.includes(id)); return <li key={c.id}>{pessoas.map(nomeSolto)}{pessoas.length > 1 && <button type="button" className="nome-solto juntos" aria-pressed={juntos} aria-label={`Levar juntos: ${c.nome}`} onPointerDown={(e) => pegar(e, { ids, nome: juntar(pessoas.map((p) => p.nome)) })} onClick={() => foiToque() && setQuem(juntos ? null : ids)}>Os {pessoas.length} juntos</button>}</li>; })}</ul>{achados.length > 6 && <button type="button" className="quieto ver-nomes" onClick={() => setTodosNomes(!todosNomes)}>{todosNomes ? 'Mostrar em fila' : 'Ver todos os nomes'}</button>}{busca && !achados.length && <p>Ninguém sem lugar com este nome.</p>}</div>}
        </aside>
      </div>
      {!arrumar && <section className="mesa-por-mesa"><h2 className="subtitulo">Mesa por mesa</h2><ul>{pecas.filter(temLugares).map((m) => { const gente = Array.from({ length: m.lugares }, (_, k) => ocupadas.get(chaveDe(m.id, k))?.pessoa).filter(Boolean), livres = m.lugares - gente.length;
        return <li key={m.id} data-mesa={m.id} data-alvo={levando?.alvo?.mesaId === m.id ? '' : undefined}><header><h3>{m.nome}</h3><span>{livres ? `${livres} ${livres === 1 ? 'livre' : 'livres'}` : 'Cheia'}</span></header><div className="na-mesa">{gente.map(nomeSolto)}</div>
          {quem ? livres > 0 && <button type="button" className="botao" onClick={() => sentarNaMesa(quem, m.id)}>Sentar aqui</button> : <button type="button" className="elo" onClick={() => { setFoco(m.id); mapa.current.scrollIntoView({ block: 'start' }); }}>Ver no salão</button>}
          {um && <details className="qual-cadeira"><summary>{livres ? 'Escolher a cadeira' : 'Trocar com alguém daqui'}</summary><ol>{Array.from({ length: m.lugares }, (_, k) => { const p = ocupadas.get(chaveDe(m.id, k))?.pessoa; return <li key={k}><button type="button" disabled={p?.id === um} onClick={() => sentar(um, m.id, k)}>{k + 1}<span>{p?.nome ?? 'livre'}</span></button></li>; })}</ol></details>}</li>; })}</ul></section>}
      {levando && <p className="levando" ref={fantasma} aria-hidden="true"><b>{levando.coisa.nome}</b>{levando.alvo && <span>{rotulo(levando)}</span>}</p>}
      <div className="depois-do-mapa"><button className="quieto" onClick={() => abrir({ tipo: 'regras' })}>Quem escolhe o lugar</button><button className="quieto" onClick={() => print()}>Imprimir a lista das mesas</button></div>
      <section className="para-imprimir"><h2>Mesas</h2>{pecas.filter(temLugares).map((m) => <div key={m.id}><h3>{m.nome}</h3><ul>{Array.from({ length: m.lugares }, (_, k) => ocupadas.get(chaveDe(m.id, k))?.pessoa).filter(Boolean).map((p) => <li key={p.id}>{p.nome}{p.restricao && `: ${p.restricao}`}</li>)}</ul></div>)}</section>
    </>
  );
}
