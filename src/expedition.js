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
 const room={nodes,guards,broken:0,cleared:false};room.walls=galleryWalls(session,level,room);return state.rooms[level]=room;
}
export function mineGoal(room){return room.guards.length===0&&room.broken>=2}
const palettes=[
 {name:'Veios de cobre',floor:['#4c3b36','#513e38','#59463d'],wall:'#533d38',edge:'#8a6752',shade:'#2f242b',grain:'#705246',light:'#e7a45b'},
 {name:'Grutas de musgo',floor:['#35433b','#3b493f','#414d42'],wall:'#344c45',edge:'#668c70',shade:'#202f30',grain:'#526b53',light:'#b9d986'},
 {name:'Fendas ametistas',floor:['#35354a','#3e3a51','#44405a'],wall:'#43394f',edge:'#78668c',shade:'#25243a',grain:'#625571',light:'#c5a6f0'},
 {name:'Câmara vulcânica',floor:['#473338','#50393b','#584044'],wall:'#58343a',edge:'#93614c',shade:'#2e222c',grain:'#6c4a49',light:'#f7ad74'}
];
const tileKey=(x,y)=>x+':'+y;
function clearConnected(walls){
 const seen=new Set(['9:12']),queue=[{x:9,y:12}];
 for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
  const x=queue[i].x+dx,y=queue[i].y+dy,k=tileKey(x,y);
  if(inside(x,y)&&!walls.has(k)&&!seen.has(k)){seen.add(k);queue.push({x,y})}
 }
 return seen.size===(W-2)*(H-2)-walls.size;
}
export function galleryWalls(session,level,room){
 // Keep existing save objects, all exits, and two crossing paths free.
 const occupied=new Set([...room.nodes,...room.guards].map(p=>tileKey(p.x,p.y)));
 const rand=rng((session.seed||0)^Math.imul(level,0x7f4a7c15)),walls=new Set();
 const candidates=[];
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
  if(x>=8&&x<=10||y===5||y===10||y>=12&&x>=7&&x<=11||occupied.has(tileKey(x,y)))continue;
  const rim=x<=2||x>=W-3||y<=2||y>=H-3;
  const pillars=(x===5||x===13)&&(y===3||y===4||y===7||y===8);
  if(rim&&rand()<.52||pillars&&rand()<.85||rand()<.035)candidates.push({x,y});
 }
 for(const {x,y} of candidates){
  const k=tileKey(x,y);walls.add(k);if(!clearConnected(walls))walls.delete(k);
 }
 return [...walls];
}
export function makeMineMap(session,level){
 const state=mineState(session);if(level>state.unlocked)throw Error('Esta galeria ainda está fechada.');
 const room=roomState(session,level),m=new TileMap();
 // Persist geometry independently from nodes that players remove later.
 room.walls??=galleryWalls(session,level,room);
 const walls=new Set(room.walls),palette=palettes[Math.min(3,Math.floor((level-1)/2))];
 Object.assign(m,{path:minePath(level),label:'Galeria '+level+' / '+LAST_GALLERY+' · '+palette.name,w:W,h:H,tw:16,th:16,layers:[],sets:[],warps:[],properties:{},terrain:[],structures:[],furniture:[],decorated:true,expedition:room,level,walls,palette});
 m.entry={x:9,y:12};m.exit={x:9,y:13};m.next={x:9,y:1};
 m.rock=(x,y)=>!inside(x,y)||walls.has(tileKey(x,y));
 m.blocked=(px,py)=>{const x=Math.floor(px/16),y=Math.floor(py/16);return m.rock(x,y)||room.nodes.some(n=>same(n,x,y))||room.guards.some(g=>same(g,x,y))};
 m.draw=(ctx,cam,front,time)=>{if(front)return;drawMine(ctx,m,cam,time)};
 return m;
}
export function drawMine(ctx,map,cam,time=0){
 const room=map.expedition,p=map.palette,hash=(x,y)=>((Math.imul(x+1,73856093)^Math.imul(y+1,19349663)^Math.imul(map.level,83492791))>>>0);
 const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(Math.round(x-cam.x),Math.round(y-cam.y),w,h)};
 const xmin=Math.max(0,Math.floor(cam.x/16)-1),xmax=Math.min(map.w,Math.ceil((cam.x+(cam.w??map.w*16))/16)+1),ymin=Math.max(0,Math.floor(cam.y/16)-1),ymax=Math.min(map.h,Math.ceil((cam.y+(cam.h??map.h*16))/16)+1);
 for(let y=ymin;y<ymax;y++)for(let x=xmin;x<xmax;x++){
  const n=hash(x,y),wall=map.rock(x,y),px=x*16,py=y*16;
  rect(wall?p.shade:p.floor[n%3],px,py,16,16);
  if(wall){
   // Rough overhanging stone ledge; the exposed side is darker than its top.
   rect(p.wall,px+1,py+1,14,12);rect(p.edge,px+2,py+1,11,2);
   rect(p.grain,px+2+(n%5),py+4,5,2);rect(p.shade,px+1,py+12,14,3);
   if(!map.rock(x,y+1)){rect(p.shade,px,py+13,16,3);rect(p.wall,px+3,py+12,5,2)}
   if(!map.rock(x+1,y))rect(p.edge,px+13,py+3,2,6);
  }else{
   rect(p.grain,px+2+n%10,py+3+(n>>>8)%9,2,1);
   if(n%5===0){rect(p.shade,px+4,py+11,3,2);rect(p.edge,px+5,py+10,2,1)}
   if(map.rock(x,y-1))rect(p.shade,px,py,16,2);
   if(map.rock(x-1,y))rect(p.shade,px,py,2,16);
   if(n%23===0){rect(p.edge,px+5,py+7,7,2);rect(p.light,px+7,py+5,3,3)}
  }
 }
 const hatch=(point,open,up)=>{const x=point.x*16,y=point.y*16;rect(p.shade,x+1,y+1,14,14);rect(open?p.light:'#a45c62',x+2,y+1,12,2);for(let i=0;i<4;i++)rect(open?p.edge:p.wall,x+3,y+5+i*2,10,1);rect(open?'#a4dbb5':'#ae5e6d',x+5,y+(up?2:12),6,2)};
 hatch(map.exit,true,true);hatch(map.next,mineGoal(room),false);
 for(const n of room.nodes){
  const x=n.x*16,y=n.y*16,color=mineItems.find(i=>i.id===n.kind)?.color||p.light;
  rect(p.shade,x+1,y+12,14,3);rect(p.wall,x+2,y+8,12,5);rect(p.grain,x+3,y+5,10,6);rect(p.edge,x+4,y+3,8,3);
  rect(color,x+5,y+2,4,6);rect(color,x+9,y+5,3,4);rect('#eae3ca',x+6,y+3,1,2);
  if(n.hp===1){rect(p.shade,x+9,y+10,1,3);rect(p.shade,x+8,y+9,2,1)}
 }
 for(const g of room.guards){
  const x=g.x*16,y=g.y*16,bob=Math.round(Math.sin(time/160+g.id)*1.5),type=(g.id+map.level-1)%3,body=['#7bb4b2','#c29b64','#9d8cc9'][type],highlight=['#d3eede','#fae2b3','#e4cdf8'][type];
  rect(p.shade,x+1,y+12,14,3);
  if(type===0){rect(body,x+3,y+5+bob,10,7);rect(highlight,x+6,y+3+bob,4,3);rect(body,x+1,y+8+bob,3,2);rect(body,x+12,y+8+bob,3,2)}
  if(type===1){rect(body,x+4,y+5+bob,8,7);rect(body,x+1,y+8+bob,3,4);rect(body,x+12,y+8+bob,3,4);rect(highlight,x+5,y+3+bob,6,2)}
  if(type===2){rect(body,x+5,y+4+bob,6,8);rect(body,x+3,y+6+bob,10,4);rect(highlight,x+6,y+2+bob,4,3)}
  rect('#252536',x+5,y+7+bob,2,2);rect('#252536',x+9,y+7+bob,2,2);
  rect('#a5cb9e',x+3,y+14,Math.min(10,g.hp*2),1)
 }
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
  if(dist===1){session.energy=Math.max(0,(session.energy??270)-3);continue}
  if(dist>6||dist<2)continue;
  const step=guardStep(map,g,x,y);
  if(step&&!(Math.abs(player.x-(step.x*16+8))<12&&Math.abs(player.y-(step.y*16+8))<9)){g.x=step.x;g.y=step.y}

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
