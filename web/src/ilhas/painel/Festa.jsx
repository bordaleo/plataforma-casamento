import { useState } from 'react';
import { lerReais, reais } from '../../lib/contas.js';
import { fotoDoItem, semFornecedor, tipos, totalDe, pessoasNaConta } from '../../lib/fornecedores.js';
import { emReais, foraDoContrato, mesDe, situacaoDoItem } from '../../lib/frases.js';
import { semPrefixo } from '../../lib/festa.js';
import { Pt, useVar } from '../Marca.jsx';
import PodemosFechar from '../PodemosFechar.jsx';
import { Icone, Subir, ValorNaHora } from './pecas.jsx';

/** Se o combinado chega até a festa. Nunca diz "tudo" quando falta preço ou quando uma parcela vence sem dinheiro. */
function noDia(d, s) {
  if (!s.orcado || !(s.meses > 0)) return '';
  if (s.furo) return `Mas em ${mesDe(d.hoje, s.furo.mes)} faltam ${reais(-s.furo.saldo)} para as parcelas.`;
  if (!s.plano || !s.mesesDeCaixa) return '';
  return `Guardando ${reais(s.plano)} por mês, no dia ${s.faltaNoDia ? `ainda faltariam uns ${reais(Math.ceil(s.faltaNoDia / 1000) * 1000)}` : s.semPreco ? 'dá para o que já tem preço' : 'dá para tudo'}.`;
}
/** Os campos que o servidor espera, a partir do item como está. */
const comoFormulario = (i) => ({ descricao: i.nome, categoria: i.categoria, minimo: i.minimo, previsto: emReais(i.porPessoa != null ? 0 : i.previsto), porPessoa: i.porPessoa ? emReais(i.porPessoa) : '', fixo: i.fixo ? emReais(i.fixo) : '', unidades: i.porPessoa != null ? '' : i.unidades ?? '', nomes: i.porPessoa != null ? '' : i.nomes.join('\n'), fornecedor: i.fornecedor ?? '', contato: i.contato ?? '' });

/** Uma parte da festa: a foto ganha cor conforme o dinheiro chega, e o preço se muda ali mesmo. */
function Parte({ c, n, d, abrir, subir, fazer }) {
  const i = c.item, cru = d.itens.find((x) => x.id === i.id), opcoes = d.fornecedores.filter((f) => f.itemId === i.id && f.situacao !== 'Descartado'), escolhido = opcoes.find((f) => f.situacao === 'Escolhido'), porPessoa = cru.porPessoa != null;
  const salvar = (texto) => fazer(`/orcamento/${i.id}`, { ...comoFormulario(cru), ...(porPessoa ? { porPessoa: texto } : { previsto: texto }) }, { recado: 'Valor mudado. A conta já acompanhou.' });
  return <li data-estado={c.estado} ref={useVar('--parte', i.valor ? c.usado / i.valor : 0)}>
    <div className="parte-foto" aria-hidden="true"><img src={`/fotos/${fotoDoItem(i.nome)}-640.webp`} alt="" loading="lazy" /><img className="acesa" src={`/fotos/${fotoDoItem(i.nome)}-640.webp`} alt="" loading="lazy" /></div>
    <div className="parte-nome"><h2>{i.nome}</h2><p>{situacaoDoItem(c)}{i.contratado ? ', contrato assinado' : ''}</p>
      {(!semFornecedor(i.nome) || opcoes.length > 0) && <button className="elo" onClick={() => abrir({ tipo: 'opcoes', id: i.id })}>{escolhido ? `Com ${escolhido.nome}` : i.fornecedor ? `Com ${i.fornecedor}` : opcoes.length ? `${opcoes.length} ${opcoes.length === 1 ? 'fornecedor em vista' : 'fornecedores em vista'}` : 'Procurar fornecedor'}</button>}</div>
    {i.contratado ? <button className="valor-na-hora" onClick={() => abrir({ tipo: 'item', id: i.id })} aria-label={`Ver o contrato de ${i.nome}`}><span><b>{reais(i.valor)}</b><small>no contrato</small></span><Icone nome="papel" /></button>
      : <ValorNaHora key={`${cru.porPessoa ?? cru.previsto}`} nome={i.nome} valor={porPessoa ? cru.porPessoa : cru.previsto} sufixo={porPessoa ? `por pessoa${cru.fixo ? `, mais ${reais(cru.fixo)} fixos` : ''}. ${i.valor ? `${reais(i.valor)} no total` : 'Falta a lista'}` : i.unidades ? `por ${i.unidades}` : null} salvar={salvar} />}
    <div className="parte-acoes"><button className="quieto" onClick={() => abrir({ tipo: 'item', id: i.id })} aria-label={`Editar ${i.nome}`}>Editar</button><Subir nome={i.nome} primeiro={n === 0} subir={() => subir(i.id)} /></div></li>;
}

