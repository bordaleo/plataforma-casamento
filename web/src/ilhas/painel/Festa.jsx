import { useState } from 'react';
import { lerReais, reais } from '../../lib/contas.js';
import { emReais, foraDoContrato, mesDe, situacaoDoItem } from '../../lib/frases.js';
import { Ponto, Pt } from '../Marca.jsx';
import PodemosFechar from '../PodemosFechar.jsx';
import { Subir } from './pecas.jsx';

/** Se o combinado chega até a festa. Nunca diz "tudo" quando falta preço ou quando uma parcela vence sem dinheiro. */
function noDia(d, s) {
  if (!s.orcado || !(s.meses > 0)) return '';
  if (s.furo) return `Mas em ${mesDe(d.hoje, s.furo.mes)} faltam ${reais(-s.furo.saldo)} para as parcelas.`;
  if (!s.plano || !s.mesesDeCaixa) return '';
  return `Guardando ${reais(s.plano)} por mês, no dia ${s.faltaNoDia ? `ainda faltariam uns ${reais(Math.ceil(s.faltaNoDia / 10000) * 10000)}` : s.semPreco ? 'dá para o que já tem preço' : 'dá para tudo'}.`;
}

export function Festa({ d, s, abrir, subir, ir }) {
  const itens = s.festa.itens, prontos = itens.filter((c) => c.estado === 'coberto').length, p = s.festa.proximo, semValor = itens.filter((c) => c.estado === 'sem-valor');
  if (!itens.length) return <header className="cabeca-da-tela"><h1>O que não pode faltar?</h1><p>Pode ser o cartório, a música ou a comida da avó. A lista começa pelo que importa mais.</p><button className="botao" onClick={() => abrir({ tipo: 'item' })}>Pôr na festa</button></header>;
  return (
    <>
      <header className="cabeca-da-tela"><h1>{semValor.length === itens.length ? 'Falta pôr os valores' : prontos === itens.length ? (s.pago >= s.orcado ? 'Está tudo pago' : 'O dinheiro já paga tudo') : prontos ? `Já dá para ${prontos} de ${itens.length}` : 'O primeiro está chegando'}<Pt /></h1>
        <p>{p ? `${p.cobertas && p.item.nomes?.[p.cobertas] ? `O próximo lugar em “${p.item.nome}” é de ${p.item.nomes[p.cobertas]}` : `Depois vem “${p.item.nome}”`}: faltam ${reais(p.falta)}.` : semValor.length ? `Falta saber quanto custa “${semValor[0].item.nome}”.` : s.festa.sobra > 0 ? `E ainda sobram ${reais(s.festa.sobra)}.` : 'A conta fechou certinho.'}</p>
        <button className="botao" onClick={() => abrir({ tipo: 'item' })}>Pôr na festa</button></header>
      {s.semNumero.map((i) => <p key={i.id} className="faixa">Para quantas pessoas é o contrato de “{i.nome}”? <button className="elo" onClick={() => abrir({ tipo: 'item', id: i.id })}>Contar</button></p>)}
      {s.foraDoContrato.map((i) => <p key={i.id} className="faixa">{foraDoContrato(i)}</p>)}
      <ol className="festa">{itens.map((c, n) => <li key={c.item.id} data-estado={c.estado}><Ponto c={c} />
        <button type="button" className="abrir" onClick={() => abrir({ tipo: 'item', id: c.item.id })}><strong>{c.item.nome}</strong><span>{situacaoDoItem(c)}{c.item.contratado ? ', contrato assinado' : ''}</span></button>
        <b>{reais(c.item.valor)}</b><Subir nome={c.item.nome} primeiro={n === 0} subir={() => subir(c.item.id)} /></li>)}</ol>
      <p className="miudo">O dinheiro paga de cima para baixo. Contrato assinado passa na frente. {s.orcado > 0 && `${semValor.length ? 'O que já tem preço soma' : 'A festa inteira custa'} ${reais(s.orcado)}. `}{noDia(d, s)}</p>
      {s.furo ? <button className="quieto" onClick={() => ir('pagar')}>Ver o que falta pagar</button> : s.faltaNoDia > 0 && s.paraAFesta > 0 && <button className="quieto" onClick={() => abrir({ tipo: 'plano' })}>Ver quanto guardar por mês</button>}
    </>
  );
}

export function Fechar({ d, s }) {
  const [texto, setTexto] = useState(''), [total, setTotal] = useState(null), abertos = d.itens.filter((i) => i.contratado == null && i.previsto > 0), lido = lerReais(texto);
  return <><header className="cabeca-da-tela"><h1>Podemos fechar?</h1><p>Ponham aqui a proposta do fornecedor antes de assinar. Nada é gravado.</p>{total != null && <button className="quieto" onClick={() => setTotal(null)}>Outra proposta</button>}</header>
    {total == null ? <form className="formulario proposta" onSubmit={(e) => { e.preventDefault(); if (lido > 0) setTotal(lido); }}>
      <label>De quanto é a proposta?<span className="com-cifra">R$<input inputMode="decimal" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="14.400" required /></span></label>
      {abertos.length > 0 && <div className="fichas" role="group" aria-label="Usar um valor da festa">{abertos.map((i) => <button key={i.id} type="button" onClick={() => { setTexto(emReais(i.previsto)); setTotal(i.previsto); }}>{i.nome}, {reais(i.previsto)}</button>)}</div>}
      <button className="botao" disabled={!(lido > 0)}>Fazer a conta</button></form>
      : <PodemosFechar key={total} noPainel outras={s.outras} combinado={d.evento.porMes > 0} semData={!d.evento.data} base={{ total, entrada: Math.round(total / 200) * 100, guardado: s.naConta, porMes: s.plano, meses: s.mesesDeCaixa }} />}</>;
}
