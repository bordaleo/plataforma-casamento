import { useState } from 'react';
import { reais } from '../../lib/contas.js';
import { contagem, ehComida, mesComAno, paraWhatsApp } from '../../lib/festa.js';
import { dia, emReais } from '../../lib/frases.js';
import PodemosFechar from '../PodemosFechar.jsx';
import { linkDoConvite, NovosConvites, recadoDoConvite } from './Convidados.jsx';
import { Apagar, Formulario, Janela } from './Janela.jsx';

const Dinheiro = ({ nome, titulo, valor, ...r }) => <label>{titulo}<span className="com-cifra">R$<input name={nome} inputMode="decimal" defaultValue={valor ? emReais(valor) : ''} {...r} /></span></label>;

function Item({ d, item, agir, jantar }) {
  const [tipo, setTipo] = useState(jantar || item?.porPessoa != null ? 'lista' : item?.unidades ? 'poucos' : 'fechado');
  const aosPoucos = tipo === 'poucos', pelaLista = tipo === 'lista', pessoas = contagem(d.convites);
  const travado = item?.parcelas.some((p) => p.pagoEm);
  const base = item ? `/orcamento/${item.id}` : '/orcamento';
  const [ano, mes, dd] = d.hoje.split('-').map(Number), ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const mesQueVem = new Date(Date.UTC(ano, mes, Math.min(dd, ultimo))).toISOString().slice(0, 10);
  return (
    <>
      <Formulario botao={item ? 'Salvar' : 'Pôr na festa'} enviar={(c) => agir(base, { ...c, ...(!aosPoucos && { unidades: '', nomes: item?.porPessoa == null ? item?.nomes.join('\n') ?? '' : '' }) })}>
        <label>O que é<input name="descricao" maxLength="120" defaultValue={item?.nome ?? (jantar ? 'Jantar' : undefined)} placeholder="Jantar, fotógrafa, vestido" required /></label>
        <label>Como é o preço<select value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="fechado">Um valor só</option><option value="lista">Por convidado da lista</option><option value="poucos">Por lugares ou horas</option></select></label>
        {pelaLista ? <><Dinheiro nome="porPessoa" titulo="Quanto por pessoa" valor={item?.porPessoa ?? (item?.unidades ? Math.round(item.previsto / item.unidades) : null)} placeholder="160" required /><p className="miudo">Hoje a lista tem {pessoas.total - pessoas.nao} {pessoas.total - pessoas.nao === 1 ? 'pessoa' : 'pessoas'} que podem ir. O total acompanha a lista e as respostas.</p></>
          : <Dinheiro key="previsto" nome="previsto" titulo="Quanto deve custar" valor={item?.previsto} placeholder="Um chute serve" />}
        <input type="hidden" name="categoria" value={item?.categoria ?? 'Festa'} /><input type="hidden" name="minimo" value={item?.minimo ?? 1} />
        {aosPoucos && <><label>Quantos lugares ou horas<input name="unidades" type="number" min="1" max="5000" defaultValue={item?.unidades ?? ''} required /></label>
          <label>Quem ganha lugar primeiro<textarea name="nomes" rows="5" defaultValue={item?.nomes.join('\n')} placeholder="Um nome por linha, na ordem de vocês" /><small>Quem passar do número de lugares fica na espera.</small></label></>}
        <label>Fornecedor<input name="fornecedor" maxLength="120" defaultValue={item?.fornecedor ?? ''} /></label>
        <label>Contato<input name="contato" maxLength="120" defaultValue={item?.contato ?? ''} /></label>
      </Formulario>
      {item && <section className="contrato-do-item">
        <h3>{item.contratado != null ? `Contrato de ${reais(item.contratado)}` : 'Já assinaram?'}</h3>
        {item.contratado != null && <ul className="contas">{item.parcelas.map((p) => <li key={p.id}><div><strong>{dia(p.vencimento)}</strong><span>{p.pagoEm ? `Paga em ${dia(p.pagoEm)}` : 'Em aberto'}</span></div><b>{reais(p.valor)}</b></li>)}</ul>}
        {travado ? <p>Uma parcela já foi paga, então o contrato não muda mais.</p> : <details key={item.contratado}><summary>{item.contratado != null ? 'Mudar o contrato' : 'Registrar o contrato'}</summary>
          <Formulario botao="Registrar" enviar={(c) => agir(`${base}/contrato`, c, true)}>
            <Dinheiro nome="valor" titulo="Valor total" valor={item.contratado ?? item.previsto} required /><Dinheiro nome="entrada" titulo="Entrada" placeholder="0" />
            <label>Parcelas<input name="parcelas" type="number" min="1" max="60" defaultValue="1" required /></label>
            <label>Primeiro pagamento<input name="primeira" type="date" defaultValue={mesQueVem} required /></label>
          </Formulario></details>}
        <Apagar pergunta="O item e as parcelas em aberto somem. Não dá para desfazer." agir={() => agir(`${base}/excluir`)}>Tirar da festa</Apagar>
      </section>}
    </>
  );
}

