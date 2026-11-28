"""Monta os ícones gerados no SpriteCook nos formatos usados pelo jogo.

Entrada: PNGs 1024x1024 com fundo transparente em assets/icons/<grupo>/.
Saída:
  - cada ícone recortado, centralizado em 256x256 ocupando ~80% (sobrescreve o original);
  - folha de sprites <grupo>_folha.png (4 colunas, células de 256 px) + <grupo>_folha.json;
  - ícone do app nos tamanhos do Android (mipmap) e da Play Store.

Uso: python3 tools/montar_icones.py
"""
import json
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent / "assets" / "icons"
CELULA = 256
OCUPACAO = 0.80
COLUNAS = 4


def enquadrar(img: Image.Image, lado: int, ocupacao: float) -> Image.Image:
    """Recorta pelo alfa e centraliza num quadrado transparente."""
    img = img.convert("RGBA")
    caixa = img.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    if caixa:
        img = img.crop(caixa)
    alvo = int(lado * ocupacao)
    escala = alvo / max(img.size)
    img = img.resize((max(1, round(img.width * escala)), max(1, round(img.height * escala))), Image.LANCZOS)
    tela = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    tela.alpha_composite(img, ((lado - img.width) // 2, (lado - img.height) // 2))
    return tela


def montar_grupo(grupo: str) -> None:
    pasta = RAIZ / grupo
    arquivos = sorted(pasta.glob("[0-9][0-9]_*.png"))
    linhas = (len(arquivos) + COLUNAS - 1) // COLUNAS
    folha = Image.new("RGBA", (COLUNAS * CELULA, linhas * CELULA), (0, 0, 0, 0))
    mapa = {}
    for i, arq in enumerate(arquivos):
        icone = enquadrar(Image.open(arq), CELULA, OCUPACAO)
        icone.save(arq, optimize=True)
        x, y = (i % COLUNAS) * CELULA, (i // COLUNAS) * CELULA
        folha.alpha_composite(icone, (x, y))
        mapa[arq.stem[3:]] = {"indice": i, "x": x, "y": y, "w": CELULA, "h": CELULA}
    folha.save(RAIZ / f"{grupo}_folha.png", optimize=True)
    (RAIZ / f"{grupo}_folha.json").write_text(
        json.dumps({"celula": CELULA, "colunas": COLUNAS, "icones": mapa}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"{grupo}: {len(arquivos)} ícones, folha {folha.size}")


def montar_app() -> None:
    pasta = RAIZ / "app"
    completo = Image.open(pasta / "icone_app.png").convert("RGBA")
    frente = Image.open(pasta / "icone_app_frente.png").convert("RGBA")
    # Ícone adaptável: a frente precisa caber na zona segura (66% centrais de 108 dp).
    frente_segura = enquadrar(frente, 1024, 0.66)
    frente_segura.save(pasta / "icone_app_frente.png", optimize=True)
    completo.convert("RGB").resize((512, 512), Image.LANCZOS).save(pasta / "play_store_512.png", optimize=True)
    densidades = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
    for nome, fator in densidades.items():
        destino = pasta / "android" / f"mipmap-{nome}"
        destino.mkdir(parents=True, exist_ok=True)
        completo.resize((round(48 * fator),) * 2, Image.LANCZOS).save(destino / "ic_launcher.png", optimize=True)
        frente_segura.resize((round(108 * fator),) * 2, Image.LANCZOS).save(
            destino / "ic_launcher_foreground.png", optimize=True
        )
    print("app: ícones Android e Play Store gerados")


if __name__ == "__main__":
    montar_grupo("materiais")
    montar_grupo("equipamentos")
    montar_app()
