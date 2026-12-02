// Original collection, community project and quest systems for the independent engine.
import {facingTiles} from './world.js';
import {binResource} from './item-resources.js';
import {paintItemSprite} from './item-sprites.js';
export const civicItems=[
 {id:'vale:salvage',name:'Material recuperável',description:'Material para o projeto do bairro.',price:4,color:'#9ac5a4',sprite:null}
];
const salvage=civicItems[0].id;
export const communityName=name=>/^(?:maps[\\/])?(?:communitycenter|communityhall)(?:\.(?:xnb|tmx|tbin))?$/i.test(String(name||'').trim());
export const isCommunityMap=map=>communityName(map?.path);
export function civicState(session){
 const s=session.civic??={bins:{},collections:0,donated:0,claimed:{},scenes:{}};
 s.bins??={};s.recovered??={};s.claimed??={};s.scenes??={};
 s.collections=Math.max(0,Number(s.collections)||0);s.donated=Math.max(0,Math.min(3,Number(s.donated)||0));
 return s;
}
const keyDate=s=>[s.year,s.season,s.day].join(':');
const actionNames=p=>Object.entries(p||{}).filter(([key])=>/^(action|touchaction)$/i.test(key)).map(([,value])=>value);
const binAction=v=>/^(garbage(?:can)?|trash(?:can)?|recycle(?:bin)?|salvagebin)(?:\s|$)/i.test(String(v).trim());
const boardAction=v=>/^(communityboard|donationstation|civicboard)(?:\s|$)/i.test(String(v).trim());
const coordKey=(p)=>p.x+':'+p.y;
function reachableTiles(map){
 const free=(x,y)=>x>=0&&y>=0&&x<map.w&&y<map.h&&!map.blocked((x+.5)*map.tw,(y+.5)*map.th);
 const seen=new Set();let best=[];
 for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
  const k=x+':'+y;if(seen.has(k)||!free(x,y))continue;
  const group=[{x,y}];seen.add(k);
  for(let i=0;i<group.length;i++)for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
   const px=group[i].x+dx,py=group[i].y+dy,k=px+':'+py;
   if(!seen.has(k)&&free(px,py)){seen.add(k);group.push({x:px,y:py})}
  }
  if(group.length>best.length)best=group;
 }
 return best;
}
export function attachCivicObjects(map,{demo=false,hasHall=true}={}){
 if(map.expedition||map.civicObjects)return;
 const objects=new Map();
 for(const layer of map.layers||[])for(let y=0;y<layer.h;y++)for(let x=0;x<layer.w;x++){
  const action=actionNames(map.tileProperties(layer,x,y)).find(v=>binAction(v)||boardAction(v));
  if(!binAction(action)&&!boardAction(action))continue;
  const key=x+':'+y,kind=binAction(action)?'bin':'board';
  const raw=String(action).trim().split(/\s+/).slice(1).join(' ');
  const identity=kind==='bin'&&raw?'bin:'+raw.toLowerCase():key;
  objects.set(key,{x,y,kind,key:map.path+':'+identity,synthetic:false});
 }
 const town=/\/town\.(xnb|tmx|tbin)$/i.test(map.path),hall=isCommunityMap(map),sample=demo&&/\/meadow\./i.test(map.path),sampleHall=demo&&/\/grove\./i.test(map.path);
 const wantBin=(town||sample)&&![...objects.values()].some(x=>x.kind==='bin');
 const wantBoard=(hall||sampleHall||town&&!hasHall)&&![...objects.values()].some(x=>x.kind==='board');
 if(wantBin||wantBoard){
  const tiles=reachableTiles(map).filter(({x,y})=>x>0&&y>0&&x<map.w-1&&y<map.h-1&&!map.warpAt((x+.5)*map.tw,(y+.5)*map.th)&&!map.doorAt(x,y)&&!objects.has(x+':'+y));
  const central=(a,b)=>Math.abs(a.x-map.w/2)+Math.abs(a.y-map.h/2)-Math.abs(b.x-map.w/2)-Math.abs(b.y-map.h/2);
  tiles.sort(central);
  const add=(p,kind)=>{if(p)objects.set(coordKey(p),{...p,kind,key:map.path+':'+coordKey(p),synthetic:true})};
  if(wantBoard)add(tiles.shift(),'board');
  if(wantBin){const picked=[];for(const p of tiles){if(picked.every(a=>Math.abs(a.x-p.x)+Math.abs(a.y-p.y)>=4)){picked.push(p);add(p,'bin');if(picked.length===3)break}}}
 }
 map.civicObjects=[...objects.values()];
}
export function civicTarget(player,map){
 const [ahead,here]=facingTiles(player,map);
 const objects=map.civicObjects||[];
 const find=([x,y])=>objects.find(p=>p.x===x&&p.y===y);
 return find(ahead)||find(here)||null;
}
export function collectBin(session,inventory,bin){
 const state=civicState(session),date=keyDate(session);
 if(state.bins[bin.key]===date)return {ok:false,message:'Este recipiente já foi verificado hoje.'};
 const item=binResource(inventory,session,bin.key);
 if(!item)return {ok:false,message:'Nenhum material disponível no catálogo.'};
 if(!inventory.add(item.id,1))return {ok:false,message:'Inventário cheio. Tente depois de liberar um espaço.'};
 state.bins[bin.key]=date;state.collections++;
 if(item.id!==salvage)state.recovered[item.id]=(state.recovered[item.id]||0)+1;
 inventory.prepareSprite?.(item);
 return {ok:true,itemId:item.id,message:item.name+' encontrado!'};
}
export function makeSearch(map,target,start){
 return {mapPath:map.path,target,start,hit:false};
}
export function tickSearch(action,time,impact){
 if(!action)return null;
 const elapsed=Math.max(0,time-action.start);
 if(!action.hit&&elapsed>=280){action.hit=true;action.result=impact(action)}
 return elapsed>=660?null:action;
}
export function searchMotion(action,t){
 if(!action)return 0;const u=Math.max(0,Math.min(1,(t-action.start)/660));
 return Math.sin(u*Math.PI);
}
export function donateMaterial(session,inventory){
 const state=civicState(session);
 if(state.donated>=3)return {ok:false,message:'Projeto concluído.'};
 const i=inventory.slots.findIndex(s=>s&&s.count>0&&(s.id===salvage||state.recovered[s.id]>0));
 if(i<0)return {ok:false,message:'Você precisa de material recuperável.'};
 const id=inventory.slots[i].id;if(id!==salvage)state.recovered[id]--;
 if(--inventory.slots[i].count===0)inventory.slots[i]=null;
 state.donated++;
 return {ok:true,complete:state.donated===3,message:state.donated===3?'Projeto concluído!':'Material entregue.'};
}
const quests=[
 {id:'recovery',title:'Segunda chance',description:'Recupere material de três recipientes.',goal:3,reward:45,progress:s=>civicState(s).collections},
 {id:'neighborhood',title:'Um bairro melhor',description:'Entregue três materiais no mural comunitário.',goal:3,reward:100,progress:s=>civicState(s).donated},
 {id:'explorer',title:'Exploração responsável',description:'Libere uma galeria da expedição subterrânea.',goal:1,reward:80,progress:s=>Object.values(s.expedition?.rooms||{}).filter(r=>r.cleared).length}
];
export function questLog(session){
 const state=civicState(session);
 return quests.map(q=>({...q,current:Math.min(q.goal,q.progress(session)),claimed:!!state.claimed[q.id]}));
}
export function claimQuest(session,id){
 const q=questLog(session).find(q=>q.id===id);
 if(!q||q.claimed||q.current<q.goal)return false;
 civicState(session).claimed[id]=true;session.money=(Number(session.money)||0)+q.reward;return true;
}
export function civicScene(session,map){
 const state=civicState(session),board=map.civicObjects?.find(o=>o.kind==='board');
 if(!board)return null;
 const focus={x:(board.x+.5)*map.tw,y:(board.y+.5)*map.th};
 if(!state.scenes.welcome)return {id:'welcome',focus,pages:['Um pequeno mural ocupa este canto. A comunidade está começando um projeto de reaproveitamento.','Entregue três materiais recuperáveis. Você encontra materiais nos recipientes marcados pela vila.']};
 if(state.donated>=3&&!state.scenes.finished)return {id:'finished',focus,pages:['O mural ganhou cores novas. O projeto de reaproveitamento está concluído!','Sua contribuição está registrada. Abra o diário de objetivos para receber a recompensa.']};
 return null;
}
export function drawCivic(ctx,map,session,cam,time,action,inventory){
 const state=civicState(session);
 for(const o of map.civicObjects||[]){
  const x=o.x*map.tw-cam.x,y=o.y*map.th-cam.y;
  if(x<-28||y<-28||x>cam.w+28||y>cam.h+28)continue;
  const active=action?.mapPath===map.path&&action.target.key===o.key, lift=active?Math.round(searchMotion(action,time)*7):0;
  if(o.kind==='bin'){
   // Distinct original recycling indicator, without copying any imported sprite.
   if(o.synthetic){ctx.fillStyle='#34454b';ctx.fillRect(x+3,y+5,10,11);ctx.fillStyle='#629a88';ctx.fillRect(x+4,y+6,8,8)}
   if(o.synthetic||active){ctx.fillStyle='#273f40';ctx.fillRect(x+2,y+4-lift,12,3);ctx.fillStyle='#a7d9b2';ctx.fillRect(x+5,y+3-lift,6,1)}
   ctx.fillStyle=state.bins[o.key]===keyDate(session)?'#7f8888':'#c2edb5';ctx.fillRect(x+7,y-3-lift,3,3);
   if(active&&action.hit&&action.result?.ok&&!paintItemSprite(ctx,inventory?.sprites?.get(action.result.itemId),x,y-18-lift,16)){ctx.fillStyle='#d9f6b9';ctx.fillRect(x+5,y-8-lift,2,2);ctx.fillRect(x+10,y-6-lift,2,2)}
  }else{
   ctx.fillStyle='#624e49';ctx.fillRect(x+1,y+2,14,13);ctx.fillStyle='#f7e3b7';ctx.fillRect(x+3,y+3,10,9);
   ctx.fillStyle=state.donated===3?'#489c78':'#a18067';for(let i=0;i<3;i++)ctx.fillRect(x+4+i*3,y+6,2,i<state.donated?5:2);
   ctx.fillStyle='#f7e3b7';ctx.font='8px sans-serif';ctx.fillText('MURAL',x-4,y-2);
  }
 }
}
