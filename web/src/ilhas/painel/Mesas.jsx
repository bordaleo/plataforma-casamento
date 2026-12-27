import '../../estilos/salao.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { contagem, mesasAcesas } from '../../lib/festa.js';
import { cabe, chaveDe, encaixar, montar, ocupacao, sentarTodos, temLugares } from '../../lib/salao.js';
import { Pt } from '../Marca.jsx';
import Mapa from '../salao/Mapa.jsx';
import { Apagar, Formulario } from './Janela.jsx';
import { useFoco } from './pecas.jsx';

const novas = { Redonda: ['Mesa redonda', 8], Retangular: ['Mesa comprida', 10], Bar: ['Bar', 0], Bolo: ['Bolo', 0], Palco: ['Palco', 0], Pista: ['Pista', 0] };

function Mesa({ m, pecas, ocupadas, pegar, levantar, agir, fechar }) {
  const gente = Array.from({ length: m.lugares }, (_, k) => ocupadas.get(chaveDe(m.id, k))).filter(Boolean), livres = m.lugares - gente.length, restricoes = gente.filter((o) => o.pessoa.restricao);
  return (
    <>
      <header><h2>{m.nome}</h2><button type="button" className="quieto" onClick={fechar}>Ver o salão</button></header>
      {temLugares(m) && <p>{livres ? `${livres} ${livres === 1 ? 'lugar livre' : 'lugares livres'} de ${m.lugares}.` : 'Mesa cheia.'}{restricoes.length > 0 && ` Para o buffet: ${restricoes.map((o) => `${o.pessoa.nome} (${o.pessoa.restricao.toLowerCase()})`).join(', ')}.`}</p>}
      <ul className="sentados">{gente.map((o) => <li key={o.pessoa.id} data-estado={o.estado}><button type="button" className="abrir" onClick={() => pegar(o.pessoa.id)}><strong>{o.pessoa.nome}</strong><span>{o.estado === 'confirmada' ? 'confirmou' : 'ainda não respondeu'}</span></button><button type="button" className="quieto" onClick={() => levantar(o.pessoa.id)} aria-label={`Tirar ${o.pessoa.nome} da mesa`}>Tirar</button></li>)}</ul>
      <details key={m.id}><summary>Mudar {temLugares(m) ? 'a mesa' : 'a peça'}</summary>
        <Formulario botao="Salvar" enviar={({ id, ...c }) => {
          if (!temLugares(m) || Number(c.lugares) === m.lugares) return agir(`/salao/${m.id}`, c);
          // Mesa maior ocupa mais espaço: ela procura o lugar livre mais perto, em vez de subir na vizinha.
          const nova = { ...m, lugares: Number(c.lugares) }, onde = encaixar(nova, m.x, m.y, pecas);
          if (!cabe({ ...nova, ...onde }, pecas)) throw new Error(`Com ${c.lugares} lugares, esta mesa não cabe aqui. Afastem as vizinhas.`);
          return agir(`/salao/${m.id}`, { ...c, ...onde });
        }}><label>Nome<input name="nome" maxLength="40" defaultValue={m.nome} required /></label>
          {temLugares(m) && <label>Lugares<input name="lugares" type="number" min="1" max="20" defaultValue={m.lugares} required /><small>Se diminuir, quem ficar sem cadeira volta para a lista.</small></label>}</Formulario>
        <Apagar pergunta={gente.length ? 'Quem está nela volta para a lista de quem falta sentar.' : 'Ela sai do salão.'} confirma="Tirar" agir={async () => { await agir(`/salao/${m.id}/excluir`); fechar(); }}>Tirar do salão</Apagar></details>
    </>
  );
}

