import { useEffect, useRef, useState } from 'react';
import { historico, reais } from '../../lib/contas.js';
import { nomeDoMes } from '../PodemosFechar.jsx';
import { porAlto } from './Inicio.jsx';

const A = 300, TOPO = 34, BASE = 30;

/** O que já juntaram (linha cheia) e para onde vai se continuarem (tracejada), até a meta. */
export default function Curva({ d, s }) {
  const caixa = useRef(null), [L, setL] = useState(0), [mira, setMira] = useState(null);
  useEffect(() => { const o = new ResizeObserver(([x]) => setL(Math.round(x.contentRect.width))); o.observe(caixa.current); return () => o.disconnect(); }, []);
  const antes = historico(d.aportes, d.hoje), pontos = [...antes, ...s.projecao.slice(1)], inicio = new Date(d.hoje + 'T12:00:00'), meta = d.evento.meta;
  const teto = Math.max(meta, ...pontos.map((p) => p.junto)) * 1.04 || 1, n = pontos.length - 1 || 1;
  const x = (i) => 8 + (i / n) * (L - 16), y = (v) => TOPO + (1 - Math.max(0, v) / teto) * (A - TOPO - BASE);
  const linha = (l, de) => l.map((p, i) => `${i ? 'L' : 'M'}${x(i + de).toFixed(1)} ${y(p.junto).toFixed(1)}`).join('');
  const hoje = antes.length - 1, passo = Math.ceil(pontos.length / Math.max(3, L / 90)), i = mira ?? hoje, p = pontos[i];
  const rotulo = (k) => `${nomeDoMes(inicio, pontos[k].mes, 'long')} de ${new Date(inicio.getFullYear(), inicio.getMonth() + pontos[k].mes, 1).getFullYear()}`;
  const mover = (e) => { const r = caixa.current.getBoundingClientRect(); setMira(Math.max(0, Math.min(n, Math.round(((e.clientX - r.left - 8) / (r.width - 16)) * n)))); };
  return (
    <figure className="curva">
      <figcaption aria-hidden="true"><strong>{p.mes > 0 ? `cerca de ${porAlto(p.junto)}` : reais(p.junto)}</strong> <span>{p.mes === 0 ? (s.pagoDaqui > 0 ? 'juntados até hoje, contando o que já pagaram' : 'hoje') : rotulo(i)}{p.mes > 0 && `, se continuarem assim${s.pagoDaqui > 0 ? ', contando o que já pagaram' : ''}`}</span></figcaption>
      <div ref={caixa} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setMira(null)}>
        {L > 0 && <svg width={L} height={A} aria-hidden="true">
          <path className="curva-area" d={`${linha(pontos, 0)}L${x(n)} ${A - BASE}L${x(0)} ${A - BASE}Z`} />
          <line className="curva-base" x1="0" x2={L} y1={A - BASE} y2={A - BASE} />
          {meta > 0 && <><line className="curva-meta" x1="0" x2={L} y1={y(meta)} y2={y(meta)} /><text x="0" y={y(meta) - 9}>Meta: {reais(meta)}</text></>}
          <path className="curva-linha" d={linha(antes, 0)} />
          {s.projecao.length > 1 && <path className="curva-linha a-vir" d={linha(s.projecao, hoje)} />}
          <line className="curva-mira" x1={x(i)} x2={x(i)} y1={y(p.junto)} y2={A - BASE} />
          <circle cx={x(i)} cy={y(p.junto)} r="8" />
          {pontos.map((q, k) => k % passo === 0 && <text key={k} x={x(k)} y={A - 8} textAnchor={k ? (k > n - 1 ? 'end' : 'middle') : 'start'}>{nomeDoMes(inicio, q.mes, 'short')}</text>)}
        </svg>}
      </div>
      <ol className="so-leitor">{pontos.map((q, k) => <li key={k}>{rotulo(k)}: {q.mes > 0 ? 'estimativa de ' : ''}{reais(q.junto)}</li>)}</ol>
    </figure>
  );
}
