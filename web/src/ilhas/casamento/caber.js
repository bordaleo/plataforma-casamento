/** Quanto a letra precisa encolher para o texto caber na área: 1 se já cabe. A sobra evita que o arredondamento encoste na borda. */
export const quantoEncolher = (areas) => Math.min(1, ...areas.filter((a) => a.livre > 0 && a.ocupa > a.livre).map((a) => (a.livre / a.ocupa) * .99));

const larguraDoTexto = (el) => {
  const r = document.createRange(); r.selectNodeContents(el);
  const l = [...r.getClientRects()].filter((q) => q.width > 0); if (!l.length) return 0;
  // Com as letras apertadas, a última passa um pouco da caixa que o navegador informa.
  return Math.max(...l.map((q) => q.right)) - Math.min(...l.map((q) => q.left)) + Math.max(0, -parseFloat(getComputedStyle(el).letterSpacing) || 0);
};

/**
 * O CSS calcula o tamanho dos nomes pela contagem de letras, que erra com letras largas como m, w e A.
 * Aqui a palavra é medida de verdade, já com a letra carregada, e só encolhe quando não coube.
 * Devolve o que foi medido. Passando isso em `antes`, nada é refeito se a largura e o tamanho pedido pelo CSS não mudaram:
 * no celular, a barra de endereço muda a altura da janela enquanto a pessoa rola.
 * Não mexe em `animation` nem em `display`: isso faria o nome sumir e subir de novo.
 */
export function fazerCaber(h1, antes) {
  const partes = [...h1.querySelectorAll(':scope > span')], todos = [h1, ...partes], cartaz = h1.closest('.cartaz'), postos = todos.map((x) => x.style.fontSize);
  for (const x of todos) x.style.fontSize = '';
  const tamanhos = todos.map((x) => parseFloat(getComputedStyle(x).fontSize)), medida = [cartaz.clientWidth, ...tamanhos].join(' ');
  if (medida === antes) { todos.forEach((x, i) => { x.style.fontSize = postos[i]; }); return medida; }
  // A capa não encurta durante a medida: se encurtasse, quem está no fim da página seria puxado para cima.
  cartaz.style.minHeight = `${cartaz.offsetHeight}px`;
  // Em linha, os dois nomes dividem a área do título; em bloco, cada um tem a sua.
  const emLinha = partes.some((x) => getComputedStyle(x).display === 'inline'), caixas = emLinha ? [h1] : partes, ocupa = caixas.map(larguraDoTexto);
  h1.style.whiteSpace = 'nowrap'; const naMesmaLinha = emLinha ? larguraDoTexto(h1) : 0; h1.style.whiteSpace = '';
  // A área livre é medida com a letra mínima: com o nome grande, a própria área estica.
  for (const x of todos) x.style.fontSize = '1px';
  const texto = h1.closest('.cartaz-texto'), larga = texto.style.width; texto.style.width = '100%';
  for (const x of todos) x.style.justifySelf = 'stretch';
  const livre = caixas.map((x) => { const e = getComputedStyle(x); return (x.clientWidth || x.getBoundingClientRect().width) - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight); });
  for (const x of todos) x.style.justifySelf = '';
  texto.style.width = larga;
  // Por pouco o segundo nome caía sozinho na linha de baixo: aí vale encolher um tanto e manter os dois juntos.
  const juntos = emLinha ? quantoEncolher([{ ocupa: naMesmaLinha, livre: livre[0] }]) : 0;
  const k = juntos >= .7 ? juntos : quantoEncolher(caixas.map((_, i) => ({ ocupa: ocupa[i], livre: livre[i] })));
  todos.forEach((x, i) => { x.style.fontSize = k < 1 ? `${(tamanhos[i] * k).toFixed(2)}px` : ''; });
  cartaz.style.minHeight = '';
  return medida;
}
