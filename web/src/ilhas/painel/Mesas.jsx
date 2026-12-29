import '../../estilos/salao.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { contagem, mesasAcesas } from '../../lib/festa.js';
import { juntar } from '../../lib/frases.js';
import { erros } from '../../lib/erros.js';
import { cabimento, criarFila, emPartes, escolhidos, girar, lerSalao, maisLugares, mesmos, mudarPeca, ondeSentar, sentarNaMesa as cadeirasPara, sentarQuemFalta, voltarPeca } from '../../lib/mesas.js';
import { mesasNoExemplo } from '../../lib/painel-exemplo.js';
import { temPlano } from '../../lib/planos.js';
import { comVersao, desenhoDe, numeroEsperado } from '../../lib/versoes.js';
import { cabe, chaveDe, encaixar, montar, temLugares } from '../../lib/salao.js';
import { Pt } from '../Marca.jsx';
import Mapa from '../salao/Mapa.jsx';
import { useArrastar } from './arrastar.js';
import { Apagar, Formulario } from './Janela.jsx';
import { Icone, Mais, useFoco } from './pecas.jsx';
import { Versoes } from './Versoes.jsx';

const novas = { Redonda: ['Mesa redonda', 8], Retangular: ['Mesa comprida', 10], Bar: ['Bar', 0], Bolo: ['Bolo', 0], Palco: ['Palco', 0], Pista: ['Pista', 0] };

function Mesa({ m, gente, pegar, levantar, arrumar, fechar, children }) {
  const livres = m.lugares - gente.length, restricoes = gente.filter((o) => o.pessoa.restricao);
  return (
    <>
      <header><h2>{m.nome}</h2><button type="button" className="quieto" onClick={fechar}>Ver o salão</button></header>
      {temLugares(m) && <p>{livres ? `${livres} ${livres === 1 ? 'lugar livre' : 'lugares livres'} de ${m.lugares}.` : 'Mesa cheia.'}{restricoes.length > 0 && ` Para o buffet: ${restricoes.map((o) => `${o.pessoa.nome} (${o.pessoa.restricao.toLowerCase()})`).join(', ')}.`}</p>}
      <ul className="sentados">{gente.map((o) => <li key={o.pessoa.id} data-estado={o.estado}><button type="button" className="abrir" onClick={() => pegar(o.pessoa.id)}><strong>{o.pessoa.nome}</strong><span>{o.estado === 'confirmada' ? 'confirmou' : 'ainda não respondeu'}</span></button><button type="button" className="quieto" onClick={() => levantar(o.pessoa.id)} aria-label={`Tirar ${o.pessoa.nome} da mesa`}>Tirar</button></li>)}</ul>
      <button type="button" className="quieto" onClick={arrumar}>Mudar o lugar ou o tamanho da mesa</button>
      {children}
    </>
  );
}

/** A peça escolhida, com o que mais se faz nela em um toque só. */
function Arrumar({ m, gente, mudar, por, pondo, fechar, agir }) {
  // Sem `disabled`: o botão desligado perderia o foco do teclado no último toque.
  const lugares = (n) => ({ 'aria-disabled': m.lugares + n < Math.max(1, gente) || m.lugares + n > 20, onClick: () => mudar(m.id, maisLugares(n), (x) => `${m.nome}: ${x.lugares} ${x.lugares === 1 ? 'lugar' : 'lugares'}.`, 'O número de lugares voltou.') });
  return <div className="arrumar-peca"><header><h2>{m.nome}</h2><button type="button" className="quieto" onClick={fechar}>Pronto</button></header>
    {temLugares(m) && <div className="arrumar-lugares"><span>Lugares</span><span className="contador"><button type="button" {...lugares(-1)} aria-label="Um lugar a menos">−</button><b role="status">{m.lugares}</b><button type="button" {...lugares(1)} aria-label="Um lugar a mais">+</button></span></div>}
    <div className="arrumar-acoes"><button type="button" className="quieto" onClick={() => mudar(m.id, girar, () => `${m.nome} girou.`, 'Voltou como estava.')}><Icone nome="girar" />Girar</button>
      {temLugares(m) && <button type="button" className="quieto" aria-disabled={pondo} onClick={() => por(m.tipo, m)}><Icone nome="copiar" />{pondo ? 'Pondo…' : 'Mais uma igual'}</button>}</div>
    <details key={m.id}><summary>Mudar o nome</summary><Formulario botao="Salvar" enviar={({ id, ...c }) => agir(`/salao/${m.id}`, c)}><label>Nome<input name="nome" maxLength="40" defaultValue={m.nome} required /></label></Formulario></details>
    <Apagar key={`a${m.id}`} pergunta={gente ? `${gente === 1 ? 'Quem está nela volta' : `As ${gente} pessoas dela voltam`} para a lista de quem falta sentar.` : 'Sai do salão.'} confirma="Tirar" agir={async () => { await agir(`/salao/${m.id}/excluir`); fechar(); }}>Tirar do salão</Apagar></div>;
}

