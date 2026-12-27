import { useCallback, useEffect, useMemo, useState } from 'react';
import { enviar, pedir } from '../../lib/api.js';
import { reais } from '../../lib/contas.js';
import { conviteDeExemplo } from '../../lib/painel-exemplo.js';
import { mesComAno, mesesParaDar, nomeDoMes, semPrefixo } from '../../lib/festa.js';
import { diaLongo, juntar } from '../../lib/frases.js';
import { Apagar, Formulario, Janela } from '../painel/Janela.jsx';
import Lugares from './Lugares.jsx';
import Site from './Site.jsx';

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

function Presenca({ d, agir, desistir }) {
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
      {v.promessas.length > 0 && <div className="meus-presentes">{v.comoPresentear && <p className="como-mandar"><strong>Como mandar:</strong> {v.comoPresentear}</p>}<h3>O que {sozinha ? 'você prometeu' : 'vocês prometeram'}</h3>
        <ul>{v.promessas.map((x) => <li key={x.id}><div><strong>{x.presente}</strong><span>{reais(x.valor)} em {mesComAno(x.mes)}{x.recebida && '. O casal já recebeu.'}</span></div>
          {!x.recebida && <Apagar pergunta="O presente volta para a lista." confirma="Desistir" agir={() => desistir(x.id)}>Desistir</Apagar>}</li>)}</ul></div>}
    </section>
  );
}

function Dar({ d, p, enviarPresente }) {
  const meses = useMemo(() => mesesParaDar(d.hoje, d.casamento.data), [d]);
  const [mes, setMes] = useState(''), [partes, setPartes] = useState(1);
  const anos = [...new Set(meses.map((m) => m.slice(0, 4)))];
  return (
    <Formulario botao={mes ? `Prometer para ${nomeDoMes(mes)}` : 'Escolha o mês'} enviar={enviarPresente}>
      {p.livres > 1 ? <label>Quantas partes<input name="partes" type="number" min="1" max={p.livres} value={partes} onChange={(e) => setPartes(e.target.value)} required /></label> : <input type="hidden" name="partes" value="1" />}
      <p className="total">{reais(p.valor * Math.max(1, Math.floor(Number(partes) || 1)))}</p>
      <fieldset className="meses-de-dar"><legend>Em que mês fica melhor?</legend>
        {anos.map((a) => <div key={a}>{anos.length > 1 && <p>{a}</p>}<div>{meses.filter((m) => m.startsWith(a)).map((m) => <label key={m}><input type="radio" name="mes" value={m} checked={mes === m} onChange={() => setMes(m)} required /><span title={mesComAno(m)}>{nomeDoMes(m, 'short')}</span></label>)}</div></div>)}</fieldset>
      <label>Recado<textarea name="recado" rows="2" maxLength="500" placeholder="Opcional" /></label>
      {d.convite.comoPresentear && <p className="como-mandar"><strong>Como mandar:</strong> {d.convite.comoPresentear}</p>}
      <p className="miudo">Nada é cobrado agora. É uma combinação: no mês escolhido, você manda o valor direto para o casal{d.convite.comoPresentear ? '' : ', que combina com você como mandar'}. Se precisar, pode desistir.</p>
    </Formulario>
  );
}

export default function Casamento() {
  const [d, setD] = useState(null), [erro, setErro] = useState(''), [presente, setPresente] = useState(null), [aviso, setAviso] = useState('');
  const [, endereco, codigo] = location.pathname.split('/').filter(Boolean);
  const exemplo = !endereco, caminho = `/c/${endereco}${codigo ? '/' + codigo : ''}`;
  const carregar = useCallback(async (manter) => {
    try { const x = exemplo ? conviteDeExemplo() : await pedir(caminho); setD(x); setErro(''); document.title = semPrefixo(x.casamento.nome); }
    catch (x) { if (manter) return setAviso('Salvo, mas a tela não atualizou. Recarregue a página.'); setErro(x.status === 404 ? 'fora' : 'conexao'); }
  }, []);
  useEffect(() => { carregar(); }, []);
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(''), 5000); return () => clearTimeout(t); }, [aviso]);
  if (erro) return <main className="primeiro"><h1>{erro === 'fora' ? <>Este convite <em>não abriu.</em></> : 'Não deu para abrir.'}</h1><p>{erro === 'fora' ? 'O link pode ter mudado ou o site ainda não está no ar. Peça o link de novo ao casal.' : 'Pode ser a conexão.'}</p>{erro !== 'fora' && <button className="botao" onClick={() => carregar()}>Tentar de novo</button>}</main>;
  if (!d) return <p className="abrindo">Abrindo o convite</p>;
  const agir = async (rota, campos, recado) => {
    if (exemplo) {   // responder e sentar funcionam no exemplo, só nesta tela
      const [, dado] = /^\/presentes\/(.+)$/.exec(rota) ?? [], [, largado] = /^\/promessas\/(.+)\/desistir$/.exec(rota) ?? [];
      if (dado) {
        const p = d.presentes.find((x) => x.id === dado), partes = Math.floor(Number(campos.partes));
        if (!(partes >= 1 && partes <= p.livres)) throw new Error('Confira a quantidade de partes.');
        setD({ ...d, presentes: d.presentes.map((x) => (x === p ? { ...x, livres: x.livres - partes } : x)), convite: { ...d.convite, promessas: [...d.convite.promessas, { id: `x${Date.now()}`, presenteId: p.id, presente: p.nome, partes, valor: p.valor * partes, mes: `${campos.mes}-01`, recebida: false }] } });
        return setAviso('Combinado. No convite de verdade, a promessa aparece no painel do casal.');
      }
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
    catch (x) { if (['mudou', 'acabou', 'prazo', 'lugar', 'escolha'].includes(x.codigo)) pedir(caminho).then(setD, () => {}); throw x; }
    if (recado) setAviso(recado);
    await carregar(true);
  };
  const daParaDar = d.casamento.data && d.hoje <= d.casamento.data;
  return (
    <main>
      {(exemplo || !d.casamento.publicado) && <p className="so-o-casal">{exemplo ? 'Convite de exemplo, com um casal inventado.' : 'Só vocês veem esta página. Ela ainda não está no ar.'}</p>}
      <Site dados={d} lugares={d.salao && d.convite && <Lugares d={d} agir={agir} avisar={setAviso} />} dar={daParaDar ? setPresente : undefined} presenca={d.convite && <Presenca d={d} agir={agir} desistir={(id) => agir(`/promessas/${id}/desistir`, {}, 'O presente voltou para a lista.')} />} />
      {presente && <Janela titulo={presente.nome} fechar={() => setPresente(null)}><Dar d={d} p={presente} enviarPresente={async (f) => { await agir(`/presentes/${presente.id}`, f, 'Combinado. A promessa já está no painel do casal.'); setPresente(null); }} /></Janela>}
      <p className="recado" role="status" data-visivel={aviso ? '' : undefined}>{aviso}</p>
    </main>
  );
}
