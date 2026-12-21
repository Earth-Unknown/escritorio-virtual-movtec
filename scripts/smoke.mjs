import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import ts from "typescript";
async function moduleFrom(path){
 const src=await readFile(new URL("../"+path,import.meta.url),"utf8");
 const result=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext},reportDiagnostics:true,fileName:path});
 assert.equal((result.diagnostics??[]).filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,path+" syntax");
 return import("data:text/javascript;base64,"+Buffer.from(result.outputText).toString("base64"));
}
const {Chess}=await moduleFrom("src/vendor/chess.ts");
const chess=new Chess();assert.equal(chess.moves().length,20);
chess.move({from:"e2",to:"e4"});chess.move({from:"e7",to:"e5"});assert.equal(chess.history().length,2);chess.undo();assert.equal(chess.turn(),"b");
const castle=new Chess("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");castle.move("O-O");assert.equal(castle.get("g1")?.type,"k");assert.equal(castle.get("f1")?.type,"r");
const promo=new Chess("7k/P7/8/8/8/8/8/7K w - - 0 1");promo.move({from:"a7",to:"a8",promotion:"n"});assert.equal(promo.get("a8")?.type,"n");
const mate=new Chess();for(const move of ["f3","e5","g4","Qh4#"])mate.move(move);assert(mate.isCheckmate());
const world=await moduleFrom("src/office/world.ts");
const {FLOOR,TILE,SPAWN,isBlocked,findPath,clearSegment,zoneById,zoneAt,DESKS,SEATS,seatApproaches,activateExtraDesk,extraDeskIds}=world;
assert.equal(FLOOR.length,38);assert.equal(FLOOR[0].length,102);
assert.equal(zoneAt({x:59*TILE,y:5*TILE}).id,"sdr");assert.equal(FLOOR[13][53],"wood");assert.equal(FLOOR[33][75],"gardenPath");assert(!FLOOR.flat().includes("asphalt"));assert.equal(zoneAt({x:15.5*TILE,y:31.5*TILE}).id,"jardim-sul");assert.equal(FLOOR[31][15],"soil");
assert(isBlocked(9.5*TILE,4.5*TILE));assert(!isBlocked(SPAWN.x,SPAWN.y));
const sdr=zoneById("sdr"),garden={x:76.5*TILE,y:13.5*TILE};
for(const target of [sdr.door.inside,garden,{x:95.5*TILE,y:13.5*TILE},{x:98.5*TILE,y:37.5*TILE}]){
 const path=findPath(SPAWN,target);assert(path.length>0,"path to "+JSON.stringify(target));let p=SPAWN;for(const q of path){assert(clearSegment(p,q),"unsafe segment");p=q;}assert(Math.hypot(p.x-target.x,p.y-target.y)<1,"target unreachable");
}
const seat=SEATS.find(s=>s.furniture.deskId==="mesa-55-3");assert(seat);assert(seatApproaches(seat,SPAWN).length>0);
assert.equal(zoneById("onboarding").name,"Sala de Onboarding");assert(!activateExtraDesk("mesa-flex-0"));assert.equal(extraDeskIds().length,0);
assert(isBlocked(56.5*TILE,18.5*TILE),"mesa do onboarding é sólida");assert(!isBlocked(59.5*TILE,18.5*TILE),"corredor entre as mesas livre");assert(SEATS.filter(s=>s.furniture.kind==="sofa"&&zoneAt({x:s.cx,y:s.cy}).id==="helpdesk").length===5,"sofás do HelpDesk: 2+3 lugares");
const onbSeats=SEATS.filter(s=>zoneAt({x:s.cx,y:s.cy}).id==="onboarding"&&s.furniture.kind==="chair");assert.equal(onbSeats.length,16,"16 cadeiras nas 4 mesas");
const onbPath=findPath(SPAWN,world.zoneById("onboarding").door.inside);assert(onbPath.length>0,"caminho até a sala de onboarding");
console.log("Smoke tests: chess, map, collisions, routes, seats and onboarding room passed.");

const {spotifyLink}=await moduleFrom("src/office/spotify.ts");
for (const link of ["https://open.spotify.com/intl-pt/playlist/abc?si=123","https://open.spotify.com/track/123"]) {
  assert.equal(spotifyLink(link),link);
  assert.equal(spotifyLink(link,true),undefined);
}
for (const link of ["https://spotify.link/abc","https://open.spotify.com/socialsession/abc?si=123"]) {
  assert.equal(spotifyLink(link,true),link);
  assert.equal(spotifyLink(link),undefined);
}
for (const link of ["javascript:alert(1)","https://spotify.link.example.com/a","https://evil@spotify.link/a","http://spotify.link/a"]) {
  assert.equal(spotifyLink(link,true),undefined);
}
const {AVATAR_MODELS}=await moduleFrom("src/office/avatarModels.ts");
for(let i=1;i<AVATAR_MODELS.length;i++){
  const data=await readFile(new URL(`../src/assets/pixel/dance-${i}-hd.png`,import.meta.url));
  assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[1024,256],AVATAR_MODELS[i]);
}
console.log("Spotify links and dance atlases passed.");
