import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require=createRequire(new URL("../package.json",import.meta.url));
const has=name=>{try{require.resolve(name);return true;}catch{return false;}};
const missing=["vite","react","react-dom","@vitejs/plugin-react","@supabase/supabase-js"].filter(name=>!has(name));
const building=process.env.npm_lifecycle_event==="prebuild";
if(!has("@babylonjs/core")){
 if(building)missing.push("@babylonjs/core");
 else console.warn("Babylon.js ausente: o escritório pode usar Canvas 2D e primeira pessoa leve. Instale com npm install para habilitar WebGL.");
}
if(missing.length){
 console.error("Dependências não encontradas: "+missing.join(", "));
 console.error("Execute npm install na pasta "+fileURLToPath(new URL("../",import.meta.url))+" e tente novamente.");
 process.exit(1);
}
