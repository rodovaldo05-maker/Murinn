# Changelog

## 0.11.0 — Escolas de combate: punhos, armas e selo de mão

### Alterado
- **Punhos só com golpes físicos.** Magia, fogo e Qi saíram da postura de punhos. Três estilos de luta, escolhidos na aba Técnicas, mudam o combo do ataque e as técnicas:
  - **Punho do Tigre Negro** — jab → direto → cotovelada → gancho → ombrada. Técnicas: Cem Punhos do Tigre, Ombrada do Tigre, Garra Rasgante; defesa Guarda de Antebraço; esquiva Passo do Tigre.
  - **Perna da Garça** — chute baixo → chute frontal → chute alto → rasteira → chute giratório. Técnicas: Chute Tornado, Rasteira da Lua Crescente, Joelhada Voadora, Chute do Machado; esquiva Salto da Garça.
  - **Garra do Urso** — empurrão → joelhada → cotovelada descendente → pisão → agarrão e projeção. Técnicas: Agarrão e Projeção, Pisão Sísmico, Cabeçada de Ferro, Ombrada; defesa Corpo de Bronze; esquiva Investida do Touro.
- **Cada arma tem estilo, combo e técnicas próprios** (pela classe da arma equipada):
  - **Espada** (Nuvem Fluida) — cortes em todas as direções e estocada; Corte de Qi, Giro da Lâmina, **Mil Estocadas**, **Corte que Parte o Céu** (meia-lua vertical de Qi), Espelho da Lâmina, Estocada Relâmpago.
  - **Sabre** (Vento Norte) — diagonal pesado → revés baixo → giro → golpe esmagador; Lua Crescente (três meias-luas), Tornado de Lâminas, Corte Parte-Montanha (salto e impacto), Saque Relâmpago, Bloqueio do Dorso.
  - **Lança** (Dragão Serpente) — estocada → estocada alta → varredura baixa → giro da haste → investida; Chuva de Estocadas, Varredura do Dragão, Lança Cometa, Investida da Serpente, Roda da Haste. Guarda de duas mãos na haste.

### Adicionado
- **Selo de Mão** na barra de itens: as mãos formam o selo e o ataque dispara esferas de Ki (mão direita, esquerda, disparo duplo). Técnicas místicas e elementais ficam aqui: Esfera de Ki Concentrado (explode), Lança do Trovão, Selo da Chama, Lâminas de Vento, Lanças de Gelo, Vórtice Sombrio, Lótus Restauradora, **Passo do Vazio**, Selo da Muralha de Terra (defesa) e Passo Encurtado (esquiva).
- Mais de 40 poses novas: golpes de punho, sabre e lança, selos, investidas com salto, agarrão e arremesso.
- **Atordoamento:** rasteira, pisão, agarrão, cabeçada e golpes pesados deixam bandidos cambaleando por cerca de 1 s.
- Aba Técnicas com abas Punhos · Espada · Sabre · Lança · Selo, seletor de estilo de luta e o combo de cada estilo.
- Saves antigos: os conjuntos de técnicas passam para os estilos novos e o Selo de Mão entra na barra.


## 0.10.0 — Caminhos de treino: Físico, Corporal e Alma

### Adicionado
- **Divisor de treino em três caminhos**, cada um com níveis, experiência própria, bônus permanentes e exercícios específicos (`src/data/training.json`):
  - **Treinamento Físico** (10 níveis: Iniciante → Origem; +2 ataque, +8 fôlego máx., +1 agilidade por nível): Flexão, Agachamento, Kata de Punhos, **Postura do Cavalo** (nova) e Corrida.
  - **Treinamento Corporal** (7 níveis: Pele de Ferro → Medula Divina; +2 defesa, +15 vida máx. por nível): **Têmpera de Ferro** (golpeia o próprio corpo, custa um pouco de vida, nunca abaixo de 25%), **Banho de Ervas** (gasta 1 erva por repetição) e golpes no boneco.
  - **Treino da Alma** (9 níveis: Consciência Desperta → Alma Imortal; +12 Qi máx., +0,4 Qi/s, +4% dano de técnicas por nível): **Contemplação** (alivia a fadiga), **Visualização do Lótus** (gasta Qi) e boneco de reflexos.
