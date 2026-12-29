import { useEffect, useRef, useState } from 'react';
import { abrirGrupos, avisoDeGrupos, contagem, lerLista, listaVazia, lugares, paraWhatsApp, primeiroNome, semPrefixo } from '../../lib/festa.js';
import { conviteDe, oQueMudou } from '../../lib/reenvio.js';
import { foraDoContrato, juntar } from '../../lib/frases.js';
import { chaveDe } from '../../lib/salao.js';
import { Pt } from '../Marca.jsx';
import { Formulario } from './Janela.jsx';
import { Icone } from './pecas.jsx';

export const linkDoConvite = (evento, c) => evento.id === 'exemplo' ? `${location.origin}/casamento` : `${location.origin}/c/${evento.endereco}/${c.codigo}`;
export const recadoDoConvite = (evento, c) => `Oi, ${c.nome}! Este é o convite do casamento de ${semPrefixo(evento.nome)}. ${c.pessoas.length > 1 ? 'Respondam por aqui se vão' : 'Responda por aqui se vai'}: ${linkDoConvite(evento, c)}`;

export function NovosConvites({ agir }) {
  const [texto, setTexto] = useState(''), n = lerLista(texto), grupos = avisoDeGrupos(texto);
  return <Formulario botao="Pôr na lista" enviar={(c) => agir('/convites', { ...c, lista: abrirGrupos(c.lista) })}>
    <label>Um convite por linha<textarea name="lista" rows="7" onChange={(e) => setTexto(e.target.value)} data-foco="" placeholder={'Vó Dita, Seu Osmar\nTia Nice\nJúlia, Caio, Bento'} required /><small>Quem vai junto fica na mesma linha, separado por vírgula. Dá para colar uma lista pronta.</small></label>
    <p className="miudo" role="status">{n.convites > 0 && `${n.convites} ${n.convites === 1 ? 'convite' : 'convites'}, ${n.pessoas} ${n.pessoas === 1 ? 'pessoa' : 'pessoas'}.`}{grupos && ` ${grupos} Se souberem os nomes, escrevam no lugar.`}</p></Formulario>;
}

const iniciais = (nome) => { const p = nome.trim().split(/\s+/); return (p[0][0] + (p.length > 1 ? p.at(-1)[0] : '')).toUpperCase(); };
const verbo = (n, um, varios) => (n === 1 ? um : varios);
/** "Vó Dita vai. Seu Osmar não respondeu." */
function comoEsta(pessoas) {
  const de = (r) => pessoas.filter((p) => p.resposta === r).map((p) => primeiroNome(p.nome)), [vao, nao, faltam] = ['Vai', 'NaoVai', 'Pendente'].map(de), so = pessoas.length === 1;
  if (faltam.length === pessoas.length) return so ? 'Não respondeu' : 'Ninguém respondeu';
  if (vao.length === pessoas.length) return so ? 'Vai' : 'Todos vão';
  if (nao.length === pessoas.length) return so ? 'Não vai' : 'Ninguém vai';
  return [vao.length && `${juntar(vao)} ${verbo(vao.length, 'vai', 'vão')}`, nao.length && `${juntar(nao)} não ${verbo(nao.length, 'vai', 'vão')}`, faltam.length && `${juntar(faltam)} não ${verbo(faltam.length, 'respondeu', 'responderam')}`].filter(Boolean).join('. ');
}

