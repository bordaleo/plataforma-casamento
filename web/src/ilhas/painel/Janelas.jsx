import { nomeDoPlano, temPlano } from '../../lib/planos.js';
import { useState } from 'react';
import { conferirSaldo, lerReais, pagaPeloBanco, reais, taxaDoMes } from '../../lib/contas.js';
import { avisoDeGrupos, contagem, ehComida, paraWhatsApp, umaPorLinha } from '../../lib/festa.js';
import { dia, emReais, foraDoContrato } from '../../lib/frases.js';
import { retratoDe, tituloDoPagamento } from '../../lib/pagamento.js';
import { conviteDe, oQueMudou, reenvio } from '../../lib/reenvio.js';
import { escolher, quemFaz } from '../../lib/fornecedores.js';
import { ajustesDe, mexer } from '../../lib/site.js';
import { proposta } from './Festa.jsx';
import { Escolher, FichaDoFornecedor, itemDe, Opcoes, Reuniao } from './Fornecedores.jsx';
import { rendimento } from './Inicio.jsx';
import { linkDoConvite, NovosConvites, recadoDoConvite } from './Convidados.jsx';
import { Apagar, Formulario, Janela, podeSair } from './Janela.jsx';
import { Parcelas, Quantas, RegistrarPagamento } from './Pagamento.jsx';
import { LinkDoBuffet, NomeDaVersao, NovaVersao, UsarVersao } from './JanelasDoSalao.jsx';
import { Catalogo, Pix, Presente, Promessa } from './JanelasDePresente.jsx';

const Dinheiro = ({ nome, titulo, valor, ...r }) => <label>{titulo}<span className="com-cifra">R$<input name={nome} inputMode="decimal" defaultValue={valor ? emReais(valor) : ''} {...r} /></span></label>;

const fechado = (item) => item?.contratado != null;

