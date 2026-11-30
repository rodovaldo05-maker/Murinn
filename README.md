# MURIM

RPG de cultivo Murim em voxel 3D: terceira pessoa, combate em tempo real, HTML/JavaScript empacotado para Android.
Especificação: *Murim — Projeto Mestre V2.0*. Esta é a **versão de teste 0.10.0**, com um personagem jogável numa arena.

## Instalar no celular

1. Baixe `builds/murim-0.10.0-teste.apk` no aparelho (as versões anteriores continuam em `builds/`).
2. Abra o arquivo e permita "instalar apps de fontes desconhecidas" quando o Android pedir.
3. O jogo abre em paisagem e em tela cheia. Funciona offline.

O APK é de **depuração** (assinado com chave de teste), adequado para testar e não para publicar na loja.

## O que dá para testar

| Sistema | Como testar |
|---|---|
| Movimento | Joystick à esquerda. Botão de corrida ao lado gasta fôlego (barras amarelas). Arraste em área livre da tela para girar a câmera. |
| Física | Rampa de madeira até a plataforma a oeste (sobe), rampa de pedra íngreme (não sobe), escada a nordeste, pulo. |
| Treinamento | Guarde a arma e toque em Treinar: flexão, agachamento, kata. Corra para treinar corrida. Defenda os golpes do boneco de faixa vermelha (reflexos). |
| Combate | Espada: combo de 5 golpes (horizontal, revés, ascendente, descendente, estocada). Punhos: 6 golpes (jab, direto, cotovelada, chute baixo, gancho, chute giratório). Botão grande, defesa frontal (escudo azul; consome fôlego), esquiva com invencibilidade (roxo), travar alvo (mira). |
| Técnicas | Barra inferior: Corte de Qi, Palma Flamejante (queimadura), Lanças de Gelo (lentidão), Vórtice Sombrio (puxa), Lótus (cura), Passo do Vazio (voo pisando no vazio, sem nada embaixo: joystick salta, Pular sobe, Defender desce, a técnica de novo pisa e cai com impacto). Custam Qi e têm recarga. |
| Corpos | Configurações → biotipo, traje, pele e Laboratório de Corpos. Sem arma equipada o personagem luta com os golpes do monge. |
| Profissões e comércio | Toque no aviso (ou E) perto de ervas, veios e troncos para coletar. Caldeirão de Alquimia ao lado do pagoda e Forja na vila fabricam pílulas, talismãs, armas e armaduras. Mercador Wen na vila compra e vende. |
| Bestas | Corcéis de chifre a nordeste e noroeste (triângulos no minimapa): chegue andando e ofereça pãezinhos até 100% de confiança. Depois ele segue você; interaja para montar e desmontar. |
| Inimigos | 3 bandidos a leste (piscam em vermelho antes de golpear) e o chefe Lâmina Rubra a sudoeste (golpe sísmico com aviso no chão; mais rápido abaixo de 50% de vida). |
| Cultivo | Bonecos de treino, combate e meditação (botão de lótus à direita; mais forte perto do pagode) dão progresso com retornos decrescentes. 9 estágios → perfeição → Ruptura no painel Cultivo. |
| Posturas | Barra de itens no centro: toque na espada ou nas mãos para segurar (toque de novo solta). Botão de bainha guarda/saca a arma. Os 4 botões ao redor do ataque mudam conforme a postura; sem nada, só ações básicas. |
| Itens | Barra em duas páginas com pílulas, talismãs (cura, fogo, proteção) e pesos de treino; bolsa com abas; fixar itens na barra; equipar e desequipar muda os atributos. |
| Escalada e natação | Penhasco a noroeste, plataforma e mirante: pule contra a parede para agarrar, mova para escalar, Pular salta da parede. Lago a leste: rampa de areia, Defender mergulha, Pular sobe, nade até a borda para sair. |
| Missões | 6 missões com progresso real e recompensa resgatável. |
| Save | Automático a cada 20 s, ao abrir/fechar o menu e ao sair do app. Configurações → Apagar progresso. |

No PC (navegador): WASD move · mouse esquerdo/J ataca · K defende · Shift esquiva · Espaço pula · R corre · T trava alvo · M medita · 1–4 técnicas · Z X C V B N Q F barra de itens · H guardar/sacar · botão direito do mouse gira a câmera · I/Esc abre o menu.

## Desenvolvimento

```bash
npm install
npm run dev            # servidor local (abrir no navegador)
npm test               # testes de unidade (cultivo, combate, inventário, save)
npm run build          # build web em dist/
npm run android:apk    # build + sync Capacitor + APK de depuração (precisa do Android SDK)
```

- Ícones: `python3 -I tools/preparar_assets_web.py` copia os ícones aprovados para `public/icons` em 128 px.
- Ícone do app e tela de abertura: `python3 -I tools/gerar_icones_android.py`.
- Teste de fumaça no navegador: `npx vite preview --port 4173` e depois `node tests/e2e/jogar.mjs <pasta>`.

## Estrutura

```
src/core         barramento de eventos tipados, RNG com seed
src/physics      Rapier: colisores estáticos e cápsulas cinemáticas
src/render       renderizador, rig voxel articulado com poses procedurais, efeitos
src/camera       câmera orbital com colisão e travamento de alvo
src/input        ações semânticas: teclado, mouse, toque, gamepad
src/world        arena de teste
src/game         jogador, inimigos, combate, missões e orquestração (passo fixo de 60 Hz)
src/cultivation  regras puras de reinos, estágios, ganho e ruptura
src/inventory    inventário e equipamento atômicos
src/persistence  save versionado com checksum, backup e migração
src/ui           HUD (1280×600 virtuais, escalada por igual) e painéis
src/data         JSON versionado: reinos, itens, técnicas
```

Veja `progress.json` para o estado de cada fase e `CHANGELOG.md` para as mudanças.
