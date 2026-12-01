import { useEffect, useRef, useState } from "react";
import { Engine, Scene, UniversalCamera, Vector3, Color3, Color4, HemisphericLight, MeshBuilder, StandardMaterial, TransformNode, Mesh, DynamicTexture, DirectionalLight, PointLight, Texture, Scene as BabylonScene } from "@babylonjs/core";
import type { OfficeEngine } from "../office/engine";
import { FLOOR, FURNITURE, COLS, ROWS, TILE, zoneAt, waterAt, FOUNTAIN, POOL } from "../office/world";
import { makeRoomFloor } from "../office/pixelRoom";
import { paintCharacter } from "../office/pixelSprites";
import { paintPet, petPose } from "../office/petSprites";
import { PETS, petPosition, gardenPlants, carPositions, TREES, growth } from "../office/garden";
import type { AvatarState } from "../office/pixelScene";
const unit=(x:number)=>x/TILE;
const COLORS:Record<string,string>={wall:"#c5beb2",wood:"#bb956d",darkWood:"#997056",carpet:"#6f858f",carpetBlue:"#59798c",carpetGreen:"#667b67",purple:"#71688d",meeting:"#667d81",tile:"#b4bab0",grass:"#739d57",gardenPath:"#bcad91",asphalt:"#505863",sidewalk:"#c3c4ba",soil:"#9b7758"};
export default function BabylonView({office,onExit}:{office:OfficeEngine;onExit:()=>void}) {
 const ref=useRef<HTMLCanvasElement>(null);
 const [error,setError]=useState(false);
 useEffect(()=>{
  const canvas=ref.current;if(!canvas)return;setError(false);
  let engine:Engine;
  try {engine=new Engine(canvas,true,{preserveDrawingBuffer:false,stencil:true});} catch {setError(true);return;}
  const scene=new Scene(engine);scene.clearColor=new Color4(.12,.18,.23,1);
  const light=new HemisphericLight("sky",new Vector3(.3,1,.2),scene);light.intensity=.72;light.groundColor=Color3.FromHexString("#797b74");
  const sun=new DirectionalLight("sun",new Vector3(-.5,-1,.45),scene);sun.diffuse=Color3.FromHexString("#ffe3b2");sun.intensity=.68;
  scene.fogMode=BabylonScene.FOGMODE_EXP2;scene.fogDensity=.018;scene.fogColor=Color3.FromHexString("#c2c8b6");
  const camera=new UniversalCamera("office-camera",new Vector3(0,10,0),scene);
  camera.minZ=.05;camera.maxZ=170;camera.fov=.95;scene.activeCamera=camera;
  const mats=new Map<string,StandardMaterial>();
  const mat=(hex:string)=>{let m=mats.get(hex);if(!m){m=new StandardMaterial(hex,scene);m.diffuseColor=Color3.FromHexString(hex);m.specularColor=new Color3(.07,.07,.07);mats.set(hex,m);}return m;};
  const cube=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,color:string,parent?:TransformNode)=>{
   const mesh=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);mesh.position.set(x,y,z);mesh.material=mat(color);mesh.isPickable=name==="floor";if(parent)mesh.parent=parent;return mesh;
  };
  // One detailed, nearest-sampled ground texture shared with the isometric renderer.
  const floorImage=makeRoomFloor(),floorTex=new DynamicTexture("world-ground",{width:floorImage.width,height:floorImage.height},scene,false,Texture.NEAREST_SAMPLINGMODE);
  floorTex.getContext().drawImage(floorImage,0,0);floorTex.update();
  const ground=MeshBuilder.CreateGround("textured-ground",{width:COLS,height:ROWS},scene);
  ground.position.set(COLS/2,-.025,-ROWS/2);
  const groundMat=new StandardMaterial("ground-material",scene);groundMat.diffuseTexture=floorTex;groundMat.specularColor=Color3.Black();ground.material=groundMat;
  const tileGroups=new Map<string,Mesh[]>();
  // Merge horizontal runs before creating meshes; avoids thousands of WebGL allocations.
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;){
   const floor=FLOOR[y][x];let end=x+1;while(end<COLS&&FLOOR[y][end]===floor)end++;
   const w=end-x,cx=x+w/2;
   if(floor==="wall"){
    const mesh=cube("wall",cx,1.35,-y-.5,w,2.7,1,COLORS.wall);
    const group=tileGroups.get(floor)??[];group.push(mesh);tileGroups.set(floor,group);
    cube("baseboard",cx,.09,-y-.5,w+.015,.18,1.03,"#81715f");
    cube("wall-trim",cx,2.62,-y-.5,w+.015,.12,1.03,"#e3d6bf");
   }
   x=end;
  }
  for(const [kind,group] of tileGroups){const merged=Mesh.MergeMeshes(group,true,true);if(merged){merged.name=kind==="wall"?"wall":"floor";merged.isPickable=kind!=="wall";merged.freezeWorldMatrix();}}
  const built=new Set<object>();
  const syncFurniture=()=>{for(const f of FURNITURE){if(built.has(f))continue;built.add(f);
   const x=f.x+f.w/2,z=-(f.y+f.h/2);
   if(f.kind==="rug"){cube("woven-rug",x,.005,z,f.w,.025,f.h,f.color??"#7c8f89");continue;}
   if(f.kind==="plant"||f.kind==="bigPlant"){
    cube("pot",x,.22,z,.5,.44,.5,"#9a6048");cube("stem",x,.75,z,.12,1,.12,"#6b4935");
    for(let i=0;i<9;i++){const a=i*2.399;const leaf=cube("leaf",x+Math.cos(a)*.24,1.05+(i%3)*.18,z+Math.sin(a)*.24,.33,.44,.12,["#315c3c","#4f7747","#7b9953"][i%3]);leaf.rotation.z=Math.sin(a)*.7;leaf.rotation.y=a;}continue;
   }
   if(f.kind==="chair"){
    cube("chair-seat",x,.44,z,.55,.14,.58,"#354657");cube("chair-leg",x,.19,z,.19,.38,.19,"#3c4149");
    const bx=f.facing==="left"?.3:f.facing==="right"?-.3:0,bz=f.facing==="up"?-.3:f.facing==="down"?.3:0;
    cube("chair-back",x+bx,.77,z+bz,bx?.13:.55,.55,bz?.13:.55,"#46566c");continue;
   }
   const table=["desk","meetingTable","coffeeTable","cafeTable","gameTable","pingpong"].includes(f.kind);
   if(table){
    const w=f.w-.08,d=f.h-.08;
    cube(f.kind,x,.86,z,w,.12,d,"#a47752");
    for(const dx of [-1,1])for(const dz of [-1,1])cube("leg",x+dx*w*.36,.4,z+dz*d*.35,.1,.8,.1,"#594d44");
    if(f.kind==="desk"){for(const dx of (f.variant==="dual"?[-.32,.32]:[0])){cube("monitor-stand",x+dx,.97,z+.18,.065,.18,.07,"#354350");cube("monitor",x+dx,1.18,z+.18,.55,.38,.1,"#222c39");cube("screen",x+dx,1.18,z+.12,.48,.3,.02,"#78a7c5");for(let line=0;line<3;line++)cube("screen-line",x+dx-.07,1.25-line*.07,z+.105,.25,.015,.008,"#c4dfe3");}cube("keyboard",x,.94,z-.17,.48,.035,.17,"#d8d6ce");cube("mouse",x+.36,.95,z-.17,.09,.04,.14,"#42515c");cube("coffee",x-.65,1.01,z-.13,.13,.14,.13,"#f2d9b7");}
   }else{
    const h=f.kind==="sofa"?.65:f.kind==="fridge"||f.kind==="shelf"||f.kind==="server"?1.7:.9;
    cube(f.kind,x,h/2,z,Math.max(.15,f.w-.08),h,Math.max(.15,f.h-.08),f.color??"#8b8275");
   }
  }};
  syncFurniture();
  const petMeshes=PETS.map(p=>{
   const root=new TransformNode(p.kind,scene);
   const plane=MeshBuilder.CreatePlane("pet-sprite",{width:1.25,height:1.05},scene);plane.parent=root;plane.position.y=.525;plane.billboardMode=Mesh.BILLBOARDMODE_Y;
   const texture=new DynamicTexture("pet-texture-"+p.kind,{width:96,height:80},scene,false,Texture.NEAREST_SAMPLINGMODE);texture.hasAlpha=true;
   const material=new StandardMaterial("pet-material-"+p.kind,scene);material.diffuseTexture=texture;material.opacityTexture=texture;material.useAlphaFromDiffuseTexture=true;material.disableLighting=true;material.backFaceCulling=false;plane.material=material;
   return {p,root,texture,last:-Infinity};
  });
  const cars=Array.from({length:6},(_,i)=>{const root=new TransformNode("car-"+i,scene),color=carPositions(0)[i].color;cube("car-body",0,.35,0,1.9,.45,.85,color,root);cube("car-roof",0,.78,0,1.05,.5,.72,color,root);cube("windshield",.49,.79,0,.08,.36,.64,"#96b1bc",root);for(const dx of [-.62,.62])for(const dz of [-.43,.43])cube("wheel",dx,.20,dz,.34,.34,.14,"#262b30",root);return root;});
  const sphere=(name:string,x:number,y:number,z:number,d:number,color:string,parent?:TransformNode)=>{const mesh=MeshBuilder.CreateSphere(name,{diameter:d,segments:7},scene);if(parent)mesh.parent=parent;mesh.position.set(x,y,z);mesh.material=mat(color);mesh.isPickable=false;return mesh;};
  const cylinder=(name:string,x:number,y:number,z:number,d:number,h:number,color:string)=>{const mesh=MeshBuilder.CreateCylinder(name,{diameter:d,height:h,tessellation:20},scene);mesh.position.set(x,y,z);mesh.material=mat(color);mesh.isPickable=false;return mesh;};
  TREES.forEach((t,index)=>{
   const x=t.x+.5,z=-t.y-.5,pink=index%3!==1;
   const trunk=cylinder("tree-trunk",x,1.2,z,.32,2.4,"#755039");
   trunk.scaling.x=1.16;
   for(let j=0;j<4;j++){const a=j*Math.PI/2+index,branch=cube("branch",x+Math.cos(a)*.28,1.8,z+Math.sin(a)*.28,.18,.95,.18,"#77523b");branch.rotation.z=Math.cos(a)*.65;branch.rotation.x=Math.sin(a)*.65;}
   const palette=pink?["#b75f82","#d8819d","#efadc0","#f8d1d1"]:["#315b3d","#537b42","#82a55c","#a1b96b"];
   for(let i=0;i<17;i++){const a=i*2.399,r=i===0?0:.30+(i%5)*.22;const leaf=sphere("canopy",x+Math.cos(a)*r,2.35+(i%4)*.24,z+Math.sin(a)*r,.8+(i%3)*.27,palette[(i+index)%4]);leaf.scaling.y=.78;}
  });
  const fx=FOUNTAIN.x,fz=-FOUNTAIN.y;
  cylinder("fountain-rim",fx,.22,fz,2.55,.44,"#c5b494");
  cylinder("fountain-water",fx,.455,fz,2.24,.035,"#4faaa9");
  cylinder("fountain-pillar",fx,.78,fz,.38,.85,"#b7a58b");
  cylinder("fountain-bowl",fx,1.22,fz,1.15,.16,"#e0c9a7");
  cylinder("fountain-upper-water",fx,1.31,fz,.95,.025,"#8bd0c7");
  sphere("fountain-finial",fx,1.55,fz,.22,"#e5d1b2");
  const drops=Array.from({length:18},(_,i)=>sphere("water-drop",fx,1,fz,.045+(i%2)*.015,"#d2f4e7"));
  const lanterns=[{x:69.5,y:13.5},{x:89.5,y:13.5},{x:73.5,y:30.5},{x:96.5,y:8.5},{x:109.5,y:8.5},{x:96.5,y:18.5},{x:109.5,y:18.5},{x:100.5,y:32.5},{x:106.5,y:34.5}];
  const glowMat=new StandardMaterial("lantern-glow",scene);glowMat.diffuseColor=Color3.FromHexString("#ffda93");glowMat.emissiveColor=Color3.FromHexString("#ffb957");
  for(const t of lanterns){
   const z=-t.y;cube("lamp-post",t.x,.82,z,.095,1.64,.095,"#45534e");cube("lamp-cap",t.x,1.97,z,.33,.07,.33,"#514939");
   const lantern=cube("lantern",t.x,1.78,z,.24,.31,.24,"#ffd084");lantern.material=glowMat;
   for(const dx of [-.135,.135])for(const dz of [-.135,.135])cube("lantern-frame",t.x+dx,1.78,z+dz,.025,.35,.025,"#544a3a");
  }
  const localGlow=new PointLight("nearby-lantern",new Vector3(fx,1.8,fz),scene);localGlow.diffuse=Color3.FromHexString("#ffd49a");localGlow.range=5;localGlow.intensity=.8;
  for(const [x,y] of [[96.5,8.5],[109.5,18.5],[99.5,32.5],[106.5,34.5]]){
   cylinder("parasol-pole",x,1,-y,.07,2,"#9c8060");const canopy=MeshBuilder.CreateCylinder("parasol",{height:.44,diameterTop:.14,diameterBottom:1.6,tessellation:10},scene);canopy.position.set(x,2.1,-y);canopy.material=mat("#e5cbb1");
   cube("lounger",x+.95,.24,-y,.7,.15,1.6,"#ae8863");cube("cushion",x+.95,.35,-y,.62,.13,1.5,"#e9d9c2");
  }
  // Pool coping, ladder, and animated glints. The underlying grid remains walkable.
  for(const x of [POOL.x0,POOL.x1+1])cube("pool-edge",x,.035,-(POOL.y0+POOL.y1+1)/2,.11,.07,POOL.y1-POOL.y0+1,"#f1d9b2");
  for(const y of [POOL.y0,POOL.y1+1])cube("pool-edge",(POOL.x0+POOL.x1+1)/2,.035,-y,POOL.x1-POOL.x0+1,.07,.11,"#f1d9b2");
  for(const dx of [-.25,.25])cube("ladder-rail",102+dx,.35,-POOL.y0,.055,.7,.055,"#b9c8cc");
  for(let j=0;j<3;j++)cube("ladder-step",102,.12+j*.15,-POOL.y0,.5,.05,.08,"#b9c8cc");
  const waterGlints=Array.from({length:32},(_,i)=>{const x=POOL.x0+.4+(i*7%11),z=-(POOL.y0+.5+(i*5%8));const mesh=cube("water-glint",x,.022,z,.24,.012,.035,"#a7e7e0");mesh.isPickable=false;return mesh;});
  const petals=Array.from({length:28},(_,i)=>{const mesh=cube("petal",0,0,0,.06,.018,.10,["#ffc4d0","#e4a0b5","#f8e0ce"][i%3]);mesh.isPickable=false;return mesh;});
  const planted=new Map<string,{stage:number;root:TransformNode}>();
  type Body={root:TransformNode;texture:DynamicTexture;material:StandardMaterial;last:number};
  const bodies=new Map<string,Body>();
  // Actual game pixel sprites on world-space planes; no generic blocky faces.
  const makeBody=(a:AvatarState):Body=>{
   const root=new TransformNode("avatar-"+a.id,scene);
   const plane=MeshBuilder.CreatePlane("character-sprite",{width:2.1,height:2.1},scene);plane.parent=root;plane.position.y=1.05;plane.billboardMode=Mesh.BILLBOARDMODE_Y;
   const texture=new DynamicTexture("avatar-texture-"+a.id,{width:128,height:128},scene,false,Texture.NEAREST_SAMPLINGMODE);texture.hasAlpha=true;
   const material=new StandardMaterial("avatar-material-"+a.id,scene);material.diffuseTexture=texture;material.opacityTexture=texture;material.useAlphaFromDiffuseTexture=true;material.disableLighting=true;material.backFaceCulling=false;plane.material=material;
   return {root,texture,material,last:-Infinity};
  };
  const disposeBody=(b:Body)=>{b.root.dispose();b.material.dispose();b.texture.dispose();};
  let yaw=0,pitch=.05,drag=false,lastX=0,lastY=0;
  const down=(e:PointerEvent)=>{drag=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);};
  const move=(e:PointerEvent)=>{if(!drag)return;yaw+=(e.clientX-lastX)*.005;pitch=Math.max(-.8,Math.min(.8,pitch+(e.clientY-lastY)*.004));lastX=e.clientX;lastY=e.clientY;office.setViewMode("first",yaw);};
  const up=()=>{drag=false;};
  canvas.addEventListener("pointerdown",down);canvas.addEventListener("pointermove",move);canvas.addEventListener("pointerup",up);canvas.addEventListener("pointercancel",up);
  const observer=new ResizeObserver(()=>engine.resize());observer.observe(canvas);
  office.setViewMode("first",yaw);
  engine.runRenderLoop(()=>{
   const avatars=office.getViewAvatars(),me=avatars.find(a=>a.isMe);if(!me)return;
   const now=performance.now();syncFurniture();
   const outdoors=me.x>65*TILE||["jardim","rua","resort","praia","orla"].includes(zoneAt(me).id);scene.clearColor=outdoors?new Color4(.68,.78,.82,1):new Color4(.34,.38,.41,1);
   const nearest=lanterns.reduce((best,p)=>Math.hypot(p.x-unit(me.x),p.y-unit(me.y))<Math.hypot(best.x-unit(me.x),best.y-unit(me.y))?p:best,lanterns[0]);localGlow.position.set(nearest.x,1.8,-nearest.y);
   drops.forEach((d,i)=>{const t=(now/850+i/18)%1,a=i*2.399;d.position.set(fx+Math.cos(a)*(.38+t*.62),1.29-t*.81,fz+Math.sin(a)*(.38+t*.62));});
   waterGlints.forEach((m,i)=>{m.scaling.x=.7+(Math.sin(now/500+i)+1)*.5;m.position.y=.022+Math.sin(now/420+i)*.004;});
   petals.forEach((m,i)=>{const tree=TREES[i%TREES.length],t=(now/4200+i*.17)%1;m.position.set(tree.x+.5+Math.sin(t*4+i)*.95,3.4-t*3.1,-tree.y-.5+Math.cos(t*5+i)*.7);m.rotation.y=t*4+i;});
   for(const pet of petMeshes){const {p,root,texture}=pet,q=petPosition(p,now);root.position.set(unit(q.x),0,-unit(q.y));if(now-pet.last>120){pet.last=now;const c=texture.getContext() as unknown as CanvasRenderingContext2D;c.clearRect(0,0,96,80);paintPet(c,p.kind,petPose(now,p.phase),now,48,80,p.kind==="capivara"?2:1.65,Math.cos(now/2200+p.phase)<0);texture.update();}}
   carPositions(now).forEach((p,i)=>{cars[i].position.set(unit(p.x),0,-unit(p.y));cars[i].rotation.y=p.reverse?Math.PI:0;});
   const plants=gardenPlants(),plantKeys=new Set(plants.map(p=>p.x+":"+p.y));
   for(const [k,v] of planted)if(!plantKeys.has(k)){v.root.dispose();planted.delete(k);}
   for(const p of plants){const key=p.x+":"+p.y,stage=growth(p),old=planted.get(key);if(old?.stage===stage)continue;if(old)old.root.dispose();const root=new TransformNode("plant-"+key,scene);root.position.set(p.x+.5,0,-p.y-.5);const h=.08+stage*.18;cube("sprout",0,h/2,0,.09,h,.09,"#346941",root);cube("leaf",0,h,0,.15+stage*.09,.12+stage*.06,.17+stage*.07,stage===3&&p.kind==="flor"?"#d6a0a4":"#6ca452",root);planted.set(key,{stage,root});}
   const ids=new Set(avatars.map(a=>a.id));
   for(const [id,b] of bodies)if(!ids.has(id)){disposeBody(b);bodies.delete(id);}
   for(const a of avatars){
    if(a.isMe)continue;
    let b=bodies.get(a.id);if(!b){b=makeBody(a);bodies.set(a.id,b);}
    const swimming=waterAt(a);
    b.root.position.set(unit(a.x),swimming?-.78:a.sitting?-.18:0,-unit(a.y));
    if(now-b.last>83){b.last=now;const c=b.texture.getContext() as unknown as CanvasRenderingContext2D;c.clearRect(0,0,128,128);c.save();c.imageSmoothingEnabled=false;
     if(swimming){c.beginPath();c.rect(0,0,128,77);c.clip();}
     paintCharacter(c,a.look,a.name,a.dir,a.moving,a.sitting?"sit":(a.hugUntil??0)>now?"hug":a.waveUntil>now?"wave":"stand",now,64,124,1.8,a.order,a.running,a.travel,true);
     c.restore();b.texture.update();
    }
   }
   camera.position.set(unit(me.x),waterAt(me)?.79:me.sitting?1.05:1.48+(me.moving?Math.sin(now/125)*.025:0),-unit(me.y));camera.rotation.set(pitch,yaw,0);
   try{scene.render();}catch(err){console.warn("WebGL render error",err);engine.stopRenderLoop();setError(true);}
  });
  return()=>{observer.disconnect();canvas.removeEventListener("pointerdown",down);canvas.removeEventListener("pointermove",move);canvas.removeEventListener("pointerup",up);canvas.removeEventListener("pointercancel",up);engine.stopRenderLoop();scene.dispose();engine.dispose();};
 },[office]);
 return <><canvas className="babylon-canvas" ref={ref} aria-label="Escritório em 3D" />{error&&<div className="babylon-loading"><button onClick={onExit}>WebGL indisponível — usar primeira pessoa leve</button></div>}</>;
}
