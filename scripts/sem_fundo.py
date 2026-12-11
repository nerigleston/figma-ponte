"""Tira o fundo liso de uma imagem (mascote, logo, foto de produto) e salva PNG transparente.

Uso:  uv run --with pillow python scripts/sem_fundo.py entrada.png saida.png [tolerancia] [lado_max]

Funciona quando o fundo é de uma cor só e encosta nas bordas. Para fundo com textura, use outra ferramenta.
"""
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

entrada, saida = sys.argv[1], sys.argv[2]
tol = int(sys.argv[3]) if len(sys.argv) > 3 else 28
lado = int(sys.argv[4]) if len(sys.argv) > 4 else 640

im = Image.open(entrada).convert("RGB")
w, h = im.size
MARCA = (255, 0, 255)
trab = im.copy()
# preenche a partir de vários pontos das bordas: tudo que for parecido com o fundo vira MARCA
passo = max(1, min(w, h) // 40)
sementes = [(x, 0) for x in range(0, w, passo)] + [(x, h - 1) for x in range(0, w, passo)]
sementes += [(0, y) for y in range(0, h, passo)] + [(w - 1, y) for y in range(0, h, passo)]
for p in sementes:
    if trab.getpixel(p) != MARCA:
        ImageDraw.floodfill(trab, p, MARCA, thresh=tol)

# pixel igual a MARCA fica 0 (transparente); o resto fica 255
dif = ImageChops.difference(trab, Image.new("RGB", (w, h), MARCA)).convert("L")
mascara = dif.point(lambda v: 255 if v else 0)
# come 2 px da borda (tira o halo do fundo) e suaviza o recorte
mascara = mascara.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.2))

out = im.convert("RGBA")
out.putalpha(mascara)
caixa = mascara.getbbox()
if caixa:
    out = out.crop(caixa)
out.thumbnail((lado, lado), Image.LANCZOS)
out.save(saida)
print(saida, out.size)
