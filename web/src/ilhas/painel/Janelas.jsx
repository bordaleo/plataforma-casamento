import { useState } from 'react';
import { lerReais, reais, taxaDoMes } from '../../lib/contas.js';
import { contagem, ehComida, paraWhatsApp } from '../../lib/festa.js';
import { dia, emReais, foraDoContrato } from '../../lib/frases.js';
import { proposta } from './Festa.jsx';
import { Escolher, FichaDoFornecedor, itemDe, Opcoes, Reuniao } from './Fornecedores.jsx';
import { rendimento } from './Inicio.jsx';
import { linkDoConvite, NovosConvites, recadoDoConvite } from './Convidados.jsx';
import { Apagar, Formulario, Janela } from './Janela.jsx';
import { Catalogo, Pix, Presente, Promessa } from './JanelasDePresente.jsx';

const Dinheiro = ({ nome, titulo, valor, ...r }) => <label>{titulo}<span className="com-cifra">R$<input name={nome} inputMode="decimal" defaultValue={valor ? emReais(valor) : ''} {...r} /></span></label>;

const fechado = (item) => item?.contratado != null;
const Quantas = ({ valor }) => <label>Para quantas pessoas é o contrato?<input name="pessoas" type="number" inputMode="numeric" min="1" max="5000" defaultValue={valor || ''} required /><small>É o número que está no papel, e não o da lista.</small></label>;

