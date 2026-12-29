import { useEffect, useRef, useState } from 'react';
import { reais } from '../../lib/contas.js';
import { diaLongo } from '../../lib/frases.js';
import { maiorOuIgual, nomeDoPlano, quantoPaga } from '../../lib/planos.js';
import CartoesDosPlanos from '../CartoesDosPlanos.jsx';
import { Pt } from '../Marca.jsx';
import { Apagar } from './Janela.jsx';
import { provandoVisual } from './NossoSite.jsx';

/** Os planos, para quem já está dentro. A compra é um ensaio, só no computador de quem desenvolve: nenhum dinheiro anda. */
export default function Planos({ d, prova, fazer }) {
  const { evento: { plano }, planos } = d, espera = d.compra?.esperando, paga = d.compra?.paga;
  const [indo, setIndo] = useState(null), titulo = useRef(null), deuCerto = useRef(null);
  // Tudo acontece no alto da tela: depois de cada passo, é para lá que a pessoa olha. Se não deu, ela fica onde estava,
  // a não ser que o botão tenha sumido. Sendo um efeito, não mexe em outra tela aberta enquanto a resposta não vinha.
  useEffect(() => {
    if (indo || deuCerto.current === null) return;
    if (deuCerto.current) scrollTo(0, 0);
    if (deuCerto.current || document.activeElement === document.body) titulo.current?.focus({ preventScroll: true });
    deuCerto.current = null;
  }, [indo]);
  // A resposta pode se perder no caminho e a compra mudar só quando a tela se atualiza: o botão que tinha o foco sai junto.
  const tinhaFoco = useRef(false), compra = `${espera?.id} ${paga?.id}`, antes = useRef(compra);
  useEffect(() => { if (antes.current === compra) return; antes.current = compra; if (tinhaFoco.current && document.activeElement === document.body) titulo.current?.focus({ preventScroll: true }); }, [compra]);
  if (!planos?.ligados) return <header className="cabeca-da-tela"><h1>Está tudo liberado<Pt /></h1><p>Hoje vocês usam o sistema inteiro, sem pagar nada.</p></header>;
  const passo = async (nome, caminho, campos, recado) => { if (indo) return; setIndo(nome); deuCerto.current = await fazer('/plano' + caminho, campos, { recado }); setIndo(null); };
  const daCompra = (nome, campos, recado) => passo(campos.resposta ?? nome, `/compras/${espera.id}/${nome}`, campos, recado);
  return (
    <>
      <header className="cabeca-da-tela" onFocus={(x) => { tinhaFoco.current = x.target !== titulo.current; }} onBlur={(x) => { if (x.relatedTarget) tinhaFoco.current = false; }}><h1 ref={titulo} tabIndex={-1}>Vocês têm o plano {nomeDoPlano[plano]}<Pt /></h1><p>{plano === 'FestaCompleta' ? 'É o mais completo. Está tudo liberado.' : 'O que ajuda a pagar a festa é de graça em todos. Os pagos cuidam do convite e das mesas.'}</p>
        {espera && <section className="compra-do-plano" aria-label="A compra que falta pagar"><h2>Falta pagar a {nomeDoPlano[espera.para]}</h2><p className="preco"><strong>{reais(espera.valor)}</strong> <small>uma vez só</small></p><p>Isto é um ensaio: nenhum dinheiro sai da conta de ninguém.</p>
          <div className="botoes"><button type="button" className="botao" aria-disabled={!!indo} onClick={() => daCompra('ensaio', { resposta: 'pago' }, `Agora vocês têm o plano ${nomeDoPlano[espera.para]}.`)}>{indo === 'pago' ? 'Confirmando' : 'Fazer de conta que paguei'}</button><button type="button" className="quieto" aria-disabled={!!indo} onClick={() => daCompra('ensaio', { resposta: 'recusado' })}>Fazer de conta que foi recusado</button><button type="button" className="quieto" aria-disabled={!!indo} onClick={() => daCompra('cancelar', {}, 'A compra foi cancelada.')}>Cancelar a compra</button></div></section>}
        {paga && <section key={paga.id} className="compra-do-plano" aria-label="Desistir da compra"><p>Mudaram de ideia sobre a {nomeDoPlano[paga.para]}? Até {diaLongo(paga.desisteAte)} vocês desistem e os {reais(paga.valor)} voltam inteiros.</p>
          <Apagar ocupado={!!indo} pergunta={`O plano volta a ser ${nomeDoPlano[paga.de]}. ${espera ? 'A compra que falta pagar é cancelada junto. ' : ''}Nada do que vocês guardaram é apagado.`} confirma="Desistir da compra" agir={() => passo('desistir', `/compras/${paga.id}/desistir`, {}, `O plano voltou a ser ${nomeDoPlano[paga.de]}.`)}>Desistir da compra</Apagar></section>}
        {(provandoVisual(d.evento.id) || prova) && <p className="pede-plano">O que vocês estavam provando continua guardado aqui. {provandoVisual(d.evento.id) && <a className="elo" href="#site">Voltar ao convite</a>} {prova && <a className="elo" href="#aparencia">Voltar às cores do painel</a>}</p>}</header>
      <CartoesDosPlanos precos={planos.precos} atual={plano} acao={(id) => { const valor = quantoPaga(planos.precos, plano, id); return <>
        {id === plano ? <p className="e-este">É o plano de vocês</p> : maiorOuIgual(plano, id) ? null : planos.teste && valor ? <button type="button" className={id === 'FestaCompleta' ? 'botao ouro' : 'quieto'} aria-disabled={!!indo} onClick={() => passo(id, '/comprar', { plano: id, valor }, 'Falta só pagar.')}>{indo === id ? 'Abrindo' : `Comprar por ${reais(valor)}`}</button> : <p className="e-este">A compra ainda não abriu</p>}
      </>; }} />
    </>
  );
}
