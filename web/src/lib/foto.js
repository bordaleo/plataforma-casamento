/** Diminui a foto antes de enviar: a do celular tem vários megas. De quebra, o arquivo novo não leva o lugar onde ela foi tirada. */
export async function reduzir(arquivo, lado = 1000) {
  const im = await createImageBitmap(arquivo), escala = Math.min(1, lado / Math.max(im.width, im.height)), tela = document.createElement('canvas');
  [tela.width, tela.height] = [Math.max(1, Math.round(im.width * escala)), Math.max(1, Math.round(im.height * escala))];
  const pincel = tela.getContext('2d'); pincel.fillStyle = '#fff'; pincel.fillRect(0, 0, tela.width, tela.height); pincel.drawImage(im, 0, 0, tela.width, tela.height); im.close();
  const blob = await new Promise((ok) => tela.toBlob(ok, 'image/jpeg', .85));
  return { arquivo: new File([blob], 'foto.jpg', { type: 'image/jpeg' }), previa: tela.toDataURL('image/jpeg', .85), proporcao: Math.round(tela.width / tela.height * 1000) };
}