function Convite({ d, c, novo, lembrar, abrir, fazer }) {
  const pendentes = c.pessoas.filter((p) => p.resposta === 'Pendente'), sentados = pendentes.filter((p) => p.mesaId), so = c.pessoas.length === 1;
  // Vai só a resposta, com a que estava na tela: se o convidado respondeu neste instante, a dele não some.
  const [id] = useState(() => crypto.randomUUID?.()), como = conviteDe(c), mudar = (l, era) => ({ id, ...oQueMudou(como, {}), ...Object.fromEntries(l.flatMap(([p, r]) => [[`r_${p.id}`, r], [`de_r_${p.id}`, era]])) });
  /** Quem não vai perde a cadeira. Desfazer devolve a resposta e, se ninguém sentou nela, a cadeira também. */
  const voltar = async (r) => {
    const levantou = r === 'NaoVai' && sentados.length > 0;
    if (await fazer(`/convites/${c.id}`, mudar(pendentes.map((p) => [p, 'Pendente']), r), { recado: levantou ? '' : 'Voltou como estava.' }) && levantou) await fazer('/lugares', Object.fromEntries(sentados.map((p) => [`l_${p.id}`, chaveDe(p.mesaId, p.cadeira)])), { recado: 'Voltou como estava, com a cadeira.' });
  };
  const responder = (r) => fazer(`/convites/${c.id}`, mudar(pendentes.map((p) => [p, r]), 'Pendente'), { recado: `${c.nome}: ${r === 'Vai' ? (so ? 'vai' : 'vão') : so ? 'não vai' : 'não vão'}.`, desfazer: () => voltar(r) });
  // "Vão" e "Não vão" somem depois do toque: quem usa o teclado continua neste convite.
  const linha = useRef(null), tocou = useRef(false);
  useEffect(() => { if (tocou.current && !pendentes.length) { tocou.current = false; if (document.activeElement === document.body) linha.current.querySelector('.convite-quem').focus({ preventScroll: true }); } });
  return <li ref={linha} id={`v-${c.id}`} data-novo={novo ? '' : undefined}>
    <span className="pessoas" aria-hidden="true" data-mais={c.pessoas.length > 2 ? `+${c.pessoas.length - 2}` : undefined}>{c.pessoas.slice(0, 5).map((p) => <i key={p.id} data-resposta={p.resposta} title={p.nome}>{iniciais(p.nome)}</i>)}{c.pessoas.length > 5 && <i>+{c.pessoas.length - 5}</i>}</span>
    <button type="button" className="convite-quem" onClick={() => abrir({ tipo: 'convite', id: c.id })}><strong>{c.nome}</strong><span>{comoEsta(c.pessoas)}</span>{c.recado && <q>{c.recado}</q>}</button>
    <div className="convite-acoes">{pendentes.length > 0 && <><button className="vai" onClick={() => { tocou.current = true; responder('Vai'); }}><Icone nome="certo" />{pendentes.length > 1 ? 'Vão' : 'Vai'}</button><button className="nao-vai" onClick={() => { tocou.current = true; responder('NaoVai'); }}><Icone nome="nao" />{pendentes.length > 1 ? 'Não vão' : 'Não vai'}</button>{lembrar && d.evento.publicado && <a className="quieto" href={paraWhatsApp(recadoDoConvite(d.evento, c))} target="_blank" rel="noreferrer" aria-label={`Mandar no WhatsApp: ${c.nome}`}><Icone nome="conversa" />WhatsApp</a>}</>}</div>
  </li>;
}

