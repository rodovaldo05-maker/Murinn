"""Gera ícone do app e telas de abertura do Android a partir dos ícones do MURIM.

Uso: python3 -I tools/gerar_icones_android.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parent.parent
RES = RAIZ / "android" / "app" / "src" / "main" / "res"
FUNDO = (13, 11, 16, 255)
OURO = (212, 162, 58, 255)
ARTE = RAIZ / "assets" / "icons" / "skills" / "cultivo_meditacao.png"
DENS = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def arte(lado: int) -> Image.Image:
    return Image.open(ARTE).convert("RGBA").resize((lado, lado), Image.LANCZOS)


def icone_completo(lado: int, redondo: bool) -> Image.Image:
    img = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    borda = max(2, lado // 24)
    if redondo:
        d.ellipse((0, 0, lado - 1, lado - 1), fill=OURO)
        d.ellipse((borda, borda, lado - 1 - borda, lado - 1 - borda), fill=FUNDO)
    else:
        d.rounded_rectangle((0, 0, lado - 1, lado - 1), radius=lado // 6, fill=OURO)
        d.rounded_rectangle((borda, borda, lado - 1 - borda, lado - 1 - borda), radius=lado // 6, fill=FUNDO)
    a = arte(int(lado * 0.78))
    img.alpha_composite(a, ((lado - a.width) // 2, (lado - a.height) // 2))
    return img


def main() -> None:
    for nome, f in DENS.items():
        pasta = RES / f"mipmap-{nome}"
        lado = round(48 * f)
        icone_completo(lado, False).save(pasta / "ic_launcher.png")
        icone_completo(lado, True).save(pasta / "ic_launcher_round.png")
        # Camada frontal do ícone adaptável: 108 dp, arte dentro da zona segura de 66%.
        fl = round(108 * f)
        frente = Image.new("RGBA", (fl, fl), (0, 0, 0, 0))
        a = arte(int(fl * 0.62))
        frente.alpha_composite(a, ((fl - a.width) // 2, (fl - a.height) // 2))
        frente.save(pasta / "ic_launcher_foreground.png")

    (RES / "values" / "ic_launcher_background.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0D0B10</color>\n</resources>\n',
        encoding="utf-8",
    )

    # Telas de abertura: substitui o logotipo padrão pela arte do jogo sobre fundo escuro.
    for splash in RES.glob("drawable*/splash.png"):
        w, h = Image.open(splash).size
        img = Image.new("RGBA", (w, h), FUNDO)
        a = arte(int(min(w, h) * 0.45))
        img.alpha_composite(a, ((w - a.width) // 2, (h - a.height) // 2))
        img.convert("RGB").save(splash)
    print("ícones e telas de abertura gerados")


if __name__ == "__main__":
    main()
