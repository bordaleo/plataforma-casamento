import { useEffect, useRef, useState } from 'react';
import { maximoDeFotos } from '../../lib/album.js';
import { semPrefixo } from '../../lib/festa.js';
import { reduzir } from '../../lib/foto.js';
import { temPlano } from '../../lib/planos.js';
import { Apagar } from './Janela.jsx';

/** As fotos do convite: a capa e até doze a mais. Podem vir várias de uma vez; vão uma a uma, e a que falha espera um novo toque. */
export default function Album({ d, abrir, agir, avisar }) {
  const e = d.evento, l = d.album, pode = temPlano(d, 'Cerimonia'), cabem = maximoDeFotos - l.length;
  const [indo, setIndo] = useState(null), [erro, setErro] = useState(''), [faltou, setFaltou] = useState([]), [aberta, setAberta] = useState(null), escolher = useRef(null), naTela = useRef(true), ref = useRef(null);
  useEffect(() => { naTela.current = true; return () => { naTela.current = false; }; }, []);
  // O envio continua em outra tela do painel, e o aviso de não fechar a página vai com ele.
  const enviarTodas = async (fila) => { const segura = (x) => x.preventDefault(); addEventListener('beforeunload', segura); try { await enviarFila(fila); } finally { removeEventListener('beforeunload', segura); } };
  const enviarFila = async (fila) => {
    setErro(''); setFaltou([]); setAberta(null);
    const naoAbriram = []; let entraram = 0, parou = null, resto = [];
    for (const [n, x] of fila.entries()) {
      setIndo({ n: n + 1, de: fila.length });
      let foto; try { foto = await reduzir(x.arquivo, 1600); } catch { naoAbriram.push(x.arquivo.name); continue; }
      try { await agir('/album', { id: x.id, proporcao: foto.proporcao, ...(d.exemplo ? { previa: foto.previa } : { foto: foto.arquivo }) }, { manter: true, recado: '' }); entraram++; }
      catch (y) { parou = y; resto = fila.slice(n); break; }   // sem rede, as outras também não iriam
    }
    const partes = [parou && `${resto.length === 1 ? 'Uma foto não entrou' : `${resto.length} fotos não entraram`}. ${parou.message}`, naoAbriram.length && `${naoAbriram.length === 1 ? 'Um arquivo não abriu' : `${naoAbriram.length} arquivos não abriram`}. Usem JPG, PNG ou WebP.`].filter(Boolean).join(' ');
    if (!naTela.current) return avisar(partes ? `Convite de ${semPrefixo(e.nome)}: ${partes}` : `As fotos entraram no convite de ${semPrefixo(e.nome)}.`);
    setIndo(null); setErro(partes); setFaltou(['muitasfotos', 'plano', 'foto', 'sumiu'].includes(parou?.codigo) ? [] : resto);
    if (entraram) avisar(entraram === 1 ? 'A foto entrou no convite.' : `${entraram} fotos entraram no convite.`);
  };
  const vieram = (arquivos) => {
    const todas = [...arquivos].map((arquivo) => ({ arquivo, id: crypto.randomUUID() })); if (!todas.length) return;
    if (todas.length > cabem) return setErro(`Vocês escolheram ${todas.length}, e só ${cabem === 1 ? 'cabe' : 'cabem'} ${l.length ? 'mais ' : ''}${cabem}. Escolham de novo, com até ${cabem}.`);
    enviarTodas(todas);
  };
  const mexer = (caminho, campos, recado) => { if (!faltou.length) setErro(''); return agir(caminho, campos, { manter: true, recado }); }, mover = (para) => mexer(`/album/${aberta}/mover`, { para }, '').catch((x) => setErro(x.message));
  const tirar = async (n) => { await mexer(`/album/${aberta}/excluir`, {}, 'A foto foi apagada.'); setAberta(null); requestAnimationFrame(() => { const b = ref.current?.querySelectorAll('li button') ?? []; (b[Math.min(n, b.length - 1)] ?? ref.current?.querySelector('.album-mais > :is(.quieto, .botao)'))?.focus(); }); };
  const pedir = () => (pode ? escolher.current.click() : abrir({ tipo: 'subir', motivo: 'fotos', plano: 'Cerimonia' }));
  return (
    <section className="album" ref={ref} aria-labelledby="as-fotos">
      <h2 id="as-fotos">As fotos</h2>
      <div className="album-capa">{e.foto && <img src={e.foto} alt="" />}<div><strong>A capa</strong><p>{e.foto ? 'É a primeira coisa que o convidado vê.' : 'Sem uma foto de vocês, o convite abre com a de uma mesa posta.'}</p><button type="button" className="quieto" onClick={() => abrir({ tipo: 'ajustes' })}>{e.foto ? 'Trocar a foto da capa' : 'Pôr a foto de vocês'}</button></div></div>
      <div className="album-mais"><strong>Mais fotos</strong><p>{!pode && l.length ? 'Guardadas aqui. Para voltarem ao convite, elas pedem o plano Cerimônia ou o Festa Completa.' : l.length ? 'Aparecem no meio do convite, sem corte. Toquem em uma para mudar de lugar ou tirar.' : `Até ${maximoDeFotos}, no meio do convite. A gente arruma do tamanho certo, sem cortar ninguém.`}</p>
        {l.length > 0 && <ul>{l.map((f, n) => <li key={f.id}><button type="button" aria-expanded={aberta === f.id} aria-label={`Foto ${n + 1} de ${l.length}`} onClick={() => setAberta(aberta === f.id ? null : f.id)}><img src={f.foto} alt="" loading="lazy" /></button></li>)}</ul>}
        {l.some((f) => f.id === aberta) && (() => { const n = l.findIndex((f) => f.id === aberta); return <div className="album-acoes" role="group" aria-label={`Foto ${n + 1}`}>
          <button type="button" className="quieto" aria-disabled={!n} onClick={() => n && mover(n)}>Mais para o começo</button><button type="button" className="quieto" aria-disabled={n === l.length - 1} onClick={() => n < l.length - 1 && mover(n + 2)}>Mais para o fim</button>
          <Apagar key={aberta} pergunta="A foto sai do convite e daqui. Para voltar, vocês mandam de novo." confirma="Apagar a foto" agir={() => tirar(n)}>Apagar esta foto</Apagar></div>; })()}
        <input ref={escolher} type="file" hidden multiple accept="image/jpeg,image/png,image/webp" aria-label="Escolher fotos" onChange={(x) => { vieram(x.target.files); x.target.value = ''; }} />
        {erro && <p className="erro" role="alert">{erro}</p>}
        {faltou.length > 0 ? <button type="button" className="botao" onClick={() => enviarTodas(faltou)}>Tentar de novo</button>
          : cabem > 0 ? <button type="button" className="quieto" aria-disabled={!!indo} onClick={() => !indo && pedir()}>{indo ? `Enviando ${indo.n} de ${indo.de}` : l.length ? 'Pôr mais fotos' : 'Escolher as fotos'}</button> : <p className="miudo">As {maximoDeFotos} estão aqui. Para pôr outra, tirem uma.</p>}
      </div>
    </section>
  );
}
