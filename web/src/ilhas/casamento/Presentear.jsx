import { useEffect, useMemo, useRef, useState } from 'react';
import { lerReais, reais } from '../../lib/contas.js';
import { mesComAno, mesesParaDar, nomeDoMes } from '../../lib/festa.js';
import { doisNomes } from '../../lib/festa.js';
import { cabeEm, comparar, paraEnviar, valoresParaEscolher } from '../../lib/presentes.js';
import { Apagar, Formulario } from '../painel/Janela.jsx';
import Qr from '../Qr.jsx';

/** A lista que o convidado vê. Dizer quanto pensou em dar já mostra o que cabe, com a conta das partes feita. */
export function ListaDePresentes({ presentes, convite, pix, dar, passou }) {
  const [quanto, setQuanto] = useState(0);
  const valores = passou ? [] : valoresParaEscolher(presentes), l = cabeEm(presentes, valores.includes(quanto) ? quanto : 0);
  return (
    <section className="dar" id="presentes">
      <h2>{passou ? <>Os presentes <em>do casal</em></> : <>Um presente, agora <em>ou no mês que der</em></>}</h2>
      <p className="dar-explica">{passou ? 'A festa já passou. Para dar um presente agora, fale direto com o casal.' : !convite ? 'Para escolher um presente, abra o link que o casal mandou para você.' : pix ? 'Escolha, pague por Pix direto na conta do casal e deixe um recado.' : 'Escolha o presente e o mês. Nada é cobrado aqui: fica combinado, e você manda direto para o casal.'}</p>
      {valores.length > 0 && <fieldset className="quanto-dar"><legend>Quanto você pensou em dar?</legend><div>{[0, ...valores].map((v) => <button key={v} type="button" aria-pressed={quanto === v} onClick={() => setQuanto(v)}>{v ? `Até ${reais(v)}` : 'Ver tudo'}</button>)}</div></fieldset>}
      <ul aria-live="polite">{l.map(({ p, partes, quanto: cabe }) => { const c = comparar(p); return <li key={p.id} data-acabou={p.livres < 1 ? '' : undefined}>
        <div className="dar-foto">{p.foto ? <img src={p.foto} alt="" loading="lazy" /> : <i aria-hidden="true"></i>}{p.livres < 1 && <b>Já escolhido</b>}</div>
        <h3>{p.nome}</h3>{p.descricao && <p className="dar-frase">{p.descricao}</p>}
        <p className="dar-valor">{p.valorLivre ? <>{cabe ? reais(cabe) : 'Quanto quiser'}<span>a partir de {reais(p.valor)}</span></> : reais(p.valor * partes)}{!p.valorLivre && p.partes > 1 && <span>{p.livres < 1 ? 'todas as partes escolhidas' : `${partes === 1 ? `uma das ${p.partes} partes` : `${partes} partes de ${reais(p.valor)}`}. ${p.livres === 1 ? 'Resta 1' : `Restam ${p.livres}`}`}</span>}</p>
        {c && p.livres > 0 && <p className="na-loja">Nas lojas, em {c.quando}{p.partes > 1 && ', inteiro'}: {c.faixa}</p>}
        {p.livres > 0 && convite && dar && <button type="button" className="botao" onClick={() => dar(p, partes, cabe)} aria-label={`Dar ${p.nome}`}>Dar este</button>}
      </li>; })}</ul>
    </section>
  );
}