// A versão que cada casamento tem aberta: ir a outra tela e voltar não perde.
const naTela = {};

/** O salão que vale, ou uma versão guardada à parte. A tela é a mesma: na versão, cada mudança vai para o desenho dela, e o convidado não vê. */
export default function Mesas(p) {
  const { d, agir, avisar } = p, id = d.evento.id, [, refazer] = useState(0), trocar = (x) => { naTela[id] = x; refazer((n) => n + 1); };
  const v = d.versoes.find((x) => x.id === naTela[id]), mostra = useMemo(() => (v ? comVersao(d, v) : d), [d, v]);
  // Cada envio parte do desenho mais novo, mesmo quando a tela ainda não acompanhou o anterior.
  const ultimo = useRef(d), visto = useRef(d); if (visto.current !== d) visto.current = ultimo.current = d;
  const meus = useRef({}), agirNela = async (caminho, campos, opcoes) => {
    if (!temPlano(d, 'FestaCompleta')) throw Object.assign(new Error(erros.plano), { codigo: 'plano' });
    const antes = ultimo.current, tem = antes.versoes.find((x) => x.id === v.id); if (!tem) throw new Error(erros.sumiu);
    // Toques em fila valem para o salão que a pessoa via. Se a outra mexeu no meio, este id pode até guardar outro salão.
    const deste = meus.current[v.id] ??= new Set(); if (tem.numero !== numeroEsperado(v.numero, deste)) throw Object.assign(new Error(erros.versao), { codigo: 'versao' });
    const novo = desenhoDe(mesasNoExemplo(comVersao(antes, tem), caminho, campos ?? {}));
    if (!novo.pecas.length) throw new Error('Uma versão precisa de pelo menos uma peça. Para desistir dela, apaguem a versão.');
    const depois = await agir(`/versoes/${v.id}`, { numero: tem.numero, desenho: JSON.stringify(novo) }, opcoes);
    deste.add(tem.numero);
    ultimo.current = depois ?? { ...antes, versoes: antes.versoes.map((x) => (x.id === v.id ? { ...x, ...novo, numero: x.numero + 1 } : x)) };
    return depois;
  };
  // Ao trocar de versão a tela é refeita: o foco volta ao botão da que abriu, e a fila anda até ele aparecer.
  const aberta = useRef(v?.id); useEffect(() => {
    const b = document.querySelector('.versoes-fila [aria-pressed=true]') ?? document.querySelector('.uma-versao button'), f = b?.closest('.versoes-fila');
    if (f) { const x = b.getBoundingClientRect(), y = f.getBoundingClientRect(); f.scrollLeft += x.left + x.width / 2 - y.left - y.width / 2; }
    if (aberta.current !== v?.id) b?.focus({ preventScroll: true });
    aberta.current = v?.id;
  }, [v?.id]);
  // A outra pessoa apagou ou passou a usar a versão que está aberta aqui: a tela muda para o salão que vale, e isso é dito.
  const vista = useRef(null), daqui = useRef(false);
  useEffect(() => {
    const antes = vista.current; vista.current = v ? { id: v.id, nome: v.nome } : null;
    if (!antes || naTela[id] !== antes.id || daqui.current) return;
    if (!v) avisar(`A versão “${antes.nome}” foi apagada. Agora a tela mostra o salão que vale.`);
    else if (v.nome !== antes.nome && d.evento.nomeDoSalao === antes.nome) avisar(`“${antes.nome}” passou a valer. A tela mostra o salão que vale.`);
    else return;
    trocar(null);
  }, [d, v]);
  const nela = v && { agir: agirNela, fazer: (...a) => agirNela(...a).then(() => true, (x) => { avisar(x.message); return false; }) };
  return <Salao key={v?.id ?? 'vale'} {...p} {...nela} d={mostra} versao={v} seletor={<Versoes d={d} aberta={v?.id ?? null} trocar={(x) => { daqui.current = false; trocar(x); }} abrir={p.abrir} vai={(sim) => { daqui.current = sim; }} />} />;
}

