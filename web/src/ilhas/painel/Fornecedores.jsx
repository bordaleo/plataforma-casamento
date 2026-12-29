import { useEffect, useRef, useState } from 'react';
import { lerReais, reais } from '../../lib/contas.js';
import { contratos, direitos, perguntas } from '../../lib/perguntas.js';
import { antecedencia, efeito, falarCom, fotoDoItem, frasesDoEfeito, mudouNaProposta, ondeProcurar, pedirIndicacao, pessoasNaConta, primeiraMensagem, propostaDe, quemFaz, quemProcurar, recadoDaEscolha, roteiro, semResposta, situacoes, textoDasPerguntas, tipoDe, tipos, totalDe } from '../../lib/fornecedores.js';
import { reenvio } from '../../lib/reenvio.js';
import { paraWhatsApp } from '../../lib/festa.js';
import { dia, emReais } from '../../lib/frases.js';
import { enviar } from '../../lib/api.js';
import { Pt, useVar } from '../Marca.jsx';
import { Apagar, Formulario } from './Janela.jsx';
import { Folhinha, Icone, Mais } from './pecas.jsx';

export const itemDe = (d, f) => d.itens.find((i) => i.id === f.itemId);
const vivos = (d, itemId) => d.fornecedores.filter((f) => f.itemId === itemId && f.situacao !== 'Descartado').sort((a, b) => (b.situacao === 'Escolhido') - (a.situacao === 'Escolhido'));
const desfeita = (f) => ({ recado: `${f.nome} voltou a ser uma opção. O valor na festa continua o mesmo.` });

function Copiar({ texto, children, className = 'quieto' }) {
  const [foi, setFoi] = useState(false);
  return <button type="button" className={className} onClick={() => navigator.clipboard?.writeText(texto).then(() => setFoi(true), () => {})}>{foi ? 'Copiado' : children}</button>;
}

/** Um fornecedor em vista, com o que a proposta dele muda na festa. */
function Opcao({ d, f, abrir, fazer }) {
  const total = totalDe(f, pessoasNaConta(d)), e = efeito(d, f), escolhido = f.situacao === 'Escolhido', fala = falarCom(f.contato), item = itemDe(d, f), outroValor = escolhido && total != null && item.contratado == null && item.previsto !== total;
  // Já conversaram e já há preço: o próximo passo é decidir. Antes disso, é preparar a conversa.
  const pronto = !escolhido && total != null && (f.respostas.some((r) => r.r) || (f.reuniaoDia && f.reuniaoDia < d.hoje)), reuniao = () => abrir({ tipo: 'reuniao', id: f.id }), escolher = () => abrir({ tipo: 'escolher', id: f.id });
  const passar = (para) => fazer(`/fornecedores/${f.id}/situacao`, { para }, { recado: para === 'Descartado' ? `${f.nome} saiu da disputa. Fica guardado em “Não deu”.` : 'Anotado.', ...(para === 'Descartado' && { desfazer: () => fazer(`/fornecedores/${f.id}/situacao`, { para: f.situacao }) }) });
  return <li data-situacao={f.situacao}>
    <div className="opcao-quem"><strong>{f.nome}</strong>{!escolhido && <span className="marca-estado">{situacoes[f.situacao]}</span>}<p>{f.reuniaoDia >= d.hoje ? `Reunião em ${dia(f.reuniaoDia)}${f.reuniaoHora ? `, às ${f.reuniaoHora}` : ''}` : f.nota}</p></div>
    <div className="opcao-preco">{total != null ? <><b>{reais(total)}</b><p>{outroValor ? `Na festa está ${item.previsto ? reais(item.previsto) : 'sem valor'}` : e && !escolhido ? frasesDoEfeito(e)[0] : f.porPessoa ? `${reais(f.preco)} por pessoa` : f.porFora ? `${reais(f.porFora)} por fora` : ''}</p></> : f.preco != null ? <b>{reais(f.preco)} por pessoa</b> : <p>Ainda sem proposta</p>}</div>
    <div className="opcao-acoes">{escolhido && <span className="selo">Escolhido</span>}{outroValor ? <button className="botao" onClick={() => fazer(`/fornecedores/${f.id}/escolher`, {}, { recado: 'Valor mudado. A conta já acompanhou.' })}>Usar {reais(total)} na festa</button> : escolhido ? <button className="quieto" onClick={reuniao}>Ver as perguntas</button> : pronto ? <button className="botao" onClick={escolher}>Escolher</button> : <button className="botao" onClick={reuniao}>{f.respostas.some((r) => r.r) ? 'Continuar as perguntas' : 'Preparar a reunião'}</button>}
      <Mais nome={f.nome}><button type="button" onClick={() => abrir({ tipo: 'fornecedor', id: f.id })}>Editar</button>{(pronto || outroValor) && <button type="button" onClick={reuniao}>Ver as perguntas</button>}{!escolhido && !pronto && <button type="button" onClick={escolher}>Escolher</button>}{fala && <a href={falarCom(f.contato, primeiraMensagem(d, item.nome)).href} target="_blank" rel="noreferrer">Chamar no {fala.nome}</a>}
        {escolhido ? <button type="button" onClick={() => fazer(`/fornecedores/${f.id}/situacao`, { para: 'Conversando' }, desfeita(f))}>Desfazer a escolha</button> : <><button type="button" onClick={() => passar(f.situacao === 'Conversando' ? 'Pensando' : 'Conversando')}>{f.situacao === 'Conversando' ? 'Ainda não falamos' : 'Já estamos conversando'}</button><button type="button" onClick={() => passar('Descartado')}>Não deu</button></>}</Mais></div>
  </li>;
}