function Item({ d, s, item, nome, agir, ir, jantar }) {
  const fora = item && s.foraDoContrato.find((i) => i.id === item.id);
  const [tipo, setTipo] = useState(jantar || item?.porPessoa != null ? 'lista' : item?.unidades ? 'poucos' : 'fechado');
  const aosPoucos = tipo === 'poucos', pelaLista = tipo === 'lista', pessoas = contagem(d.convites);
  const quantas = fechado(item) && item.porPessoa > 0 ? item.contratadas : null, hojeNaLista = pessoas.total - pessoas.nao;
  const travado = item?.parcelas.some((p) => p.pagoEm), assinado = fechado(item);
  const base = item ? `/orcamento/${item.id}` : '/orcamento', propostas = item ? d.fornecedores.filter((f) => f.itemId === item.id).length : 0, lugar = d.itens.indexOf(item) + 1;
  const [ano, mes, dd] = d.hoje.split('-').map(Number), ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const mesQueVem = new Date(Date.UTC(ano, mes, Math.min(dd, ultimo))).toISOString().slice(0, 10);
  return (
    <>
      <Formulario botao={item ? 'Salvar' : 'Pôr na festa'} enviar={(c) => agir(base, { ...c, ...(!aosPoucos && { unidades: '', nomes: item?.porPessoa == null ? item?.nomes.join('\n') ?? '' : '' }) })}>
        <label>O que é<input name="descricao" maxLength="120" defaultValue={item?.nome ?? nome ?? (jantar ? 'Jantar' : undefined)} placeholder="Jantar, fotógrafa, vestido" required /></label>
        {assinado ? <><p className="aviso">O contrato é de {reais(item.contratado)}. É esse valor que vale na conta, e ele não muda sozinho com a lista.{fora && ` ${foraDoContrato(fora)}`}</p>
          <input type="hidden" name="previsto" value={emReais(item.previsto)} />{pelaLista && (item.porPessoa ? <><input type="hidden" name="porPessoa" value={emReais(item.porPessoa)} /><input type="hidden" name="fixo" value={emReais(item.fixo ?? 0)} /></> : <Dinheiro nome="porPessoa" titulo="Quanto por pessoa" required />)}</> : <>
        <label>Como é o preço<select value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="fechado">Um valor só</option><option value="lista">Por convidado da lista</option><option value="poucos">Por lugares ou horas</option></select></label>
        {pelaLista ? <><Dinheiro nome="porPessoa" titulo="Quanto por pessoa" valor={item?.porPessoa ?? (item?.unidades ? Math.round(item.previsto / item.unidades) : null)} placeholder="160" required /><Dinheiro nome="fixo" titulo="Mais alguma taxa fixa" valor={item?.fixo} placeholder="0" /><p className="miudo">Hoje a lista tem {pessoas.total - pessoas.nao} {pessoas.total - pessoas.nao === 1 ? 'pessoa' : 'pessoas'} que podem ir. O total acompanha a lista e as respostas.</p></>
          : <Dinheiro key="previsto" nome="previsto" titulo="Quanto deve custar" valor={item?.previsto} placeholder="Um chute serve" />}</>}
        <input type="hidden" name="categoria" value={item?.categoria ?? 'Festa'} /><input type="hidden" name="minimo" value={item?.minimo ?? 1} />
        {aosPoucos && <><label>Quantos lugares ou horas<input name="unidades" type="number" min="1" max="5000" defaultValue={item?.unidades ?? ''} required /></label>
          <label>Quem ganha lugar primeiro<textarea name="nomes" rows="5" defaultValue={item?.nomes.join('\n')} placeholder="Um nome por linha, na ordem de vocês" /><small>Quem passar do número de lugares fica na espera.</small></label></>}
        <label>Fornecedor<input name="fornecedor" maxLength="120" defaultValue={item?.fornecedor ?? ''} /></label>
        <label>Contato<input name="contato" maxLength="120" defaultValue={item?.contato ?? ''} /></label>
      </Formulario>
      {item && d.itens.length > 1 && <section className="contrato-do-item"><h3>{lugar}º na ordem de vocês</h3><Formulario key={lugar} botao="Mudar de lugar" enviar={(x) => agir(`${base}/mover`, x, { manter: true, recado: `“${item.nome}” mudou de lugar.` })}><label>Novo lugar na festa<input name="para" type="number" min="1" max={d.itens.length} defaultValue={lugar} required /></label></Formulario></section>}
      {item && <section className="contrato-do-item">
        <h3>{item.contratado != null ? `Contrato de ${reais(item.contratado)}` : 'Já assinaram?'}</h3>
        {item.contratado != null && <ul className="contas">{item.parcelas.map((p) => <li key={p.id}><div><strong>{dia(p.vencimento)}</strong><span>{p.pagoEm ? `Paga em ${dia(p.pagoEm)}` : 'Em aberto'}</span></div><b>{reais(p.valor)}</b></li>)}</ul>}
        {assinado && item.porPessoa > 0 && (travado || !quantas) && <Formulario key={quantas} botao="Guardar o número" enviar={(c) => agir(`${base}/pessoas`, c, true)}><Quantas valor={quantas} /></Formulario>}
        {travado ? <><p>Uma parcela já foi paga, então o contrato não muda mais. Para mudar ou tirar da festa, desfaçam antes o pagamento.</p><button type="button" className="quieto" onClick={() => ir('pagar')}>Ver os pagamentos</button></> : <details key={item.contratado}><summary>{item.contratado != null ? 'Mudar o contrato' : 'Registrar o contrato'}</summary>
          <Formulario botao="Registrar" enviar={(c) => agir(`${base}/contrato`, c, true)}>
            <Dinheiro nome="valor" titulo="Valor total" valor={item.contratado ?? item.previsto} required /><Dinheiro nome="entrada" titulo="Entrada" placeholder="0" />
            {item.porPessoa > 0 && <Quantas valor={quantas ?? hojeNaLista} />}
            <label>Parcelas<input name="parcelas" type="number" min="1" max="60" defaultValue="1" required /></label>
            <label>Primeiro pagamento<input name="primeira" type="date" defaultValue={mesQueVem} required /></label>
          </Formulario></details>}
        {!travado && <Apagar pergunta={`O item e as parcelas em aberto somem${propostas ? `, com ${propostas === 1 ? 'o fornecedor anotado nele e as respostas' : `os ${propostas} fornecedores anotados nele e as respostas`}` : ''}. Não dá para desfazer.`} agir={() => agir(`${base}/excluir`)}>Tirar da festa</Apagar>}
      </section>}
    </>
  );
}

