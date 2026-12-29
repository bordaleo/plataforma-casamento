import { useState } from 'react';
import { reais } from '../../lib/contas.js';
import { agora } from '../../lib/agora.js';
import { caminhoAte, contagemDoDia } from '../../lib/caminho.js';
import { contagem, doisNomes } from '../../lib/festa.js';
import { quemProcurar } from '../../lib/fornecedores.js';
import { diaDaSemana, noBanco, oQueCabe } from '../../lib/frases.js';
import { quandoVence, semPagarDeNovo } from '../../lib/pagamento.js';
import { Pt } from '../Marca.jsx';
import { Folhinha, Icone, Trilha } from './pecas.jsx';

/** O que rende por mês, sem escrever "R$ 0" quando são centavos. */
export const rendimento = (c) => (c < 100 ? 'menos de R$ 1' : `uns ${porAlto(c)}`);
export const porAlto = (c) => reais(c >= 100000 ? Math.floor(c / 1000) * 1000 : Math.floor(c / 100) * 100);
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);

/** O casal, quanto falta para o dia e uma coisa para fazer. Depois, o dinheiro e uma porta para cada parte do sistema. */
export default function Inicio({ d, s, cara, abrir, ir, pagar, fazer }) {
  const [marcadas, setMarcadas] = useState([]), e = d.evento, a = semPagarDeNovo(agora(d, s), d.itens.some((i) => i.parcelas.some((x) => x.pagoEm && marcadas.includes(x.id)))), conta = contagemDoDia(d.hoje, e.data, s.mesesDeCaixa), nomes = doisNomes(e.nome), caminho = caminhoAte(d, s, 3), gente = contagem(d.convites);
  const seguir = (f) => (f.pagar ? (setMarcadas((l) => [...l, f.pagar]), pagar(f.pagar, true)) : f.ir ? ir(f.ir) : abrir(f.abrir));
  const cabe = oQueCabe(s.festa), procurar = quemProcurar(d, s.mesesDeCaixa), emAberto = d.fornecedores.filter((f) => f.situacao !== 'Descartado' && procurar.some((x) => x.item.id === f.itemId)), conversando = emAberto.filter((f) => f.situacao === 'Conversando').length, p = s.abertas[0];
  const portas = [
    { id: 'festa', tecla: 'f', nome: 'Festa', foto: 'mesa-longa', titulo: cabe ? `Já dá para ${cabe}` : d.itens.length ? 'O primeiro item está chegando' : 'O que não pode faltar?' },
    { id: 'fornecedores', tecla: 'n', nome: 'Fornecedores', foto: 'fotografa', titulo: procurar[0]?.tem === 0 ? `Falta escolher: ${procurar[0].item.nome}` : conversando ? `${conversando} ${conversando === 1 ? 'fornecedor' : 'fornecedores'} em conversa` : emAberto.length ? `${emAberto.length} ${emAberto.length === 1 ? 'fornecedor' : 'fornecedores'} em vista` : d.fornecedores.length ? 'Todos escolhidos' : 'Comparem antes de fechar' },
    { id: 'convidados', tecla: 'c', nome: 'Convidados', foto: 'amigos-mesa', titulo: gente.vao ? `${gente.vao} ${gente.vao === 1 ? 'pessoa vai' : 'pessoas vão'}` : gente.total ? `${gente.total} ${gente.total === 1 ? 'pessoa' : 'pessoas'} na lista` : 'Quem não pode faltar?' },
  ].filter((x) => !cara['sem' + x.tecla]);
  // Um valor com centavos não cabe em meia tela de celular: aí os dois cartões ficam um embaixo do outro.
  const guardado = reais(noBanco(s)), aPagar = s.comprometido ? reais(s.comprometido) : 'Nada';
  return (
    <>
      <section className="grande-dia no-vinho" data-foto={e.foto ? '' : undefined} data-curto={!conta?.antes ? '' : undefined}>
        <div className="grande-dia-foto">{e.foto ? <img src={e.foto} alt="" /> : null}
          <label className="escolher"><Icone nome="foto" /><span>{e.foto ? 'Trocar a foto' : 'Pôr a foto de vocês'}</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(x) => { const foto = x.target.files[0]; x.target.value = ''; if (foto) fazer('/foto', { foto }); }} /></label></div>
        <div className="grande-dia-texto">
          <p className="grande-dia-nomes">{nomes.length === 2 ? <>{nomes[0]} <i>e</i> {nomes[1]}</> : nomes[0]}</p>
          <h1>{conta ? <>{conta.antes && <small>{conta.antes} </small>}<strong>{conta.grande}</strong>{conta.antes && <small> para o grande dia</small>}</> : <strong>Quando vai ser?</strong>}</h1>
          {e.data ? <p>{maiuscula(diaDaSemana(e.data))}{e.local && `, em ${e.local}`}. <button type="button" className="elo" onClick={() => abrir({ tipo: 'ajustes' })}>Mudar</button></p> : <button className="botao ouro" onClick={() => abrir({ tipo: 'ajustes' })}>Escolher a data</button>}
        </div>
      </section>
      <section className="agora">{a ? <><div><h2>{a.titulo}{!/[?]$/.test(a.titulo) && <Pt />}</h2><p>{a.texto}</p></div><button className="botao ouro" onClick={() => seguir(a.faz)}>{a.botao}</button></> : <div><h2>Tudo em dia<Pt /></h2><p>Nada para resolver hoje. Vão namorar.</p></div>}</section>
      {!cara.semd && <div className="dois-dinheiros" data-longo={Math.max(guardado.length, aPagar.length) > 9 ? '' : undefined}>
        <section><a href="#dinheiro"><span>Guardado</span><strong>{guardado}</strong></a>
          {e.meta ? <><Trilha parte={Math.max(0, Math.min(1, s.guardado / e.meta))} /><p>{!s.falta ? 'Chegaram à meta' : s.pagoDaqui > 0 && !s.semOrigem ? `Com o que já pagaram, ${reais(s.guardado)} da meta de ${reais(e.meta)}` : `A meta é ${reais(e.meta)}`}</p></> : <p>Vejam aonde esse dinheiro chega</p>}
          <button className="quieto" onClick={() => abrir({ tipo: 'aporte' })}><Icone nome="mais" />Guardar dinheiro</button></section>
        <section><a href="#pagar"><span>A pagar</span><strong>{aPagar}</strong></a>
          <p data-atrasada={p && p.vencimento < d.hoje ? '' : undefined}>{p ? `${p.item}, ${reais(p.valor)}, ${quandoVence(d.hoje, p.vencimento)}` : 'Nenhuma parcela em aberto'}</p>
          <button className="quieto" onClick={() => abrir({ tipo: 'pagamento' })}><Icone nome="certo" />Registrar pagamento</button></section></div>}
      {portas.length > 0 && <ul className="portas">{portas.map((x) => <li key={x.id} data-porta={x.id}><a href={`#${x.id}`}><img src={`/fotos/${x.foto}-1280.webp`} alt="" loading="lazy" /><span>{x.nome}</span><strong>{x.titulo}</strong><Icone nome="seta" /></a></li>)}</ul>}
      {caminho.length > 1 && !cara.semk && <section className="caminho"><h2>O caminho até lá<Pt /></h2><ol>{caminho.map((c, n) => <li key={n} data-festa={c.festa ? '' : undefined}><button onClick={() => seguir(c.faz)}><Folhinha data={c.dia} /><strong>{c.titulo}</strong>{c.texto && <span>{c.texto}</span>}</button></li>)}</ol></section>}
    </>
  );
}
