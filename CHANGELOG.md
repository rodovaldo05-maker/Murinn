# Changelog

## 0.1.0 — Versão de teste jogável

### Adicionado
- Base Vite + Three.js + Rapier (WASM embutido, funciona offline) + Capacitor Android.
- Simulação em passo fixo de 1/60 s com até 4 subpassos, renderização interpolada e pausa ao ocultar o app.
- Personagem voxel articulado (pelve, tronco, cabeça, braços, antebraços, coxas, canelas) com poses procedurais e transições suavizadas: parado, corrida, ar, combo de espada em 3 golpes, defesa, esquiva, técnicas, meditação, atingido, queda.
- Cápsula cinemática: degraus de até 0,45 m, rampas de até 45°, aderência ao chão, gravidade.
- Câmera orbital em terceira pessoa com colisão por raio, travamento de alvo e tremor de impacto.
- Combate: janelas de preparo, ativo e recuperação; registro de golpes que impede dano duplicado; defesa frontal com custo de fôlego; esquiva com invencibilidade; empurrão; postura dos inimigos.
- 6 técnicas com custo de Qi, recarga, projéteis com varredura contínua contra paredes, área frontal, campo de puxão, cura e teleporte com validação de destino.
- Estados alterados: queimadura (dano por segundo) e congelamento (lentidão).
- Inimigos com IA de estados (patrulha, perseguição, preparo telegrafado, golpe, recuperação, volta ao ponto de origem, renascimento) e chefe com golpe sísmico e fase enfurecida.
- Cultivo: 25 reinos × 9 estágios, ganho = base × qualidade × desafio × recuperação × novidade, limite por janela de 60 s, perfeição, ruptura com tribulação visual e falha recuperável.
- Inventário de 30 espaços, equipamento em 6 slots, consumíveis com recarga, saque.
- 6 missões com recompensa atômica.
- HUD conforme a referência: retrato, vida, Qi, fôlego, reino, minimapa, atalhos, barra de técnicas com recarga radial, joystick, grupo de ações; escala uniforme para qualquer tela.
- Painéis: bolsa, equipamento, cultivo, meridianos, elementos, técnicas, missões, mapa e configurações (qualidade, sensibilidade, volume, efeitos reduzidos, FPS, apagar progresso).
- Save local versionado com checksum, backup e migração.
- Áudio sintetizado com Web Audio, sem arquivos externos.
- 13 testes de unidade e um teste de fumaça no navegador.
- APK de depuração `builds/murim-0.1.0-teste.apk`.