/** O casal diz qual item é o da comida: escolher por ele duplicaria o jantar ou trocaria o DJ. */
function Jantar({ d, agir }) {
  const [id, setId] = useState(d.itens.find(ehComida)?.id ?? '');
  return <><p>Qual item da festa é pago por pessoa?</p><div className="formulario"><label>Item<select value={id} onChange={(e) => setId(e.target.value)}><option value="">Ainda não está na festa</option>{d.itens.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}</select></label></div>
    <Item key={id} d={d} item={d.itens.find((i) => i.id === id)} agir={agir} jantar /></>;
}

function Convite({ d, c, agir }) {
  const lugar = d.convites.indexOf(c) + 1;
  /** Vai só o que mudou nesta janela, para não apagar uma resposta que chegou agora. */
  const mudancas = (x) => Object.fromEntries(Object.entries(x).filter(([k, v]) => { const p = c.pessoas.find((y) => k.slice(2) === y.id); return !p || k[0] === 'p' || v !== (k[0] === 'r' ? p.resposta : p.restricao ?? ''); }));
  const [copiou, setCopiou] = useState(false), link = d.evento.publicado && linkDoConvite(d.evento, c);
  return (
    <>
      <Formulario botao="Salvar" enviar={(x) => agir(`/convites/${c.id}`, mudancas(x))}>
        <label>Nome no convite<input name="nome" maxLength="80" defaultValue={c.nome} required /></label>
        {c.pessoas.map((p) => <fieldset key={p.id} className="gente"><legend>{p.nome}</legend><div className="lado-a-lado"><label>Nome<input name={`p_${p.id}`} maxLength="80" defaultValue={p.nome} /></label>
          <label>Resposta<select name={`r_${p.id}`} defaultValue={p.resposta}><option value="Pendente">Não respondeu</option><option value="Vai">Vai</option><option value="NaoVai">Não vai</option></select></label></div>
          <label>Não come<input name={`c_${p.id}`} maxLength="120" defaultValue={p.restricao ?? ''} placeholder="Opcional" /></label></fieldset>)}
        <label>Pôr mais alguém neste convite<textarea name="novas" rows="2" placeholder="Um nome por linha" /><small>Para tirar alguém, apaguem o nome da pessoa.</small></label>
      </Formulario>
      {c.recado && <section className="contrato-do-item"><h3>O recado</h3><p>{c.recado}</p></section>}
      <section className="contrato-do-item"><h3>{lugar}º na ordem de vocês</h3><Formulario botao="Mudar de lugar" enviar={(x) => agir(`/convites/${c.id}/mover`, x)}><label>Novo lugar na lista<input name="para" type="number" min="1" max={d.convites.length} defaultValue={lugar} required /></label></Formulario></section>
      <section className="contrato-do-item"><h3>O link deste convite</h3>
        {link ? <><input className="link" readOnly value={link} aria-label="Link do convite" onFocus={(e) => e.target.select()} /><p className="miudo">Quem tiver este link responde por este convite, sem senha.</p>
          <div className="apagar"><a className="botao" href={paraWhatsApp(recadoDoConvite(d.evento, c))} target="_blank" rel="noreferrer">Mandar no WhatsApp</a><button type="button" className="quieto" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopiou(true), () => {})}>{copiou ? 'Link copiado' : 'Copiar'}</button></div></> : <p>O link aparece aqui quando o site estiver no ar.</p>}
        <Apagar pergunta="As pessoas e as respostas deste convite somem. Não dá para desfazer." agir={() => agir(`/convites/${c.id}/excluir`)}>Tirar da lista</Apagar></section>
    </>
  );
}