/** Outra tela pode pedir a lista já filtrada: quem vai mandar os convites cai em quem ainda não respondeu. */
export const abrirEm = { filtro: null };
export default function Convidados({ d, s, abrir, ir, fazer, agir }) {
  const [pedido] = useState(() => { const f = abrirEm.filtro; abrirEm.filtro = null; return f && d.convites.some((c) => c.pessoas.some((p) => p.resposta === f)) ? f : null; }), [filtro, setFiltro] = useState(pedido ?? 'Todos'), [busca, setBusca] = useState(''), [novo, setNovo] = useState(''), [junto, setJunto] = useState(''), nome = useRef(null), [copiou, setCopiou] = useState(false), [indo, setIndo] = useState(false), [chegou, setChegou] = useState(null), envio = useRef({}), [todos, setTodos] = useState(false), [pondo, setPondo] = useState(false), lista = useRef(null);
  useEffect(() => { if (pedido) setTimeout(() => document.querySelector('.a-lista')?.scrollIntoView({ block: 'start' }), 60); }, []);
  const simples = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const n = contagem(d.convites), mesa = lugares(d.convites, s.festa), restricoes = d.convites.flatMap((c) => c.pessoas).filter((p) => p.resposta === 'Vai' && p.restricao);
  if (!d.convites.length) return <><header className="cabeca-da-tela"><h1>Quem não pode faltar?</h1><p>Comecem por essas pessoas. As outras vocês põem depois.</p></header><div className="primeiros"><div className="cartao folha-solta"><NovosConvites agir={agir} /></div><img src="/fotos/avo-riso-1280.webp" alt="" /></div></>;
  const filtrar = (c) => filtro === 'Todos' || c.pessoas.some((p) => p.resposta === filtro);
  const inteira = filtro === 'Todos' && !busca, visiveis = d.convites.filter(filtrar).filter((c) => simples([c.nome, ...c.pessoas.map((p) => p.nome)].join(' ')).includes(simples(busca)));
  const escrito = [novo, ...junto.split(/[,;\n]| e /)].map((x) => x.trim()).filter(Boolean).join(', '), grupos = avisoDeGrupos(escrito);
  // Um envio por vez, e o mesmo id até dar certo: dois toques, ou a conexão que caiu, não põem a mesma pessoa duas vezes.
  const por = async (e) => {
    e.preventDefault(); if (!novo.trim() || envio.current.indo) return;
    const quem = abrirGrupos(escrito);
    if (envio.current.quem !== quem) envio.current = { quem, id: crypto.randomUUID?.() };
    envio.current.indo = true; setIndo(true);
    if (await fazer('/convites', { lista: quem, id: envio.current.id }, { recado: '' })) { envio.current = {}; setNovo(''); setJunto(''); nome.current?.focus(); setChegou({ quem, eram: d.convites.map((c) => c.id) }); }
    envio.current.indo = false; setIndo(false);
  };
  const recemChegado = chegou && d.convites.find((c) => !chegou.eram.includes(c.id));
  const verNaLista = () => { setFiltro('Todos'); setTodos(true); setBusca(''); setTimeout(() => document.getElementById(`v-${recemChegado.id}`)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 60); };
  const buffet = [`Confirmados até agora: ${n.vao} de ${n.total}.`, ...(restricoes.length ? ['', 'Não comem:', ...restricoes.map((p) => `${p.nome}: ${p.restricao}`)] : [])].join('\n');
  const mostra = todos || visiveis.length <= 12 ? visiveis : visiveis.slice(0, 10), rever = (f) => { setFiltro(f); setTodos(false); };
  return (
    <>
      <header className="cabeca-da-tela"><h1>{n.vao ? <>{n.vao} {verbo(n.vao, 'pessoa vai', 'pessoas vão')}<Pt /></> : <>{n.total} {verbo(n.total, 'pessoa', 'pessoas')} na lista<Pt /></>}</h1>
        <p>{n.faltam > 0 && `${n.faltam} ainda não ${verbo(n.faltam, 'respondeu', 'responderam')}. `}{mesa ? mesa.item.aMais ? foraDoContrato(mesa.item) : mesa.item.contratado ? `O contrato de “${mesa.item.nome}” já está fechado: o valor não muda sozinho quando alguém avisa que não vai.` : `Quem avisa que não vai sai da conta de “${mesa.item.nome}” na hora.` : 'Liguem o jantar a esta lista para ver quem já tem lugar.'}</p>
        <div className="botoes"><button className="botao" aria-expanded={pondo} onClick={() => { setPondo(!pondo); if (!pondo) setTimeout(() => nome.current?.focus(), 30); }}><Icone nome={pondo ? 'nao' : 'mais'} />{pondo ? 'Fechar' : 'Pôr gente na lista'}</button>{n.faltam > 0 && d.evento.publicado && <button className="quieto" onClick={() => { rever('Pendente'); setBusca(''); document.querySelector('.a-lista').scrollIntoView({ block: 'start' }); }}>Mandar a quem não respondeu</button>}{!mesa && <button className="quieto" onClick={() => abrir({ tipo: 'jantar' })}>Ligar o jantar à lista</button>}</div></header>
      {pondo && <section className="cartao por-gente"><form onSubmit={por}><label>Nome<input ref={nome} value={novo} maxLength="80" onChange={(e) => setNovo(e.target.value)} placeholder="Ex.: Tia Rita" required /></label>
          <label>Quem vai junto? <small>Opcional, separado por vírgula</small><input value={junto} maxLength="500" onChange={(e) => setJunto(e.target.value)} placeholder="Ex.: Paulo, Bia" /></label>
          {grupos && <p className="miudo" role="status">{grupos} Se souberem os nomes, escrevam no lugar.</p>}
          <div className="botoes"><button className="botao" disabled={!novo.trim() || indo}>{indo ? 'Pondo' : 'Pôr na lista'}</button><button type="button" className="quieto" onClick={() => abrir({ tipo: 'convites' })}>Colar uma lista pronta</button></div></form>
        {recemChegado && <p className="chegou" role="status"><span><b>{recemChegado.nome}</b> está na lista.</span><button className="elo" onClick={verNaLista}>Ver</button></p>}</section>}
      {!d.evento.publicado && <p className="faixa">Os links dos convites só abrem depois que o convite estiver no ar. <button className="elo" onClick={() => ir('site')}>Preparar o convite</button></p>}
      <section className="a-lista"><h2 className="so-leitor">A lista</h2><header><div className="filtros" role="group" aria-label="Mostrar">{[['Todos', d.convites.length && n.total, 'Todos'], ['Vai', n.vao, 'Vão'], ['Pendente', n.faltam, 'Sem resposta'], ['NaoVai', n.nao, 'Não vão']].filter((x) => x[1]).map(([id, quantos, texto]) => <button key={id} type="button" aria-pressed={filtro === id} onClick={() => rever(id)}>{texto} <b>{quantos}</b></button>)}</div>
        <label className="procurar-nome"><Icone nome="procurar" /><span className="so-leitor">Procurar por nome</span><input type="search" placeholder="Procurar por nome" value={busca} onChange={(e) => setBusca(e.target.value)} /></label></header>
        {!inteira && <p className="so-leitor" role="status">{visiveis.length} {verbo(visiveis.length, 'convite', 'convites')}.</p>}
        <ol className="convites" ref={lista}>{mostra.map((c) => <Convite key={c.id} d={d} c={c} lembrar={filtro === 'Pendente'} novo={recemChegado === c} abrir={abrir} fazer={fazer} />)}</ol>
        {mostra.length < visiveis.length && <button className="quieto ver-todos" onClick={() => { const eram = mostra.length; setTodos(true); setTimeout(() => lista.current?.children[eram]?.querySelector('.convite-quem').focus({ preventScroll: true }), 30); }}>Ver os {visiveis.length} convites</button>}
        {!visiveis.length && <p className="vazio">{listaVazia(busca, filtro)} <button className="elo" onClick={() => { rever('Todos'); setBusca(''); }}>Ver a lista inteira</button></p>}</section>
      <details className="recolhido para-o-buffet"><summary>Para avisar o buffet: {n.vao} {verbo(n.vao, 'confirmada', 'confirmadas')}{restricoes.length > 0 && `, ${restricoes.length} com restrição`}</summary>
        {restricoes.length ? <ul>{restricoes.map((p) => <li key={p.id}><strong>{p.nome}</strong><span>{p.restricao}</span></li>)}</ul> : <p>Ninguém avisou que não come alguma coisa.</p>}
        <button type="button" className="quieto" onClick={() => navigator.clipboard?.writeText(buffet).then(() => setCopiou(true), () => {})}><Icone nome={copiou ? 'certo' : 'copiar'} />{copiou ? 'Copiado' : 'Copiar para mandar'}</button></details>
    </>
  );
}
