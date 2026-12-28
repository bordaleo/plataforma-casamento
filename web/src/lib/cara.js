// A cara do painel: cada casal veste o sistema como quiser. Quem não mexe continua com as cores da casa.
import { marca } from './marca.js';
import { ajustes, contraste, corDe, lerVisual, misturar, puxar } from './visuais.js';

export const opcoesDaCara = {
  tema: { nome: 'Cores', opcoes: [['casa', marca.nome], ['convite', 'As do nosso convite'], ['nossa', 'Outras cores']] },
  letra: { nome: 'Letra dos títulos', opcoes: [['casa', marca.nome], ...ajustes.letra.opcoes] },
  fundo: { nome: 'Fundo das telas', opcoes: [['suave', 'Suave'], ['cinza', 'Cinza claro'], ['creme', 'Creme']] },
  botao: { nome: 'Cantos', opcoes: [['redondo', 'Redondos'], ['reto', 'Retos']] },
};
/** O que pode sair do Início. No menu tudo continua. Cada parte tem a sua chave ("semd" esconde o Dinheiro): quando duas pessoas escondem partes diferentes, valem as duas. */
export const partesDoInicio = [['d', 'Dinheiro'], ['f', 'Festa'], ['n', 'Fornecedores'], ['c', 'Convidados'], ['k', 'O caminho até lá']];

/** Um texto curto, como o do visual: "tema=nossa&cor=1f2f55&letra=classica&semn=1". O que não se conhece vira o padrão. */
export function lerCara(texto) {
  const p = new URLSearchParams(texto ?? ''), hex = (k) => (/^[0-9a-f]{6}$/i.test(p.get(k) ?? '') ? corDe(p.get(k)) : '');
  return { ...Object.fromEntries(Object.entries(opcoesDaCara).map(([k, { opcoes }]) => [k, (opcoes.find(([id]) => id === p.get(k)) ?? opcoes[0])[0]])),
    cor: hex('cor'), cor2: hex('cor2'), ...Object.fromEntries(partesDoInicio.map(([x]) => ['sem' + x, p.get('sem' + x) === '1' ? '1' : ''])) };
}

/** As duas cores de cada visual do convite, para o painel combinar com ele. */
const doConvite = { cartaz: ['#1d1320', '#d9c7de'], classico: ['#1f4a38', '#dfe7df'], azulejo: ['#1538a6', '#d5e0fb'], jornal: ['#1b1b1b', '#e4ded2'], cinema: ['#141417', '#c9a55c'] };
export function coresDaCara(cara, visual) {
  const v = lerVisual(visual), [a, b] = v.visual === 'cor' ? [v.cor, v.cor2] : doConvite[v.visual];
  return cara.tema === 'convite' ? { cor: a, cor2: b } : { cor: cara.cor || a, cor2: cara.cor2 };
}

const OURO = '#ffc422', PRETO = '#000000', BRANCO = '#ffffff';
/** Do que o casal escolheu saem todos os tons do painel. O texto branco da faixa, o texto escuro do destaque e o texto apagado sempre dão para ler. */
export function tonsDoPainel({ cor, cor2 }) {
  const forte = puxar(cor, PRETO, [BRANCO], 6.4), tinta = puxar(misturar(forte, PRETO, .35), PRETO, [BRANCO], 14);
  // Cor clara não aguenta letra branca: a faixa usa a versão escura dela, e a cor de verdade vira o destaque.
  let ouro = puxar(cor2 || (contraste(cor, BRANCO) < 4 ? cor : OURO), BRANCO, [forte, tinta], 4.5);
  if (contraste(ouro, BRANCO) < 1.2) ouro = misturar(ouro, forte, .14);
  // Destaque claro demais some no trilho da barra de progresso: ali entra a cor da faixa.
  const barra = contraste(ouro, misturar(forte, BRANCO, .9)) < 1.35 ? forte : ouro, chao = misturar(forte, BRANCO, .91), janela = misturar(forte, BRANCO, .95);
  return { vinho: forte, tinta, ouro, barra, chao, janela, borda: puxar(misturar(forte, BRANCO, .5), PRETO, [chao], 3.2), apagado: puxar(misturar(tinta, BRANCO, .36), PRETO, [chao], 5.2), linha: misturar(forte, BRANCO, .84) };
}
const fundos = { cinza: '#eeeeef', creme: '#f5eee2' };
export function tonsDaCara(cara, visual) {
  return { ...(cara.tema !== 'casa' && tonsDoPainel(coresDaCara(cara, visual))), ...(cara.fundo !== 'suave' && { chao: fundos[cara.fundo] }) };
}
const nomes = ['vinho', 'tinta', 'ouro', 'barra', 'chao', 'janela', 'borda', 'apagado', 'linha'];
/** Veste um pedaço da tela. O que o casal não mudou volta ao que está na folha de estilos. */
export function vestir(el, cara, visual) {
  const tons = tonsDaCara(cara, visual);
  for (const n of nomes) if (tons[n]) el.style.setProperty('--' + n, tons[n]); else el.style.removeProperty('--' + n);
}
