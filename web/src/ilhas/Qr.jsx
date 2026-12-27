import { useMemo } from 'react';
import { encode } from 'uqr';

/** O código para a câmera do banco. Sempre preto no branco: colorido, alguns celulares não leem. */
export default function Qr({ texto }) {
  const { size, data } = useMemo(() => encode(texto, { ecc: 'M', border: 2 }), [texto]);
  const caminho = data.flatMap((l, y) => l.map((cheio, x) => (cheio ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Código QR do Pix" shapeRendering="crispEdges"><path fill="#fff" d={`M0 0h${size}v${size}H0z`} /><path d={caminho} /></svg>;
}
