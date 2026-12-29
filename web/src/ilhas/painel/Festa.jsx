import { useRef, useState } from 'react';
import { lerReais, reais } from '../../lib/contas.js';
import { antecedencia, daProposta, fotoDoItem, quemFaz, quemProcurar, semFornecedor, tipos, totalDe, pessoasNaConta } from '../../lib/fornecedores.js';
import { emReais, foraDoContrato, noDia } from '../../lib/frases.js';
import { andamento, situacaoDaParte, tituloDaFesta } from '../../lib/pagamento.js';
import { Pt } from '../Marca.jsx';
import PodemosFechar from '../PodemosFechar.jsx';
import { Formulario } from './Janela.jsx';
import { Icone, Mais, Trilha, useFoco, ValorNaHora } from './pecas.jsx';

/** Os campos que o servidor espera, a partir do item como está. */
const comoFormulario = (i) => ({ versao: i.versao, descricao: i.nome, categoria: i.categoria, minimo: i.minimo, previsto: emReais(i.porPessoa != null ? 0 : i.previsto), porPessoa: i.porPessoa ? emReais(i.porPessoa) : '', fixo: i.fixo ? emReais(i.fixo) : '', unidades: i.porPessoa != null ? '' : i.unidades ?? '', nomes: i.porPessoa != null ? '' : i.nomes.join('\n'), fornecedor: i.fornecedor ?? '', contato: i.contato ?? '' });

/** Uma parte da festa: em que pé ela está, quanto custa e o próximo passo. */
function Parte({ c, d, abrir, subir, fazer, primeiro }) {
  const i = c.item, cru = d.itens.find((x) => x.id === i.id), opcoes = d.fornecedores.filter((f) => f.itemId === i.id && f.situacao !== 'Descartado'), quem = quemFaz(d, cru), porPessoa = cru.porPessoa != null, como = situacaoDaParte(c, d.hoje), pg = i.contratado ? andamento(cru, d.hoje) : null;
  const salvar = (texto) => fazer(`/orcamento/${i.id}`, { ...comoFormulario(cru), ...(porPessoa ? { porPessoa: texto } : { previsto: texto }) }, { recado: 'Valor mudado. A conta já acompanhou.' });
  return <li data-estado={como.estado} data-primeiro={primeiro ? '' : undefined}>
    <img className="parte-foto" src={`/fotos/${fotoDoItem(i.nome)}-${primeiro ? 1280 : 640}.webp`} alt="" loading="lazy" />
    <div className="parte-nome">{primeiro && <p className="comecem">Comecem por este</p>}<h2>{i.nome}</h2>{primeiro?.prazo && <p>{primeiro.prazo}</p>}<p className="parte-situacao">{como.estado !== 'aberto' && <><span className="marca-estado">{como.estado === 'pago' && <Icone nome="certo" />}{como.nome}</span> </>}<span>{como.texto}</span></p>{pg?.quantas > 1 && pg.proxima && <Trilha parte={pg.pagas / pg.quantas} />}
      {(opcoes.length > 0 || quem) && <button className="elo" onClick={() => abrir({ tipo: 'opcoes', id: i.id })}>{quem ? `Com ${quem.nome}` : `${opcoes.length} ${opcoes.length === 1 ? 'fornecedor em vista' : 'fornecedores em vista'}`}</button>}</div>
    {i.contratado ? <div className="valor-na-hora"><span><b>{reais(pg.total)}</b><small>{pg.falta && pg.falta < pg.total ? `faltam ${reais(pg.falta)}` : pg.falta ? 'combinado' : 'pago'}{i.valor > pg.total && `, e mais ${reais(i.valor - pg.total)} de quem entrou depois na lista`}</small></span></div>
      : <ValorNaHora key={`${cru.porPessoa ?? cru.previsto}`} nome={i.nome} valor={porPessoa ? cru.porPessoa : cru.previsto} sufixo={porPessoa ? `por pessoa${cru.fixo ? `, mais ${reais(cru.fixo)} fixos` : ''}. ${i.valor ? `${reais(i.valor)} no total` : 'Falta a lista'}` : i.unidades ? `por ${i.unidades}` : null} salvar={salvar} />}
    <div className="parte-acoes">{i.contratado ? <button className="quieto ver-parcelas" onClick={() => abrir({ tipo: 'pagamento', id: i.id })} aria-label={`Ver o pagamento de ${i.nome}`}>{pg.quantas > 1 ? 'Ver parcelas' : 'Ver pagamento'}</button> : <>{primeiro && !opcoes.length && <button className="botao ouro" onClick={() => abrir({ tipo: 'opcoes', id: i.id })}>Procurar fornecedor</button>}<button className={primeiro && !opcoes.length ? 'quieto' : 'botao'} onClick={() => abrir({ tipo: 'pagamento', id: i.id })} aria-label={`Fechamos: ${i.nome}`}>Fechamos</button></>}<Mais nome={i.nome}><button type="button" onClick={() => abrir({ tipo: 'item', id: i.id })}>Editar</button>{subir && <button type="button" onClick={subir}>Fazer antes</button>}{!i.contratado && !semFornecedor(i.nome) && !(primeiro && !opcoes.length) && <button type="button" onClick={() => abrir({ tipo: 'opcoes', id: i.id })}>Procurar fornecedor</button>}</Mais></div></li>;
}

