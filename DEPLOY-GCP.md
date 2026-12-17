# Publicar no Google Cloud (Firebase Hosting + Function)

1. Crie um projeto em console.firebase.google.com (ou use um projeto GCP seu) e anote o **ID do projeto**.
2. Troque o ID em `.firebaserc`.
3. A busca de músicas usa Cloud Functions, que exige o plano **Blaze** (paga só o que passar da cota grátis). Sem Blaze, publique só o site e deixe a busca de fora.
4. No computador, na pasta do projeto:
   ```
   npm i -g firebase-tools
   firebase login
   npm install && (cd functions && npm install)
   firebase functions:secrets:set YOUTUBE_API_KEY   # cole a chave quando pedir
   npm run build
   firebase deploy
   ```
5. O Supabase já vem com valores padrão no código. Se quiser o TURN do Metered, crie um `.env.production` com `VITE_METERED_APP` e `VITE_METERED_KEY` **antes** do `npm run build`.

Atenção: o tempo real ainda é do Supabase. Se o Supabase estiver restrito (erro 402), o site no Firebase também ficará sem tempo real.
