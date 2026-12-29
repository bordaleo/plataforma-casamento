import { useCallback, useEffect, useRef, useState } from 'react';
import { enviar, pedir } from '../../lib/api.js';
import { comoConvidado, conviteDeExemplo } from '../../lib/painel-exemplo.js';
import { erros } from '../../lib/erros.js';
import { lerReais } from '../../lib/contas.js';
import { oQueSaiu, semPrefixo } from '../../lib/festa.js';
import { diaLongo, juntar } from '../../lib/frases.js';
import { comoEsta, doOutro, paraMandar } from '../../lib/resposta.js';
import { reenvio } from '../../lib/reenvio.js';
import { Formulario, Janela } from '../painel/Janela.jsx';
import Lugares from './Lugares.jsx';
import { Dar, MeusPresentes, Pagar } from './Presentear.jsx';
import Site from './Site.jsx';
import { escreverVisual, lerVisual, marcasDe, pintar, visuais } from '../../lib/visuais.js';
import { Cores } from './Cores.jsx';

/** O que a outra pessoa da família mandou no mesmo campo, para esta ver antes de mandar por cima. */
const DoOutro = ({ v }) => v !== undefined && <p className="miudo do-outro"><strong>Quem respondeu antes {v === 'Vai' || v === 'NaoVai' ? 'marcou' : v ? 'escreveu' : 'deixou em branco'}</strong>{v && `: ${v === 'Vai' ? 'vai' : v === 'NaoVai' ? 'não vai' : `“${v}”`}`}.</p>;

function Pessoa({ p, sozinha, valor, mudar, outro }) {
  const r = `r_${p.id}`, c = `c_${p.id}`, vai = valor(r);
  return (
    <fieldset className="pessoa">
      <legend>{p.nome}</legend>
      <div className="vou">
        <label><input type="radio" name={r} value="Vai" checked={vai === 'Vai'} onChange={() => mudar(r, 'Vai')} required /><span>{sozinha ? 'Vou' : 'Vai'}</span></label>
        <label><input type="radio" name={r} value="NaoVai" checked={vai === 'NaoVai'} onChange={() => mudar(r, 'NaoVai')} /><span>{sozinha ? 'Não vou' : 'Não vai'}</span></label>
      </div>
      <DoOutro v={outro[r]} />
      {vai === 'Vai' && <><label>Não come alguma coisa?<input name={c} maxLength="120" value={valor(c)} onChange={(e) => mudar(c, e.target.value)} placeholder="Opcional. Ex.: camarão, carne, glúten" /><small>O casal pode passar isto ao buffet.</small></label><DoOutro v={outro[c]} /></>}
    </fieldset>
  );
}

/**
 * O que a pessoa mexeu é dela e nunca sai da tela sozinho; o resto acompanha o convite que ela viu ao abrir.
 * Se outra pessoa respondeu nesse meio tempo, o que ela mandou aparece ao lado, e o próximo envio parte daí.
 */
function Responder({ v, sozinha, mandar, mexeu }) {
  const [visto, setVisto] = useState(() => comoEsta(v)), [meus, setMeus] = useState({}), [outro, setOutro] = useState({}), [conflito, setConflito] = useState(null), mandei = useRef([]), aviso = useRef(null), [deNovo] = useState(reenvio);
  // Quem o casal pôs no convite agora entra como está, e fica assim: uma releitura depois de uma queda já pode trazer o que esta pessoa mandou.
  const base = { ...comoEsta(v), ...visto };
  if (Object.keys(base).length > Object.keys(visto).length) setVisto(base);
  const valor = (k) => meus[k] ?? base[k], mudar = (k, x) => setMeus((m) => ({ ...m, [k]: x }));
  useEffect(() => { if (conflito) aviso.current.focus(); }, [conflito]);
  const enviar = async ({ id }) => {
    try { await deNovo(base, (b, foram) => paraMandar(v.pessoas, b, meus, foram), (x) => mandar({ id, ...x }).catch((e) => { if (e.semResposta) mandei.current.push(x); throw e; })); mandei.current = []; }
    catch (e) {
      if (!e.convite) throw e;
      const gravado = comoEsta(e.convite);
      setOutro(doOutro(base, gravado, meus, mandei.current, outro)); mandei.current = []; setVisto(gravado); setConflito({ texto: e.message });
    }
  };
  return <>{conflito && <p className="erro" role="alert" ref={aviso} tabIndex={-1}>{conflito.texto}</p>}<div onInput={mexeu}><Formulario botao="Mandar a resposta" enviar={enviar}>
    {v.pessoas.map((p) => <Pessoa key={p.id} p={p} sozinha={sozinha} valor={valor} mudar={mudar} outro={outro} />)}
    <label>Um recado para o casal<textarea name="recado" rows="3" maxLength="500" value={valor('recado')} onChange={(e) => mudar('recado', e.target.value)} placeholder="Opcional" /></label>
    <DoOutro v={outro.recado} />
  </Formulario></div></>;
}

