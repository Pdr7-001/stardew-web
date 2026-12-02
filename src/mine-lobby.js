// An original underground waystation, independent of imported mine levels.
import {TileMap} from './map.js';
import {mineLevel,mineState} from './expedition.js';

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
 const near=p=>Math.abs(p.x-x)+Math.abs(p.y-y)<=1;
 if(near(map.exit))return {kind:'surface'};
 if(near(map.stairs))return {kind:'descend',level:1};
 if(near(map.cart)||near({x:map.cart.x+1,y:map.cart.y}))return {kind:'cart',level:mineState(session).unlocked};
 return null;
}
function drawLobby(ctx,map,cam){
 const rect=(c,x,y,w,h)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x-cam.x),Math.round(y-cam.y),w,h)};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const n=(Math.imul(x+1,73856093)^Math.imul(y+1,19349663))>>>0,px=x*16,py=y*16;
  if(map.rock(x,y)){
   rect('#242a32',px,py,16,16);rect('#414953',px+1,py+1,14,12);rect('#69717a',px+2,py+1,11,2);
   rect('#505862',px+2+n%4,py+5,6,2);rect('#303741',px,py+13,16,3);
  }else{
   rect(['#796553','#776150','#806b59'][n%3],px,py,16,16);
   rect('#927963',px+2+n%10,py+3+(n>>>8)%9,2,1);
   if(n%5===0)rect('#635244',px+4,py+11,3,2);
  }
 }
 // Timber sleepers; a short siding with a parked, usable ore cart.
 for(let x=3;x<=11;x++){rect('#433a35',x*16+2,5*16+1,8,16);rect('#aa977c',x*16,5*16+3,16,2);rect('#42454a',x*16,5*16+5,16,1);rect('#aa977c',x*16,5*16+12,16,2);rect('#42454a',x*16,5*16+14,16,1)}
 const cx=cart.x*16,cy=cart.y*16;
 rect('#332b28',cx-2,cy+1,35,14);rect('#596970',cx,cy-7,30,16);
 rect('#95a2a0',cx,cy-7,30,3);rect('#29363d',cx+4,cy-3,22,7);rect('#b2784f',cx+2,cy+6,26,3);
 for(const dx of [4,23]){rect('#22252b',cx+dx,cy+10,6,6);rect('#8b8b81',cx+dx+2,cy+12,2,2)}
 // Descent shaft: a dark opening and distinct wooden stair treads.
 const sx=stairs.x*16,sy=stairs.y*16;
 rect('#544237',sx-3,sy-4,22,24);rect('#21262d',sx,sy-1,16,18);
 for(let i=0;i<5;i++){rect(i%2?'#927458':'#ad8d66',sx+2,sy+i*3,12,2);rect('#4a3b31',sx+2,sy+i*3+2,12,1)}
 rect('#c4a07a',sx-3,sy-3,3,22);rect('#c4a07a',sx+16,sy-3,3,22);
 // South doorway, illuminated path and scattered storage crates.
 rect('#2d292c',exit.x*16-3,exit.y*16+1,22,30);
 rect('#ad8c64',exit.x*16-3,exit.y*16+1,3,27);rect('#ad8c64',exit.x*16+16,exit.y*16+1,3,27);
 rect('#d5b78a',exit.x*16,exit.y*16+3,16,2);
 for(const k of map.props){if(k==='7:5'||k==='8:5')continue;const [x,y]=k.split(':').map(Number),px=x*16,py=y*16;
  rect('#4c382f',px+1,py+1,14,15);rect('#9c754b',px+2,py+1,12,11);rect('#c49a65',px+3,py+2,10,2);rect('#79583c',px+3,py+5,10,1);rect('#79583c',px+3,py+9,10,1);rect('#4c382f',px+7,py+2,2,10);
 }
 for(const [x,y] of [[2,2],[11,1],[20,2],[2,10],[17,10]]){
  const px=x*16,py=y*16;rect('#644937',px+5,py+1,6,11);rect('#e6b96a',px+5,py+3,6,6);rect('#fff1ae',px+7,py+4,2,3);
 }
 if(typeof ctx.fillText==='function'){
  const sign=(label,x,y)=>{rect('#392d2b',x-2,y-8,label.length*4+5,10);ctx.font='bold 6px monospace';ctx.fillStyle='#f5db9c';ctx.fillText(label,x-cam.x,y-cam.y)};
  sign('CARRINHO · E',5*16,4*16-3);sign('ESCADA · E',16*16,2*16+3);sign('SAÍDA · E',3*16,12*16-3);
 }
}