export default function Fornecedores({ d, s, abrir, ir, fazer }) {
  const fila = quemProcurar(d, d.evento.data ? s.mesesDeCaixa : null), primeiro = fila.filter((x) => !x.tem).slice(0, 2), reunioes = d.fornecedores.filter((f) => f.reuniaoDia >= d.hoje && f.situacao !== 'Descartado').sort((a, b) => `${a.reuniaoDia}${a.reuniaoHora ?? ''}`.localeCompare(`${b.reuniaoDia}${b.reuniaoHora ?? ''}`));
  const comGente = d.itens.filter((i) => vivos(d, i.id).length), fora = d.fornecedores.filter((f) => f.situacao === 'Descartado');
  return <>
    <header className="cabeca-da-tela"><h1>{comGente.length ? 'Quem vai fazer a festa' : 'Quem vai fazer a festa?'}{comGente.length > 0 && <Pt />}</h1>
      <p>Anotem quem vocês pensam em contratar. A conta diz se cada proposta cabe, e as perguntas da reunião já vêm prontas.</p>
      <div className="botoes"><button className="botao" onClick={() => abrir({ tipo: 'fornecedor' })}>Anotar um fornecedor</button></div></header>
    {reunioes.length > 0 && <section className="reunioes"><h2>{reunioes.length === 1 ? 'A próxima reunião' : 'As próximas reuniões'}<Pt /></h2><ul>{reunioes.map((f) => <li key={f.id}><Folhinha data={f.reuniaoDia} /><div><strong>{f.nome}</strong><p>{itemDe(d, f)?.nome}{f.reuniaoHora && `, às ${f.reuniaoHora}`}</p></div><button className="botao" onClick={() => abrir({ tipo: 'reuniao', id: f.id })}>Ver as perguntas</button>{!d.exemplo && <a className="quieto" href={`/e/${d.evento.id}/fornecedores/${f.id}/reuniao.ics`}>Pôr na agenda</a>}</li>)}</ul></section>}
    {primeiro.length > 0 && <section><h2 className="subtitulo">Quem procurar primeiro</h2><ul className="procurar">{primeiro.map(({ item, tipo, prazo, naHora }) => <li key={item.id}><img src={`/fotos/${fotoDoItem(item.nome)}-640.webp`} alt="" loading="lazy" /><div><h3>{item.nome}</h3><p>{prazo ? `${tipos[tipo].nome} costuma se fechar ${antecedencia(prazo)} antes.${naHora ? ' Já está na hora.' : s.mesesDeCaixa > 0 && d.evento.data ? ` Faltam ${s.mesesDeCaixa} para a festa.` : ''}` : 'Ainda não há ninguém em vista.'}</p><button className="quieto" onClick={() => abrir({ tipo: 'opcoes', id: item.id })}>Procurar</button></div></li>)}</ul></section>}
    {comGente.map((i) => { const l = vivos(d, i.id), quem = quemFaz(d, i); return <section key={i.id} className="disputa"><header><div><h2>{i.nome}</h2><p>{i.contratado != null ? `Contrato assinado de ${reais(i.contratado)}` : i.previsto ? `Na festa por ${reais(i.previsto)}` : 'Ainda sem valor na festa'}{quem && !quem.escolhido && `. Vocês anotaram ${quem.nome} na festa`}</p></div><div className="botoes">{l.length > 1 && <button className="quieto" onClick={() => abrir({ tipo: 'opcoes', id: i.id, comparar: true })}>Comparar os {l.length}</button>}<button className="quieto" onClick={() => abrir({ tipo: 'opcoes', id: i.id })}><Icone nome="mais" />Procurar outro</button></div></header><ul>{l.map((f) => <Opcao key={f.id} d={d} f={f} abrir={abrir} fazer={fazer} />)}</ul></section>; })}
    {!d.itens.length && <section className="cartao"><h2>Comecem pela festa</h2><p>Ponham na lista o que não pode faltar, e a gente diz quem procurar primeiro.</p><button className="botao" onClick={() => ir('festa')}>Montar a festa</button></section>}
    {fora.length > 0 && <details className="pagas"><summary>Não deu ({fora.length})</summary><ul className="contas">{fora.map((f) => <li key={f.id}><div><strong>{f.nome}</strong><span>{itemDe(d, f)?.nome}</span></div><button className="quieto" onClick={() => fazer(`/fornecedores/${f.id}/situacao`, { para: 'Pensando' }, { recado: `${f.nome} voltou para a lista.` })}>Voltar para a lista</button></li>)}</ul></details>}
    <Cuidados />
  </>;
}