function Presenca({ d, agir }) {
  const { convite: v, casamento: c } = d, sozinha = v.pessoas.length === 1;
  // Quem começou a escrever continua no formulário, mesmo que outra pessoa da família responda por outro aparelho.
  const [mudando, setMudando] = useState(false);
  const mandar = async (f) => {
    await agir('/presenca', f, 'Resposta enviada ao casal.');
    setMudando(false);
    setTimeout(() => { const t = document.querySelector('#presenca h2'); if (!t) return; t.parentElement.scrollIntoView(); t.tabIndex = -1; t.focus({ preventScroll: true }); });
  };
  const pendente = v.pessoas.some((p) => p.resposta === 'Pendente'), nenhum = v.pessoas.every((p) => p.resposta === 'NaoVai');
  const vao = v.pessoas.filter((p) => p.resposta === 'Vai').map((p) => p.nome);
  return (
    <section className="presenca" id="presenca">
      {(mudando || pendente) && d.aberto ? <>
        <h2>{sozinha ? <>Você <em>vai?</em></> : <>Quem <em>vai?</em></>}</h2>
        {c.confirmarAte && <p>Respondam até {diaLongo(c.confirmarAte)}. Até lá dá para mudar.</p>}
        <Responder v={v} sozinha={sozinha} mandar={mandar} mexeu={() => setMudando(true)} />
      </> : <>
        <h2>{!c.data ? <>A data ainda <em>vai mudar.</em></> : vao.length ? <>Esperamos {vao.length === 1 ? 'você' : 'vocês'}, <em>{juntar(vao)}.</em></> : nenhum ? <>{sozinha ? 'Você vai' : 'Vocês vão'} fazer <em>falta.</em></> : 'O prazo para responder terminou.'}</h2>
        <p>{!c.data ? 'O casal está escolhendo o dia. Voltem depois para responder.' : pendente ? 'Falem direto com o casal.' : 'A resposta já está na lista do casal.'}</p>
        {d.aberto && <button type="button" className="quieto" onClick={() => setMudando(true)}>Mudar a resposta</button>}
      </>}
    </section>
  );
}

/** No convite de exemplo dá para experimentar as caras. A escolha fica no endereço, para poder mandar a alguém. */
function Provador({ v, trocar }) {
  return (
    <div className="provador">
      <div role="group" aria-label="Visual do convite">{visuais.map((x) => <button key={x.id} type="button" aria-pressed={x.id === v.visual} onClick={() => trocar({ visual: x.id })}>{x.nome}</button>)}</div>
      {v.visual === 'cor' && <div className="linha-de-cores" role="group" aria-label="Cor do casal"><Cores valor={v.cor} mudar={(cor) => trocar({ cor })} /></div>}
    </div>
  );
}

/** Fica na tela até a pessoa fechar: quem voltou do banco pode já ter pago. */
const PixQueSaiu = ({ texto, fechar }) => <Janela titulo="O presente mudou" fechar={fechar}><p>{texto}</p><button type="button" className="botao" onClick={fechar}>Entendi</button></Janela>;

