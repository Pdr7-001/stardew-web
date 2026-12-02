# Vale Web — motor independente

Protótipo de exploração 2D para usar recursos de uma instalação legítima de Stardew Valley. Não é o jogo original nem um port completo. Nenhum asset proprietário é distribuído.

## Rodar

Requisitos: Python 3 e navegador moderno. Node 22 para testes; Git e GitHub CLI para publicar. Não precisa de npm install. O servidor local usa curl para preparar a biblioteca XNB de código aberto.

```sh
bash scripts/serve.sh
```

Abra http://127.0.0.1:8080 e clique em Demonstração para testar sem instalar o jogo. Na demonstração, explore a trilha horizontal até a saída direita; os mapas estão conectados. WASD/setas, E para falar, Esc para fechar, inventário e save. Controles táteis aparecem em dispositivos de toque.

## Recursos locais do jogo

**Importação direta (experimental):** selecione a pasta `Content` com XNB no site. O decodificador local xnb.js (LGPL-3.0-or-later) é obtido de um commit fixo na preparação do site, não em tempo de jogo. O leitor TBIN10 interpreta mapas e camadas. Alguns arquivos de dados modernos podem não ser suportados; a lista de candidatos XNB também inclui texturas. Escolha Farm/Town. Se houver erro, use a alternativa abaixo.

1. Instale SMAPI e StardewXnbHack compatíveis com a sua instalação, conforme https://github.com/Pathoschild/StardewXnbHack e https://smapi.io/.
2. Execute `bash scripts/extract.sh "/caminho/da/instalacao"`. O extrator original roda localmente e gera `Content (unpacked)`. O script não copia os recursos para o repositório. Se estiver no Chromebook, pode copiar a pasta extraída de seu próprio PC via armazenamento local.
3. No site, importe `Content (unpacked)`. Selecione um mapa TMX e jogue. A pasta original também pode ser importada diretamente pelo leitor experimental. O extrator usa um runtime do jogo para formatos personalizados.

## Arquitetura

- `assets.js`: File API, resolução case-insensitive de caminhos e cache de imagens.
- `map.js`: TMX ortogonal, CSV/XML/base64 (gzip/zlib), tilesets PNG/TSX, animações de tiles, camadas e propriedades Warp.
- `player.js`, `engine.js`: loop Canvas 2D, câmera, colisão, NPCs de demonstração, transições por Warp.
- `inventory.js`, `dialogue.js`: catálogos antigos e 1.6, itens grandes, retratos e páginas simples de diálogos.
- `audio.js`, `save.js`: reprodução de faixas locais compatíveis e saves IndexedDB.
- `demo.js`: gera assets próprios em memória para testes.
- `main.js`: interface e controles.

PNG originais são decodificados pelo navegador, sem filtros de suavização. Arquivos não são enviados ao servidor; não há endpoint de upload, chamada externa de runtime ou telemetria. Scripts não servem a pasta do jogo. O gitignore usa lista de permissões; não force o commit de assets. O workflow copia somente código conhecido. Os saves são por origem/dispositivo e a pasta precisa ser reimportada em cada sessão. A demo tem save separado.

## GitHub Pages

O repositório já está criado. Para ativar a hospedagem, abra Settings > Pages > Source > GitHub Actions e Actions > Pages > Run workflow. Depois cada aparelho abre a URL publicada e importa sua própria pasta local; o PC de casa não precisa ficar ligado. A URL prevista é https://pdr7-001.github.io/stardew-web/.

Para criar outro repositório em outra conta, o script `bash scripts/publish.sh` numa cópia nova cria `stardew-web` público na conta autenticada pelo GitHub CLI; não sobrescreve repo existente.

## Testes

`npm test` executa os testes unitários. A demonstração serve para verificação visual, controles, troca de mapa e save. Não foram usados recursos originais nos testes.

## Limites reais

Não implementa todos os formatos XNB ou modelos personalizados; StardewXnbHack + SMAPI é alternativa. Não implementa a lógica proprietária, agricultura, quests, eventos, agenda dos NPCs, casamento, combate, relógio, multiplayer, todos os tipos de mapas/portas, shaders ou saves oficiais. NPCs são posicionados experimentalmente perto da entrada, não segundo as agendas originais. O desenho do fazendeiro é aproximado e não compõe roupas/cabelo. A interface de diálogo não é a original; comandos condicionais não são interpretados. As strings embutidas de localização podem aparecer sem resolução. Catálogo é experimental, não uma economia fiel. Áudio XACT não é decodificado: só arquivos WAV/OGG/MP3/M4A que o usuário já tenha preparado. Nem todas as propriedades xTile têm equivalente. O nome Stardew Valley é usado apenas para indicar compatibilidade pretendida.