/** O que vale para qualquer contrato, com a fonte de cada coisa. */
function Cuidados() {
  if (!direitos.length) return null;
  return <details className="recolhido cuidados"><summary>Antes de assinar, o que vale para qualquer contrato</summary><ul>{direitos.map((x) => <li key={x.t}><h3>{x.t}</h3><p>{x.d}</p><a href={x.fonte} target="_blank" rel="noreferrer">Ler em {x.de}</a></li>)}</ul><p>Isto é informação geral, e cada contrato é um caso. Na dúvida, procurem o Procon da cidade de vocês.</p></details>;
}

/** Procurar, comparar e escolher, para um item da festa. */
export function Opcoes({ d, item, comparar, abrir }) {
  const l = vivos(d, item.id), tipo = tipoDe(item.nome), [lado, setLado] = useState(comparar), [cidade, setCidade] = useState((d.evento.enderecoDoLocal ?? '').split(/,| - /).map((x) => x.trim()).filter((x) => /^[^\d]{3,}$/.test(x)).at(-1) ?? ''), mensagem = primeiraMensagem(d, item.nome);
  if (lado && l.length > 1) return <><Comparar d={d} l={l} abrir={abrir} /><button className="quieto" onClick={() => setLado(false)}>Procurar outros</button></>;
  return <div className="procura">
    {perguntas[tipo] && <p>{tipos[tipo].nome} costuma se fechar {antecedencia(perguntas[tipo].meses)} antes da festa.</p>}
    <div className="formulario"><label>Em que cidade?<input value={cidade} maxLength="60" onChange={(e) => setCidade(e.target.value)} placeholder="Tiradentes" /></label></div>
    <ul className="lugares-de-busca">{ondeProcurar(tipo, cidade.trim()).map(([nome, texto, href]) => <li key={nome}><a href={href} target="_blank" rel="noreferrer"><strong>{nome}</strong><span>{texto}</span><Icone nome="seta" /></a></li>)}
      <li><a href={pedirIndicacao(d, item.nome)} target="_blank" rel="noreferrer"><strong>Pedir indicação</strong><span>Uma mensagem pronta para os amigos, no WhatsApp</span><Icone nome="seta" /></a></li></ul>
    <p className="miudo">A busca abre em outra página. Ninguém paga para aparecer aqui.</p>
    <section className="contrato-do-item"><h3>O primeiro oi</h3><p className="mensagem">{mensagem}</p><Copiar texto={mensagem}>Copiar a mensagem</Copiar></section>
    <section className="contrato-do-item"><h3>Acharam alguém?</h3><button className="botao" onClick={() => abrir({ tipo: 'fornecedor', item: item.id })}>Anotar um fornecedor</button>{l.length > 1 && <button className="quieto" onClick={() => setLado(true)}>Comparar os {l.length}</button>}</section>
  </div>;
}