function Item({ d, s, item, nome, agir, ir, abrir, pagar, jantar }) {
  const fora = item && s.foraDoContrato.find((i) => i.id === item.id);
  const [versao] = useState(item?.versao);   // o item como estava quando a janela abriu
  const [tipo, setTipo] = useState(jantar || item?.porPessoa != null ? 'lista' : item?.unidades ? 'poucos' : 'fechado');
  const aosPoucos = tipo === 'poucos', pelaLista = tipo === 'lista', pessoas = contagem(d.convites);
  const quantas = fechado(item) && item.porPessoa > 0 ? item.contratadas : null;
  const travado = item?.parcelas.some((p) => p.pagoEm), assinado = fechado(item), quem = item && quemFaz(d, item), escolhido = quem?.escolhido;
  const base = item ? `/orcamento/${item.id}` : '/orcamento', propostas = item ? d.fornecedores.filter((f) => f.itemId === item.id).length : 0, lugar = d.itens.indexOf(item) + 1;
  const doPagamento = item && <section className="contrato-do-item primeira-parte">
    <h3>{assinado ? tituloDoPagamento(item, d.hoje) : 'Já fecharam?'}</h3>
    {assinado ? <Parcelas lista={item.parcelas} hoje={d.hoje} nome={item.nome} marcar={(p, n, sim) => pagar(p.id, sim, true)} /> : <p>Contem quanto foi, se foi no Pix ou em parcelas, e quando vence.</p>}
    {assinado && item.porPessoa > 0 && !quantas && <Formulario key={quantas} botao="Guardar o número" enviar={(c) => agir(`${base}/pessoas`, c, true)}><Quantas valor={quantas} /></Formulario>}
    <button type="button" className="botao" onClick={() => abrir({ tipo: 'pagamento', id: item.id })}>{assinado ? 'Mudar o pagamento' : 'Registrar pagamento'}</button></section>;
  return (
    <>
      {doPagamento}
      <Formulario botao={item ? 'Salvar' : 'Pôr na festa'} enviar={(c) => agir(base, { ...c, versao, ...(!aosPoucos && { unidades: '', nomes: item?.porPessoa == null ? item?.nomes.join('\n') ?? '' : '' }) })}>
        <label>O que é<input name="descricao" maxLength="120" defaultValue={item?.nome ?? nome ?? (jantar ? 'Jantar' : undefined)} placeholder="Jantar, fotógrafa, vestido" required /></label>
        {assinado ? <><p className="aviso">O contrato é de {reais(item.contratado)}. É esse valor que vale na conta, e ele não muda sozinho com a lista.{fora && ` ${foraDoContrato(fora)}`}</p>
          <input type="hidden" name="previsto" value={emReais(item.previsto)} />{pelaLista && (item.porPessoa ? <><input type="hidden" name="porPessoa" value={emReais(item.porPessoa)} /><input type="hidden" name="fixo" value={emReais(item.fixo ?? 0)} /></> : <Dinheiro nome="porPessoa" titulo="Quanto por pessoa" required />)}</> : <>
        <label>Como é o preço<select value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="fechado">Um valor só</option><option value="lista">Por convidado da lista</option><option value="poucos">Por lugares ou horas</option></select></label>
        {pelaLista ? <><Dinheiro nome="porPessoa" titulo="Quanto por pessoa" valor={item?.porPessoa ?? (item?.unidades ? Math.round(item.previsto / item.unidades) : null)} placeholder="160" required /><Dinheiro nome="fixo" titulo="Mais alguma taxa fixa" valor={item?.fixo} placeholder="0" /><p className="miudo">Hoje a lista tem {pessoas.total - pessoas.nao} {pessoas.total - pessoas.nao === 1 ? 'pessoa' : 'pessoas'} que podem ir. O total acompanha a lista e as respostas.</p></>
          : <Dinheiro key="previsto" nome="previsto" titulo="Quanto deve custar" valor={item?.previsto} placeholder="Um chute serve" />}</>}
        <input type="hidden" name="categoria" value={item?.categoria ?? 'Festa'} /><input type="hidden" name="minimo" value={item?.minimo ?? 1} />
        {aosPoucos && <><label>Quantos lugares ou horas<input name="unidades" type="number" min="1" max="5000" defaultValue={item?.unidades ?? ''} required /></label>
          <label>Quem ganha lugar primeiro<textarea name="nomes" rows="5" defaultValue={item?.nomes.join('\n')} placeholder="Um nome por linha, na ordem de vocês" /><small>Quem passar do número de lugares fica na espera.</small></label></>}
        {escolhido ? <div className="cada-uma"><p>Quem vai fazer: <strong>{escolhido.nome}</strong>, que vocês escolheram em Fornecedores.{quem.contato && ` Contato: ${quem.contato}.`}</p><button type="button" className="elo" onClick={() => abrir({ tipo: 'fornecedor', id: escolhido.id })}>Mudar os dados ou desfazer a escolha</button><input type="hidden" name="fornecedor" value={item.fornecedor ?? ''} /><input type="hidden" name="contato" value={item.contato ?? ''} /></div>
          : <><label>Fornecedor<input name="fornecedor" maxLength="120" defaultValue={item?.fornecedor ?? ''} /></label><label>Contato<input name="contato" maxLength="120" defaultValue={item?.contato ?? ''} /></label></>}
      </Formulario>
      {item && d.itens.length > 1 && <section className="contrato-do-item"><h3>{lugar}º na ordem de vocês</h3><Formulario botao="Mudar de lugar" enviar={(x) => agir(`${base}/mover`, x, { manter: true, recado: `“${item.nome}” mudou de lugar.` })}><label>Novo lugar na festa<input key={lugar} name="para" type="number" min="1" max={d.itens.length} defaultValue={lugar} required /></label></Formulario></section>}
      {item && <section className="contrato-do-item">
        {assinado && !travado && <Apagar pergunta="As parcelas somem, e ele volta a ser só um plano na festa." confirma="Desfazer" agir={() => agir(`${base}/contrato/excluir`, { antes: retratoDe(item) }, { manter: true, recado: `“${item.nome}” voltou a ficar em aberto.` })}>Ainda não fechamos este</Apagar>}
        {travado && <p className="miudo">Para tirar da festa, desfaçam antes as parcelas pagas.</p>}
        {!travado && <Apagar pergunta={`O item e as parcelas em aberto somem${propostas ? `, com ${propostas === 1 ? 'o fornecedor anotado nele e as respostas' : `os ${propostas} fornecedores anotados nele e as respostas`}` : ''}. Não dá para desfazer.`} agir={() => agir(`${base}/excluir`)}>Tirar da festa</Apagar>}
      </section>}
    </>
  );
}

/** O casal diz qual item é o da comida: escolher por ele duplicaria o jantar ou trocaria o DJ. */
function Jantar({ d, s, agir, ir, abrir, pagar }) {
  const [id, setId] = useState(d.itens.find(ehComida)?.id ?? '');
  return <><p>Qual item da festa é pago por pessoa?</p><div className="formulario"><label>Item<select value={id} onChange={(e) => podeSair() && setId(e.target.value)}><option value="">Ainda não está na festa</option>{d.itens.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}</select></label></div>
    <Item key={id} d={d} s={s} item={d.itens.find((i) => i.id === id)} agir={agir} ir={ir} abrir={abrir} pagar={pagar} jantar /></>;
}

