import sys
from PIL import Image, ImageDraw, ImageFilter
out = sys.argv[1]
for size in (192, 512):
    S = size * 4
    img = Image.new('RGB', (S, S), (0, 0, 0))
    glow = Image.new('RGB', (S, S), (0, 0, 0))
    g = ImageDraw.Draw(glow)
    u = S / 16
    g.rectangle([9*u, 6*u, 11*u, 8.5*u], fill=(255, 170, 60))
    glow = glow.filter(ImageFilter.GaussianBlur(u * 0.9))
    img.paste(glow)
    d = ImageDraw.Draw(img)
    w = int(u * 0.45)
    W = (240, 240, 245)
    # fachada en perspectiva (2 puntos)
    d.line([(4*u, 4*u), (4*u, 13*u)], fill=W, width=w)
    d.line([(8*u, 3*u), (8*u, 14*u)], fill=W, width=w)
    d.line([(12.5*u, 4.2*u), (12.5*u, 12.6*u)], fill=W, width=w)
    d.line([(4*u, 4*u), (8*u, 3*u), (12.5*u, 4.2*u)], fill=W, width=w)
    d.line([(4*u, 13*u), (8*u, 14*u), (12.5*u, 12.6*u)], fill=W, width=w)
    d.line([(5*u, 6*u), (7*u, 5.6*u)], fill=W, width=w//2)
    d.line([(5*u, 9*u), (7*u, 9*u)], fill=W, width=w//2)
    d.rectangle([9*u, 6*u, 11*u, 8.5*u], outline=W, width=w//2, fill=(255, 200, 110))
    img.resize((size, size), Image.LANCZOS).save(f'{out}/icon-{size}.png')
