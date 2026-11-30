# Escritório Virtual Movtec

Escritório 2D estilo Gather para Brenno e Lorraine. Cada um tem sua mesa e anda pelo mapa. Quando os bonecos chegam perto, a voz liga sozinha (WebRTC, ponto a ponto), e o volume cai conforme se afastam. A Sala de Reunião é privada: só quem está dentro se ouve.

- Andar: tocar/clicar no mapa, setas ou WASD
- Tempo real (posições, presença e sinalização da chamada): Supabase Realtime (projeto Rota Raiz, por enquanto, sem tabelas)
- Hospedagem: Vercel (site estático, um único `index.html`)

Para trocar de projeto Supabase, edite `SUPABASE_URL` e `SUPABASE_KEY` no topo do script em `index.html`.