export default function Casamento() {
  const [d, setD] = useState(null), [erro, setErro] = useState(''), [presente, setPresente] = useState(null), [pagando, setPagando] = useState(null), [saiu, setSaiu] = useState(''), [aviso, setAviso] = useState('');
  const [texto, setTexto] = useState(location.search);
  const [, endereco, codigo] = location.pathname.split('/').filter(Boolean);
  // "Ver como o convidado vê": o convite do próprio casal, no mesmo modo do exemplo, em que nada é gravado.
  const exemplo = !endereco, previa = exemplo && new URLSearchParams(location.search).get('como'), caminho = `/c/${endereco?.toLowerCase()}${codigo ? '/' + codigo : ''}`;
  // O convite de exemplo segue o endereço; o de um casal, o que ele escolheu no painel.
  const visual = exemplo && !previa ? texto : d?.casamento.visual ?? '';
  useEffect(() => { const v = lerVisual(visual), b = document.body; pintar(b, v); for (const [k, x] of Object.entries(marcasDe(v))) x === undefined ? b.removeAttribute(k) : b.setAttribute(k, x); }, [visual]);
  const trocar = (o) => { const t = escreverVisual({ ...lerVisual(texto), ...o }); setTexto(t); history.replaceState(null, '', location.pathname + (t && '?' + t) + location.hash); };
  // Vale só a última leitura pedida: uma resposta atrasada, de antes de um envio, não volta a tela para trás. Com a tela ainda vazia, qualquer uma que chegue serve.
  const leitura = useRef(0), tem = useRef(false), abertas = useRef({}), enviando = useRef(null);
  const carregar = useCallback(async (manter) => {
    const vez = ++leitura.current;
    try { const x = previa ? comoConvidado(await pedir(`/e/${encodeURIComponent(previa)}`)) : exemplo ? conviteDeExemplo() : await pedir(caminho); if (vez !== leitura.current && tem.current) return; tem.current = true; setD(x); setErro(''); document.title = semPrefixo(x.casamento.nome); }
    catch (x) { if (vez !== leitura.current || tem.current && !manter) return; if (manter) return setAviso('Salvo, mas a tela não atualizou. Recarregue a página.'); setErro(previa && [401, 404].includes(x.status) ? 'entrar' : x.status === 404 ? 'fora' : 'conexao'); }
  }, []);
  useEffect(() => { carregar(); }, []);
  // O link traz direto para uma parte da página, mas ela só existe depois que o convite chega.
  const chegou = !!d;
  useEffect(() => { if (!chegou || !location.hash) return; const vai = () => document.getElementById(location.hash.slice(1))?.scrollIntoView(); vai(); document.fonts?.ready.then(vai); }, [chegou]);
  // Quem volta para a página vê o que mudou: um presente que acabou, a data, a resposta de outra pessoa. Se não der, fica como estava.
  const falhou = useRef(false), reler = async () => {
    const vez = ++leitura.current, x = await pedir(caminho);
    if (vez !== leitura.current) return x;
    falhou.current = false; setD(x);
    const { presente: p, pagando: pg } = abertas.current, minhas = x.convite?.promessas ?? [], ja = minhas.find((y) => y.id === enviando.current);
    if (ja) {   // a conexão caiu depois de gravar: o presente já é desta pessoa, e mandar de novo mudaria a quantidade
      enviando.current = null; setPresente(null);
      if (ja.copiaECola && ja.mes.slice(0, 7) === x.hoje.slice(0, 7)) setPagando(ja.id); else setAviso('Combinado. O casal já vê no painel.');
    } else if (p && !x.presentes.some((y) => y.id === p.id)) { setPresente(null); setAviso(oQueSaiu('/presentes/')); }
    if (pg && !minhas.some((y) => y.id === pg)) { setPagando(null); setSaiu(oQueSaiu('/promessas/')); }
    return x;
  };
  abertas.current = { presente, pagando };
  useEffect(() => {
    if (exemplo) return;
    const voltou = () => { if (document.visibilityState !== 'visible') return; if (tem.current) reler().catch(() => {}); else carregar(); }, guardada = (e) => { if (e.persisted) voltou(); };
    document.addEventListener('visibilitychange', voltou); addEventListener('pageshow', guardada);
    return () => { document.removeEventListener('visibilitychange', voltou); removeEventListener('pageshow', guardada); };
  }, []);
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(''), 5000); return () => clearTimeout(t); }, [aviso]);
  if (erro === 'entrar') return <main className="primeiro"><h1>Entrem para ver <em>o convite.</em></h1><p>Esta prévia só abre para quem cuida do casamento.</p><a className="botao" href="/entrar?voltar=/painel">Entrar</a></main>;
  if (erro) return <main className="primeiro"><h1>{erro === 'fora' ? <>Este convite <em>não abriu.</em></> : 'Não deu para abrir.'}</h1><p>{erro === 'fora' ? 'O link pode ter mudado ou o site ainda não está no ar. Peça o link de novo ao casal.' : 'Pode ser a conexão.'}</p>{erro !== 'fora' && <button className="botao" onClick={() => carregar()}>Tentar de novo</button>}</main>;
  if (!d) return <p className="abrindo">Abrindo o convite</p>;
  const agir = async (rota, campos, recado) => {
    if (exemplo) {   // responder e sentar funcionam no exemplo, só nesta tela
      const [, dado] = /^\/presentes\/(.+)$/.exec(rota) ?? [], [, largado] = /^\/promessas\/(.+)\/desistir$/.exec(rota) ?? [], [, avisado] = /^\/promessas\/(.+)\/paguei$/.exec(rota) ?? [];
      if (dado) {
        const p = d.presentes.find((x) => x.id === dado), partes = Math.floor(Number(campos.partes));
        if (!(partes >= 1 && partes <= p.livres)) throw new Error('Confira a quantidade de partes.');
        const valor = p.valorLivre ? lerReais(campos.quanto) ?? 0 : p.valor * partes;
        if (valor < p.valor || valor > 5e6) throw new Error(erros.quantolivre);
        setD({ ...d, presentes: d.presentes.map((x) => (x === p ? { ...x, livres: x.livres - partes } : x)), convite: { ...d.convite, promessas: [...d.convite.promessas, { id: campos.id, presenteId: p.id, presente: p.nome, foto: p.foto, codigo: 'PRESENTEEXEMPLO', copiaECola: 'CONVITE DE EXEMPLO. Este código não é um Pix e não paga ninguém.', avisada: false, partes, valor, mes: `${campos.mes}-01`, recebida: false }] } });
        return recado && setAviso(previa ? 'Combinado. É só um teste: nada foi gravado.' : 'Combinado. No convite de verdade, isto aparece no painel do casal.');
      }
      if (avisado) return setD({ ...d, convite: { ...d.convite, promessas: d.convite.promessas.map((x) => (x.id === avisado ? { ...x, avisada: campos.paguei === 'sim' } : x)) } });
      if (largado) {
        const x = d.convite.promessas.find((y) => y.id === largado);
        setD({ ...d, presentes: d.presentes.map((p) => (p.id === x.presenteId ? { ...p, livres: p.livres + x.partes } : p)), convite: { ...d.convite, promessas: d.convite.promessas.filter((y) => y !== x) } });
        return setAviso(recado);
      }
      const muda = rota === '/presenca' ? (p) => ({ ...p, resposta: campos[`r_${p.id}`], restricao: campos[`r_${p.id}`] !== 'Vai' ? null : `c_${p.id}` in campos ? campos[`c_${p.id}`] || null : p.restricao, ...(campos[`r_${p.id}`] === 'NaoVai' && { mesaId: null, cadeira: null }) })
        : rota === '/lugares' ? (p) => { const l = campos[`l_${p.id}`]; return l == null ? p : { ...p, mesaId: l.split(':')[0] || null, cadeira: l ? Number(l.split(':')[1]) : null }; } : null;
      if (!muda) throw new Error('Este é um convite de exemplo: nada é gravado.');
      setD({ ...d, convite: { ...d.convite, respondido: true, ...('recado' in campos && { recado: campos.recado }), pessoas: d.convite.pessoas.map(muda) } });
      return recado && setAviso(recado);
    }
    leitura.current++;
    if (rota.startsWith('/presentes/')) enviando.current = campos.id;
    try { await enviar(caminho + rota, campos); enviando.current = null; }
    catch (x) {
      leitura.current++;
      if (x.codigo === 'sumiu') {   // o casal tirou isto enquanto a página estava aberta: mostra o que ficou
        await pedir(caminho).then((y) => { setD(y); setPresente(null); setPagando(null); setAviso(oQueSaiu(rota)); }, (y) => { if (y.status === 404) setErro('fora'); });
        throw new Error(oQueSaiu(rota));
      }
      // Uma recusa quer dizer que a tela está velha; uma queda, que pode ter gravado sem a resposta chegar.
      falhou.current = true;
      const presenteGravado = enviando.current, volta = reler().then((y) => y, () => null);
      if (x.codigo === 'jarespondido') {
        const y = await volta;
        if (!y?.convite) throw new Error('Alguém respondeu por este convite agora há pouco, e a conexão falhou. O que você escreveu continua aqui: toque de novo.');
        throw Object.assign(x, { convite: y.convite });
      }
      // Avisar que pagou e desistir também podem ter gravado: se a tela já está como a pessoa pediu, não houve falha.
      const [, qual, oQue] = x.semResposta && /^\/promessas\/(.+)\/(paguei|desistir)$/.exec(rota) || [];
      if (qual) {
        const y = await volta, minha = y?.convite?.promessas.find((z) => z.id === qual);
        if (y?.convite && (oQue === 'desistir' ? !minha : campos.paguei === 'sim' ? minha?.avisada : minha && !minha.avisada && !minha.naoAchada)) { if (recado) setAviso(recado); return; }
      }
      if (presenteGravado && (await volta)?.convite?.promessas.some((y) => y.id === presenteGravado)) return;
      throw x;
    }
    if (recado) setAviso(recado);
    await carregar(true);
  };
  /** Antes de mostrar o código, confere se ele ainda vale: o casal pode ter trocado a chave ou soltado o presente. */
  const verPix = async (id) => {
    if (exemplo) return setPagando(id);
    setAviso('Abrindo o Pix');
    let x = null;
    try { x = await reler(); } catch (e) { if (e.status === 404) { setAviso(''); return setErro('fora'); } }   // sem conexão, mostra o que já tinha
    if (x && !x.convite?.promessas.some((y) => y.id === id)) return setAviso(oQueSaiu('/promessas/'));
    setAviso(''); setPagando(id);
  };
  const fecharPresente = () => { setPresente(null); enviando.current = null; if (falhou.current) reler().catch(() => {}); };
  const pago = pagando && d.convite?.promessas.find((x) => x.id === pagando);
  const daParaDar = d.casamento.data && d.hoje <= d.casamento.data, escolhido = presente && d.presentes.find((p) => p.id === presente.id);
  return (
    <main>
      {(exemplo || !d.casamento.publicado) && <p className="so-o-casal">{previa ? <>É assim que o convidado vê. Podem tocar em tudo: nada é gravado. <a href="/painel#presentes">Voltar ao painel</a></> : exemplo ? 'Convite de exemplo, com um casal inventado.' : 'Só vocês veem esta página. Ela ainda não está no ar.'}</p>}
      {exemplo && !previa && <Provador v={lerVisual(visual)} trocar={trocar} />}
      <Site dados={d} visual={visual} lugares={d.salao && d.convite && <Lugares d={d} agir={agir} avisar={setAviso} />} dar={daParaDar ? (p, partes, quanto) => setPresente({ id: p.id, partes, quanto }) : undefined} passou={!!d.casamento.data && !daParaDar}
        meus={<MeusPresentes d={d} pagar={verPix} desistir={(id) => agir(`/promessas/${id}/desistir`, {}, 'O presente voltou para a lista.')} lembrete={(id) => (exemplo ? { href: '#meus-presentes', onClick: () => setAviso('No convite de verdade, isto põe um lembrete na agenda do celular.') } : { href: `${caminho}/promessas/${id}/lembrete.ics`, download: 'presente.ics' })} />} presenca={d.convite && <Presenca d={d} agir={agir} />} />
      {escolhido && <Janela titulo={escolhido.nome} fechar={fecharPresente}><Dar d={d} p={escolhido} partes={presente.partes} quanto={presente.quanto} enviarPresente={async (f) => {
        const jaPaga = d.convite.pix && f.mes === d.hoje.slice(0, 7);
        await agir(`/presentes/${escolhido.id}`, f, jaPaga ? '' : f.mes > d.hoje.slice(0, 7) ? 'Combinado. Em “Seu presente” dá para pôr um lembrete na agenda.' : 'Combinado. O casal já vê no painel.');
        setPresente(null); if (jaPaga) setPagando(f.id);
      }} /></Janela>}
      {pago && <Janela titulo={pago.presente} fechar={() => setPagando(null)}><Pagar d={d} x={pago} avisar={(id, sim) => agir(`/promessas/${id}/paguei`, { paguei: sim ? 'sim' : 'nao' })} /></Janela>}
      {saiu && <PixQueSaiu texto={saiu} fechar={() => setSaiu('')} />}
      <p className="recado" role="status" data-visivel={aviso ? '' : undefined}>{aviso}</p>
    </main>
  );
}