function Comparacao({ p }) {
  const c = comparar(p);
  if (!c) return null;
  return (
    <div className="comparacao">
      <table><thead><tr><td></td><th scope="col">Na loja</th><th scope="col">Por aqui</th></tr></thead><tbody>
        <tr><th scope="row">Preço</th><td>{c.faixa}</td><td>{reais(c.total)}{p.partes > 1 && `, em ${p.partes} partes de ${reais(p.valor)}`}</td></tr>
        <tr><th scope="row">Entrega</th><td>Pode ter frete</td><td>Vai por Pix, e o casal compra quando quiser</td></tr>
        <tr><th scope="row">Repetido</th><td>Outra pessoa pode dar igual</td><td>{p.partes > 1 ? 'Sua parte fica reservada' : 'Fica reservado para você'}</td></tr>
        <tr><th scope="row">Modelo</th><td>Você escolhe</td><td>O casal recebe o valor e escolhe</td></tr>
      </tbody></table>
      <p className="miudo">Faixa de preço de modelos parecidos que o casal pôs aqui, vista em {c.quando}. Pode ter mudado.{p.foto?.startsWith('/presentes/') && ' A foto é ilustrativa.'}</p>
    </div>
  );
}

/** Sugestões que começam no mínimo do casal. Quem quiser escreve outro valor. */
function QuantoLivre({ p, quanto, mudar }) {
  const ideias = [3000, 5000, 10000, 20000, 50000].filter((v) => v >= p.valor).slice(0, 4);
  return <div className="quanto-livre"><label>Quanto você quer dar?<span className="com-cifra">R$<input name="quanto" inputMode="decimal" autoComplete="off" value={quanto} onChange={(e) => mudar(e.target.value)} placeholder={paraEnviar(Math.max(p.valor, 5000))} required /></span></label>
    <div className="fichas">{ideias.map((v) => <button key={v} type="button" aria-pressed={lerReais(quanto) === v} onClick={() => mudar(paraEnviar(v))}>{reais(v)}</button>)}</div><p className="miudo">O casal pediu a partir de {reais(p.valor)}.</p></div>;
}

/** Escolher quantas partes e quando. Com o Pix do casal cadastrado, "agora" já abre o código. */
export function Dar({ d, p, partes: sugeridas = 1, quanto: pensou, enviarPresente }) {
  const meses = useMemo(() => mesesParaDar(d.hoje, d.casamento.data), [d]), agora = meses[0], pix = d.convite.pix;
  const [mes, setMes] = useState(pix ? agora : ''), [depois, setDepois] = useState(!pix), [partes, setPartes] = useState(sugeridas), [quanto, setQuanto] = useState(pensou ? paraEnviar(pensou) : '');
  // Outra pessoa pode levar partes, ou o casal mudar o valor, com esta janela aberta.
  useEffect(() => { if (partes > p.livres && p.livres > 0) setPartes(p.livres); }, [p.livres]);
  const outros = pix ? meses.slice(1) : meses, anos = [...new Set(outros.map((m) => m.slice(0, 4)))], digitado = lerReais(quanto) ?? 0, total = p.valorLivre ? (digitado >= p.valor ? reais(digitado) : '') : reais(p.valor * partes);
  return (
    <Formulario botao={p.valorLivre && !total ? 'Escolha o valor' : p.livres < 1 ? 'Já escolheram este' : !mes ? 'Escolha o mês' : pix && !depois ? `Escolher e ver o Pix de ${total}` : `Combinar para ${mesComAno(mes)}`} enviar={enviarPresente}>
      {p.foto && <img className="foto-do-presente" src={p.foto} alt="" />}
      {p.descricao && <p className="fala-do-casal">“{p.descricao}”</p>}
      <Comparacao p={p} />
      <input type="hidden" name="partes" value={partes} /><input type="hidden" name="valor" value={p.valor} />
      {p.valorLivre ? <QuantoLivre p={p} quanto={quanto} mudar={setQuanto} /> : <div className="quantas">{p.livres > 1 && <div role="group" aria-label="Quantas partes"><button type="button" aria-label="Uma parte a menos" disabled={partes < 2} onClick={() => setPartes(partes - 1)}>−</button><strong aria-live="polite">{partes} {partes === 1 ? 'parte' : 'partes'}</strong><button type="button" aria-label="Uma parte a mais" disabled={partes >= p.livres} onClick={() => setPartes(partes + 1)}>+</button></div>}<p className="total">{total}</p></div>}
      {pix && outros.length > 0 && <div className="vou quando-dar"><label><input type="radio" name="quando" checked={!depois} onChange={() => { setDepois(false); setMes(agora); }} /><span>Dar agora</span></label><label><input type="radio" name="quando" checked={depois} onChange={() => { setDepois(true); setMes(''); }} /><span>Em outro mês</span></label></div>}
      {depois ? <fieldset className="meses-de-dar"><legend>Em que mês fica melhor?</legend>
        {anos.map((a) => <div key={a}>{anos.length > 1 && <p>{a}</p>}<div>{outros.filter((m) => m.startsWith(a)).map((m) => <label key={m}><input type="radio" name="mes" value={m} checked={mes === m} onChange={() => setMes(m)} required /><span aria-label={mesComAno(m)}>{nomeDoMes(m, 'short')}</span></label>)}</div></div>)}</fieldset> : <input type="hidden" name="mes" value={agora} />}
      <label>Um recado para o casal<textarea name="recado" rows="2" maxLength="500" placeholder="Opcional" /></label>
      {d.convite.comoPresentear && <p className="como-mandar"><strong>Como mandar:</strong> {d.convite.comoPresentear}</p>}
      <p className="miudo">{pix ? 'O valor vai direto para a conta do casal. O site não recebe nem cobra nada sobre ele.' : `Nada é cobrado agora. No mês escolhido, você manda o valor direto para o casal${d.convite.comoPresentear ? '' : ', que combina com você como mandar'}.`}{depois && ' Se precisar, pode desistir.'}</p>
    </Formulario>
  );
}

