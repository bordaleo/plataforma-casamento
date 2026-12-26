import { useEffect, useRef, useState } from 'react';
import { reais, seFosseHoje } from '../lib/contas.js';
import { itens as exemplo, casal } from '../lib/exemplo.js';
import Regua from './Regua.jsx';

const POR_PESSOA = 16000;
const juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);

function Linha({ c, primeiro, subir, mudarValor }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.style.setProperty('--parte', c.item.valor ? c.usado / c.item.valor : 0); }, [c]);
  const jantar = c.item.id === 'jantar';
  const situacao = c.estado === 'coberto' ? 'Já cabe'
    : c.estado === 'em-parte' ? `${c.cobertas} de ${c.item.unidades} lugares`
    : c.estado === 'sem-valor' ? 'Ponham um valor' : 'Ainda não';
  return (
    <li ref={ref} data-estado={c.estado}>
      <strong>{c.item.nome}</strong>
      <span className="situacao">{situacao}</span>
      {jantar ? <span className="preco">{reais(c.item.valor)}</span>
        : <label className="preco">R$ <input inputMode="numeric" aria-label={`Preço: ${c.item.nome}`} value={(c.item.valor / 100).toLocaleString('pt-BR')}
            onChange={(e) => mudarValor(Math.min(9999999, Number(e.target.value.replace(/\D/g, ''))) * 100)} /></label>}
      <button type="button" disabled={primeiro} onClick={subir} aria-label={`Subir ${c.item.nome} na ordem`}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16V4M4.5 9.5 10 4l5.5 5.5" /></svg></button>
    </li>
  );
}

export default function NossosNumeros() {
  const [guardado, setGuardado] = useState(casal.guardado);
  const [pessoas, setPessoas] = useState(90);
  const [lista, setLista] = useState(() => exemplo.map((i) => ({ ...i, contratado: false })));
  const itens = lista.map((i) => (i.id === 'jantar' ? { ...i, unidades: pessoas, valor: pessoas * POR_PESSOA } : i));
  const festa = seFosseHoje(guardado, itens);

  const prontos = festa.itens.filter((c) => c.estado === 'coberto').map((c) => (c.item.id === 'jantar' ? `jantar para ${pessoas}` : c.item.nome.toLowerCase().replace('dj', 'DJ')));
  const parte = festa.itens.find((c) => c.estado === 'em-parte');
  if (parte) prontos.push(`${parte.cobertas} ${parte.cobertas === 1 ? 'lugar' : 'lugares'} no jantar`);
  const p = festa.proximo;
  const seguinte = !p ? `Coube tudo, e ainda sobram ${reais(festa.sobra)}.`
    : p.item.id === 'jantar' ? `Com mais ${reais(p.falta)}, mais uma pessoa ganha lugar.`
    : `Com mais ${reais(p.falta)}, entra: ${p.item.nome.toLowerCase().replace('dj', 'DJ')}.`;
  const subir = (n) => setLista((l) => { const x = [...l]; [x[n - 1], x[n]] = [x[n], x[n - 1]]; return x; });

  return (
    <section className="numeros" id="nossos-numeros">
      <div className="lado">
        <h2>Agora com os <em>números de vocês</em></h2>
        <Regua nome="Já guardamos" valor={guardado / 100} min={0} max={60000} passo={100} mostrar={(v) => reais(v * 100)} mudar={(v) => setGuardado(v * 100)} />
        <Regua nome="Queremos chamar" valor={pessoas} min={10} max={250} passo={5} mostrar={(v) => `${v} pessoas`} mudar={setPessoas} />
        <div className="resposta" aria-live="polite">
          <p>{prontos.length ? <>Hoje já cabe: <strong>{juntar(prontos)}.</strong></> : <strong>Guardem o primeiro valor e a festa começa aqui.</strong>}</p>
          <p>{seguinte}</p>
        </div>
        <a className="botao" href="/criar-conta">Guardar esta conta</a>
      </div>
      <div className="fila">
        <p className="miudo">Os preços são exemplos, com jantar a R$ 160 por pessoa. Troquem pelos de vocês e subam o que importa mais.</p>
        <ol>{festa.itens.map((c, n) => <Linha key={c.item.id} c={c} primeiro={n === 0} subir={() => subir(n)}
          mudarValor={(valor) => setLista((l) => l.map((i) => (i.id === c.item.id ? { ...i, valor } : i)))} />)}</ol>
      </div>
    </section>
  );
}