export function Festa({ d, s, abrir, subir, ir, fazer }) {
  const itens = s.festa.itens, prontos = itens.filter((c) => c.estado === 'coberto').length, p = s.festa.proximo, semValor = itens.filter((c) => c.estado === 'sem-valor');
  const faltando = Object.entries(tipos).filter(([t, x]) => t !== 'outro' && !d.itens.some((i) => x.acha.test(i.nome)));
  const sugestoes = itens.length > 0 && faltando.length > 0 && <div className="sugestoes"><span>Esqueceram algo?</span>{faltando.slice(0, 6).map(([t, x]) => <button key={t} onClick={() => abrir({ tipo: 'item', nome: x.nome })}><Icone nome="mais" />{x.nome}</button>)}</div>;
  if (!itens.length) return <><header className="cabeca-da-tela no-vinho"><h1>O que não pode faltar?</h1><p>Toquem em uma foto para pôr na lista e dizer quanto custa. A lista começa pelo que importa mais.</p><button className="botao ouro" onClick={() => abrir({ tipo: 'item' })}>Escrever outra coisa</button></header>
    <ul className="comecar-festa">{Object.entries(tipos).filter(([t]) => t !== 'outro').map(([t, x]) => <li key={t}><button onClick={() => abrir({ tipo: 'item', nome: x.nome })}><img src={`/fotos/${x.foto}-640.webp`} alt="" loading="lazy" /><span><Icone nome="mais" />{x.nome}</span></button></li>)}</ul></>;
  return (
    <>
      <header className="cabeca-da-tela no-vinho"><h1>{semValor.length === itens.length ? 'Falta pôr os valores' : prontos === itens.length ? (s.pago >= s.orcado ? 'Está tudo pago' : 'O dinheiro já paga tudo') : prontos ? `Já dá para ${prontos} de ${itens.length}` : 'O primeiro está chegando'}<Pt /></h1>
        <p>{p ? `${p.cobertas && p.item.nomes?.[p.cobertas] ? `O próximo lugar em “${p.item.nome}” é de ${p.item.nomes[p.cobertas]}` : `Depois vem “${p.item.nome}”`}: faltam ${reais(p.falta)}.` : semValor.length ? `Falta saber quanto custa “${semValor[0].item.nome}”.` : s.festa.sobra > 0 ? `E ainda sobram ${reais(s.festa.sobra)}.` : 'A conta fechou certinho.'} {s.orcado > 0 && `${semValor.length ? 'O que já tem preço soma' : 'A festa inteira custa'} ${reais(s.orcado)}. `}{noDia(d, s)}</p>
        <div className="botoes"><button className="botao ouro" onClick={() => abrir({ tipo: 'item' })}>Pôr na festa</button>{s.furo ? <button className="quieto" onClick={() => ir('pagar')}>Ver o que falta pagar</button> : s.faltaNoDia > 0 && s.paraAFesta > 0 && <button className="quieto" onClick={() => abrir({ tipo: 'plano' })}>Ver quanto guardar por mês</button>}</div></header>
      {s.semNumero.map((i) => <p key={i.id} className="faixa">Para quantas pessoas é o contrato de “{i.nome}”? <button className="elo" onClick={() => abrir({ tipo: 'item', id: i.id })}>Contar</button></p>)}
      {s.foraDoContrato.map((i) => <p key={i.id} className="faixa">{foraDoContrato(i)}</p>)}
      <p className="como-funciona">O dinheiro paga de cima para baixo. Toquem no valor para mudar e na seta para subir o que importa mais.</p>
      <ol className="festa">{itens.map((c, n) => <Parte key={c.item.id} c={c} n={n} d={d} abrir={abrir} subir={subir} fazer={fazer} />)}</ol>
      {sugestoes}
    </>
  );
}

/** Uma proposta que veio de outra tela já chega preenchida. */
export const proposta = { valor: null };
export function Fechar({ d, s, ir }) {
  const [texto, setTexto] = useState(''), [erro, setErro] = useState(''), [total, setTotal] = useState(() => { const v = proposta.valor; proposta.valor = null; return v; }), lido = lerReais(texto), n = pessoasNaConta(d);
  const prontas = [...d.fornecedores.filter((f) => f.situacao !== 'Descartado' && d.itens.find((i) => i.id === f.itemId)?.contratado == null).map((f) => ({ id: f.id, nome: f.nome, valor: totalDe(f, n) })).filter((x) => x.valor),
    ...d.itens.filter((i) => i.contratado == null && i.previsto > 0).map((i) => ({ id: i.id, nome: i.nome, valor: i.previsto }))];
  return <><header className="cabeca-da-tela no-vinho"><h1>Podemos fechar?</h1><p>Vejam aqui, antes de assinar, se uma proposta cabe no dinheiro de vocês. Nada é gravado.</p>
    {total != null ? <button className="quieto" onClick={() => setTotal(null)}>Outra proposta</button> : <><form className="proposta" onSubmit={(e) => { e.preventDefault(); if (lido > 0) setTotal(lido); else setErro('Escrevam só o valor, como 5.000.'); }}><label>De quanto é a proposta?<span className="com-cifra">R$<input inputMode="decimal" value={texto} onChange={(e) => { setTexto(e.target.value); setErro(''); }} aria-invalid={!!erro} placeholder="Ex.: 5.000" required /></span></label><p className="erro" role="alert">{erro}</p><button className="botao ouro">Fazer a conta</button></form>
      {prontas.length > 0 && <div className="sugestoes"><span>Ou usem uma daqui:</span>{prontas.slice(0, 8).map((x) => <button key={x.id} type="button" onClick={() => setTotal(x.valor)}>{x.nome}, {reais(x.valor)}</button>)}</div>}</>}</header>
    {total != null && <><PodemosFechar key={total} noPainel nomes={semPrefixo(d.evento.nome)} outras={s.outras} combinado={d.evento.porMes > 0} semData={!d.evento.data} base={{ total, entrada: Math.round(total / 200) * 100, guardado: s.naConta, porMes: s.plano, meses: s.mesesDeCaixa, festa: s.ateLa }} /><p className="faixa">Vão assinar? O contrato se registra no item, em <button className="elo" onClick={() => ir('festa')}>Festa</button>.</p></>}</>;
}
