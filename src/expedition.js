// Original underground expeditions: independent rooms, enemies and resources.
import {TileMap} from './map.js';
export const LAST_GALLERY=8;
export const mineItems=[
 {id:'vale:slate',name:'Fragmento de ardósia',price:6,color:'#a4a5b7'},
 {id:'vale:amber',name:'Cristal âmbar',price:18,color:'#edb661'},
 {id:'vale:jade',name:'Cristal verde',price:30,color:'#70ceb0'}
].map(item=>({...item,description:'Recurso da expedição subterrânea.',sprite:null}));
export const minePath=level=>'expedition:'+level;
export function mineLevel(path){
 const m=/^expedition:([1-8])$/.exec(String(path));return m?Number(m[1]):0;
}
export function mineEntranceName(name){
 return /^(?:maps[\\/])?(?:mine|mines|mineentrance)(?:\.(?:xnb|tmx|tbin))?$/i.test(String(name??'').trim());
}
export function returnSurfacePath(assets,session){
 const path=session?.expedition?.returnPoint?.path;
 return path&&assets.has(path)?path:(path&&assets.mapPath(path.split('/').pop()))||assets.mapPath(session?.profile?.layout||'Farm')||assets.mapPath('Farm');
}
export function mineState(session){
 const m=session.expedition??={rooms:{},unlocked:1,returnPoint:null};
 m.rooms??={};m.unlocked=Math.max(1,Math.min(LAST_GALLERY,Number(m.unlocked)||1));
 return m;
}
function rng(seed){let x=seed>>>0;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}}
const W=19,H=15;
const inside=(x,y)=>x>0&&y>0&&x<W-1&&y<H-1;
const same=(a,x,y)=>a.x===x&&a.y===y;
export function roomState(session,level){
 if(!mineLevel(minePath(level)))throw Error('Galeria inválida.');
 const state=mineState(session);
 if(state.rooms[level])return state.rooms[level];
 const rand=rng((session.seed||0)^Math.imul(level,0x9e3779b1)),nodes=[],guards=[],used=new Set();
 // Keep entrance, exit and a through corridor clear; randomized side deposits.
 function position(){let x,y,k;do{x=2+Math.floor(rand()*(W-4));y=3+Math.floor(rand()*(H-6));k=x+':'+y}while(x===Math.floor(W/2)||used.has(k));used.add(k);return {x,y}}
 for(let i=0;i<5+level;i++)nodes.push({...position(),id:i,kind:i%5===0&&level>=4?'vale:jade':i%3===0?'vale:amber':'vale:slate',hp:1+Math.floor(level/3)});
 for(let i=0;i<1+Math.floor(level/2);i++)guards.push({...position(),id:i,hp:2+Math.floor(level/3),cooldown:0});
 return state.rooms[level]={nodes,guards,broken:0,cleared:false};
}
export function mineGoal(room){return room.guards.length===0&&room.broken>=2}
export function makeMineMap(session,level){
 const state=mineState(session);if(level>state.unlocked)throw Error('Esta galeria ainda está fechada.');
 const room=roomState(session,level),m=new TileMap();
 Object.assign(m,{path:minePath(level),label:'Galeria '+level+' / '+LAST_GALLERY,w:W,h:H,tw:16,th:16,layers:[],sets:[],warps:[],properties:{},terrain:[],structures:[],furniture:[],decorated:true,expedition:room,level});
 m.entry={x:9,y:12};m.exit={x:9,y:13};m.next={x:9,y:1};
 m.blocked=(px,py)=>{const x=Math.floor(px/16),y=Math.floor(py/16);return !inside(x,y)||room.nodes.some(n=>same(n,x,y))||room.guards.some(g=>same(g,x,y))};
 m.draw=(ctx,cam,front)=>{if(front)return;drawMine(ctx,m,cam)};
 return m;
}
export function drawMine(ctx,map,cam){
 const room=map.expedition;
 const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x-cam.x,y-cam.y,w,h)};
 for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
  const wall=!inside(x,y),px=x*16,py=y*16;
  rect(wall?'#26263c':(x+y)%2?'#3d3947':'#423c4e',px,py,16,16);
  if(wall){rect('#59536b',px+1,py+1,14,3);rect('#302d42',px+1,py+6,14,8)}
  else if((x*7+y*13)%9===0)rect('#575068',px+2,py+9,3,2);
 }
 const hatch=(point,open)=>{const x=point.x*16,y=point.y*16;rect('#211d30',x+1,y+1,14,14);rect(open?'#85d3af':'#aa6671',x+2,y+2,12,3);for(let i=0;i<3;i++)rect(open?'#8f806a':'#443c4b',x+3,y+5+i*3,10,1)};
 hatch(map.exit,true);hatch(map.next,mineGoal(room));
 for(const n of room.nodes){let x=n.x*16,y=n.y*16;rect('#29283a',x+2,y+10,12,4);rect('#777485',x+3,y+4,10,8);rect(mineItems.find(i=>i.id===n.kind).color,x+5,y+3,5,6);if(n.hp===1)rect('#343142',x+8,y+8,1,4)}
 for(const g of room.guards){const x=g.x*16,y=g.y*16;rect('#29283b',x+2,y+11,12,3);rect('#8c75ce',x+3,y+3,10,9);rect('#d5d0fa',x+6,y+1,4,4);rect('#e6e0fd',x+5,y+6,2,2);rect('#e6e0fd',x+9,y+6,2,2);rect('#c3829c',x+3,y+14,Math.min(10,g.hp*2),1)}
}
export function mineHit({session,map,inventory,x,y}){
 const room=map.expedition,stack=inventory.slots[inventory.selected],tool=stack?.id;
 if(!room)return null;
 const node=room.nodes.find(n=>same(n,x,y)),guard=room.guards.find(g=>same(g,x,y));
 if(!node&&!guard)return {ok:false,message:'Aponte para um depósito ou uma sentinela.'};
 if(node&&tool!=='T:Pickaxe')return {ok:false,message:'Use a picareta para extrair minerais.'};
 if(guard&&!['T:Pickaxe','T:Scythe'].includes(tool))return {ok:false,message:'Use a picareta ou a foice para afastar a sentinela.'};
 if((session.energy??270)<2)return {ok:false,message:'Sem energia. Volte à entrada para descansar.'};
 if(node){
  if(node.hp===1&&!inventory.add(node.kind,1))return {ok:false,message:'Inventário cheio. Libere um espaço.'};
  session.energy=(session.energy??270)-2;
  if(--node.hp===0){room.nodes=room.nodes.filter(n=>n!==node);room.broken++}
 }else{
  session.energy=(session.energy??270)-2;
  if(--guard.hp===0)room.guards=room.guards.filter(g=>g!==guard);
 }
 const opened=mineGoal(room);
 return {ok:true,message:opened?'Passagem liberada! Pressione E no portal verde.':node?'Depósitos extraídos: '+room.broken+'/2.':'Sentinelas restantes: '+room.guards.length};
}
export function mineInteraction(session,map,player){
 const room=map.expedition;if(!room)return null;
 const x=Math.floor(player.x/map.tw),y=Math.floor(player.y/map.th);
 const near=p=>Math.abs(x-p.x)+Math.abs(y-p.y)<=1;
 if(near(map.exit))return {kind:'exit'};
 if(!near(map.next))return null;
 if(!mineGoal(room))return {kind:'notice',text:'Libere a passagem: '+room.guards.length+' sentinela(s) e '+Math.max(0,2-room.broken)+' depósito(s) restante(s).'};
 room.cleared=true;
 if(map.level===LAST_GALLERY)return {kind:'exit',complete:true};
 const state=mineState(session);state.unlocked=Math.max(state.unlocked,map.level+1);
 return {kind:'next',level:map.level+1};
}
export function tickMine(session,map,player,dt){
 const room=map.expedition;if(!room)return false;
 const x=Math.floor(player.x/16),y=Math.floor(player.y/16);
 for(const g of room.guards){
  g.cooldown=Math.max(0,(g.cooldown||0)-dt);
  if(g.cooldown>0)continue;g.cooldown=.85;
  const dx=x-g.x,dy=y-g.y,dist=Math.abs(dx)+Math.abs(dy);
  if(dist===1){session.energy=Math.max(0,(session.energy??270)-3);continue}
  if(dist>6||dist<2)continue;
  const steps=Math.abs(dx)>=Math.abs(dy)?[[Math.sign(dx),0],[0,Math.sign(dy)]]:[[0,Math.sign(dy)],[Math.sign(dx),0]];
  for(const [sx,sy] of steps){
   if(!sx&&!sy)continue;const nx=g.x+sx,ny=g.y+sy;
   if((nx===x&&ny===y)||[map.entry,map.exit,map.next].some(p=>same(p,nx,ny))||map.blocked(nx*16+8,ny*16+8))continue;
   // Do not move into the player's actual foot collision envelope.
   if(Math.abs(player.x-(nx*16+8))<12&&Math.abs(player.y-(ny*16+8))<9)continue;
   g.x=nx;g.y=ny;break;
  }
 }
 return session.energy<=0;
}
// Use explicitly declared local navigation first; otherwise add a clearly labelled
// original access marker on a reachable free tile near the outdoor map's edge.
export function attachMineEntrance(map){
 if(!/\/mountain\.(?:xnb|tmx|tbin)$/i.test(map.path))return;
 if(map.mineAccess||map.warps.some(w=>mineEntranceName(w.name))||(map.npcDoors||[]).some(w=>mineEntranceName(w.name)))return;
 const free=(x,y)=>x>0&&y>0&&x<map.w-1&&y<map.h-1&&!map.blocked((x+.5)*map.tw,(y+.5)*map.th);
 // Only choose a tile in the largest connected walkable interior region.
 const seen=new Set();let largest=[];
 for(let y=1;y<map.h-1;y++)for(let x=1;x<map.w-1;x++){
  const k=x+':'+y;if(seen.has(k)||!free(x,y))continue;
  const group=[{x,y}];seen.add(k);
  for(let j=0;j<group.length;j++){
   const a=group[j];
   for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
    const nx=a.x+dx,ny=a.y+dy,key=nx+':'+ny;
    if(!seen.has(key)&&free(nx,ny)){seen.add(key);group.push({x:nx,y:ny})}
   }
  }
  if(group.length>largest.length)largest=group;
 }
 let best=null;
 for(const {x,y} of largest){
  if(!free(x,y+1)||map.warpAt((x+.5)*map.tw,(y+.5)*map.th)||map.doorAt(x,y))continue;
  const againstWall=map.blocked((x+.5)*map.tw,(y-.5)*map.th);
  const score=(againstWall?2:0)+x/map.w-y/map.h;
  if(!best||score>best.score)best={x,y,score};
 }
 if(best)map.mineAccess={x:best.x,y:best.y,name:'Mine',tx:9,ty:12,locked:false,original:true};
}