### Importação compactada (V8)
Selecione um RAR, ZIP ou 7Z local sem senha no menu. O worker WebAssembly lê e descompacta os recursos sem enviar o jogo ao servidor. A extração integral pode exigir bastante RAM, principalmente em arquivos grandes; se falhar, compacte somente Content. Limites: 768 MiB de entrada, 1,5 GiB descompactado. Não executa DLL/EXE. A opção de pasta continua disponível.

### V10: estado inicial de partida
Novo jogo cria perfil, tipo de fazenda, calendário, dinheiro, eventos vistos, encontros e terreno persistente. A camada Paths gera entidades com sprites importados. A introdução lê os comandos de texto do evento de chegada quando presente; a cena cinematográfica hardcoded do avô e a execução completa dos eventos ainda não foram implementadas. O save V10 usa um slot separado dos protótipos anteriores. As escolhas de roupa são aproximadas. Móveis, ferramentas, agricultura, cronograma dos NPCs e regras completas continuam pendentes.

### V11: menu de título
A importação abre uma tela de título com a placa, botões, paisagem e nuvens recortados dos XNB locais Minigames/TitleButtons, Minigames/Clouds e LooseSprites/Cursors. Novo jogo e carregar save são funcionais; cooperativo ainda indisponível; sair retorna à seleção de recursos. Não é execução do binário original. A criação de personagem usa prévia de sprites e mantém as limitações da V10.

### V12
A fazenda monta primeiro as construções, incluindo uma alternativa com os sprites locais para quando Data/Buildings não decodifica. Depois são gerados os marcadores de terreno, com áreas de entrada reservadas. A estufa usa a variante danificada quando o atlas conhecido está presente. O slot V12 é separado para não reaproveitar geração antiga. Não é reprodução integral do algoritmo original; construções especiais e variantes ainda dependem dos dados importados.

### V14
Schedules locais, caminhos de NPC no mapa atual, animação direcional, mobília por propriedades e Data/Furniture (fallback farmhouse), e interpretador parcial de eventos. Ainda não há cálculo completo de trajeto entre todos os mapas, condições de amizade, animações especiais e todos os comandos cinematográficos. Não inclui recursos proprietários. Saves V12 preservados.

### V15
Diálogos usam páginas, retratos e texto localizado; aparências de NPC usam dados e fallback. Prologue apresenta o atlas e falas locais do avô (reconstrução parcial), ônibus no BusStop, interação básica com baús, cama, TV, assentos e luzes, criação de personagem revisada. Não executa código original. Lojas, missões, todas as condições de eventos/diálogos, poses especiais, simulação completa de móveis e cinematografia ainda não são equivalentes. A aparência feminina e opções de criação continuam parciais.

### V16
Corrige portas com horário/amizade, portas internas, consulta básica Data/Shops, validação de quadros opacos, respostas de diálogo e tokens, interface com atlas MenuTiles, baú em grade, tela cheia no jogo. As regras completas de game state, lojas com consultas complexas, todas as rotas e eventos e validação visual com Content real continuam incompletas.

### V17
NPCs: combina dados modernos, disposições legadas e horários locais. Portas: ações e saídas reversas para residências, com horários inferidos somente quando faltam ações explícitas. Ferramentas iniciais e ações básicas, cultivo e rega persistentes. Não implementa integralmente combate, pesca, todas as condições ou a animação original das ferramentas. A inferência de portas e quadros precisa de validação com a instalação real.

### V18
Residências comuns acessíveis sem horário artificial; lojas e quartos privados conservam regras. Agendamento tolera diretivas e enum de estação. Conversas comuns exigem NPC carregado, no mapa e próximo. Eventos automáticos sem pré-condições verificáveis ou sem elenco válido são adiados; introdução é acionada separadamente. Botão NPCs exibe diagnóstico local. Eventos que dependem de condições não implementadas continuam indisponíveis. Não se garante paridade total de rotas com o jogo original.

### V19
Corrige a composição de roupas (quatro direções, posição da camisa, camada de cor e calças por gênero), usa quadros de ação do atlas local para ferramentas e aplica o efeito apenas no impacto. Recupera moradores comuns ausentes usando mapas e horários importados, separa NPCs sobrepostos e mantém diálogos ligados a atores visíveis. Coordenadas residenciais ausentes usam entrada caminhável; trajetos entre mapas e animação da ferramenta empunhada ainda aproximados.

