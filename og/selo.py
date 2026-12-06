"""Selo "Coder Studio" no canto superior direito das imagens de compartilhamento (OG) dos 5 projetos.
Fonte única: ~/Documents/familia/selo.py + selo-fonte.ttf (Archivo, licença OFL); o sync.sh copia para cada projeto.
Uso: python3 -I selo.py og.jpg [outra.png ...]   (altera o arquivo no lugar; sem dados pessoais, sem rede)
Idempotente: a imagem carimbada leva a marca "selo-coderstudio" (comentário do JPEG ou texto do PNG) e não é carimbada de novo.
"""
import pathlib, sys
from PIL import Image, ImageDraw, ImageFont, PngImagePlugin

MARCA = "selo-coderstudio"
AQUI = pathlib.Path(__file__).resolve().parent
S = 3  # desenha em 3x e reduz, para bordas lisas


def fonte(tam):
    for f in (AQUI / "selo-fonte.ttf", pathlib.Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")):
        if f.exists():
            ft = ImageFont.truetype(str(f), tam)
            try:
                ft.set_variation_by_name("Bold")
            except Exception:
                pass
            return ft
    return ImageFont.load_default(tam)


def selo(largura_img):
    """Pílula escura com o logo < > e o nome; altura ~4,6% da largura da imagem (55 px em 1200)."""
    a = round(largura_img * 0.046) * S
    pad, lado = a // 7, a - 2 * (a // 7)
    ft = fonte(int(a * 0.40))
    texto = "Coder Studio"
    l, t, r, b = ft.getbbox(texto)
    larg = pad + lado + int(a * 0.26) + (r - l) + int(a * 0.42)
    im = Image.new("RGBA", (larg, a), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, larg - 1, a - 1), radius=a // 2, fill=(7, 8, 12, 222), outline=(255, 255, 255, 46), width=S)
    x0, y0 = pad, pad
    d.rounded_rectangle((x0, y0, x0 + lado, y0 + lado), radius=lado // 4, fill=(232, 238, 252, 255))
    u = lado / 64  # mesmo desenho do favicon: M26 20 14 32l12 12 M38 20l12 12-12 12
    p = lambda x, y: (x0 + x * u, y0 + y * u)
    w = max(1, round(6 * u))
    for linha in ([p(26, 20), p(14, 32), p(26, 44)], [p(38, 20), p(50, 32), p(38, 44)]):
        d.line(linha, fill=(7, 8, 12, 255), width=w, joint="curve")
        for c in linha:
            d.ellipse((c[0] - w / 2, c[1] - w / 2, c[0] + w / 2, c[1] + w / 2), fill=(7, 8, 12, 255))
    tx = x0 + lado + int(a * 0.26)
    d.text((tx - l, (a - (b - t)) / 2 - t), texto, font=ft, fill=(244, 246, 251, 255))
    return im.resize((larg // S, a // S), Image.LANCZOS)


def carimbar(caminho: pathlib.Path) -> None:
    img = Image.open(caminho)
    info = img.info
    if MARCA in str(info.get("comment", b"")) or info.get("selo") == MARCA:
        print(f"{caminho}: já tem o selo")
        return
    fmt = img.format
    base = img.convert("RGBA")
    s = selo(base.width)
    m = round(base.width * 0.026)
    base.alpha_composite(s, (base.width - s.width - m, m))
    if fmt == "PNG":
        meta = PngImagePlugin.PngInfo()
        meta.add_text("selo", MARCA)
        base.convert("RGB").save(caminho, "PNG", optimize=True, pnginfo=meta)
    else:
        base.convert("RGB").save(caminho, "JPEG", quality=88, optimize=True, progressive=True, comment=MARCA.encode())
    print(f"{caminho}: selo aplicado")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    for a in sys.argv[1:]:
        carimbar(pathlib.Path(a))
