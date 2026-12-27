import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { lerReais, reais, situacao } from '../../lib/contas.js';
import { diaCurto, emReais, mesDe } from '../../lib/frases.js';
import { formas, jurosDe, lerPlano, montarParcelas, noQue, quandoVence, somarMeses } from '../../lib/pagamento.js';
import { Formulario } from './Janela.jsx';
import { Icone } from './pecas.jsx';

const Fichas = ({ titulo, nome, valor, mudar, opcoes }) => <fieldset className="escolhas"><legend>{titulo}</legend><div className="fichas grandes">{opcoes.map(([v, texto]) => <label key={v}><input type="radio" name={nome} value={v} checked={valor === v} onChange={() => mudar(v)} /><span>{texto}</span></label>)}</div></fieldset>;
const Valor = ({ titulo, dica, ...r }) => <label>{titulo}<span className="com-cifra">R$<input inputMode="decimal" autoComplete="off" {...r} /></span>{dica && <small>{dica}</small>}</label>;
export const Quantas = ({ valor }) => <label>Para quantas pessoas é o contrato?<input name="pessoas" type="number" inputMode="numeric" min="1" max="5000" defaultValue={valor || ''} required /><small>É o número que está no papel, e não o da lista.</small></label>;

/** As parcelas como fichas: tocar em uma diz que ela foi paga, tocar de novo desfaz. */
export function Parcelas({ lista, hoje, marcar, nome }) {
  return <ol className="parcelas">{lista.map((p, n) => { const paga = !!p.pagoEm, atrasada = !paga && p.vencimento < hoje;
    return <li key={p.id ?? n}><button type="button" aria-pressed={paga} data-atrasada={atrasada ? '' : undefined} onClick={() => marcar(p, n, !paga)} aria-label={`${nome ? `${nome}, ` : ''}parcela ${n + 1} de ${lista.length}, ${reais(p.valor)}, ${paga ? 'paga' : quandoVence(hoje, p.vencimento)}. ${paga ? 'Desfazer' : 'Marcar como paga'}`}>
      <span className="parcela-topo">{lista.length > 1 ? `${n + 1}ª` : 'Única'}<i aria-hidden="true">{paga && <Icone nome="certo" />}</i></span><b>{reais(p.valor)}</b><span>{paga ? 'Paga' : atrasada ? 'Venceu' : 'Vence'} {diaCurto(p.pagoEm ?? p.vencimento, hoje)}</span></button></li>; })}</ol>;
}

