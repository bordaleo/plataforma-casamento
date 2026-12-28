import { useMemo, useRef, useState } from 'react';
import { catalogo, outrasFotos } from '../../lib/catalogo.js';
import { enviar } from '../../lib/api.js';
import { lerReais, reais } from '../../lib/contas.js';
import { mesComAno } from '../../lib/festa.js';
import { dia, juntar } from '../../lib/frases.js';
import { LIVRE, campos, comoPresente, comparar, daFesta, dadas, divisaoBoa, doCatalogo, fotoDe, gostos, mesmoProduto, montarLista, paraALista, paraEnviar, parecidoCom, parteDe } from '../../lib/presentes.js';
import { paraWhatsApp } from '../../lib/festa.js';
import { Apagar, Formulario } from './Janela.jsx';

/** Diminui a foto antes de enviar: a do celular tem vários megas, e a tela usa 1000 pontos. */
async function reduzir(arquivo) {
  const im = await createImageBitmap(arquivo), escala = Math.min(1, 1000 / Math.max(im.width, im.height)), tela = document.createElement('canvas');
  [tela.width, tela.height] = [Math.round(im.width * escala), Math.round(im.height * escala)];
  const pincel = tela.getContext('2d'); pincel.fillStyle = '#fff'; pincel.fillRect(0, 0, tela.width, tela.height); pincel.drawImage(im, 0, 0, tela.width, tela.height);
  const blob = await new Promise((ok) => tela.toBlob(ok, 'image/jpeg', .85));
  return { arquivo: new File([blob], 'presente.jpg', { type: 'image/jpeg' }), previa: tela.toDataURL('image/jpeg', .85) };
}

function Fotos({ foto, escolher, fechar }) {
  const [erro, setErro] = useState('');
  return (
    <div className="galeria"><header><h3>Escolham a foto</h3><button type="button" className="quieto" onClick={fechar}>Pronto</button></header>
      <label className="quieto escolher">Usar uma foto de vocês<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files[0]; setErro(''); if (f) reduzir(f).then(({ arquivo, previa }) => { escolher(previa, arquivo); fechar(); }, () => setErro('Esta foto não abriu. Usem JPG, PNG ou WebP.')); }} /></label>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="miniaturas">{[...catalogo, ...outrasFotos.map((id) => ({ id, nome: { 'festa-mesa': 'Mesa da festa', 'festa-pista': 'Pista', 'festa-foto': 'Fotógrafa', 'festa-bolo': 'Bolo', 'casa-chaves': 'Chaves', cachorro: 'Cachorro' }[id] }))].map((c) => <button key={c.id} type="button" aria-label={c.nome} aria-pressed={foto === fotoDe(c.id)} onClick={() => { escolher(fotoDe(c.id), null); fechar(); }}><img src={fotoDe(c.id)} alt="" loading="lazy" /></button>)}</div></div>
  );
}

/** A foto da loja vem em texto, dentro da resposta: vira arquivo e passa pelo mesmo caminho da foto do celular. */
function arquivoDaLoja({ tipo, dados }) { return new File([Uint8Array.from(atob(dados), (c) => c.charCodeAt(0))], 'loja', { type: tipo }); }

/** Colar o link da loja preenche nome, foto e preço. O casal confere antes de salvar. */
function DaLoja({ d, trouxe, guardar }) {
  const [link, setLink] = useState(''), [indo, setIndo] = useState(false), [diz, setDiz] = useState(null);
  const buscar = async () => {
    if (!link.trim() || indo) return;
    const inteiro = 'https://' + link.trim().replace(/^https?:\/\//i, '');   // "www.loja..." também vale
    setLink(inteiro); setIndo(true); setDiz(null);
    try {
      if (d.exemplo) throw new Error('No exemplo não dá para visitar lojas. Na conta de vocês, funciona.');
      const x = await enviar(`/e/${d.evento.id}/presentes/link`, { link: inteiro });
      const foto = x.foto && await reduzir(arquivoDaLoja(x.foto)).catch(() => null);
      trouxe({ ...x, foto, link: inteiro });
      const faltou = [!x.nome && 'o nome', !x.preco && 'o preço', !foto && 'a foto'].filter(Boolean);
      setDiz({ bom: true, texto: faltou.length ? `Achamos. Só faltou ${juntar(faltou)}: ponham aqui embaixo.` : 'Achamos nome, foto e preço. Confiram antes de salvar.' });
    } catch (x) { if (x.codigo === 'lojafechada') guardar(inteiro); setDiz({ texto: x.message }); }
    setIndo(false);
  };
  return <div className="da-loja"><label>Já acharam em uma loja? Colem o link<span className="link-e-botao"><input type="text" inputMode="url" name="loja" value={link} placeholder="https://" autoComplete="off" onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); buscar(); } }} /><button type="button" className="quieto" disabled={indo || !link.trim()} onClick={buscar}>{indo ? 'Buscando' : 'Buscar'}</button></span></label><p role="status" className={diz && !diz.bom ? 'erro' : 'miudo'}>{diz?.texto}</p></div>;
}

