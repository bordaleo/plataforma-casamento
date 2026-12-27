import { Pt } from '../Marca.jsx';
import { reais } from '../../lib/contas.js';
import { ehComida, mesComAno, nomeDoMes, paraWhatsApp, somaDosPresentes } from '../../lib/festa.js';
import { Trilha } from './pecas.jsx';

export default function Presentes({ d, s, abrir, ir, fazer }) {
  const t = somaDosPresentes(d.presentes), convite = (id) => d.convites.find((c) => c.id === id);
  const mesa = s.festa.itens.find((c) => c.item.unidades > 1 && (c.item.porPessoa != null || ehComida(c.item)))?.item;
  const ideias = [mesa && { nome: /^(jantar|almoço|churrasco|buffet|bufê)$/i.test(mesa.nome) ? `Um lugar no ${mesa.nome.toLowerCase()}` : `Um lugar em “${mesa.nome}”`, valor: Math.ceil(mesa.valor / (mesa.unidades || 1)), partes: 20 }, ...s.festa.itens.filter((c) => c.item !== mesa && !c.item.contratado && c.item.valor > 0).slice(0, 3).map(({ item }) => ({ nome: `Uma parte: ${item.nome}`, valor: Math.max(100, Math.round(item.valor / 10 / 1000) * 1000), partes: 10 }))].filter((x) => x && x.valor > 0);
  const meses = [...new Set(t.abertas.map((x) => x.mes))];
  return (
    <>
      <header className="cabeca-da-tela"><h1>{t.prometido ? <>{reais(t.prometido)} prometidos<Pt /></> : t.recebido ? <>{reais(t.recebido)} de presente<Pt /></> : <>Presente com mês marcado<Pt /></>}</h1>
        <p>{t.prometido || t.recebido ? `${t.recebido ? `${reais(t.recebido)} já chegaram e estão na conta. ` : ''}${t.prometido ? 'Promessa ainda não é dinheiro guardado: só entra na conta quando vocês marcarem que chegou.' : ''}` : 'O convidado escolhe quanto dar e em que mês. Vocês veem o que vem pela frente e só contam com o que já chegou.'}</p>
        <button className="botao" onClick={() => abrir({ tipo: 'presente' })}>Criar um presente</button></header>
      {meses.length > 0 && <section className="promessas"><h2>O que vem pela frente</h2><ol>{meses.map((m) => <li key={m} data-agora={m.slice(0, 7) <= d.hoje.slice(0, 7) ? '' : undefined}><h3>{nomeDoMes(m)} {m.slice(0, 4)}</h3>
        <ul className="contas">{t.abertas.filter((x) => x.mes === m).map((x) => { const c = convite(x.conviteId); return <li key={x.id}><button className="abrir" onClick={() => abrir({ tipo: 'promessa', id: x.id })}><strong>{c?.nome}</strong><span>{x.presente}{x.recado && `. “${x.recado}”`}</span></button><b>{reais(x.valor)}</b>
          {m.slice(0, 7) <= d.hoje.slice(0, 7) && <a className="quieto" target="_blank" rel="noreferrer" href={paraWhatsApp(`Oi, ${c?.nome}! ${m.slice(0, 7) < d.hoje.slice(0, 7) ? `O presente “${x.presente}”, de ${reais(x.valor)}, estava marcado para ${nomeDoMes(m)}` : `O presente “${x.presente}”, de ${reais(x.valor)}, ficou marcado para este mês`}. ${d.evento.comoPresentear ? `Para mandar: ${d.evento.comoPresentear}. ` : ''}Se não der agora, tudo bem também.`)}>Lembrar</a>}
          <button className="quieto" onClick={() => fazer(`/promessas/${x.id}`, { recebido: 'sim' })}>Chegou</button></li>; })}</ul></li>)}</ol></section>}
      {d.presentes.length > 0 ? <section className="lista-de-presentes"><header className="titulo"><h2>A lista</h2></header><ul>{d.presentes.map((p) => { const dadas = p.promessas.reduce((n, x) => n + x.partes, 0); return <li key={p.id}><button className="abrir" onClick={() => abrir({ tipo: 'presente', id: p.id })}><strong>{p.nome}</strong><span>{p.descricao}</span></button><p><b>{reais(p.valor)}</b>{p.partes > 1 && <span> por parte</span>}</p><div><Trilha parte={dadas / p.partes} /><span>{dadas} de {p.partes} {p.partes === 1 ? 'escolhido' : 'partes escolhidas'}</span></div></li>; })}</ul></section>
        : ideias.length > 0 && <section className="lista-de-presentes"><header className="titulo"><h2>Ideias tiradas da festa de vocês</h2></header><ul className="ideias">{ideias.map((i) => <li key={i.nome}><button className="abrir" onClick={() => abrir({ tipo: 'presente', ideia: i })}><strong>{i.nome}</strong><span>{reais(i.valor)}, até {i.partes} vezes</span></button></li>)}</ul></section>}
      {d.presentes.length > 0 && !d.evento.publicado && <p className="faixa">Os convidados veem os presentes quando o site estiver no ar. <button className="elo" onClick={() => ir('site')}>Preparar o site</button></p>}
      {d.presentes.length > 0 && !d.evento.comoPresentear && <p className="faixa">Falta contar aos convidados como mandar o presente, como a chave Pix de vocês. <button className="elo" onClick={() => ir('site')}>Escrever agora</button></p>}
      {t.recebidas.length > 0 && <section className="para-o-buffet"><h2>Já chegaram</h2><ul className="contas">{t.recebidas.map((x) => <li key={x.id}><button className="abrir" onClick={() => abrir({ tipo: 'promessa', id: x.id })}><strong>{convite(x.conviteId)?.nome}</strong><span>{x.presente}, {mesComAno(x.recebidaEm)}</span></button><b>{reais(x.valor)}</b><a className="quieto" target="_blank" rel="noreferrer" href={paraWhatsApp(`${convite(x.conviteId)?.nome}, o seu presente chegou! Ele vai para “${x.presente}” no nosso casamento. A gente agradece muito.`)}>Agradecer</a></li>)}</ul></section>}
    </>
  );
}
