/** As caras que o convite pode ter. A primeira é o nosso modelo: vale para quem ainda não escolheu. Cada uma muda letra, cor e composição; o conteúdo é sempre o mesmo. */
export const visuais = [
  { id: 'cor', nome: 'Nossa cor', frase: 'A cor do casal no convite inteiro' },
  { id: 'cartaz', nome: 'Cartaz', frase: 'Colorido e direto' },
  { id: 'classico', nome: 'Clássico', frase: 'Papel, moldura e retrato oval' },
  { id: 'azulejo', nome: 'Azulejo', frase: 'Azul, branco e geometria' },
  { id: 'jornal', nome: 'Jornal', frase: 'O casamento na primeira página' },
  { id: 'cinema', nome: 'Cinema', frase: 'Cartaz de filme, para festa à noite' },
];

/** O que o casal ajusta no visual "Nossa cor". A primeira opção de cada lista é a que vale quando ninguém escolheu. */
export const ajustes = {
  montagem: { nome: 'Montagem', opcoes: [['lado', 'Foto no meio'], ['moldura', 'Foto na moldura'], ['cheia', 'Foto inteira'], ['letras', 'Só os nomes']] },
  letra: { nome: 'Letra', opcoes: [['moderna', 'Moderna'], ['classica', 'Clássica'], ['delicada', 'Delicada'], ['marcante', 'Marcante'], ['revista', 'Revista'], ['alta', 'Alta']] },
  foto: { nome: 'Recorte da foto', opcoes: [['reta', 'Reta'], ['arco', 'Arco'], ['oval', 'Oval'], ['macia', 'Cantos macios']] },
  estampa: { nome: 'Fundo', opcoes: [['liso', 'Liso'], ['listras', 'Listras'], ['xadrez', 'Xadrez'], ['pontos', 'Pontos']] },
  entre: { nome: 'Entre os nomes', opcoes: [['e', 'e'], ['ecom', '&'], ['mais', '+']] },
  botao: { nome: 'Botões', opcoes: [['reto', 'Retos'], ['redondo', 'Redondos']] },
};
export const visualDe = (id) => (visuais.find((v) => v.id === id) ?? visuais[0]).id;

/** O visual cabe em um texto curto, igual no endereço e no banco: "visual=cor&cor=1f2f55&letra=classica". O que não se conhece vira o padrão. */
export function lerVisual(texto) {
  const p = new URLSearchParams(texto ?? ''), segunda = p.get('cor2');
  return { visual: visualDe(p.get('visual')), cor: corDe(p.get('cor')), cor2: segunda && /^[0-9a-f]{6}$/i.test(segunda) ? corDe(segunda) : '',
    ...Object.fromEntries(Object.entries(ajustes).map(([k, { opcoes }]) => [k, (opcoes.find(([id]) => id === p.get(k)) ?? opcoes[0])[0]])) };
}
/** Só leva o que foge do padrão. Trocar de visual não perde os ajustes já feitos no "Nossa cor". */
export function escreverVisual(v) {
  const base = lerVisual(''), p = new URLSearchParams();
  for (const k of Object.keys(base)) if (v[k] !== base[k]) p.set(k, v[k].replace('#', ''));
  return p.toString();
}
/** Só as opções mexidas ficam no rascunho e vão para o servidor: quem muda o fundo não desfaz a cor que a outra pessoa acabou de escolher. "sem" tira a segunda cor. Com um envio no ar (`enviando`), nada sai do rascunho: o que está salvo ainda vai mudar. */
export function mudarVisual(mudancas, salvo, escolha, enviando = false, ler = lerVisual) {
  const antes = ler(salvo), p = new URLSearchParams(mudancas ?? '');
  for (const [k, x] of Object.entries(escolha)) if (x === antes[k] && !enviando) p.delete(k); else p.set(k, x.replace('#', '') || 'sem');
  return p.toString();
}
/** O visual salvo com as mudanças por cima, a mesma conta que o servidor faz. */
export function juntarVisual(salvo, mudancas) {
  const p = new URLSearchParams(salvo ?? '');
  for (const [k, x] of new URLSearchParams(mudancas ?? '')) p.set(k, x);
  return p.toString();
}
/** Só estas montagens têm recorte: nas outras a foto vai de ponta a ponta, ou não aparece. */
export const temRecorte = (v) => v.montagem === 'lado' || v.montagem === 'moldura';
/** O que vai para a página. Os ajustes só valem no "Nossa cor": nos outros visuais o desenho já vem pronto. */
export const marcasDe = (v) => ({ 'data-visual': v.visual, ...(v.visual === 'cor' && { 'data-montagem': v.montagem, 'data-letra': v.letra, 'data-foto': temRecorte(v) ? v.foto : 'reta', 'data-estampa': v.estampa, 'data-botao': v.botao, 'data-dupla': v.cor2 ? '' : undefined }) });
export const entreNomes = (v) => (v.visual === 'cor' && { ecom: '&', mais: '+' }[v.entre]) || 'e';
/** Uma ideia ao acaso, para quem não sabe por onde começar. As cores do casal ficam. `sorte` devolve um número de 0 a 1. */
export function umaIdeia({ cor, cor2 }, sorte = Math.random) {
  const um = (l) => l[Math.floor(sorte() * l.length)];
  return { visual: 'cor', cor, cor2: cor2 || (sorte() < .5 ? um(cores.filter((c) => c.cor !== cor)).cor : ''), ...Object.fromEntries(Object.entries(ajustes).map(([k, { opcoes }]) => [k, um(opcoes)[0]])) };
}