function Convite({ d, c, agir }) {
  const lugar = d.convites.indexOf(c) + 1;
  // O convite como estava quando a janela abriu. Vai só o que mudou aqui, com o que aparecia antes: nada apaga uma resposta que chegou agora.
  // Quem entrou depois vale como entrou.
  const [abriu] = useState(c), [vistos] = useState(() => new Map(c.pessoas.map((p) => [p.id, p]))), [deNovo] = useState(reenvio), como = (p) => vistos.get(p.id) ?? (vistos.set(p.id, p), p);
  const era = conviteDe({ nome: abriu.nome, pessoas: c.pessoas.map(como) });
  const [novas, setNovas] = useState(''), grupos = avisoDeGrupos(novas);
  const [copiou, setCopiou] = useState(false), link = d.evento.publicado && linkDoConvite(d.evento, c);
  return (
    <>
      <Formulario botao="Salvar" enviar={(x) => deNovo(era, (base, foram) => oQueMudou(base, x, foram), (campos) => agir(`/convites/${c.id}`, { id: x.id, ...campos, novas: umaPorLinha(x.novas) }))}>
        <label>Nome no convite<input name="nome" maxLength="80" defaultValue={abriu.nome} required /></label>
        {c.pessoas.map(como).map((p) => <fieldset key={p.id} className="gente"><legend>{p.nome}</legend><div className="lado-a-lado"><label>Nome<input name={`p_${p.id}`} maxLength="80" defaultValue={p.nome} /></label>
          <label>Resposta<select name={`r_${p.id}`} defaultValue={p.resposta}><option value="Pendente">Não respondeu</option><option value="Vai">Vai</option><option value="NaoVai">Não vai</option></select></label></div>
          <label>Não come<input name={`c_${p.id}`} maxLength="120" defaultValue={p.restricao ?? ''} placeholder="Opcional" /></label></fieldset>)}
        <label>Pôr mais alguém neste convite<textarea name="novas" rows="2" value={novas} onChange={(e) => setNovas(e.target.value)} placeholder="Um nome por linha" /><small>Para tirar alguém, apaguem o nome da pessoa.</small></label>
        {grupos && <p className="miudo" role="status">{grupos} Se souberem os nomes, escrevam no lugar.</p>}
      </Formulario>
      {c.recado && <section className="contrato-do-item"><h3>O recado</h3><p>{c.recado}</p></section>}
      <section className="contrato-do-item"><h3>{lugar}º na ordem de vocês</h3><Formulario botao="Mudar de lugar" enviar={(x) => agir(`/convites/${c.id}/mover`, x, { manter: true, recado: `“${c.nome}” mudou de lugar.` })}><label>Novo lugar na lista<input key={lugar} name="para" type="number" min="1" max={d.convites.length} defaultValue={lugar} required /></label></Formulario></section>
      <section className="contrato-do-item"><h3>O link deste convite</h3>
        {link ? <><input className="link" readOnly value={link} aria-label="Link do convite" onFocus={(e) => e.target.select()} /><p className="miudo">Quem tiver este link responde por este convite, sem senha.</p>
          <div className="apagar"><a className="botao" href={paraWhatsApp(recadoDoConvite(d.evento, c))} target="_blank" rel="noreferrer">Mandar no WhatsApp</a><button type="button" className="quieto" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopiou(true), () => {})}>{copiou ? 'Link copiado' : 'Copiar'}</button></div>
          <Apagar pergunta="O link de agora para de funcionar na hora, e vocês mandam o novo a quem é deste convite. As respostas e os presentes continuam." confirma="Trocar o link" agir={async () => { await agir(`/convites/${c.id}/link`, { codigo: c.codigo }, { manter: true, recado: 'Link trocado. Mandem o novo.' }); setCopiou(false); }}>Trocar o link</Apagar></> : <p>O link aparece aqui quando o site estiver no ar.</p>}
        <Apagar pergunta="As pessoas e as respostas deste convite somem. Não dá para desfazer." agir={() => agir(`/convites/${c.id}/excluir`)}>Tirar da lista</Apagar></section>
    </>
  );
}

/** Quem entra nesta conta. O servidor diz quem esta pessoa pode tirar: só quem entrou depois dela, com a senha e um segundo toque. */
function Pessoas({ membros, agir, buffet }) {
  const [saindo, setSaindo] = useState(null), dona = membros.find((m) => m.criou), tira = membros.some((m) => m.podeTirar);
  return <><ul className="contas">{membros.map((m) => <li key={m.id}><div><strong>{m.nome}{m.eu && ', você'}</strong>{m.criou && <span>Criou a conta</span>}</div>{m.podeTirar && saindo !== m.id && <button type="button" className="quieto" onClick={() => setSaindo(m.id)} aria-label={`Tirar ${m.nome} da conta`}>Tirar da conta</button>}
      {saindo === m.id && <div className="tirar-pessoa"><p>{m.nome} perde o acesso na hora. Os avisos passam a ir só para quem fica. O que {m.nome} anotou continua aqui.{buffet && ' O link do buffet é desligado, porque essa pessoa pode ter guardado. Depois, criem outro em Mesas.'}</p>
        <Formulario botao={`Tirar ${m.nome} agora`} enviar={(c) => agir(`/pessoas/${m.id}/tirar`, { senha: c.senha }, { manter: true, recado: `${m.nome} saiu da conta.` })}><label>A sua senha<input name="senha" type="password" autoComplete="current-password" required autoFocus /></label></Formulario>
        <button type="button" className="quieto" onClick={() => setSaindo(null)}>Deixar como está</button></div>}</li>)}</ul>
    {!dona?.eu && <p className="miudo">{dona ? `Só ${dona.nome}, que criou a conta, pode tirar alguém daqui.` : 'Quem está na conta há mais tempo pode tirar quem entrou depois. Entre quem está desde o começo, um não tira o outro.'}</p>}
    <p className="miudo">Não conhecem alguém desta lista? {tira ? 'Tirem da conta. ' : dona && !dona.eu ? `Avisem ${dona.nome}. ` : ''}Trocar a senha só ajuda quando alguém descobriu a senha de um de vocês.</p></>;
}

