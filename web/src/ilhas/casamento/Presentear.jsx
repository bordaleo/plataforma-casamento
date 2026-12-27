import { useMemo, useState } from 'react';
import { reais } from '../../lib/contas.js';
import { mesComAno, mesesParaDar, nomeDoMes } from '../../lib/festa.js';
import { doisNomes } from '../../lib/festa.js';
import { cabeEm, comparar, valoresParaEscolher } from '../../lib/presentes.js';
import { Apagar, Formulario } from '../painel/Janela.jsx';
import Qr from '../Qr.jsx';

/** A lista que o convidado vê. Dizer quanto pensou em dar já mostra o que cabe, com a conta das partes feita. */
export function ListaDePresentes({ presentes, convite, pix, dar }) {
  const [quanto, setQuanto] = useState(0);
  const valores = valoresParaEscolher(presentes), l = cabeEm(presentes, valores.includes(quanto) ? quanto : 0);
  return (
    <section className="dar" id="presentes">
      <h2>Um presente, agora <em>ou no mês que der</em></h2>
      <p className="dar-explica">{!convite ? 'Para escolher um presente, abra o link que o casal mandou para você.' : pix ? 'Escolha, pague por Pix direto na conta do casal e deixe um recado. Sem frete, sem presente repetido.' : 'Escolha o presente e o mês. Nada é cobrado aqui: fica combinado, e você manda direto para o casal.'}</p>
      {valores.length > 0 && <fieldset className="quanto-dar"><legend>Quanto você pensou em dar?</legend><div>{[0, ...valores].map((v) => <button key={v} type="button" aria-pressed={quanto === v} onClick={() => setQuanto(v)}>{v ? `Até ${reais(v)}` : 'Ver tudo'}</button>)}</div></fieldset>}
      <ul aria-live="polite">{l.map(({ p, partes }) => { const c = comparar(p); return <li key={p.id} data-acabou={p.livres < 1 ? '' : undefined}>
        <div className="dar-foto">{p.foto ? <img src={p.foto} alt="" loading="lazy" /> : <i aria-hidden="true"></i>}{p.livres < 1 && <b>Já escolhido</b>}</div>
        <h3>{p.nome}</h3>{p.descricao && <p>{p.descricao}</p>}
        <p className="dar-valor">{reais(p.valor * partes)}{p.partes > 1 && <span>{p.livres < 1 ? 'todas as partes escolhidas' : `${partes === 1 ? `uma das ${p.partes} partes` : `${partes} partes de ${reais(p.valor)}`}. ${p.livres === 1 ? 'Resta 1' : `Restam ${p.livres}`}`}</span>}</p>
        {c && p.livres > 0 && <p className="na-loja">Nas lojas, {p.partes > 1 ? 'o inteiro custa' : 'custa'} {c.de === c.ate ? '' : 'de '}{c.faixa}</p>}
        {p.livres > 0 && convite && dar && <button type="button" className="botao" onClick={() => dar(p, partes)} aria-label={`Dar ${p.nome}`}>Dar este</button>}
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
        <tr><th scope="row">Entrega</th><td>Frete e pacote ficam com você</td><td>Vai por Pix, sem frete</td></tr>
        <tr><th scope="row">Repetido</th><td>Outra pessoa pode dar igual</td><td>Fica marcado como seu</td></tr>
        <tr><th scope="row">Modelo</th><td>Você escolhe e torce</td><td>O casal recebe o valor e escolhe</td></tr>
      </tbody></table>
      <p className="miudo">Preço de modelos parecidos, visto em {c.quando}. Pode ter mudado.</p>
    </div>
  );
}

/** Escolher quantas partes e quando. Com o Pix do casal cadastrado, "agora" já abre o código. */
export function Dar({ d, p, partes: sugeridas = 1, enviarPresente }) {
  const meses = useMemo(() => mesesParaDar(d.hoje, d.casamento.data), [d]), agora = meses[0], pix = d.convite.pix;
  const [mes, setMes] = useState(pix ? agora : ''), [depois, setDepois] = useState(!pix), [partes, setPartes] = useState(sugeridas);
  const outros = pix ? meses.slice(1) : meses, anos = [...new Set(outros.map((m) => m.slice(0, 4)))], total = reais(p.valor * partes);
  return (
    <Formulario botao={!mes ? 'Escolha o mês' : pix && !depois ? `Ver o Pix de ${total}` : `Combinar para ${nomeDoMes(mes)}`} enviar={enviarPresente}>
      {p.foto && <img className="foto-do-presente" src={p.foto} alt="" />}
      {p.descricao && <p className="fala-do-casal">“{p.descricao}”</p>}
      <Comparacao p={p} />
      <input type="hidden" name="partes" value={partes} />
      <div className="quantas">{p.livres > 1 && <div role="group" aria-label="Quantas partes"><button type="button" aria-label="Uma parte a menos" disabled={partes < 2} onClick={() => setPartes(partes - 1)}>−</button><strong aria-live="polite">{partes} {partes === 1 ? 'parte' : 'partes'}</strong><button type="button" aria-label="Uma parte a mais" disabled={partes >= p.livres} onClick={() => setPartes(partes + 1)}>+</button></div>}<p className="total">{total}</p></div>
      {pix && outros.length > 0 && <div className="vou quando-dar"><label><input type="radio" name="quando" checked={!depois} onChange={() => { setDepois(false); setMes(agora); }} /><span>Dar agora</span></label><label><input type="radio" name="quando" checked={depois} onChange={() => { setDepois(true); setMes(''); }} /><span>Em outro mês</span></label></div>}
      {depois ? <fieldset className="meses-de-dar"><legend>Em que mês fica melhor?</legend>
        {anos.map((a) => <div key={a}>{anos.length > 1 && <p>{a}</p>}<div>{outros.filter((m) => m.startsWith(a)).map((m) => <label key={m}><input type="radio" name="mes" value={m} checked={mes === m} onChange={() => setMes(m)} required /><span title={mesComAno(m)}>{nomeDoMes(m, 'short')}</span></label>)}</div></div>)}</fieldset> : <input type="hidden" name="mes" value={mes} />}
      <label>Um recado para o casal<textarea name="recado" rows="2" maxLength="500" placeholder="Opcional" /></label>
      {d.convite.comoPresentear && <p className="como-mandar"><strong>Como mandar:</strong> {d.convite.comoPresentear}</p>}
      <p className="miudo">{pix ? 'O valor vai direto para a conta do casal. O site não recebe nem cobra nada sobre ele.' : `Nada é cobrado agora. No mês escolhido, você manda o valor direto para o casal${d.convite.comoPresentear ? '' : ', que combina com você como mandar'}.`}{depois && ' Se precisar, pode desistir.'}</p>
    </Formulario>
  );
}

export function Pagar({ d, x, avisar }) {
  const [copiou, setCopiou] = useState(false), [erro, setErro] = useState(''), nomes = doisNomes(d.casamento.nome).join(' e ');
  const diz = (sim) => avisar(x.id, sim).then(() => setErro(''), (e) => setErro(e.message));
  if (x.avisada || x.recebida || !x.copiaECola) return (
    <div className="pagar obrigado">{x.foto && <img src={x.foto} alt="" />}<p className="grande">{x.recebida ? 'Chegou.' : 'Obrigado!'}</p>
      <p>{x.recebida ? `${nomes} já receberam “${x.presente}”.` : x.avisada ? `${nomes} vão conferir no banco e marcar “${x.presente}” como recebido.` : 'O Pix não está disponível agora. Falem com o casal.'}</p>
      {x.avisada && !x.recebida && <button type="button" className="quieto" onClick={() => diz(false)}>Foi engano, ainda não paguei</button>}{erro && <p className="erro" role="alert">{erro}</p>}</div>);
  return (
    <div className="pagar">
      <p className="total">{reais(x.valor)}</p>
      <button type="button" className="botao" onClick={() => navigator.clipboard ? navigator.clipboard.writeText(x.copiaECola).then(() => setCopiou(true), () => setErro('Não deu para copiar. Toque no código abaixo e copie por lá.')) : setErro('Não deu para copiar. Toque no código abaixo e copie por lá.')}>{copiou ? 'Código copiado' : 'Copiar o código Pix'}</button>
      <ol><li>No aplicativo do seu banco, abra o Pix e escolha “copia e cola”.</li><li>Confira o nome de quem recebe: <strong>{d.convite.pix.nome}</strong>. Se aparecer outro, não pague e avise o casal.</li><li>Volte aqui e toque em “Já fiz o Pix”.</li></ol>
      <div className="qr-e-codigo"><Qr texto={x.copiaECola} /><div><p>Em outro aparelho? Aponte a câmera do banco.</p><input className="link" readOnly value={x.copiaECola} aria-label="Código Pix copia e cola" onFocus={(e) => e.target.select()} /><p className="miudo">No extrato do casal, seu presente aparece com o código {x.codigo}.</p></div></div>
      <button type="button" className="botao claro-forte" onClick={() => diz(true)}>Já fiz o Pix</button>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </div>
  );
}

/** O que este convite já escolheu, com o próximo passo de cada um. */
export function MeusPresentes({ d, pagar, desistir }) {
  const v = d.convite;
  if (!v?.promessas.length) return null;
  return (
    <section className="meus-presentes" id="meus-presentes"><h2>Seu presente <em>para {doisNomes(d.casamento.nome)[1] ? 'os dois' : 'o casal'}</em></h2>
      {v.comoPresentear && <p className="como-mandar"><strong>Como mandar:</strong> {v.comoPresentear}</p>}
      <ul>{v.promessas.map((x) => <li key={x.id}>{x.foto && <img src={x.foto} alt="" />}<div><strong>{x.presente}</strong><span>{reais(x.valor)}{x.recebida ? '. O casal já recebeu.' : x.avisada ? '. O casal vai conferir no banco.' : `, combinado para ${mesComAno(x.mes)}`}</span></div>
        {!x.recebida && (x.avisada ? <button type="button" className="quieto" onClick={() => pagar(x.id)}>Ver</button> : <>{x.copiaECola && <button type="button" className="botao" onClick={() => pagar(x.id)}>Ver o Pix</button>}<Apagar pergunta="O presente volta para a lista." confirma="Desistir" agir={() => desistir(x.id)}>Desistir</Apagar></>)}</li>)}</ul></section>
  );
}
