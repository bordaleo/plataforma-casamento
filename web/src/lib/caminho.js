// A contagem para o grande dia e o que há marcado até lá.
import { reais } from './contas.js';
import { contagem } from './festa.js';

const umDia = 864e5, emDias = (iso) => Date.parse(iso) / umDia;
/** O número grande da tela inicial. Meses inteiros enquanto houver; depois, dias. */
export function contagemDoDia(hoje, data, mesesInteiros) {
  if (!data) return null;
  const dias = emDias(data) - emDias(hoje);
  if (dias < 0) return { grande: 'Casados', dias };
  if (!dias) return { grande: 'É hoje', dias };
  if (dias === 1) return { grande: 'É amanhã', dias };
  const n = mesesInteiros || dias;
  return { antes: n === 1 ? 'Falta' : 'Faltam', grande: `${n} ${mesesInteiros ? (n === 1 ? 'mês' : 'meses') : 'dias'}`, dias, sabados: sabadosAte(hoje, data) };
}
/** Quantos sábados há depois de hoje e antes da festa. */
export function sabadosAte(hoje, data) {
  const primeiro = emDias(hoje) + 1, falta = (6 - new Date(primeiro * umDia).getUTCDay() + 7) % 7, ultimo = emDias(data) - 1;
  return Math.max(0, Math.floor((ultimo - primeiro - falta) / 7) + 1);
}

/** O que já tem data marcada, do mais perto para o mais longe. Termina no grande dia. */
export function caminhoAte(d, s, quantos = 5) {
  const e = d.evento, l = [], antesDaFesta = (iso) => !(e.data >= d.hoje) || iso <= e.data;
  for (const f of d.fornecedores ?? []) if (f.reuniaoDia >= d.hoje && antesDaFesta(f.reuniaoDia) && f.situacao !== 'Descartado') l.push({ dia: f.reuniaoDia, titulo: `Reunião com ${f.nome}`, texto: [d.itens.find((i) => i.id === f.itemId)?.nome, f.reuniaoHora].filter(Boolean).join(', '), faz: { abrir: { tipo: 'reuniao', id: f.id } } });
  for (const p of s.abertas) if (p.vencimento >= d.hoje && antesDaFesta(p.vencimento)) l.push({ dia: p.vencimento, titulo: `Pagar ${p.item}`, texto: reais(p.valor), faz: { ir: 'pagar' } });
  if (e.confirmarAte >= d.hoje && contagem(d.convites).faltam) l.push({ dia: e.confirmarAte, titulo: 'Último dia para confirmar', texto: 'Os convidados respondem até este dia', faz: { ir: 'convidados' } });
  l.sort((a, b) => a.dia.localeCompare(b.dia));
  const mostra = l.slice(0, quantos), comAno = (iso, texto) => (emDias(iso) - emDias(d.hoje) > 300 ? [texto, `em ${iso.slice(0, 4)}`] : [texto]).filter(Boolean).join(', ').replace(/^e/, 'E');
  if (mostra.length && e.data > d.hoje) mostra.push({ dia: e.data, titulo: 'O grande dia', texto: [e.hora, e.local].filter(Boolean).join(', '), festa: true, faz: { ir: 'festa' } });
  return mostra.map((x) => ({ ...x, texto: comAno(x.dia, x.texto) }));
}