/** Cores prontas para o visual "Nossa cor". O casal também pode pôr qualquer outra. */
export const cores = [
  { nome: 'Terracota', cor: '#b4532f' }, { nome: 'Marsala', cor: '#7d2a35' }, { nome: 'Rosa-queimado', cor: '#b0636b' }, { nome: 'Mostarda', cor: '#d39a2a' }, { nome: 'Champanhe', cor: '#d8c3a0' },
  { nome: 'Verde-oliva', cor: '#6b7345' }, { nome: 'Esmeralda', cor: '#0f5c47' }, { nome: 'Azul-serenidade', cor: '#8fa9c9' }, { nome: 'Azul-marinho', cor: '#1f2f55' }, { nome: 'Lavanda', cor: '#a99ac7' },
];
/** Só aceita cor no formato #rrggbb: o valor vem do endereço e vai para o estilo da página. */
export const corDe = (x) => { const h = String(x ?? '').toLowerCase().replace(/^#/, ''); return /^[0-9a-f]{6}$/.test(h) ? '#' + h : cores[0].cor; };

const canais = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const misturar = (a, b, t) => { const y = canais(b); return '#' + canais(a).map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const luz = (h) => { const [r, g, b] = canais(h).map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)]; return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/** Vai puxando a cor para o preto ou para o branco até dar para ler sobre todos os fundos. */
export const puxar = (cor, alvo, fundos, minimo) => { for (let t = 0; t < 1; t += .04) { const c = misturar(cor, alvo, t); if (fundos.every((f) => contraste(c, f) >= minimo)) return c; } return alvo; };

/** De uma cor só saem todas as outras, sempre com leitura garantida, seja a cor clara ou escura. */
export function tonsDe(escolhida) {
  const cor = corDe(escolhida), papel = misturar(cor, '#ffffff', .97), alvo = contraste('#ffffff', cor) >= 4.5 ? '#ffffff' : '#000000', oposto = alvo === '#ffffff' ? '#000000' : '#ffffff';
  // Perto do branco e do preto não há para onde ir: o tom vai para o outro lado, senão o fundo e a estampa somem.
  const quase = misturar(cor, '#ffffff', .82), clara = contraste(quase, papel) < 1.06 ? misturar(cor, '#000000', .06) : quase;
  const listras = [misturar(cor, oposto, .13), misturar(cor, oposto, .3), misturar(cor, alvo, alvo === '#ffffff' ? .15 : .07)], risco = listras.find((x) => contraste(x, cor) >= 1.08 && contraste(alvo, x) >= 4.5) ?? cor;
  return { cor, clara, papel, risco, sobre: puxar(misturar(cor, alvo, .8), alvo, [cor, risco], 4.5), escura: puxar(cor, '#000000', [clara, papel], 10), viva: puxar(cor, '#000000', [clara, papel], 4.5) };
}
export function pintar(el, { cor, cor2 }) {
  for (const [grupo, c] of [['casal', cor], ['segunda', cor2 || cor]]) for (const [nome, valor] of Object.entries(tonsDe(c))) el.style.setProperty(`--${grupo}-${nome}`, valor);
}
