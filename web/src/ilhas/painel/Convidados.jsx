import { useEffect, useRef, useState } from 'react';
import { abrirGrupos, avisoDeGrupos, contagem, lerLista, listaVazia, lugares, paraWhatsApp, primeiroNome, semPrefixo } from '../../lib/festa.js';
import { conviteDe, oQueMudou } from '../../lib/reenvio.js';
import { foraDoContrato, juntar } from '../../lib/frases.js';
import { chaveDe } from '../../lib/salao.js';
import { Pt, useVar } from '../Marca.jsx';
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

function Convite({ d, c, novo, abrir, fazer }) {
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
  useEffect(() => { if (tocou.current && !pendentes.length) { tocou.current = false; if (document.activeElement === document.body) linha.current.querySelector('.editar-convite').focus({ preventScroll: true }); } });
  return <li ref={linha} id={`v-${c.id}`} data-novo={novo ? '' : undefined}>
    <button type="button" className="pessoas" data-mais={c.pessoas.length > 2 ? `+${c.pessoas.length - 2}` : undefined} onClick={() => abrir({ tipo: 'convite', id: c.id })} aria-label={`Editar o convite de ${c.nome}`}>{c.pessoas.slice(0, 5).map((p) => <i key={p.id} data-resposta={p.resposta} title={p.nome}>{iniciais(p.nome)}</i>)}{c.pessoas.length > 5 && <i>+{c.pessoas.length - 5}</i>}</button>
    <div className="convite-quem"><strong>{c.nome}</strong><p>{comoEsta(c.pessoas)}</p>{c.recado && <q>{c.recado}</q>}</div>
    <div className="convite-acoes">{pendentes.length > 0 && <><button className="vai" onClick={() => { tocou.current = true; responder('Vai'); }}><Icone nome="certo" />{pendentes.length > 1 ? 'Vão' : 'Vai'}</button><button className="nao-vai" onClick={() => { tocou.current = true; responder('NaoVai'); }}><Icone nome="nao" />{pendentes.length > 1 ? 'Não vão' : 'Não vai'}</button>{d.evento.publicado && <a className="quieto" href={paraWhatsApp(recadoDoConvite(d.evento, c))} target="_blank" rel="noreferrer">WhatsApp</a>}</>}
      <button className="quieto editar-convite" onClick={() => abrir({ tipo: 'convite', id: c.id })} aria-label={`Editar ${c.nome}`}><Icone nome="lapis" />Editar</button></div>
  </li>;
}

/** Uma fatia da barra de respostas: o tamanho é a parte dela, e tocar filtra a lista. */
const Fatia = ({ id, quantos, nome, filtro, setFiltro }) => <button type="button" ref={useVar('--peso', quantos)} data-fatia={id} aria-pressed={filtro === id} onClick={() => setFiltro(filtro === id ? 'Todos' : id)}><b>{quantos}</b><span>{nome}</span></button>;