function Ajustes({ d, agir, sair, ir }) {
  const link = d.evento.convite && `${location.origin}/convite/${d.evento.convite}`;
  const [copiou, setCopiou] = useState(false);
  const [erro, setErro] = useState(''), [erroDoLink, setErroDoLink] = useState('');
  const novoLink = () => { setErroDoLink(''); agir('/convite/novo', {}, true).catch((x) => setErroDoLink(x.message)); };
  // Vai só o campo mexido: os outros acompanham o que a outra pessoa mudou com esta janela aberta.
  const tem = ajustesDe(d.evento), [rascunho, setRascunho] = useState({}), v = { ...tem, ...rascunho }, campo = (nome) => ({ name: nome, value: v[nome], onChange: (x) => setRascunho(mexer(rascunho, tem, nome, x.target.value)) });
  return (
    <>
      <Formulario botao="Salvar" enviar={() => agir('/ajustes', rascunho)}>
        <label>Nome do casamento<input {...campo('nome')} maxLength="120" required /></label>
        <label>Data<input {...campo('data')} type="date" /></label>
        <label>Quanto querem juntar<span className="com-cifra">R$<input {...campo('meta')} inputMode="decimal" /></span></label>
      </Formulario>
      {d.planos?.ligados && <section className="contrato-do-item"><h3>O plano de vocês</h3><p>{nomeDoPlano[d.evento.plano]}</p><button type="button" className="quieto" onClick={() => ir('planos')}>Ver os planos</button></section>}
      <section className="contrato-do-item"><h3>A cara do painel</h3><p>Ponham aqui a cor e a letra de vocês.</p><button type="button" className="quieto" onClick={() => ir('aparencia')}>Mudar cores e letra</button></section>
      <section className="contrato-do-item"><h3>A foto de vocês</h3>
        <label className="quieto escolher">{d.evento.foto ? 'Trocar a foto' : 'Escolher uma foto'}<input type="file" accept="image/jpeg,image/png,image/webp"
          onChange={(e) => { const foto = e.target.files[0]; e.target.value = ''; setErro(''); if (foto) agir('/foto', { foto }, { manter: true, recado: 'Foto trocada.' }).catch((x) => setErro(x.message)); }} /></label>
        {erro && <p className="erro" role="alert">{erro}</p>}</section>
      <section className="contrato-do-item"><h3>Quem cuida desta conta</h3>{d.evento.membros?.length > 1 ? <Pessoas membros={d.evento.membros} agir={agir} buffet={!!d.buffet} /> : <p>{d.evento.pessoas.join(' e ')}</p>}
        {d.evento.pessoas.length < 2 && link && <><p>Mandem este link só para a outra pessoa do casal. Ele funciona uma vez.</p><input className="link" readOnly value={link} aria-label="Link do convite" onFocus={(e) => e.target.select()} />
          <div className="apagar"><button className="botao" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopiou(true), () => {})}>{copiou ? 'Link copiado' : 'Copiar o link'}</button>
            <button type="button" className="quieto" onClick={novoLink}>Trocar o link</button></div></>}
        {d.evento.pessoas.length < 2 && !link && <><p>Para chamar a outra pessoa do casal, criem um link. Os links antigos não valem mais.</p><button type="button" className="botao" onClick={novoLink}>Criar o link</button></>}
        {erroDoLink && <p className="erro" role="alert">{erroDoLink}</p>}
        <button className="quieto" onClick={sair}>Sair da conta</button></section>
      {!d.exemplo && <section className="contrato-do-item"><h3>Apagar a minha conta</h3><p>{d.evento.pessoas.length > 1 ? 'Vale só para você. O casamento continua com quem fica.' : 'Apaga também este casamento inteiro.'} Antes, a página mostra o que some.</p><a className="quieto" href="/apagar-conta" onClick={(e) => { if (!podeSair()) e.preventDefault(); }}>Ver o que some</a></section>}
    </>
  );
}