- Animações próprias para os novos exercícios (preparo, sustentação, retorno), com partículas de cada caminho.
- Seletor do botão Treinar com abas por caminho: nível, barra de experiência, bônus atuais e por nível, custo de cada exercício e motivo quando não dá para começar.
- Nova aba **Treinos** no menu. Aviso, anel de luz e som ao subir de nível; a vida e o Qi máximos crescem na hora.
- Missões: O Caminho do Esforço, Pele de Ferro e Mente Serena. Saves antigos recebem os caminhos no nível 1.


## 0.9.0 — Cultivo mais rápido e bestas espirituais

### Alterado
- **Cultivo muito mais rápido.** Meditar, nadar e escalar contavam uma "repetição" a cada quadro (60 por segundo) e o rendimento caía a 20% em meio segundo; agora contam por segundo de atividade. Penalidade por repetição mais branda (mínimo de 40%) e que se recupera rápido, ganho ×2,5, estágios mais baratos e limite de 3 estágios por minuto. Primeiro reino: ~2,5 min lutando e variando, ~5 min só meditando (antes, dezenas de minutos). Tudo ajustável em `src/data/realms.json → ritmo`.
- "+N Qi" dourado sobe sobre o discípulo quando ele ganha cultivo.

### Adicionado
- **Corcel de Chifre Espiritual:** dois selvagens (nordeste e noroeste). Pastam, vagueiam e fogem de quem chega correndo ou lutando. Aproxime-se andando e ofereça Pãezinhos no Vapor: cada oferta dá confiança; em 100% o contrato é selado com 30 de Qi.
- **Montaria:** a besta contratada segue o discípulo (galopa se ficar para trás) e pode ser montada: Correr galopa, Pular salta, Interagir desmonta; câmera mais aberta; não entra em água funda. Trote e galope procedurais, pastar, cauda e crina. O contrato fica salvo.
- Missões: Laço Espiritual e Vento no Galope. Bestas no minimapa.

## 0.8.2 — Combo do ataque básico

### Corrigido
- O ataque básico repetia sempre o primeiro golpe. Tocar durante a recuperação reiniciava o combo e toques durante o golpe eram descartados. Agora o toque é guardado e encadeia o próximo golpe: espada (horizontal → revés → ascendente → descendente → estocada) e punhos (jab → direto → cotovelada → chute baixo → gancho → chute alto).
- Segurar o botão de ataque continua o combo sozinho.
- Teste automático `tests/e2e/combo.mjs` cobre toques rápidos, lentos, botão segurado e punhos.

## 0.8.1 — Correção do menu no celular

### Corrigido
- Aba de Missões (e outras listas longas) no celular: a janela do menu crescia com o conteúdo e era empurrada para fora da tela, cortando a lista. Agora a janela tem altura fixa e só a lista rola com o dedo.
- Com o menu aberto, os avisos aparecem no rodapé em vez de cobrir as primeiras linhas.

## 0.8.0 — Animação própria para cada ação

### Adicionado
- **Itens com gesto:** pílula levada à boca, elixir e antídoto bebidos com a cabeça para trás, pãezinhos comidos em mordidas, talismãs de cura e proteção erguidos à frente, talismã de fogo arremessado (recua e lança). O objeto aparece na mão esquerda e o efeito acontece no instante do gesto; ser atingido antes não gasta o item. Nadando, escalando ou no ar o efeito continua imediato.
- **Técnicas com pose própria:** Corte de Qi (ergue e corta em diagonal), Giro da Lâmina (braço estendido, corpo baixo), Chute Tornado (impulso, salto girando, aterrissagem), Estocada Relâmpago (investida quase horizontal), Espelho da Lâmina (lâmina vertical de aparo), Pele de Bronze (base firme, punhos na cintura, tremor de tensão).
- **Sacar e guardar:** mão ao cabo atrás do ombro e arco até a guarda (ou o inverso); a espada troca de lugar na metade do gesto.
- **Ferramentas na mão:** picareta ao minerar, machado ao cortar lenha, martelo na forja, concha no caldeirão. A espada vai para as costas durante coleta, ofício e treino.
- **Renascer:** o discípulo se levanta de joelhos, com o brilho do Qi.
- **Chefe:** golpe sísmico com agachamento, salto com a lança erguida e lança cravada no chão.
- **Aldeões:** acenam quando o discípulo chega e gesticulam conversando; a ferreira martela.
- Laboratório: todas as animações novas com os objetos nas mãos.

## 0.7.0 — Vila viva, profissões e comércio