function Comparar({ d, l, abrir }) {
  const n = pessoasNaConta(d), totais = l.map((f) => totalDe(f, n)), menor = Math.min(...totais.filter((t) => t != null));
  const comuns = [...new Set(l.flatMap((f) => f.respostas.filter((r) => r.r).map((r) => r.p)))], r = (f, p) => f.respostas.find((x) => x.p === p)?.r;
  const linha = (nome, faz) => <tr><th scope="row">{nome}</th>{l.map((f, k) => <td key={f.id}>{faz(f, k)}</td>)}</tr>;
  return <div className="comparar" ref={useVar('--n', l.length)} tabIndex="0" role="region" aria-label="Comparação"><table><thead><tr><td></td>{l.map((f) => <th key={f.id} scope="col">{f.nome}</th>)}</tr></thead><tbody>
    {linha('Preço inteiro', (f, k) => (totais[k] == null ? 'Sem proposta' : <><b>{reais(totais[k])}</b>{totais[k] === menor && totais.filter((t) => t === menor).length === 1 && totais.filter((t) => t != null).length > 1 && <small>o menor</small>}</>))}
    {linha('Dentro disso, por fora', (f) => (f.porFora ? reais(f.porFora) : 'Nada anotado'))}
    {linha('Na festa de vocês', (f) => { const e = efeito(d, f); return e ? frasesDoEfeito(e).map((x) => <span key={x}>{x}</span>) : 'Precisa do preço'; })}
    {linha('Perguntas sem resposta', (f) => semResposta(f).length || 'Nenhuma')}
    {comuns.map((p) => <tr key={p}><th scope="row">{p}</th>{l.map((f) => <td key={f.id}>{r(f, p) || 'Falta perguntar'}</td>)}</tr>)}
    {linha('', (f) => <button className="botao" onClick={() => abrir({ tipo: 'escolher', id: f.id })}>{f.situacao === 'Escolhido' ? 'Escolhido' : 'Escolher'}</button>)}
  </tbody></table></div>;
}