function Salao({ d, s, agir, fazer, abrir, ir, avisar, versao, seletor }) {
  const [foco, setFoco] = useState(null), [marcados, setQuem] = useState(null), [arrumar, setArrumar] = useState(false), [porMesa, setPorMesa] = useState(null), [pondo, setPondo] = useState([]), [busca, setBusca] = useState(''), [todosNomes, setTodosNomes] = useState(false), [separados, setSeparados] = useState([]), mapa = useRef(null), maquete = useRef(null), envio = useRef({}), lado = useRef(null), barra = useRef(null), [fila] = useState(criarFila), quemAgora = useRef(null), indo = useRef(new Set()), ficaramFora = useRef([]);
  useFoco(lado);
  // A fila guarda o estado mais novo; cada envio é calculado com ele na hora em que sai.
  fila.ver(d); const mandar = (caminho, campos, opcoes) => fila.mandar(fazer, caminho, campos, opcoes);
  /** Um envio por vez, com o mesmo número até dar certo. `quais(s)` devolve { novas, recado }, ou nada. Dois toques no mesmo botão (`qual`) põem uma peça só, e ele aparece ocupado; outra peça espera a vez e entra depois. */
  const porPecas = async (quais, qual, inicio) => {
    if (indo.current.has(qual)) return; indo.current.add(qual); setPondo([...indo.current]);
    try {
      await fila.naVez(async () => {
        const s = fila.salao(), { novas, recado, chama } = quais(s) ?? {}; if (!novas) return;
        const conteudo = JSON.stringify(novas); if (envio.current.conteudo !== conteudo || s.peca(envio.current.id)) envio.current = { conteudo, id: crypto.randomUUID() };
        // O recado da peça seguinte cobre o da que falhou: por isso ele conta qual não entrou.
        const fora = ficaramFora.current, contar = recado && { recado: fora.length ? `${recado} ${juntar(fora)} não ${fora.length > 1 ? 'entraram' : 'entrou'}: toquem de novo.` : recado };
        if (await mandar('/salao', { id: envio.current.id, pecas: conteudo, ...(inicio && { inicio: 'sim' }) }, contar)) { envio.current = {}; ficaramFora.current = []; }
        else if (recado && indo.current.size > 1) ficaramFora.current = [...fora, chama];
      });
    } finally { indo.current.delete(qual); if (!indo.current.size) ficaramFora.current = []; setPondo([...indo.current]); }
  };
  const s0 = useMemo(() => lerSalao(d), [d]), { pecas, ocupadas, emPe, faltam, cadeiraDe, livresEm } = s0;
  const quem = useMemo(() => escolhidos(marcados, s0.pessoas), [marcados, s0]); quemAgora.current = quem;   // quem saiu da lista enquanto isso deixa de estar escolhido
  // No celular a lista fica embaixo do mapa: ao escolher um nome, o mapa volta para a tela.
  useEffect(() => { if (quem && mapa.current && matchMedia('(max-width: 1020px)').matches) { const r = mapa.current.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight / 3) mapa.current.scrollIntoView({ block: 'start' }); } else if (quem) barra.current?.scrollIntoView({ block: 'nearest' }); }, [quem]);
  const um = quem?.length === 1 ? quem[0] : null, n = contagem(d.convites), vem = n.total - n.nao;
  const acesas = useMemo(() => mesasAcesas(d, s, ocupadas), [d]);
  const estados = useMemo(() => new Map([...ocupadas].map(([k, o]) => [k, !quem?.includes(o.pessoa.id) ? o.estado : o.estado === 'confirmada' ? 'escolhida' : 'chamada'])), [ocupadas, quem]);
  const nomes = useMemo(() => new Map([...ocupadas].map(([k, o]) => [k, o.pessoa.nome])), [ocupadas]), cheias = useMemo(() => new Set(pecas.filter((m) => temLugares(m) && !livresEm(m.id)).map((m) => m.id)), [s0]);
  const cabem = useMemo(() => new Map(quem ? pecas.filter(temLugares).map((m) => [m.id, cabimento(s0, quem, m.id)]).filter(([, c]) => c) : []), [s0, quem]), avisos = useMemo(() => new Map([...cabem].map(([id, c]) => [id, c.curto])), [cabem]);
  const chamadas = (quem ?? []).map((id) => s0.pessoas.get(id)), pessoa = chamadas[0];
  const cadeiras = pecas.reduce((t, m) => t + (m.lugares || 0), 0), mesa = pecas.find((m) => m.id === foco);

  // Os gestos usam o que esta tela calcula logo abaixo; o gancho fica antes da saída, para valer também no salão vazio.
  const gestos = useRef({}), { levando, fantasma, pegar, foiToque } = useArrastar({ alvoEm: (...a) => gestos.current.alvoEm?.(...a), soltar: (...a) => fila.naVez(() => gestos.current.soltar?.(...a)), mudou: (a) => maquete.current?.realcar(a?.mesaId ?? null) });

  if (!cadeiras) return <>{d.versoes.length > 0 && seletor}<header className="cabeca-da-tela"><h1>Quem senta com quem?</h1>
    <p>{vem ? `A lista tem ${vem} ${vem === 1 ? 'pessoa' : 'pessoas'}. A gente põe as mesas em volta da pista, e vocês mudam o que quiserem.` : 'Montem o salão agora ou comecem pela lista de convidados.'}</p>
    <div className="botoes"><button className="botao" aria-disabled={pondo.length > 0} onClick={() => porPecas((s) => ({ novas: montar(vem || 80).filter((p) => temLugares(p) || !s.pecas.some((q) => q.tipo === p.tipo)) }), 'salao', true)}>{pondo.length ? 'Montando o salão' : 'Montar o salão'}</button>{!vem && <button className="quieto" onClick={() => ir('convidados')}>Ir para a lista</button>}</div></header></>;

  /** Vai junto de onde esta tela acha que cada pessoa sai: se alguém já mexeu, o servidor recusa em vez de bagunçar. Sem `de`, todos estão em pé. */
  const mudarLugares = async (lugares, de, opcoes, parou) => {
    for (const [i, campos, todas] of emPartes(lugares, de).map((c, i, l) => [i, c, l.length])) if (!(await mandar('/lugares', de ? campos : { emPe: 'sim', ...campos }, i < todas - 1 ? { recado: '' } : opcoes))) { if (i) avisar(parou); return false; }
    return true;
  };
  const nomeDe = (s, ids) => juntar(ids.map((id) => s.pessoas.get(id).nome)), deOnde = (s, lugares) => Object.fromEntries(Object.keys(lugares).map((id) => [id, s.cadeiraDe(id)]));
  /** Só limpa a escolha e a busca de quem acabou de sentar: a próxima pessoa pode já estar escolhida. */
  const pronto = (ids) => { if (quemAgora.current && !mesmos(quemAgora.current, ids)) return; setQuem(null); setBusca((b) => (b === busca ? '' : b)); };
  /** Volta cada pessoa para onde estava antes, se ninguém mexeu nisso depois. */
  const volta = (s, lugares) => { const antes = deOnde(s, lugares); return () => fila.naVez(() => {
    const agora = fila.salao(), voltam = Object.keys(antes).filter((id) => agora.pessoas.has(id) && agora.cadeiraDe(id) !== antes[id]);
    return !voltam.length || mudarLugares(Object.fromEntries(voltam.map((id) => [id, antes[id]])), lugares, { recado: 'Tudo como estava.' }, 'Só uma parte voltou. Confiram as mesas.');
  }); };

  /* O que vem abaixo roda dentro da fila, com o salão daquela hora. Os toques entram nela logo depois. */
  const levantarJa = (ids) => {
    const s = fila.salao(), vao = ids.filter((id) => s.cadeiraDe(id)), l = Object.fromEntries(vao.map((id) => [id, ''])); if (!vao.length) return;   // o mesmo gesto repetido
    return mudarLugares(l, deOnde(s, l), { recado: `${nomeDe(s, vao)} ${vao.length > 1 ? 'voltaram' : 'voltou'} para a lista.`, desfazer: volta(s, l) });
  };
  /** Põe uma pessoa, ou a família inteira, nas cadeiras livres mais juntas de uma mesa. */
  const sentarNaMesaJa = async (ids, mesaId) => {
    const s = fila.salao(), r = cadeirasPara(s, ids, mesaId); if (!r) return pronto(ids); if (r.aviso) return avisar(r.aviso);
    if (await mudarLugares(r.lugares, deOnde(s, r.lugares), { recado: r.recado, desfazer: volta(s, r.lugares) })) pronto(ids);
  };
  const sentarJa = async (id, mesaId, cadeira, arrastado = false) => {
    const s = fila.salao(), p = s.pessoas.get(id), mesa = s.peca(mesaId), novo = chaveDe(mesaId, cadeira), dono = s.ocupadas.get(novo)?.pessoa; if (!p || !mesa) return;
    if (dono?.id === id) return pronto([id]);
    const antigo = s.cadeiraDe(id);
    // Cadeira ocupada: os dois trocam de lugar; se quem chega estava em pé, o outro volta para a lista, e a tela diz isso.
    if (dono?.resposta === 'Vai' && !confirm(`${dono.nome} já confirmou presença e está nesta cadeira. ${antigo ? 'Trocar os dois de lugar?' : `Pôr ${p.nome} no lugar?`}`)) return;
    // Quem veio da lista chama o próximo nome; quem só trocou de cadeira, não.
    const proximo = dono ? (antigo ? null : dono.id) : antigo ? null : s.emPe.flatMap((x) => x.pessoas).find((x, i, l) => l[i - 1]?.id === id)?.id ?? null;
    const l = { [id]: novo, ...(dono && { [dono.id]: antigo }) }, voltar = volta(s, l);
    const ok = await mudarLugares(l, deOnde(s, l), dono ? { recado: antigo ? `${p.nome} e ${dono.nome} trocaram de lugar.` : `${p.nome} ficou no lugar de ${dono.nome}, que voltou para a lista.`, desfazer: async () => { await voltar(); setQuem((q) => (mesmos(q, [dono.id]) ? null : q)); } } : { recado: `${p.nome}: ${mesa.nome}.`, desfazer: voltar });
    if (ok) setQuem((agora) => (!mesmos(agora, [id]) ? agora : proximo && !arrastado ? [proximo] : null));   // recusado: a pergunta continua sobre a mesma pessoa
  };
  const levantar = (...ids) => fila.naVez(() => levantarJa(ids)), sentarNaMesa = (...a) => fila.naVez(() => sentarNaMesaJa(...a)), sentar = (...a) => fila.naVez(() => sentarJa(...a));
  const sentarTodosJa = () => { setQuem(null); setBusca(''); return fila.naVez(async () => {
    const s = fila.salao(); if (!s.faltam) return;
    const { lugares, n, recado } = sentarQuemFalta(s); if (!n) return abrir({ tipo: 'sem-cadeira' });
    await mudarLugares(lugares, null, { recado, desfazer: volta(s, lugares) }, 'Só uma parte sentou. Toquem de novo para sentar o resto.');
  }); };
  /** Muda uma peça a partir de como ela está na hora do envio. Sem `voltou`, é o próprio Desfazer. */
  const mudarMesa = (id, muda, recado, voltou) => fila.naVez(async () => {
    const r = mudarPeca(fila.salao(), id, muda); if (!r) return voltou ? undefined : avisar('Esta peça já mudou de novo. Confiram como ficou.');
    if (!r.campos) return avisar('Não cabe aqui. Afastem as vizinhas.');
    let usado = false; const desfazer = voltou && (() => { if (usado) return; usado = true; return mudarMesa(id, voltarPeca(r.campos, r.antes), (x) => (x.x === r.antes.x && x.y === r.antes.y ? voltou : 'Voltou para perto: o lugar de antes está ocupado.')); });
    return mandar(`/salao/${id}`, r.campos, { recado: recado(r.campos), desfazer });
  });
  const tocarCadeira = (mesaId, cadeira) => {
    if (um) return sentar(um, mesaId, cadeira);
    if (quem) return sentarNaMesa(quem, mesaId);
    const dono = ocupadas.get(chaveDe(mesaId, cadeira));
    if (dono) { setArrumar(false); setQuem([dono.pessoa.id]); } else setFoco(mesaId);
  };
  /** `onde`: perto de quem ela nasce, a mesa copiada ou o ponto em que soltaram. Sem isso, na frente da pista. */
  const por = (tipo, onde) => porPecas((s) => {
    const [nome, padrao] = novas[tipo], igual = onde?.id != null && (s.peca(onde.id) ?? onde), solta = !!onde?.lista, de = igual || onde || { x: 0, y: 6 }, base = { id: 'nova', tipo, lugares: igual ? igual.lugares : padrao, x: de.x, y: de.y, giro: igual ? igual.giro ?? 0 : 0 };
    let lugar = encaixar(base, base.x, base.y, s.pecas); if (!solta && !cabe({ ...base, ...lugar }, s.pecas)) lugar = encaixar(base, base.x, base.y, s.pecas, true);   // quem arrastou escolheu o canto; quem só tocou aceita qualquer um
    if (!cabe({ ...base, ...lugar }, s.pecas)) return avisar(solta ? 'Não sobrou espaço aí. Soltem em outro canto ou afastem uma peça.' : 'O salão está cheio. Tirem ou diminuam uma peça antes.');
    const numeros = s.pecas.map((p) => Number(/^mesa (\d+)$/i.exec(p.nome)?.[1] ?? 0)), titulo = padrao ? `Mesa ${Math.max(0, ...numeros) + 1}` : nome;
    return { novas: [{ ...base, id: undefined, nome: titulo, ...lugar }], recado: `${titulo} entrou no salão.`, chama: nome };
  }, onde?.lista ? crypto.randomUUID() : onde ? 'igual' : tipo);   // cada peça arrastada é uma peça nova
  const alvoEm = (x, y, coisa) => {
    const el = document.elementFromPoint(x, y); if (!el) return null;
    if (coisa.peca) { const a = el.closest('.salao-tela') && maquete.current?.apontado(x, y); return a?.x != null ? { x: a.x, y: a.y, lista: 'aqui' } : null; }
    const cartao = el.closest('[data-mesa]'); if (cartao) return { mesaId: cartao.dataset.mesa, cadeira: null };
    if (el.closest('[data-em-pe]')) return coisa.ids.some(cadeiraDe) ? { lista: 'em-pe' } : null;
    const a = el.closest('.salao-tela') && maquete.current?.apontado(x, y); return a?.mesaId ? a : null;
  };
  /** Soltar em cima de uma cadeira: vale a cadeira quando ela está livre, ou para trocar. Quem vem da lista só tira alguém do lugar se a mesa estiver cheia. */
  const trocaCom = (coisa, a, s = s0) => {
    if (a?.cadeira == null || coisa.ids?.length !== 1) return undefined;
    const dono = s.ocupadas.get(chaveDe(a.mesaId, a.cadeira))?.pessoa; if (!dono || dono.id === coisa.ids[0]) return null;
    return s.cadeiraDe(coisa.ids[0]) || !s.livresEm(a.mesaId) ? dono : undefined;
  };
  const rotulo = ({ coisa, alvo }) => {
    if (!alvo) return null; if (alvo.lista) return alvo.lista === 'em-pe' ? 'Tirar da mesa' : 'Soltem aqui';
    const dono = trocaCom(coisa, alvo), nome = pecas.find((p) => p.id === alvo.mesaId)?.nome, n = livresEm(alvo.mesaId);
    return dono ? `${cadeiraDe(coisa.ids[0]) ? 'Trocar com' : 'No lugar de'} ${dono.nome}` : `${nome}, ${n ? `${n} ${n === 1 ? 'livre' : 'livres'}` : 'cheia'}`;
  };
  gestos.current = { alvoEm, soltar: (coisa, a) => {
    if (coisa.peca) { por(coisa.peca, a); return; }   // `por` entra na fila por conta própria
    if (a.lista) return levantarJa(coisa.ids);
    return trocaCom(coisa, a, fila.salao()) !== undefined ? sentarJa(coisa.ids[0], a.mesaId, a.cadeira, true) : sentarNaMesaJa(coisa.ids, a.mesaId);
  } };
  /** Um nome que se toca ou se arrasta. */
  const nomeSolto = (p, m) => <button key={p.id} type="button" className="nome-solto" data-estado={p.resposta === 'Vai' ? 'confirmada' : undefined} {...(m ? { 'aria-label': `Sentar ${p.nome}: ${m.nome}` } : { 'aria-pressed': !!quem?.includes(p.id) })} onPointerDown={(e) => pegar(e, { ids: [p.id], nome: p.nome })} onClick={() => foiToque() && (m ? sentarNaMesa([p.id], m.id) : setQuem(quem?.includes(p.id) ? null : [p.id]))}><i aria-hidden="true"></i>{p.nome}</button>;
  const semAcento = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), achados = emPe.filter((x) => semAcento(x.pessoas.map((p) => p.nome).join(' ')).includes(semAcento(busca)));
  /** Quem falta sentar. Com `m`, a mesa aberta no mapa, um toque já senta nela. */
  const filaEmPe = (m) => <>{faltam > 8 && <label className="procurar-nome"><Icone nome="procurar" /><span className="so-leitor">Procurar um nome</span><input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar um nome" /></label>}
    <ul className="em-pe" data-todos={todosNomes ? '' : undefined}>{achados.map(({ c, pessoas }) => { const ids = pessoas.map((p) => p.id), juntos = !m && ids.length > 1 && ids.every((id) => quem?.includes(id)); const familia = pessoas.length > 1 && (!m || livresEm(m.id) >= ids.length), um_a_um = !familia || separados.includes(c.id); return <li key={c.id} data-convite={c.id}>{um_a_um ? pessoas.map((p) => nomeSolto(p, m)) : <button type="button" className="nome-solto familia" {...(m ? { 'aria-label': `Sentar juntos: ${c.nome}, ${m.nome}` } : { 'aria-pressed': juntos, 'aria-label': `Levar juntos: ${c.nome}` })} onPointerDown={(e) => pegar(e, { ids, nome: juntar(pessoas.map((p) => p.nome)) })} onClick={() => foiToque() && (m ? sentarNaMesa(ids, m.id) : setQuem(juntos ? null : ids))}><i aria-hidden="true"></i>{juntar(pessoas.map((p) => p.nome))}</button>}{familia && (um_a_um || m) && <button type="button" className="elo separar" onClick={() => setSeparados((l) => (um_a_um ? l.filter((x) => x !== c.id) : [...l, c.id]))} aria-label={`${um_a_um ? 'Juntar' : 'Separar'}: ${c.nome}`}>{um_a_um ? 'Juntar' : 'Separar'}</button>}</li>; })}</ul>{achados.length > 6 && <button type="button" className="quieto ver-nomes" onClick={() => setTodosNomes(!todosNomes)}>{todosNomes ? 'Mostrar em fila' : 'Ver todos os nomes'}</button>}{busca && !achados.length && <p>Ninguém sem lugar com este nome.</p>}</>;
  const cartao = (id) => { const m = pecas.find((x) => x.id === id), g = s0.gente(id); return m && <><strong>{m.nome}</strong>{temLugares(m) && <span>{cabem.has(id) ? cabem.get(id).texto : g.length ? `${g.filter((o) => o.estado === 'confirmada').length} de ${m.lugares} confirmados` : `${m.lugares} lugares livres`}</span>}</>; };
  // Uma família vai junta. Quem quer sentar cada um em um canto separa aqui, e os nomes aparecem soltos na lista.
  const familiaToda = quem?.length > 1 && emPe.find(({ c, pessoas }) => pessoas.length === quem.length && !separados.includes(c.id) && pessoas.every((p) => quem.includes(p.id)));
  const separar = () => { const id = familiaToda.c.id; setSeparados((l) => [...l, id]); setQuem(null); setTimeout(() => { const b = document.querySelector(`.em-pe [data-convite='${id}'] .nome-solto`); b?.scrollIntoView({ block: 'center', inline: 'center' }); b?.focus({ preventScroll: true }); }, 60); };
  const comLugar = quem ? pecas.filter((m) => cabem.get(m.id)?.cabem === 'todos') : [];
  const modo = (sim) => { setArrumar(sim); setFoco(null); setQuem(null); };
  return (
    <>
      <header className="cabeca-da-tela"><h1>{faltam ? `Falta sentar ${faltam}` : 'Todo mundo tem lugar'}<Pt /></h1>
        <p>{faltam ? 'Toquem em um nome e escolham a mesa.' : 'Para trocar alguém de lugar, toquem na cadeira da pessoa, ou no nome dela em “Mesa por mesa”, e depois na outra mesa. No computador, dá para arrastar.'}</p>
        <div className="botoes">{faltam > 0 && <button className="botao" onClick={sentarTodosJa}>Sentar todo mundo por nós</button>}</div></header>
      {d.versoes.length > 0 && seletor}
      {cadeiras < vem && <p className="faixa">Há {cadeiras} cadeiras para {vem} pessoas. Ponham mais uma mesa em “Arrumar o salão”.</p>}
      <div className="modos" role="group" aria-label="O que fazer no salão"><button type="button" aria-pressed={!arrumar} onClick={() => modo(false)}><Icone nome="gente" />Sentar as pessoas</button><button type="button" aria-pressed={arrumar} onClick={() => modo(true)}><Icone nome="mesa" />Arrumar o salão</button></div>
      <div className="salao-do-casal" ref={mapa} data-arrumar={arrumar ? '' : undefined}>
        <Mapa ref={maquete} semLista cheias={cheias} avisos={avisos} pecas={pecas} estados={estados} acesas={acesas} nomes={nomes} cartao={cartao} foco={foco} aoFocar={(id) => (id && quem && temLugares(pecas.find((p) => p.id === id)) ? sentarNaMesa(quem, id) : setFoco(id))} aoCadeira={tocarCadeira} sentando={pessoa?.id}
          podePegar={(m, c) => !arrumar && ocupadas.has(chaveDe(m, c))} aoPegar={(m, c, e) => { const p = ocupadas.get(chaveDe(m, c)).pessoa; pegar(e, { ids: [p.id], nome: p.nome }, true); }}
          aoMover={arrumar ? (id, x, y) => mudarMesa(id, () => ({ x, y }), () => `${s0.peca(id).nome} mudou de lugar.`, 'Voltou para onde estava.') : undefined} planta={arrumar} />
        <aside className="ao-lado" ref={lado}>
          {pessoa && <p ref={barra} className="aviso quem-senta-agora" role="status"><span>Onde <strong>{juntar(chamadas.length > 3 ? [...chamadas.slice(0, 2).map((p) => p.nome), `mais ${chamadas.length - 2}`] : chamadas.map((p) => p.nome))}</strong> {chamadas.length > 1 ? 'sentam' : 'senta'}? {ondeSentar(s0, quem)}</span> <button type="button" className="elo" onClick={() => setQuem(null)}>Parar</button>{familiaToda && <button type="button" className="elo" onClick={separar}>Separar</button>}{comLugar.length > 0 && <span className="em-qual-mesa">{comLugar.map((m) => <button key={m.id} type="button" onClick={() => sentarNaMesa(quem, m.id)}>{m.nome}<small>{livresEm(m.id)} {livresEm(m.id) === 1 ? 'livre' : 'livres'}</small></button>)}</span>}</p>}
          {arrumar ? (mesa ? <Arrumar key={mesa.id} m={mesa} gente={s0.gente(mesa.id).length} mudar={mudarMesa} por={por} pondo={pondo.includes('igual')} agir={(...a) => fila.naVez(() => fila.mandar(async (...x) => { await agir(...x); return true; }, ...a))} fechar={() => setFoco(null)} />
              : <><h2>Pôr no salão</h2><p>Toquem, ou arrastem até o lugar.</p><div className="por-peca">{Object.entries(novas).map(([t, [nome]]) => <button key={t} type="button" aria-disabled={pondo.includes(t)} onPointerDown={(e) => pegar(e, { peca: t, nome })} onClick={() => foiToque() && por(t)}><i data-peca={t} aria-hidden="true"></i>{pondo.includes(t) ? 'Pondo…' : nome}</button>)}</div><h2>Já no salão</h2><div className="ja-no-salao">{[...pecas.filter(temLugares), ...pecas.filter((p) => !temLugares(p))].map((p) => <button key={p.id} type="button" onClick={() => setFoco(p.id)}>{p.nome}</button>)}</div></>)
            : mesa ? <Mesa m={mesa} gente={s0.gente(mesa.id)} pegar={(id) => setQuem([id])} levantar={(id) => levantar(id)} arrumar={() => { setQuem(null); setArrumar(true); }} fechar={() => setFoco(null)}>{!quem && faltam > 0 && livresEm(mesa.id) > 0 && <><h3>Quem mais senta aqui?</h3>{filaEmPe(mesa)}</>}</Mesa>
            : <div className="sem-lugar" data-em-pe="" data-alvo={levando?.alvo?.lista === 'em-pe' ? '' : undefined}><h2>{faltam ? `Sem lugar: ${faltam}` : 'Tudo no lugar'}</h2>
              {!faltam && <p>Quando alguém confirma, a cadeira fica verde.</p>}
              {filaEmPe()}</div>}
        </aside>
      </div>
      {!arrumar && <details className="recolhido mesa-por-mesa" open={porMesa ?? !faltam}><summary onClick={(e) => { e.preventDefault(); setPorMesa(!(porMesa ?? !faltam)); }}>Ver mesa por mesa</summary><ul>{pecas.filter(temLugares).map((m) => { const gente = s0.gente(m.id).map((o) => o.pessoa), livres = m.lugares - gente.length, c = cabem.get(m.id);
        return <li key={m.id} data-mesa={m.id} data-alvo={levando?.alvo?.mesaId === m.id ? '' : undefined}><header><h3>{m.nome}</h3><span>{livres ? `${livres} ${livres === 1 ? 'livre' : 'livres'}` : 'Cheia'}</span></header><div className="na-mesa">{gente.map((p) => nomeSolto(p))}</div>
          {quem ? c?.cabem === 'parte' ? <p>{c.texto}.</p> : c?.cabem === 'todos' && <button type="button" className="botao" onClick={() => sentarNaMesa(quem, m.id)}>Sentar aqui</button> : <button type="button" className="elo" onClick={() => { setFoco(m.id); mapa.current.scrollIntoView({ block: 'start' }); }}>Ver no salão</button>}
          {um && <details className="qual-cadeira"><summary>{livres ? 'Escolher a cadeira' : 'Trocar com alguém daqui'}</summary><ol>{Array.from({ length: m.lugares }, (_, k) => { const p = ocupadas.get(chaveDe(m.id, k))?.pessoa; return <li key={k}><button type="button" disabled={p?.id === um} onClick={() => sentar(um, m.id, k)}>{k + 1}<span>{p?.nome ?? 'livre'}</span></button></li>; })}</ol></details>}</li>; })}</ul></details>}
      {levando && <p className="levando" ref={fantasma} aria-hidden="true"><b>{levando.coisa.nome}</b>{levando.alvo && <span>{rotulo(levando)}</span>}</p>}
      {!d.versoes.length && seletor}
      <div className="depois-do-mapa">{!versao ? <><button className="quieto" onClick={() => abrir({ tipo: 'buffet' })}>{d.buffet ? 'O link do buffet' : 'Mandar as mesas ao buffet'}</button><button className="quieto" onClick={() => ir('imprimir')}>Plaquinhas e cartões</button><Mais><button type="button" onClick={() => abrir({ tipo: 'regras' })}>Quem escolhe o lugar</button><button type="button" onClick={() => print()}>Imprimir a lista das mesas</button></Mais></> : <button className="quieto" onClick={() => print()}>Imprimir a lista das mesas</button>}</div>
      <section className="para-imprimir"><h2>{versao ? `Mesas: ${versao.nome}` : 'Mesas'}</h2>{pecas.filter(temLugares).map((m) => <div key={m.id}><h3>{m.nome}</h3><ul>{s0.gente(m.id).map((o) => o.pessoa).map((p) => <li key={p.id}>{p.nome}{p.restricao && `: ${p.restricao}`}</li>)}</ul></div>)}</section>
    </>
  );
}
