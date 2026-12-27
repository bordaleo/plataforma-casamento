import { Pt } from '../Marca.jsx';
import { useState } from 'react';
import { reais } from '../../lib/contas.js';
import { foraDoContrato } from '../../lib/frases.js';
import { contagem, lerLista, lugares, paraWhatsApp, semPrefixo } from '../../lib/festa.js';
import { Formulario } from './Janela.jsx';
import { Subir } from './pecas.jsx';

const respostas = { Vai: 'vai', NaoVai: 'não vai', Pendente: 'não respondeu' }, todos = { Vai: 'todos vão', NaoVai: 'ninguém vai', Pendente: 'ninguém respondeu' };
export const linkDoConvite = (evento, c) => evento.id === 'exemplo' ? `${location.origin}/casamento` : `${location.origin}/c/${evento.endereco}/${c.codigo}`;
export const recadoDoConvite = (evento, c) => `Oi, ${c.nome}! Este é o convite do casamento de ${semPrefixo(evento.nome)}. ${c.pessoas.length > 1 ? 'Respondam por aqui se vão' : 'Responda por aqui se vai'}: ${linkDoConvite(evento, c)}`;

export function NovosConvites({ agir }) {
  const [texto, setTexto] = useState(''), n = lerLista(texto);
  return <Formulario botao="Pôr na lista" enviar={(c) => agir('/convites', c)}>
    <label>Um convite por linha<textarea name="lista" rows="7" onChange={(e) => setTexto(e.target.value)} data-foco="" placeholder={'Vó Dita, Seu Osmar\nTia Nice\nJúlia, Caio, Bento'} required /><small>Quem vai junto fica na mesma linha, separado por vírgula. Dá para colar uma lista pronta.</small></label>
    <p className="miudo" role="status">{n.convites > 0 && `${n.convites} ${n.convites === 1 ? 'convite' : 'convites'}, ${n.pessoas} ${n.pessoas === 1 ? 'pessoa' : 'pessoas'}.`}</p></Formulario>;
}

export default function Convidados({ d, s, abrir, ir, fazer, agir }) {
  const [filtro, setFiltro] = useState('Todos'), [busca, setBusca] = useState('');
  const simples = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const n = contagem(d.convites), mesa = lugares(d.convites, s.festa), restricoes = d.convites.flatMap((c) => c.pessoas).filter((p) => p.resposta === 'Vai' && p.restricao);
  if (!d.convites.length) return <><header className="cabeca-da-tela"><h1>Quem não pode faltar?</h1><p>Comecem por essas pessoas. A ordem da lista é a ordem em que cada uma ganha lugar conforme vocês guardam.</p></header><div className="folha-solta"><NovosConvites agir={agir} /></div></>;
  const filtros = { Todos: () => true, 'Sem resposta': (c) => c.pessoas.some((p) => p.resposta === 'Pendente'), 'Vão': (c) => c.pessoas.some((p) => p.resposta === 'Vai'), 'Não vão': (c) => c.pessoas.some((p) => p.resposta === 'NaoVai') };
  const inteira = filtro === 'Todos' && !busca, visiveis = d.convites.filter(filtros[filtro]).filter((c) => simples([c.nome, ...c.pessoas.map((p) => p.nome)].join(' ')).includes(simples(busca)));
  const corte = mesa && (mesa.antes ? `Antes de “${mesa.item.nome}” ainda falta “${mesa.antes.item.nome}”: ${reais(mesa.antes.falta)}.` : `Com o que já guardaram, ${mesa.cabem === 1 ? 'cabe 1 pessoa' : `cabem ${mesa.cabem} pessoas`}. Para o próximo lugar faltam ${reais(mesa.falta)}.`);
  return (
    <>
      <header className="cabeca-da-tela"><h1>{n.vao ? <>{n.vao} {n.vao === 1 ? 'vai' : 'vão'}{n.faltam ? <>, {n.faltam} {n.faltam === 1 ? 'não respondeu.' : 'não responderam.'}</> : '.'}</> : <>{n.total} {n.total === 1 ? 'pessoa' : 'pessoas'} na lista<Pt /></>}</h1>
        <p>{mesa ? mesa.item.aMais ? foraDoContrato(mesa.item) : mesa.item.contratado ? `O contrato de “${mesa.item.nome}” já está fechado: o valor não muda sozinho quando alguém avisa que não vai.` : `Quem avisa que não vai sai da conta de “${mesa.item.nome}” na hora.` : 'Liguem o jantar a esta lista para ver quem já tem lugar.'}</p>
        <div className="botoes"><button className="botao" onClick={() => abrir({ tipo: 'convites' })}>Pôr mais gente</button>{!mesa && <button className="quieto" onClick={() => abrir({ tipo: 'jantar' })}>Ligar o jantar à lista</button>}</div></header>
      {!d.evento.publicado && <p className="faixa">Os links dos convites só abrem depois que o site estiver no ar. <button className="elo" onClick={() => ir('site')}>Preparar o site</button></p>}
      <div className="filtros" role="group" aria-label="Mostrar">{Object.keys(filtros).map((f) => <button key={f} type="button" aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{f}</button>)}<input type="search" aria-label="Procurar por nome" placeholder="Procurar por nome" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
      <ol className="convites">{visiveis.map((c) => {
        const l = mesa?.linhas.get(c.id), primeiro = d.convites[0] === c;
        return <li key={c.id} data-corte={l?.corte && inteira ? corte : undefined}>
          <button type="button" className="abrir" onClick={() => abrir({ tipo: 'convite', id: c.id })}><strong>{c.nome}</strong><span>{c.pessoas.length === 1 ? respostas[c.pessoas[0].resposta] : c.pessoas.every((p) => p.resposta === c.pessoas[0].resposta) ? todos[c.pessoas[0].resposta] : c.pessoas.map((p) => `${p.nome} ${respostas[p.resposta]}`).join(', ')}</span>{c.recado && <q>{c.recado}</q>}</button>
          {l && l.contam > 0 && <b data-tem={l.tem === l.contam ? '' : undefined}>{l.tem === l.contam ? 'Tem lugar' : l.tem ? `${l.tem} de ${l.contam} têm lugar` : 'Ainda não cabe'}</b>}
          {d.evento.publicado && c.pessoas.some((p) => p.resposta === 'Pendente') && <a className="quieto" href={paraWhatsApp(recadoDoConvite(d.evento, c))} target="_blank" rel="noreferrer">Mandar</a>}
          {inteira && <Subir nome={c.nome} primeiro={primeiro} subir={() => fazer(`/convites/${c.id}/mover`, { para: 'cima' })} />}
        </li>; })}</ol>
      {!visiveis.length && <p className="vazio">Ninguém por aqui.</p>}
      {restricoes.length > 0 && <section className="para-o-buffet"><h2>Para avisar o buffet</h2><ul>{restricoes.map((p) => <li key={p.id}><strong>{p.nome}</strong> {p.restricao}</li>)}</ul></section>}
    </>
  );
}
