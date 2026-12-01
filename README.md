# Escritório Virtual Movtec

Escritório 2D em pixel art com visão de cima para a equipe Movtec (até ~14 pessoas). Cada um monta seu bonequinho, tem status, pode acenar, conversar no chat e andar pelo mapa com áreas por equipe. Quando os bonecos chegam perto, a voz liga sozinha (WebRTC, ponto a ponto), e o volume cai conforme se afastam. A Sala de Reunião é privada: só quem está dentro se ouve.

**No ar:** https://escritorio-virtual-movtec.vercel.app

## Stack

- React 19 + TypeScript + Vite
- Canvas 2D (câmera com zoom, sprites e ordenação por profundidade)
- Supabase Realtime (presença, posições, chat, sinalização da voz, TVs, quadros e música; nenhuma tabela)
- WebRTC para a voz (STUN do Google + TURN gratuito Open Relay)

## O que tem

- Salas por equipe (HelpDesk, Processos, Desenvolvimento, Infra, Marketing, Chefes), Sala da Daily, Copa, Sala de Música e Sala de Lazer
- Processos e Chefes entram em qualquer sala; os outros pedem pra entrar (quem está dentro ou é da equipe libera)
- "Cada mesa é um espaço": quem está na área das mesas só conversa com quem também está nela
- Aviso "Fulano entrou na sala", aceno e "ir até lá", chat (todos / por perto / privado)
- TV de cada sala com a foto da equipe; quadro branco colaborativo; telão da Daily com o link do Meet
- Sala de Música: fila compartilhada de vídeos do YouTube
- Copa com cardápio de comidas e bebidas, animações e sons de consumo. Sala de Lazer com pingue-pongue contra o computador
- Teclas E para interagir, F para acenar e Shift para correr, com botões equivalentes na tela
- Abraços entre avatares próximos, com aceite pelo menu da pessoa
- Provador com prévia giratória, modelos da equipe, penteados, roupas e acessórios ajustados ao avatar, também acessível no escritório
- Sala dos Chefes com dez lugares de reunião, TV, quadro colaborativo e duas mesas de trabalho

## Rodar local

```bash
npm install
npm run dev
```

Para usar outro projeto Supabase, crie `.env.local`:

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_KEY=sb_publishable_...
```

## Estrutura

```
src/
  config.ts              Supabase, equipes, regras, servidores ICE
  components/            Login/editor, escritório, painéis, TV, quadro, música
  office/
    engine.ts            movimento, tempo real, voz, regras, chat, Daily, TVs, quadros, música
    world.ts             mapa, salas, espaços de mesa, móveis, colisão, caminho, regra da voz
    voice.ts             malha WebRTC (perfect negotiation)
    look.ts              opções de visual e status
    pixelScene.ts        câmera, seleção de objetos, HUD do mapa e desenho por profundidade
    pixelRoom.ts         pisos e paredes em pixel art
    pixelSprites.ts      móveis, avatares e animações
  assets/pixel/          sprites usados pelo mapa e pelo editor
```

## Como a voz funciona

- Cada pessoa abre uma conexão WebRTC com cada outra assim que entra.
- A cada quadro, `audibility()` calcula o volume pela distância (cheio até 2 tiles, some em 4,5 tiles).
- Sua voz só é enviada para quem está perto (a trilha fica desligada para quem está longe).
- Na Sala de Reunião, só quem está dentro se ouve.
- Status Focado ou Ausente desliga a voz por proximidade.

## Atualização do escritório e mundo externo

- O prédio foi ampliado; SDR e a sala de expansão ficam dentro, junto ao corredor. Praça, rua e canteiros ficam do lado externo.
- Em Minha mesa, crie até nove estações adicionais compartilhadas; a decoração e a posição são salvas localmente e sincronizadas por Realtime entre clientes ativos.
- No jardim, escolha flor, horta ou árvore, aproxime-se do canteiro e plante, regue ou colha. As plantas crescem em etapas (aproximadamente 75 s sem rega). O estado é mesclado entre clientes e mantido no armazenamento local, não em um banco central.
- Isométrica e top-down funcionam com Canvas 2D. Primeira pessoa usa Babylon.js ou o modo leve (raycasting), com WASD e arrastar para olhar. O 3D requer WebGL e dependências instaladas.
- O motor de regras do xadrez é chess.js standalone, incorporado em src/vendor sob licença BSD, sem importação do pacote npm.
- Todos devem recarregar após a mudança de versão da sala Realtime (v6), para que clientes com mapas antigos não se misturem.

### Validação

```bash
npm install
npm run test:smoke
npm run build
npm run dev -- --force --port 5174
```

Os testes de fumaça cobrem regras do xadrez, colisões, caminhos, assentos e criação de mesas. O workflow de validação roda no GitHub Actions; aparência, WebGL e voz multiplayer exigem teste no navegador. Os carros são tráfego decorativo e os pets ainda não são adotáveis.

## Praia, piscina e primeira pessoa

A versão v7 amplia o mundo para 116 × 46 tiles. Caminhe até a piscina ou a praia para entrar na água; o avatar passa a se deslocar mais devagar e aparece parcialmente submerso. A água profunda é bloqueada. A visão superior foi retirada; alternância entre isométrica e primeira pessoa. Babylon.js usa textura do mapa, sprites dos avatares e dos pets, iluminação quente, vegetação florida e animações ambientais. O modo leve continua disponível caso WebGL não funcione. A arte de Lorraine e Brenno usa as folhas direcionais já presentes no repositório. Os animais têm atlas procedural por espécie e estado (andar, parar, descansar, dormir). Todos os clientes devem recarregar para entrar na sala Realtime v7.
