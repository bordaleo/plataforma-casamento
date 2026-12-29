import { useDeferredValue, useId, useMemo, useState } from 'react';
import { reais, situacao } from '../../lib/contas.js';
import { diaCurto, emReais } from '../../lib/frases.js';
import { abrirPlano, aceitarQueda, comPlano, ajustarParcela, avisoDaFalta, calcularPlano, corrigirFeita, dizerSePagou, erroDoPlano, escreverTotal, formas, maisUma, marcarParcela, noQue, paraEnviar, parcelasIguais, quandoVence, rascunhoDe, retratoDe, tirarParcela, trocarModo, umaAUma } from '../../lib/pagamento.js';
import { Formulario, podeSair } from './Janela.jsx';
import { Icone } from './pecas.jsx';

const Fichas = ({ titulo, nome, valor, mudar, opcoes }) => <fieldset className="escolhas"><legend>{titulo}</legend><div className="fichas grandes">{opcoes.map(([v, texto]) => <label key={v}><input type="radio" name={nome} value={v} checked={valor === v} onChange={() => mudar(v)} /><span>{texto}</span></label>)}</div></fieldset>;
const Valor = ({ titulo, dica, ...r }) => <label>{titulo}<span className="com-cifra">R$<input inputMode="decimal" autoComplete="off" {...r} /></span>{dica && <small>{dica}</small>}</label>;
/** Os botões ficam fora do rótulo: dentro dele, tocar no título apertaria o primeiro. */
function Vezes({ titulo, valor, vezes, mudar }) {
  const id = useId();
  return <div className="quantas-vezes"><label htmlFor={id}>{titulo}</label><div className="contador"><button type="button" onClick={() => mudar(Math.max(1, vezes - 1))} aria-label="Uma parcela a menos">−</button><input id={id} type="number" inputMode="numeric" min="1" max="60" value={valor} onChange={(e) => mudar(e.target.value)} required /><button type="button" onClick={() => mudar(Math.min(60, vezes + 1))} aria-label="Uma parcela a mais">+</button></div></div>;
}
export const Quantas = ({ valor }) => <label>Para quantas pessoas é o contrato?<input name="pessoas" type="number" inputMode="numeric" min="1" max="5000" defaultValue={valor || ''} required /><small>É o número que está no papel, e não o da lista.</small></label>;

/** As parcelas como fichas: tocar em uma diz que ela foi paga, tocar de novo desfaz. */
export function Parcelas({ lista, hoje, marcar, nome }) {
  return <ol className="parcelas">{lista.map((p, n) => { const paga = !!p.pagoEm, atrasada = !paga && !!p.vencimento && p.vencimento < hoje, semDia = !(p.pagoEm ?? p.vencimento);
    return <li key={p.id ?? n}><button type="button" aria-pressed={paga} data-atrasada={atrasada ? '' : undefined} onClick={() => marcar(p, n, !paga)} aria-label={`${nome ? `${nome}, ` : ''}parcela ${n + 1} de ${lista.length}, ${reais(p.valor)}, ${paga ? 'paga' : semDia ? 'falta a data' : quandoVence(hoje, p.vencimento)}. ${paga ? 'Desfazer' : 'Marcar como paga'}`}>
      <span className="parcela-topo">{lista.length > 1 ? `${n + 1}ª` : 'Única'}<i aria-hidden="true">{paga && <Icone nome="certo" />}</i></span><b>{reais(p.valor)}</b><span>{semDia ? 'Falta a data' : `${paga ? 'Paga' : atrasada ? 'Venceu' : 'Vence'} ${diaCurto(p.pagoEm ?? p.vencimento, hoje)}`}</span></button></li>; })}</ol>;
}