function Presente({ p, ideia, agir }) {
  const base = p ?? ideia;
  return <><Formulario botao={p ? 'Salvar' : 'Pôr na lista'} enviar={(c) => agir(p ? `/presentes/${p.id}` : '/presentes', c)}>
    <label>O presente<input name="nome" maxLength="120" defaultValue={base?.nome} placeholder="Dois lugares no jantar" required /></label>
    <label>Uma frase sobre ele<input name="descricao" maxLength="200" defaultValue={base?.descricao ?? ''} placeholder="Opcional" /></label>
    <div className="lado-a-lado"><Dinheiro nome="valor" titulo="Valor" valor={base?.valor} required /><label>Quantas pessoas podem dar<input name="partes" type="number" min="1" max="500" defaultValue={base?.partes ?? 1} required /></label></div>
    <p className="miudo">Para dividir algo caro, ponham o valor de cada parte.</p></Formulario>
    {p && <Apagar pergunta="O presente some da lista dos convidados." agir={() => agir(`/presentes/${p.id}/excluir`)}>Tirar da lista</Apagar>}</>;
}

function Promessa({ x, quem, agir }) {
  return <><p>{quem} prometeu {reais(x.valor)} para {mesComAno(x.mes)}: {x.presente}.</p>{x.recado && <p>“{x.recado}”</p>}
    {x.recebidaEm ? <><p>Chegou em {dia(x.recebidaEm)} e já está na conta.</p><Apagar pergunta="O valor sai da conta e a promessa volta a ficar em aberto." confirma="Desfazer" agir={() => agir(`/promessas/${x.id}`, { recebido: 'nao' })}>Não chegou ainda</Apagar></>
      : <Apagar pergunta="O presente volta para a lista." agir={() => agir(`/promessas/${x.id}/excluir`)}>Apagar a promessa</Apagar>}</>;
}

function Ajustes({ d, agir, sair }) {
  const link = d.evento.convite && `${location.origin}/convite/${d.evento.convite}`;
  const [copiou, setCopiou] = useState(false);
  const [erro, setErro] = useState('');
  return (
    <>
      <Formulario botao="Salvar" enviar={(c) => agir('/ajustes', c)}>
        <label>Nome do casamento<input name="nome" maxLength="120" defaultValue={d.evento.nome} required /></label>
        <label>Data<input name="data" type="date" defaultValue={d.evento.data ?? ''} /></label>
        <Dinheiro nome="meta" titulo="Quanto querem juntar" valor={d.evento.meta} />
      </Formulario>
      <section className="contrato-do-item"><h3>A foto de vocês</h3>
        <label className="quieto escolher">{d.evento.foto ? 'Trocar a foto' : 'Escolher uma foto'}<input type="file" accept="image/jpeg,image/png,image/webp"
          onChange={(e) => { const foto = e.target.files[0]; setErro(''); if (foto) agir('/foto', { foto }).catch((x) => setErro(x.message)); }} /></label>
        {erro && <p className="erro" role="alert">{erro}</p>}</section>
      <section className="contrato-do-item"><h3>Quem cuida desta conta</h3><p>{d.evento.pessoas.join(' e ')}</p>
        {d.evento.pessoas.length < 2 && link && <><p>Mandem este link só para a outra pessoa do casal. Ele funciona uma vez.</p><input className="link" readOnly value={link} aria-label="Link do convite" onFocus={(e) => e.target.select()} />
          <div className="apagar"><button className="botao" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopiou(true), () => {})}>{copiou ? 'Link copiado' : 'Copiar o link'}</button>
            <button className="quieto" onClick={() => agir('/convite/novo', {}, true).catch(() => {})}>Trocar o link</button></div></>}
        <button className="quieto" onClick={sair}>Sair da conta</button></section>
    </>
  );
}

