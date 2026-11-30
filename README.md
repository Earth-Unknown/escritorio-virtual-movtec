# Escritório Virtual Movtec

Escritório 2D estilo Gather para a equipe Movtec (até ~14 pessoas). Cada um monta seu bonequinho, tem status, pode acenar, conversar no chat e andar pelo mapa com áreas por equipe. Quando os bonecos chegam perto, a voz liga sozinha (WebRTC, ponto a ponto), e o volume cai conforme se afastam. A Sala de Reunião é privada: só quem está dentro se ouve.

**No ar:** https://escritorio-virtual-movtec.vercel.app

## Stack

- React 19 + TypeScript + Vite
- Supabase Realtime (presença, posições e sinalização da chamada; nenhuma tabela)
- WebRTC para a voz (STUN do Google + TURN gratuito Open Relay)
- Canvas 2D para o mapa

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
  config.ts              Supabase, nomes das áreas (troque aqui as equipes), servidores ICE
  App.tsx                Entrada → Escritório
  components/
    Login.tsx            nome + criador de bonequinho
    Office.tsx           canvas, barras, menu da pessoa, avisos, painéis
    PeoplePanel.tsx      quem está online, onde está, acenar / ir até lá / mensagem
    ChatPanel.tsx        chat: todos, por perto, privado
    StatusMenu.tsx       disponível / focado / ausente
    AvatarCanvas.tsx     desenha o bonequinho fora do mapa
  office/
    engine.ts            loop, movimento, câmera, tempo real, aceno, chat
    voice.ts             malha WebRTC (perfect negotiation)
    world.ts             mapa 40x26, áreas, móveis, colisão, caminho, regra da voz
    art.ts               desenho do mapa (pré-renderizado)
    sprite.ts            bonequinho em pixel art + nome, balão e aceno
    types.ts             tipos compartilhados
```

## Como a voz funciona

- Cada pessoa abre uma conexão WebRTC com cada outra assim que entra.
- A cada quadro, `audibility()` calcula o volume pela distância (cheio até 2 tiles, some em 4,5 tiles).
- Sua voz só é enviada para quem está perto (a trilha fica desligada para quem está longe).
- Na Sala de Reunião, só quem está dentro se ouve.
- Status Focado ou Ausente desliga a voz por proximidade.
