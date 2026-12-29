import { useEffect, useRef, useState } from 'react';
import { linkIncerto, mudarLink } from '../../lib/buffet.js';
import { paraWhatsApp, semPrefixo } from '../../lib/festa.js';
import { juntar } from '../../lib/frases.js';
import { aoTrocar, confirmados, maximoDeVersoes, nomeDoSalao } from '../../lib/versoes.js';
import { Apagar, Formulario } from './Janela.jsx';

export function NovaVersao({ d, agir, abriu, fechar, avisar }) {
  if (d.versoes.length >= maximoDeVersoes) return <p>Cabem {maximoDeVersoes + 1} versões, contando a que vale. Apaguem uma para fazer outra.</p>;
  // A janela só fecha com a versão já na tela: antes disso, o que está atrás é o salão que vale.
  const criar = async (c) => {
    const depois = await agir('/versoes', c, { manter: true, recado: '' }), chegou = depois?.versoes.some((v) => v.id === c.id);
    if (chegou) abriu(c.id);
    fechar(); avisar(chegou ? 'A versão nova está aberta. Mexam à vontade.' : 'A versão foi criada, mas a tela ainda mostra o salão que vale. Recarreguem a página.');
  };
  return <Formulario botao="Criar e abrir" enviar={criar}>
    <p>Ela começa igual a “{nomeDoSalao(d.evento)}”, com todo mundo no lugar. O que vocês mudarem nela não aparece para ninguém, até escolherem usar.</p>
    <label>Como vão chamar?<input name="nome" maxLength="40" placeholder="Se chover, Com mais gente" data-foco="" required /></label>
  </Formulario>;
}

/** `vai` avisa a tela de Mesas de que a troca é daqui, e não da outra pessoa. */
export function UsarVersao({ d, v, agir, fechar, avisar, usou, vai }) {
  const { semLugar, mudam, mudamDeCadeira } = aoTrocar(d, v), e = d.evento, [erro, setErro] = useState(''), [indo, setIndo] = useState(false), lista = (l) => (l.length > 6 ? `${l.slice(0, 5).join(', ')} e mais ${l.length - 5}` : juntar(l));
  // A troca guarda o salão que valia neste mesmo id. Vale o que a pessoa viu ao abrir: repetir o toque depois de uma queda não pode desfazer a troca.
  const [visto] = useState({ numero: v.numero, nome: v.nome }), mudou = v.numero !== visto.numero, jaVale = mudou && e.nomeDoSalao === visto.nome;
  useEffect(() => { if (jaVale && !indo) { usou(); fechar(); avisar(`Agora vale “${visto.nome}”.`); } }, [jaVale, indo]);
  const usar = async () => {
    setErro(''); setIndo(true); vai(true);
    try { await agir(`/versoes/${v.id}/usar`, { numero: visto.numero, confirmados: confirmados(d) }, { recado: `Agora vale “${visto.nome}”.` }); usou(); } catch (x) { vai(false); setErro(x.message); setIndo(false); }
  };
  if (mudou) return <div className="usar-versao"><p role="status">{jaVale ? `“${visto.nome}” já vale.` : 'Esta versão mudou enquanto a janela estava aberta. Fechem, confiram como ela ficou e escolham de novo.'}</p><button type="button" className="botao" onClick={fechar}>Fechar</button></div>;
  const cadeiras = e.escolherLugar ? mudamDeCadeira : [];
  return <div className="usar-versao">
    <p>O convidado e o buffet passam a ver “{v.nome}”. A de agora não se perde: fica guardada como “{e.nomeDoSalao ?? 'Salão de antes'}”, e dá para voltar a ela.</p>
    {semLugar.length > 0 && <p className="efeito"><strong>{semLugar.length === 1 ? 'Uma pessoa que já confirmou fica sem mesa' : `${semLugar.length} pessoas que já confirmaram ficam sem mesa`}</strong> {lista(semLugar)}.</p>}
    {mudam.length > 0 && <p className="efeito"><strong>{mudam.length === 1 ? 'Uma pessoa que já confirmou muda de mesa' : `${mudam.length} pessoas que já confirmaram mudam de mesa`}</strong> {lista(mudam)}.{e.escolherLugar && ' Se elas escolheram a cadeira pelo convite, vale avisar.'}</p>}
    {cadeiras.length > 0 && <p className="efeito"><strong>{cadeiras.length === 1 ? 'Uma pessoa fica na mesma mesa, em outra cadeira' : `${cadeiras.length} pessoas ficam na mesma mesa, em outra cadeira`}</strong> {lista(cadeiras)}. Se a cadeira foi escolhida pelo convite, vale avisar.</p>}
    {!semLugar.length && !mudam.length && !cadeiras.length && <p>Ninguém que já confirmou muda de mesa.</p>}
    {erro && <p className="erro" role="alert">{erro}</p>}
    <div className="botoes"><button type="button" className="botao" data-foco="" disabled={indo} onClick={usar}>{indo ? 'Trocando' : 'Usar esta versão'}</button><button type="button" className="quieto" onClick={fechar}>Continuar como está</button></div></div>;
}

