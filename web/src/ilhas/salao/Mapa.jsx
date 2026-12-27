import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { chaveDe, encaixar, passoNaTela, temLugares } from '../../lib/salao.js';
import '../../estilos/salao.css';

const LIDO = { livre: 'livre', reservada: 'guardada', confirmada: 'confirmada', escolhida: 'escolhida', chamada: 'guardada, escolhida agora' }, TUDO = { pecas: [], estados: new Map(), acesas: new Set() };
const Icone = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const ICONES = {
  esquerda: 'M4 12a8 8 0 1 0 3-6.2M4 4v4.5h4.5', direita: 'M20 12a8 8 0 1 1-3-6.2M20 4v4.5h-4.5', mais: 'M12 5v14M5 12h14', menos: 'M5 12h14',
  cima: 'M4 4h16v16H4zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', lua: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z', sol: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3 19 19M19 5l-1.7 1.7M6.7 17.3 5 19', volta: 'M15 5l-7 7 7 7',
};
const Botao = ({ icone, nome, ...o }) => <button type="button" aria-label={nome} title={nome} {...o}><Icone d={ICONES[icone]} /></button>;
const ocupados = (m, estados) => Array.from({ length: m.lugares }, (_, i) => estados.has(chaveDe(m.id, i)) && estados.get(chaveDe(m.id, i)) !== 'livre').filter(Boolean).length;
const metros = (v, mais, menos) => `${Math.abs(v).toLocaleString('pt-BR')} m ${v < 0 ? menos : mais}`, onde = (x, y) => `${metros(x, 'à direita', 'à esquerda')} e ${metros(y, 'para a frente', 'para o fundo')} do centro`;
const Resumo = ({ m, estados }) => <><strong>{m.nome}</strong>{temLugares(m) && <span>{ocupados(m, estados)} de {m.lugares} lugares ocupados</span>}</>;

/**
 * O mapa do salão em maquete, com a mesma coisa em lista para teclado, leitor de tela e aparelho sem 3D.
 * `nomes`: Map("mesaId:cadeira" -> nome). `cartao(id, { verDaqui })` devolve o que aparece ao lado da mesa.
 * `cheias`: Set com as mesas sem lugar; com ele, o número de cada mesa fica à vista e o das cheias, apagado.
 * `avisos`: Map(mesaId -> texto curto) escrito ao lado do número da mesa.
 * `sentando`: quem está procurando cadeira; o mapa sai da vista de cima, onde não dá para tocar nelas.
 * Sem `aoCadeira` as cadeiras só mostram; sem `aoMover` a vista de cima não arrasta. `ref` ganha { verDaqui, focar }.
 */
