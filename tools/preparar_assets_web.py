"""Copia os ícones aprovados para public/icons em 128 px (tamanho usado pela HUD).

O APK empacota só public/, então as folhas-fonte e os atlas grandes ficam de fora.
Uso: python3 -I tools/preparar_assets_web.py
"""
import json
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
LADO = 128


def main() -> None:
    manifesto = json.loads((RAIZ / "assets" / "manifests" / "spritecook.json").read_text(encoding="utf-8"))
    destino = RAIZ / "public" / "icons"
    destino.mkdir(parents=True, exist_ok=True)
    for recurso in manifesto["recursos"]:
        img = Image.open(RAIZ / recurso["caminho"]).convert("RGBA").resize((LADO, LADO), Image.LANCZOS)
        img.save(destino / f"{recurso['id']}.png", optimize=True)
    print(f"{len(manifesto['recursos'])} ícones copiados para {destino.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()
