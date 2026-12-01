import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// WebGL is optional during local development. If Babylon is missing, the lazy
// 3D components trigger their fallback; the 2D office remains usable.
const optionalId="\0virtual:movtec-no-babylon";
const optionalBabylon:Plugin={
 name:"movtec-optional-babylon",enforce:"pre",
 async resolveId(source,importer,options){
  if(source!=="@babylonjs/core")return null;
  const resolved=await this.resolve(source,importer,{...options,skipSelf:true});
  return resolved??optionalId;
 },
 load(id){
  if(id!==optionalId)return null;
  const names=["Engine","Scene","UniversalCamera","ArcRotateCamera","Vector3","Color3","Color4","HemisphericLight","MeshBuilder","StandardMaterial","Camera","TransformNode","Mesh","DynamicTexture","DirectionalLight","PointLight","Texture"];
  return "class Unavailable { constructor(){throw new Error('Babylon.js não instalado. Use o modo leve ou execute npm install.');} }\n"+names.map(n=>"export const "+n+" = Unavailable;").join("\n");
 }
};
export default defineConfig({
 plugins:[optionalBabylon,react()],
 optimizeDeps:{exclude:["@babylonjs/core"]},
 server:{strictPort:true}
});
