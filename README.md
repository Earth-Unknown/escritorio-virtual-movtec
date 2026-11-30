# Escritório Virtual Movtec

Escritório 3D isométrico (estilo Gather/Spot) para a equipe Movtec (até ~14 pessoas). Cada um monta seu bonequinho, tem status, pode acenar, conversar no chat e andar pelo mapa com áreas por equipe. Quando os bonecos chegam perto, a voz liga sozinha (WebRTC, ponto a ponto), e o volume cai conforme se afastam. A Sala de Reunião é privada: só quem está dentro se ouve.

**No ar:** https://escritorio-virtual-movtec.vercel.app

## Stack

- React 19 + TypeScript + Vite
- Three.js (3D isométrico, câmera ortográfica; paredes e móveis fundidos por material pra rodar leve)
- Supabase Realtime (presença, posições, chat, sinalização da voz, TVs, quadros e música; nenhuma tabela)
- WebRTC para a voz (STUN do Google + TURN gratuito Open Relay)

## O que tem

- Salas por equipe (HelpDesk, Processos, Desenvolvimento, Infra, Marketing, Chefes), Sala da Daily, Copa e Sala de Lazer
- Processos e Chefes entram em qualquer sala; os outros pedem pra entrar (quem está dentro ou é da equipe libera)
- "Cada mesa é um espaço": quem está na área das mesas só conversa com quem também está nela
- Aviso "Fulano entrou na sala", aceno e "ir até lá", chat (todos / por perto / privado)
- TV de cada sala com a foto da equipe; quadro branco colaborativo; telão da Daily com o link do Meet
- Sala de Lazer: cola um link do YouTube e toca pra todo mundo que está lá, no mesmo ponto
- Editor de visual com roupas e adereços, sem sair do escritório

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
  three/
    scene.ts             câmera, luz, bonecos, nomes por cima, clique
    office3d.ts          chão, paredes, móveis, TVs e quadros em 3D
    avatar3d.ts          bonequinho 3D com roupas, adereços, andar e sentar
    preview.ts           miniaturas e prévia do editor
    kit.ts               materiais e texturas
```

## Como a voz funciona

- Cada pessoa abre uma conexão WebRTC com cada outra assim que entra.
- A cada quadro, `audibility()` calcula o volume pela distância (cheio até 2 tiles, some em 4,5 tiles).
- Sua voz só é enviada para quem está perto (a trilha fica desligada para quem está longe).
- Na Sala de Reunião, só quem está dentro se ouve.
- Status Focado ou Ausente desliga a voz por proximidade.