### Adicionado
- **Coleta:** 19 pontos no mapa (ervas, veios de minério com chance de cristal, troncos espirituais) com animação própria (colher ajoelhado, picareta, machado). Os pontos somem ao coletar e renascem depois.
- **Alquimia** (caldeirão ao lado do pagoda): pílulas de cura e de Qi, antídoto, elixir, pílula de ruptura e os três talismãs.
- **Forja** (na vila): sabre, lança, Lâmina de Jade Celeste (arma nova), elmo, peitoral, luvas e botas.
- Fabricação transacional: os materiais saem da bolsa ao começar, o produto entra ao terminar e, se você se mover, atacar ou for atingido, tudo volta. Com a mochila cheia, nada se perde.
- **Mercador Wen:** compra e venda com pedras espirituais; estoque limitado que se repõe com o tempo.
- **Aldeões** com rotina: andam pela vila de dia, a ferreira martela na forja, todos vão para casa à noite.
- Botão de interagir (E) com aviso na tela e barra de progresso de coleta e fabricação. Pontos de coleta e aldeões no minimapa; oficinas e mercador no mapa.
- Missões: Mãos da Terra, Aprendiz de Alquimista, O Primeiro Martelo e Pechincha.

## 0.6.0 — Golpes variados e treinamentos

### Adicionado
- **Combo de espada em 5 golpes:** horizontal (direita → esquerda), revés (esquerda → direita), ascendente (de baixo para cima, lança o alvo), descendente com as duas mãos e estocada final que empurra. O rastro de cada corte aparece no plano do golpe (horizontal, diagonal ou vertical), mais forte na ponta.
- **Combo de punhos em 6 golpes:** jab, direto, cotovelada, chute baixo, gancho e chute alto giratório. Chutes com perna de apoio flexionada, giro do quadril, tronco inclinado e guarda alta; rastro verde nos chutes e dourado nos socos.
- Sem arma (mãos livres): jab e empurrão de palma.
- Inimigos variam entre corte horizontal, revés, ascendente e descendente.
- **Treinamentos:** botão Treinar (mãos livres) com flexão, agachamento e kata de punhos; a repetição só conta com o ciclo completo, gasta fôlego e aumenta a fadiga. Corrida conta a distância correndo. Boneco de reflexos (faixa vermelha) avisa e golpeia: defender, aparar ou esquivar no tempo certo conta como reflexo.
- Missões: Corpo de Ferro, Pernas de Pedra, Kata do Discípulo, Reflexos de Garça e Vento nos Pés.
- Laboratório: combos completos de espada e punhos, flexão e agachamento.

## 0.5.0 — Posturas, barra de itens, escalada e natação

### Adicionado
- **Posturas:** segurar a arma, os punhos ou nada. A barra de itens no centro tem a arma e as mãos; tocar troca a postura (tocar de novo solta). Botão próprio para guardar/sacar a arma (H), que vai para as costas.
- **Técnicas por postura:** os 4 botões em arco ao redor do ataque mostram as técnicas equipadas da postura (espada ou punhos); sem nada aparecem só ações básicas (meditar, correr, Passo do Vazio, sacar). Defender e Esquivar ficam fixos, a menos que o conjunto tenha técnica de defesa ou de esquiva equipada.
- **Técnicas novas:** Giro da Lâmina, Estocada Relâmpago (esquiva), Espelho da Lâmina (aparo com contra-ataque), Punhos do Dragão (rajada de 8 golpes), Chute Tornado, Pele de Bronze (escudo).
- **Barra de itens** em duas páginas: pílulas, elixir, alimento, antídoto, talismãs de cura (regeneração), fogo (arremesso com queimadura) e proteção (escudo), pesos de treino (cultivo +50%, movimento mais lento). Itens podem ser fixados ou retirados da barra pela Bolsa.
- **Painel de Técnicas:** monta os conjuntos de espada e de punhos (4 slots + defesa + esquiva), só com técnicas compatíveis.
- **Escalada:** agarrar paredes de pedra (penhasco, plataforma, mirante, pedras da margem), subir, descer, andar de lado, salto de parede, soltar, içar-se na borda; gasta fôlego.
- **Natação:** lago fundo com rampa de areia; crawl, flutuar, mergulhar e subir, ar limitado (fôlego) e afogamento, sair pela rampa ou se içando na borda; respingos e ondulações.
- **Mundo:** lago, penhasco escalável com cristais no topo, ciclo de dia e noite de 8 minutos, nome da área na HUD.
- **Missões:** O Penhasco do Eremita e Travessia do Lago.
- Controles no PC: 1–4 técnicas · Z X C V B N Q F barra de itens · H guardar/sacar.