export function Festa({ d, s, abrir, ir, fazer }) {
  const itens = s.festa.itens, abertos = itens.filter((c) => !c.item.contratado), fechados = itens.filter((c) => c.item.contratado);
  // O servidor sobe uma posição por vez, na ordem inteira: passa também pelos já fechados, que não aparecem no meio.
  const passar = async (c, antes) => { const quantas = itens.indexOf(c) - itens.indexOf(antes); for (let k = 0; k < quantas; k++) if (!(await fazer(`/orcamento/${c.item.id}/mover`, { para: 'cima' }, { recado: k < quantas - 1 ? '' : `“${c.item.nome}” vem antes de “${antes.item.nome}”.` }))) return; };
  const grupo = (l, podeSubir) => <ol className="festa">{l.map((c, n) => <Parte key={c.item.id} c={c} d={d} abrir={abrir} subir={podeSubir && n > 0 ? () => passar(c, l[n - 1]) : null} fazer={fazer} />)}</ol>;
  // Quem some primeiro da agenda vem na frente. Com uma coisa só para fechar, não há por onde começar.
  const urgente = abertos.length > 1 && !(d.evento.data && d.evento.data < d.hoje) ? quemProcurar(d, d.evento.data ? s.mesesDeCaixa : null)[0] : null, primeiro = urgente && abertos.find((c) => c.item.id === urgente.item.id);
  const semValor = itens.filter((c) => c.estado === 'sem-valor');
  const faltando = Object.entries(tipos).filter(([t, x]) => t !== 'outro' && !d.itens.some((i) => x.acha.test(i.nome)));
  const sugestoes = itens.length > 0 && faltando.length > 0 && <div className="sugestoes"><span>Esqueceram algo?</span>{faltando.slice(0, 6).map(([t, x]) => <button key={t} onClick={() => abrir({ tipo: 'item', nome: x.nome })}><Icone nome="mais" />{x.nome}</button>)}</div>;
  if (!itens.length) return <><header className="cabeca-da-tela no-vinho"><h1>O que não pode faltar?</h1><p>Toquem em uma foto para pôr na lista e dizer quanto custa. A lista começa pelo que importa mais.</p><button className="botao ouro" onClick={() => abrir({ tipo: 'item' })}>Escrever outra coisa</button></header>
    <ul className="comecar-festa">{Object.entries(tipos).filter(([t]) => t !== 'outro').map(([t, x]) => <li key={t}><button onClick={() => abrir({ tipo: 'item', nome: x.nome })}><img src={`/fotos/${x.foto}-640.webp`} alt="" loading="lazy" /><span><Icone nome="mais" />{x.nome}</span></button></li>)}</ul></>;
  return (
    <>
      <header className="cabeca-da-tela no-vinho"><h1>{tituloDaFesta(s)}<Pt /></h1>
        <p>{semValor.length > 0 && `Falta saber quanto custa “${semValor[0].item.nome}”. `}{s.orcado > 0 && `${semValor.length ? 'O que já tem preço soma' : 'A festa inteira custa'} ${reais(s.orcado)}${s.pago ? `, e ${reais(s.pago)} já estão pagos` : ''}. `}{noDia(d, s)}</p>
        <div className="botoes"><button className="botao ouro grande" onClick={() => abrir({ tipo: 'item' })}><Icone nome="mais" />Pôr na festa</button>{s.furo ? <button className="quieto" onClick={() => ir('pagar')}>Ver o que falta pagar</button> : s.faltaNoDia > 0 && s.paraAFesta > 0 && <button className="quieto" onClick={() => abrir({ tipo: 'plano' })}>Ver quanto guardar por mês</button>}</div></header>
      {s.semNumero.map((i) => <p key={i.id} className="faixa">Para quantas pessoas é o contrato de “{i.nome}”? <button className="elo" onClick={() => abrir({ tipo: 'item', id: i.id })}>Contar</button></p>)}
      {s.foraDoContrato.map((i) => <p key={i.id} className="faixa">{foraDoContrato(i)}</p>)}
      {abertos.length > 0 && <section><h2 className="subtitulo">Falta fechar <small>{abertos.length}</small></h2>{primeiro && <ol className="festa"><Parte key={primeiro.item.id} c={primeiro} d={d} abrir={abrir} fazer={fazer} primeiro={{ prazo: urgente.prazo && `Costuma se fechar ${antecedencia(urgente.prazo)} antes da festa.` }} /></ol>}{grupo(primeiro ? abertos.filter((c) => c !== primeiro) : abertos, true)}</section>}
      {sugestoes}
      {fechados.length > 0 && <section><h2 className="subtitulo">Já fechados <small>{fechados.length}</small></h2>{grupo(fechados)}</section>}
    </>
  );
}

