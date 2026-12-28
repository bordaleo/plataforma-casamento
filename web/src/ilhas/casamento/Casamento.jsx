import { useCallback, useEffect, useRef, useState } from 'react';
import { enviar, pedir } from '../../lib/api.js';
import { comoConvidado, conviteDeExemplo } from '../../lib/painel-exemplo.js';
import { erros } from '../../lib/erros.js';
import { lerReais } from '../../lib/contas.js';
import { oQueSaiu, semPrefixo } from '../../lib/festa.js';
import { diaLongo, juntar } from '../../lib/frases.js';
import { Formulario, Janela } from '../painel/Janela.jsx';
import Lugares from './Lugares.jsx';
import { Dar, MeusPresentes, Pagar } from './Presentear.jsx';
import Site from './Site.jsx';
import { corDe, cores, pintar, visuais, visualDe } from '../../lib/visuais.js';

function Pessoa({ p, sozinha }) {
  const [vai, setVai] = useState(p.resposta === 'Pendente' ? '' : p.resposta);
  return (
    <fieldset className="pessoa">
      <legend>{p.nome}</legend>
      <div className="vou">
        <label><input type="radio" name={`r_${p.id}`} value="Vai" checked={vai === 'Vai'} onChange={() => setVai('Vai')} required /><span>{sozinha ? 'Vou' : 'Vai'}</span></label>
        <label><input type="radio" name={`r_${p.id}`} value="NaoVai" checked={vai === 'NaoVai'} onChange={() => setVai('NaoVai')} /><span>{sozinha ? 'Não vou' : 'Não vai'}</span></label>
      </div>
      {vai === 'Vai' && <label>Não come alguma coisa?<input name={`c_${p.id}`} maxLength="120" defaultValue={p.restricao ?? ''} placeholder="Opcional. Ex.: camarão, carne, glúten" /></label>}
    </fieldset>
  );
}

function Presenca({ d, agir }) {
  const { convite: v, casamento: c } = d, sozinha = v.pessoas.length === 1;
  const [mudando, setMudando] = useState(false);
  const pendente = v.pessoas.some((p) => p.resposta === 'Pendente'), nenhum = v.pessoas.every((p) => p.resposta === 'NaoVai');
  const vao = v.pessoas.filter((p) => p.resposta === 'Vai').map((p) => p.nome);
  return (
    <section className="presenca" id="presenca">
      {(mudando || pendente) && d.aberto ? <>
        <h2>{sozinha ? <>Você <em>vai?</em></> : <>Quem <em>vai?</em></>}</h2>
        {c.confirmarAte && <p>Respondam até {diaLongo(c.confirmarAte)}. Até lá dá para mudar.</p>}
        <Formulario botao="Mandar a resposta" enviar={async (f) => { await agir('/presenca', f, 'Resposta enviada ao casal.'); setMudando(false); setTimeout(() => { const t = document.querySelector('#presenca h2'); if (!t) return; t.parentElement.scrollIntoView(); t.tabIndex = -1; t.focus({ preventScroll: true }); }); }}>
          {v.pessoas.map((p) => <Pessoa key={p.id} p={p} sozinha={sozinha} />)}
          <label>Um recado para o casal<textarea name="recado" rows="3" maxLength="500" defaultValue={v.recado ?? ''} placeholder="Opcional" /></label>
        </Formulario>
      </> : <>
        <h2>{!c.data ? <>A data ainda <em>vai mudar.</em></> : vao.length ? <>Esperamos {vao.length === 1 ? 'você' : 'vocês'}, <em>{juntar(vao)}.</em></> : nenhum ? <>{sozinha ? 'Você vai' : 'Vocês vão'} fazer <em>falta.</em></> : 'O prazo para responder terminou.'}</h2>
        <p>{!c.data ? 'O casal está escolhendo o dia. Voltem depois para responder.' : pendente ? 'Falem direto com o casal.' : 'A resposta já está na lista do casal.'}</p>
        {d.aberto && <button type="button" className="quieto" onClick={() => setMudando(true)}>Mudar a resposta</button>}
      </>}
    </section>
  );
}

/** No convite de exemplo dá para experimentar as caras. A escolha fica no endereço, para poder mandar a alguém. */
function Provador({ visual, cor, trocar }) {
  const pronta = cores.find((c) => c.cor === cor), livre = useRef(null);
  useEffect(() => { livre.current?.style.setProperty('--amostra', pronta ? 'transparent' : cor); }, [cor, visual]);
  return (
    <div className="provador">
      <div role="group" aria-label="Visual do convite">{visuais.map((v) => <button key={v.id} type="button" aria-pressed={v.id === visual} onClick={() => trocar(v.id, cor)}>{v.nome}</button>)}</div>
      {visual === 'cor' && <div className="amostras" role="group" aria-label="Cor do casal">
        {cores.map((c) => <button key={c.cor} type="button" className="amostra" ref={(el) => { el?.style.setProperty('--amostra', c.cor); }} aria-label={c.nome} title={c.nome} aria-pressed={c === pronta} onClick={() => trocar('cor', c.cor)} />)}
        <label className="amostra-livre" ref={livre} data-ativa={pronta ? undefined : ''}>Outra cor<input type="color" value={cor} onChange={(e) => trocar('cor', e.target.value)} /></label>
      </div>}
    </div>
  );
}

