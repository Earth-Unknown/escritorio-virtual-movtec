import { useEffect, useRef, useState } from "react";
import { ArcRotateCamera, Camera, Color3, Color4, Engine, HemisphericLight, MeshBuilder, Scene, StandardMaterial, TransformNode, Vector3, type AbstractMesh } from "@babylonjs/core";
import type { Square } from "../vendor/chess";
type Piece={square:Square;color:"w"|"b";type:string};
type Props={pieces:Piece[];selected:Square|null;targets:Set<string>;color:"w"|"b";onSquare:(s:Square)=>void;onFallback:()=>void};
const FILES="abcdefgh";
function coords(square:Square){return {x:FILES.indexOf(square[0])-3.5,z:Number(square[1])-4.5};}
export default function ChessBoard3D(props:Props){
 const ref=useRef<HTMLCanvasElement>(null),latest=useRef(props);latest.current=props;
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  const canvas=ref.current;if(!canvas)return;let engine:Engine;
  try{engine=new Engine(canvas,true,{stencil:true});}catch{setFailed(true);return;}
  const scene=new Scene(engine);scene.clearColor=new Color4(.13,.16,.19,1);
  const camera=new ArcRotateCamera("chess",props.color==="w"?-Math.PI/2:Math.PI/2,Math.PI/3.8,14,Vector3.Zero(),scene);
  camera.mode=Camera.PERSPECTIVE_CAMERA;camera.fov=.65;camera.lowerRadiusLimit=10;camera.upperRadiusLimit=20;camera.minZ=.1;camera.maxZ=50;
  camera.lowerBetaLimit=.12;camera.upperBetaLimit=1.2;camera.panningSensibility=0;camera.wheelPrecision=35;camera.attachControl(canvas,true);
  const light=new HemisphericLight("light",new Vector3(-.5,1,.4),scene);light.intensity=.95;
  const materials=new Map<string,StandardMaterial>();
  function mat(hex:string){let m=materials.get(hex);if(!m){m=new StandardMaterial(hex,scene);m.diffuseColor=Color3.FromHexString(hex);m.specularColor=new Color3(.24,.24,.24);materials.set(hex,m);}return m;}
  function box(name:string,w:number,h:number,d:number,x:number,y:number,z:number,m:StandardMaterial,root?:TransformNode){const b=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);if(root)b.parent=root;b.position.set(x,y,z);b.material=m;return b;}
  const frame=box("board-frame",8.38,.25,8.38,0,-.18,0,mat("#50382d"));frame.isPickable=false;
  const squares=new Map<Square,AbstractMesh>();
  for(let rank=1;rank<=8;rank++)for(let file=0;file<8;file++){const square=(FILES[file]+rank) as Square,{x,z}=coords(square);
   const b=box(square,.998,.1,.998,x,-.02,z,mat((file+rank)%2?"#956447":"#ebd9b0"));b.metadata={square};squares.set(square,b);
  }
  const pieces=new Map<Square,{key:string;root:TransformNode}>();
  function make(p:Piece){
   const root=new TransformNode("piece-"+p.square,scene),{x,z}=coords(p.square);root.position.set(x,.03,z);
   const m=mat(p.color==="w"?"#f7edcf":"#29333f");
   function cyl(name:string,y:number,h:number,top:number,bottom:number){const v=MeshBuilder.CreateCylinder(name,{height:h,diameterTop:top,diameterBottom:bottom,tessellation:24},scene);v.parent=root;v.position.y=y;v.material=m;v.metadata={square:p.square};return v;}
   function sphere(name:string,y:number,d:number){const v=MeshBuilder.CreateSphere(name,{diameter:d,segments:14},scene);v.parent=root;v.position.y=y;v.material=m;v.metadata={square:p.square};return v;}
   function block(name:string,w:number,h:number,d:number,x:number,y:number,z:number){const b=box(name,w,h,d,x,y,z,m,root);b.metadata={square:p.square};return b;}
   cyl("base",.075,.15,.54,.66);
   const h=({p:.34,n:.56,b:.65,r:.52,q:.85,k:.94} as Record<string,number>)[p.type]??.4;
   cyl("stem",.15+h/2,h,p.type==="r"?.43:.22,.42);
   const y=.15+h;
   cyl("collar",y,.09,.42,.30);
   if(p.type==="p")sphere("head",y+.14,.30);
   else if(p.type==="r"){cyl("tower",y+.13,.24,.52,.48);for(const dx of [-.16,.16])for(const dz of [-.16,.16])block("battlement",.14,.14,.14,dx,y+.30,dz);}
   else if(p.type==="n"){const neck=block("neck",.24,.40,.30,0,y+.13,.025);neck.rotation.x=-.3;block("muzzle",.25,.20,.40,0,y+.31,.09);for(const dx of [-.08,.08])block("ear",.07,.15,.10,dx,y+.46,-.06);if(p.color==="b")root.rotation.y=Math.PI;}
   else if(p.type==="b"){const head=sphere("mitre",y+.20,.36);head.scaling.y=1.40;sphere("tip",y+.46,.11);}
   else if(p.type==="q"){cyl("crown",y+.13,.25,.51,.26);for(let i=0;i<5;i++){const ball=sphere("crown-tip",y+.28,.12);ball.position.x=Math.cos(i*2*Math.PI/5)*.18;ball.position.z=Math.sin(i*2*Math.PI/5)*.18;}sphere("orb",y+.36,.13);}
   else {cyl("king-crown",y+.12,.24,.42,.25);block("cross",.09,.30,.09,0,y+.35,0);block("crossbar",.28,.08,.09,0,y+.38,0);}
   return {key:p.color+p.type,root};
  }
  let lastX=0,lastY=0;const down=(e:PointerEvent)=>{lastX=e.clientX;lastY=e.clientY;};
  const up=(e:PointerEvent)=>{if(Math.hypot(e.clientX-lastX,e.clientY-lastY)>7)return;const hit=scene.pick(scene.pointerX,scene.pointerY,m=>!!m.metadata?.square);if(hit?.pickedMesh?.metadata?.square)latest.current.onSquare(hit.pickedMesh.metadata.square as Square);};
  canvas.addEventListener("pointerdown",down);canvas.addEventListener("pointerup",up);
  const resize=new ResizeObserver(()=>engine.resize());resize.observe(canvas);
  let previous="";
  engine.runRenderLoop(()=>{
   const v=latest.current;const signature=JSON.stringify([v.pieces,v.selected,[...v.targets]]);
   if(signature!==previous){
    previous=signature;
    for(const [s,item] of pieces){if(!v.pieces.some(p=>p.square===s&&p.color+p.type===item.key)){item.root.dispose();pieces.delete(s);}}
    for(const p of v.pieces)if(!pieces.has(p.square))pieces.set(p.square,make(p));
    for(const [s,b] of squares){const dark=(FILES.indexOf(s[0])+Number(s[1]))%2===1;b.material=mat(s===v.selected?"#e7b54e":v.targets.has(s)?"#6daa78":dark?"#956447":"#ebd9b0");}
   }
   scene.render();
  });
  return()=>{resize.disconnect();canvas.removeEventListener("pointerdown",down);canvas.removeEventListener("pointerup",up);engine.stopRenderLoop();scene.dispose();engine.dispose();};
 },[props.color]);
 return failed?<button onClick={props.onFallback}>WebGL indisponível — jogar em 2D</button>:<><canvas ref={ref} className="chess-3d" aria-label="Tabuleiro de xadrez 3D interativo"/><small>Toque em uma peça e depois na casa verde. Arraste para girar; use a roda para aproximar.</small></>;
}