export default function Mapa({ pecas: guardadas, estados = TUDO.estados, acesas = TUDO.acesas, nomes, cartao, foco, aoFocar, aoCadeira, aoMover, planta = false, noite = false, altura, sentando, aoPegar, podePegar, semLista = false, cheias, avisos, ref }) {
  const caixa = useRef(null), tela = useRef(null), cartaoRef = useRef(null), motor = useRef(null), lugar = useRef(null), agora = useRef({}), jaFocou = useRef(false);
  const [fase, setFase] = useState('espera'), [ativa, setAtiva] = useState(null), [deCima, setDeCima] = useState(planta), [escuro, setEscuro] = useState(noite), [proprio, setProprio] = useState(null);
  const [cadeira, setCadeira] = useState(null), [sentado, setSentado] = useState(false), [lista, setLista] = useState(false);
  const [movidas, setMovidas] = useState(new Map()), querer = useRef(movidas), [mudou, setMudou] = useState(null);
  // O que acabou de ser arrastado aparece no lugar novo enquanto não é guardado; se for recusado, volta sozinho.
  const pecas = useMemo(() => (movidas.size ? guardadas.map((p) => (movidas.has(p.id) ? { ...p, ...movidas.get(p.id) } : p)) : guardadas), [guardadas, movidas]);
  const focada = foco === undefined ? proprio : foco, focar = (id) => { setSentado(false); setCadeira(null); setMudou(null); setProprio(id); aoFocar?.(id); };
  const verDaqui = (mesaId, c) => { if (!motor.current) return; if (focada !== mesaId) focar(mesaId); jaFocou.current = true; setDeCima(false); setSentado(true); setCadeira([mesaId, c]); motor.current.verDaqui(mesaId, c); caixa.current.scrollIntoView({ block: 'nearest' }); paraATela(); };
  const paraATela = () => tela.current?.focus({ preventScroll: true }); // o botão apertado some, e o foco do teclado não pode ir junto
  /** Um envio por vez para cada peça: o que mudar no meio do caminho vai no próximo, só com a posição final. */
  async function mover(id, x, y) {
    const andando = querer.current.has(id); let envia = aoMover, foi;
    querer.current.set(id, { x, y }); setMovidas(new Map(querer.current)); setMudou({ id, x, y }); if (andando) return;
    try { while (foi !== querer.current.get(id)) { foi = querer.current.get(id); envia = agora.current.aoMover ?? envia; await envia(id, foi.x, foi.y); } } catch { /* quem usa o mapa avisa o erro */ }
    querer.current.delete(id); setMovidas(new Map(querer.current));
  }
  const tocar = (mesaId, c) => { setCadeira([mesaId, c]); aoCadeira?.(mesaId, c); };
  agora.current = { focar, tocar, verDaqui, mover, aoMover, aoPegar, podePegar, dados: { pecas, estados, acesas, cheias, avisos } };
  useImperativeHandle(ref, () => ({ verDaqui: (m, c) => agora.current.verDaqui(m, c), focar: (id) => agora.current.focar(id), apontado: (x, y) => motor.current?.apontado(x, y) ?? null, realcar: (id) => motor.current?.realcar(id) }), []);

  /* O 3D só é baixado quando o mapa chega perto da tela. */
  useEffect(() => {
    let vivo = true;
    const olheiro = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return; olheiro.disconnect();
      try {
        const { criarSalao } = await import('../../lib/salao3d.js'); await document.fonts?.ready; if (!vivo) return;
        const usa = (nome) => (...a) => agora.current[nome]?.(...a);
        motor.current = criarSalao(tela.current, { reduzir: matchMedia('(prefers-reduced-motion: reduce)').matches, aoTocarMesa: usa('focar'), aoTocarCadeira: usa('tocar'), aoMover: usa('mover'), aoPegar: usa('aoPegar'), podePegar: (...a) => !!agora.current.podePegar?.(...a), podeMover: () => !!agora.current.aoMover, aoPassar: (id, pos) => { lugar.current = pos; setAtiva(id); prender(); } });
        motor.current.atualizar(agora.current.dados); setFase('pronto');
      } catch (erro) { console.warn('Mapa sem 3D:', erro); if (vivo) { setFase('falhou'); setLista(true); } }
    }, { rootMargin: '300px' });
    olheiro.observe(caixa.current);
    return () => { vivo = false; olheiro.disconnect(); motor.current?.destruir(); motor.current = null; };
  }, []);

  const pronto = fase === 'pronto';
  useEffect(() => { if (pronto) motor.current?.atualizar({ pecas, estados, acesas, cheias, avisos }); }, [pronto, pecas, estados, acesas, cheias, avisos]);
  useEffect(() => setDeCima(planta), [planta]); useEffect(() => { if (sentando) setDeCima(false); }, [sentando]); useEffect(() => setEscuro(noite), [noite]);
  useEffect(() => { if (pronto) motor.current?.planta(deCima); }, [pronto, deCima]);
  useEffect(() => { if (pronto) motor.current?.noite(escuro); }, [pronto, escuro]);
  useEffect(() => { if (pronto && !sentado && (focada || jaFocou.current)) { jaFocou.current = true; motor.current?.focar(focada ?? null); } }, [pronto, focada, sentado]);
  useEffect(() => { if (altura) caixa.current.style.setProperty('--altura', typeof altura === 'number' ? `${altura}px` : altura); }, [altura]);

  /* O cartão acompanha a mesa sem passar pelo React a cada quadro. */
  function prender() {
    const c = cartaoRef.current, p = lugar.current; if (!c || !p) return;
    const l = tela.current.clientWidth, meia = c.offsetWidth / 2 + 12;
    c.style.setProperty('--x', `${Math.round(Math.min(l - meia, Math.max(meia, p.x)))}px`); c.style.setProperty('--y', `${Math.round(Math.max(c.offsetHeight + 12, p.y - 28))}px`);
  }
  const conteudo = ativa && !sentado && pronto ? (cartao ? cartao(ativa, { verDaqui: (c) => verDaqui(ativa, c) }) : <Resumo m={pecas.find((p) => p.id === ativa) ?? {}} estados={estados} />) : null;
  useLayoutEffect(prender);

  const pecaFocada = pecas.find((p) => p.id === focada), movel = deCima && aoMover && pecaFocada;
  /** Direções da tela; sem o 3D, valem as do salão visto de cima. */
  function empurrar(...lado) {
    if (!movel) return;
    const [dx, dy] = (motor.current?.passo(...lado) ?? passoNaTela(...lado)).map(Math.round), o = encaixar(movel, movel.x + dx * 0.25, movel.y + dy * 0.25, pecas);
    if (o.x !== movel.x || o.y !== movel.y) mover(movel.id, o.x, o.y);
  }
  function tecla(e) {
    if (e.target !== e.currentTarget || !pronto || e.ctrlKey || e.metaKey || e.altKey) return;
    const seta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], m = motor.current;
    if (seta && movel) empurrar(...seta);
    else if (seta && !deCima) m.girar(-seta[0] * 0.3, -seta[1] * 0.14);
    else if (e.key === '+' || e.key === '=') m.aproximar(0.8); else if (e.key === '-') m.aproximar(1.25);
    else if (e.key === 'Escape' && (sentado || focada)) voltar(); else return;
    e.preventDefault();
  }
  const voltar = () => { if (sentado) setSentado(false); else focar(null); paraATela(); };
  // De cima, só as mesas continuam em foco ao voltar: a câmera não chega perto da pista nem do palco.
  const virarDeCima = () => { setSentado(false); if (deCima && pecaFocada && !temLugares(pecaFocada)) focar(null); setDeCima(!deCima); };
  const tirar = <button type="button" onClick={voltar}>Tirar a seleção</button>;
  const naLista = [...pecas.filter(temLugares), ...(aoMover ? pecas.filter((p) => !temLugares(p)) : [])], noCartao = ativa === focada && !!conteudo;
  const fala = mudou && mudou.id === focada && pecaFocada ? `${pecaFocada.nome}: ${onde(mudou.x, mudou.y)}` : pecaFocada ? `${pecaFocada.nome}${temLugares(pecaFocada) ? `, ${ocupados(pecaFocada, estados)} de ${pecaFocada.lugares} lugares ocupados` : ''}` : '';

  return (
    <div className="salao" ref={caixa} data-noite={escuro || undefined} data-sentado={sentado || undefined}>
      {fase !== 'falhou' && <div className="salao-palco">
        <div className="salao-tela" ref={tela} data-fase={fase} tabIndex={0} role="group" onKeyDown={tecla}
          aria-label={deCima && aoMover ? 'Salão visto de cima. Com uma peça escolhida, as setas mudam a peça de lugar.' : `Maquete do salão. As setas giram, mais e menos aproximam. ${semLista ? 'As mesas também estão em cartões, logo abaixo.' : 'Todas as cadeiras estão em “Ver em lista”.'}`} />
        {!pronto && <p className="salao-espera"><i />Montando o salão</p>}
        {conteudo && !(deCima && noCartao) && <div className="salao-cartao" ref={cartaoRef} data-fixo={noCartao || undefined}>{conteudo}</div>}
        {pronto && !deCima && (focada || sentado) && <div className="salao-volta">
          <button type="button" onClick={voltar}><Icone d={ICONES.volta} />{sentado ? 'Voltar para a mesa' : 'Ver o salão todo'}</button>
          {cadeira && !sentado && cadeira[0] === focada && <button type="button" className="ouro" onClick={() => verDaqui(...cadeira)}>Ver daqui</button>}
        </div>}
      </div>}
      {pronto && <div className="salao-botoes" role="group" aria-label="Controles do mapa">
        {!deCima && <><Botao icone="esquerda" nome="Girar para a esquerda" onClick={() => motor.current.girar(-0.5)} /><Botao icone="direita" nome="Girar para a direita" onClick={() => motor.current.girar(0.5)} /></>}
        <Botao icone="mais" nome="Aproximar" onClick={() => motor.current.aproximar(0.72)} /><Botao icone="menos" nome="Afastar" onClick={() => motor.current.aproximar(1.4)} />
        <Botao icone="cima" nome="Ver de cima" aria-pressed={deCima} disabled={!!sentando} onClick={virarDeCima} /><Botao icone={escuro ? 'sol' : 'lua'} nome={escuro ? 'Ver de dia' : 'Ver de noite'} onClick={() => setEscuro(!escuro)} />
      </div>}
      {fase === 'falhou' && <p className="salao-aviso">Este aparelho não mostra a maquete. As mesas e cadeiras estão todas aqui embaixo.</p>}
      <p className="so-leitor" role="status">{fala}</p>
      {deCima && pronto && aoMover && !movel && <p className="salao-dica">Toquem em uma peça para mudar ou arrastar.</p>}
      {deCima && !movel && noCartao && <div className="salao-mover"><div className="salao-ficha">{conteudo}</div>{tirar}</div>}
      {movel && <div className="salao-mover" role="group" aria-label={`Mudar ${movel.nome} de lugar`}><span>Arrastem {movel.nome}, ou empurrem:</span>{[['para a esquerda', -1, 0, '←'], ['para a direita', 1, 0, '→'], ['para cima', 0, -1, '↑'], ['para baixo', 0, 1, '↓']].map(([t, x, y, seta]) => <button type="button" key={t} aria-label={`Empurrar ${t}`} onClick={() => empurrar(x, y)}>{seta}</button>)}</div>}
      {(!semLista || fase === 'falhou') && <details className="salao-lista" open={lista} onToggle={(e) => setLista(e.currentTarget.open)}>
        <summary>Ver em lista</summary>
        {lista && aoCadeira && <p className="miudo">Círculo vazio é cadeira livre.</p>}
        {lista && <ul>{naLista.map((m) => <li key={m.id}>
          <button type="button" className="salao-mesa" aria-pressed={m.id === focada} onClick={() => focar(m.id)}><Resumo m={m} estados={estados} /></button>
          {temLugares(m) && <ol aria-label={`Cadeiras: ${m.nome}`}>{Array.from({ length: m.lugares }, (_, i) => {
            const chave = chaveDe(m.id, i), estado = estados.get(chave) ?? 'livre', nome = nomes?.get(chave), Peca = aoCadeira ? 'button' : 'span';
            return <li key={i}><Peca {...(aoCadeira && { type: 'button', 'aria-pressed': estado === 'escolhida' || estado === 'chamada', onClick: () => tocar(m.id, i) })} data-estado={estado}><i aria-hidden="true" /><span className="so-leitor">Cadeira </span>{i + 1}{nome ? <b>{nome}</b> : estado !== 'livre' && <b aria-hidden="true">ocupada</b>}<span className="so-leitor">, {LIDO[estado]}</span></Peca></li>;
          })}</ol>}</li>)}</ul>}
      </details>}
    </div>
  );
}