export default function Casamento() {
  const [d, setD] = useState(null), [erro, setErro] = useState(''), [presente, setPresente] = useState(null), [pagando, setPagando] = useState(null), [aviso, setAviso] = useState('');
  const [visual, setVisual] = useState(() => visualDe(new URLSearchParams(location.search).get('visual'))), [cor, setCor] = useState(() => corDe(new URLSearchParams(location.search).get('cor')));
  useEffect(() => { document.body.dataset.visual = visual; pintar(document.body, cor); }, [visual, cor]);
  const trocar = (id, qual) => { setVisual(id); setCor(qual); const u = new URL(location.href); u.searchParams.set('visual', id); id === 'cor' ? u.searchParams.set('cor', qual.slice(1)) : u.searchParams.delete('cor'); history.replaceState(null, '', u); };
  const [, endereco, codigo] = location.pathname.split('/').filter(Boolean);
  // "Ver como o convidado vê": o convite do próprio casal, no mesmo modo do exemplo, em que nada é gravado.
  const exemplo = !endereco, previa = exemplo && new URLSearchParams(location.search).get('como'), caminho = `/c/${endereco?.toLowerCase()}${codigo ? '/' + codigo : ''}`;
  const carregar = useCallback(async (manter) => {
    try { const x = previa ? comoConvidado(await pedir(`/e/${encodeURIComponent(previa)}`)) : exemplo ? conviteDeExemplo() : await pedir(caminho); setD(x); setErro(''); document.title = semPrefixo(x.casamento.nome); }
    catch (x) { if (manter) return setAviso('Salvo, mas a tela não atualizou. Recarregue a página.'); setErro(previa && [401, 404].includes(x.status) ? 'entrar' : x.status === 404 ? 'fora' : 'conexao'); }
  }, []);
  useEffect(() => { carregar(); }, []);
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
      const muda = rota === '/presenca' ? (p) => ({ ...p, resposta: campos[`r_${p.id}`], restricao: campos[`c_${p.id}`] || null, ...(campos[`r_${p.id}`] === 'NaoVai' && { mesaId: null, cadeira: null }) })
        : rota === '/lugares' ? (p) => { const l = campos[`l_${p.id}`]; return l == null ? p : { ...p, mesaId: l.split(':')[0] || null, cadeira: l ? Number(l.split(':')[1]) : null }; } : null;
      if (!muda) throw new Error('Este é um convite de exemplo: nada é gravado.');
      setD({ ...d, convite: { ...d.convite, respondido: true, pessoas: d.convite.pessoas.map(muda) } });
      return recado && setAviso(recado);
    }
    try { await enviar(caminho + rota, campos); }
    catch (x) {
      if (x.codigo === 'sumiu') {   // o casal tirou isto enquanto a página estava aberta: mostra o que ficou
        await pedir(caminho).then((y) => { setD(y); setPresente(null); setPagando(null); setAviso(oQueSaiu(rota)); }, (y) => { if (y.status === 404) setErro('fora'); });
        throw new Error(oQueSaiu(rota));
      }
      if (['mudou', 'acabou', 'prazo', 'lugar', 'escolha', 'precomudou'].includes(x.codigo)) pedir(caminho).then(setD, () => {});
      throw x;
    }
    if (recado) setAviso(recado);
    await carregar(true);
  };
  const pago = pagando && d.convite?.promessas.find((x) => x.id === pagando);
  const daParaDar = d.casamento.data && d.hoje <= d.casamento.data, escolhido = presente && d.presentes.find((p) => p.id === presente.id);
  return (
    <main>
      {(exemplo || !d.casamento.publicado) && <p className="so-o-casal">{previa ? <>É assim que o convidado vê. Podem tocar em tudo: nada é gravado. <a href="/painel#presentes">Voltar ao painel</a></> : exemplo ? 'Convite de exemplo, com um casal inventado.' : 'Só vocês veem esta página. Ela ainda não está no ar.'}</p>}
      {exemplo && !previa && <Provador visual={visual} cor={cor} trocar={trocar} />}
      <Site dados={d} visual={exemplo ? visual : undefined} cor={cor} lugares={d.salao && d.convite && <Lugares d={d} agir={agir} avisar={setAviso} />} dar={daParaDar ? (p, partes, quanto) => setPresente({ id: p.id, partes, quanto }) : undefined} passou={!!d.casamento.data && !daParaDar}
        meus={<MeusPresentes d={d} pagar={setPagando} desistir={(id) => agir(`/promessas/${id}/desistir`, {}, 'O presente voltou para a lista.')} lembrete={(id) => (exemplo ? { href: '#meus-presentes', onClick: () => setAviso('No convite de verdade, isto põe um lembrete na agenda do celular.') } : { href: `${caminho}/promessas/${id}/lembrete.ics`, download: 'presente.ics' })} />} presenca={d.convite && <Presenca d={d} agir={agir} />} />
      {escolhido && <Janela titulo={escolhido.nome} fechar={() => setPresente(null)}><Dar d={d} p={escolhido} partes={presente.partes} quanto={presente.quanto} enviarPresente={async (f) => {
        const jaPaga = d.convite.pix && f.mes === d.hoje.slice(0, 7);
        await agir(`/presentes/${escolhido.id}`, f, jaPaga ? '' : f.mes > d.hoje.slice(0, 7) ? 'Combinado. Em “Seu presente” dá para pôr um lembrete na agenda.' : 'Combinado. O casal já vê no painel.');
        setPresente(null); if (jaPaga) setPagando(f.id);
      }} /></Janela>}
      {pago && <Janela titulo={pago.presente} fechar={() => setPagando(null)}><Pagar d={d} x={pago} avisar={(id, sim) => agir(`/promessas/${id}/paguei`, { paguei: sim ? 'sim' : 'nao' })} /></Janela>}
      <p className="recado" role="status" data-visivel={aviso ? '' : undefined}>{aviso}</p>
    </main>
  );
}