A revisão V19 também calcula fases de saída e chegada entre mapas a partir dos horários locais (tempo de deslocamento aproximado). G oferece o item selecionado ao NPC próximo, usando Data/NPCGiftTastes, limites diários e semanais e reação local. A ação de ferramenta altera o terreno uma única vez, no quadro de impacto.

A composição também recolore as três amostras de manga a partir da camisa escolhida, em cache. Ferramentas usam regiões 16x32 direcionais da folha original quando disponíveis, em vez de apenas seu ícone de inventário. O posicionamento fino dos sprites de ferramenta ainda é aproximado.

Índices de arquivos e caminhos de mapas são armazenados em cache durante a partida para evitar varreduras repetidas de toda a instalação ao calcular rotinas; novas importações invalidam os índices.

### V20
Rotinas: prioridade de datas e amizade, diretivas MAIL/NOT/GOTO, localização inicial às 0h, retorno à cama, e seleção de diálogos sazonais. Grafo de mapas usa warps da instalação para simular deslocamento por cenários intermediários, com duração aproximada. Animações de atividade são lidas de Data/animationDescriptions. Diagnóstico distingue rotinas disponíveis de arquivos ausentes e erros. Não cria multidões artificiais; locais inacessíveis e condições desconhecidas ainda exigem revisão. Nenhuma textura ou arquivo do jogo é distribuído.

As conexões explícitas prevalecem sobre caminhos inferidos por saída reversa. O diagnóstico também lista rotinas ausentes e erros de decodificação no console do navegador, sem alterar a lógica de presença dos moradores.

### V21
NPCs: condições de desbloqueio conhecidas, recuperação por horários locais, substituições de destinos, rotas ponderadas por distância, progresso ao entrar no mapa e passagem por portas internas. Relatório local registra rotinas e sprites efetivamente carregados, sem enviar dados automaticamente. Ferramentas: pivô de empunhadura, rotação dos quadros e braço do regador; plantio tem animação sincronizada, partículas por ação. A instalação real não foi validada neste ambiente. Tempos e encaixes ainda aproximados.

### V22
Corrige a normalização das estações e identificadores no catálogo local de cultivo, que podia bloquear sementes válidas. Mantém o estado de solo, rega, crescimento por fase, colheita e rebrota nos saves existentes. Mensagens explicam tentativas inválidas; um marcador geométrico próprio indica a planta se a textura importada estiver indisponível. Testes usam dados sintéticos, sem arquivos do jogo. A revisão não altera o sistema de NPCs.

### V23
Corrige a prioridade das camadas na colisão de mapas: um piso superior explicitamente transitável pode atravessar água na camada inferior. Água sem passagem, camadas sólidas, obstáculos e limites continuam bloqueados. Verificado com mapas sintéticos e movimento nas quatro direções; a ponte específica da instalação local ainda precisa de validação.

### V24 — Expedição subterrânea independente
Acrescenta uma mina original de oito galerias geradas deterministicamente com depósitos de três minerais próprios, sentinelas móveis, colisão, gasto de energia, extração com picareta e combate simples com picareta/foice. A passagem adiante abre após afastar as sentinelas e extrair dois depósitos; o portal de saída fica sempre disponível. O estado da expedição e as recompensas persistem no mesmo save. Usa conexões de entrada reconhecidas nos mapas importados, ou um marcador original MINA em uma região caminhável da montanha. Não reproduz os andares, monstros, regras ou recursos da mina do jogo original. Verificado com dados sintéticos; a entrada da instalação local ainda precisa de validação.

### V25 — Interações cívicas independentes
Reconhece propriedades de ação de recipientes nos mapas locais e acrescenta recipientes próprios de reaproveitamento quando essas propriedades não estão disponíveis. Use E, clique direito ou clique esquerdo no recipiente adjacente; a abertura animada entrega um material recuperável por recipiente por dia de jogo. O projeto do bairro possui um mural na área comunitária, doações, duas cenas narradas originais e um diário de três objetivos (J ou Objetivos), com recompensas únicas. Salva progresso, coletas, contribuições e cenas vistas no slot existente. As cenas, missões e recompensas são próprias do motor; não reproduzem os roteiros ou as coleções completas do jogo original. Testes usam mapas e dados sintéticos.

### V26 — Retorno seguro e cavernas originais aprimoradas
Corrige a seleção da posição de volta à superfície usando a última área caminhável e a área de colisão do personagem; evita portas, warps, camadas dianteiras e pontos isolados. Se o mapa de retorno não tiver uma posição válida, tenta a fazenda. A posição de saves que esteja em colisão é recuperada. A expedição independente tem corredores, paredes internas conectadas e persistentes, quatro paletas de rocha próprias, depósitos e criaturas com desenho original e busca de caminhos ao redor de obstáculos. A entrada retoma a galeria desbloqueada. Não reproduz os mapas ou texturas da mina do jogo original. Testes sintéticos validam retorno, colisões, conectividade e persistência; a instalação real ainda requer verificação.