export default function Convidados({ d, s, abrir, ir, fazer, agir }) {
  const [filtro, setFiltro] = useState('Todos'), [busca, setBusca] = useState(''), [novo, setNovo] = useState(''), [junto, setJunto] = useState(''), nome = useRef(null), [copiou, setCopiou] = useState(false), [indo, setIndo] = useState(false), [chegou, setChegou] = useState(null), envio = useRef({});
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
  const verNaLista = () => { setFiltro('Todos'); setBusca(''); setTimeout(() => document.getElementById(`v-${recemChegado.id}`)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 60); };
  const buffet = [`Confirmados até agora: ${n.vao} de ${n.total}.`, ...(restricoes.length ? ['', 'Não comem:', ...restricoes.map((p) => `${p.nome}: ${p.restricao}`)] : [])].join('\n'), fatias = [['Vai', n.vao, verbo(n.vao, 'vai', 'vão')], ['Pendente', n.faltam, verbo(n.faltam, 'não respondeu', 'não responderam')], ['NaoVai', n.nao, verbo(n.nao, 'não vai', 'não vão')]].filter((x) => x[1]);
  return (
    <>
      <header className="cabeca-da-tela"><h1>{n.vao ? <>{n.vao} {verbo(n.vao, 'pessoa vai', 'pessoas vão')}<Pt /></> : <>{n.total} {verbo(n.total, 'pessoa', 'pessoas')} na lista<Pt /></>}</h1>
        <p>{mesa ? mesa.item.aMais ? foraDoContrato(mesa.item) : mesa.item.contratado ? `O contrato de “${mesa.item.nome}” já está fechado: o valor não muda sozinho quando alguém avisa que não vai.` : `Quem avisa que não vai sai da conta de “${mesa.item.nome}” na hora.` : 'Liguem o jantar a esta lista para ver quem já tem lugar.'}</p>
        <div className="respostas" role="group" aria-label="Mostrar só quem">{fatias.map(([id, quantos, nome]) => <Fatia key={id} id={id} quantos={quantos} nome={nome} filtro={filtro} setFiltro={setFiltro} />)}</div>
        {!mesa && <button className="quieto" onClick={() => abrir({ tipo: 'jantar' })}>Ligar o jantar à lista</button>}</header>
      {!d.evento.publicado && <p className="faixa">Os links dos convites só abrem depois que o site estiver no ar. <button className="elo" onClick={() => ir('site')}>Preparar o site</button></p>}
      <div className="dupla-de-cartoes">
        <section className="cartao por-gente"><h2><Icone nome="gente" />Pôr gente na lista</h2>
          <form onSubmit={por}><label>Nome<input ref={nome} value={novo} maxLength="80" onChange={(e) => setNovo(e.target.value)} placeholder="Ex.: Tia Rita" required /></label>
            <label>Quem vai junto? <small>Opcional, separado por vírgula</small><input value={junto} maxLength="500" onChange={(e) => setJunto(e.target.value)} placeholder="Ex.: Paulo, Bia" /></label>
            {grupos && <p className="miudo" role="status">{grupos} Se souberem os nomes, escrevam no lugar.</p>}
            <div className="botoes"><button className="botao" disabled={!novo.trim() || indo}><Icone nome="mais" />{indo ? 'Pondo' : 'Pôr na lista'}</button><button type="button" className="quieto" onClick={() => abrir({ tipo: 'convites' })}>Colar uma lista pronta</button></div></form>
          {recemChegado && <p className="chegou" role="status"><span><b>{recemChegado.nome}</b> está na lista.</span><button className="elo" onClick={verNaLista}>Ver</button></p>}</section>
        <section className="cartao para-o-buffet"><h2><Icone nome="prato" />Para avisar o buffet</h2>
          <p className="quantos-vao"><b>{n.vao}</b> {verbo(n.vao, 'pessoa confirmada', 'pessoas confirmadas')}{n.faltam > 0 && `, ${n.faltam} sem resposta`}</p>
          {restricoes.length ? <ul>{restricoes.map((p) => <li key={p.id}><strong>{p.nome}</strong><span>{p.restricao}</span></li>)}</ul> : <p>Ninguém avisou que não come alguma coisa.</p>}
          <button type="button" className="quieto" onClick={() => navigator.clipboard?.writeText(buffet).then(() => setCopiou(true), () => {})}><Icone nome={copiou ? 'certo' : 'copiar'} />{copiou ? 'Copiado' : 'Copiar para mandar'}</button></section>
      </div>
      <section className="a-lista"><header><h2 className="subtitulo">A lista</h2><label className="procurar-nome"><Icone nome="procurar" /><span className="so-leitor">Procurar por nome</span><input type="search" placeholder="Procurar por nome" value={busca} onChange={(e) => setBusca(e.target.value)} /></label></header>
        <div className="filtros" role="group" aria-label="Mostrar">{[['Todos', d.convites.length && n.total, 'Todos'], ['Vai', n.vao, 'Vão'], ['Pendente', n.faltam, 'Sem resposta'], ['NaoVai', n.nao, 'Não vão']].filter((x) => x[1]).map(([id, quantos, texto]) => <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{texto} <b>{quantos}</b></button>)}</div>
        {!inteira && <p className="so-leitor" role="status">{visiveis.length} {verbo(visiveis.length, 'convite', 'convites')}.</p>}
        <ol className="convites">{visiveis.map((c) => <Convite key={c.id} d={d} c={c} novo={recemChegado === c} abrir={abrir} fazer={fazer} />)}</ol>
        {!visiveis.length && <p className="vazio">{listaVazia(busca, filtro)} <button className="elo" onClick={() => { setFiltro('Todos'); setBusca(''); }}>Ver a lista inteira</button></p>}</section>
    </>
  );
}
