import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require=createRequire(new URL("../package.json",import.meta.url));
const missing=["vite","react","react-dom","@vitejs/plugin-react","@supabase/supabase-js"].filter(name=>{try{require.resolve(name);return false;}catch{return true;}});
if(missing.length){console.error("Dependências não encontradas: "+missing.join(", "));console.error("Execute npm install na pasta "+fileURLToPath(new URL("../",import.meta.url)));process.exit(1);}
