# Escritório Virtual Movtec

Escritório 2D estilo Gather para Brenno e Lorraine. Cada um tem sua mesa e anda pelo mapa. Quando os bonecos chegam perto, a voz liga sozinha (WebRTC, ponto a ponto), e o volume cai conforme se afastam. A Sala de Reunião é privada: só quem está dentro se ouve.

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
  config.ts              Supabase, pessoas, servidores ICE
  App.tsx                Login → Escritório
  components/
    Login.tsx            escolha de pessoa + permissão de microfone
    Office.tsx           canvas + barras; cria/destrói o OfficeEngine
    StatusBar.tsx        quem está por perto + botão de mutar
  office/
    engine.ts            loop, movimento, tempo real, liga mapa e voz
    voice.ts             malha WebRTC (perfect negotiation)
    map.ts               mapa, colisão, caminho (BFS), regra de áudio
    draw.ts              desenho do mapa e dos bonequinhos
    types.ts             tipos compartilhados
```

## Como a voz funciona

- Cada pessoa abre uma conexão WebRTC com cada outra assim que entra.
- A cada quadro, `audibility()` calcula o volume pela distância (cheio até 2 tiles, some em 4,5 tiles).
- Sua voz só é enviada para quem está perto (a trilha fica desligada para quem está longe).
- Na Sala de Reunião, só quem está dentro se ouve.