### V27 — Estação de acesso subterrânea
A entrada da mina abre uma estação original, com trilhos, carrinho, lanternas, caixas e uma escada independente. Use E perto da escada para a primeira galeria ou junto ao carrinho para retomar a galeria liberada mais profunda. O portal de retorno de uma galeria leva à estação; a saída da estação devolve o personagem à superfície com o desembarque seguro da V26. O progresso das galerias e o destino de retorno continuam no save, inclusive ao salvar na estação. A estação usa geometria e arte próprias e não reproduz a sala do jogo original. Testes sintéticos cobrem a rota completa e os pontos caminháveis.

### V28 — Galerias compactas e acabamento visual
Novas galerias têm 15×13 tiles (antes 19×15), 4–6 depósitos e 1–3 sentinelas. O objetivo de extrair dois depósitos e afastar as sentinelas continua; ambas as passagens são escadas de madeira. Salas já criadas permanecem com as dimensões e os objetos gravados, para não invalidar coordenadas do save. O saguão tem plataforma de carga, carrinho detalhado, passarela de madeira, lanternas e acabamento rochoso contínuo. O piso sem grade, faces de rocha, depósitos, escadas e criaturas usam arte original em pixel art procedimental; não copiam as texturas ou salas do jogo original. Testes sintéticos cobrem geração compacta, conectividade, compatibilidade com V27 e transições.

### V29 — Importação RAR
O seletor aceita RAR 4 e 5, ZIP, 7Z e pastas. RAR usa o decoder UnRAR em um worker isolado, extraindo somente recursos reconhecidos e suportando arquivos sólidos de volume único, sem senha. A extensão não é suficiente: a assinatura real é verificada. Erros de arquivo incompleto, senha e múltiplos volumes são informados. A importação é local; a seleção de pasta continua disponível. Limites de memória do navegador continuam aplicáveis (768 MiB compactado e 1,5 GiB descompactado). O save existente é preservado.


### V30 — Adaptação de mapas locais para estações
A estação pode usar um mapa carregado pelo importador local, sem gerar uma cópia de suas camadas ou texturas. A adaptação mantém a colisão e identifica a entrada, o retorno à superfície e interações de descida/carrinho a partir de propriedades do mapa; aceita os metadados ExpeditionDescent, ExpeditionCart, ExpeditionExit e EntryLocation. Se não houver metadados suficientes, fornece marcadores neutros em posições acessíveis. Se não houver mapa disponível, mantém a estação independente. Galerias compactas e progresso continuam intactos, inclusive a saída segura. O save registra o mapa de origem para evitar reutilizar coordenadas de outro cenário. Testes usam mapas sintéticos, não instalações comerciais.


### V31 — Recompensas e renderização por catálogo local
O inventário resolve índices numéricos, índices padrão, texturas declaradas e tamanhos de ícones a partir dos metadados importados. A expedição escolhe pedras, minérios, geodos e cristais disponíveis no catálogo do jogador, com a mesma região do atlas utilizada no mapa e no inventário. Recipientes selecionam materiais recuperáveis de acordo com os nomes e tags disponíveis; a coleta mantém o progresso e a elegibilidade para doação. Quando os recursos locais não estão disponíveis, utiliza os itens próprios já existentes e um indicador visível de textura ausente. Não inclui texturas do jogo, IDs fixos de recompensas ou mapas copiados. Novas galerias verificam a acessibilidade de cada depósito, criatura e escada; saves antigos permanecem válidos. Testes sintéticos cobrem catálogo, regiões de textura, recompensas, doações, saves e centenas de salas geradas. A instalação comercial não foi testada.


### V32 — Expedição extensa e serviços da estação
A expedição independente possui 40 galerias compactas, quatro regiões visuais próprias, três tipos de criaturas com velocidade e dano distintos, vida separada da energia, saques recolhíveis, equipamentos de exploração e melhorias de picareta. Próximo ao carrinho, E abre o menu de seleção de qualquer galeria desbloqueada, descanso, armazenamento, processamento de geodos com minerais do catálogo local, recompensas de progresso a cada quatro galerias e renovação voluntária de galerias concluídas uma vez por dia. As recompensas únicas e a progressão anterior são preservadas. Derrota aciona resgate seguro e uma pequena perda de dinheiro; o descanso repõe vida. A revisão não reproduz a mina, personagens ou tabelas de eventos do jogo original. Verificada com testes sintéticos; instalação comercial não testada.
