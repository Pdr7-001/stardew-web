// An original underground waystation, independent of imported mine levels.
import {TileMap} from './map.js';
import {mineLevel,mineState} from './expedition.js';
import {drawCaveFloor,drawLadder,cavePalettes} from './cave-art.js';

export const LOBBY_PATH='expedition:lobby';
export const isMineArea=path=>path===LOBBY_PATH||Boolean(mineLevel(path));
const W=23,H=15;
const key=(x,y)=>x+':'+y;
const entry={x:4,y:12},exit={x:4,y:13},stairs={x:18,y:3},fromGallery={x:18,y:5},cart={x:7,y:5};
export function makeMineLobby(){
 const m=new TileMap();
 const props=new Set(['3:3','4:3','12:2','13:2','14:2','12:10','13:10','20:10','20:11','7:5','8:5']);
 const rock=(x,y)=>x<1||y<1||x>=W-1||y>=H-1||y===1&&x<11||x===1&&y<9||x===21&&y>5&&y<9;
 Object.assign(m,{path:LOBBY_PATH,label:'Estação subterrânea',w:W,h:H,tw:16,th:16,layers:[],sets:[],warps:[],properties:{},terrain:[],structures:[],furniture:[],decorated:true,mineLobby:true,entry,exit,stairs,fromGallery,cart,rock,props});
 m.blocked=(px,py)=>{const x=Math.floor(px/16),y=Math.floor(py/16);return rock(x,y)||props.has(key(x,y))};
 m.draw=(ctx,cam,front)=>{if(!front)drawLobby(ctx,m,cam)};
 return m;
}
export function lobbyInteraction(session,map,player){
 const x=Math.floor(player.x/map.tw),y=Math.floor(player.y/map.th);
 const near=p=>p&&Math.abs(p.x-x)+Math.abs(p.y-y)<=1;
 if(map.interactionPoints){
  const groups=map.interactionPoints;
  const candidates=Object.entries(groups).flatMap(([kind,points])=>points.filter(near).map(p=>({kind,d:Math.abs(p.x-x)+Math.abs(p.y-y)}))).sort((a,b)=>a.d-b.d);
  const kind=candidates[0]?.kind;
  return kind==='surface'?{kind}:kind==='descend'?{kind,level:1}:kind==='cart'?{kind,level:mineState(session).unlocked}:null;
 }
 if(near(map.exit))return {kind:'surface'};
 if(near(map.stairs))return {kind:'descend',level:1};
 if(near(map.cart)||near({x:map.cart.x+1,y:map.cart.y}))return {kind:'cart',level:mineState(session).unlocked};
 return null;
}
function drawLobby(ctx,map,cam){
 const rect=drawCaveFloor(ctx,map,cam,{...cavePalettes[0],floor:'#8a7862',dust:'#a18a70',grain:'#76614f'},45);
 // An original timber loading platform and a stone landing for the shaft.
 const platform=(x,y,w,h)=>{
  rect('#503f34',x,y,w,h);rect('#a0825c',x+1,y+1,w-2,h-2);
  for(let row=0;row<Math.floor((h-2)/5);row++){
   const py=y+1+row*5;
   rect('#b79768',x+1,py,w-2,2);rect('#72553a',x+1,py+4,w-2,1);
   for(let i=12+(row%3)*7;i<w-1;i+=29){rect('#72553a',x+i,py,1,5);rect('#503f34',x+i-2,py+2,1,1)}
  }
  rect('#574030',x+1,y+h-3,w-2,3);
 };
 platform(3*16,4*16,9*16,3*16);
 platform(16*16,4*16,4*16,3*16);
 for(let x=3;x<=5;x++)for(let y=9;y<=12;y++){
  rect('#a59174',x*16+1,y*16+1,14,14);rect('#c0a98a',x*16+2,y*16+2,12,2);rect('#76634f',x*16+2,y*16+13,12,2);
 }
 // Timber sleepers; a short siding with a parked, usable ore cart.
 for(let x=3;x<=11;x++){rect('#433a35',x*16+2,5*16+1,8,16);rect('#aa977c',x*16,5*16+3,16,2);rect('#42454a',x*16,5*16+5,16,1);rect('#aa977c',x*16,5*16+12,16,2);rect('#42454a',x*16,5*16+14,16,1)}
 const cx=cart.x*16,cy=cart.y*16;
 rect('#0004',cx-2,cy+8,35,7);rect('#343e43',cx+1,cy-6,30,13);
 rect('#a1aaa5',cx,cy-8,32,3);rect('#4a585c',cx+1,cy-5,30,4);
 rect('#2b333a',cx+4,cy-4,24,5);rect('#5d5248',cx+5,cy-3,5,3);rect('#837a6a',cx+12,cy-4,8,4);
 rect('#7a8988',cx+2,cy+1,28,8);rect('#445358',cx+3,cy+7,26,3);
 for(const dx of [5,14,23]){rect('#465359',cx+dx,cy+1,2,8);rect('#b7b8a4',cx+dx,cy+2,1,1)}
 rect('#aa8257',cx+2,cy+9,28,2);
 for(const dx of [4,23]){rect('#22252b',cx+dx,cy+10,6,6);rect('#8b8b81',cx+dx+2,cy+12,2,2)}
 // A recognizable timber-framed stairwell with a real dark opening.
 const sx=stairs.x*16,sy=stairs.y*16;
 rect('#39343a',sx-8,sy-7,32,27);rect('#625b59',sx-6,sy-9,28,6);
 rect('#a9a098',sx-5,sy-9,26,2);rect('#7a5a3c',sx-5,sy-3,4,22);rect('#7a5a3c',sx+17,sy-3,4,22);
 rect('#c5a176',sx-4,sy-3,1,22);rect('#c5a176',sx+18,sy-3,1,22);
 drawLadder(rect,stairs);
 // South doorway, illuminated path and scattered storage crates.
 rect('#2d292c',exit.x*16-3,exit.y*16+1,22,30);
 rect('#ad8c64',exit.x*16-3,exit.y*16+1,3,27);rect('#ad8c64',exit.x*16+16,exit.y*16+1,3,27);
 rect('#d5b78a',exit.x*16,exit.y*16+3,16,2);
 for(const k of map.props){if(k==='7:5'||k==='8:5')continue;const [x,y]=k.split(':').map(Number),px=x*16,py=y*16;
  rect('#4c382f',px+1,py+1,14,15);rect('#9c754b',px+2,py+1,12,11);rect('#c49a65',px+3,py+2,10,2);rect('#79583c',px+3,py+5,10,1);rect('#79583c',px+3,py+9,10,1);rect('#4c382f',px+7,py+2,2,10);
 }
 for(const [x,y] of [[2,2],[11,1],[20,2],[2,10],[17,10]]){
  const px=x*16,py=y*16;rect('#6a5038',px+5,py+1,6,11);rect('#d69a51',px+3,py+2,10,9);rect('#f4d18d',px+5,py+3,6,6);rect('#fff1ae',px+7,py+4,2,3);rect('#53473d',px+4,py+10,8,2);
 }
 if(typeof ctx.fillText==='function'){
  const sign=(label,x,y)=>{rect('#392d2b',x-2,y-8,label.length*4+5,10);ctx.font='bold 6px monospace';ctx.fillStyle='#f5db9c';ctx.fillText(label,x-cam.x,y-cam.y)};
  sign('CARRINHO · E',5*16,4*16-3);sign('ESCADA · E',16*16,2*16+3);sign('SAÍDA · E',3*16,12*16-3);
 }
}