const porque = {
  fotos: (plano) => ['Mais fotos no convite', `Com o plano ${plano}, o convite ganha até 12 fotos de vocês além da capa, arrumadas sem cortar ninguém. A capa é de todos os planos.`, 'Ficar só com a capa'],
  visual: (plano) => [`Este convite é do plano ${plano}`, 'O visual continua aí na prévia, sem perder nada. Para o convidado ver assim, vocês sobem de plano.', 'Ficar com o visual de antes'],
  cara: (plano) => [`As cores do painel são do plano ${plano}`, 'O que vocês montaram continua aí. Para ficar assim de verdade, vocês sobem de plano.', 'Voltar às cores de antes'],
  versoes: (plano) => ['Mais de uma versão do salão', `No plano ${plano}, vocês montam uma versão para o caso de chover, outra com mais gente, e comparam. O convidado só vê a que vocês escolherem. O salão que já está aqui continua funcionando igual.`, 'Ficar com um salão só'],
  buffet: (plano) => ['Um link para o buffet', `No plano ${plano}, o buffet abre uma página com as mesas, os nomes e o que cada pessoa não come. Ela muda junto quando vocês mudam algo. Em qualquer plano, dá para imprimir a lista das mesas.`, 'Continuar com a lista impressa'],
  plaquinhas: (plano) => ['As plaquinhas da festa', `No plano ${plano}, as placas das mesas, os cartões de lugar e a lista da entrada saem prontos para imprimir, com a cara do convite de vocês. Em qualquer plano, dá para imprimir a lista simples das mesas.`, 'Só olhar por enquanto'],
  lugares: (plano) => [`Quem escolhe o lugar`, `No plano ${plano}, cada convidado abre o convite, acha a mesa dele no mapa e pode escolher a cadeira. Em qualquer plano, vocês montam o salão e marcam os lugares por aqui.`, 'Continuar marcando por aqui'],
};
/** O casal experimentou algo de outro plano. Diz o que é, e deixa seguir sem ele. */
function Subir({ motivo, plano, salvou, desistir, ir, fechar }) {
  const [titulo, texto, ficar] = porque[motivo](nomeDoPlano[plano]);
  return <Janela titulo={titulo} fechar={fechar}><p>{texto}</p>{salvou && <p>O resto do que vocês mudaram já foi salvo.</p>}
    <div className="botoes"><button type="button" className="botao" data-foco="" onClick={() => ir('planos')}>Ver os planos</button><button type="button" className="quieto" onClick={() => { desistir?.(); fechar(); }}>{ficar}</button></div></Janela>;
}

/** Quem guardou: um toque no nome. Outra pessoa também pode ter ajudado. */
function Quem({ d, eu }) {
  const nomes = [...new Set([...d.evento.pessoas, 'Os dois'])], [quem, setQuem] = useState(nomes.includes(eu) ? eu : nomes[0]);
  return <fieldset className="escolhas"><legend>Quem guardou</legend><div className="fichas">{[...nomes, 'Outra pessoa'].map((n) => <label key={n}><input type="radio" name={n === 'Outra pessoa' ? undefined : 'quem'} value={n} checked={quem === n} onChange={() => setQuem(n)} /><span>{n}</span></label>)}</div>
    {quem === 'Outra pessoa' && <label>Nome<input name="quem" maxLength="80" required autoFocus /></label>}</fieldset>;
}

/** O casal digita o saldo do banco. A diferença vira conta paga, rendimento, depósito esquecido ou dinheiro que saiu. */
function Saldo({ d, s, agir }) {
  // Quem pagou pelo banco e veio conferir: a parcela entra como paga, em vez de o dinheiro sair duas vezes.
  const [texto, setTexto] = useState(''), [marcadas, setMarcadas] = useState(null), [todas, setTodas] = useState(false), { mudou, cabem, pagas, resta } = conferirSaldo(s, lerReais(texto), marcadas);
  const plausivel = mudou > 0 && s.rendePorMes > 0 && mudou <= s.rendePorMes * 4;
  const acertar = async (c) => {
    if (mudou < 0 && resta > 0) throw new Error('As parcelas marcadas somam mais do que a diferença. Desmarquem alguma.');
    for (const p of pagas) await agir(`/parcelas/${p.id}`, pagaPeloBanco, true);
    // Vai junto o saldo que esta tela usou: se a outra pessoa mexeu no dinheiro agora, a diferença é outra e o casal vê antes de gravar.
    await agir('/saldo', { foi: 'Rendimento', quem: 'Os dois', ...(mudou === 0 && { igual: 'sim' }), ...c, daqui: s.caixa - pagas.reduce((t, p) => t + p.valor, 0) });
  };
  return <>{s.semOrigem ? <p>Vocês pagaram {reais(s.semOrigem)} a mais do que está anotado aqui. Digam quanto há no banco, e a conta se acerta.</p> : <p>Pela conta daqui, deve haver <strong>{reais(s.caixa)}</strong>{d.evento.ondeGuarda && ` em “${d.evento.ondeGuarda}”`}.</p>}
    <Formulario botao={mudou === 0 ? 'Está certo' : 'Acertar'} enviar={acertar}>
      <Dinheiro nome="saldo" titulo="Quanto aparece no banco agora?" data-foco="" required onChange={(e) => { setTexto(e.target.value); setMarcadas(null); }} />
      {mudou > 0 && <fieldset className="escolhas" key={plausivel ? 'rendeu' : 'mais'}><legend>São {reais(mudou)} a mais. De onde vieram?</legend><label className="marcar"><input type="radio" name="foi" value="Rendimento" defaultChecked={plausivel} required /> Rendeu</label><label className="marcar"><input type="radio" name="foi" value="Guardado" /> Guardamos e não anotamos</label></fieldset>}
      {mudou < 0 && <>{cabem.length > 0 && <fieldset className="escolhas"><legend>São {reais(-mudou)} a menos. Pagaram alguma destas?</legend>{(todas ? cabem : cabem.slice(0, 6)).map((p) => <label className="marcar" key={p.id}><input type="checkbox" checked={pagas.includes(p)} onChange={(e) => { const m = new Set(pagas.map((x) => x.id)); if (e.target.checked) m.add(p.id); else m.delete(p.id); setMarcadas(m); }} /> {p.item}, {reais(p.valor)}, {dia(p.vencimento)}</label>)}{cabem.length > 6 && !todas && <button type="button" className="elo" onClick={() => setTodas(true)}>Ver as outras {cabem.length - 6}</button>}</fieldset>}
        <p role="status">{resta > 0 ? 'As parcelas marcadas somam mais do que a diferença.' : resta < 0 ? `${pagas.length ? 'O resto' : 'A diferença'}, de ${reais(-resta)}, vai para a conta como dinheiro que saiu.` : 'A conta fecha certinho.'}</p><input type="hidden" name="foi" value={resta > 0 ? 'Rendimento' : 'Retirada'} /></>}
    </Formulario></>;
}