export default function Janelas({ qual, d, s, fechar, agir, sair }) {
  if (!qual) return null;
  const item = qual.id && d.itens.find((i) => i.id === qual.id), aporte = qual.id && d.aportes.find((a) => a.id === qual.id);
  if (qual.tipo === 'aporte') return (
    <Janela titulo="Quanto já guardaram" fechar={fechar}><p>O dinheiro continua no banco de vocês. Aqui fica só a anotação.</p><Formulario botao="Anotar" enviar={(c) => agir('/aportes', c)}>
      <Dinheiro nome="valor" titulo="Quanto" data-foco="" required placeholder={s.festa.proximo ? emReais(s.festa.proximo.falta) : ''} />
      <label>Quem guardou<input name="quem" maxLength="80" list="pessoas" defaultValue={d.evento.pessoas[0]} required /></label><datalist id="pessoas">{[...d.evento.pessoas, 'Os dois'].map((p) => <option key={p} value={p} />)}</datalist>
      <label>Quando<input name="data" type="date" max={d.hoje} defaultValue={d.hoje} required /></label><label>De onde veio<input name="nota" maxLength="200" placeholder="Opcional" /></label></Formulario></Janela>);
  if (qual.tipo === 'ver-aporte' && aporte) return <Janela titulo={reais(aporte.valor)} fechar={fechar}><p>{aporte.quem} guardou em {dia(aporte.data)}.{aporte.nota && ` ${aporte.nota}.`}</p><Apagar pergunta="O valor sai da conta. Não dá para desfazer." agir={() => agir(`/aportes/${aporte.id}/excluir`)}>Apagar este valor</Apagar></Janela>;
  if (qual.tipo === 'item') return <Janela key={qual.id} titulo={item?.nome ?? 'Pôr na festa'} fechar={fechar}><Item d={d} item={item} agir={agir} /></Janela>;
  if (qual.tipo === 'jantar') return <Janela titulo="O jantar pela lista" fechar={fechar}><Jantar d={d} agir={agir} /></Janela>;
  if (qual.tipo === 'convites') return <Janela titulo="Quem mais vem?" fechar={fechar}><NovosConvites agir={agir} /></Janela>;
  const convite = qual.tipo === 'convite' && d.convites.find((c) => c.id === qual.id), presente = qual.tipo === 'presente' && d.presentes.find((p) => p.id === qual.id);
  if (convite) return <Janela titulo={convite.nome} fechar={fechar}><Convite d={d} c={convite} agir={agir} /></Janela>;
  if (qual.tipo === 'presente') return <Janela titulo={presente ? presente.nome : 'Um presente'} fechar={fechar}><Presente p={presente} ideia={qual.ideia} agir={agir} /></Janela>;
  const promessa = qual.tipo === 'promessa' && d.presentes.flatMap((p) => p.promessas.map((x) => ({ ...x, presente: p.nome }))).find((x) => x.id === qual.id);
  if (promessa) return <Janela titulo={reais(promessa.valor)} fechar={fechar}><Promessa x={promessa} quem={d.convites.find((c) => c.id === promessa.conviteId)?.nome} agir={agir} /></Janela>;
  if (qual.tipo === 'fechar') return <Janela titulo="Podemos fechar?" larga fechar={fechar}><PodemosFechar noPainel outras={s.outras} base={{ guardado: s.caixa, porMes: s.ritmo || s.porMes, meses: s.mesesDeCaixa }} /></Janela>;
  if (qual.tipo === 'ajustes') return <Janela titulo="Ajustes" fechar={fechar}><Ajustes d={d} agir={agir} sair={sair} /></Janela>;
  return null;
}
