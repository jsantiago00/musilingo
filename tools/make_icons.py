"""Regenera los PNG de la PWA a partir del dibujo de Trino (sin dependencias de SVG: lo redibuja con PIL)."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "assets" / "icons"
PURPLE = (112, 72, 232)


def trino(size, pad):
    """Dibuja a Trino sobre fondo violeta. pad: fracción de margen (más grande para la maskable)."""
    S = 4  # supersampling
    W = size * S
    im = Image.new("RGBA", (W, W), PURPLE + (255,))
    d = ImageDraw.Draw(im)
    inner = W * (1 - 2 * pad)
    k = inner / 100
    ox = oy = W * pad

    def P(x, y):
        return (ox + x * k, oy + y * k)

    def ell(cx, cy, rx, ry, fill):
        d.ellipse([P(cx - rx, cy - ry), P(cx + rx, cy + ry)], fill=fill)

    # patas
    for x in (42, 54):
        d.line([P(x, 82), P(x, 91)], fill=(227, 110, 10), width=int(3 * k))
    # cola, cuerpo, panza, ala, copete
    d.polygon([P(22, 62), P(8, 76), P(26, 70)], fill=(224, 162, 27))
    ell(48, 58, 30, 27, (255, 194, 61))
    ell(52, 67, 18, 14, (255, 224, 138))
    d.polygon([P(30, 58), P(40, 50), P(52, 54), P(44, 64)], fill=(242, 167, 27))
    d.polygon([P(44, 33), P(50, 20), P(52, 28), P(61, 22), P(57, 34)], fill=(242, 167, 27))
    # ojo, cachete, pico
    ell(60, 47, 5.5, 5.5, (30, 27, 58))
    ell(62, 45, 1.8, 1.8, (255, 255, 255))
    ell(66, 57, 4, 4, (255, 170, 185))
    d.polygon([P(74, 51), P(88, 49), P(76, 55)], fill=(255, 138, 31))
    d.polygon([P(75, 56), P(86, 59), P(74, 60)], fill=(227, 110, 10))
    # corchea
    d.line([P(88, 20), P(88, 36)], fill=(255, 255, 255), width=int(3.2 * k))
    ell(85, 37, 4.5, 3.5, (255, 255, 255))
    d.line([P(88, 20), P(95, 27)], fill=(255, 255, 255), width=int(3.2 * k))
    return im.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    trino(192, 0.1).save(OUT / "icon-192.png")
    trino(512, 0.1).save(OUT / "icon-512.png")
    trino(180, 0.1).save(OUT / "icon-180.png")
    trino(512, 0.2).save(OUT / "icon-maskable-512.png")
    print("listo:", sorted(p.name for p in OUT.glob("*.png")))
