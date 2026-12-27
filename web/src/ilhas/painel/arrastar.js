import { useEffect, useRef, useState } from 'react';

/**
 * Arrastar com mouse ou dedo. `alvoEm(x, y)` diz o que está embaixo; `soltar(coisa, alvo)` recebe onde caiu; `mudou(alvo)` acende o alvo.
 * O começo só vale depois de andar um pouco: um toque simples continua sendo um toque. No celular, o CSS (touch-action) deixa a página rolar em uma direção e arrastar na outra.
 */
export function useArrastar({ alvoEm, soltar, mudou }) {
  const [levando, setLevando] = useState(null), fantasma = useRef(null), usa = useRef({}), fim = useRef(null), arrastou = useRef(0);
  usa.current = { alvoEm, soltar, mudou };
  useEffect(() => () => fim.current?.(false), []);
  function pegar(e, coisa, jaAndou = false) {
    if (e.button > 0 || fim.current) return;
    const de = { x: e.clientX, y: e.clientY }, dedo = e.pointerId, no = { ...de }; let andando = false, chave = '', alvo = null, quadro = 0;
    const olhar = () => { alvo = usa.current.alvoEm(no.x, no.y, coisa); const k = JSON.stringify([alvo?.mesaId, alvo?.cadeira, alvo?.lista]); if (k !== chave) { chave = k; usa.current.mudou?.(alvo); setLevando({ coisa, alvo }); } };
    const seguir = () => { const f = fantasma.current; if (f) { f.style.setProperty('--x', `${no.x}px`); f.style.setProperty('--y', `${no.y}px`); } };
    // Perto da borda da janela a página anda, para alcançar uma mesa que está mais embaixo. Só no sentido do gesto: quem pega algo na borda de baixo e sobe não vê a página descer.
    const rolar = () => { const v = no.y < 70 && no.y < de.y ? -1 : no.y > innerHeight - 90 && no.y > de.y ? 1 : 0; if (v) { scrollBy(0, v * 12); olhar(); } quadro = requestAnimationFrame(rolar); };
    const comecar = () => { andando = true; document.documentElement.dataset.arrastando = ''; olhar(); requestAnimationFrame(seguir); quadro = requestAnimationFrame(rolar); };
    const andar = (x) => { if (x.pointerId !== dedo) return; no.x = x.clientX; no.y = x.clientY; if (!andando) { if (Math.hypot(no.x - de.x, no.y - de.y) < 7) return; comecar(); } x.preventDefault(); seguir(); olhar(); };
    const acabar = (valeu) => {
      removeEventListener('pointermove', andar); removeEventListener('pointerup', largou); removeEventListener('pointercancel', parou); removeEventListener('keydown', desistir); cancelAnimationFrame(quadro); fim.current = null;
      if (!andando) return; delete document.documentElement.dataset.arrastando; arrastou.current = performance.now(); usa.current.mudou?.(null); setLevando(null); if (valeu && alvo) usa.current.soltar(coisa, alvo);
    };
    const largou = (x) => { if (x.pointerId === dedo) { if (andando) { no.x = x.clientX; no.y = x.clientY; olhar(); } acabar(true); } }, parou = (x) => { if (x.pointerId === dedo) acabar(false); }, desistir = (x) => { if (x.key === 'Escape') acabar(false); };
    fim.current = acabar; addEventListener('pointermove', andar); addEventListener('pointerup', largou); addEventListener('pointercancel', parou); addEventListener('keydown', desistir);
    if (jaAndou) comecar();
  }
  /** O clique que o navegador manda logo depois de soltar não conta como toque. */
  const foiToque = () => performance.now() - arrastou.current > 250;
  return { levando, fantasma, pegar, foiToque };
}
