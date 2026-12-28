import { useState } from 'react';
import { reais } from '../../lib/contas.js';
import { agora } from '../../lib/agora.js';
import { caminhoAte, contagemDoDia } from '../../lib/caminho.js';
import { contagem, doisNomes } from '../../lib/festa.js';
import { quemProcurar } from '../../lib/fornecedores.js';
import { diaDaSemana, oQueCabe } from '../../lib/frases.js';
import { semPagarDeNovo } from '../../lib/pagamento.js';
import { Pt } from '../Marca.jsx';
import { Folhinha, Icone, Trilha } from './pecas.jsx';

/** O que rende por mês, sem escrever "R$ 0" quando são centavos. */
export const rendimento = (c) => (c < 100 ? 'menos de R$ 1' : `uns ${porAlto(c)}`);
export const porAlto = (c) => reais(c >= 100000 ? Math.floor(c / 1000) * 1000 : Math.floor(c / 100) * 100);
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);

/** O casal, quanto falta para o dia e uma coisa para fazer. Embaixo, uma porta para cada parte do sistema. */
export default function Inicio({ d, s, cara, abrir, ir, pagar, fazer }) {
  const [marcou, setMarcou] = useState(false), e = d.evento, a = semPagarDeNovo(agora(d, s), marcou), conta = contagemDoDia(d.hoje, e.data, s.mesesDeCaixa), nomes = doisNomes(e.nome), caminho = caminhoAte(d, s), gente = contagem(d.convites);
  const seguir = (f) => (f.pagar ? (setMarcou(true), pagar(f.pagar, true)) : f.ir ? ir(f.ir) : abrir(f.abrir));
  const cabe = oQueCabe(s.festa), procurar = quemProcurar(d, s.mesesDeCaixa), avaliando = d.fornecedores.filter((f) => f.situacao !== 'Descartado').length;
  const portas = [
    { id: 'dinheiro', tecla: 'd', nome: 'Dinheiro', titulo: `${reais(s.guardado)} guardados`, texto: e.meta ? <Trilha parte={Math.max(0, Math.min(1, s.guardado / e.meta))} /> : null, fim: e.meta ? (s.falta ? `A meta é ${reais(e.meta)}` : 'A meta inteira') : 'Vejam aonde esse dinheiro chega', faz: 'Guardar dinheiro', vai: () => abrir({ tipo: 'aporte' }) },
    { id: 'festa', tecla: 'f', nome: 'Festa', foto: 'mesa-longa', titulo: cabe ? `Já dá para ${cabe}` : d.itens.length ? 'O primeiro item está chegando' : 'O que não pode faltar?', faz: 'Ver a festa', vai: () => ir('festa') },
    { id: 'fornecedores', tecla: 'n', nome: 'Fornecedores', foto: 'fotografa', titulo: avaliando ? `${avaliando} ${avaliando === 1 ? 'opção' : 'opções'} na mesa` : 'Comparem antes de fechar', fim: procurar[0] && `Falta escolher: ${procurar.slice(0, 2).map((x) => x.item.nome).join(', ')}`, faz: 'Ver e preparar reuniões', vai: () => ir('fornecedores') },
    { id: 'convidados', tecla: 'c', nome: 'Convidados', foto: 'amigos-mesa', titulo: gente.vao ? `${gente.vao} ${gente.vao === 1 ? 'pessoa vai' : 'pessoas vão'}` : gente.total ? `${gente.total} ${gente.total === 1 ? 'pessoa' : 'pessoas'} na lista` : 'Quem não pode faltar?', fim: gente.faltam > 0 && `${gente.faltam} ainda não ${gente.faltam === 1 ? 'respondeu' : 'responderam'}`, faz: gente.total ? 'Ver a lista' : 'Começar a lista', vai: () => ir('convidados') },
  ].filter((p) => !cara['sem' + p.tecla]);
  return (
    <>
      <section className="grande-dia no-vinho" data-foto={e.foto ? '' : undefined} data-curto={conta && !conta.antes ? '' : undefined}>
        <div className="grande-dia-foto">{e.foto ? <img src={e.foto} alt="" /> : null}
          <label className="escolher"><Icone nome="foto" />{e.foto ? 'Trocar a foto' : 'Pôr a foto de vocês'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(x) => { const foto = x.target.files[0]; x.target.value = ''; if (foto) fazer('/foto', { foto }); }} /></label></div>
        <div className="grande-dia-texto">
          <p className="grande-dia-nomes">{nomes.length === 2 ? <>{nomes[0]} <i>e</i> {nomes[1]}</> : nomes[0]}</p>
          <h1>{conta ? <>{conta.antes && <small>{conta.antes} </small>}<strong>{conta.grande}</strong>{conta.antes && <small> para o grande dia</small>}</> : <strong>Quando vai ser?</strong>}</h1>
          {e.data && <p>{maiuscula(diaDaSemana(e.data))}{e.local && `, em ${e.local}`}.{conta.sabados > 1 && ` São ${conta.sabados} sábados até lá.`}</p>}
          <div className="botoes">{!e.data && <button className="botao ouro" onClick={() => abrir({ tipo: 'ajustes' })}>Escolher a data</button>}{e.data && <button className="quieto" onClick={() => abrir({ tipo: 'ajustes' })}>Mudar data ou nomes</button>}<a className="quieto" href={d.exemplo ? '/casamento' + (e.visual ? '?' + e.visual : '') : `/casamento?como=${e.id}`} target="_blank" rel="noreferrer">Ver o nosso convite</a><a className="quieto" href="#aparencia">Mudar as cores</a></div>
        </div>
      </section>
      <section className="agora no-ouro">{a ? <><div><h2>{a.titulo}{!/[?]$/.test(a.titulo) && <Pt />}</h2><p>{a.texto}</p></div><button className="botao" onClick={() => seguir(a.faz)}>{a.botao}</button></> : <div><h2>Tudo em dia<Pt /></h2><p>Nada para resolver hoje. Vão namorar.</p></div>}</section>
      {portas.length > 0 && <ul className="portas">{portas.map((p) => <li key={p.id} data-porta={p.id} className="no-vinho">{p.foto && <img src={`/fotos/${p.foto}-1280.webp`} alt="" loading="lazy" />}
        <a href={`#${p.id}`}><span>{p.nome}</span><h2>{p.titulo}</h2></a>{p.texto}{p.fim && <p>{p.fim}</p>}<button className="botao" onClick={p.vai}>{p.faz}</button></li>)}</ul>}
      {caminho.length > 1 && !cara.semk && <section className="caminho"><h2>O caminho até lá<Pt /></h2><ol>{caminho.map((c, n) => <li key={n} data-festa={c.festa ? '' : undefined}><button onClick={() => seguir(c.faz)}><Folhinha data={c.dia} /><strong>{c.titulo}</strong>{c.texto && <span>{c.texto}</span>}</button></li>)}</ol></section>}
    </>
  );
}