/** Anotar ou corrigir um fornecedor. */
export function FichaDoFornecedor({ d, f, itemId, agir, abrir }) {
  const [item, setItem] = useState(f?.itemId ?? itemId ?? ''), doItem = d.itens.find((i) => i.id === item), [tipo, setTipo] = useState(f?.tipo ?? (doItem ? tipoDe(doItem.nome) : 'outro')), [cnpj, setCnpj] = useState(f?.cnpj ?? ''), [porPessoa, setPorPessoa] = useState(f?.porPessoa ?? null), [empresa, setEmpresa] = useState(null), [erro, setErro] = useState('');
  const [envio] = useState(() => crypto.randomUUID?.());   // o mesmo nos dois botões que salvam a ficha
  const [versao, setVersao] = useState(f?.versao);   // a ficha como estava quando a janela abriu
  const conferir = async () => {
    setErro(''); setEmpresa(null);
    if (d.exemplo) return setErro('A consulta de CNPJ funciona na conta de vocês. Aqui os fornecedores são inventados.');
    try { setEmpresa(await enviar(`/e/${d.evento.id}/fornecedores/cnpj`, { cnpj })); } catch (x) { setErro(x.message); }
  };
  /** Trocar de janela não perde o que foi escrito nesta: salva antes, e só segue se deu certo. */
  const salvarAntes = async (e) => {
    const form = e.currentTarget.closest('dialog').querySelector('form[data-mexeu]');
    if (form) {
      if (!form.reportValidity()) return false;
      try { const ficou = await agir(`/fornecedores/${f.id}`, { porPessoa: 'nao', ...Object.fromEntries(new FormData(form)), id: envio, versao }, { manter: true, recado: 'O que vocês escreveram foi salvo.' }); setVersao(ficou?.fornecedores.find((x) => x.id === f.id)?.versao); form.removeAttribute('data-mexeu'); } catch (x) { setErro(x.message); return false; }
    }
    return true;
  };
  const seguir = (tipoDaJanela) => async (e) => { if (await salvarAntes(e)) abrir({ tipo: tipoDaJanela, id: f.id }); };
  return <>
    <Formulario botao={f ? 'Salvar' : 'Guardar'} enviar={(c) => agir(f ? `/fornecedores/${f.id}` : '/fornecedores', { ...c, ...(f && { id: envio }), porPessoa: c.porPessoa ?? 'nao', versao })}>
      <label>Nome<input name="nome" maxLength="120" defaultValue={f?.nome} placeholder="Estúdio, pessoa ou empresa" data-foco="" required /></label>
      {f ? null : <label>Para quê<select name="item" value={item} onChange={(e) => { setItem(e.target.value); const i = d.itens.find((x) => x.id === e.target.value); if (i) setTipo(tipoDe(i.nome)); }}><option value="">Algo fora da festa</option>{d.itens.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}</select></label>}
      {!f && !item && <label>O que é<input name="novoItem" maxLength="120" placeholder="Bolo, flores, banda" onChange={(e) => setTipo(tipoDe(e.target.value))} required /></label>}
      <label>Perguntas prontas de<select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>{Object.entries(tipos).map(([k, x]) => <option key={k} value={k}>{x.nome}</option>)}</select></label>
      <label>Contato<input name="contato" maxLength="120" defaultValue={f?.contato ?? ''} placeholder="WhatsApp ou e-mail" /></label>
      <div className="lado-a-lado"><label>Proposta<span className="com-cifra">R$<input name="preco" inputMode="decimal" defaultValue={f?.preco != null ? emReais(f.preco) : ''} placeholder="Ainda não sei" /></span></label>
        <label>Cobrado por fora<span className="com-cifra">R$<input name="porFora" inputMode="decimal" defaultValue={f?.porFora ? emReais(f.porFora) : ''} placeholder="0" /></span></label></div>
      <label className="marcar"><input type="checkbox" name="porPessoa" value="sim" checked={porPessoa ?? doItem?.porPessoa != null} onChange={(e) => setPorPessoa(e.target.checked)} /> A proposta é por pessoa</label>
      <div className="lado-a-lado"><label>Reunião<input name="reuniaoDia" type="date" defaultValue={f?.reuniaoDia ?? ''} /></label><label>Horário<input name="reuniaoHora" type="time" defaultValue={f?.reuniaoHora ?? ''} /></label></div>
      <label>Anotação<textarea name="nota" rows="3" maxLength="2000" defaultValue={f?.nota ?? ''} placeholder="Quem indicou, o que acharam" /></label>
      <label>CNPJ<span className="link-e-botao"><input name="cnpj" maxLength="20" value={cnpj} onChange={(e) => { setCnpj(e.target.value); setEmpresa(null); }} placeholder="Opcional" /><button type="button" className="quieto" disabled={!cnpj.trim()} onClick={conferir}>Consultar</button></span><small>Mostra se a empresa está ativa e desde quando. Isso não diz se o serviço é bom.</small></label>
      <div role="status">{empresa && <p className="cada-uma">{empresa.ativa ? 'Empresa ativa' : `Atenção: a situação é “${empresa.situacao?.toLowerCase() ?? 'desconhecida'}”`}{empresa.desde && `, aberta em ${dia(empresa.desde)}`}{empresa.cidade && `, em ${empresa.cidade}`}.{empresa.atividade && ` Atividade: ${empresa.atividade.toLowerCase()}.`}</p>}{erro && <p className="erro">{erro}</p>}</div>
    </Formulario>
    {f && <section className="contrato-do-item"><div className="apagar"><button type="button" className="botao" onClick={seguir(f.situacao === 'Escolhido' ? 'reuniao' : 'escolher')}>{f.situacao === 'Escolhido' ? 'Preparar a reunião' : 'Escolher este'}</button>{f.situacao === 'Escolhido' ? <button type="button" className="quieto" onClick={async (e) => { if (await salvarAntes(e)) agir(`/fornecedores/${f.id}/situacao`, { para: 'Conversando' }, desfeita(f)).catch((x) => setErro(x.message)); }}>Desfazer a escolha</button> : <button type="button" className="quieto" onClick={seguir('reuniao')}>Preparar a reunião</button>}</div>
      <Apagar pergunta="A proposta e as respostas somem. Não dá para desfazer." agir={() => agir(`/fornecedores/${f.id}/excluir`)}>Apagar</Apagar></section>}
  </>;
}

