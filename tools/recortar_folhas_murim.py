"""Recorta as folhas 4x4 geradas no SpriteCook em ícones individuais do MURIM.

Entrada: assets/source/spritecook/folha_XX_*.png (1024x1024, RGBA, grade 4x4).
Saída (conforme capítulo I.7 do Projeto Mestre):
  - assets/icons/<categoria>/<id>.png e assets/ui/icons/<id>.png (mestre 256 px);
  - assets/atlases/<categoria>_<tamanho>.png + .json (256, 128, 64 e 32 px);
  - assets/manifests/spritecook.json (um registro por ícone).

Uso: python3 tools/recortar_folhas_murim.py
"""
import hashlib
import json
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
FONTE = RAIZ / "assets" / "source" / "spritecook"
MESTRE = 256
OCUPACAO = 0.80  # margem de 10% por lado
TAMANHOS_ATLAS = (256, 128, 64, 32)
MODELO = "gpt-image-2.5-sunburst"

# folha -> (assetId SpriteCook, lista de (id, categoria, nome em português)) em ordem de leitura.
FOLHAS = {
    "folha_01_armas_armaduras.png": ("48fc3fca-a949-4d41-a645-48ab371cca8c", [
        ("arma_espada_reta", "items", "Espada reta"),
        ("arma_sabre", "items", "Sabre"),
        ("arma_lanca", "items", "Lança"),
        ("arma_bastao", "items", "Bastão"),
        ("arma_adaga", "items", "Adaga"),
        ("arma_arco", "items", "Arco"),
        ("arma_leque", "items", "Leque de guerra"),
        ("arma_martelo", "items", "Martelo"),
        ("arma_machado", "items", "Machado"),
        ("arma_correntes", "items", "Correntes"),
        ("armadura_elmo", "items", "Elmo"),
        ("armadura_peitoral", "items", "Peitoral"),
        ("armadura_ombreira", "items", "Ombreira"),
        ("armadura_luvas", "items", "Luvas"),
        ("armadura_botas", "items", "Botas"),
        ("armadura_grevas", "items", "Grevas"),
    ]),
    "folha_02_roupas_consumiveis_recursos.png": ("a7be08be-6eb5-49e9-a57f-a84c2a64b70d", [
        ("roupa_tunica", "items", "Túnica"),
        ("roupa_manto", "items", "Manto"),
        ("roupa_calca", "items", "Calça"),
        ("roupa_faixa", "items", "Faixa"),
        ("roupa_chapeu", "items", "Chapéu"),
        ("roupa_sandalia", "items", "Sandália"),
        ("consumivel_pilula_cura", "items", "Pílula de cura"),
        ("consumivel_pilula_qi", "items", "Pílula de Qi"),
        ("consumivel_pilula_ruptura", "items", "Pílula de ruptura"),
        ("consumivel_antidoto", "items", "Antídoto"),
        ("consumivel_elixir", "items", "Elixir"),
        ("consumivel_alimento", "items", "Alimento"),
        ("recurso_minerio", "items", "Minério"),
        ("recurso_madeira", "items", "Madeira"),
        ("recurso_ervas", "items", "Ervas"),
        ("recurso_cristais", "items", "Cristais"),
    ]),
    "folha_03_recursos_artefatos_talismas.png": ("e69d823a-e585-49bd-b0d3-cf8fb42b669e", [
        ("recurso_couro", "items", "Couro"),
        ("recurso_tecido", "items", "Tecido"),
        ("artefato_espada_voadora", "items", "Espada voadora"),
        ("artefato_disco", "items", "Disco"),
        ("artefato_sino", "items", "Sino"),
        ("artefato_anel", "items", "Anel"),
        ("artefato_bolsa_espacial", "items", "Bolsa espacial"),
        ("talisma_cura", "items", "Talismã de cura"),
        ("talisma_fogo", "items", "Talismã de fogo"),
        ("talisma_protecao", "items", "Talismã de proteção"),
        ("talisma_selo", "items", "Talismã de selo"),
        ("talisma_teleporte", "items", "Talismã de teleporte"),
        ("talisma_purificacao", "items", "Talismã de purificação"),
        ("item_pergaminho_tecnica", "items", "Pergaminho de técnica"),
        ("item_pedras_espirituais", "items", "Pedras espirituais"),
        ("item_manual_marcial", "items", "Manual marcial"),
    ]),
    "folha_04_tecnicas_mobilidade.png": ("6158e9b5-7a27-46c5-b60a-2fee1fd70b5c", [
        ("tecnica_soco", "skills", "Soco"),
        ("tecnica_chute", "skills", "Chute"),
        ("tecnica_palma", "skills", "Palma"),
        ("tecnica_aparo", "skills", "Aparo"),
        ("tecnica_agarramento", "skills", "Agarramento"),
        ("tecnica_projecao", "skills", "Projeção"),
        ("tecnica_corte", "skills", "Corte"),
        ("tecnica_estocada", "skills", "Estocada"),
        ("tecnica_giro", "skills", "Giro"),
        ("tecnica_contra_ataque", "skills", "Contra-ataque"),
        ("mobilidade_voo_autonomo", "mobility", "Voo autônomo"),
        ("mobilidade_espada_voadora", "mobility", "Espada voadora"),
        ("mobilidade_passo_vazio", "mobility", "Passo do vazio"),
        ("mobilidade_salto_nuvens", "mobility", "Salto sobre nuvens"),
        ("mobilidade_atravessar_espaco", "mobility", "Atravessar espaço"),
    ]),
    "folha_05_elementos_cultivo.png": ("97d1c704-8813-49d1-8184-0f3bdc7fb0c8", [
        ("elemento_fogo", "skills", "Fogo"),
        ("elemento_agua", "skills", "Água"),
        ("elemento_terra", "skills", "Terra"),
        ("elemento_vento", "skills", "Vento"),
        ("elemento_gelo", "skills", "Gelo"),
        ("elemento_raio", "skills", "Raio"),
        ("elemento_luz", "skills", "Luz"),
        ("elemento_trevas", "skills", "Trevas"),
        ("elemento_espaco", "skills", "Espaço"),
        ("cultivo_meditacao", "skills", "Meditação"),
        ("cultivo_dantian", "skills", "Dantian"),
        ("cultivo_meridianos", "skills", "Meridianos"),
        ("cultivo_alma", "skills", "Alma"),
        ("cultivo_ruptura", "skills", "Ruptura"),
        ("cultivo_tribulacao", "skills", "Tribulação"),
    ]),
    "folha_06_treino_profissoes_bestas.png": ("581d71c5-232d-4158-a4d4-0b3fc6f53d1a", [
        ("treino_flexao", "skills", "Flexão"),
        ("treino_agachamento", "skills", "Agachamento"),
        ("treino_corrida", "skills", "Corrida"),
        ("treino_meditacao", "skills", "Meditação (treino)"),
        ("treino_reflexos", "skills", "Treino de reflexos"),
        ("profissao_forja", "professions", "Forja"),
        ("profissao_alquimia", "professions", "Alquimia"),
        ("profissao_mineracao", "professions", "Mineração"),
        ("profissao_pesca", "professions", "Pesca"),
        ("profissao_alfaiataria", "professions", "Alfaiataria"),
        ("profissao_formacoes", "professions", "Formações"),
        ("besta_contrato", "professions", "Contrato de besta"),
        ("besta_montaria", "professions", "Montaria"),
        ("besta_alimentacao", "professions", "Alimentação de besta"),
        ("besta_evolucao", "professions", "Evolução de besta"),
    ]),
    "folha_07_atributos_estados.png": ("8bb1ffdd-0401-410c-b172-78ebe6e0f1ca", [
        ("atributo_vida", "stats", "Vida"),
        ("atributo_qi", "stats", "Qi"),
        ("atributo_forca", "stats", "Força"),
        ("atributo_resistencia", "stats", "Resistência"),
        ("atributo_agilidade", "stats", "Agilidade"),
        ("atributo_percepcao", "stats", "Percepção"),
        ("atributo_vontade", "stats", "Vontade"),
        ("estado_queimadura", "status", "Queimadura"),
        ("estado_congelamento", "status", "Congelamento"),
        ("estado_veneno", "status", "Veneno"),
        ("estado_atordoamento", "status", "Atordoamento"),
        ("estado_cura", "status", "Cura"),
        ("estado_exaustao", "status", "Exaustão"),
    ]),
    "folha_08_interface.png": ("fce0330c-15b1-4ba3-b99f-16e8d63c1361", [
        ("ui_inventario", "ui", "Inventário"),
        ("ui_mapa", "ui", "Mapa"),
        ("ui_missao", "ui", "Missão"),
        ("ui_seita", "ui", "Seita"),
        ("ui_configuracoes", "ui", "Configurações"),
        ("ui_voltar", "ui", "Voltar"),
        ("ui_confirmar", "ui", "Confirmar"),
        ("ui_cancelar", "ui", "Cancelar"),
        ("ui_interagir", "ui", "Interagir"),
        ("ui_pular", "ui", "Pular"),
        ("ui_atacar", "ui", "Atacar"),
        ("ui_defender", "ui", "Defender"),
    ]),
    "folha_09_mundo.png": ("989d8967-52d1-4145-b9b5-3d929f546fe9", [
        ("mundo_vila", "world", "Vila"),
        ("mundo_templo", "world", "Templo"),
        ("mundo_ruina", "world", "Ruína"),
        ("mundo_portal", "world", "Portal"),
        ("mundo_mina", "world", "Mina"),
        ("mundo_floresta", "world", "Floresta"),
        ("mundo_chefe", "world", "Chefe"),
    ]),
}


