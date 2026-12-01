import { useEffect, useState } from "react";
const R=6,C=7;
function winner(b:number[]){for(let r=0;r<R;r++)for(let c=0;c<C;c++){const v=b[r*C+c];if(!v)continue;for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){const rr=r+3*dr,cc=c+3*dc;if(rr<0||rr>=R||cc<0||cc>=C)continue;if([1,2,3].every(k=>b[(r+k*dr)*C+c+k*dc]===v))return v;}}return 0;}
function drop(b:number[],c:number,v:number){for(let r=R-1;r>=0;r--)if(!b[r*C+c]){const next=b.slice();next[r*C+c]=v;return next;}return null;}
function cpu(b:number[]){const valid=[3,2,4,1,5,0,6].filter(c=>!b[c]);return valid.find(c=>winner(drop(b,c,2)!)===2)??valid.find(c=>winner(drop(b,c,1)!)===1)??valid[0];}
function ConnectFour(){
 const [board,setBoard]=useState<number[]>(()=>Array(R*C).fill(0)),[turn,setTurn]=useState(1);
 const w=winner(board),over=!!w||board.every(Boolean);
 useEffect(()=>{if(over||turn!==2)return;const timer=setTimeout(()=>{const c=cpu(board),b=c===undefined?null:drop(board,c,2);if(b)setBoard(b);setTurn(1);},400);return()=>clearTimeout(timer);},[board,turn,over]);
 return <><strong>Quatro em linha</strong><small>{w===1?"Você venceu!":w===2?"A máquina venceu.":over?"Empate.":turn===1?"Sua vez":"Vez da máquina"}</small>
 <div className="connect-grid">{board.map((v,i)=><button key={i} aria-label={"Coluna "+(i%C+1)} className={"connect-cell c"+v} disabled={over||turn!==1||!!board[i%C]} onClick={()=>{const b=drop(board,i%C,1);if(b){setBoard(b);setTurn(2);}}}/>)}</div><button onClick={()=>{setBoard(Array(R*C).fill(0));setTurn(1);}}>Nova partida</button></>;
}
const SYMBOLS=["★","☀","☂","♥","♣","◆","♫","☾"];
function shuffled(){const deck=[...SYMBOLS,...SYMBOLS];for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}return deck;}
function Memory(){
 const [deck,setDeck]=useState(shuffled),[open,setOpen]=useState<number[]>([]),[matched,setMatched]=useState<number[]>([]),[moves,setMoves]=useState(0);
 useEffect(()=>{if(open.length!==2)return;const [a,b]=open;const timer=setTimeout(()=>{if(deck[a]===deck[b])setMatched(m=>[...m,a,b]);setOpen([]);},deck[a]===deck[b]?220:750);return()=>clearTimeout(timer);},[open,deck]);
 return <><strong>Jogo da memória</strong><small>{matched.length===deck.length?"Você completou! · ":""}{matched.length/2}/8 pares · {moves} tentativas</small><div className="memory-grid">{deck.map((v,i)=>{const show=open.includes(i)||matched.includes(i);return <button key={i} className={show?"memory-open":""} aria-label={show?v:"Carta "+(i+1)} disabled={show||open.length===2} onClick={()=>{if(open.length===1)setMoves(m=>m+1);setOpen(o=>[...o,i]);}}>{show?v:"?"}</button>;})}</div><button onClick={()=>{setDeck(shuffled());setOpen([]);setMatched([]);setMoves(0);}}>Recomeçar</button></>;
}
export function ArcadeGames({close}:{close:()=>void}){const [game,setGame]=useState<"four"|"memory"|null>(null);return <>{game==="four"?<ConnectFour/>:game==="memory"?<Memory/>:<><strong>Arcade · Jogos locais</strong><button onClick={()=>setGame("four")}>Quatro em linha · contra a máquina</button><button onClick={()=>setGame("memory")}>Jogo da memória</button></>}<button onClick={()=>game?setGame(null):close()}>← Voltar</button></>;}