/** Escolher muda o valor na festa: o casal vê antes o que acontece. */
export function Escolher({ d, f, agir, testar }) {
  const e = efeito(d, f), item = itemDe(d, f), semLista = !e && f.preco != null;
  return <><p>{e?.contratado ? `“${item.nome}” já tem contrato assinado, então o valor não muda. ${f.nome} fica marcado como quem vai fazer.` : e ? `“${item.nome}” passa a custar ${reais(e.total)}.` : semLista ? `São ${reais(f.preco)} por pessoa, e a lista de convidados ainda está vazia. ${f.nome} fica marcado, e ${item.porPessoa != null ? 'o total aparece quando houver convidados' : 'o valor na festa não muda. Com a lista pronta, dá para usar esta proposta na festa'}.` : `Ainda não há proposta com preço. ${f.nome} fica marcado, e o valor na festa não muda.`}</p>
    {e && !e.contratado && <ul className="efeito">{frasesDoEfeito(e).map((x) => <li key={x}>{x}</li>)}</ul>}
    <Formulario botao={`Escolher ${f.nome}`} enviar={() => agir(`/fornecedores/${f.id}/escolher`, {}, { recado: recadoDaEscolha(d, f) })}></Formulario>
    {e && !e.contratado && <button className="quieto" onClick={() => testar(e.total)}>Testar a entrada e as parcelas antes</button>}</>;
}

/** O que ainda não chegou ao servidor fica guardado neste aparelho e volta quando a reunião abre de novo. */
const rascunho = { chave: (id, p) => `resposta ${id} ${p}`, ler: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, por: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem espaço ou navegação privada: segue só na tela */ } } };