function Plano({ d, s, agir, sugerido }) {
  const e = d.evento, eram = e.porMes ? emReais(e.porMes) : '', [texto, setTexto] = useState(sugerido ? emReais(sugerido) : eram), [rende, setRende] = useState(e.rende), [porcento, setPorcento] = useState(e.porcentoDoCdi.toLocaleString('pt-BR')), [comoAbriu] = useState({ porMes: eram, onde: e.ondeGuarda ?? '', rende, porcento });
  // Vai só o que mudou aqui. O rendimento e a porcentagem andam juntos.
  const mudancas = (c) => ({ ...(c.porMes !== comoAbriu.porMes && { porMes: c.porMes }), ...(c.onde.trim() !== comoAbriu.onde && { onde: c.onde }), ...((rende !== comoAbriu.rende || porcento !== comoAbriu.porcento) && { rende, ...(rende === 'Cdi' && { porcento }) }) });
  const taxa = taxaDoMes({ rende, porcentoDoCdi: (lerReais(porcento) ?? 0) / 100 }, d.taxas);
  return <Formulario botao="Salvar" enviar={(c) => agir('/guardar', mudancas(c))} mudou={texto !== comoAbriu.porMes}>
    <label>Quanto combinaram guardar por mês<span className="com-cifra">R$<input name="porMes" inputMode="decimal" value={texto} onChange={(x) => setTexto(x.target.value)} placeholder="1.500" /></span></label>
    {s.mesesDeCaixa > 0 && (s.paraAFesta > 0 || s.porMes > 0) && <div className="fichas">{s.paraAFesta > 0 && <button type="button" onClick={() => setTexto(emReais(s.paraAFesta))}>{reais(s.paraAFesta)}{e.data ? '' : ' por 12 meses'} pagam {s.semPreco ? 'o que já tem preço' : 'a festa inteira'}</button>}
      {s.porMes > 0 && <button type="button" onClick={() => setTexto(emReais(Math.ceil(s.porMes / 1000) * 1000))}>{reais(Math.ceil(s.porMes / 1000) * 1000)} chegam na meta</button>}</div>}
    <label>Onde guardam<input name="onde" maxLength="60" defaultValue={comoAbriu.onde} placeholder="Caixinha do banco" /></label>
    <label>Como rende<select name="rende" value={rende} onChange={(x) => setRende(x.target.value)}><option value="NaoInformado">Ainda não sabemos</option><option value="Cdi">Caixinha, cofrinho ou CDB</option><option value="Poupanca">Poupança</option><option value="NaoRende">Fica na conta, sem render</option></select></label>
    {rende === 'Cdi' && <label>Quanto do CDI o banco paga<span className="com-sufixo"><input name="porcento" inputMode="decimal" value={porcento} onChange={(x) => setPorcento(x.target.value)} required />%</span><small>Costuma aparecer na tela da caixinha, como “100% do CDI”.</small></label>}
    <p className="miudo" role="status">{taxa > 0 && s.caixa > 0 && `Com ${reais(s.caixa)}, rende ${rendimento(Math.floor(s.caixa * taxa))} por mês, já sem imposto. É estimativa.`}</p>
  </Formulario>;
}

