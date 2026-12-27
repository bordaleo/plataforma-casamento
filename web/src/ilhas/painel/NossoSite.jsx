import { Pt } from '../Marca.jsx';
import { useEffect, useRef, useState } from 'react';
import { enderecoSugerido } from '../../lib/festa.js';
import Site from '../casamento/Site.jsx';
import { Formulario } from './Janela.jsx';

// O que foi escrito e ainda não foi salvo sobrevive à troca de tela.
const porSalvar = {};

export default function NossoSite({ d, abrir, agir }) {
  const e = d.evento, sugestao = enderecoSugerido(e.nome);
  const [rascunho, setRascunho] = useState(porSalvar[e.id] ?? null);
  const v = { ...e, ...rascunho };
  useEffect(() => { if (!rascunho) return; const f = (x) => x.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [rascunho]);
  const [copiou, setCopiou] = useState(false);
  const caixa = useRef(null);
  const link = d.exemplo ? `${location.origin}/casamento` : `${location.origin}/c/${e.endereco}`;
  const mostra = { hoje: d.hoje, convite: null, casamento: v, presentes: d.presentes.map((p) => ({ ...p, livres: p.partes - p.promessas.reduce((s, x) => s + x.partes, 0) })) };
  const ler = () => { const f = Object.fromEntries(new FormData(caixa.current.querySelector('form'))); setRascunho(porSalvar[e.id] = { ...f, publicado: f.publicado === 'sim' }); };
  return (
    <>
      <header className="cabeca-da-tela"><h1>{e.publicado ? <>O site está no ar<Pt /></> : <>O convite é um site só de vocês<Pt /></>}</h1>
        {e.publicado ? <div className="botoes"><a className="botao" href={link} target="_blank" rel="noreferrer">Abrir o site</a><button className="quieto" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopiou(true), () => {})}>{copiou ? 'Link copiado' : 'Copiar o link geral'}</button><a className="quieto" href={d.exemplo ? '/casamento' : `/casamento?como=${e.id}`} target="_blank" rel="noreferrer">Ver como o convidado vê</a></div>
          : <><p>Preencham o que já souberem. O que ficar em branco não aparece.</p><div className="botoes"><a className="quieto" href={d.exemplo ? '/casamento' : `/casamento?como=${e.id}`} target="_blank" rel="noreferrer">Ver como o convidado vê</a></div></>}
        {e.publicado && <p>Este link é para divulgar. Para responder presença, cada convite tem um link próprio, na tela Convidados.</p>}</header>
      <div className="montar-site">
        <div ref={caixa} onInput={ler}>
          <Formulario botao="Salvar" enviar={async (c) => { await agir('/site', c); delete porSalvar[e.id]; setRascunho(null); }}>
            <label>Endereço do site<span className="com-prefixo">/c/<input name="endereco" maxLength="40" pattern="[a-zA-Z0-9][a-zA-Z0-9\-]{1,38}[a-zA-Z0-9]" title="Letras sem acento, números e traço, de 3 a 40" defaultValue={v.endereco ?? sugestao} required /></span></label>
            <label>Recado de vocês<textarea name="recado" rows="4" maxLength="1000" defaultValue={v.recado ?? ''} placeholder="Como se conheceram, por que esse lugar, o que esperam do dia" /></label>
            <div className="lado-a-lado"><label>Horário<input name="hora" type="time" defaultValue={v.hora ?? ''} /></label><label>Responder até<input name="confirmarAte" type="date" max={e.data ?? undefined} defaultValue={v.confirmarAte ?? ''} /></label></div>
            <label>Nome do lugar<input name="local" maxLength="120" defaultValue={v.local ?? ''} placeholder="Sítio Boa Hora" /></label>
            <label>Endereço do lugar<input name="enderecoDoLocal" maxLength="200" defaultValue={v.enderecoDoLocal ?? ''} placeholder="Rua, número, cidade" /></label>
            <label>Traje<input name="traje" maxLength="80" defaultValue={v.traje ?? ''} placeholder="Confortável para dançar" /></label>
            {e.pix ? <input type="hidden" name="comoPresentear" value={v.comoPresentear ?? ''} /> : <label>Como mandar o presente<textarea name="comoPresentear" rows="2" maxLength="300" defaultValue={v.comoPresentear ?? ''} placeholder="Chave Pix e nome de quem recebe" /><small>Só aparece para quem abre pelo link do próprio convite.</small></label>}
            {!e.pix && <p className="miudo">Com a chave Pix cadastrada, o convidado paga na hora. <button type="button" className="elo" onClick={() => abrir({ tipo: 'pix' })}>Pôr a chave</button></p>}
            <label className="marcar"><input type="checkbox" name="publicado" value="sim" defaultChecked={v.publicado} disabled={!e.data} /> Deixar o site no ar</label>
            {!e.data && <p className="miudo">Para pôr no ar, falta a data. <button type="button" className="elo" onClick={() => abrir({ tipo: 'ajustes' })}>Escolher a data</button></p>}
          </Formulario>
          <button className="quieto" onClick={() => abrir({ tipo: 'ajustes' })}>{e.foto ? 'Trocar a foto' : 'Pôr a foto de vocês'}</button>
        </div>
        <figure className="aparelho"><div tabIndex="0" role="region" aria-label="Prévia do site"><div inert><Site dados={mostra} /></div></div><figcaption>{rascunho ? 'Prévia. Ainda não salvo.' : 'Como fica no celular'}</figcaption></figure>
      </div>
    </>
  );
}
