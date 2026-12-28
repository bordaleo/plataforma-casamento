/** As caras que o convite pode ter. Cada uma muda letra, cor e composição; o conteúdo é sempre o mesmo. */
export const visuais = [
  { id: 'cartaz', nome: 'Cartaz', frase: 'Colorido e direto' },
  { id: 'classico', nome: 'Clássico', frase: 'Papel, moldura e retrato oval' },
  { id: 'azulejo', nome: 'Azulejo', frase: 'Azul, branco e geometria' },
  { id: 'jornal', nome: 'Jornal', frase: 'O casamento na primeira página' },
  { id: 'cinema', nome: 'Cinema', frase: 'Cartaz de filme, para festa à noite' },
  { id: 'cor', nome: 'Nossa cor', frase: 'A cor do casal no convite inteiro' },
];
export const visualDe = (id) => (visuais.find((v) => v.id === id) ?? visuais[0]).id;

/** Cores prontas para o visual "Nossa cor". O casal também pode pôr qualquer outra. */
export const cores = [
  { nome: 'Terracota', cor: '#b4532f' }, { nome: 'Marsala', cor: '#7d2a35' }, { nome: 'Rosa-queimado', cor: '#b0636b' }, { nome: 'Mostarda', cor: '#d39a2a' }, { nome: 'Champanhe', cor: '#d8c3a0' },
  { nome: 'Verde-oliva', cor: '#6b7345' }, { nome: 'Esmeralda', cor: '#0f5c47' }, { nome: 'Azul-serenidade', cor: '#8fa9c9' }, { nome: 'Azul-marinho', cor: '#1f2f55' }, { nome: 'Lavanda', cor: '#a99ac7' },
];
/** Só aceita cor no formato #rrggbb: o valor vem do endereço e vai para o estilo da página. */
export const corDe = (x) => { const h = String(x ?? '').toLowerCase().replace(/^#/, ''); return /^[0-9a-f]{6}$/.test(h) ? '#' + h : cores[0].cor; };

const canais = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const misturar = (a, b, t) => { const y = canais(b); return '#' + canais(a).map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const luz = (h) => { const [r, g, b] = canais(h).map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)]; return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/** Vai puxando a cor para o preto ou para o branco até dar para ler sobre todos os fundos. */
const ateLer = (cor, alvo, fundos, minimo) => { for (let t = 0; t < 1; t += .04) { const c = misturar(cor, alvo, t); if (fundos.every((f) => contraste(c, f) >= minimo)) return c; } return alvo; };

/** De uma cor só saem todas as outras, sempre com leitura garantida, seja a cor clara ou escura. */
export function tonsDe(escolhida) {
  const cor = corDe(escolhida), clara = misturar(cor, '#ffffff', .82), papel = misturar(cor, '#ffffff', .97);
  const alvo = contraste('#ffffff', cor) >= 4.5 ? '#ffffff' : '#000000';
  return { cor, clara, papel, sobre: ateLer(misturar(cor, alvo, .8), alvo, [cor], 4.5), escura: ateLer(cor, '#000000', [clara, papel], 10), viva: ateLer(cor, '#000000', [clara, papel], 4.5) };
}
export const pintar = (el, cor) => { for (const [nome, valor] of Object.entries(tonsDe(cor))) el.style.setProperty(`--casal-${nome}`, valor); };
