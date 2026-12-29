import { nomeDoSalao } from '../../lib/versoes.js';
import { temPlano } from '../../lib/planos.js';

/** Qual salão está na tela. O que vale para o convidado vem sempre primeiro, e fica dito quando a tela mostra outro. */
export function Versoes({ d, aberta, trocar, abrir, vai }) {
  const pode = temPlano(d, 'FestaCompleta'), vale = nomeDoSalao(d.evento), v = d.versoes.find((x) => x.id === aberta);
  const nova = () => abrir(pode ? { tipo: 'versao-nova', abriu: trocar } : { tipo: 'subir', motivo: 'versoes', plano: 'FestaCompleta' });
  if (!d.versoes.length) return <p className="uma-versao"><button type="button" className="quieto" onClick={nova}>Experimentar outra versão do salão</button></p>;
  return (
    <section className="versoes" data-rascunho={v ? '' : undefined}>
      <div className="versoes-fila" role="group" aria-label="Versões do salão">
        {[{ id: null, nome: vale }, ...d.versoes].map((x) => <button key={x.id ?? 'vale'} type="button" aria-pressed={x.id === (v?.id ?? null)} onClick={() => trocar(x.id)}>{x.nome}{!x.id && <small>é a que vale</small>}</button>)}
        <button type="button" className="versoes-nova" onClick={nova}>Mais uma</button></div>
      {v ? <div className="versoes-sobre"><p>{pode ? <>Vocês estão em “{v.nome}”. Podem mexer à vontade. O convidado e o buffet continuam vendo “{vale}”.</> : <>Esta versão está guardada. Para mexer nela, ela pede o plano Festa Completa.</>}</p>
        <div className="botoes"><button type="button" className="botao" onClick={() => abrir(pode ? { tipo: 'versao-usar', id: v.id, vai, usou: () => trocar(null) } : { tipo: 'subir', motivo: 'versoes', plano: 'FestaCompleta' })}>Usar esta versão</button><button type="button" className="quieto" onClick={() => abrir({ tipo: 'versao-nome', id: v.id, vai, apagou: () => trocar(null) })}>Nome e apagar</button></div></div>
        : <button type="button" className="elo" onClick={() => abrir({ tipo: 'versao-nome' })}>Mudar o nome de “{vale}”</button>}
    </section>
  );
}
