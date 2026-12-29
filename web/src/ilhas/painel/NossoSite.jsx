import { Pt } from '../Marca.jsx';
import { useEffect, useRef, useState } from 'react';
import { camposDoSite, mexer, oQueFalta, rascunhoDe, siteDe } from '../../lib/site.js';
import { juntarVisual, lerVisual, mudarVisual } from '../../lib/visuais.js';
import { faltaParaOVisual } from '../../lib/planos.js';
import { albumDoConvite } from '../../lib/album.js';
import { marca } from '../../lib/marca.js';
import { esquecerModelo, modeloDoSite, mudancasDoModelo } from '../../lib/boas-vindas.js';
import { abrirEm } from './Convidados.jsx';
import Album from './Album.jsx';
import EscolherVisual from './EscolherVisual.jsx';
import Site from '../casamento/Site.jsx';
import { Formulario } from './Janela.jsx';
import { Mais } from './pecas.jsx';

// Só os campos mexidos e ainda não salvos: sobrevivem à troca de tela, e os outros acompanham o que a outra pessoa muda.
const porSalvar = {};
/** Se há um visual escolhido e ainda não salvo neste casamento. */
export const provandoVisual = (id) => !!porSalvar[id]?.visual;
// O envio pode terminar com esta tela já trocada, ou aberta de novo: o aviso vai para quem estiver na tela.
const noAr = {}, naTela = new Set();
/** O casamento que esta tela mostra agora, ou null se ela não está aberta. */
let mostrando = null;

/** Uma cara de convite para o casal ver na prévia. Só vale quando salvarem. */
export const provarNoConvite = (id, visual) => { porSalvar[id] = { ...porSalvar[id], visual }; for (const f of naTela) f(); };
// O resto dos erros é de um campo escrito: a tela vai até ele.
const semCampo = ['plano', 'visual', 'semdata', 'conflito', 'sumiu'];
const passos = [['visual', 'Visual'], ['texto', 'O que vai escrito'], ['fotos', 'Fotos']];