/** O fornecedor que veio de outra tela já chega escolhido. */
export const proposta = { fornecedor: null };
const PRIMEIRAS = 6;
export function Fechar({ d, s, abrir, ir }) {
  const n = pessoasNaConta(d), aberto = (id) => d.itens.find((i) => i.id === id && i.contratado == null);
  const prontas = [...d.fornecedores.filter((f) => f.situacao !== 'Descartado' && aberto(f.itemId)).map((f) => ({ id: f.id, item: f.itemId, nome: f.nome, dela: daProposta(f), para: aberto(f.itemId).nome, valor: totalDe(f, n) })).filter((x) => x.valor),
    ...d.itens.filter((i) => i.contratado == null && i.previsto > 0 && !d.fornecedores.some((f) => f.itemId === i.id && f.situacao !== 'Descartado' && totalDe(f, n))).map((i) => ({ id: i.id, item: i.id, nome: i.nome, valor: i.previsto }))];
  const [qual, setQual] = useState(() => { const id = proposta.fornecedor; proposta.fornecedor = null; return id; }), [avulsa, setAvulsa] = useState(null), [todas, setTodas] = useState(false);
  const x = qual === 'outra' ? avulsa : prontas.find((y) => y.id === qual) ?? prontas[0] ?? avulsa, vistas = todas ? prontas : prontas.slice(0, PRIMEIRAS); if (x && x !== avulsa && !vistas.includes(x)) vistas.push(x);
  // Depois de registrar, a proposta já é contrato: mostra as parcelas, em vez de deixar a mesma conta aberta.
  const registrou = () => ir('pagar');
  return <><header className="cabeca-da-tela no-vinho"><h1>Podemos fechar?</h1><p>Antes de assinar, vejam se a proposta cabe no dinheiro de vocês. Nada é gravado.</p>
    {prontas.length > 0 && <fieldset className="qual-proposta"><legend>Qual proposta?</legend><div>{vistas.map((y) => <button key={y.id} type="button" aria-pressed={y === x} onClick={() => setQual(y.id)}><b>{y.nome}</b><small>{y.para ? `${y.para}, ` : ''}{reais(y.valor)}</small></button>)}
      <button type="button" aria-pressed={qual === 'outra'} onClick={() => { setAvulsa(null); setQual('outra'); }}><b>Outra proposta</b><small>Escrever o preço</small></button></div>{prontas.length > PRIMEIRAS && <button type="button" className="elo" aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? 'Mostrar menos' : `Ver as ${prontas.length}`}</button>}</fieldset>}</header>
    {x ? <PodemosFechar key={x.id} noPainel nome={x.nome} outras={s.outras} combinado={d.evento.porMes > 0} semData={!d.evento.data} combinar={(porMes) => abrir({ tipo: 'plano', porMes })} fechou={(plano) => abrir({ tipo: 'pagamento', id: aberto(x.item)?.id, plano, proposta: x.dela, registrou })} base={{ total: x.valor, entrada: Math.round(x.valor / 200) * 100, guardado: s.naConta, porMes: s.plano, meses: s.mesesDeCaixa, festa: s.ateLa }} />
      : <section className="cartao folha-solta"><Formulario botao="Ver se cabe" enviar={async ({ valor }) => { const v = lerReais(valor); if (!v || v < 10000) throw new Error('Escrevam o preço inteiro, a partir de R$ 100.'); setAvulsa({ id: 'avulsa', nome: 'O que pediram', valor: Math.min(v, 100000000) }); }}><label>De quanto é a proposta?<span className="com-cifra">R$<input name="valor" inputMode="decimal" autoComplete="off" placeholder="5.000" autoFocus={qual === 'outra'} required /></span></label></Formulario></section>}</>;
}