export function Pagar({ d, x, avisar }) {
  const [copiou, setCopiou] = useState(false), [semCopia, setSemCopia] = useState(false), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), nomes = doisNomes(d.casamento.nome).join(' e ');
  // No computador, o QR Code é o caminho natural; no celular, ele só serve para quem vai pagar por outro aparelho.
  const [comQr, setComQr] = useState(() => !matchMedia('(pointer: coarse), (max-width: 700px)').matches);
  const fim = useRef(null), codigo = useRef(null), pronto = x.avisada || x.recebida, estava = useRef(pronto);
  useEffect(() => { if (pronto && !estava.current) fim.current?.focus(); estava.current = pronto; }, [pronto]);
  useEffect(() => setErro(''), [x.avisada, x.recebida, x.naoAchada]);   // o aviso de falha era sobre um estado que já passou
  useEffect(() => { setCopiou(false); setSemCopia(false); }, [x.copiaECola]);   // o casal trocou a chave: quem copiou tem o código antigo
  const diz = async (sim) => { setIndo(true); setErro(''); try { await avisar(x.id, sim); } catch (e) { setErro(e.message); } setIndo(false); };
  // Dentro de outros aplicativos o navegador costuma proibir copiar: o código já fica selecionado para copiar à mão.
  const naoCopiou = () => { setSemCopia(true); setComQr(true); setTimeout(() => { codigo.current?.scrollIntoView({ block: 'center' }); codigo.current?.focus(); }); };
  if (pronto) return (
    <div className="pagar obrigado">{x.foto && <img src={x.foto} alt="" />}<p className="grande" ref={fim} tabIndex={-1}>{x.recebida ? 'Chegou.' : 'Obrigado!'}</p>
      <p>{x.recebida ? `${nomes} já receberam “${x.presente}”.` : `${nomes} vão conferir no banco e marcar “${x.presente}” como recebido.`}</p>
      {!x.recebida && <button type="button" className="quieto" disabled={indo} onClick={() => diz(false)}>Foi engano, ainda não paguei</button>}{erro && <p className="erro" role="alert">{erro}</p>}</div>);
  if (!x.copiaECola) return <div className="pagar"><p><strong>O Pix saiu do ar, e você ainda não pagou.</strong></p><p>O presente está guardado para você. Combine com o casal como mandar.</p></div>;
  return (
    <div className="pagar">
      {x.naoAchada && <p className="nao-achou"><strong>O casal não achou este Pix no banco.</strong> Se você já pagou, não pague de novo: mande o comprovante para eles.</p>}
      <p className="total">{reais(x.valor)}</p>
      <button type="button" className="botao" onClick={() => (navigator.clipboard ? navigator.clipboard.writeText(x.copiaECola).then(() => setCopiou(true), naoCopiou) : naoCopiou())}>{copiou ? 'Código copiado' : 'Copiar o código Pix'}</button>
      {semCopia && <p className="erro" role="alert">Este navegador não deixou copiar. O código está selecionado mais abaixo: segure o dedo nele e toque em Copiar.</p>}
      <ol><li>No aplicativo do seu banco, abra o Pix e escolha “copia e cola”.</li><li>Confira o nome de quem recebe: <strong>{d.convite.pix.nome}</strong>. Se aparecer outro, não pague e avise o casal.</li><li>Volte aqui e toque em “Já fiz o Pix”.</li></ol>
      <button type="button" className="botao claro-forte" disabled={indo} onClick={() => diz(true)}>{indo ? 'Avisando o casal' : 'Já fiz o Pix'}</button>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {x.naoAchada ? <button type="button" className="quieto" disabled={indo} onClick={() => diz(false)}>Na verdade, ainda não paguei</button> : <p className="miudo">O presente já está guardado para você. Se fechar, ele continua em “Seu presente”, e lá dá para desistir.</p>}
      <details className="outro-aparelho" open={comQr} onToggle={(e) => setComQr(e.currentTarget.open)}><summary>Pagar com outro aparelho</summary><div className="qr-e-codigo"><Qr texto={x.copiaECola} /><div><p>Aponte para cá a câmera do aplicativo do banco.</p><input ref={codigo} className="link" readOnly value={x.copiaECola} aria-label="Código Pix copia e cola" onFocus={(e) => e.target.select()} /><p className="miudo">Seu presente leva o código {x.codigo}. É por ele que o casal acha no extrato.</p></div></div></details>
    </div>
  );
}