export default function NossoSite({ d, abrir, ir, agir, avisar }) {
  const [passo, setPasso] = useState('visual'), [modelo, setModelo] = useState(() => (d.exemplo ? null : modeloDoSite()));
  const e = d.evento, [, refazer] = useState(0);
  const rascunho = rascunhoDe(porSalvar[e.id], e), falta = Object.keys(rascunho).length > 0, v = { ...siteDe(e), ...rascunho, visual: juntarVisual(e.visual, rascunho.visual) };
  const anotar = (r) => { porSalvar[e.id] = r; for (const f of naTela) f(); };
  useEffect(() => { const f = () => refazer((n) => n + 1); naTela.add(f); return () => naTela.delete(f); }, []);
  useEffect(() => { mostrando = e.id; return () => { mostrando = null; }; }, [e.id]);
  const campo = (nome) => ({ name: nome, value: v[nome] ?? '', onChange: (x) => anotar(mexer(rascunho, e, nome, x.target.value)) });
  const daPrevia = useRef(false), [salvos, setSalvos] = useState(0);
  const repor = (visual) => { const { visual: _, ...resto } = rascunho; anotar(visual ? { ...resto, visual } : resto); }, mudarCara = (o) => repor(mudarVisual(rascunho.visual, e.visual, o, noAr[e.id] > 0));
  // Voltar com um Salvar no ar: a ideia vai ser gravada, então o que havia antes fica no rascunho, por salvar.
  const voltar = (antes) => repor(noAr[e.id] > 0 ? mudarVisual('', e.visual, lerVisual(juntarVisual(e.visual, antes)), true) : antes);
  const salvar = async () => {
    // Um visual de outro plano fica só na prévia. O resto do que foi escrito é salvo do mesmo jeito.
    const { visual, ...semVisual } = rascunho, pede = visual ? faltaParaOVisual(d, lerVisual(v.visual).visual) : null, foi = pede ? semVisual : rascunho, sobrou = Object.keys(foi).length > 0;
    const vemDaPrevia = daPrevia.current; daPrevia.current = false;
    // Quem salvou lá da prévia, no celular, precisa ver o que deu errado.
    const levaVisual = foi.visual ? 1 : 0;   // só um visual a caminho muda o que é "voltar ao salvo"
    noAr[e.id] = (noAr[e.id] ?? 0) + levaVisual;
    let depois = d;   // o plano pode ter mudado em outro aparelho: vale o que veio do servidor depois de salvar
    try { if (!pede || sobrou) depois = await agir('/site', camposDoSite(foi, e)); } catch (x) { if (x.codigo && !semCampo.includes(x.codigo)) setPasso('texto'); else setPasso((p) => (p === 'fotos' ? 'visual' : p)); setTimeout(() => document.querySelector('#nosso-site .erro')?.scrollIntoView({ block: 'center' }), 60); throw x; } finally { noAr[e.id] -= levaVisual; }
    // O Salvar da prévia some quando não há mais nada a salvar: o foco passa para o botão ao lado.
    if (vemDaPrevia && !pede) document.querySelector('.da-previa button')?.focus({ preventScroll: true });
    anotar(oQueFalta(porSalvar[e.id] ?? {}, foi));
    if (foi.visual) { setSalvos((n) => n + 1); if (!d.exemplo && lerVisual(v.visual).visual === 'cor') { esquecerModelo(); setModelo(null); } }   // salvar um visual pronto não joga fora o modelo que montaram
    // Enquanto o envio ia, o casal pode ter trocado o visual, o plano ou o casamento, saído da tela ou aberto outra janela: esta só fala do que está na prévia agora, e não cobre nada.
    const cabe = pede && depois && mostrando === e.id && !document.querySelector('dialog[open]');
    const agora = cabe ? faltaParaOVisual(depois, lerVisual(juntarVisual(depois.evento.visual, porSalvar[e.id]?.visual)).visual) : null;
    if (agora) abrir({ tipo: 'subir', motivo: 'visual', plano: agora, salvou: sobrou, desistir: () => {
      const { visual: _, ...resto } = porSalvar[e.id] ?? {}; anotar(resto);
      if (vemDaPrevia) setTimeout(() => { if (document.activeElement === document.body) document.querySelector('.da-previa button')?.focus({ preventScroll: true }); }, 60);
    } });
  };
  useEffect(() => { if (!falta) return; const f = (x) => x.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [falta]);
  const exemplo = '/casamento' + (e.visual ? '?' + e.visual : ''), link = d.exemplo ? location.origin + exemplo : `${location.origin}/c/${e.endereco}`;
  const mostra = { hoje: d.hoje, convite: null, casamento: { ...v, album: albumDoConvite(d) }, presentes: d.presentes.map((p) => ({ ...p, livres: p.partes - p.promessas.reduce((s, x) => s + x.partes, 0) })) };
  return (
    <>
      <header className="cabeca-da-tela"><h1>{e.publicado ? <>O convite está no ar<Pt /></> : <>Montem o convite de vocês<Pt /></>}</h1>
        <p>{e.publicado ? 'Cada família responde pelo link dela, que sai da lista de convidados.' : 'Escolham o visual, escrevam o que já souberem e ponham no ar. O que ficar em branco não aparece.'}</p>
        <div className="botoes">{e.publicado && <button className="botao" onClick={() => { abrirEm.filtro = 'Pendente'; ir('convidados'); }}>Mandar os convites</button>}<a className="quieto" href={d.exemplo ? exemplo : `/casamento?como=${e.id}`} target="_blank" rel="noreferrer">Ver o convite</a>{e.publicado && <Mais><button type="button" onClick={() => navigator.clipboard?.writeText(link).then(() => avisar('Link copiado. Este é para divulgar: não serve para responder presença.'), () => {})}>Copiar o link geral</button><a href={link} target="_blank" rel="noreferrer">Abrir o link geral</a></Mais>}</div></header>
      {modelo && lerVisual(v.visual).visual !== 'cor' && <p className="faixa modelo-guardado"><span>O modelo que vocês montaram no site está guardado.</span> <button type="button" className="elo" onClick={() => { repor(mudancasDoModelo(modelo, e.visual)); setPasso('visual'); }}>Usar aqui</button> <button type="button" className="elo" onClick={() => { esquecerModelo(); setModelo(null); }}>Não quero</button></p>}
      <div className="passos-do-convite" role="group" aria-label="O que montar">{passos.map(([id, nome]) => <button key={id} type="button" aria-pressed={passo === id} onClick={() => setPasso(id)}>{nome}</button>)}</div>
      <div className="montar-site">
        <div data-passo={passo} onInvalidCapture={(x) => { if (passo !== 'texto') { x.preventDefault(); setPasso('texto'); const campo = x.target; setTimeout(() => campo.reportValidity(), 60); } }}>
          <Formulario botao="Salvar" nome="nosso-site" enviar={salvar}>
            <div className="so-visual"><EscolherVisual valor={v.visual} mudar={mudarCara} nomes={e.nome} rascunho={rascunho.visual ?? ''} repor={voltar} salvos={salvos} d={d} /></div>
            <div className="so-texto">
            <label>Endereço do convite<span className="com-prefixo">/c/<input {...campo('endereco')} onChange={(x) => anotar(mexer(rascunho, e, 'endereco', x.target.value.toLowerCase()))} autoCapitalize="none" spellCheck="false" maxLength="40" pattern="[a-z0-9][a-z0-9\-]{1,38}[a-z0-9]" title="Letras sem acento, números e traço, de 3 a 40" required /></span></label>
            <label>Recado de vocês<textarea {...campo('recado')} rows="4" maxLength="1000" placeholder="Como se conheceram, por que esse lugar, o que esperam do dia" /></label>
            <div className="lado-a-lado"><label>Horário<input {...campo('hora')} type="time" /></label><label>Responder até<input {...campo('confirmarAte')} type="date" max={e.data ?? undefined} /></label></div>
            <label>Nome do lugar<input {...campo('local')} maxLength="120" placeholder="Sítio Boa Hora" /></label>
            <label>Endereço do lugar<input {...campo('enderecoDoLocal')} maxLength="200" placeholder="Rua, número, cidade" /></label>
            <label>Traje<input {...campo('traje')} maxLength="80" placeholder="Confortável para dançar" /></label>
            {!e.pix && <label>Como o convidado combina o presente com vocês<textarea {...campo('comoPresentear')} rows="2" maxLength="300" placeholder="Falem com a Marina, que ela explica" /><small>Só aparece para quem abre pelo link do próprio convite. Não ponham aqui chave Pix, telefone nem conta.</small></label>}
            {!e.pix && <p className="miudo">Para receber por Pix, cadastrem a chave: ela fica protegida por senha, e o convidado paga na hora. <button type="button" className="elo" onClick={() => abrir({ tipo: 'pix' })}>Pôr a chave</button></p>}
            </div>
            <label className="marcar no-ar"><input type="checkbox" name="publicado" checked={v.publicado} onChange={(x) => anotar(mexer(rascunho, e, 'publicado', x.target.checked))} disabled={!e.data} /> Deixar o convite no ar</label>
            {!e.data && <p className="miudo">Para pôr no ar, falta a data. <button type="button" className="elo" onClick={() => abrir({ tipo: 'ajustes' })}>Escolher a data</button></p>}
          </Formulario>
          {d.planos?.ligados && e.assinatura && <p className="miudo">No fim do convite aparece “Feito com {marca.nome}”. Nos planos pagos, não. <a className="elo" href="#planos">Ver os planos</a></p>}
          <div className="so-fotos"><Album key={e.id} d={d} abrir={abrir} agir={agir} avisar={avisar} /></div>
        </div>
        <figure className="aparelho" id="previa-do-convite"><div tabIndex="0" role="region" aria-label="Prévia do site"><div inert><Site dados={mostra} /></div></div><figcaption>{falta ? 'Prévia. Ainda não salvo.' : 'Como fica no celular'}</figcaption>
          <p className="botoes da-previa"><button type="button" className="quieto" onClick={() => { const s = document.querySelector('.passos-do-convite'); s.scrollIntoView({ block: 'start' }); s.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }}>Voltar aos ajustes</button>{falta && <button className="botao" form="nosso-site" onClick={(x) => { daPrevia.current = x.currentTarget.form.checkValidity(); }}>Salvar</button>}</p></figure>
      </div>
    </>
  );
}
