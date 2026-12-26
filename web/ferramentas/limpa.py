"""Limpa as bordas dos recortes já exportados (sobras claras do fundo e halo escuro do buquê) e grava os três tamanhos."""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
pasta = 'web/public/fotos/'
def abre(n): return np.asarray(Image.open(f'{pasta}{n}-recorte-1700.webp').convert('RGBA')).astype(float)
def niveis(a, de, ate): return np.clip((a - de) / (ate - de), 0, 1) * 255
def maior(a):
    r, n = nd.label(a > 20); t = nd.sum(a > 20, r, range(1, n + 1)); m = np.isin(r, 1 + np.flatnonzero(t > .02 * t.max())); return a * m
def grava(n, x):
    # a cor da borda vem de dentro da figura, para não trazer o fundo antigo
    solido = x[..., 3] > 245; i = nd.distance_transform_edt(~solido, return_distances=False, return_indices=True)
    perto = (x[..., 3] > 0) & ~solido; x[..., :3][perto] = x[..., :3][i[0], i[1]][perto]
    im = Image.fromarray(x.round().astype('uint8'), 'RGBA')
    for l in (1700, 1100, 720): im.resize((l, round(l * im.height / im.width)), Image.LANCZOS).save(f'{pasta}{n}-recorte-{l}.webp', quality=86, method=6)

c = abre('capa'); a = niveis(c[..., 3], 120, 235); H, L = a.shape
# ao lado do paletó: abaixo do cotovelo só fica a barra do paletó
yy, xx = np.mgrid[:H, :L]; y0, y1 = .725 * H, .79 * H
curva = .940 + .06 * np.sqrt(1 - np.clip((yy - y0) / (y1 - y0), 0, 1) ** 2); barra = .940 + .036 * np.clip((yy - y1) / (H - y1), 0, 1)
a[(yy > y0) & (xx > L * np.where(yy < y1, curva, barra))] = 0
c[..., 3] = maior(a); grava('capa', c)

s = abre('salto'); a = s[..., 3].copy(); H, L = a.shape; yy, xx = np.mgrid[:H, :L]
# só o buquê: o braço (em cima) e o vestido (à direita) ficam de fora
b = (yy > 560) & (yy < 1090) & (xx < np.where(yy < 660, 206 + np.clip(yy - 600, 0, 60) * .4, np.where(yy < 860, 322, 285)))
rgb = s[..., :3]; brilho = nd.gaussian_filter(rgb.max(2), 1.5); cor = nd.gaussian_filter(rgb.max(2) - rgb.min(2), 1.5)
fundo = nd.distance_transform_edt(a > 60) < 26
sombra = b & fundo & (brilho < 105) & (cor < 34)
a2 = np.where(b, niveis(a, 150, 250), a); a2[sombra] = 0
m = nd.binary_opening(a2 > 128, iterations=3); m = nd.gaussian_filter(m.astype(float), 1.2) * 255
s[..., 3] = maior(np.where(b, np.minimum(m, a), a)); grava('salto', s)
