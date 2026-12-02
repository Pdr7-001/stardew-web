import {reserved} from './farm.js';
// Independent save initialization from the imported map's marker layer.
export const farmTypes=[['Farm','Padrão'],['Farm_Fishing','Ribeirinha'],['Farm_Foraging','Floresta'],['Farm_Mining','Colinas'],['Farm_Combat','Selvagem'],['Farm_FourCorners','Quatro cantos'],['Farm_Beach','Praia'],['Farm_Meadowlands','Prados']];
export function newSession(profile={},seed=Date.now()>>>0){
 return {schema:2,profile:{name:String(profile.name||'Fazendeiro').trim().slice(0,24)||'Fazendeiro',farm:String(profile.farm||'Vale').trim().slice(0,24)||'Vale',favorite:String(profile.favorite||'').slice(0,40),layout:profile.layout||'Farm',gender:profile.gender==='female'?'female':'male',hair:Math.max(0,Math.min(15,Number(profile.hair)||0)),shirt:Math.max(0,Math.min(15,Number(profile.shirt)||0))},seed,day:1,season:'spring',year:1,minutes:360,money:500,introSeen:false,prologueSeen:false,chests:{},seenEvents:[],met:{},terrain:{},starterGift:false,plots:{},energy:270,health:100,water:40};
}
export function restoreSession(s){return s?.schema===2?{...s,met:s.met||{},terrain:s.terrain||{},seenEvents:s.seenEvents||[]}:newSession()}
export function markerKind(index,props={}){
 if(index>=9&&index<=12)return {kind:'tree',type:['1','2','3','6'][index-9]};
 if(index>=13&&index<=15)return {kind:'object',id:String(674+index-13)};
 if(index===16||index===17)return {kind:'object',id:'343'};
 if(index===18)return {kind:'object',id:'294'};
 if(index===19)return {kind:'clump',id:602};
 if(index===20)return {kind:'clump',id:672};
 if(index===21)return {kind:'clump',id:600};
 if(index===22||index===36)return {kind:'grass',blue:index===36};
 if(index===23)return {kind:'tree',type:'1',young:true};
 if(index>=24&&index<=26)return {kind:'bush',size:index-24};
 if(index===31||index===32)return {kind:'tree',type:index===31?'9':'8'};
 if(index===34){const [kind,id,stage]=String(props.SpawnTree||'').split(/\s+/);if(kind==='wild'&&id)return {kind:'tree',type:id,young:Number(stage)<5}}
 return null;
}
function indexForRandom(g,set,marker){return g-set.first===23&&marker.young}
export function generateTerrain(map,seed){
 let n=seed>>>0;const rand=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
 const layer=map.layers.find(l=>l.name.toLowerCase()==='paths'),out=[];if(!layer)return out;
 for(let y=0;y<layer.h;y++)for(let x=0;x<layer.w;x++){
 const g=map.raw(layer,x,y)&0x0fffffff;if(!g)continue;const set=map.set(g);if(!set)continue;
 if((set.id||set.source)&&!/(^|[\\/])paths?(?:\.[^.]+)?$/i.test(set.source||set.id)&&!/^paths?$/i.test(set.id||''))continue;const marker=markerKind(g-set.first,map.tileProperties(layer,x,y));if(!marker)continue;
 if(reserved(map,x,y)||map.blocked((x+.5)*map.tw,(y+.5)*map.th)||map.warpAt((x+.5)*map.tw,(y+.5)*map.th))continue;
 if(indexForRandom(g,set,marker))marker.type=String(1+Math.floor(rand()*3));
 if(marker.kind==='clump'&&[ [1,0],[0,1],[1,1] ].some(([dx,dy])=>reserved(map,x+dx,y+dy)||map.blocked((x+dx+.5)*map.tw,(y+dy+.5)*map.th)))continue;out.push({...marker,x,y,variant:Math.floor(rand()*3)});
 }return out;
}
export function terrainFor(session,map){if(!Object.hasOwn(session.terrain,map.path))session.terrain[map.path]=generateTerrain(map,session.seed);const terrain=session.terrain[map.path];for(let i=terrain.length-1;i>=0;i--){const t=terrain[i],span=t.kind==='clump'?2:1;let conflict=false;for(let dy=0;dy<span;dy++)for(let dx=0;dx<span;dx++)if(reserved(map,t.x+dx,t.y+dy))conflict=true;if(conflict)terrain.splice(i,1)}return terrain}
export function dialogueKey(data,name,session){
 const s=session||newSession(),met=Boolean(s.met?.[name.toLowerCase()]),weekday=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][(s.day-1)%7];
 const season=s.season||'spring',hearts=Math.min(14,Math.max(0,Math.floor((s.friendship?.[name.toLowerCase()]||0)/250))),levels=Array.from({length:hearts},(_,i)=>hearts-i);const candidates=[...(!met?['Introduction']:[]),season+'_'+s.day,String(s.day),...levels.flatMap(h=>[season+'_'+weekday+h,season+'_'+weekday+'_'+h,weekday+h,weekday+'_'+h]),season+'_'+weekday,weekday,season,'spring_'+weekday,'Default'];
 return candidates.find(k=>typeof data?.[k]==='string'&&data[k].trim())||null;
}
export function advanceClock(s,minutes){s.minutes=Math.min(1560,s.minutes+minutes)}
export function newDay(s){s.day++;if(s.day>28){s.day=1;const seasons=['spring','summer','fall','winter'],i=seasons.indexOf(s.season);s.season=seasons[(i+1)%4];if(i===3)s.year++}s.minutes=360;s.energy=270;s.health=100}