/** Uma pergunta com o espaço da resposta. Salva sozinha, porque a reunião não espera. */
function Pergunta({ q, n, id, salvar, tirar }) {
  const chave = id && rascunho.chave(id, q.p), [inicio] = useState(() => (chave && rascunho.ler(chave)) ?? { r: q.r, antes: q.r });
  const [texto, setTexto] = useState(inicio.r), ultimo = useRef(inicio.antes), agora = useRef(inicio.r), [estado, setEstado] = useState('');
  agora.current = texto;
  // A outra pessoa respondeu: a tela acompanha, a não ser que esta esteja escrevendo aqui.
  useEffect(() => { if (q.r.trim() === agora.current.trim()) { ultimo.current = agora.current; if (chave) rascunho.por(chave, null); } else if (agora.current.trim() === ultimo.current.trim()) { ultimo.current = q.r; setTexto(q.r); } }, [q.r]);
  const guardar = async () => { const r = agora.current; if (r.trim() === ultimo.current.trim()) { if (chave && estado !== 'Salvando') rascunho.por(chave, null); return; } const antes = ultimo.current; ultimo.current = r; setEstado('Salvando'); if (await salvar(q, r, antes)) { setEstado('Salvo'); if (chave && agora.current === r) rascunho.por(chave, null); } else { ultimo.current = antes; setEstado('Não salvou. Toquem na resposta e tentem de novo.'); } };
  const g = useRef(guardar); g.current = guardar;
  useEffect(() => { if (texto.trim() === ultimo.current.trim()) return; const t = setTimeout(() => g.current(), 1500); return () => clearTimeout(t); }, [texto]);
  useEffect(() => () => { g.current(); }, []);
  return <li data-respondida={texto.trim() ? '' : undefined}><label><span className="pergunta"><b>{n}</b>{q.p}</span>{q.porque && <small>{q.porque}</small>}<textarea rows={texto.length > 80 || texto.includes('\n') ? 3 : 1} maxLength="1500" value={texto} onChange={(e) => { setTexto(e.target.value); setEstado(''); if (chave) rascunho.por(chave, { r: e.target.value, antes: ultimo.current }); }} onBlur={guardar} placeholder="O que responderam" /></label>
    <p className="miudo"><span role="status">{estado}</span>{tirar && !texto.trim() && <button type="button" className="elo" onClick={tirar} aria-label={`Tirar a pergunta: ${q.p}`}>Tirar</button>}{q.fonte && <a href={q.fonte} target="_blank" rel="noreferrer" aria-label={`Fonte: ${q.p}`}>De onde vem isso</a>}</p></li>;
}

