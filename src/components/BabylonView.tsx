import { useEffect, useRef, useState } from "react";
import { Engine, Scene, UniversalCamera, Vector3, Color3, Color4, HemisphericLight, MeshBuilder, StandardMaterial, Camera, TransformNode, Mesh } from "@babylonjs/core";
import type { OfficeEngine } from "../office/engine";
import { FLOOR, FURNITURE, COLS, ROWS, TILE, zoneAt } from "../office/world";
import { SKINS, HAIR_COLORS, SHIRTS, PANTS } from "../office/look";
import { PETS, petPosition, gardenPlants, carPositions, TREES, growth } from "../office/garden";
import type { AvatarState } from "../office/pixelScene";
const unit=(x:number)=>x/TILE;
const COLORS:Record<string,string>={wall:"#c5beb2",wood:"#bb956d",darkWood:"#997056",carpet:"#6f858f",carpetBlue:"#59798c",carpetGreen:"#667b67",purple:"#71688d",meeting:"#667d81",tile:"#b4bab0",grass:"#739d57",gardenPath:"#bcad91",asphalt:"#505863",sidewalk:"#c3c4ba",soil:"#9b7758"};
export default function BabylonView({mode,office,onExit}:{mode:"top"|"first";office:OfficeEngine;onExit:()=>void}) {
 const ref=useRef<HTMLCanvasElement>(null);
 const [error,setError]=useState(false);
 useEffect(()=>{
  const canvas=ref.current;if(!canvas)return;setError(false);
  let engine:Engine;
  try {engine=new Engine(canvas,false,{preserveDrawingBuffer:false,stencil:true});} catch {setError(true);return;}
  const scene=new Scene(engine);scene.clearColor=new Color4(.12,.18,.23,1);
  const light=new HemisphericLight("sky",new Vector3(.3,1,.2),scene);light.intensity=.95;
  const camera=new UniversalCamera("office-camera",new Vector3(0,10,0),scene);
  camera.minZ=.05;camera.maxZ=160;scene.activeCamera=camera;
  const mats=new Map<string,StandardMaterial>();
  const mat=(hex:string)=>{let m=mats.get(hex);if(!m){m=new StandardMaterial(hex,scene);m.diffuseColor=Color3.FromHexString(hex);m.specularColor=Color3.Black();mats.set(hex,m);}return m;};
  const cube=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,color:string,parent?:TransformNode)=>{
   const mesh=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);mesh.position.set(x,y,z);mesh.material=mat(color);mesh.isPickable=name==="floor";if(parent)mesh.parent=parent;return mesh;
  };
  const tileGroups=new Map<string,Mesh[]>();
  // Merge horizontal runs before creating meshes; avoids thousands of WebGL allocations.
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;){
   const floor=FLOOR[y][x];let end=x+1;while(end<COLS&&FLOOR[y][end]===floor)end++;
   const w=end-x,cx=x+w/2;
   const mesh=floor==="wall"?cube("wall",cx,1.15,-y-.5,w,2.3,1,COLORS.wall):cube("floor",cx,-.04,-y-.5,w,.08,1,COLORS[floor]??COLORS.wood);
   const group=tileGroups.get(floor)??[];group.push(mesh);tileGroups.set(floor,group);x=end;
  }
  for(const [kind,group] of tileGroups){const merged=Mesh.MergeMeshes(group,true,true);if(merged){merged.name=kind==="wall"?"wall":"floor";merged.isPickable=kind!=="wall";merged.freezeWorldMatrix();}}
  const built=new Set<object>();
  const syncFurniture=()=>{for(const f of FURNITURE){if(built.has(f))continue;built.add(f);
   const x=f.x+f.w/2,z=-(f.y+f.h/2);
   if(f.kind==="rug")continue;
   if(f.kind==="plant"||f.kind==="bigPlant"){
    cube("pot",x,.22,z,.5,.44,.5,"#9a6048");cube("stem",x,.75,z,.12,1,.12,"#6b4935");
    cube("leaves",x,1.25,z,.75,.7,.75,"#477445");continue;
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
    if(f.kind==="desk"){cube("monitor",x,1.18,z+.18,.55,.38,.1,"#222c39");cube("screen",x,1.18,z+.12,.48,.3,.02,"#78a7c5");}
   }else{
    const h=f.kind==="sofa"?.65:f.kind==="fridge"||f.kind==="shelf"||f.kind==="server"?1.7:.9;
    cube(f.kind,x,h/2,z,Math.max(.15,f.w-.08),h,Math.max(.15,f.h-.08),f.color??"#8b8275");
   }
  }};
  syncFurniture();
  const petMeshes=PETS.map(p=>{
   const root=new TransformNode(p.kind,scene),large=p.kind==="capivara",rabbit=p.kind==="coelho";
   cube("pet-body",0,.23,0,large?.60:.44,.35,.27,p.color,root);cube("pet-head",.24,.34,0,.23,.23,.23,p.color,root);
   for(const dx of [-.15,.15])for(const dz of [-.08,.08])cube("pet-foot",dx,.06,dz,.09,.13,.09,p.color,root);
   for(const dz of [-.07,.07])cube("pet-ear",.24,rabbit?.56:.47,dz,.07,rabbit?.28:.10,.07,p.color,root);
   return {p,root};
  });
  const cars=Array.from({length:6},(_,i)=>{const root=new TransformNode("car-"+i,scene),color=carPositions(0)[i].color;cube("car-body",0,.35,0,1.9,.45,.85,color,root);cube("car-roof",0,.78,0,1.05,.5,.72,color,root);cube("windshield",.49,.79,0,.08,.36,.64,"#96b1bc",root);for(const dx of [-.62,.62])for(const dz of [-.43,.43])cube("wheel",dx,.20,dz,.34,.34,.14,"#262b30",root);return root;});
  for(const t of TREES){cube("tree-trunk",t.x+.5,.85,-t.y-.5,.26,1.7,.26,"#896648");cube("tree-crown",t.x+.5,2,-t.y-.5,1.3,1.4,1.3,"#5d854b");}
  const planted=new Map<string,{stage:number;root:TransformNode}>();
  type Body={root:TransformNode;left:TransformNode;right:TransformNode;armL:TransformNode;armR:TransformNode;signature:string};
  const bodies=new Map<string,Body>();
  const makeBody=(a:AvatarState):Body=>{
   const root=new TransformNode("avatar-"+a.id,scene);const look=a.look;
   const skin=SKINS[look.skin]??SKINS[1],hair=HAIR_COLORS[look.hairColor]??HAIR_COLORS[0],shirt=SHIRTS[look.shirt]??SHIRTS[0],pants=PANTS[look.pants]??PANTS[0];
   cube("head",0,1.38,0,.4,.4,.37,skin,root);cube("hair",0,1.57,-.02,.43,.13,.42,hair,root);
   cube("eye",-.1,1.42,.19,.05,.05,.015,"#28242b",root);cube("eye",.1,1.42,.19,.05,.05,.015,"#28242b",root);
   cube("torso",0,.94,0,.42,.48,.26,shirt,root);
   const limb=(name:string,x:number,y:number,c:string,h:number)=>{const node=new TransformNode(name,scene);node.parent=root;node.position.set(x,y,0);cube(name,0,-h/2,0,.15,h,.17,c,node);return node;};
   const left=limb("left",-.12,.71,pants,.65),right=limb("right",.12,.71,pants,.65),armL=limb("armL",-.31,1.14,shirt,.43),armR=limb("armR",.31,1.14,shirt,.43);
   return {root,left,right,armL,armR,signature:JSON.stringify(look)};
  };
  let yaw=0,pitch=.05,drag=false,lastX=0,lastY=0;
  const down=(e:PointerEvent)=>{if(mode!=="first")return;drag=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);};
  const move=(e:PointerEvent)=>{if(!drag)return;yaw+=(e.clientX-lastX)*.005;pitch=Math.max(-.8,Math.min(.8,pitch+(e.clientY-lastY)*.004));lastX=e.clientX;lastY=e.clientY;office.setViewMode("first",yaw);};
  const up=()=>{drag=false;};
  const click=(e:MouseEvent)=>{if(mode!=="top")return;const r=canvas.getBoundingClientRect();const hit=scene.pick((e.clientX-r.left)*engine.getRenderWidth()/r.width,(e.clientY-r.top)*engine.getRenderHeight()/r.height,m=>m.name==="floor");if(hit?.hit&&hit.pickedPoint)office.debugWalk(hit.pickedPoint.x*TILE,-hit.pickedPoint.z*TILE);};
  canvas.addEventListener("pointerdown",down);canvas.addEventListener("pointermove",move);canvas.addEventListener("pointerup",up);canvas.addEventListener("pointercancel",up);canvas.addEventListener("click",click);
  const observer=new ResizeObserver(()=>engine.resize());observer.observe(canvas);
  office.setViewMode(mode,yaw);
  engine.runRenderLoop(()=>{
   const avatars=office.getViewAvatars(),me=avatars.find(a=>a.isMe);if(!me)return;
   const now=performance.now();syncFurniture();
   const outdoors=me.x>65*TILE||["jardim","rua"].includes(zoneAt(me).id);scene.clearColor=outdoors?new Color4(.60,.74,.83,1):new Color4(.32,.36,.40,1);
   for(const {p,root} of petMeshes){const q=petPosition(p,now);root.position.set(unit(q.x),0,-unit(q.y));}
   carPositions(now).forEach((p,i)=>{cars[i].position.set(unit(p.x),0,-unit(p.y));cars[i].rotation.y=p.reverse?Math.PI:0;});
   const plants=gardenPlants(),plantKeys=new Set(plants.map(p=>p.x+":"+p.y));
   for(const [k,v] of planted)if(!plantKeys.has(k)){v.root.dispose();planted.delete(k);}
   for(const p of plants){const key=p.x+":"+p.y,stage=growth(p),old=planted.get(key);if(old?.stage===stage)continue;if(old)old.root.dispose();const root=new TransformNode("plant-"+key,scene);root.position.set(p.x+.5,0,-p.y-.5);const h=.08+stage*.18;cube("sprout",0,h/2,0,.09,h,.09,"#346941",root);cube("leaf",0,h,0,.15+stage*.09,.12+stage*.06,.17+stage*.07,stage===3&&p.kind==="flor"?"#d6a0a4":"#6ca452",root);planted.set(key,{stage,root});}
   const ids=new Set(avatars.map(a=>a.id));
   for(const [id,b] of bodies)if(!ids.has(id)){b.root.dispose();bodies.delete(id);}
   for(const a of avatars){
    let b=bodies.get(a.id);if(b&&b.signature!==JSON.stringify(a.look)){b.root.dispose();bodies.delete(a.id);b=undefined;}
    if(!b){b=makeBody(a);bodies.set(a.id,b);}
    b.root.setEnabled(!(mode==="first"&&a.isMe));
    b.root.position.set(unit(a.x),a.sitting?-.28:0,-unit(a.y));
    b.root.rotation.y=({up:0,right:Math.PI/2,down:Math.PI,left:-Math.PI/2})[a.dir];
    const stride=a.moving&&!a.sitting?Math.sin((a.travel??0)/9)*.65:0;
    b.left.rotation.x=a.sitting?-1.35:stride;b.right.rotation.x=a.sitting?-1.35:-stride;
    b.armL.rotation.x=(a.hugUntil??0)>now?-1.25:-stride*.7;b.armR.rotation.x=(a.hugUntil??0)>now?-1.25:stride*.7;
    b.armR.rotation.z=a.waveUntil>now?1.9+Math.sin(now/100)*.25:0;
   }
   if(mode==="first"){
    camera.mode=Camera.PERSPECTIVE_CAMERA;camera.position.set(unit(me.x),me.sitting?1.05:1.48,-unit(me.y));camera.rotation.set(pitch,yaw,0);
   } else {
    camera.mode=Camera.ORTHOGRAPHIC_CAMERA;const half=8,ratio=engine.getRenderWidth()/Math.max(1,engine.getRenderHeight());
    camera.orthoLeft=-half*ratio;camera.orthoRight=half*ratio;camera.orthoTop=half;camera.orthoBottom=-half;
    camera.position.set(unit(me.x),22,-unit(me.y)-.001);camera.setTarget(new Vector3(unit(me.x),0,-unit(me.y)));
   }
   try{scene.render();}catch(err){console.warn("WebGL render error",err);engine.stopRenderLoop();setError(true);}
  });
  return()=>{observer.disconnect();canvas.removeEventListener("pointerdown",down);canvas.removeEventListener("pointermove",move);canvas.removeEventListener("pointerup",up);canvas.removeEventListener("pointercancel",up);canvas.removeEventListener("click",click);engine.stopRenderLoop();scene.dispose();engine.dispose();};
 },[mode,office]);
 return <><canvas className="babylon-canvas" ref={ref} aria-label="Escritório em 3D" />{error&&<div className="babylon-loading"><button onClick={onExit}>WebGL indisponível — usar primeira pessoa leve</button></div>}</>;
}