export function NomeDaVersao({ d, v, agir, apagou, vai }) {
  return <><Formulario botao="Salvar o nome" enviar={({ nome }) => (v ? agir(`/versoes/${v.id}`, { nome, numero: v.numero }) : agir('/salao/nome', { nome, antes: d.evento.nomeDoSalao ?? '' }))}><label>Nome<input name="nome" maxLength="40" defaultValue={v ? v.nome : d.evento.nomeDoSalao ?? ''} placeholder="No jardim" data-foco="" required /></label></Formulario>
    {v && <Apagar pergunta="A que vale continua como está. Esta não volta." confirma="Apagar esta versão" agir={async () => { vai(true); try { await agir(`/versoes/${v.id}/excluir`, { numero: v.numero }); } catch (x) { vai(false); throw x; } apagou(); }}>Apagar esta versão</Apagar>}</>;
}

/** O link do buffet: liga, manda, troca e desliga. */
export function LinkDoBuffet({ d, agir }) {
  const [copiou, setCopiou] = useState(false), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), [feito, setFeito] = useState(''), ref = useRef(null), primeira = useRef(true);
  // O botão tocado some quando o link nasce, troca ou acaba: o foco vai para o próximo passo.
  useEffect(() => { if (primeira.current) { primeira.current = false; return; } ref.current.querySelector('[data-foco]')?.focus(); }, [d.buffet, linkIncerto(d)]);
  const link = d.buffet && (d.exemplo ? `${location.origin}/buffet?exemplo` : `${location.origin}/buffet/${d.buffet}`);
  // O recado da tela fica atrás da janela: aqui ele aparece dentro dela.
  const pedir = async (como) => { setCopiou(false); setFeito(''); setFeito((await mudarLink(d, agir, como)).recado); };
  const recado = <p className="feito" role="status">{feito}</p>;
  const cuidado = <p className="miudo">O que alguém não come pode dizer algo sobre a saúde ou a religião dela. Mandem só a quem vai cuidar da comida.</p>;
  if (linkIncerto(d)) return <div className="link-do-buffet" ref={ref}><p className="feito" role="status">{feito || 'O link mudou, mas a tela não atualizou. Recarreguem a página para ver o certo.'}</p><button type="button" className="botao" data-foco="" onClick={() => location.reload()}>Recarregar a página</button></div>;
  if (!link) return <div className="link-do-buffet" ref={ref}>{recado}<p>Uma página só para ler, com as mesas, os nomes e o que cada pessoa não come. Quando vocês mudam algo aqui, ela muda junto: ninguém trabalha com lista velha.</p>
    <p>O buffet não vê valores, presentes nem recados. O link vale até 7 dias depois da festa, e vocês desligam quando quiserem.</p>{cuidado}
    {erro && <p className="erro" role="alert">{erro}</p>}
    <button type="button" className="botao" data-foco="" disabled={indo} onClick={async () => { setErro(''); setIndo(true); try { await pedir('sim'); } catch (x) { setErro(x.message); } setIndo(false); }}>{indo ? 'Criando' : 'Criar o link'}</button></div>;
  return <div className="link-do-buffet" ref={ref}>{recado}<p>Quem abre este link vê as mesas como estão agora, com o que cada pessoa não come.</p>
    <p className="link-pronto">{link.replace(/^https?:\/\//, '')}</p>
    <div className="botoes"><button type="button" className="botao" data-foco="" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopiou(true), () => {})}>{copiou ? 'Copiado' : 'Copiar'}</button><a className="quieto" href={paraWhatsApp(`Oi! Aqui estão as mesas e as restrições de comida do casamento de ${semPrefixo(d.evento.nome)}. A página se atualiza sozinha: ${link}`)} target="_blank" rel="noreferrer">Mandar no WhatsApp</a><a className="quieto" href={link} target="_blank" rel="noreferrer">Ver a página</a></div>{cuidado}
    <div className="fim-do-link"><Apagar pergunta="O link de agora para de abrir. Vocês mandam o novo ao buffet." confirma="Trocar" agir={() => pedir('novo')}>Trocar o link</Apagar>
      <Apagar pergunta="O buffet deixa de ver as mesas." confirma="Desligar" agir={() => pedir('nao')}>Desligar</Apagar></div></div>;
}
