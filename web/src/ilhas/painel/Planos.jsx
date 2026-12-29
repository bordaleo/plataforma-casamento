import { useRef, useState } from 'react';
import { reais } from '../../lib/contas.js';
import { diaLongo } from '../../lib/frases.js';
import { maiorOuIgual, nomeDoPlano, quantoPaga } from '../../lib/planos.js';
import CartoesDosPlanos from '../CartoesDosPlanos.jsx';
import { Pt } from '../Marca.jsx';
import { Apagar } from './Janela.jsx';
import { provandoVisual } from './NossoSite.jsx';

/** Os planos, para quem já está dentro. A compra é um ensaio, só no computador de quem desenvolve: nenhum dinheiro anda. */
export default function Planos({ d, prova, fazer, agir }) {
  const { evento: { plano }, planos, compra } = d, [indo, setIndo] = useState(null), titulo = useRef(null);
  if (!planos?.ligados) return <header className="cabeca-da-tela"><h1>Está tudo liberado<Pt /></h1><p>Hoje vocês usam o sistema inteiro, sem pagar nada.</p></header>;
  // Tudo acontece no alto da tela: depois de cada passo, é para lá que a pessoa olha.
  const subir = () => { scrollTo(0, 0); titulo.current?.focus({ preventScroll: true }); };
  const passo = async (nome, caminho, campos, recado) => { setIndo(nome); const foi = await fazer('/plano' + caminho, campos, { recado }); setIndo(null); if (foi) subir(); };
  const daCompra = (nome, campos, recado) => passo(campos?.resposta ?? nome, `/compras/${compra.id}/${nome}`, campos, recado);
  return (
    <>
      <header className="cabeca-da-tela"><h1 ref={titulo} tabIndex={-1}>Vocês têm o plano {nomeDoPlano[plano]}<Pt /></h1><p>{plano === 'FestaCompleta' ? 'É o mais completo. Está tudo liberado.' : 'O que ajuda a pagar a festa é de graça em todos. Os pagos cuidam do convite e das mesas.'}</p>
        {compra && !compra.paga && <section className="compra" aria-label="A compra de vocês"><h2>Falta pagar a {nomeDoPlano[compra.para]}</h2><p className="preco"><strong>{reais(compra.valor)}</strong> <small>uma vez só</small></p><p>Isto é um ensaio: nenhum dinheiro sai da conta de ninguém.</p>
          <div className="botoes"><button type="button" className="botao" disabled={!!indo} onClick={() => daCompra('ensaio', { resposta: 'pago' }, `Agora vocês têm o plano ${nomeDoPlano[compra.para]}.`)}>{indo === 'pago' ? 'Confirmando' : 'Fazer de conta que paguei'}</button><button type="button" className="quieto" disabled={!!indo} onClick={() => daCompra('ensaio', { resposta: 'recusado' })}>Fazer de conta que foi recusado</button><button type="button" className="quieto" disabled={!!indo} onClick={() => daCompra('cancelar', {}, 'A compra foi cancelada.')}>Cancelar a compra</button></div></section>}
        {compra?.paga && <section className="compra" aria-label="A compra de vocês"><p>Mudaram de ideia? Até {diaLongo(compra.desisteAte)} vocês desistem e os {reais(compra.valor)} voltam inteiros.</p>
          <Apagar pergunta={`O plano volta a ser ${nomeDoPlano[compra.de]}. Nada do que vocês guardaram é apagado.`} confirma="Desistir da compra" agir={async () => { await agir(`/plano/compras/${compra.id}/desistir`, {}, { recado: `O plano voltou a ser ${nomeDoPlano[compra.de]}.`, manter: true }); subir(); }}>Desistir da compra</Apagar></section>}
        {(provandoVisual(d.evento.id) || prova) && <p className="pede-plano">O que vocês estavam provando continua guardado aqui. {provandoVisual(d.evento.id) && <a className="elo" href="#site">Voltar ao convite</a>} {prova && <a className="elo" href="#aparencia">Voltar às cores do painel</a>}</p>}</header>
      <CartoesDosPlanos precos={planos.precos} atual={plano} acao={(id) => { const valor = quantoPaga(planos.precos, plano, id); return <>
        {id === plano ? <p className="e-este">É o plano de vocês</p> : maiorOuIgual(plano, id) ? null : planos.teste && valor ? <button type="button" className={id === 'FestaCompleta' ? 'botao ouro' : 'quieto'} disabled={!!indo} onClick={() => passo(id, '/comprar', { plano: id, valor }, 'Falta só pagar.')}>{indo === id ? 'Abrindo' : `Comprar por ${reais(valor)}`}</button> : <p className="e-este">A compra ainda não abriu</p>}
      </>; }} />
    </>
  );
}