/** O casal diz qual item é o da comida: escolher por ele duplicaria o jantar ou trocaria o DJ. */
function Jantar({ d, s, agir, ir }) {
  const [id, setId] = useState(d.itens.find(ehComida)?.id ?? '');
  return <><p>Qual item da festa é pago por pessoa?</p><div className="formulario"><label>Item<select value={id} onChange={(e) => setId(e.target.value)}><option value="">Ainda não está na festa</option>{d.itens.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}</select></label></div>
    <Item key={id} d={d} s={s} item={d.itens.find((i) => i.id === id)} agir={agir} ir={ir} jantar /></>;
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

/** Quem guardou: um toque no nome. Outra pessoa também pode ter ajudado. */
function Quem({ d, eu }) {
  const nomes = [...new Set([...d.evento.pessoas, 'Os dois'])], [quem, setQuem] = useState(nomes.includes(eu) ? eu : nomes[0]);
  return <fieldset className="escolhas"><legend>Quem guardou</legend><div className="fichas">{[...nomes, 'Outra pessoa'].map((n) => <label key={n}><input type="radio" name={n === 'Outra pessoa' ? undefined : 'quem'} value={n} checked={quem === n} onChange={() => setQuem(n)} /><span>{n}</span></label>)}</div>
    {quem === 'Outra pessoa' && <label>Nome<input name="quem" maxLength="80" required autoFocus /></label>}</fieldset>;
}

/** O casal digita o saldo do banco. A diferença vira conta paga, rendimento, depósito esquecido ou dinheiro que saiu. */
function Saldo({ d, s, agir }) {
  const [texto, setTexto] = useState(''), [marcadas, setMarcadas] = useState(null), [todas, setTodas] = useState(false), saldo = lerReais(texto), mudou = saldo == null ? null : saldo - s.caixa;
  // Quem pagou pelo banco e veio conferir: a parcela entra como paga, em vez de o dinheiro sair duas vezes.
  // A parcela de valor igual vem primeiro: nada é marcado como pago sem aparecer na tela.
  const servem = mudou < 0 ? s.abertas.filter((p) => p.valor <= -mudou) : [], igual = servem.find((p) => p.valor === -mudou), cabem = igual ? [igual, ...servem.filter((p) => p !== igual)] : servem;
  const pagas = cabem.filter((p) => (marcadas ? marcadas.has(p.id) : p === igual)), resta = mudou < 0 ? mudou + pagas.reduce((t, p) => t + p.valor, 0) : mudou;
  const plausivel = mudou > 0 && s.rendePorMes > 0 && mudou <= s.rendePorMes * 4;
  const acertar = async (c) => {
    if (mudou < 0 && resta > 0) throw new Error('As parcelas marcadas somam mais do que a diferença. Desmarquem alguma.');
    for (const p of pagas) await agir(`/parcelas/${p.id}`, { pago: 'sim', voltar: '/painel' }, true);
    await agir('/saldo', { foi: 'Rendimento', quem: 'Os dois', ...(mudou === 0 && { igual: 'sim' }), ...c });
  };
  return <>{s.semOrigem ? <p>Vocês pagaram {reais(s.semOrigem)} a mais do que está anotado aqui. Digam quanto há no banco, e a conta se acerta.</p> : <p>Pela conta daqui, deve haver <strong>{reais(s.caixa)}</strong>{d.evento.ondeGuarda && ` em “${d.evento.ondeGuarda}”`}.</p>}
    <Formulario botao={mudou === 0 ? 'Está certo' : 'Acertar'} enviar={acertar}>
      <Dinheiro nome="saldo" titulo="Quanto aparece no banco agora?" data-foco="" required onChange={(e) => { setTexto(e.target.value); setMarcadas(null); }} />
      {mudou > 0 && <fieldset className="escolhas" key={plausivel ? 'rendeu' : 'mais'}><legend>São {reais(mudou)} a mais. De onde vieram?</legend><label className="marcar"><input type="radio" name="foi" value="Rendimento" defaultChecked={plausivel} required /> Rendeu</label><label className="marcar"><input type="radio" name="foi" value="Guardado" /> Guardamos e não anotamos</label></fieldset>}
      {mudou < 0 && <>{cabem.length > 0 && <fieldset className="escolhas"><legend>São {reais(-mudou)} a menos. Pagaram alguma destas?</legend>{(todas ? cabem : cabem.slice(0, 6)).map((p) => <label className="marcar" key={p.id}><input type="checkbox" checked={pagas.includes(p)} onChange={(e) => { const m = new Set(pagas.map((x) => x.id)); if (e.target.checked) m.add(p.id); else m.delete(p.id); setMarcadas(m); }} /> {p.item}, {reais(p.valor)}, {dia(p.vencimento)}</label>)}{cabem.length > 6 && !todas && <button type="button" className="elo" onClick={() => setTodas(true)}>Ver as outras {cabem.length - 6}</button>}</fieldset>}
        <p role="status">{resta > 0 ? 'As parcelas marcadas somam mais do que a diferença.' : resta < 0 ? `${pagas.length ? 'O resto' : 'A diferença'}, de ${reais(-resta)}, vai para a conta como dinheiro que saiu.` : 'A conta fecha certinho.'}</p><input type="hidden" name="foi" value={resta > 0 ? 'Rendimento' : 'Retirada'} /></>}
    </Formulario></>;
}

function Plano({ d, s, agir }) {
  const e = d.evento, [texto, setTexto] = useState(e.porMes ? emReais(e.porMes) : ''), [rende, setRende] = useState(e.rende), [porcento, setPorcento] = useState(e.porcentoDoCdi.toLocaleString('pt-BR'));
  const taxa = taxaDoMes({ rende, porcentoDoCdi: (lerReais(porcento) ?? 0) / 100 }, d.taxas);
  return <Formulario botao="Salvar" enviar={(c) => agir('/guardar', c)}>
    <label>Quanto combinaram guardar por mês<span className="com-cifra">R$<input name="porMes" inputMode="decimal" value={texto} onChange={(x) => setTexto(x.target.value)} placeholder="1.500" /></span></label>
    {s.mesesDeCaixa > 0 && (s.paraAFesta > 0 || s.porMes > 0) && <div className="fichas">{s.paraAFesta > 0 && <button type="button" onClick={() => setTexto(emReais(s.paraAFesta))}>{reais(s.paraAFesta)}{e.data ? '' : ' por 12 meses'} pagam {s.semPreco ? 'o que já tem preço' : 'a festa inteira'}</button>}
      {s.porMes > 0 && <button type="button" onClick={() => setTexto(emReais(Math.ceil(s.porMes / 1000) * 1000))}>{reais(Math.ceil(s.porMes / 1000) * 1000)} chegam na meta</button>}</div>}
    <label>Onde guardam<input name="onde" maxLength="60" defaultValue={e.ondeGuarda ?? ''} placeholder="Caixinha do banco" /></label>
    <label>Como rende<select name="rende" value={rende} onChange={(x) => setRende(x.target.value)}><option value="NaoInformado">Ainda não sabemos</option><option value="Cdi">Caixinha, cofrinho ou CDB</option><option value="Poupanca">Poupança</option><option value="NaoRende">Fica na conta, sem render</option></select></label>
    {rende === 'Cdi' && <label>Quanto do CDI o banco paga<span className="com-sufixo"><input name="porcento" inputMode="decimal" value={porcento} onChange={(x) => setPorcento(x.target.value)} required />%</span><small>Costuma aparecer na tela da caixinha, como “100% do CDI”.</small></label>}
    <p className="miudo" role="status">{taxa > 0 && s.caixa > 0 && `Com ${reais(s.caixa)}, rende ${rendimento(Math.floor(s.caixa * taxa))} por mês, já sem imposto. É estimativa.`}</p>
  </Formulario>;
}

export default function Janelas({ qual, abrir, d, s, eu, ir, fechar, agir, sair, avisar }) {
  if (!qual) return null;
  const item = qual.id && d.itens.find((i) => i.id === qual.id), aporte = qual.id && d.aportes.find((a) => a.id === qual.id);
  // Conferir o saldo de uma conta vazia é contar o que já tinham, e não rendimento.
  const vazia = qual.tipo === 'saldo' && !d.aportes.length;
  if (qual.tipo === 'aporte' || vazia) return (
    <Janela titulo="Guardar dinheiro" fechar={fechar}><Formulario botao="Anotar" enviar={(c) => agir('/aportes', c)}>
      <Dinheiro nome="valor" titulo="Quanto" data-foco="" required valor={qual.valor} placeholder={s.festa.proximo ? emReais(s.festa.proximo.falta) : ''} />
      <Quem d={d} eu={eu} />
      <label>Quando<input name="data" type="date" max={d.hoje} defaultValue={d.hoje} required /></label><label>De onde veio<input name="nota" maxLength="200" placeholder="Opcional" /></label>
      <label className="marcar"><input type="checkbox" name="tipo" value="Inicial" defaultChecked={qual.antes || vazia} /> Já tínhamos este valor antes</label><p className="miudo">O dinheiro continua no banco de vocês. Aqui fica só a anotação.</p></Formulario></Janela>);
  if (qual.tipo === 'sem-cadeira') return <Janela titulo="Não há cadeira livre" fechar={fechar}><p>Ponham mais uma mesa em “Arrumar as mesas” e tentem de novo.</p></Janela>;
  if (qual.tipo === 'regras') return <Janela titulo="Quem escolhe o lugar" fechar={fechar}><Formulario botao="Salvar" enviar={(c) => agir('/salao/regras', { escolher: c.escolher ?? 'nao', nomes: c.nomes ?? 'nao' })}>
    <label className="marcar"><input type="checkbox" name="escolher" value="sim" defaultChecked={d.evento.escolherLugar} /> Deixar cada convidado escolher a cadeira</label><p className="miudo">Só depois de confirmar, e só entre as cadeiras livres.</p>
    <label className="marcar"><input type="checkbox" name="nomes" value="sim" defaultChecked={d.evento.mostrarNomes} /> Mostrar aos convidados quem já sentou</label><p className="miudo">Aparece só o primeiro nome, e só de quem confirmou.</p></Formulario></Janela>;
  if (qual.tipo === 'saldo') return <Janela titulo="Conferir o saldo" fechar={fechar}><Saldo d={d} s={s} agir={agir} /></Janela>;
  if (qual.tipo === 'plano') return <Janela titulo="O combinado de vocês" fechar={fechar}><Plano d={d} s={s} agir={agir} /></Janela>;
  if (qual.tipo === 'ver-aporte' && aporte) return <Janela titulo={reais(aporte.valor)} fechar={fechar}><p>{{ Rendimento: 'Rendeu', Retirada: 'Saiu da conta', Inicial: 'Vocês já tinham' }[aporte.tipo] ?? `${aporte.quem} ${/ e |^Os dois$/.test(aporte.quem) ? 'guardaram' : 'guardou'}`} em {dia(aporte.data)}.{aporte.nota && ` ${aporte.nota}.`}</p>{aporte.presente ? <p>Veio da lista de presentes. Para corrigir, vão em Presentes.</p> : aporte.tipo !== 'Retirada' && <Formulario botao="Corrigir" enviar={(c) => agir('/aportes', { ...c, id: aporte.id, tipo: aporte.tipo ?? 'Guardado' }, { recado: 'Corrigido.' })}><Dinheiro nome="valor" titulo="Quanto" valor={aporte.valor} required /><label>Quem guardou<input name="quem" maxLength="80" defaultValue={aporte.quem} required /></label><label>Quando<input name="data" type="date" max={d.hoje} defaultValue={aporte.data} required /></label><label>De onde veio<input name="nota" maxLength="200" defaultValue={aporte.nota ?? ''} placeholder="Opcional" /></label></Formulario>}<Apagar pergunta="O valor sai da conta. Não dá para desfazer." agir={() => agir(`/aportes/${aporte.id}/excluir`)}>Apagar este valor</Apagar></Janela>;
  if (qual.tipo === 'item') return <Janela key={qual.id} titulo={item?.nome ?? 'Pôr na festa'} fechar={fechar}><Item d={d} s={s} item={item} nome={qual.nome} agir={agir} ir={ir} /></Janela>;
  if (qual.tipo === 'jantar') return <Janela titulo="O jantar pela lista" fechar={fechar}><Jantar d={d} s={s} agir={agir} ir={ir} /></Janela>;
  if (qual.tipo === 'convites') return <Janela titulo="Quem mais vem?" fechar={fechar}><NovosConvites agir={agir} /></Janela>;
  if (qual.tipo === 'opcoes' && item) return <Janela key={`opcoes ${qual.id}`} titulo={item.nome} larga={!!qual.comparar} fechar={fechar}><Opcoes d={d} item={item} comparar={qual.comparar} abrir={abrir} /></Janela>;
  const f = ['fornecedor', 'reuniao', 'escolher'].includes(qual.tipo) && d.fornecedores.find((x) => x.id === qual.id);
  if (qual.tipo === 'fornecedor') return <Janela key={`ficha ${qual.id}`} titulo={f ? f.nome : 'Um fornecedor'} fechar={fechar}><FichaDoFornecedor d={d} f={f || undefined} itemId={qual.item} agir={agir} abrir={abrir} /></Janela>;
  if (qual.tipo === 'reuniao' && f) return <Janela key={`reuniao ${qual.id}`} titulo={`Reunião com ${f.nome}`} larga fechar={fechar}><Reuniao d={d} f={f} agir={agir} abrir={abrir} avisar={avisar} /></Janela>;
  if (qual.tipo === 'escolher' && f) return <Janela key={`escolher ${qual.id}`} titulo={`${f.nome} para “${itemDe(d, f).nome}”`} fechar={fechar}><Escolher d={d} f={f} agir={agir} testar={(v) => { proposta.valor = v; ir('fechar'); }} /></Janela>;
  const convite = qual.tipo === 'convite' && d.convites.find((c) => c.id === qual.id), presente = qual.tipo === 'presente' && d.presentes.find((p) => p.id === qual.id);
  if (convite) return <Janela titulo={convite.nome} fechar={fechar}><Convite d={d} c={convite} agir={agir} /></Janela>;
  if (qual.tipo === 'presente') return <Janela titulo={presente ? presente.nome : 'Um presente'} fechar={fechar}><Presente d={d} p={presente || undefined} ideia={qual.ideia} agir={agir} /></Janela>;
  if (qual.tipo === 'catalogo') return <Janela titulo="Ideias de presente" larga fechar={fechar}><Catalogo d={d} s={s} ate={qual.ate} agir={agir} /></Janela>;
  if (qual.tipo === 'pix') return <Janela titulo="O Pix dos presentes" fechar={fechar}><Pix d={d} agir={agir} /></Janela>;
  const promessa = qual.tipo === 'promessa' && d.presentes.flatMap((p) => p.promessas.map((x) => ({ ...x, presente: p.nome }))).find((x) => x.id === qual.id);
  if (promessa) return <Janela titulo={reais(promessa.valor)} fechar={fechar}><Promessa x={promessa} quem={d.convites.find((c) => c.id === promessa.conviteId)?.nome} soltar={qual.soltar} agir={agir} /></Janela>;
  if (qual.tipo === 'ajustes') return <Janela titulo="Ajustes" fechar={fechar}><Ajustes d={d} agir={agir} sair={sair} /></Janela>;
  return null;
}