## 0.4.0 — Animações refeitas e Passo do Vazio sem plataforma

### Alterado
- **Passo do Vazio:** sem plataforma colorida, cacos ou anéis; o personagem pisa no próprio vazio e nada aparece embaixo dele. O impacto final no chão solta só poeira.
- **Parado:** respiração, troca lenta de peso entre as pernas, olhar que varre o entorno; guarda baixa com espada ou postura relaxada sem arma (guarda do monge perto de inimigos).
- **Caminhada e corrida:** mistura contínua conforme a velocidade, joelho que dobra no balanço e flexiona no apoio, impulso do quadril, balanço e torção de quadril e tronco, inclinação na corrida, passadas mais longas ao correr, espada baixa sem tocar o chão.
- **Golpes de espada:** quatro chaves por golpe (guarda, antecipação, impacto com leve excesso, acompanhamento) com curvas de aceleração, rotação de quadril e tronco e avanço do pé.
- **Salto e pouso:** impulso agachado, pernas recolhidas subindo e estendidas caindo, braços equilibrando; pouso amortecido proporcional à velocidade da queda.
- **Técnicas:** gesto próprio por tipo (corte de Qi, leque de gelo, vórtice erguido e cravado, cura com os braços ao céu, palma do monge).
- **Dano e queda:** recuo que inclina para o lado do golpe; queda em duas etapas (joelhos cedem e o corpo tomba para trás). Valem para inimigos e chefe.
- **Esquiva e meditação:** mergulho baixo com passada longa; meditação com respiração e leve levitação.
- Laboratório: novas poses (salto e pouso, esquiva, dano recebido, queda).

## 0.3.0 — Todos os personagens com corpo NEXUS

### Alterado
- Jogador, bandidos e chefe usam os corpos-base do NEXUS (Padrão, Feminino, Musculoso, Largo). O corpo procedural anterior foi removido.
- Mãos do NEXUS trocadas pelas mãos do MURIM (palma, 4 dedos em duas falanges, polegar), maiores para acompanhar os antebraços.
- Pegada: o cabo atravessa o punho fechado; a lâmina sai pelo lado do polegar e o pomo pelo lado do dedo mínimo.
- Tampões chanfrados nos ombros, cotovelos, quadris, joelhos e tornozelos, medidos no próprio modelo, cobrindo as frestas ao dobrar.
- Rosto refeito: olhos, sobrancelhas, nariz curto e boca fina rentes ao rosto.
- Personagem feminina sem roupa no tronco usa blusa preta.
- Removido o contorno escuro (casco invertido), que vazava em listras pretas entre peças sobrepostas.

## 0.2.0 — Corpos e animações

### Adicionado
- **Corpo anatômico novo (BodyRig):** blocos chanfrados, proporções dos 4 biotipos do NEXUS (Padrão, Feminino, Musculoso, Largo), espessura 24% maior que o NEXUS (corpos mais encorpados), peitoral, abdômen, deltoides, bíceps, panturrilhas, mãos com dedos que fecham, rosto, cabelo, pés que ficam planos, luz de contorno e contorno escuro (qualidade média e alta).
- **Trajes em camadas:** Discípulo, Bandido (colete), Mestre (manto longo), Monge Carmesim e Corpo base; painéis da túnica acompanham as pernas.
- **Chefes com o corpo do NEXUS:** os 4 corpos-base exportados em GLB (`public/models/`), com cores do traje por região, cabelo e olhos. O Mestre Lâmina Rubra usa o NEXUS Musculoso.
- **Passo do Vazio (do Vorathys), 50% mais rápido:** saltos em arco entre plataformas de energia, subir com Pular, descer com Defender, pisada que quebra a plataforma e queda com impacto em área. Poses originais por fase (impulso, salto, pouso, pisada, queda, recuperação).
- **Golpes do Monge Dragão:** combo desarmado (jab, direto, gancho) quando nenhuma arma está equipada, bloqueio de mãos cruzadas, guarda marcial e palma dupla na Palma Flamejante.
- **Laboratório de Corpos** (`lab.html`, atalho em Configurações): biotipo, traje, pele, poses (inclui as do monge e o Passo do Vazio), vistas, comparação dos 4 biotipos e corpo de chefe NEXUS.
- Configurações: biotipo, traje e pele do personagem.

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