/** Um presente. Enquanto o casal escreve o nome, a foto, o preço de loja e a divisão já vêm sugeridos. */
export function Presente({ d, p, ideia, agir }) {
  const base = p ?? ideia, [nome, setNome] = useState(base?.nome ?? ''), [total, setTotal] = useState(base ? paraEnviar(base.valorLivre ? base.valor : base.valor * base.partes) : ''), [partes, setPartes] = useState(base?.valorLivre ? 1 : base?.partes ?? 1), [livre, setLivre] = useState(!!base?.valorLivre), [link, setLink] = useState(base?.link ?? '');
  const [foto, setFoto] = useState(base?.foto ?? null), [arquivo, setArquivo] = useState(null), [mexeuNaFoto, setMexeuNaFoto] = useState(!!base?.foto), [vendoFotos, setVendoFotos] = useState(false);
  const emTexto = (l) => ({ de: l ? paraEnviar(l.de) : '', ate: l ? paraEnviar(l.ate) : '', vistoEm: l?.vistoEm ?? null });
  const [precos, setPrecos] = useState(emTexto(base?.loja)), [mexeuNaLoja, setMexeuNaLoja] = useState(!!base), [compara, setCompara] = useState(!!base?.loja || !base);
  const inteiro = lerReais(total) ?? 0, n = livre ? 1 : Math.max(1, Math.floor(Number(partes) || 1)), valor = inteiro ? parteDe(inteiro, n) : 0, achado = useMemo(() => parecidoCom(nome), [nome]);
  // Um campo vazio copia o outro; os dois vazios são "sem comparação".
  const de = lerReais(precos.de) || lerReais(precos.ate), ate = lerReais(precos.ate) || de;
  const loja = de ? { de: Math.min(de, ate), ate: Math.max(de, ate), vistoEm: precos.vistoEm ?? d.hoje } : null;
  const escrever = (t) => {
    setNome(t); const c = parecidoCom(t), s = c && comoPresente(c);
    if (!mexeuNaFoto) setFoto(s?.foto ?? null);
    if (!mexeuNaLoja) setPrecos(emTexto(mesmoProduto(t, c) ? s.loja : null));
  };
  // O que veio de um link sai quando entra outro: preço e foto de um produto nunca ficam no nome do seguinte.
  const doLink = useRef({}), antes = useRef(null);
  const daLoja = (x) => {
    const preco = x.preco ? paraEnviar(x.preco) : '';
    if (x.nome) setNome(x.nome);
    if (x.foto) { setFoto(x.foto.previa); setArquivo(x.foto.arquivo); setMexeuNaFoto(true); }
    else if (!mexeuNaFoto || foto === doLink.current.foto) { setFoto(null); setArquivo(null); }
    setPrecos({ de: preco, ate: preco, vistoEm: preco ? d.hoje : null });
    if (preco) { setTotal(preco); setCompara(true); setPartes(divisaoBoa(x.preco)); }
    else if (total && total === doLink.current.preco) { setTotal(''); setPartes(1); }
    doLink.current = { preco, foto: x.foto?.previa };
    setMexeuNaLoja(true); setLivre(false); setLink(x.link);
  };
  const quemDa = (sim) => {
    if (sim === livre) return;
    setLivre(sim);
    if (sim) {   // o mínimo começa baixo; o valor de antes fica guardado para quem voltar atrás
      antes.current = { nome, total, partes, foto, arquivo };
      setTotal(paraEnviar(LIVRE.valor)); if (!foto) setFoto(LIVRE.foto); if (!nome) setNome(LIVRE.nome);
    } else {
      const a = antes.current ?? { nome: '', total: '', partes: 1, foto: null, arquivo: null };
      setTotal(a.total); setPartes(a.partes);
      if (nome === LIVRE.nome) setNome(a.nome); if (foto === LIVRE.foto) { setFoto(a.foto); setArquivo(a.arquivo); }
    }
  };
  const c = compara && loja && valor ? comparar({ valor, partes: n, loja }) : null, boa = divisaoBoa(inteiro);
  // Foto, sugestões e botões não são campos do formulário: compara com o que a janela tinha ao abrir.
  const escolhas = [nome, total, String(partes), livre, link, foto, arquivo, precos.de, precos.ate, compara], [comoAbriu] = useState(escolhas), mudou = escolhas.some((x, k) => x !== comoAbriu[k]);
  const salvar = async (f) => {
    const dados = { ...campos({ nome, descricao: f.descricao, valor, partes: n, foto: arquivo ? base?.foto : foto, loja: compara && !livre ? loja : null, valorLivre: livre, link }), id: f.id };
    const id = p?.id ?? f.id;
    await agir(p ? `/presentes/${p.id}` : '/presentes', dados, arquivo ? true : undefined);
    if (arquivo) await agir(`/presentes/${id}/foto`, d.exemplo ? { foto: arquivo, previa: foto } : { foto: arquivo });
  };
  // O formulário fica montado atrás da galeria: o que já foi escrito não se perde.
  return <>{vendoFotos && <Fotos foto={foto} escolher={(f, a) => { setFoto(f); setArquivo(a); setMexeuNaFoto(true); }} fechar={() => setVendoFotos(false)} />}<div className="formulario-do-presente" hidden={vendoFotos}><Formulario botao={p ? 'Salvar' : 'Pôr na lista'} enviar={salvar} mudou={mudou}>
    {!livre && <DaLoja d={d} trouxe={daLoja} guardar={setLink} />}
    <button type="button" className="foto-a-escolher" onClick={() => setVendoFotos(true)}>{foto ? <img src={foto} alt="" /> : <i aria-hidden="true"></i>}<span>{foto ? 'Trocar a foto' : 'Escolher uma foto'}</span></button>
    <label>O presente<input name="nome" maxLength="120" value={nome} onChange={(e) => escrever(e.target.value)} placeholder="Jogo de panelas" required /></label>
    <label>Uma frase sobre ele<input name="descricao" maxLength="200" defaultValue={base?.descricao ?? ''} placeholder={achado?.descricao ?? 'Opcional'} /></label>
    <fieldset className="escolhas"><legend>Quem escolhe o valor?</legend><div className="fichas"><label><input type="radio" name="quem" checked={!livre} onChange={() => quemDa(false)} /><span>Nós</span></label><label><input type="radio" name="quem" checked={livre} onChange={() => quemDa(true)} /><span>Quem dá</span></label></div></fieldset>
    {livre ? <label>A partir de<span className="com-cifra">R$<input name="total" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="20" required /></span><small>Cada pessoa escolhe quanto dar, deste valor para cima. Pode receber de quantas pessoas quiserem.</small></label>
    : <><div className="lado-a-lado"><label>Valor inteiro<span className="com-cifra">R$<input name="total" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} placeholder={achado ? paraEnviar(achado.total) : '390'} required /></span></label>
      <label>Dividir entre quantas pessoas<input name="pessoas" type="number" min="1" max="500" value={partes} onChange={(e) => setPartes(e.target.value)} required /></label></div>
    {!total && achado && <button type="button" className="quieto" onClick={() => { setTotal(paraEnviar(achado.total)); setPartes(achado.partes); }}>Usar {reais(achado.total)} em {achado.partes} {achado.partes === 1 ? 'parte' : 'partes'}</button>}
    {valor > 0 && <p className="cada-uma">Cada pessoa dá <strong>{reais(valor)}</strong>.{n === 1 && boa > 1 && <> <button type="button" className="elo" onClick={() => setPartes(boa)}>Dividir em {boa} de {reais(parteDe(inteiro, boa))}</button></>}</p>}
    </>}
    {!livre && <><label className="marcar"><input type="checkbox" checked={compara} onChange={(e) => setCompara(e.target.checked)} /> Mostrar quanto custa nas lojas</label>
    {compara && <><div className="lado-a-lado">{[['de', 'De'], ['ate', 'Até']].map(([k, r]) => <label key={k}>{r}<span className="com-cifra">R$<input name={k} inputMode="decimal" value={precos[k]} onChange={(e) => { setMexeuNaLoja(true); setPrecos({ ...precos, [k]: e.target.value, vistoEm: d.hoje }); }} placeholder="Opcional" /></span></label>)}</div>
      {!loja && achado?.loja && <button type="button" className="quieto" onClick={() => { setMexeuNaLoja(true); setPrecos(emTexto(comoPresente(achado).loja)); }}>Usar o preço de “{achado.nome}”</button>}
      <p className="miudo">{!loja ? 'Olhem em uma loja e escrevam o preço que viram. O convidado compara.' : c?.como === 'acima' ? `Vocês pedem ${reais(c.total)}, acima das lojas. O convidado vai notar.` : `Preço visto em ${mesComAno(loja.vistoEm)}. O convidado vê esta faixa ao lado do presente.`}</p></>}</>}
    {link.startsWith('https://') && <p className="miudo"><a className="elo" href={link} target="_blank" rel="noreferrer">Abrir na loja</a>. Só vocês veem este link. <button type="button" className="elo" onClick={() => setLink('')}>Tirar</button></p>}
  </Formulario>
    {p && <Apagar pergunta="O presente some da lista dos convidados." agir={() => agir(`/presentes/${p.id}/excluir`)}>Tirar da lista</Apagar>}</div></>;
}