function Plano({ d, s, item, nome, agir }) {
  // O pagamento como estava quando a janela abriu: se a outra pessoa mexer nele, o servidor continua recusando em vez de apagar o que ela marcou.
  const novo = !item, porPessoa = item?.porPessoa > 0, antes = useMemo(() => lerPlano(item?.parcelas ?? []), []), [eram] = useState(() => item?.parcelas ?? []), sugerido = item?.contratado ?? item?.previsto ?? 0;
  const [modo, setModo] = useState(antes?.modo ?? 'vez'), [forma, setForma] = useState(item?.forma ?? '');
  const [fonte, setFonte] = useState({ campo: 'total', texto: (antes?.total ?? sugerido) ? emReais(antes?.total ?? sugerido) : '' });
  const [entrada, setEntrada] = useState(antes?.entrada ? emReais(antes.entrada) : ''), [entradaEm, setEntradaEm] = useState(antes?.entradaEm ?? d.hoje);
  const [vezes, setVezes] = useState(antes?.modo === 'parcelas' ? antes.vezes : 3), [primeira, setPrimeira] = useState(antes?.primeira ?? somarMeses(d.hoje, 1));
  const [jaFoi, setJaFoi] = useState(antes ? !!eram[0].pagoEm : true), [dia, setDia] = useState(antes?.modo === 'vez' ? eram[0].pagoEm ?? eram[0].vencimento : d.hoje), venceEm = antes?.modo === 'vez' ? eram[0].vencimento : null;
  const [juros, setJuros] = useState(item?.aVista > 0 ? 'sim' : 'nao'), [aVista, setAVista] = useState(item?.aVista ? emReais(item.aVista) : '');
  // Cada parcela tem um nome fixo, da entrada à última: o que já foi pago segue a parcela certa quando outra entra ou sai.
  const chaves = (l, comEntrada) => l.map((_, k) => (comEntrada ? (k ? `p${k - 1}` : 'entrada') : `p${k}`)), novas = useRef(0);
  const [origem, setOrigem] = useState(() => { const c = chaves(eram, antes?.entrada > 0); return new Map(eram.map((p, k) => [c[k], p])); });
  const [pagas, setPagas] = useState(() => (antes ? new Set([...origem].filter(([, p]) => p.pagoEm).map(([c]) => c)) : null)), [porFora, setPorFora] = useState(null);
  const [ajustes, setAjustes] = useState(antes && !antes.iguais ? eram.map((p, k) => ({ chave: `p${k}`, valor: emReais(p.valor), vencimento: p.vencimento })) : null);

  const digitado = lerReais(fonte.texto) ?? 0, deEntrada = modo === 'parcelas' ? lerReais(entrada) ?? 0 : 0, n = Math.min(60, Math.max(1, Math.floor(Number(vezes)) || 1));
  const soma = modo === 'parcelas' && fonte.campo === 'cada' ? deEntrada + digitado * n : digitado;
  const planejadas = modo === 'vez' ? (soma ? [{ chave: 'p0', valor: soma, vencimento: (jaFoi && venceEm) || dia || d.hoje }] : []) : ajustes ? ajustes.map((a) => ({ chave: a.chave, valor: lerReais(a.valor) ?? 0, vencimento: a.vencimento })) : soma > deEntrada && primeira ? montarParcelas({ total: soma, entrada: deEntrada, entradaEm: entradaEm || d.hoje, vezes: n, primeira }).map((p, k, l) => ({ chave: chaves(l, deEntrada > 0)[k], valor: p.valor, vencimento: p.vencimento })) : [];
  const total = planejadas.reduce((t, p) => t + p.valor, 0), cada = planejadas[deEntrada && !ajustes ? 1 : 0]?.valor ?? 0;
  // Sem o casal dizer nada, a parcela que já venceu aparece marcada, e a tela avisa.
  const foiPaga = (p) => (modo === 'vez' ? jaFoi : pagas ? pagas.has(p.chave) : p.vencimento < d.hoje);
  // De onde saiu vale para o que está sendo marcado agora. O que já estava pago só muda quando não há nada novo.
  const recem = (p) => foiPaga(p) && !origem.get(p.chave)?.pagoEm, temNova = planejadas.some(recem);
  const lista = planejadas.map(({ chave, ...p }) => { const era = origem.get(chave), paga = foiPaga({ chave, ...p }), nova = recem({ chave, ...p });
    return { ...p, chave, id: era?.id, pagoEm: !paga ? null : modo === 'vez' ? dia || d.hoje : era?.pagoEm ?? (p.vencimento < d.hoje ? p.vencimento : d.hoje), porFora: paga && (porFora == null || (temNova && !nova) ? era?.porFora ?? false : porFora) }; });
  const temPaga = lista.some((p) => p.pagoEm), perguntadas = lista.filter((p) => p.pagoEm && (!temNova || recem(p))), fora = perguntadas.every((p) => p.porFora) ? 'fora' : perguntadas.some((p) => p.porFora) ? null : 'daqui';
  const conta = modo === 'parcelas' && juros === 'sim' ? jurosDe(total, lerReais(aVista)) : null;

  // A conta inteira com este pagamento dentro, antes de salvar.
  const teste = useDeferredValue(JSON.stringify(lista));
  const depois = useMemo(() => { const parcelas = JSON.parse(teste).map((p, k) => ({ ...p, numero: k + 1 })), t = parcelas.reduce((x, p) => x + p.valor, 0); if (!t) return null; const i = { ...(item ?? { id: 'novo', nome: '', previsto: t, parcelas: [] }), contratado: t, parcelas }; return situacao({ ...d, itens: item ? d.itens.map((x) => (x.id === item.id ? i : x)) : [...d.itens, i] }); }, [teste, d]);

  const ajustar = (k, campo, v) => setAjustes((l) => l.map((a, x) => (x === k ? { ...a, [campo]: v } : a)));
  const salvar = async (c) => {
    if (!total || planejadas.some((p) => !p.valor || !p.vencimento)) throw new Error('Confiram os valores e as datas. Um valor vale assim: 1500 ou 1.500,50.');
    if (conta?.aMais < 0) throw new Error('À vista está mais caro do que as parcelas somadas. Confiram os dois valores.');
    if (modo === 'parcelas' && !ajustes && entrada.trim() && lerReais(entrada) == null) throw new Error('Não deu para entender a entrada. Um valor vale assim: 500 ou 1.500,50.');
    if (modo === 'parcelas' && juros === 'sim' && aVista.trim() && !conta) throw new Error('Não deu para entender o preço à vista. Se não souberem, deixem em branco.');
    const id = item?.id ?? c.id;
    if (novo) await agir('/orcamento', { id, descricao: c.descricao, categoria: 'Festa', previsto: emReais(total), minimo: 1 }, { manter: true, recado: '' });
    const partes = lista.length > 1 ? `${lista.filter((p) => p.pagoEm).length} de ${lista.length} parcelas pagas` : temPaga ? 'pago' : 'falta pagar';
    await agir(`/orcamento/${id}/contrato`, { lista: JSON.stringify(lista.map((p) => ({ id: p.id, centavos: p.valor, vence: p.vencimento, pago: !!p.pagoEm, pagoEm: p.pagoEm, porFora: p.porFora }))), pagasAntes: eram.filter((p) => p.pagoEm).length, forma, avista: conta ? aVista : '', ...(c.pessoas && { pessoas: c.pessoas }) }, { recado: `${item?.nome ?? c.descricao}: ${partes}. A conta já mudou.` });
  };

  const falta = depois?.furo && !(s.furo && s.furo.saldo <= depois.furo.saldo && s.furo.mes === depois.furo.mes) ? depois.furo : null;
  const resumo = depois && <p className="efeito" role="status"><strong>{lista.length > 1 ? `${lista.length} parcelas` : 'De uma vez'}{forma ? ` ${noQue(forma)}` : ''}: {reais(total)}</strong>
    <span data-falta={falta || depois.caixa < 0 ? '' : undefined}>{depois.caixa < 0 ? `O guardado não cobre o que foi pago: faltam ${reais(-depois.caixa)}.` : falta ? `Em ${mesDe(d.hoje, falta.mes)} vão faltar ${reais(-falta.saldo)}.` : depois.caixa === s.caixa ? 'Hoje nada sai do dinheiro guardado.' : `No banco ficam ${reais(depois.caixa)}.`}</span></p>;

  return <Formulario rodape={resumo} botao={item?.contratado != null ? 'Salvar as mudanças' : 'Registrar'} enviar={salvar}>
    {novo && <label>O que é<input name="descricao" maxLength="120" defaultValue={nome} placeholder="Convites, aliança, lembrancinhas" required data-foco="" /></label>}
    <Fichas titulo="Como vocês pagam?" nome="modo" valor={modo} mudar={setModo} opcoes={[['vez', 'De uma vez'], ['parcelas', 'Parcelado']]} />
    <Fichas titulo="Por onde?" nome="forma" valor={forma} mudar={setForma} opcoes={Object.entries(formas).map(([k, f]) => [k, f.nome])} />
    {modo === 'vez' ? <><Valor titulo="Quanto" value={fonte.texto} onChange={(e) => setFonte({ campo: 'total', texto: e.target.value })} placeholder="1.500" required />
      <Fichas titulo="Já pagaram?" nome="jafoi" valor={jaFoi ? 'sim' : 'nao'} mudar={(v) => { setJaFoi(v === 'sim'); if (v === 'sim' ? dia > d.hoje : dia <= d.hoje) setDia(v === 'sim' ? d.hoje : venceEm > d.hoje ? venceEm : somarMeses(d.hoje, 1)); }} opcoes={[['sim', 'Já pagamos'], ['nao', 'Ainda vamos pagar']]} />
      <label>{jaFoi ? 'Quando pagaram' : 'Quando vence'}<input type="date" value={dia} max={jaFoi ? d.hoje : undefined} onChange={(e) => setDia(e.target.value)} required /></label></>
      : <>{!ajustes && <><div className="vezes"><label>Quantas vezes<span className="contador"><button type="button" onClick={() => setVezes(Math.max(1, n - 1))} aria-label="Uma parcela a menos">−</button><input type="number" inputMode="numeric" min="1" max="60" value={vezes} onChange={(e) => setVezes(e.target.value)} required /><button type="button" onClick={() => setVezes(Math.min(60, n + 1))} aria-label="Uma parcela a mais">+</button></span></label>
          <Valor titulo="Cada parcela" value={fonte.campo === 'cada' ? fonte.texto : cada ? emReais(cada) : ''} onChange={(e) => setFonte({ campo: 'cada', texto: e.target.value })} placeholder="300" required />
          <Valor titulo="Total" value={fonte.campo === 'total' ? fonte.texto : soma ? emReais(soma) : ''} onChange={(e) => setFonte({ campo: 'total', texto: e.target.value })} placeholder="1.500" required /></div>
        <div className="lado-a-lado"><label>Vencimento da primeira<input type="date" value={primeira} onChange={(e) => setPrimeira(e.target.value)} required /><small>As outras vencem no mesmo dia dos meses seguintes.</small></label>
          <Valor titulo="Entrada" dica="Deixem em branco se não houve." value={entrada} onChange={(e) => setEntrada(e.target.value)} placeholder="0" /></div>
        {deEntrada > 0 && <label>Dia da entrada<input type="date" value={entradaEm} onChange={(e) => setEntradaEm(e.target.value)} required /></label>}</>}
      <Fichas titulo="Tem juros?" nome="juros" valor={juros} mudar={setJuros} opcoes={[['nao', 'Sem juros'], ['sim', 'Com juros']]} />
      {juros === 'sim' && <><Valor titulo="Quanto custaria à vista?" dica="Com ele, a gente mostra quanto sai a mais. Se não souberem, deixem em branco." value={aVista} onChange={(e) => setAVista(e.target.value)} placeholder="1.350" />{conta?.aMais > 0 && <p className="aviso" role="status">Parcelado, vocês pagam <strong>{reais(conta.aMais)} a mais</strong> ({conta.porcento.toLocaleString('pt-BR')}%).</p>}</>}
      {lista.length > 0 && <fieldset className="escolhas"><legend>Quais já foram pagas?</legend><p className="miudo">{!pagas && temPaga ? 'As que já venceram vieram marcadas. Toquem para mudar.' : 'Toquem em cada parcela que vocês já pagaram.'}</p>
        <Parcelas lista={lista} hoje={d.hoje} marcar={(p, _, sim) => setPagas(() => { const m = new Set(lista.filter((x) => x.pagoEm).map((x) => x.chave)); if (sim) m.add(p.chave); else m.delete(p.chave); return m; })} />
        {ajustes ? <><ol className="uma-a-uma">{ajustes.map((a, k) => <li key={a.chave}><span>{k + 1}ª</span><span className="com-cifra">R$<input inputMode="decimal" aria-label={`Valor da ${k + 1}ª parcela`} value={a.valor} onChange={(e) => ajustar(k, 'valor', e.target.value)} required /></span><input type="date" aria-label={`Vencimento da ${k + 1}ª parcela`} value={a.vencimento} onChange={(e) => ajustar(k, 'vencimento', e.target.value)} required />
            <button type="button" className="fechar-janela" disabled={ajustes.length < 2} onClick={() => { setPagas(new Set(lista.filter((x) => x.pagoEm && x.chave !== a.chave).map((x) => x.chave))); setAjustes(ajustes.filter((x) => x !== a)); }} aria-label={`Tirar a ${k + 1}ª parcela`}><Icone nome="nao" /></button></li>)}</ol>
          <div className="botoes"><button type="button" className="elo" disabled={ajustes.length >= 60} onClick={() => setAjustes([...ajustes, { chave: `nova${++novas.current}`, valor: ajustes.at(-1).valor, vencimento: ajustes.at(-1).vencimento ? somarMeses(ajustes.at(-1).vencimento, 1) : '' }])}>Mais uma parcela</button><button type="button" className="elo" onClick={() => { setOrigem(new Map(ajustes.flatMap((a, i) => (origem.has(a.chave) ? [[`p${i}`, origem.get(a.chave)]] : [])))); setPagas(new Set(lista.flatMap((x, i) => (x.pagoEm ? [`p${i}`] : [])))); setFonte({ campo: 'total', texto: emReais(total) }); setEntrada(''); setVezes(ajustes.length); setPrimeira(ajustes[0].vencimento || primeira); setAjustes(null); }}>Voltar às parcelas iguais</button></div></>
          : <button type="button" className="elo" onClick={() => setAjustes(planejadas.map((p) => ({ chave: p.chave, valor: emReais(p.valor), vencimento: p.vencimento })))}>As datas ou os valores são diferentes</button>}</fieldset>}</>}
    {temPaga && <Fichas titulo={temNova && perguntadas.length < lista.filter((p) => p.pagoEm).length ? 'De onde saiu o que vocês marcaram agora?' : 'De onde saiu o que já foi pago?'} nome="origem" valor={fora} mudar={(v) => setPorFora(v === 'fora')} opcoes={[['daqui', 'Do que guardamos aqui'], ['fora', 'De outro lugar']]} />}
    {temPaga && fora === null && <p className="miudo">Uma parte saiu do que guardamos aqui, e outra não. Tocar em uma opção vale para tudo.</p>}
    {temPaga && fora === 'fora' && <p className="miudo">Conta como pago na festa e não diminui o dinheiro guardado. Serve para o que foi pago antes, ou por outra pessoa.</p>}
    {porPessoa && <Quantas valor={item.contratadas ?? d.convites.flatMap((c) => c.pessoas).filter((p) => p.resposta !== 'NaoVai').length} />}
  </Formulario>;
}

