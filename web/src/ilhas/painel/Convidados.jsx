import { useRef, useState } from 'react';
import { reais } from '../../lib/contas.js';
import { contagem, lerLista, lugares, paraWhatsApp, primeiroNome, semPrefixo } from '../../lib/festa.js';
import { foraDoContrato, juntar } from '../../lib/frases.js';
import { chaveDe } from '../../lib/salao.js';
import { Pt, useVar } from '../Marca.jsx';
import { Formulario } from './Janela.jsx';
import { Icone, Subir } from './pecas.jsx';

export const linkDoConvite = (evento, c) => evento.id === 'exemplo' ? `${location.origin}/casamento` : `${location.origin}/c/${evento.endereco}/${c.codigo}`;
export const recadoDoConvite = (evento, c) => `Oi, ${c.nome}! Este é o convite do casamento de ${semPrefixo(evento.nome)}. ${c.pessoas.length > 1 ? 'Respondam por aqui se vão' : 'Responda por aqui se vai'}: ${linkDoConvite(evento, c)}`;

export function NovosConvites({ agir }) {
  const [texto, setTexto] = useState(''), n = lerLista(texto);
  return <Formulario botao="Pôr na lista" enviar={(c) => agir('/convites', c)}>
    <label>Um convite por linha<textarea name="lista" rows="7" onChange={(e) => setTexto(e.target.value)} data-foco="" placeholder={'Vó Dita, Seu Osmar\nTia Nice\nJúlia, Caio, Bento'} required /><small>Quem vai junto fica na mesma linha, separado por vírgula. Dá para colar uma lista pronta.</small></label>
    <p className="miudo" role="status">{n.convites > 0 && `${n.convites} ${n.convites === 1 ? 'convite' : 'convites'}, ${n.pessoas} ${n.pessoas === 1 ? 'pessoa' : 'pessoas'}.`}</p></Formulario>;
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

function Convite({ d, c, n, novo, lugar, primeiro, inteira, abrir, fazer }) {
  const pendentes = c.pessoas.filter((p) => p.resposta === 'Pendente'), sentados = pendentes.filter((p) => p.mesaId), so = c.pessoas.length === 1;
  // O nome vai junto porque o servidor só mexe em quem veio no envio.
  const mudar = (l) => ({ nome: c.nome, ...Object.fromEntries(l.flatMap(([p, r]) => [[`p_${p.id}`, p.nome], [`r_${p.id}`, r]])) });
  /** Quem não vai perde a cadeira. Desfazer devolve a resposta e, se ninguém sentou nela, a cadeira também. */
  const voltar = async (r) => {
    const levantou = r === 'NaoVai' && sentados.length > 0;
    if (await fazer(`/convites/${c.id}`, mudar(pendentes.map((p) => [p, 'Pendente'])), { recado: levantou ? '' : 'Voltou como estava.' }) && levantou) await fazer('/lugares', Object.fromEntries(sentados.map((p) => [`l_${p.id}`, chaveDe(p.mesaId, p.cadeira)])), { recado: 'Voltou como estava, com a cadeira.' });
  };
  const responder = (r) => fazer(`/convites/${c.id}`, mudar(pendentes.map((p) => [p, r])), { recado: `${c.nome}: ${r === 'Vai' ? (so ? 'vai' : 'vão') : so ? 'não vai' : 'não vão'}.`, desfazer: () => voltar(r) });
  return <li id={`v-${c.id}`} data-novo={novo ? '' : undefined}>
    {inteira && <span className="ordem" aria-hidden="true">{n}</span>}
    <button type="button" className="pessoas" data-mais={c.pessoas.length > 2 ? `+${c.pessoas.length - 2}` : undefined} onClick={() => abrir({ tipo: 'convite', id: c.id })} aria-label={`Editar o convite de ${c.nome}`}>{c.pessoas.slice(0, 5).map((p) => <i key={p.id} data-resposta={p.resposta} title={p.nome}>{iniciais(p.nome)}</i>)}{c.pessoas.length > 5 && <i>+{c.pessoas.length - 5}</i>}</button>
    <div className="convite-quem"><strong>{c.nome}</strong><p>{comoEsta(c.pessoas)}{lugar?.contam > 0 && lugar.tem < lugar.contam && inteira ? `. ${lugar.tem ? `${lugar.tem} de ${lugar.contam} já cabem` : so ? 'Ainda não cabe' : 'Ainda não cabem'}` : ''}</p>{c.recado && <q>{c.recado}</q>}</div>
    <div className="convite-acoes">{pendentes.length > 0 && <><button className="vai" onClick={() => responder('Vai')}><Icone nome="certo" />{pendentes.length > 1 ? 'Vão' : 'Vai'}</button><button className="nao-vai" onClick={() => responder('NaoVai')}><Icone nome="nao" />{pendentes.length > 1 ? 'Não vão' : 'Não vai'}</button>{d.evento.publicado && <a className="quieto" href={paraWhatsApp(recadoDoConvite(d.evento, c))} target="_blank" rel="noreferrer">WhatsApp</a>}</>}
      <button className="quieto" onClick={() => abrir({ tipo: 'convite', id: c.id })} aria-label={`Editar ${c.nome}`}><Icone nome="lapis" />Editar</button>{inteira && <Subir nome={c.nome} primeiro={primeiro} subir={() => fazer(`/convites/${c.id}/mover`, { para: 'cima' }, { recado: `${c.nome}: agora em ${n - 1}º na ordem.` })} />}</div>
  </li>;
}

/** Uma fatia da barra de respostas: o tamanho é a parte dela, e tocar filtra a lista. */
const Fatia = ({ id, quantos, nome, filtro, setFiltro }) => <button type="button" ref={useVar('--peso', quantos)} data-fatia={id} aria-pressed={filtro === id} onClick={() => setFiltro(filtro === id ? 'Todos' : id)}><b>{quantos}</b><span>{nome}</span></button>;

export default function Convidados({ d, s, abrir, ir, fazer, agir }) {
  const [filtro, setFiltro] = useState('Todos'), [busca, setBusca] = useState(''), [novo, setNovo] = useState(''), [copiou, setCopiou] = useState(false), [indo, setIndo] = useState(false), [chegou, setChegou] = useState(null), envio = useRef({});
  const simples = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const n = contagem(d.convites), mesa = lugares(d.convites, s.festa), restricoes = d.convites.flatMap((c) => c.pessoas).filter((p) => p.resposta === 'Vai' && p.restricao);
  if (!d.convites.length) return <><header className="cabeca-da-tela"><h1>Quem não pode faltar?</h1><p>Comecem por essas pessoas. A ordem da lista é a ordem em que cada uma ganha lugar conforme vocês guardam.</p></header><div className="primeiros"><div className="cartao folha-solta"><NovosConvites agir={agir} /></div><img src="/fotos/avo-riso-1280.webp" alt="" /></div></>;
  const filtrar = (c) => filtro === 'Todos' || c.pessoas.some((p) => p.resposta === filtro);
  const inteira = filtro === 'Todos' && !busca, visiveis = d.convites.filter(filtrar).filter((c) => simples([c.nome, ...c.pessoas.map((p) => p.nome)].join(' ')).includes(simples(busca)));
  const corte = mesa && (mesa.antes ? `Antes de “${mesa.item.nome}” ainda falta “${mesa.antes.item.nome}”: ${reais(mesa.antes.falta)}.` : `Até aqui, o jantar já está garantido: ${mesa.cabem === 1 ? 'cabe 1 pessoa' : `cabem ${mesa.cabem} pessoas`}. Para o próximo lugar faltam ${reais(mesa.falta)}.`);
  // Um envio por vez, e o mesmo id até dar certo: dois toques, ou a conexão que caiu, não põem a mesma pessoa duas vezes.
  const por = async (e) => {
    e.preventDefault(); const quem = novo.trim(); if (!quem || envio.current.indo) return;
    if (envio.current.quem !== quem) envio.current = { quem, id: crypto.randomUUID?.() };
    envio.current.indo = true; setIndo(true);
    if (await fazer('/convites', { lista: quem, id: envio.current.id }, { recado: '' })) { envio.current = {}; setNovo((t) => (t.trim() === quem ? '' : t)); setChegou({ quem, eram: d.convites.map((c) => c.id) }); }
    envio.current.indo = false; setIndo(false);
  };
  const recemChegado = chegou && d.convites.find((c) => !chegou.eram.includes(c.id));
  const verNaLista = () => { setFiltro('Todos'); setBusca(''); setTimeout(() => document.getElementById(`v-${recemChegado.id}`)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 60); };
  const buffet = restricoes.map((p) => `${p.nome}: ${p.restricao}`).join('\n'), fatias = [['Vai', n.vao, verbo(n.vao, 'vai', 'vão')], ['Pendente', n.faltam, verbo(n.faltam, 'não respondeu', 'não responderam')], ['NaoVai', n.nao, verbo(n.nao, 'não vai', 'não vão')]].filter((x) => x[1]);
  return (
    <>
      <header className="cabeca-da-tela"><h1>{n.vao ? <>{n.vao} {verbo(n.vao, 'pessoa vai', 'pessoas vão')}<Pt /></> : <>{n.total} {verbo(n.total, 'pessoa', 'pessoas')} na lista<Pt /></>}</h1>
        <p>{mesa ? mesa.item.aMais ? foraDoContrato(mesa.item) : mesa.item.contratado ? `O contrato de “${mesa.item.nome}” já está fechado: o valor não muda sozinho quando alguém avisa que não vai.` : `Quem avisa que não vai sai da conta de “${mesa.item.nome}” na hora.` : 'Liguem o jantar a esta lista para ver quem já tem lugar.'}</p>
        <div className="respostas" role="group" aria-label="Mostrar só quem">{fatias.map(([id, quantos, nome]) => <Fatia key={id} id={id} quantos={quantos} nome={nome} filtro={filtro} setFiltro={setFiltro} />)}</div>
        {!mesa && <button className="quieto" onClick={() => abrir({ tipo: 'jantar' })}>Ligar o jantar à lista</button>}</header>
      {!d.evento.publicado && <p className="faixa">Os links dos convites só abrem depois que o site estiver no ar. <button className="elo" onClick={() => ir('site')}>Preparar o site</button></p>}
      <div className="lista-barra"><form onSubmit={por}><input aria-label="Quem mais vem? Separem por vírgula quem vai junto" value={novo} maxLength="600" onChange={(e) => setNovo(e.target.value)} placeholder="Quem mais vem? Ex.: Rita, Paulo" /><button className="botao" disabled={!novo.trim() || indo}><Icone nome="mais" />{indo ? 'Pondo' : 'Pôr na lista'}</button></form><button className="quieto" onClick={() => abrir({ tipo: 'convites' })}>Colar uma lista</button>
        <input type="search" aria-label="Procurar por nome" placeholder="Procurar" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
      {recemChegado && <p className="chegou" role="status"><span><b>{recemChegado.nome}</b>: em {d.convites.indexOf(recemChegado) + 1}º na lista.</span><button className="elo" onClick={verNaLista}>Ver na lista</button></p>}
      {!inteira && <p className="filtrando">{visiveis.length} {verbo(visiveis.length, 'convite', 'convites')}{filtro !== 'Todos' && ` com gente que ${{ Vai: 'vai', Pendente: 'não respondeu', NaoVai: 'não vai' }[filtro]}`}. <button className="elo" onClick={() => { setFiltro('Todos'); setBusca(''); }}>Ver a lista inteira</button></p>}
      <ol className="convites">{visiveis.map((c) => { const lugar = mesa?.linhas.get(c.id); return [lugar?.corte && inteira && <li key="corte" className="corte">{corte}</li>, <Convite key={c.id} d={d} c={c} n={d.convites.indexOf(c) + 1} novo={recemChegado === c} lugar={lugar} primeiro={d.convites[0] === c} inteira={inteira} abrir={abrir} fazer={fazer} />]; })}</ol>
      {!visiveis.length && <p className="vazio">Ninguém por aqui.</p>}
      {restricoes.length > 0 && <section className="para-o-buffet no-ouro"><h2>Para avisar o buffet<Pt /></h2><ul>{restricoes.map((p) => <li key={p.id}><strong>{p.nome}</strong> {p.restricao}</li>)}</ul><button className="botao" onClick={() => navigator.clipboard?.writeText(buffet).then(() => setCopiou(true), () => {})}>{copiou ? 'Copiado' : 'Copiar para mandar'}</button></section>}
    </>
  );
}
