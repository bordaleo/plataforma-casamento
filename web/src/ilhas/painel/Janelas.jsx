import { useState } from 'react';
import { reais } from '../../lib/contas.js';
import { dia, emReais } from '../../lib/frases.js';
import PodemosFechar from '../PodemosFechar.jsx';
import { Apagar, Formulario, Janela } from './Janela.jsx';

const Dinheiro = ({ nome, titulo, valor, ...r }) => <label>{titulo}<span className="com-cifra">R$<input name={nome} inputMode="decimal" defaultValue={valor ? emReais(valor) : ''} {...r} /></span></label>;

function Item({ d, item, agir }) {
  const [aosPoucos, setAosPoucos] = useState(!!item?.unidades);
  const travado = item?.parcelas.some((p) => p.pagoEm);
  const base = item ? `/orcamento/${item.id}` : '/orcamento';
  const [ano, mes, dd] = d.hoje.split('-').map(Number), ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const mesQueVem = new Date(Date.UTC(ano, mes, Math.min(dd, ultimo))).toISOString().slice(0, 10);
  return (
    <>
      <Formulario botao={item ? 'Salvar' : 'Pôr na festa'} enviar={(c) => agir(base, { ...c, ...(!aosPoucos && { unidades: '', nomes: item?.nomes.join('\n') ?? '' }) })}>
        <label>O que é<input name="descricao" maxLength="120" defaultValue={item?.nome} placeholder="Jantar, fotógrafa, vestido" required /></label>
        <Dinheiro nome="previsto" titulo="Quanto deve custar" valor={item?.previsto} placeholder="Um chute serve" />
        <input type="hidden" name="categoria" value={item?.categoria ?? 'Festa'} /><input type="hidden" name="minimo" value={item?.minimo ?? 1} />
        <label className="marcar"><input type="checkbox" checked={aosPoucos} onChange={(e) => setAosPoucos(e.target.checked)} /> Cresce aos poucos, como lugares no jantar</label>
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
  if (qual.tipo === 'fechar') return <Janela titulo="Podemos fechar?" larga fechar={fechar}><PodemosFechar noPainel outras={s.outras} base={{ guardado: s.caixa, porMes: s.ritmo || s.porMes, meses: s.mesesDeCaixa }} /></Janela>;
  if (qual.tipo === 'ajustes') return <Janela titulo="Ajustes" fechar={fechar}><Ajustes d={d} agir={agir} sair={sair} /></Janela>;
  return null;
}
