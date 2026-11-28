# SpriteCook — status dos recursos

Projeto SpriteCook: **MURIM**. Modelo: `gpt-image-2.5-sunburst` (1K, fundo transparente).
Estilo: a folha 01 (armas e armaduras) foi aprovada como amostra e usada como referência de estilo nas demais.

## Concluído (status `generated`, aguardando revisão no jogo)

| Folha | Família (catálogo I.4) | Ícones |
|---|---|---|
| 01 | Armas, armaduras | 16 |
| 02 | Roupas, consumíveis, recursos | 16 |
| 03 | Recursos, artefatos, talismãs, pergaminho, pedras espirituais, manual | 16 |
| 04 | Técnicas físicas, técnicas de armas, mobilidade | 15 |
| 05 | Elementos, cultivo | 15 |
| 06 | Treino, profissões, bestas | 15 |
| 07 | Atributos, estados | 13 |
| 08 | Interface | 12 |
| 09 | Mundo | 7 |
| **Total** | | **125** |

- Folhas originais: `assets/source/spritecook/`
- Ícones mestre 256 px: `assets/icons/{items,skills,mobility,professions,stats,status,world}/` e `assets/ui/icons/`
- Atlas 256/128/64/32 px com padding de 2 px: `assets/atlases/`
- Manifesto: `assets/manifests/spritecook.json`
- Reprocessar: `python3 tools/recortar_folhas_murim.py`

Custo: 136 créditos (8 para a amostra + 16 por folha com referência).

## Pendente

- **Itens com ID real:** o catálogo usado é o de famílias do capítulo I.4. Ainda falta cruzar com os IDs reais de itens, técnicas e profissões, que só existirão quando houver código e dados do jogo no repositório.
- **UI kit** (molduras, slots, barras, joystick, botões com estados): não gerado.
- **Texturas** (capítulo I.6): não geradas.
- **Revisão no jogo:** testar legibilidade a 32 e 64 px dentro da HUD real antes de mudar para `approved`.
