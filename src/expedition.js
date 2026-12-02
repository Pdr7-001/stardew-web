// Original underground expeditions: independent rooms, enemies and resources.
import {TileMap} from './map.js';
import {expeditionStats,MAX_HEALTH} from './expedition-services.js';
import {depositResource,chooseResource} from './item-resources.js';
import {paintItemSprite} from './item-sprites.js';
import {drawCaveFloor,drawLadder,drawDeposit,drawCreature,cavePalettes} from './cave-art.js';
export const LAST_GALLERY=40;
export const mineItems=[
 {id:'vale:slate',name:'Fragmento de ardósia',price:6,color:'#a4a5b7'},
 {id:'vale:amber',name:'Cristal âmbar',price:18,color:'#edb661'},
 {id:'vale:jade',name:'Cristal verde',price:30,color:'#70ceb0'}
].map(item=>({...item,description:'Recurso da expedição subterrânea.',sprite:null}));
export const minePath=level=>'expedition:'+level;
export function mineLevel(path){
 const m=/^expedition:([1-9][0-9]?)$/.exec(String(path));return m&&Number(m[1])<=LAST_GALLERY?Number(m[1]):0;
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
// Existing saves keep their exact layout; new galleries use a smaller footprint.
const LEGACY={w:19,h:15},COMPACT={w:15,h:13};
const sizeOf=room=>room.layout===2?COMPACT:LEGACY;
const inside=(x,y,w,h)=>x>0&&y>0&&x<w-1&&y<h-1;
const same=(a,x,y)=>a.x===x&&a.y===y;
export function roomState(session,level){
 if(!mineLevel(minePath(level)))throw Error('Galeria inválida.');
 const state=mineState(session);
 if(state.rooms[level])return state.rooms[level];
 const rand=rng((session.seed||0)^Math.imul(level,0x9e3779b1)),nodes=[],guards=[],used=new Set(),{w:W,h:H}=COMPACT;
 // Keep entrance, exit and a through corridor clear; randomized side deposits.
 function position(){let x,y,k;do{x=2+Math.floor(rand()*(W-4));y=3+Math.floor(rand()*(H-6));k=x+':'+y}while(x===Math.floor(W/2)||used.has(k)||[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>used.has((x+dx)+':'+(y+dy))));used.add(k);return {x,y}}
 for(let i=0;i<Math.min(6,4+Math.floor(level/3));i++)nodes.push({...position(),id:i,kind:i%5===0&&level>=4?'vale:jade':i%3===0?'vale:amber':'vale:slate',hp:1+Math.min(5,Math.floor(level/3))});
 for(let i=0;i<Math.min(3,1+Math.floor((level-1)/3));i++)guards.push({...position(),id:i,hp:2+Math.min(7,Math.floor(level/3)),cooldown:0,species:['crawler','burrower','wisp'][(i+level-1)%3]});
 const room={layout:2,nodes,guards,broken:0,cleared:false};room.walls=galleryWalls(session,level,room);return state.rooms[level]=room;
}
// Voluntary new expedition to an already cleared gallery, once per game day.
// Its completion, unlocked floors and milestone claims remain intact.
export function renewGallery(session,level){
 const state=mineState(session),old=state.rooms[level],today=[session.year,session.season,session.day].join(':');
 if(!old?.cleared||old.renewed===today||old.drops?.length)return {ok:false,message:'Esta galeria não pode ser reabastecida agora. Recolha os saques restantes.'};
 const seed=session.seed;
 delete state.rooms[level];
 const generator={...session,seed:(seed^Math.imul(session.day+session.year*113,0x9e3779b1)^String(session.season).length)>>>0,expedition:state};
 const next=roomState(generator,level);
 next.cleared=true;next.renewed=today;
 return {ok:true,message:'Galeria '+level+' pronta para explorar novamente.'};
}
export function mineGoal(room){return room.guards.length===0&&room.broken>=2}
const tileKey=(x,y)=>x+':'+y;
function clearConnected(walls,W,H){
 const entry={x:Math.floor(W/2),y:H-3},seen=new Set([tileKey(entry.x,entry.y)]),queue=[entry];
 for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
  const x=queue[i].x+dx,y=queue[i].y+dy,k=tileKey(x,y);
  if(inside(x,y,W,H)&&!walls.has(k)&&!seen.has(k)){seen.add(k);queue.push({x,y})}
 }
 return seen.size===(W-2)*(H-2)-walls.size;
}
// Do not generate a floor that asks the player to hit an unreachable object.
export function galleryReachable(walls,room,W,H){
 const mid=Math.floor(W/2),entry={x:mid,y:H-3},occupied=new Set([...room.nodes,...room.guards].map(p=>tileKey(p.x,p.y)));
 const seen=new Set([tileKey(entry.x,entry.y)]),q=[entry],dirs=[[1,0],[-1,0],[0,1],[0,-1]];
 for(let i=0;i<q.length;i++)for(const [dx,dy] of dirs){
  const x=q[i].x+dx,y=q[i].y+dy,k=tileKey(x,y);
  if(inside(x,y,W,H)&&!walls.has(k)&&!occupied.has(k)&&!seen.has(k)){seen.add(k);q.push({x,y})}
 }
 return seen.has(tileKey(mid,1))&&seen.has(tileKey(mid,H-2))&&[...room.nodes,...room.guards].every(p=>dirs.some(([dx,dy])=>seen.has(tileKey(p.x+dx,p.y+dy))));
}
export function galleryWalls(session,level,room){
 // Keep existing save objects, all exits, and two crossing paths free.
 const occupied=new Set([...room.nodes,...room.guards].map(p=>tileKey(p.x,p.y))),{w:W,h:H}=sizeOf(room),mid=Math.floor(W/2);
 const rand=rng((session.seed||0)^Math.imul(level,0x7f4a7c15)),walls=new Set();
 const candidates=[];
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
  if(Math.abs(x-mid)<=1||y===5||y===H-5||y>=H-3&&Math.abs(x-mid)<=2||occupied.has(tileKey(x,y)))continue;
  const rim=x<=2||x>=W-3||y<=2||y>=H-3;
  const pillars=room.layout!==2&&(x===5||x===13)&&(y===3||y===4||y===7||y===8);
  if(rim&&rand()<.52||pillars&&rand()<.85||rand()<.025)candidates.push({x,y});
 }
 for(const {x,y} of candidates){
  const k=tileKey(x,y);walls.add(k);if(!clearConnected(walls,W,H)||!galleryReachable(walls,room,W,H))walls.delete(k);
 }
 return [...walls];
}
export function makeMineMap(session,level){
 const state=mineState(session);if(level>state.unlocked)throw Error('Esta galeria ainda está fechada.');
 const room=roomState(session,level),m=new TileMap();
 // Persist geometry independently from nodes that players remove later.
 room.walls??=galleryWalls(session,level,room);
 const {w:W,h:H}=sizeOf(room),mid=Math.floor(W/2),walls=new Set(room.walls),palette=cavePalettes[Math.min(3,Math.floor((level-1)/10))];
 Object.assign(m,{path:minePath(level),label:'Galeria '+level+' / '+LAST_GALLERY+' · '+palette.name,w:W,h:H,tw:16,th:16,layers:[],sets:[],warps:[],properties:{},terrain:[],structures:[],furniture:[],decorated:true,expedition:room,level,walls,palette});
 m.entry={x:mid,y:H-3};m.exit={x:mid,y:H-2};m.next={x:mid,y:1};
 m.rock=(x,y)=>!inside(x,y,W,H)||walls.has(tileKey(x,y));
 m.blocked=(px,py)=>{const x=Math.floor(px/16),y=Math.floor(py/16);return m.rock(x,y)||room.nodes.some(n=>same(n,x,y))||room.guards.some(g=>same(g,x,y))};
 m.draw=(ctx,cam,front,time)=>{if(front)return;drawMine(ctx,m,cam,time)};
 return m;
}
export function drawMine(ctx,map,cam,time=0){
 const room=map.expedition,p=map.palette,rect=drawCaveFloor(ctx,map,cam,p,map.level);
 drawLadder(rect,map.exit,{open:true,up:true});
 drawLadder(rect,map.next,{open:mineGoal(room)});
 for(const n of room.nodes){
  const sprite=map.depositSprites?.get(n.id);
  if(sprite){rect('#0003',n.x*16+2,n.y*16+12,12,3);paintItemSprite(ctx,sprite,n.x*16-cam.x,n.y*16-cam.y,16)}
  else drawDeposit(rect,n,mineItems.find(i=>i.id===n.kind)?.color||p.light,p);
 }
 for(const g of room.guards)drawCreature(rect,g,map.level,time,p);
 for(const d of room.drops||[]){
  const x=d.x*16,y=d.y*16;rect('#0004',x+3,y+12,10,3);
  if(!paintItemSprite(ctx,map.lootSprites?.get(d.itemId),x-cam.x+2,y-cam.y+2,12)){rect('#b89b69',x+4,y+6,8,7);rect('#e3c58a',x+6,y+4,4,3)}
 }
}
export async function prepareMineSprites(map,inventory,session){
 if(!inventory)return map;
 map.depositSprites=new Map();map.lootSprites=new Map();
 await Promise.all(map.expedition.nodes.map(async n=>{
  const item=depositResource(inventory,n,map.level,session.seed);
  if(!item||!inventory.prepareSprite)return;
  const sprite=await inventory.prepareSprite(item);
  if(sprite)map.depositSprites.set(n.id,sprite);
 }));
 await Promise.all((map.expedition.drops||[]).map(async d=>{const sprite=await inventory.prepareSprite?.(inventory.items.get(d.itemId));if(sprite)map.lootSprites.set(d.itemId,sprite)}));
 return map;
}
export function collectMineLoot(map,inventory,drop){
 const room=map.expedition;if(!room.drops?.includes(drop))return {ok:false,message:'Nada para recolher.'};
 if(!inventory?.add(drop.itemId,drop.count))return {ok:false,message:'Inventário cheio.'};
 room.drops=room.drops.filter(d=>d!==drop);return {ok:true,message:(inventory.items.get(drop.itemId)?.name||'Recompensa')+' recolhida.'};
}
export function mineHit({session,map,inventory,x,y}){
 const room=map.expedition,stack=inventory.slots[inventory.selected],tool=stack?.id,weapon=inventory.items.get(tool)?.weapon;
 if(!room)return null;
 const node=room.nodes.find(n=>same(n,x,y)),guard=room.guards.find(g=>same(g,x,y));
 if(!node&&!guard)return {ok:false,message:'Aponte para um depósito ou uma sentinela.'};
 if(node&&tool!=='T:Pickaxe')return {ok:false,message:'Use a picareta para extrair minerais.'};
 if(guard&&!weapon&&!['T:Pickaxe','T:Scythe'].includes(tool))return {ok:false,message:'Equipe uma lâmina, foice ou picareta para combater a criatura.'};
 if((session.energy??270)<2)return {ok:false,message:'Sem energia. Volte à entrada para descansar.'};
 if(node){
  const item=depositResource(inventory,node,map.level,session.seed);
  expeditionStats(session);const damage=session.expedition.pickStrength;
  if(node.hp<=damage&&(!item||!inventory.add(item.id,1)))return {ok:false,message:'Inventário cheio. Libere um espaço.'};
  session.energy=(session.energy??270)-2;
  if((node.hp-=damage)<=0){node.hp=0;room.nodes=room.nodes.filter(n=>n!==node);room.broken++;expeditionStats(session).mined++;map.depositSprites?.delete(node.id);return {ok:true,itemId:item.id,message:item.name+' extraído! '+(mineGoal(room)?'Passagem liberada!':'Depósitos: '+room.broken+'/2.')}}
 }else{
  session.energy=(session.energy??270)-(weapon?1:2);
  guard.cooldown=Math.max(guard.cooldown||0,.65);
  if((guard.hp-=weapon?inventory.items.get(tool).damage||3:1)<=0){guard.hp=0;room.guards=room.guards.filter(g=>g!==guard);expeditionStats(session).defeated++;
    const item=chooseResource(inventory,'creature',[session.seed,map.level,guard.id].join(':'))||inventory.items.get('vale:slate');
    if(item){room.drops??=[];room.drops.push({id:guard.id,x:guard.x,y:guard.y,itemId:item.id,count:1});inventory.prepareSprite?.(item).then(sprite=>{if(sprite){map.lootSprites??=new Map();map.lootSprites.set(item.id,sprite)}})}
   }
 }
 const opened=mineGoal(room);
 return {ok:true,message:opened?'Passagem liberada! Pressione E na escada aberta.':node?'Depósitos extraídos: '+room.broken+'/2.':'Sentinelas restantes: '+room.guards.length};
}
export function mineInteraction(session,map,player){
 const room=map.expedition;if(!room)return null;
 const x=Math.floor(player.x/map.tw),y=Math.floor(player.y/map.th);
 const near=p=>Math.abs(x-p.x)+Math.abs(y-p.y)<=1;
 if(near(map.exit))return {kind:'exit'};
 const drop=(room.drops||[]).find(d=>same(d,x,y))||(!near(map.next)&&(room.drops||[]).find(near));
 if(drop)return {kind:'loot',drop};
 if(!near(map.next))return null;
 if(!mineGoal(room))return {kind:'notice',text:'Libere a passagem: '+room.guards.length+' sentinela(s) e '+Math.max(0,2-room.broken)+' depósito(s) restante(s).'};
 room.cleared=true;
 if(map.level===LAST_GALLERY)return {kind:'exit',complete:true};
 const state=mineState(session);state.unlocked=Math.max(state.unlocked,map.level+1);
 return {kind:'next',level:map.level+1};
}
// Shortest available route around rock walls and deposits.
export function guardStep(map,guard,tx,ty){
 const seen=new Set([tileKey(guard.x,guard.y)]),q=[{x:guard.x,y:guard.y,first:null}];
 for(let i=0;i<q.length&&i<180;i++){
  const a=q[i];
  if(Math.abs(a.x-tx)+Math.abs(a.y-ty)===1)return a.first;
  const dirs=[[0,1],[1,0],[0,-1],[-1,0]].sort((u,v)=>Math.abs(a.x+u[0]-tx)+Math.abs(a.y+u[1]-ty)-Math.abs(a.x+v[0]-tx)-Math.abs(a.y+v[1]-ty));
  for(const [dx,dy] of dirs){
   const x=a.x+dx,y=a.y+dy,k=tileKey(x,y);
   if(seen.has(k)||x===tx&&y===ty||[map.entry,map.exit,map.next].some(p=>same(p,x,y))||map.blocked(x*16+8,y*16+8))continue;
   seen.add(k);q.push({x,y,first:a.first||{x,y}});
  }
 }
 return null;
}
export function tickMine(session,map,player,dt){
 const room=map.expedition;if(!room)return false;
 const x=Math.floor(player.x/16),y=Math.floor(player.y/16);
 for(const g of room.guards){
  g.cooldown=Math.max(0,(g.cooldown||0)-dt);
  if(g.cooldown>0)continue;g.cooldown=.85;
  const dx=x-g.x,dy=y-g.y,dist=Math.abs(dx)+Math.abs(dy);
  if(dist===1){expeditionStats(session);session.health=Math.max(0,session.health-(g.species==='burrower'?9:g.species==='wisp'?5:6));continue}
  if(dist>(g.species==='wisp'?10:6)||dist<2)continue;
  if(g.species==='burrower')g.cooldown=1.2;else if(g.species==='wisp')g.cooldown=.5;
  const step=guardStep(map,g,x,y);
  if(step&&!(Math.abs(player.x-(step.x*16+8))<12&&Math.abs(player.y-(step.y*16+8))<9)){g.x=step.x;g.y=step.y}

 }
 return session.energy<=0||(session.health??MAX_HEALTH)<=0;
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
