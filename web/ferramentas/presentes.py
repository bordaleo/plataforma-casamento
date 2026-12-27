"""Corta em quadrado as fotos escolhidas de web/fotos/originais e grava web/public/presentes. Rodar na raiz do projeto."""
import os
from PIL import Image
# nome final: (original, centro do corte de 0 a 1)
escolha = {k: (f'presentes/{k}_{n}', c) for k, n, c in [
    ('jogo-cama', 2, .5), ('toalhas', 1, .5), ('edredom', 1, .5), ('travesseiros', 1, .5), ('aspirador', 1, .5), ('ferro', 1, .5), ('luminaria', 1, .5),
    ('geladeira', 2, .5), ('fogao', 2, .5), ('lavadora', 2, .5), ('tv', 1, .5), ('colchao', 2, .5), ('sofa', 2, .5), ('malas', 2, .5),
    ('viagem-jantar', 1, .5), ('viagem-hotel', 1, .5), ('viagem-passeio', 2, .5), ('viagem-aviao', 2, .5), ('viagem-praia', 1, .5), ('cafe-na-cama', 1, .5), ('massagem', 1, .5),
    ('casa-chaves', 2, .5), ('planta', 1, .5), ('mercado', 1, .5), ('pizza', 1, .5), ('cinema', 1, .5), ('cachorro', 1, .5), ('brinde', 2, .5),
    ('panelas', 1, .5), ('panela-pressao', 1, .5), ('facas', 2, .5), ('assadeiras', 1, .5), ('tabua', 2, .5), ('jantar-louca', 1, .5), ('tacas', 2, .5),
    ('talheres', 1, .5), ('batedeira', 2, .5), ('micro-ondas', 1, .85)]}
# A foto tem de combinar com o preço: cafeteira italiana e frigideira de ferro custam bem menos que o item da lista.
escolha |= {'panela-ferro': ('presentes/panelas_2', .5)}
escolha |= {'festa-mesa': ('mesa-velas', .5), 'festa-pista': ('pista-1', .5), 'festa-foto': ('fotografa', .4), 'festa-bolo': ('bolo', .5)}
os.makedirs('web/public/presentes', exist_ok=True)
for nome, (arquivo, c) in escolha.items():
    caminho = f'web/fotos/originais/{arquivo}.jpg'
    if not os.path.exists(caminho): print('falta', nome); continue
    im = Image.open(caminho).convert('RGB'); m = min(im.size); x, y = round((im.width - m) * .5), round((im.height - m) * c)
    im.crop((x, y, x + m, y + m)).resize((800, 800), Image.LANCZOS).save(f'web/public/presentes/{nome}.webp', quality=80, method=6)

# Aparelhos: corte escolhido à mão (x, y, lado) para mostrar a peça inteira, e as plaquinhas de marca apagadas.
from PIL import ImageFilter
aparelhos = {'airfryer': ('airfryer_2', (100, 880, 850), []), 'cafeteira': ('cafeteira_4', (530, 80, 850), [(276, 294, 84, 40), (400, 262, 44, 48)]),
    'liquidificador': ('liquidificador_3', (0, 320, 1600), [])}
for nome, (arquivo, (x, y, l), marcas) in aparelhos.items():
    caminho = f'web/fotos/originais/presentes/{arquivo}.jpg'
    if not os.path.exists(caminho): print('falta', nome); continue
    im = Image.open(caminho).convert('RGB').crop((x, y, x + l, y + l))
    for a, b, larg, alt in marcas:   # estica a cor logo acima da plaquinha
        faixa = im.crop((a, b - 6, a + larg, b - 2)).resize((larg, alt)).filter(ImageFilter.GaussianBlur(3))
        mascara = Image.new('L', (larg, alt), 0); mascara.paste(255, (5, 5, larg - 5, alt - 5)); im.paste(faixa, (a, b), mascara.filter(ImageFilter.GaussianBlur(3)))
    im.resize((800, 800), Image.LANCZOS).save(f'web/public/presentes/{nome}.webp', quality=80, method=6)
