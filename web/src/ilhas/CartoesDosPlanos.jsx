import '../estilos/planos.css';
import { reais } from '../lib/contas.js';
import { maiorOuIgual, nomeDoPlano, planos, promessas, quantoPaga } from '../lib/planos.js';

/** Os três planos lado a lado, no site e no painel. `atual` é o plano do casal; `acao` devolve o que vai embaixo de cada um. */
export default function CartoesDosPlanos({ precos, atual, acao }) {
  return (
    <>
      <div className="planos-lado-a-lado">{planos.map(({ id, frase, tem }) => {
        const cheio = quantoPaga(precos, 'Gratis', id), paga = atual ? quantoPaga(precos, atual, id) : cheio, ja = atual && maiorOuIgual(atual, id);
        return <article key={id} className="cartao-do-plano" data-plano={id}>
          <header><h3>{nomeDoPlano[id]}</h3>{id === 'FestaCompleta' && <span className="selo">Recomendado</span>}</header>
          {id === 'Gratis' ? <p className="preco"><strong>R$ 0</strong></p> : cheio != null && <p className="preco"><strong>{reais(cheio)}</strong> <small>uma vez só</small></p>}
          <p className="frase">{frase}</p>
          <ul>{tem.slice(0, 4).map((x) => <li key={x}>{x}</li>)}</ul>{tem.length > 4 && <details><summary>Ver tudo o que tem</summary><ul>{tem.slice(4).map((x) => <li key={x}>{x}</li>)}</ul></details>}
          <div className="acao">{!ja && paga != null && paga < cheio && <p>Vocês já têm o {nomeDoPlano[atual]}: pagam só a diferença, {reais(paga)}.</p>}{acao(id)}</div>
        </article>;
      })}</div>
      <ul className="promessas-dos-planos">{promessas.map((x) => <li key={x}>{x}</li>)}</ul>
    </>
  );
}