/** O que este convite já escolheu, com o próximo passo de cada um. */
export function MeusPresentes({ d, pagar, desistir, lembrete }) {
  const v = d.convite;
  if (!v?.promessas.length) return null;
  return (
    <section className="meus-presentes" id="meus-presentes"><h2>Seu presente <em>para {doisNomes(d.casamento.nome)[1] ? 'os dois' : 'o casal'}</em></h2>
      {v.comoPresentear && <p className="como-mandar"><strong>Como mandar:</strong> {v.comoPresentear}</p>}
      <ul>{v.promessas.map((x) => <li key={x.id}>{x.foto && <img src={x.foto} alt="" />}<div><strong>{x.presente}</strong><span>{reais(x.valor)}{x.recebida ? '. O casal já recebeu.' : x.avisada ? '. O casal vai conferir no banco.' : x.naoAchada ? '. O casal não achou este Pix no banco. Se já pagou, não pague de novo: mande o comprovante para eles.' : `, combinado para ${mesComAno(x.mes)}`}</span></div>
        {!x.recebida && (x.avisada ? <button type="button" className="quieto" onClick={() => pagar(x.id)}>Ver</button> : <>{x.copiaECola && <button type="button" className="botao" onClick={() => pagar(x.id)}>Ver o Pix</button>}{x.mes.slice(0, 7) > d.hoje.slice(0, 7) && <a className="quieto" {...lembrete(x.id)}>Lembrar na agenda</a>}{!x.naoAchada && <Apagar pergunta="O presente volta para a lista." confirma="Desistir" agir={() => desistir(x.id)}>Desistir</Apagar>}</>)}</li>)}</ul></section>
  );
}