export default function Mesas({ d, s, agir, fazer, abrir, ir }) {
  const [foco, setFoco] = useState(null), [quem, setQuem] = useState(null), [arrumar, setArrumar] = useState(false), [indo, setIndo] = useState(false), mapa = useRef(null), envio = useRef({}), lado = useRef(null), barra = useRef(null), noAr = useRef(null);
  useFoco(lado);
  /** Um envio por vez, com o mesmo número até dar certo: dois toques não põem duas peças. */
  const porPecas = async (novas, inicio) => {
    if (indo) return;
    const conteudo = JSON.stringify(novas); if (envio.current.conteudo !== conteudo || pecas.some((p) => p.id === envio.current.id)) envio.current = { conteudo, id: crypto.randomUUID() };
    setIndo(true);
    if (await fazer('/salao', { id: envio.current.id, pecas: conteudo, ...(inicio && { inicio: 'sim' }) })) envio.current = {};
    setIndo(false);
  };
  // No celular a lista fica embaixo do mapa: ao escolher um nome, o mapa volta para a tela.
  useEffect(() => { if (quem && mapa.current && matchMedia('(max-width: 1020px)').matches) { const r = mapa.current.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight / 3) mapa.current.scrollIntoView({ block: 'start' }); } else if (quem) barra.current?.scrollIntoView({ block: 'nearest' }); }, [quem]);
  const pecas = d.salao ?? [], n = contagem(d.convites), vem = n.total - n.nao;
  const ocupadas = useMemo(() => ocupacao(d.convites, pecas), [d]), acesas = useMemo(() => mesasAcesas(d, s, ocupadas), [d]);
  const estados = useMemo(() => new Map([...ocupadas].map(([k, o]) => [k, quem !== o.pessoa.id ? o.estado : o.estado === 'confirmada' ? 'escolhida' : 'chamada'])), [ocupadas, quem]);
  const nomes = useMemo(() => new Map([...ocupadas].map(([k, o]) => [k, o.pessoa.nome])), [ocupadas]);
  const deTodos = d.convites.flatMap((c) => c.pessoas), pessoa = deTodos.find((p) => p.id === quem), sentadas = new Set([...ocupadas.values()].map((o) => o.pessoa.id));
  const emPe = d.convites.map((c) => ({ c, pessoas: c.pessoas.filter((p) => p.resposta !== 'NaoVai' && !sentadas.has(p.id)) })).filter((x) => x.pessoas.length), faltam = emPe.reduce((t, x) => t + x.pessoas.length, 0);
  const cadeiras = pecas.reduce((t, m) => t + (m.lugares || 0), 0), mesa = pecas.find((m) => m.id === foco);

  if (!cadeiras) return <header className="cabeca-da-tela"><h1>Quem senta com quem?</h1>
    <p>{vem ? `A lista tem ${vem} ${vem === 1 ? 'pessoa' : 'pessoas'}. A gente põe as mesas em volta da pista, e vocês mudam o que quiserem.` : 'Montem o salão agora ou comecem pela lista de convidados.'}</p>
    <div className="botoes"><button className="botao" disabled={indo} onClick={() => porPecas(montar(vem || 80).filter((p) => temLugares(p) || !pecas.some((q) => q.tipo === p.tipo)), true)}>Montar o salão</button>{!vem && <button className="quieto" onClick={() => ir('convidados')}>Ir para a lista</button>}</div></header>;

  const cadeiraDe = (p) => (sentadas.has(p.id) ? chaveDe(p.mesaId, p.cadeira) : '');
  /** Vai junto de onde esta tela acha que cada pessoa sai: se alguém já mexeu, o servidor recusa em vez de bagunçar. */
  const pedir = async (campos, opcoes) => { if (noAr.current) return false; try { return await (noAr.current = fazer('/lugares', campos, opcoes)); } finally { noAr.current = null; } };   // o segundo toque espera o primeiro
  const mudar = (lugares, opcoes) => pedir(Object.fromEntries(Object.entries(lugares).flatMap(([id, l]) => [[`l_${id}`, l], [`de_${id}`, cadeiraDe(deTodos.find((p) => p.id === id))]])), opcoes);
  const levantar = (id) => mudar({ [id]: '' });
  const sentar = async (id, mesaId, cadeira) => {
    const p = deTodos.find((x) => x.id === id), dono = ocupadas.get(chaveDe(mesaId, cadeira))?.pessoa;
    if (dono?.id === id) return setQuem(null);
    const novo = chaveDe(mesaId, cadeira), antigo = cadeiraDe(p);
    // Cadeira ocupada: os dois trocam de lugar; se quem chega estava em pé, o outro volta para a lista, e a tela diz isso.
    if (dono?.resposta === 'Vai' && !confirm(`${dono.nome} já confirmou presença e está nesta cadeira. ${antigo ? 'Trocar os dois de lugar?' : `Pôr ${p.nome} no lugar?`}`)) return;
    // Quem veio da lista chama o próximo nome; quem só trocou de cadeira, não.
    const proximo = dono ? (antigo ? null : dono.id) : antigo ? null : emPe.flatMap((x) => x.pessoas).find((x, i, l) => l[i - 1]?.id === id)?.id ?? null;
    const desfazer = async () => { while (noAr.current) await noAr.current; await pedir({ [`l_${id}`]: antigo, [`de_${id}`]: novo, [`l_${dono.id}`]: novo, [`de_${dono.id}`]: antigo }, { recado: 'Tudo como estava.' }); setQuem(null); };
    const ok = await mudar({ [id]: novo, ...(dono && { [dono.id]: antigo }) }, dono ? { recado: antigo ? `${p.nome} e ${dono.nome} trocaram de lugar.` : `${p.nome} ficou no lugar de ${dono.nome}, que voltou para a lista.`, desfazer } : proximo ? { recado: '' } : undefined);
    setQuem((agora) => (agora !== id ? agora : ok ? proximo : id));   // recusado: a pergunta continua sobre a mesma pessoa
  };
  const tocarCadeira = (mesaId, cadeira) => {
    if (pessoa) return sentar(pessoa.id, mesaId, cadeira);
    const dono = ocupadas.get(chaveDe(mesaId, cadeira));
    if (dono) { setArrumar(false); setQuem(dono.pessoa.id); } else setFoco(mesaId);
  };
  const por = (tipo) => { const [nome, lug] = novas[tipo], base = { id: 'nova', tipo, lugares: lug, x: 0, y: 6, giro: 0 }; porPecas([{ ...base, id: undefined, nome: lug ? `Mesa ${pecas.filter(temLugares).length + 1}` : nome, ...encaixar(base, 0, 6, pecas) }]); };
  const cartao = (id) => { const m = pecas.find((x) => x.id === id), g = [...ocupadas].filter(([k]) => k.startsWith(id + ':')).map(([, o]) => o); return m && <><strong>{m.nome}</strong>{temLugares(m) && <span>{g.length ? `${g.filter((o) => o.estado === 'confirmada').length} de ${m.lugares} confirmados` : `${m.lugares} lugares livres`}</span>}</>; };
  return (
    <>
      <header className="cabeca-da-tela"><h1>{faltam ? `Falta sentar ${faltam}` : 'Todo mundo tem lugar'}<Pt /></h1>
        <div className="botoes">{faltam > 0 && <button className="botao" onClick={() => { const l = sentarTodos(d.convites, pecas); if (Object.keys(l).length) { setQuem(null); pedir({ emPe: 'sim', ...Object.fromEntries(Object.entries(l).map(([k, v]) => [`l_${k}`, v])) }); } else abrir({ tipo: 'sem-cadeira' }); }}>Sentar todo mundo</button>}
          <button className="quieto" aria-pressed={arrumar} onClick={() => { setArrumar(!arrumar); setFoco(null); setQuem(null); }}>{arrumar ? 'Pronto' : 'Arrumar as mesas'}</button></div></header>
      {cadeiras < vem && <p className="faixa">Há {cadeiras} cadeiras para {vem} pessoas. Ponham mais uma mesa em “Arrumar as mesas”.</p>}
      <div className="salao-do-casal" ref={mapa}>
        <Mapa pecas={pecas} estados={estados} acesas={acesas} nomes={nomes} cartao={cartao} foco={foco} aoFocar={setFoco} aoCadeira={tocarCadeira} sentando={pessoa?.id} aoMover={arrumar ? (id, x, y) => fazer(`/salao/${id}`, { x, y }) : undefined} planta={arrumar} />
        <aside className="ao-lado" ref={lado}>
          {pessoa && <p ref={barra} className="aviso quem-senta-agora" role="status"><span>Onde <strong>{pessoa.nome}</strong> senta? Toquem em uma cadeira.</span> <button type="button" className="elo" onClick={() => setQuem(null)}>Parar</button></p>}
          {arrumar ? <><h2>Arrumar</h2><p>Toquem em uma peça e arrastem. Para pôr outra:</p><div className="por-peca">{Object.entries(novas).map(([t, [nome]]) => <button key={t} type="button" className="quieto" disabled={indo} onClick={() => por(t)}>{nome}</button>)}</div>{mesa && <Mesa m={mesa} pecas={pecas} ocupadas={ocupadas} pegar={(id) => { setArrumar(false); setQuem(id); }} levantar={levantar} agir={agir} fechar={() => setFoco(null)} />}</>
            : mesa ? <Mesa m={mesa} pecas={pecas} ocupadas={ocupadas} pegar={setQuem} levantar={levantar} agir={agir} fechar={() => setFoco(null)} />
            : faltam ? <><h2>Ainda em pé</h2><p>Toquem em um nome e depois em uma cadeira.</p><ul className="em-pe">{emPe.map(({ c, pessoas }) => <li key={c.id}>{pessoas.map((p) => <button key={p.id} type="button" aria-pressed={quem === p.id} onClick={() => setQuem(quem === p.id ? null : p.id)}>{p.nome}</button>)}</li>)}</ul></>
            : <><h2>Tudo no lugar</h2><p>Toquem em uma mesa para ver quem está nela. Quando alguém confirma, a cadeira fica verde. A vela acende quando o que vocês juntaram já paga aquela mesa.</p></>}
        </aside>
      </div>
      <div className="depois-do-mapa"><button className="elo" onClick={() => abrir({ tipo: 'regras' })}>Quem escolhe o lugar</button><button className="elo" onClick={() => print()}>Imprimir a lista das mesas</button></div>
      <section className="para-imprimir"><h2>Mesas</h2>{pecas.filter(temLugares).map((m) => <div key={m.id}><h3>{m.nome}</h3><ul>{Array.from({ length: m.lugares }, (_, k) => ocupadas.get(chaveDe(m.id, k))?.pessoa).filter(Boolean).map((p) => <li key={p.id}>{p.nome}{p.restricao && `: ${p.restricao}`}</li>)}</ul></div>)}</section>
    </>
  );
}