export function Reuniao({ d, f, agir, abrir, avisar }) {
  const [envio] = useState(() => crypto.randomUUID?.()), [deNovo] = useState(reenvio);
  const propor = (valores, recado) => deNovo(propostaDe(f), (base, foram) => mudouNaProposta(base, valores, foram), (campos) => agir(`/fornecedores/${f.id}/proposta`, { id: envio, ...campos }, { manter: true, recado }).then((r) => { setErro(''); return r; }));
  const [soPreco, setSoPreco] = useState(false), [minha, setMinha] = useState(''), [erro, setErro] = useState(''), item = itemDe(d, f), todas = roteiro(f), faltam = todas.filter((q) => !q.r).length, lista = soPreco ? todas.filter((q) => q.preco) : todas, texto = textoDasPerguntas(f, item?.nome ?? ''), aberta = useRef(true);
  useEffect(() => { aberta.current = true; return () => { aberta.current = false; }; }, []);
  const mandar = (l) => agir(`/fornecedores/${f.id}/respostas`, { respostas: JSON.stringify(l) }, { manter: true, recado: '' }).then(() => { setErro(''); return true; }, (x) => { if (aberta.current) setErro(x.message); else avisar('Uma resposta não foi salva. Ela está guardada neste aparelho: abram a reunião de novo.'); return false; });
  const porMinha = async () => { const p = minha.trim(); if (!p) return true; if (!await mandar([{ p, r: f.respostas.find((x) => x.p === p)?.r ?? '', minha: true }])) return false; setMinha(''); setSoPreco(false); return true; };
  const seguir = (tipo) => async (e) => {
    const janela = e.currentTarget.closest('dialog'), preco = janela.querySelector('.na-conversa form[data-mexeu]');
    if (preco) try { await propor(Object.fromEntries(new FormData(preco)), ''); } catch (x) { return setErro(x.message); }
    if (!await porMinha()) return;
    janela.querySelectorAll('form[data-mexeu]').forEach((x) => x.removeAttribute('data-mexeu'));   // já foi tudo salvo: não há o que perguntar
    abrir({ tipo, id: f.id });
  };
  return <div className="reuniao">
    <p>{[item?.nome, f.reuniaoDia && `${dia(f.reuniaoDia)}${f.reuniaoHora ? `, às ${f.reuniaoHora}` : ''}`].filter(Boolean).join(', ')}. {faltam ? `${faltam === 1 ? 'Falta 1 resposta' : `Faltam ${faltam} respostas`}.` : 'Tudo respondido.'} O que vocês escrevem aqui se salva sozinho.</p>
    <div className="botoes"><Copiar texto={texto}>Copiar as perguntas</Copiar><a className="quieto" href={paraWhatsApp(texto)} target="_blank" rel="noreferrer">Mandar no WhatsApp</a>{!f.reuniaoDia && <button className="quieto" onClick={seguir('fornecedor')}>Marcar o dia</button>}</div>
    <PorFora d={d} f={f} propor={propor} />
    <div className="filtros" role="group" aria-label="Mostrar"><button type="button" aria-pressed={!soPreco} onClick={() => setSoPreco(false)}>Todas</button><button type="button" aria-pressed={soPreco} onClick={() => setSoPreco(true)}>As que mexem no preço</button></div>
    {erro && <p className="erro" role="alert">{erro}</p>}
    <ol className="perguntas">{lista.map((q) => <Pergunta key={q.p} q={q} n={todas.indexOf(q) + 1} id={d.exemplo ? null : f.id} salvar={(x, r, antes) => mandar([{ p: x.p, r, minha: !!x.minha, antes }])} tirar={q.minha && !q.r ? () => mandar([{ p: q.p, r: '', antes: '' }]) : null} />)}</ol>
    <form className="formulario" onSubmit={async (e) => { e.preventDefault(); const form = e.currentTarget; if (await porMinha()) form.removeAttribute('data-mexeu'); }}><label>Uma pergunta de vocês<span className="link-e-botao"><input value={minha} maxLength="200" onChange={(e) => setMinha(e.target.value)} placeholder="Vocês tocam a nossa música?" /><button className="quieto" disabled={!minha.trim()}>Pôr na lista</button></span></label></form>
    {contratos.length > 0 && <section className="contrato-do-item"><h3>O que precisa estar no papel</h3><ul className="no-papel">{contratos.map((x) => <li key={x}><Icone nome="certo" />{x}</li>)}</ul></section>}
    {f.situacao !== 'Escolhido' && <button className="botao" onClick={seguir('escolher')}>Gostamos. Escolher {f.nome}</button>}
  </div>;
}

/** O preço e o que apareceu por fora, mexidos ali mesmo durante a conversa. */
function PorFora({ d, f, propor }) {
  const e = efeito(d, f);
  return <section className="na-conversa no-vinho"><Formulario botao="Refazer a conta" enviar={({ preco, porFora }) => propor({ preco, porFora }, f.situacao === 'Escolhido' && itemDe(d, f)?.contratado == null && ((lerReais(preco) ?? null) !== f.preco || (lerReais(porFora) ?? 0) !== f.porFora) ? 'Anotado. A festa já mudou.' : 'Proposta anotada.')}>
    <div className="lado-a-lado"><label>A proposta{f.porPessoa && ', por pessoa'}<span className="com-cifra">R$<input key={f.preco} name="preco" inputMode="decimal" defaultValue={f.preco != null ? emReais(f.preco) : ''} /></span></label><label>Apareceu algo por fora?<span className="com-cifra">R$<input key={f.porFora} name="porFora" inputMode="decimal" defaultValue={f.porFora ? emReais(f.porFora) : ''} placeholder="0" /></span></label></div></Formulario>
    <div role="status">{e ? <><p className="grande">{reais(e.total)}</p>{frasesDoEfeito(e).map((x) => <p key={x}>{x}</p>)}</> : <p>Com a proposta, a conta diz na hora se cabe na festa de vocês.</p>}</div></section>;
}
