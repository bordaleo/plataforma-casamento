import { useState } from 'react';
import { paraWhatsApp, semPrefixo } from '../../lib/festa.js';
import { juntar } from '../../lib/frases.js';
import { aoTrocar, maximoDeVersoes, nomeDoSalao } from '../../lib/versoes.js';
import { Apagar, Formulario } from './Janela.jsx';

export function NovaVersao({ d, agir, abriu }) {
  if (d.versoes.length >= maximoDeVersoes) return <p>Cabem {maximoDeVersoes + 1} versões, contando a que vale. Apaguem uma para fazer outra.</p>;
  return <Formulario botao="Criar e abrir" enviar={async (c) => { await agir('/versoes', c, { recado: 'A versão nova está aberta. Mexam à vontade.' }); abriu(c.id); }}>
    <p>Ela começa igual a “{nomeDoSalao(d.evento)}”, com todo mundo no lugar. O que vocês mudarem nela não aparece para ninguém, até escolherem usar.</p>
    <label>Como vão chamar?<input name="nome" maxLength="40" placeholder="Se chover, Com mais gente" data-foco="" required /></label>
  </Formulario>;
}

export function UsarVersao({ d, v, agir, fechar, usou }) {
  const { semLugar, mudam } = aoTrocar(d, v), e = d.evento, [erro, setErro] = useState(''), [indo, setIndo] = useState(false), lista = (l) => (l.length > 6 ? `${l.slice(0, 5).join(', ')} e mais ${l.length - 5}` : juntar(l));
  const usar = async () => { setErro(''); setIndo(true); try { await agir(`/versoes/${v.id}/usar`, { numero: v.numero }, { recado: `Agora vale “${v.nome}”.` }); usou(); } catch (x) { setErro(x.message); setIndo(false); } };
  return <div className="usar-versao">
    <p>O convidado e o buffet passam a ver “{v.nome}”. A de agora não se perde: fica guardada como “{e.nomeDoSalao ?? 'Salão de antes'}”, e dá para voltar a ela.</p>
    {semLugar.length > 0 && <p className="efeito"><strong>{semLugar.length === 1 ? 'Uma pessoa que já confirmou fica sem mesa' : `${semLugar.length} pessoas que já confirmaram ficam sem mesa`}</strong> {lista(semLugar)}.</p>}
    {mudam.length > 0 && <p className="efeito"><strong>{mudam.length === 1 ? 'Uma pessoa que já confirmou muda de mesa' : `${mudam.length} pessoas que já confirmaram mudam de mesa`}</strong> {lista(mudam)}.{e.escolherLugar && ' Se elas escolheram a cadeira pelo convite, vale avisar.'}</p>}
    {!semLugar.length && !mudam.length && <p>Ninguém que já confirmou muda de mesa.</p>}
    {erro && <p className="erro" role="alert">{erro}</p>}
    <div className="botoes"><button type="button" className="botao" data-foco="" disabled={indo} onClick={usar}>{indo ? 'Trocando' : 'Usar esta versão'}</button><button type="button" className="quieto" onClick={fechar}>Continuar como está</button></div></div>;
}

export function NomeDaVersao({ d, v, agir, apagou }) {
  return <><Formulario botao="Salvar o nome" enviar={({ nome }) => agir(v ? `/versoes/${v.id}` : '/salao/nome', { nome })}><label>Nome<input name="nome" maxLength="40" defaultValue={v ? v.nome : d.evento.nomeDoSalao ?? ''} placeholder="No jardim" data-foco="" required /></label></Formulario>
    {v && <Apagar pergunta="A que vale continua como está. Esta não volta." confirma="Apagar esta versão" agir={async () => { await agir(`/versoes/${v.id}/excluir`); apagou(); }}>Apagar esta versão</Apagar>}</>;
}

/** O link do buffet: liga, manda, troca e desliga. */
export function LinkDoBuffet({ d, agir }) {
  const [copiou, setCopiou] = useState(false), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const link = d.buffet && (d.exemplo ? `${location.origin}/buffet?exemplo` : `${location.origin}/buffet/${d.buffet}`);
  const pedir = (como, recado) => { setCopiou(false); return agir('/buffet', { link: como }, { manter: true, recado }); };
  const cuidado = <p className="miudo">O que alguém não come pode dizer algo sobre a saúde ou a religião dela. Mandem só a quem vai cuidar da comida.</p>;
  if (!link) return <><p>Uma página só para ler, com as mesas, os nomes e o que cada pessoa não come. Quando vocês mudam algo aqui, ela muda junto: ninguém trabalha com lista velha.</p>
    <p>O buffet não vê valores, presentes nem recados. O link vale até 7 dias depois da festa, e vocês desligam quando quiserem.</p>{cuidado}
    {erro && <p className="erro" role="alert">{erro}</p>}
    <button type="button" className="botao" data-foco="" disabled={indo} onClick={async () => { setErro(''); setIndo(true); try { await pedir('sim', 'O link está pronto.'); } catch (x) { setErro(x.message); } setIndo(false); }}>{indo ? 'Criando' : 'Criar o link'}</button></>;
  return <><p>Quem abre este link vê as mesas como estão agora, com o que cada pessoa não come.</p>
    <p className="link-pronto">{link.replace(/^https?:\/\//, '')}</p>
    <div className="botoes"><button type="button" className="botao" data-foco="" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopiou(true), () => {})}>{copiou ? 'Copiado' : 'Copiar'}</button><a className="quieto" href={paraWhatsApp(`Oi! Aqui estão as mesas e as restrições de comida do casamento de ${semPrefixo(d.evento.nome)}. A página se atualiza sozinha: ${link}`)} target="_blank" rel="noreferrer">Mandar no WhatsApp</a><a className="quieto" href={link} target="_blank" rel="noreferrer">Ver a página</a></div>{cuidado}
    <div className="fim-do-link"><Apagar pergunta="O link de agora para de abrir. Vocês mandam o novo ao buffet." confirma="Trocar" agir={() => pedir('novo', 'O link novo está pronto.')}>Trocar o link</Apagar>
      <Apagar pergunta="O buffet deixa de ver as mesas." confirma="Desligar" agir={() => pedir('nao', 'O link foi desligado.')}>Desligar</Apagar></div></>;
}
