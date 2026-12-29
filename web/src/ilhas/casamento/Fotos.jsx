import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { emFileiras } from '../../lib/album.js';

/** Uma foto de cada vez, na tela inteira. Setas, dedo para o lado ou os botões. */
function Ampliada({ fotos, qual, trocar, fechar }) {
  const ref = useRef(null), toque = useRef(null), n = fotos.length, ir = (k) => trocar((qual + k + n) % n);
  const [veio, setVeio] = useState(null), lupa = () => (window.visualViewport?.scale ?? 1) > 1.01;
  useEffect(() => { for (const k of [1, n - 1]) new Image().src = fotos[(qual + k) % n].foto; }, [qual]);
  // Com zoom, o dedo move a foto em vez de trocar por outra.
  useEffect(() => { const v = window.visualViewport, f = () => ref.current?.toggleAttribute('data-lupa', lupa()); v?.addEventListener('resize', f); return () => v?.removeEventListener('resize', f); }, []);
  useEffect(() => { const antes = document.activeElement; ref.current.showModal(); return () => antes?.focus?.({ preventScroll: true }); }, []);
  return (
    <dialog ref={ref} className="foto-grande" aria-label="Fotos do casal" onClose={fechar} onClick={(e) => { if (!e.target.closest('button, img')) ref.current.close(); }}
      onKeyDown={(e) => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k && n > 1) { e.preventDefault(); ir(k); } }}
      onPointerDown={(e) => { toque.current = e.isPrimary ? [e.clientX, e.clientY] : null; }} onPointerUp={(e) => { const [x, y] = toque.current ?? [e.clientX, e.clientY], dx = e.clientX - x; toque.current = null; if (n > 1 && !lupa() && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - y) * 1.5) ir(dx < 0 ? 1 : -1); }}>
      <img key={qual} src={fotos[qual].foto} alt={`Foto ${qual + 1} de ${n}`} draggable="false" onLoad={() => setVeio(`${qual} sim`)} onError={() => setVeio(`${qual} nao`)} hidden={veio === `${qual} nao`} />
      <p className="foto-espera" role="status">{veio === `${qual} sim` ? '' : veio === `${qual} nao` ? 'Esta foto não abriu.' : 'Abrindo a foto'}</p>
      <button type="button" className="foto-fechar" onClick={() => ref.current.close()} aria-label="Fechar"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg></button>
      {n > 1 && <><button type="button" className="foto-antes" onClick={() => ir(-1)} aria-label="Foto anterior"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.500 4-6 6 6 6" /></svg></button><button type="button" className="foto-depois" onClick={() => ir(1)} aria-label="Próxima foto"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.500 4 6 6-6 6" /></svg></button></>}
    </dialog>
  );
}

/** As fotos a mais do casal, em fileiras que ocupam a largura toda. */
export function Fotos({ fotos }) {
  const ref = useRef(null), [larga, setLarga] = useState(false), [qual, setQual] = useState(null);
  useLayoutEffect(() => { const mede = () => setLarga(ref.current.clientWidth > 700), vigia = new ResizeObserver(mede); mede(); vigia.observe(ref.current); return () => vigia.disconnect(); }, []);
  let n = 0;
  return (
    <section className="album-do-casal" ref={ref} aria-label="Fotos do casal">
      {emFileiras(fotos, larga ? 3.4 : 1.6).map((f) => <div key={f.fotos[0].foto} className="fileira" ref={(el) => el?.style.setProperty('--parte', f.parte)}>{f.fotos.map((x) => { const k = n++; return <button key={x.foto} type="button" onClick={() => setQual(k)} aria-label={`Ampliar a foto ${k + 1} de ${fotos.length}`} ref={(el) => el?.style.setProperty('--r', x.proporcao / 1000)}><img src={x.foto} alt="" loading="lazy" decoding="async" /></button>; })}</div>)}
      {qual != null && fotos[qual] && <Ampliada fotos={fotos} qual={qual} trocar={setQual} fechar={() => setQual(null)} />}
    </section>
  );
}