function Plano({ d, s, item, nome, plano, proposta, registrou, agir }) {
  // O pagamento como estava quando a janela abriu: se a outra pessoa mexer nele, o servidor recusa em vez de apagar o que ela fez.
  const novo = !item, porPessoa = item?.porPessoa > 0, [p, setP] = useState(() => comPlano(abrirPlano(item, d.hoje), d.hoje, plano)), c = calcularPlano(p, d.hoje), por = (x) => setP((a) => ({ ...a, ...x }));
  // Quem já tinha anotado isto vê o que anotou; em um pagamento novo, é opcional e fica recolhido.
  const [maisAberto] = useState(() => !!p.forma || p.juros !== 'nao');
  const [comoAbriu] = useState(() => rascunhoDe(abrirPlano(item, d.hoje), d.hoje)), temFeitas = c.feitas.length > 0, marcou = c.faltam.some((x) => x.pagoEm);

  // A conta inteira com este pagamento dentro, antes de salvar.
  const teste = useDeferredValue(JSON.stringify(c.lista));
  const depois = useMemo(() => { const parcelas = JSON.parse(teste).map((x, k) => ({ ...x, id: `t${k}`, numero: k + 1 })), t = parcelas.reduce((x, y) => x + y.valor, 0); if (!t) return null; const i = { ...(item ?? { id: 'novo', nome: '', previsto: t, parcelas: [] }), contratado: t, parcelas }; return situacao({ ...d, itens: item ? d.itens.map((x) => (x.id === item.id ? i : x)) : [...d.itens, i] }); }, [teste, d]);

  const salvar = async (campos) => {
    const erro = erroDoPlano(p, c); if (erro) throw new Error(erro);
    const id = item?.id ?? campos.id, rota = `/orcamento/${id}/contrato`, aVista = c.aVista ? emReais(c.aVista) : '', pagas = c.lista.filter((x) => x.pagoEm).length;
    if (novo) await agir('/orcamento', { id, descricao: campos.descricao, categoria: 'Festa', previsto: emReais(c.total), minimo: 1 }, { manter: true, recado: '' });
    const ficou = retratoDe({ contratado: c.total, forma: p.forma, aVista: c.aVista, porPessoa: item?.porPessoa, contratadas: campos.pessoas ? Number(campos.pessoas) : item?.contratadas, parcelas: c.lista });
    const desfazer = item?.contratado == null ? undefined : () => agir(rota, { lista: paraEnviar(item.parcelas), antes: ficou, forma: item.forma ?? '', avista: item.aVista ? emReais(item.aVista) : '', ...(item.contratadas && { pessoas: item.contratadas }) }, { manter: true, recado: 'O pagamento voltou como estava.' });
    const recado = `${item?.nome ?? campos.descricao}: ${c.lista.length > 1 ? `${pagas} de ${c.lista.length} parcelas pagas` : pagas ? 'pago' : 'falta pagar'}. A conta já mudou.`;
    await agir(rota, { id: campos.id, ...proposta, ficou, lista: paraEnviar(c.lista), antes: p.retrato, forma: p.forma, avista: aVista, ...(campos.pessoas && { pessoas: campos.pessoas }) }, { recado, desfazer });
    registrou?.();
  };

  // Antes de a pessoa mexer, a data e o jeito de pagar são só um palpite da janela: não é hora de alarme.
  const falta = depois && (plano || item?.contratado != null || rascunhoDe(p, d.hoje) !== comoAbriu) && avisoDaFalta(d.hoje, s, depois);
  const resumo = depois && <div className="efeito" role="status">{c.correcoes.length > 0 && <span data-falta="">Muda um pagamento já feito. {c.correcoes.join(' ')}</span>}{c.caiu && <span data-falta="">O total cai de {reais(c.caiu.de)} para {reais(c.caiu.para)}.</span>}{c.perguntar && <label className="marcar"><input type="checkbox" checked={c.aceitou} onChange={(e) => { const sim = e.target.checked; setP((a) => aceitarQueda(a, d.hoje, sim)); }} /> O preço diminuiu mesmo</label>}<strong>{c.lista.length > 1 ? `${c.lista.length} parcelas` : 'De uma vez'}{p.forma ? ` ${noQue(p.forma)}` : ''}: {reais(c.total)}</strong>
    {depois.caixa < 0 ? <span data-falta="">O guardado não cobre o que foi pago: faltam {reais(-depois.caixa)}.</span> : (!falta || depois.caixa !== s.caixa) && <span>{depois.caixa === s.caixa ? 'Hoje nada sai do dinheiro guardado.' : `No banco ficam ${reais(depois.caixa)}.`}</span>}
    {falta && <span data-falta="">{falta}</span>}</div>;

  return <Formulario rodape={resumo} botao={item?.contratado != null ? 'Salvar as mudanças' : 'Registrar'} enviar={salvar} mudou={rascunhoDe(p, d.hoje) !== comoAbriu}>
    {novo && <label>O que é<input name="descricao" maxLength="120" defaultValue={nome} placeholder="Convites, aliança, lembrancinhas" required data-foco="" /></label>}
    {temFeitas && <section className="ja-pagas"><h3>Já pagos: {reais(c.feitas.reduce((t, f) => t + (f.pagoEm ? f.valor : 0), 0))}</h3>
      {!p.corrigindo ? <><ul>{c.feitas.map((f, k) => <li key={k}><Icone nome="certo" /><b>{reais(f.valor)}</b><span>em {diaCurto(f.pagoEm, d.hoje)}{f.porFora ? ', de outro lugar' : ''}</span></li>)}</ul><p className="miudo">Mudar o que falta não mexe nestes.</p><button type="button" className="elo" onClick={() => por({ corrigindo: true })}>Corrigir ou desfazer um pagamento</button></>
        : <ol className="corrigir">{p.feitas.map((f, k) => f.desfeito ? <li key={k} className="desfeita"><span>{reais(c.feitas[k].valor)} volta a ficar em aberto.</span><button type="button" className="elo" onClick={() => setP((a) => corrigirFeita(a, k, 'desfeito', false))}>Foi pago, sim</button></li> : <li key={k}><Valor titulo="Quanto foi" value={f.valor} onChange={(e) => setP((a) => corrigirFeita(a, k, 'valor', e.target.value))} required /><label>Quando pagaram<input type="date" value={f.pagoEm} max={d.hoje} onChange={(e) => setP((a) => corrigirFeita(a, k, 'pagoEm', e.target.value))} required /></label>
          <label>De onde saiu<select value={f.porFora ? 'fora' : 'daqui'} onChange={(e) => setP((a) => corrigirFeita(a, k, 'porFora', e.target.value === 'fora'))}><option value="daqui">Do que guardamos aqui</option><option value="fora">De outro lugar</option></select></label><button type="button" className="elo" onClick={() => setP((a) => corrigirFeita(a, k, 'desfeito', true))}>Este não foi pago</button></li>)}</ol>}</section>}
    <Fichas titulo={temFeitas ? 'E o que falta, como vão pagar?' : 'Como vocês pagam?'} nome="modo" valor={p.modo} mudar={(v) => setP((a) => trocarModo(a, d.hoje, v))} opcoes={[...(temFeitas ? [['nada', 'Não falta nada']] : []), ['vez', 'De uma vez'], ['parcelas', 'Parcelado']]} />
    {p.modo === 'nada' && p.pendentes.length > 0 && <><Fichas titulo={`Aqui ainda ${p.pendentes.length === 1 ? 'há uma parcela' : `há ${p.pendentes.length} parcelas`} em aberto. O que aconteceu?`} nome="resto" valor={p.resto} mudar={(v) => por({ resto: v })} opcoes={[['pagas', 'Já pagamos tudo'], ['menos', 'O preço diminuiu']]} />
      {p.resto === 'pagas' && <label>Quando pagaram o resto<input type="date" value={p.restoEm} max={d.hoje} onChange={(e) => por({ restoEm: e.target.value })} required /></label>}</>}
    {p.modo === 'vez' && <><Valor titulo={temFeitas ? 'Quanto falta' : 'Quanto'} value={p.fonte.texto} onChange={(e) => { const t = e.target.value; setP((a) => escreverTotal(a, t)); }} placeholder="1.500" required />
      <Fichas titulo="Já pagaram?" nome="jafoi" valor={p.jaFoi ? 'sim' : 'nao'} mudar={(v) => setP((a) => dizerSePagou(a, d.hoje, v === 'sim'))} opcoes={[['sim', 'Já pagamos'], ['nao', 'Ainda vamos pagar']]} />
      <label>{p.jaFoi ? 'Quando pagaram' : 'Quando vence'}<input type="date" value={p.dia} max={p.jaFoi ? d.hoje : undefined} onChange={(e) => por({ dia: e.target.value })} required /></label></>}
    {p.modo === 'parcelas' && !p.ajustes && <><div className="vezes"><Vezes titulo={temFeitas ? 'Faltam quantas' : 'Quantas vezes'} valor={p.vezes} vezes={c.vezes} mudar={(vezes) => por({ vezes })} />
        <Valor titulo="Cada parcela" value={p.fonte.campo === 'cada' ? p.fonte.texto : c.cada ? emReais(c.cada) : ''} onChange={(e) => por({ fonte: { campo: 'cada', texto: e.target.value } })} placeholder="300" required />
        <Valor titulo={temFeitas ? 'Falta pagar' : 'Total'} value={p.fonte.campo === 'total' ? p.fonte.texto : c.soma ? emReais(c.soma) : ''} onChange={(e) => { const t = e.target.value; setP((a) => escreverTotal(a, t)); }} placeholder="1.500" required /></div>
      <div className="lado-a-lado"><label>{temFeitas ? 'Vencimento da próxima' : 'Vencimento da primeira'}<input type="date" value={p.primeira} onChange={(e) => por({ primeira: e.target.value })} required /><small>As outras vencem no mesmo dia dos meses seguintes.</small></label>
        {(!temFeitas || c.entrada > 0) && <Valor titulo="Entrada" dica="Deixem em branco se não houve." value={p.entrada} onChange={(e) => por({ entrada: e.target.value })} placeholder="0" />}</div>
      {c.entrada > 0 && <label>Dia da entrada<input type="date" value={p.entradaEm} onChange={(e) => por({ entradaEm: e.target.value })} required /></label>}</>}
    <details className="mais-do-pagamento" open={maisAberto}><summary>{c.comJuros ? 'Por onde e se tem juros' : 'Por onde pagam'}</summary><div>
    <Fichas titulo="Por onde?" nome="forma" valor={p.forma} mudar={(v) => por({ forma: v })} opcoes={Object.entries(formas).map(([k, f]) => [k, f.nome])} />
    {c.comJuros && <><Fichas titulo="Tem juros?" nome="juros" valor={p.juros} mudar={(v) => por({ juros: v })} opcoes={[['nao', 'Sem juros'], ['sim', 'Com juros']]} />
      {p.juros === 'sim' && <><Valor titulo="Quanto custaria tudo à vista?" dica="Com ele, a gente calcula os juros." value={p.aVista} onChange={(e) => por({ aVista: e.target.value })} placeholder="1.350" />{c.jurosSemPreco && <p className="miudo" role="status">Sem esse preço, os juros não ficam anotados. O resto do pagamento é salvo do mesmo jeito.</p>}{c.juros?.aMais > 0 && <p className="aviso" role="status">Parcelado, vocês pagam <strong>{reais(c.juros.aMais)} a mais</strong>: {c.juros.porcento.toLocaleString('pt-BR')}% no total{c.juros.aoMes != null && <>, ou cerca de <strong>{c.juros.aoMes.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% ao mês</strong></>}.{c.juros.aoMes != null && <small>Contando a entrada no dia da compra ou, sem entrada, a primeira parcela um mês depois.</small>}</p>}</>}</>}
    </div></details>
    {p.modo === 'parcelas' && c.faltam.length > 0 && <fieldset className="escolhas"><legend>{temFeitas ? 'Pagaram mais alguma?' : 'Quais já foram pagas?'}</legend><p className="miudo">{!p.marcas && marcou ? 'As que já venceram vieram marcadas. Toquem para mudar.' : 'Toquem em cada parcela que vocês já pagaram.'}</p>
      <Parcelas lista={c.faltam} hoje={d.hoje} marcar={(x, _, sim) => setP((a) => marcarParcela(a, d.hoje, x.chave, sim))} />
      {p.ajustes ? <><ol className="uma-a-uma">{p.ajustes.map((a, k) => <li key={a.chave}><span>{k + 1}ª</span><span className="com-cifra">R$<input inputMode="decimal" aria-label={`Valor da ${k + 1}ª parcela`} value={a.valor} onChange={(e) => setP((x) => ajustarParcela(x, a.chave, 'valor', e.target.value))} required /></span><input type="date" aria-label={`Vencimento da ${k + 1}ª parcela`} value={a.vencimento} onChange={(e) => setP((x) => ajustarParcela(x, a.chave, 'vencimento', e.target.value))} required />
          <button type="button" className="fechar-janela" disabled={p.ajustes.length < 2} onClick={() => setP((x) => tirarParcela(x, d.hoje, a.chave))} aria-label={`Tirar a ${k + 1}ª parcela`}><Icone nome="nao" /></button></li>)}</ol>
        <div className="botoes"><button type="button" className="elo" disabled={c.lista.length >= 60} onClick={() => setP(maisUma)}>Mais uma parcela</button><button type="button" className="elo" onClick={() => setP((x) => parcelasIguais(x, d.hoje))}>Voltar às parcelas iguais</button></div></>
        : <button type="button" className="elo" onClick={() => setP((x) => umaAUma(x, d.hoje))}>As datas ou os valores são diferentes</button>}</fieldset>}
    {marcou && <Fichas titulo={temFeitas ? 'De onde saiu o que vocês marcaram agora?' : 'De onde saiu o que já foi pago?'} nome="origem" valor={p.porFora ? 'fora' : 'daqui'} mudar={(v) => por({ porFora: v === 'fora' })} opcoes={[['daqui', 'Do que guardamos aqui'], ['fora', 'De outro lugar']]} />}
    {marcou && p.porFora && <p className="miudo">Conta como pago na festa e não diminui o dinheiro guardado. Serve para o que foi pago antes, ou por outra pessoa.</p>}
    {porPessoa && <Quantas valor={item.contratadas ?? d.convites.flatMap((x) => x.pessoas).filter((x) => x.resposta !== 'NaoVai').length} />}
  </Formulario>;
}

/** A janela de registrar: escolher a parte da festa e contar como ela é paga. Quem veio marcar uma parcela já encontra as próximas ali. */
export function RegistrarPagamento({ d, s, item, nome, plano, proposta, registrou, agir, pagar }) {
  const [alvo, setAlvo] = useState(item?.id ?? (nome ? 'novo' : null)), abertos = d.itens.filter((i) => i.contratado == null);
  const escolhido = d.itens.find((i) => i.id === alvo);
  if (item) return <Plano key={item.id} d={d} s={s} item={item} plano={plano} proposta={proposta} registrou={registrou} agir={agir} />;
  return <>
    {!alvo && s.abertas.length > 0 && <section className="contrato-do-item primeira-parte"><h3>É uma destas parcelas?</h3><ul className="contas">{s.abertas.slice(0, 3).map((p) => <li key={p.id}><div><strong>{p.item}</strong><span>{reais(p.valor)}, {quandoVence(d.hoje, p.vencimento)}</span></div><button type="button" className="botao" onClick={() => pagar(p.id, true)} aria-label={`Marcar como paga: ${p.item}, ${reais(p.valor)}`}>Já pagamos</button></li>)}</ul></section>}
    <div className="formulario"><fieldset className="escolhas"><legend>{!alvo && s.abertas.length ? 'Ou é algo novo:' : 'O que vocês fecharam?'}</legend><div className="fichas grandes">{abertos.map((i) => <label key={i.id}><input type="radio" name="alvo" checked={alvo === i.id} onChange={() => podeSair() && setAlvo(i.id)} /><span>{i.nome}</span></label>)}<label><input type="radio" name="alvo" checked={alvo === 'novo'} onChange={() => podeSair() && setAlvo('novo')} /><span>Outra coisa</span></label></div></fieldset></div>
    {alvo && <Plano key={alvo} d={d} s={s} item={escolhido} nome={nome} plano={plano} registrou={registrou} agir={agir} />}
  </>;
}
