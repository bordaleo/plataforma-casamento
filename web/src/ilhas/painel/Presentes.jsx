import { useRef, useState } from 'react';
import { Pt } from '../Marca.jsx';
import { reais } from '../../lib/contas.js';
import { mesComAno, nomeDoMes, paraWhatsApp, somaDosPresentes } from '../../lib/festa.js';
import { dadas, dicas, fotoDe, motivoDaParada, parada } from '../../lib/presentes.js';
import { Mais, Trilha, useFoco } from './pecas.jsx';

export default function Presentes({ d, abrir, ir, fazer }) {
  const topo = useRef(null); useFoco(topo, 'h1');
  const t = somaDosPresentes(d.presentes), convite = (id) => d.convites.find((c) => c.id === id), e = d.evento, chaveDasDicas = `dicas-${d.exemplo ? 'exemplo' : e.id}`;
  const [vistas, setVistas] = useState(() => { try { return JSON.parse((d.exemplo ? sessionStorage : localStorage)[chaveDasDicas] ?? '[]'); } catch { return []; } });
  const dispensar = (id) => { const l = [...vistas, id]; setVistas(l); try { (d.exemplo ? sessionStorage : localStorage)[chaveDasDicas] = JSON.stringify(l); } catch { /* sem lugar para guardar, vale só agora */ } };
  const chegou = (x) => fazer(`/promessas/${x.id}`, { recebido: 'sim' }, { recado: 'Anotado. A conta já mudou.', desfazer: () => fazer(`/promessas/${x.id}`, { recebido: 'nao' }) });
  const avisadas = t.abertas.filter((x) => x.avisadaEm), paradas = t.abertas.filter((x) => parada(x, d.hoje)), futuras = t.abertas.filter((x) => !x.avisadaEm && !paradas.includes(x)), meses = [...new Set(futuras.map((x) => x.mes))];
  const dica = dicas(d).find((x) => !vistas.includes(x.id)), semLista = !d.presentes.length;
  const link = (c) => (d.exemplo ? `${location.origin}/casamento` : `${location.origin}/c/${e.endereco}/${c?.codigo}`);
  const lembrar = (x) => { const c = convite(x.conviteId), passou = x.mes.slice(0, 7) < d.hoje.slice(0, 7); return paraWhatsApp(`Oi, ${c?.nome}! O presente “${x.presente}”, de ${reais(x.valor)}, ${passou ? `estava marcado para ${nomeDoMes(x.mes)}` : 'ficou marcado para este mês'}. ${e.pix && e.publicado ? `O Pix está aqui: ${link(c)}#meus-presentes ` : e.comoPresentear ? `Para mandar: ${e.comoPresentear}. ` : ''}Se não der agora, tudo bem também.`); };
  const seguir = (faz) => (faz.editar ? fazer(`/presentes/${faz.editar}`, { ...faz.campos, versao: d.presentes.find((p) => p.id === faz.editar)?.versao }) : abrir(faz.abrir));
  return (
    <>
      <header className="cabeca-da-tela" ref={topo}><h1>{t.recebido ? <>{reais(t.recebido)} de presente<Pt /></> : t.prometido ? <>{reais(t.prometido)} a caminho<Pt /></> : <>A lista de presentes<Pt /></>}</h1>
        <p>{t.prometido || t.recebido ? `${t.recebido && t.prometido ? `Mais ${reais(t.prometido)} estão a caminho. ` : ''}Só entra na conta de vocês quando marcarem que chegou.` : 'O convidado escolhe pela foto, compara com o preço da loja e paga por Pix, direto na conta de vocês.'}</p>
        {!semLista && <div className="botoes"><button className="botao" onClick={() => abrir({ tipo: 'presente' })}>Criar um presente</button><button className="quieto" onClick={() => abrir({ tipo: 'catalogo' })}>Ver ideias</button><Mais><a href={d.exemplo ? '/casamento#presentes' : `/casamento?como=${e.id}#presentes`} target="_blank" rel="noreferrer">Ver como o convidado vê</a>{e.pix && <button type="button" onClick={() => abrir({ tipo: 'pix' })}>{e.pixNovo ? 'Ver a troca do Pix' : 'Trocar a chave Pix'}</button>}</Mais></div>}
        {e.pix && <p className="miudo">Caem no Pix {e.pix.chave}, de {e.pix.nome}.{e.pixNovo && ' Há uma troca esperando.'}</p>}</header>

      {avisadas.length > 0 && <section className="conferir"><h2>Chegou no banco?</h2><p>Olhem o extrato antes de confirmar.</p>
        <ul>{avisadas.map((x) => <li key={x.id}>{x.foto && <img src={x.foto} alt="" />}<button className="abrir" onClick={() => abrir({ tipo: 'promessa', id: x.id })}><strong>{convite(x.conviteId)?.nome} {/ e /.test(convite(x.conviteId)?.nome ?? '') ? 'mandaram' : 'mandou'} {reais(x.valor)}</strong><span>{x.presente}. Código {x.codigo}</span></button><div><button className="botao ouro" onClick={() => chegou(x)}>Chegou</button><button className="quieto" onClick={() => abrir({ tipo: 'promessa', id: x.id })}>Não achei</button></div></li>)}</ul></section>}

      {semLista ? <section className="comecar-lista"><div><h2>A gente monta a primeira lista com vocês</h2><p>Digam o que combina com o casal. Sai uma lista pronta, com foto e valores para todo bolso. Nos produtos, vem também a faixa de preço que vimos nas lojas.</p><div className="botoes"><button className="botao ouro" onClick={() => abrir({ tipo: 'catalogo' })}>Montar a nossa lista</button><button className="quieto" onClick={() => abrir({ tipo: 'presente' })}>Criar um do zero</button></div></div>
        <div className="amostra" aria-hidden="true">{['panelas', 'viagem-praia', 'festa-mesa', 'airfryer'].map((f) => <img key={f} src={fotoDe(f)} alt="" />)}</div></section>
        : !e.pix && <section className="falta-pix"><div><h2>{e.pixNovo ? 'A chave Pix está esperando' : 'Para qual Pix vai o presente?'}</h2><p>{e.pixNovo ? 'Ela vale em até 24 horas, ou quando a outra pessoa do casal confirmar.' : 'Sem a chave, o convidado escolhe o presente e não tem como pagar aqui.'}</p></div><button className="botao ouro" onClick={() => abrir({ tipo: 'pix' })}>{e.pixNovo ? 'Ver a troca' : 'Pôr a nossa chave Pix'}</button></section>}

      {paradas.length > 0 && <section className="parados"><h2>{paradas.length === 1 ? 'Um presente está parado' : `${paradas.length} presentes estão parados`}</h2><p>{motivoDaParada(paradas, d.hoje)} Lembrem com carinho, ou soltem para outra pessoa poder dar.</p>
        <ul>{paradas.map((x) => <li key={x.id}>{x.foto && <img src={x.foto} alt="" />}<button className="abrir" onClick={() => abrir({ tipo: 'promessa', id: x.id })}><strong>{convite(x.conviteId)?.nome}: {reais(x.valor)}</strong><span>{x.presente}, para {mesComAno(x.mes)}</span></button><div><a className="quieto" target="_blank" rel="noreferrer" href={lembrar(x)}>Lembrar</a><button className="quieto" onClick={() => abrir({ tipo: 'promessa', id: x.id, soltar: true })}>Soltar</button></div></li>)}</ul></section>}

      {dica && <section className="dica"><div><h2>{dica.titulo}</h2><p>{dica.texto}</p></div><div className="botoes"><button className="botao" onClick={() => seguir(dica.faz)}>{dica.botao}</button><button className="quieto" onClick={() => dispensar(dica.id)}>Agora não</button></div></section>}

      {!semLista && <section className="vitrine"><header className="titulo"><h2>A lista</h2></header><ul>{d.presentes.map((p) => { const n = dadas(p); return <li key={p.id}><button onClick={() => abrir({ tipo: 'presente', id: p.id })} aria-label={`Mudar ${p.nome}`}>{p.foto ? <img src={p.foto} alt="" loading="lazy" /> : <i aria-hidden="true"></i>}<strong>{p.nome}</strong><span>{p.valorLivre ? `A partir de ${reais(p.valor)}` : reais(p.valor)}{!p.valorLivre && p.partes > 1 && ' por parte'}</span></button>
        {p.valorLivre ? <span className="quantas-foram">{n ? `${n} ${n === 1 ? 'pessoa escolheu' : 'pessoas escolheram'}` : 'Cada um escolhe quanto'}</span> : p.partes > 1 ? <>{n > 0 && <Trilha parte={n / p.partes} />}<span className="quantas-foram">{n >= p.partes ? 'Completo' : !n ? `${reais(p.partes * p.valor)} no total` : `${reais(n * p.valor)} de ${reais(p.partes * p.valor)}`}</span></> : <span className="quantas-foram">{n ? 'Já escolhido' : 'Livre'}</span>}</li>; })}</ul></section>}

      {meses.length > 0 && <section className="promessas"><h2>O que vem pela frente</h2><ol>{meses.map((m) => <li key={m} data-agora={m.slice(0, 7) <= d.hoje.slice(0, 7) ? '' : undefined}><h3>{nomeDoMes(m)} {m.slice(0, 4)}</h3>
        <ul className="contas">{futuras.filter((x) => x.mes === m).map((x) => <li key={x.id}><button className="abrir" onClick={() => abrir({ tipo: 'promessa', id: x.id })}><strong>{convite(x.conviteId)?.nome}</strong><span>{x.presente}{x.recado && `. “${x.recado}”`}</span></button><b>{reais(x.valor)}</b>
          {m.slice(0, 7) <= d.hoje.slice(0, 7) && <a className="quieto" target="_blank" rel="noreferrer" href={lembrar(x)}>Lembrar</a>}
          <button className="quieto" onClick={() => chegou(x)}>Chegou</button></li>)}</ul></li>)}</ol></section>}

      {!semLista && !e.publicado && <p className="faixa">Os convidados veem os presentes quando o convite estiver no ar. <button className="elo" onClick={() => ir('site')}>Preparar o convite</button></p>}
      {t.recebidas.length > 0 && <details className="recolhido"><summary>Já chegaram: {t.recebidas.length}</summary><ul className="contas">{t.recebidas.map((x) => <li key={x.id}><button className="abrir" onClick={() => abrir({ tipo: 'promessa', id: x.id })}><strong>{convite(x.conviteId)?.nome}</strong><span>{x.presente}, {mesComAno(x.recebidaEm)}</span></button><b>{reais(x.valor)}</b><a className="quieto" target="_blank" rel="noreferrer" href={paraWhatsApp(`${convite(x.conviteId)?.nome}, o seu presente chegou! Ele vai para “${x.presente}” no nosso casamento. A gente agradece muito.`)}>Agradecer</a></li>)}</ul></details>}
    </>
  );
}