export default function Janelas({ qual, abrir: abrirOutra, d, s, eu, ir: irPara, fechar, agir, pagar, sair: sairDaConta, avisar }) {
  if (!qual) return null;
  // Uma janela que abre outra, ou leva a outra tela, também pergunta antes de perder o que não foi salvo.
  const abrir = (x) => podeSair() && abrirOutra(x), ir = (x) => podeSair() && irPara(x), sair = () => podeSair() && sairDaConta();
  const item = qual.id && d.itens.find((i) => i.id === qual.id), aporte = qual.id && d.aportes.find((a) => a.id === qual.id);
  // Conferir o saldo de uma conta vazia é contar o que já tinham, e não rendimento.
  const vazia = qual.tipo === 'saldo' && !d.aportes.length && !s.pagoDaqui;
  if (qual.tipo === 'aporte' || vazia) return (
    <Janela titulo="Guardar dinheiro" fechar={fechar}><Formulario botao="Anotar" enviar={(c) => agir('/aportes', c)}>
      <Dinheiro nome="valor" titulo="Quanto" data-foco="" required valor={qual.valor} placeholder={s.festa.proximo ? emReais(s.festa.proximo.falta) : ''} />
      <Quem d={d} eu={eu} />
      <label>Quando<input name="data" type="date" max={d.hoje} defaultValue={d.hoje} required /></label><label>De onde veio<input name="nota" maxLength="200" placeholder="Opcional" /></label>
      <label className="marcar"><input type="checkbox" name="tipo" value="Inicial" defaultChecked={qual.antes || vazia} /> Já tínhamos este valor antes</label><p className="miudo">O dinheiro continua no banco de vocês. Aqui fica só a anotação.</p></Formulario></Janela>);
  if (qual.tipo === 'sem-cadeira') return <Janela titulo="Não há cadeira livre" fechar={fechar}><p>Ponham mais uma mesa em “Arrumar o salão” e tentem de novo.</p></Janela>;
  const pede = { regras: 'lugares', buffet: 'buffet' }[qual.tipo];
  if (qual.tipo === 'subir' || (pede && !temPlano(d, 'FestaCompleta'))) return <Subir key="subir" {...(pede ? { motivo: pede, plano: 'FestaCompleta' } : qual)} ir={ir} fechar={fechar} />;
  if (qual.tipo === 'regras') return <Janela titulo="Quem escolhe o lugar" fechar={fechar}><Formulario botao="Salvar" enviar={(c) => agir('/salao/regras', { escolher: c.escolher ?? 'nao', nomes: c.nomes ?? 'nao' })}>
    <label className="marcar"><input type="checkbox" name="escolher" value="sim" defaultChecked={d.evento.escolherLugar} /> Deixar cada convidado escolher a cadeira</label><p className="miudo">Só depois de confirmar, e só entre as cadeiras livres.</p>
    <label className="marcar"><input type="checkbox" name="nomes" value="sim" defaultChecked={d.evento.mostrarNomes} /> Mostrar aos convidados quem já sentou</label><p className="miudo">Aparece só o primeiro nome, e só de quem confirmou.</p></Formulario></Janela>;
  if (qual.tipo === 'buffet') return <Janela titulo="O link do buffet" fechar={fechar}><LinkDoBuffet d={d} agir={agir} /></Janela>;
  const versao = qual.tipo.startsWith('versao') && d.versoes.find((v) => v.id === qual.id);
  if (qual.tipo === 'versao-nova') return <Janela titulo="Outra versão do salão" fechar={fechar}><NovaVersao d={d} agir={agir} abriu={qual.abriu} fechar={fechar} avisar={avisar} /></Janela>;
  if (qual.id && qual.tipo.startsWith('versao') && !versao) return <Janela titulo="Esta versão saiu daqui" fechar={fechar}><p>Quem cuida da conta com vocês apagou agora há pouco.</p></Janela>;
  if (qual.tipo === 'versao-usar') return <Janela titulo={`Usar “${versao.nome}”?`} fechar={fechar}><UsarVersao d={d} v={versao} agir={agir} fechar={fechar} avisar={avisar} usou={qual.usou} vai={qual.vai} /></Janela>;
  if (qual.tipo === 'versao-nome') return <Janela titulo={versao ? versao.nome : 'O salão que vale'} fechar={fechar}><NomeDaVersao key={versao ? versao.numero : 0} d={d} v={versao || undefined} agir={agir} apagou={qual.apagou} vai={qual.vai} /></Janela>;
  if (qual.tipo === 'saldo') return <Janela titulo="Conferir o saldo" fechar={fechar}><Saldo d={d} s={s} agir={agir} /></Janela>;
  if (qual.tipo === 'plano') return <Janela titulo="O combinado de vocês" fechar={fechar}><Plano d={d} s={s} agir={agir} sugerido={qual.porMes} /></Janela>;
  if (qual.tipo === 'ver-aporte' && aporte) return <Janela titulo={reais(aporte.valor)} fechar={fechar}><p>{{ Rendimento: 'Rendeu', Retirada: 'Saiu da conta', Inicial: 'Vocês já tinham' }[aporte.tipo] ?? `${aporte.quem} ${/ e |^Os dois$/.test(aporte.quem) ? 'guardaram' : 'guardou'}`} em {dia(aporte.data)}.{aporte.nota && ` ${aporte.nota}.`}</p>{aporte.presente ? <p>Veio da lista de presentes. Para corrigir, vão em Presentes.</p> : aporte.tipo !== 'Retirada' && <Formulario botao="Corrigir" enviar={(c) => agir('/aportes', { ...c, id: aporte.id, tipo: aporte.tipo ?? 'Guardado' }, { recado: 'Corrigido.' })}><Dinheiro nome="valor" titulo="Quanto" valor={aporte.valor} required /><label>Quem guardou<input name="quem" maxLength="80" defaultValue={aporte.quem} required /></label><label>Quando<input name="data" type="date" max={d.hoje} defaultValue={aporte.data} required /></label><label>De onde veio<input name="nota" maxLength="200" defaultValue={aporte.nota ?? ''} placeholder="Opcional" /></label></Formulario>}<Apagar pergunta="O valor sai da conta. Não dá para desfazer." agir={() => agir(`/aportes/${aporte.id}/excluir`)}>Apagar este valor</Apagar></Janela>;
  if (qual.tipo === 'item') return <Janela key={qual.id} titulo={item?.nome ?? 'Pôr na festa'} fechar={fechar}><Item d={d} s={s} item={item} nome={qual.nome} agir={agir} ir={ir} abrir={abrir} pagar={pagar} /></Janela>;
  // Quem chega de uma proposta já vê o item como ele fica com ela: o preço por pessoa novo pergunta para quantos é o contrato.
  const dela = qual.tipo === 'pagamento' && qual.proposta && item && item.contratado == null && d.fornecedores.find((x) => x.id === qual.proposta.fornecedor), com = dela ? escolher(d, dela) : d;
  if (qual.tipo === 'pagamento') return <Janela key={`pagamento ${qual.id ?? ''}`} titulo={item ? `${item.contratado == null ? 'Fechamos' : 'Pagamento'}: ${item.nome}` : 'Registrar pagamento'} fechar={fechar}><RegistrarPagamento d={com} s={s} item={(dela ? com.itens.find((x) => x.id === item.id) : item) || undefined} nome={qual.nome} plano={qual.plano} proposta={qual.proposta} registrou={qual.registrou} agir={agir} pagar={pagar} /></Janela>;
  if (qual.tipo === 'jantar') return <Janela titulo="O jantar pela lista" fechar={fechar}><Jantar d={d} s={s} agir={agir} ir={ir} abrir={abrir} pagar={pagar} /></Janela>;
  if (qual.tipo === 'convites') return <Janela titulo="Quem mais vem?" fechar={fechar}><NovosConvites agir={agir} /></Janela>;
  if (qual.tipo === 'opcoes' && item) return <Janela key={`opcoes ${qual.id}`} titulo={item.nome} larga={!!qual.comparar} fechar={fechar}><Opcoes d={d} item={item} comparar={qual.comparar} abrir={abrir} /></Janela>;
  const f = ['fornecedor', 'reuniao', 'escolher'].includes(qual.tipo) && d.fornecedores.find((x) => x.id === qual.id);
  if (qual.tipo === 'fornecedor') return <Janela key={`ficha ${qual.id}`} titulo={f ? f.nome : 'Um fornecedor'} fechar={fechar}><FichaDoFornecedor d={d} f={f || undefined} itemId={qual.item} agir={agir} abrir={abrir} /></Janela>;
  if (qual.tipo === 'reuniao' && f) return <Janela key={`reuniao ${qual.id}`} titulo={`Reunião com ${f.nome}`} larga fechar={fechar}><Reuniao d={d} f={f} agir={agir} abrir={abrir} avisar={avisar} /></Janela>;
  if (qual.tipo === 'escolher' && f) return <Janela key={`escolher ${qual.id}`} titulo={`${f.nome} para “${itemDe(d, f).nome}”`} fechar={fechar}><Escolher d={d} f={f} agir={agir} testar={() => { proposta.fornecedor = f.id; ir('fechar'); }} /></Janela>;
  const convite = qual.tipo === 'convite' && d.convites.find((c) => c.id === qual.id), presente = qual.tipo === 'presente' && d.presentes.find((p) => p.id === qual.id);
  if (convite) return <Janela titulo={convite.nome} fechar={fechar}><Convite d={d} c={convite} agir={agir} /></Janela>;
  if (qual.tipo === 'presente') return <Janela titulo={presente ? presente.nome : 'Um presente'} fechar={fechar}><Presente d={d} p={presente || undefined} ideia={qual.ideia} agir={agir} /></Janela>;
  if (qual.tipo === 'catalogo') return <Janela titulo="Ideias de presente" larga fechar={fechar}><Catalogo d={d} s={s} ate={qual.ate} agir={agir} /></Janela>;
  if (qual.tipo === 'pix') return <Janela titulo="O Pix dos presentes" fechar={fechar}><Pix d={d} agir={agir} /></Janela>;
  const promessa = qual.tipo === 'promessa' && d.presentes.flatMap((p) => p.promessas.map((x) => ({ ...x, presente: p.nome }))).find((x) => x.id === qual.id);
  if (promessa) return <Janela titulo={reais(promessa.valor)} fechar={fechar}><Promessa x={promessa} quem={d.convites.find((c) => c.id === promessa.conviteId)?.nome} soltar={qual.soltar} agir={agir} /></Janela>;
  if (qual.tipo === 'ajustes') return <Janela titulo="Ajustes" fechar={fechar}><Ajustes d={d} agir={agir} sair={sair} ir={ir} /></Janela>;
  return null;
}