/** A janela de registrar: escolher a parte da festa e contar como ela é paga. Quem veio marcar uma parcela já encontra as próximas ali. */
export function RegistrarPagamento({ d, s, item, nome, agir, pagar }) {
  const [alvo, setAlvo] = useState(item?.id ?? (nome ? 'novo' : null)), abertos = d.itens.filter((i) => i.contratado == null);
  const escolhido = d.itens.find((i) => i.id === alvo);
  if (item) return <Plano key={item.id} d={d} s={s} item={item} agir={agir} />;
  return <>
    {!alvo && s.abertas.length > 0 && <section className="contrato-do-item primeira-parte"><h3>É uma destas parcelas?</h3><ul className="contas">{s.abertas.slice(0, 3).map((p) => <li key={p.id}><div><strong>{p.item}</strong><span>{reais(p.valor)}, {quandoVence(d.hoje, p.vencimento)}</span></div><button type="button" className="botao" onClick={() => pagar(p.id, true)} aria-label={`Marcar como paga: ${p.item}, ${reais(p.valor)}`}>Já pagamos</button></li>)}</ul></section>}
    <div className="formulario"><fieldset className="escolhas"><legend>{!alvo && s.abertas.length ? 'Ou é algo novo:' : 'O que vocês fecharam?'}</legend><div className="fichas grandes">{abertos.map((i) => <label key={i.id}><input type="radio" name="alvo" checked={alvo === i.id} onChange={() => setAlvo(i.id)} /><span>{i.nome}</span></label>)}<label><input type="radio" name="alvo" checked={alvo === 'novo'} onChange={() => setAlvo('novo')} /><span>Outra coisa</span></label></div></fieldset></div>
    {alvo && <Plano key={alvo} d={d} s={s} item={escolhido} nome={nome} agir={agir} />}
  </>;
}
