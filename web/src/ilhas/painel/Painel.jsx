import { Component, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { agirNoExemplo } from '../../lib/agir-no-exemplo.js';
import { enviar, pedir, saiuDaConta } from '../../lib/api.js';
import { mostrarBoasVindas } from '../../lib/boas-vindas.js';
import { lerCara, vestir } from '../../lib/cara.js';
import { reais, situacao } from '../../lib/contas.js';
import { contagem, daquiAMeses } from '../../lib/festa.js';
import { foraDaJanela } from '../../lib/erros.js';
import { levarConta } from '../../lib/levar.js';
import { noBanco } from '../../lib/frases.js';
import { quandoVence } from '../../lib/pagamento.js';
import { juntarVisual } from '../../lib/visuais.js';
import { painelDeExemplo } from '../../lib/painel-exemplo.js';
import { Logo, Pt } from '../Marca.jsx';
import Aparencia from './Aparencia.jsx';
import BoasVindas from './BoasVindas.jsx';
import Convidados from './Convidados.jsx';
import { Guardado, Pagar } from './Dinheiro.jsx';
import { Fechar, Festa } from './Festa.jsx';
import Fornecedores from './Fornecedores.jsx';
import Imprimir from './Imprimir.jsx';
import Inicio from './Inicio.jsx';
import { Formulario } from './Janela.jsx';
import Janelas from './Janelas.jsx';
import Mesas from './Mesas.jsx';
import NossoSite from './NossoSite.jsx';
import Planos from './Planos.jsx';
import Presentes from './Presentes.jsx';
import { Icone } from './pecas.jsx';

// Cinco lugares no menu; o que é do mesmo assunto fica em abas dentro dele.
const menu = [
  { nome: 'Início', icone: <path d="M3 9.5 10 4l7 5.5V17H3z" />, telas: [['inicio', 'Início', Inicio]] },
  { nome: 'Dinheiro', icone: <><circle cx="10" cy="10" r="7" /><path d="M10 6v8M12.2 7.600c-.5-.7-1.300-1-2.200-1-1.300 0-2.200.6-2.200 1.600 0 2.300 4.500 1.200 4.500 3.500 0 1-1 1.700-2.300 1.700-1 0-1.900-.4-2.400-1.100" /></>, telas: [['dinheiro', 'Guardado', Guardado], ['pagar', 'A pagar', Pagar]] },
  { nome: 'Festa', icone: <path d="M9 5h8M9 10h8M9 15h8M3.500 5h.1M3.500 10h.1M3.500 15h.1" />, telas: [['festa', 'A lista', Festa], ['fornecedores', 'Fornecedores', Fornecedores], ['fechar', 'Podemos fechar?', Fechar]] },
  { nome: 'Convidados', icone: <path d="M7.5 9.5a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6M2.5 16.5c.4-3 2.3-4.5 5-4.5s4.6 1.5 5 4.5M13 4.3a2.6 2.6 0 0 1 0 5M14.800 12.400c1.600.6 2.500 2 2.700 4.100" />, telas: [['convidados', 'Lista', Convidados], ['mesas', 'Mesas', Mesas], ['presentes', 'Presentes', Presentes]] },
  { nome: 'Convite', icone: <path d="M3 5h14v10H3zM3 6l7 5 7-5" />, telas: [['site', 'Convite', NossoSite]] },
];
// Fora do menu: chega-se por Ajustes e pelo Início.
const doAjuste = { nome: 'Ajustes', telas: [['aparencia', 'A cara do painel', Aparencia], ['planos', 'Os planos', Planos]] };
export const telas = Object.fromEntries([...menu, doAjuste].flatMap((m) => m.telas.map(([id, , Tela]) => [id, { Tela, grupo: m }])));
// Abre pelos botões de Mesas, e a aba Mesas fica marcada: é por ela que se volta.
telas.imprimir = { Tela: Imprimir, grupo: telas.mesas.grupo, dentroDe: 'mesas' };
/** O desenho de cada aba e o que está acontecendo nela agora: a aba diz por que vale a pena abrir. */
const abas = {
  dinheiro: ['cofre', (d, s) => reais(noBanco(s))], pagar: ['papel', (d, s) => (s.abertas[0] ? `${s.abertas[0].vencimento < d.hoje ? 'Parcela' : 'A próxima'} ${quandoVence(d.hoje, s.abertas[0].vencimento)}` : s.aMais ? `Faltam ${reais(s.aMais)} de quem entrou depois` : 'Nada a vencer')],
  festa: ['festa', (d) => (d.itens.length ? `${d.itens.filter((i) => i.contratado != null).length} de ${d.itens.length} fechados` : 'Comecem por aqui')], fornecedores: ['conversa', (d) => { const n = d.fornecedores.filter((f) => f.situacao !== 'Descartado').length; return n ? `${n} em vista` : 'Orçamentos e reuniões'; }], fechar: ['certo', () => 'Antes de assinar'],
  convidados: ['gente', (d) => { const n = contagem(d.convites); return n.total ? `${n.total} ${n.total === 1 ? 'pessoa' : 'pessoas'}` : 'Comecem por aqui'; }],
  mesas: ['mesa', (d) => { if (!d.salao.some((p) => p.lugares > 0)) return 'Montar o salão'; const n = d.convites.flatMap((c) => c.pessoas).filter((p) => p.resposta !== 'NaoVai' && !p.mesaId).length; return n ? `${n} sem lugar` : 'Todos com lugar'; }],
  presentes: ['presente', (d) => { const n = d.presentes.flatMap((p) => p.promessas).filter((p) => p.avisadaEm && !p.recebidaEm).length; return n ? `${n} Pix para conferir` : d.presentes.length ? `${d.presentes.length} na lista` : 'Montar a lista'; }],
};
const telaDaUrl = () => (location.hash.slice(1) in telas ? location.hash.slice(1) : 'inicio');

const contaDoSite = () => { try { const c = JSON.parse(localStorage.conta); return Array.isArray(c.itens) && c.guardado >= 0 ? c : null; } catch { return null; } };

/** Uma parte com defeito não pode levar a tela do dinheiro junto. */
class Amparo extends Component {
  state = { caiu: false };
  static getDerivedStateFromError() { return { caiu: true }; }
  componentDidCatch(erro) { console.error(erro); }
  render() { return this.state.caiu ? <header className="cabeca-da-tela"><h1>Esta parte não abriu<Pt /></h1><p>O que vocês guardaram continua salvo, e o resto do painel funciona.</p><button className="botao" onClick={() => this.setState({ caiu: false })}>Tentar de novo</button></header> : this.props.children; }
}

const guardarConta = (c) => { try { if (c) localStorage.conta = JSON.stringify(c); else localStorage.removeItem('conta'); } catch { /* navegador sem armazenamento */ } };
const levar = (conta, evento, quem) => levarConta(conta, { evento, quem, hoje: async () => (await pedir(`/e/${evento}`)).hoje, enviar: (caminho, campos) => enviar(`/e/${evento}${caminho}`, campos), guardar: guardarConta });

/** Cria o casamento e, se a pessoa quiser, leva os números que ela montou no site. */
async function comecar({ levar: quer, ...campos }, conta, nome) {
  const para = await enviar('/eventos', { ...campos, tipo: 'Casamento' });
  if (!quer || !conta) { guardarConta(null); return 'Pronto. A conta de vocês começou.'; }
  return await levar(conta, para.split(/[/?#]/)[2], nome) ? 'Pronto. A conta de vocês começou.' : 'A conta começou, mas parte dos números do site não chegou. Eles continuam guardados aqui.';
}

/** Parte da conta montada no site não chegou: ela continua no aparelho até o casal decidir. */
function FaltaTrazer({ trazer, deixar }) {
  const [indo, setIndo] = useState(false);
  return <p className="faixa do-exemplo">Parte dos números que vocês puseram no site ainda não chegou aqui. <button type="button" className="elo" disabled={indo} onClick={async () => { setIndo(true); await trazer(); setIndo(false); }}>{indo ? 'Trazendo' : 'Trazer o que falta'}</button> <button type="button" className="elo" disabled={indo} onClick={deixar}>Não precisa</button></p>;
}

function Primeiro({ nome, pronto }) {
  const conta = useMemo(contaDoSite, []), dia = useMemo(() => (conta?.meses > 0 ? daquiAMeses(new Date().toLocaleDateString('sv-SE'), conta.meses) : ''), []);
  return <main className="primeiro"><h1>{nome ? `Oi, ${nome}.` : 'Oi.'} Quem vai casar?</h1><p>Quem casa com você já começou a conta? Abra o link que recebeu, em vez de começar outra.</p><Formulario botao="Começar" enviar={async (c) => pronto(await comecar(c, conta, nome))}>
    {conta && <label className="marcar"><input type="checkbox" name="levar" defaultChecked /> Levar a conta que montei no site: {reais(conta.guardado)} e {conta.itens.length} itens</label>}
    <label>Nomes do casal<input name="nome" maxLength="120" placeholder="Marina e Davi" required /></label><label>Data<input name="data" type="date" defaultValue={dia} /><small>{dia ? 'Um palpite, pelos meses que vocês puseram no site. Troquem ou deixem em branco.' : 'Se ainda não sabem, deixem em branco.'}</small></label>
    <label>Quanto querem juntar<span className="com-cifra">R$<input name="meta" inputMode="decimal" placeholder="38.000" /></span><small>Um chute serve. Dá para mudar quando quiserem.</small></label></Formulario><p className="miudo"><a className="elo" href="/apagar-conta">Apagar a minha conta</a></p></main>;
}

export default function Painel() {
  const exemplo = useMemo(() => new URLSearchParams(location.search).has('exemplo'), []);
  const [d, setD] = useState(null);
  const [eu, setEu] = useState(null);
  const [falhou, setFalhou] = useState(false), [fora, setFora] = useState(false);
  const [tela, setTela] = useState(telaDaUrl);
  const [janela, setJanela] = useState(null);
  const [recado, setRecado] = useState(null);   // { texto, desfazer }
  const [doSite, setDoSite] = useState(contaDoSite);   // os números montados no site que ainda não chegaram à conta
  useEffect(() => setJanela(null), [d?.evento.id]);   // uma janela aberta enquanto o outro casamento carregava é do anterior
  const [ola, setOla] = useState(null);   // { id, recado }: o casamento que está recebendo o aviso de primeiro acesso
  useLayoutEffect(() => { if (d && !exemplo && mostrarBoasVindas(d)) setOla({ id: d.evento.id, recado: recado?.texto }); }, [d?.evento.id]);   // só quando o painel aparece
  const atual = useRef(null); atual.current = d;   // duas ações seguidas no exemplo partem sempre do último estado
  // A cara que o casal está provando, só o que mudou. Vale no painel inteiro, também nas outras telas, até salvar ou desistir.
  const [provas, setProvas] = useState({}), peca = useRef(null), caso = d?.evento.id, prova = provas[caso] ?? '', cara = lerCara(juntarVisual(d?.evento.cara, prova));
  const provar = (o) => setProvas((p) => ({ ...p, [caso]: typeof o === 'function' ? o(p[caso] ?? '') : o }));
  const [enviandoCara, setEnviandoCara] = useState(false), saindo = useRef(false);
  useEffect(() => { if (exemplo || !Object.values(provas).some(Boolean)) return; const f = (x) => { if (!saindo.current) x.preventDefault(); }; addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [provas]);
  useLayoutEffect(() => { if (peca.current) vestir(peca.current, cara, d.evento.visual); }, [prova, d?.evento.cara, d?.evento.visual, !d || fora || falhou]);

  // As respostas podem chegar fora de ordem: só vale a última busca, e só a do casamento que está aberto.
  const vez = useRef(0), evento = useRef(null);
  const buscar = useCallback(async (id, serve = () => true) => { if (id !== evento.current) return; const n = ++vez.current, x = await pedir(`/e/${id}`).catch((erro) => { if (saiuDaConta(erro) && id === evento.current) { evento.current = null; localStorage.removeItem('evento'); setD(null); setFora(true); } throw erro; }); if (id !== evento.current) return; if (n === vez.current && serve()) setD(x); return x; }, []);

  const aberta = useRef(null);
  aberta.current = !exemplo && !janela && d ? d.evento.id : null;

  const carregar = useCallback(async (id) => {
    if (exemplo) return setD(painelDeExemplo());
    try {
      const quem = await pedir('/eu');
      if (!quem.nome) return location.replace('/entrar?voltar=/painel');
      if (!quem.confirmado && !quem.eventos.length) return location.replace('/confirmar-email?voltar=/painel');
      setEu(quem);
      const pedido = new URLSearchParams(location.search).get('e');
      const escolhido = id ?? quem.eventos.find((e) => e.id === pedido)?.id ?? quem.eventos.find((e) => e.id === localStorage.evento)?.id ?? quem.eventos[0]?.id;
      if (escolhido) { localStorage.evento = evento.current = escolhido; await buscar(escolhido); }
      setFalhou(false);
    } catch { setFalhou(true); }
  }, [exemplo]);
  useEffect(() => {
    if (new URLSearchParams(location.search).get('aviso') === 'entrou') setRecado({ texto: 'Agora vocês dois cuidam desta conta.' });
    carregar().then(() => { if (!exemplo && location.search) history.replaceState(null, '', '/painel' + location.hash); });
  }, [carregar]);
  // A conta é de duas pessoas: ao voltar para a aba ou trocar de tela, busca o que a outra e os convidados mudaram. E uma página guardada pelo navegador não reaparece depois de sair.
  useEffect(() => {
    const voltou = () => { const id = aberta.current; if (document.visibilityState === 'visible' && id) buscar(id, () => aberta.current === id).catch(() => {}); };
    const guardada = (e) => { if (e.persisted) location.reload(); };
    document.addEventListener('visibilitychange', voltou); addEventListener('hashchange', voltou); addEventListener('pageshow', guardada);
    return () => { document.removeEventListener('visibilitychange', voltou); removeEventListener('hashchange', voltou); removeEventListener('pageshow', guardada); };
  }, []);
  useEffect(() => { const f = () => { setTela(telaDaUrl()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { if (!recado) return; const t = setTimeout(() => setRecado(null), recado.desfazer || recado.calma ? 9000 : 4500); return () => clearTimeout(t); }, [recado]);

  if (fora) return <main className="primeiro"><h1>Você não faz mais parte desta conta.</h1><p>Se foi engano, peça um link novo a quem ficou nela.</p><a className="botao" href="/">Ir para a página inicial</a></main>;
  if (falhou) return <main className="primeiro"><h1>Não deu para abrir.</h1><p>Pode ser a conexão. O que vocês guardaram continua salvo.</p><button className="botao" onClick={() => carregar()}>Tentar de novo</button></main>;
  if (!d) return eu && !eu.eventos.length ? <Primeiro nome={eu.nome} pronto={async (r) => { setRecado({ texto: r }); await carregar(); setDoSite(contaDoSite()); }} /> : <p className="abrindo">Abrindo a conta de vocês</p>;

  const s = situacao(d), { Tela, grupo, dentroDe } = telas[tela];
  /** Devolve os dados de depois da mudança, ou nada se não vieram ou se o casal já foi para outro casamento.
   * `opcoes`: true ou { manter } deixa a janela aberta; { recado, desfazer } troca o aviso, e recado vazio não avisa nada. */
  const agir = async (caminho, campos, opcoes = {}) => {
    const daqui = janela, manter = opcoes === true || !!opcoes.manter;
    if (d.evento.id === evento.current) vez.current++;   // uma busca que já estava no ar traria a conta de antes desta mudança
    if (exemplo) setD(atual.current = agirNoExemplo(atual.current, caminho, campos));
    else try { await enviar(`/e/${d.evento.id}${caminho}`, campos); }
    catch (x) { const volta = buscar(d.evento.id).catch(() => {}); if (x.codigo) await volta; throw x; }   // a outra pessoa mexeu: mostra como ficou antes de tentar de novo
    // Daqui para baixo já está gravado: falha ao atualizar a tela não pode parecer falha ao salvar.
    if (!manter) setJanela((j) => (j === daqui ? null : j));   // uma janela aberta depois não fecha por causa desta resposta
    if (opcoes.recado !== undefined) setRecado(opcoes.recado ? { texto: opcoes.recado, desfazer: opcoes.desfazer } : null);
    else setRecado({ texto: caminho === '/aportes' || campos?.recebido === 'sim' ? 'Anotado. A conta já mudou.' : caminho === '/saldo' ? 'Saldo conferido.' : caminho.endsWith('/excluir') ? 'Apagado.' : 'Salvo.' });
    if (exemplo) return atual.current;
    try { return await buscar(d.evento.id); } catch { setRecado({ texto: 'Salvo, mas a tela não atualizou. Recarreguem a página.' }); }
  };
  const semJanela = (p) => p.catch((x) => setRecado({ texto: x.message }));
  /** Marca uma parcela, ou desmarca. Dá para voltar atrás nos dois casos. */
  const pagar = (id, sim, manter = false) => {
    const p = d.itens.flatMap((i) => i.parcelas).find((x) => x.id === id), fora = p?.porFora;
    const mandar = (paga) => ({ pago: paga ? 'sim' : 'nao', ...(paga && p?.pagoEm && { pagoEm: p.pagoEm }), voltar: '/painel' }), volta = () => semJanela(agir(`/parcelas/${id}`, mandar(!sim), { manter: true, recado: 'Voltou como estava.' }));
    return semJanela(agir(`/parcelas/${id}`, mandar(sim), { manter, recado: sim ? (fora ? 'Anotado como pago com dinheiro de outro lugar.' : 'Anotado como pago. O dinheiro já mudou.') : 'A parcela voltou a ficar em aberto.', desfazer: volta }));
  };
  const sair = async () => {
    // A pergunta vem antes de encerrar: quem decide ficar continua dentro da conta.
    if (Object.values(provas).some(Boolean) && !exemplo && !confirm('Sair sem salvar as cores que vocês estão provando?')) return;
    saindo.current = true;
    try { if (!exemplo) await enviar('/conta/sair'); location.href = '/'; }
    catch { saindo.current = false; setJanela(null); setRecado({ texto: 'Não deu para sair. Tentem de novo.' }); }
  };

  const trazer = async () => {
    const foi = await levar(doSite, d.evento.id, eu.nome);
    setDoSite(contaDoSite());
    await buscar(d.evento.id).catch(() => {});
    setRecado({ texto: foi ? 'Pronto. Os números do site chegaram.' : 'Ainda faltou uma parte. Tentem de novo daqui a pouco.' });
  };

  return (
    <div className="sistema" ref={peca} data-letra={cara.letra === 'casa' ? undefined : cara.letra} data-botao={cara.botao} data-vestido={cara.tema === 'casa' ? undefined : ''}>
      <header className="topo do-sistema">
        <Logo href={exemplo ? '/' : '#inicio'} />
        <nav aria-label="Partes do painel">{menu.map((m) => <a key={m.nome} href={`#${m.telas[0][0]}`} aria-current={grupo === m ? 'page' : undefined}><svg viewBox="0 0 20 20" aria-hidden="true">{m.icone}</svg>{m.nome}</a>)}</nav>
        <div className="topo-fim">{eu?.eventos.length > 1 && <select aria-label="Casamento aberto" value={d.evento.id} onChange={(e) => carregar(e.target.value)}>{eu.eventos.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>}
          <button className="quieto" onClick={() => setJanela({ tipo: 'ajustes' })}>Ajustes</button></div>
      </header>
      <main className="conteudo" data-tela={tela}>
        {exemplo && <p className="faixa do-exemplo">Um casal inventado. Podem mexer em tudo: nada é gravado. <a className="elo" href="/criar-conta">Criar a nossa conta</a></p>}
        {prova && tela !== 'aparencia' && <p className="faixa de-prova">{enviandoCara ? 'Salvando.' : <>Assim fica o painel. Ainda não foi salvo. <span><a className="elo" href="#aparencia">Continuar e salvar</a> <button type="button" className="elo" onClick={() => provar('')}>Desistir</button></span></>}</p>}
        {!exemplo && doSite?.levada?.evento === d.evento.id && <FaltaTrazer trazer={trazer} deixar={() => { guardarConta(null); setDoSite(null); }} />}
        {grupo !== doAjuste && grupo.telas.length > 1 && <nav className="abas" aria-label={grupo.nome}>{grupo.telas.map(([id, nome]) => <a key={id} href={`#${id}`} aria-current={tela === id ? 'page' : dentroDe === id ? 'true' : undefined}><Icone nome={abas[id][0]} /><span><b>{nome}</b> <small>{abas[id][1](d, s)}</small></span></a>)}</nav>}
        <Amparo key={`${d.evento.id} ${tela}`}><Tela d={d} s={s} cara={cara} prova={prova} provar={provar} enviando={enviandoCara} setEnviando={setEnviandoCara} abrir={setJanela} ir={(t) => { location.hash = t; }} agir={agir} fazer={(caminho, campos, opcoes) => agir(caminho, campos, opcoes).then(() => true, (x) => { setRecado({ texto: foraDaJanela[x.codigo] ?? x.message, calma: x.codigo in foraDaJanela }); return false; })} pagar={pagar} avisar={(texto) => setRecado({ texto })} /></Amparo>
      </main>
      <p className="recado" role="status" data-visivel={recado ? '' : undefined}>{recado?.texto}{recado?.desfazer && <> <button type="button" className="elo" onClick={() => Promise.resolve(recado.desfazer()).catch((x) => setRecado({ texto: x.message }))}>Desfazer</button></>}</p>
      {ola?.id === d.evento.id && !janela && <BoasVindas d={d} recado={ola.recado} ir={(t) => { location.hash = t; }} fechar={() => setOla(null)} />}
      <Janelas qual={janela} abrir={setJanela} d={d} s={s} eu={eu?.nome} ir={(t) => { setJanela(null); location.hash = t; }} fechar={() => setJanela(null)} agir={agir} pagar={pagar} sair={sair} avisar={(texto) => setRecado({ texto })} />
    </div>
  );
}