/** Duas ou três escolhas viram uma lista inteira, com foto, preço e valores equilibrados. */
export function Catalogo({ d, s, ate, agir }) {
  const [gosto, setGosto] = useState([]), [fora, setFora] = useState([]), [solto, setSolto] = useState(!!ate);
  const itens = s.festa.itens.map((x) => x.item), nomes = new Set(d.presentes.map((p) => p.nome.toLowerCase()));
  const todos = [...daFesta(itens), ...catalogo.map(comoPresente)].filter((p) => !nomes.has(p.nome.toLowerCase()) && (!ate || p.valor <= ate));
  const [marcados, setMarcados] = useState([]);
  const lista = solto ? todos : montarLista(gosto, { convites: d.convites.length, itens, jaTem: d.presentes });
  const vagas = lista.reduce((n, p) => n + p.partes, 0);
  const vai = lista.filter((p) => (solto ? marcados.includes(p.chave) : !fora.includes(p.chave))), ids = useMemo(() => new Map(), []);
  const troca = (l, set, x) => set(l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
  const por = async () => {
    await agir('/presentes/varios', { lista: JSON.stringify(paraALista(vai, ids)) }, { recado: `${vai.length} ${vai.length === 1 ? 'presente entrou' : 'presentes entraram'} na lista.` });
  };
  return (
    <div className="montar-lista">
      {solto ? <p>{ate ? `Ideias em que cada pessoa dá até ${reais(ate)}.` : 'Toquem no que querem.'} <button type="button" className="elo" onClick={() => setSolto(false)}>Montar a lista por mim</button></p>
        : <><p>O que combina com vocês? Podem marcar mais de um.</p>
          <div className="gostos">{gostos.map((g) => <button key={g.id} type="button" aria-pressed={gosto.includes(g.id)} onClick={() => { troca(gosto, setGosto, g.id); setFora([]); }}><img src={fotoDe(g.foto)} alt="" /><strong>{g.nome}</strong></button>)}</div>
          <button type="button" className="elo" onClick={() => setSolto(true)}>Prefiro escolher um por um</button></>}
      {lista.length > 0 && <><h3>{solto ? 'Ideias' : d.convites.length && vagas >= d.convites.length ? `Uma lista para ${d.convites.length} convites` : 'Uma lista para começar'}</h3>
        {!solto && <p className="miudo">Valores variados, para todo bolso. Desmarquem o que não quiserem; depois dá para mudar tudo.</p>}
        <ul className="ideias-com-foto">{lista.map((p) => { const sim = vai.includes(p); return <li key={p.chave}><button type="button" aria-pressed={sim} onClick={() => (solto ? troca(marcados, setMarcados, p.chave) : troca(fora, setFora, p.chave))}><img src={p.foto} alt="" loading="lazy" /><strong>{p.nome}</strong><span>{reais(p.valor)}{p.partes > 1 && `, ${p.partes} partes`}</span></button></li>; })}</ul>
        <div className="por-na-lista"><Formulario key={JSON.stringify([solto, gosto, fora, marcados])} /* mudou a escolha, o aviso antigo sai */ botao={vai.length ? `Pôr ${vai.length} na lista` : 'Escolham pelo menos um'} enviar={() => (vai.length ? por() : Promise.reject(new Error('Escolham pelo menos um presente.')))} mudou={marcados.length + gosto.length + fora.length > 0} /></div></>}
      {!solto && gosto.length > 0 && !lista.length && <p className="vazio">{gosto.includes('festa') ? 'Ponham primeiro o jantar, o DJ ou a foto na tela Festa. Depois a gente divide em partes para os convidados.' : 'Tudo o que combina com isso já está na lista de vocês.'}</p>}
      {solto && !lista.length && <p className="vazio">Tudo o que a gente sugere já está na lista de vocês.</p>}
    </div>
  );
}

const tipos = [['Aleatoria', 'Aleatória', 'O código comprido que o banco cria', 'text'], ['Email', 'E-mail', 'voces@email.com', 'email'], ['Celular', 'Celular', '(31) 98888-7777', 'tel'], ['Cpf', 'CPF', '000.000.000-00', 'text'], ['Cnpj', 'CNPJ', '00.000.000/0000-00', 'text']];
const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const Senha = () => <label>A senha da conta de vocês<input name="senha" type="password" autoComplete="current-password" required /><small>Pedimos de novo porque é aqui que alguém poderia desviar os presentes.</small></label>;

export function Pix({ d, agir }) {
  const e = d.evento, [tipo, setTipo] = useState(e.pix?.tipo ?? 'Aleatoria'), [, , exemplo, teclado] = tipos.find((t) => t[0] === tipo), [tirando, setTirando] = useState(false);
  return <>
    {e.pixNovo && <section className="pix-esperando"><h3>Uma troca está esperando</h3><p>{e.pixNovo.quem ?? 'Alguém'} pediu para usar {e.pixNovo.chave}, no nome de {e.pixNovo.nome}. Vale a partir de {quando(e.pixNovo.valeEm)}.</p>
      {e.pixNovo.minha ? <p className="miudo">Se a outra pessoa do casal entrar aqui e confirmar, vale na hora.</p> : <Formulario botao="Confirmar a troca" enviar={(c) => agir('/pix', { acao: 'confirmar', conta: e.pixNovo.id, senha: c.senha }, { recado: 'A nova chave já vale.' })}><Senha /></Formulario>}
      <Apagar pergunta="Continua valendo a chave de antes." confirma="Cancelar a troca" agir={() => agir('/pix', { acao: 'cancelar', conta: e.pixNovo.id }, { recado: 'Troca cancelada.' })}>Cancelar a troca</Apagar></section>}
    {e.pix && <p>Hoje os presentes vão para <strong>{e.pix.chave}</strong>, no nome de {e.pix.nome}.</p>}
    <Formulario botao={e.pix ? 'Trocar a chave' : 'Guardar a chave'} enviar={(c) => agir('/pix', { ...c, acao: 'guardar' }, { recado: e.pix || e.jaTevePix ? 'Pronto. Vejam em Presentes quando a nova passa a valer.' : e.publicado ? 'Pronto. Os convidados já veem o Pix.' : 'Pronto. Os convidados veem o Pix quando o site estiver no ar.' })}>
      <fieldset className="escolhas"><legend>Que chave é?</legend><div className="fichas">{tipos.map(([id, n]) => <label key={id}><input type="radio" name="tipo" value={id} checked={tipo === id} onChange={() => setTipo(id)} /><span>{n}</span></label>)}</div></fieldset>
      <label>A chave<input key={tipo} name="chave" type={teclado} maxLength="77" autoComplete="off" placeholder={exemplo} required />{tipo === 'Cpf' || tipo === 'Celular' ? <small>Quem abrir o Pix pelo convite consegue ver este número. A chave aleatória não mostra nada de vocês.</small> : null}</label>
      <label>Nome de quem recebe, como está no banco<input name="nome" maxLength="80" defaultValue={e.pix?.nome} placeholder="Marina Alves de Souza" required /><small>O convidado confere este nome antes de pagar.</small></label>
      {!d.exemplo && <Senha />}
      <p className="miudo">{e.pix || e.jaTevePix ? 'A troca vale em 24 horas, ou na hora em que a outra pessoa confirmar. Os dois recebem um e-mail.' : 'O dinheiro vai direto para a conta de vocês. A gente não recebe, não segura e não cobra nada.'} Depois de guardar, abram um convite e façam um Pix de teste.</p>
    </Formulario>
    {e.pix && (tirando ? <Formulario botao="Tirar a chave" enviar={(c) => agir('/pix', { acao: 'tirar', senha: c.senha }, { recado: 'Os convidados não veem mais o Pix.' })}><p>Depois de tirar, uma chave nova pode levar 24 horas para valer.</p>{!d.exemplo && <Senha />}</Formulario> : <button type="button" className="quieto" onClick={() => setTirando(true)}>Tirar a chave</button>)}
  </>;
}

export function Promessa({ x, quem, agir, soltar }) {
  // O erro fica na janela: o botão que falhou pode sair da tela quando os dados novos chegam.
  const [erro, setErro] = useState(''), tentar = (...o) => { setErro(''); return agir(...o).catch((e) => setErro(e.message)); };
  if (soltar) return <><p>“{x.presente}” volta para a lista, e outra pessoa pode dar. Avisem {quem}: quem guardou o código Pix ainda consegue pagar por ele.</p>
    <Formulario botao="Soltar o presente" enviar={() => agir(`/promessas/${x.id}/soltar`, {}, { recado: 'O presente voltou para a lista.' })} />
    <div className="botoes"><a className="quieto" target="_blank" rel="noreferrer" href={paraWhatsApp(`Oi, ${quem}! A gente colocou “${x.presente}” de volta na lista, tá? Se ainda quiser dar, é só escolher de novo no convite. E se já tiver mandado, avisa a gente!`)}>Avisar {quem}</a></div></>;
  return <><p>Presente de {quem}: {reais(x.valor)} para “{x.presente}”{!x.avisadaEm && !x.recebidaEm && `, combinado para ${mesComAno(x.mes)}`}.</p>{x.recado && <p>“{x.recado}”</p>}{erro && <p className="erro" role="alert">{erro}</p>}
    {x.recebidaEm ? <><p>Chegou em {dia(x.recebidaEm)} e já está na conta.</p><Apagar pergunta="O valor sai da conta e a promessa volta a ficar em aberto." confirma="Desfazer" agir={() => tentar(`/promessas/${x.id}`, { recebido: 'nao' })}>Não chegou ainda</Apagar></>
      : <>{x.avisadaEm ? <><p>Procurem no extrato por <strong>{reais(x.valor)}</strong>. Quase todo banco mostra o código <strong>{x.codigo}</strong>.</p>
        <div className="botoes"><button type="button" className="botao" onClick={() => tentar(`/promessas/${x.id}`, { recebido: 'sim' })}>Chegou</button><a className="quieto" target="_blank" rel="noreferrer" href={paraWhatsApp(`Oi, ${quem}! A gente não achou aqui o Pix de ${reais(x.valor)} do presente “${x.presente}”. Consegue ver no seu banco se ele saiu?`)}>Perguntar</a></div>
        <Apagar pergunta="O convite volta a mostrar o Pix para pagar. Só façam isso depois de conferir o extrato." confirma="Não chegou" agir={() => tentar(`/promessas/${x.id}`, { recebido: 'procurar' }, { recado: 'O presente voltou a ficar em aberto.' })}>Não achei no banco</Apagar></>
        : <button type="button" className="botao" onClick={() => tentar(`/promessas/${x.id}`, { recebido: 'sim' })}>Já chegou</button>}
        {!x.avisadaEm && <Apagar pergunta="O presente volta para a lista." agir={() => tentar(`/promessas/${x.id}/excluir`)}>Apagar a promessa</Apagar>}</>}</>;
}