def pasta_categoria(categoria: str) -> Path:
    if categoria == "ui":
        return RAIZ / "assets" / "ui" / "icons"
    return RAIZ / "assets" / "icons" / categoria


def enquadrar(img: Image.Image) -> Image.Image:
    caixa = img.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    if not caixa:
        raise ValueError("célula vazia")
    img = img.crop(caixa)
    alvo = int(MESTRE * OCUPACAO)
    escala = alvo / max(img.size)
    img = img.resize((max(1, round(img.width * escala)), max(1, round(img.height * escala))), Image.LANCZOS)
    tela = Image.new("RGBA", (MESTRE, MESTRE), (0, 0, 0, 0))
    tela.alpha_composite(img, ((MESTRE - img.width) // 2, (MESTRE - img.height) // 2))
    return tela


def montar_atlas(categoria: str, icones: list) -> None:
    destino = RAIZ / "assets" / "atlases"
    destino.mkdir(parents=True, exist_ok=True)
    colunas = 8
    linhas = (len(icones) + colunas - 1) // colunas
    for lado in TAMANHOS_ATLAS:
        pad = 2
        passo = lado + pad * 2
        atlas = Image.new("RGBA", (colunas * passo, linhas * passo), (0, 0, 0, 0))
        quadros = {}
        for i, (icone_id, img) in enumerate(icones):
            x = (i % colunas) * passo + pad
            y = (i // colunas) * passo + pad
            atlas.alpha_composite(img.resize((lado, lado), Image.LANCZOS), (x, y))
            quadros[icone_id] = {"x": x, "y": y, "w": lado, "h": lado}
        nome = f"{categoria}_{lado}"
        atlas.save(destino / f"{nome}.png", optimize=True)
        (destino / f"{nome}.json").write_text(
            json.dumps({"imagem": f"{nome}.png", "tamanho": lado, "padding": pad, "quadros": quadros},
                       ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    manifesto = []
    por_categoria: dict = {}
    for arquivo, (asset_id, itens) in FOLHAS.items():
        folha = Image.open(FONTE / arquivo).convert("RGBA")
        celula = folha.width // 4
        for i, (icone_id, categoria, nome) in enumerate(itens):
            cx, cy = (i % 4) * celula, (i // 4) * celula
            icone = enquadrar(folha.crop((cx, cy, cx + celula, cy + celula)))
            pasta = pasta_categoria(categoria)
            pasta.mkdir(parents=True, exist_ok=True)
            caminho = pasta / f"{icone_id}.png"
            icone.save(caminho, optimize=True)
            por_categoria.setdefault(categoria, []).append((icone_id, icone))
            manifesto.append({
                "id": icone_id,
                "nome": nome,
                "categoria": categoria,
                "caminho": caminho.relative_to(RAIZ).as_posix(),
                "largura": MESTRE,
                "altura": MESTRE,
                "alpha": True,
                "fonte": {"folha": f"assets/source/spritecook/{arquivo}", "celula": i, "assetId": asset_id},
                "modelo": MODELO,
                "preset": None,
                "versao": 1,
                "proveniencia": "Gerado no SpriteCook pela conta do usuário (projeto MURIM)",
                "status": "generated",
                "fallbackId": None,
                "sha256": hashlib.sha256(caminho.read_bytes()).hexdigest(),
            })
    for categoria, icones in por_categoria.items():
        montar_atlas(categoria, icones)
    destino = RAIZ / "assets" / "manifests"
    destino.mkdir(parents=True, exist_ok=True)
    (destino / "spritecook.json").write_text(
        json.dumps({"schemaVersion": 1, "recursos": manifesto}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8")
    print(f"{len(manifesto)} ícones em {len(por_categoria)} categorias: "
          + ", ".join(f"{c}={len(v)}" for c, v in por_categoria.items()))


if __name__ == "__main__":
    main()
