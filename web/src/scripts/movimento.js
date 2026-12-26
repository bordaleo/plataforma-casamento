import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

gsap.registerPlugin(ScrollTrigger, SplitText);
const um = (s) => document.querySelector(s);
const todos = (s, de = document) => [...de.querySelectorAll(s)];

// O menu ganha a marca e o botão depois que a capa sai da tela.
new IntersectionObserver(([e]) => um('.menu').toggleAttribute('data-rolou', !e.isIntersecting), { rootMargin: '-45% 0px 0px' }).observe(um('.capa'));

// No sumário, a foto grande acompanha a linha no meio da tela.
const vitrine = new IntersectionObserver((es) => es.filter((e) => e.isIntersecting).forEach((e) => {
  const n = e.target.dataset.linha;
  todos('[data-linha], [data-vitrine]').forEach((x) => x.toggleAttribute('data-ativa', (x.dataset.linha ?? x.dataset.vitrine) === n));
}), { rootMargin: '-49% 0px -49% 0px' });
todos('[data-linha]').forEach((l) => vitrine.observe(l));

// Tudo nasce visível no HTML. Só há cena presa e texto apagado quando o movimento está liberado.
const mm = gsap.matchMedia();
mm.add('(prefers-reduced-motion: no-preference)', () => {
  const lenis = new Lenis({ autoRaf: true, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  capa(); manifesto(); festa(); celular(); fim();
  return () => { lenis.destroy(); document.documentElement.classList.remove('com-cenas'); };
});
document.fonts.ready.then(() => ScrollTrigger.refresh());

function capa() {
  gsap.timeline({ defaults: { ease: 'power4.out' } })
    .from('.titulo-da-capa span', { yPercent: 70, duration: 1, stagger: .05 }, 0)
    .from('.casal img', { yPercent: 9, rotation: -2, duration: 1.1, ease: 'back.out(1.5)' }, .08);
  // Ao rolar, o casal termina o pulo e as letras descem atrás deles.
  gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.capa', start: 'top top', end: 'bottom top', scrub: true } })
    .to('.casal', { yPercent: -16, scale: 1.05 }, 0)
    .to('.titulo-da-capa', { yPercent: 38 }, 0);
}

function manifesto() {
  const texto = SplitText.create('.acende', { type: 'words', aria: 'none' });
  gsap.fromTo(texto.words, { opacity: .22 }, { opacity: 1, ease: 'none', stagger: .1, scrollTrigger: { trigger: '.acende', start: 'top 78%', end: 'bottom 48%', scrub: true } });
  gsap.fromTo('.manifesto img', { yPercent: 8 }, { yPercent: -8, ease: 'none', scrollTrigger: { trigger: '.manifesto', start: 'top bottom', end: 'bottom top', scrub: true } });
}

function festa() {
  document.documentElement.classList.add('com-cenas');
  const secao = um('.festa'), palco = um('.palco'), numero = um('[data-numero]'), barra = um('.trilha b');
  const cenas = todos('.cena'), cadeiras = todos('.cadeiras i');
  const valores = cenas.map((c) => c.dataset.valor / 100), meta = valores.at(-1);
  let atual = -1, sentadas = -1;
  const pintar = (p) => {
    const x = Math.min(p * cenas.length, cenas.length - .001), n = Math.floor(x);
    const subida = Math.min(1, (x - n) / (n === 2 ? .6 : .35)), de = n ? valores[n - 1] : 0;
    const valor = Math.round((de + (valores[n] - de) * subida) / 10) * 10;
    numero.textContent = valor.toLocaleString('pt-BR');
    barra.style.transform = `scaleX(${valor / meta})`;
    const lugares = n < 2 ? 0 : n > 2 ? 90 : Math.floor(subida * 90);
    if (lugares !== sentadas) { cadeiras.forEach((c, i) => c.classList.toggle('sentada', i < lugares)); sentadas = lugares; }
    if (n !== atual) {
      cenas.forEach((c, i) => { c.toggleAttribute('data-vista', i <= n); c.toggleAttribute('data-ativa', i === n); });
      palco.dataset.cor = cenas[n].dataset.cor;
      palco.dataset.forma = cenas[n].dataset.forma;
      atual = n;
    }
  };
  pintar(0);
  ScrollTrigger.create({ trigger: secao, start: 'top top', end: 'bottom bottom', onUpdate: (s) => pintar(s.progress), onRefresh: (s) => pintar(s.progress) });
}

function celular() {
  let atual = 0;
  const mostrar = (n) => {
    if (n === atual) return;
    atual = n;
    todos('[data-passo]').forEach((p, i) => p.toggleAttribute('data-ativo', i === n));
    todos('[data-tela], [data-fundo]').forEach((t) => t.toggleAttribute('data-ativa', Number(t.dataset.tela ?? t.dataset.fundo) === n));
  };
  ScrollTrigger.create({ trigger: '.dupla', start: 'top top', end: 'bottom bottom', onUpdate: (s) => mostrar(Math.min(2, Math.floor(s.progress * 3))) });
}

function fim() {
  gsap.from('.noivos-do-fim', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.fim', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  gsap.fromTo('.esta-foto img', { scale: 1.14 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.esta-foto', start: 'top bottom', end: 'bottom bottom', scrub: true } });
}
