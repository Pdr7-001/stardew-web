// Generic adapter for player-provided station maps. No built-in map geometry,
// tilesheet indices, copyrighted artwork, or hard-coded placement coordinates.
import {TileMap} from './map.js';
import {destinationPath} from './world.js';
import {safeReturnLanding,clearLandingTile,landingFootprint} from './landing.js';
import {LOBBY_PATH} from './mine-lobby.js';
import {mineEntranceName,mineState} from './expedition.js';

const point=(map,p)=>({x:Math.floor(p.x/map.tw),y:Math.floor(p.y/map.th)});
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const prop=(props,name)=>Object.entries(props||{}).find(([k])=>k.toLowerCase()===name.toLowerCase())?.[1];
function coordinates(value,map){
 const parts=String(value??'').trim().split(/[ ,]+/);
 if(parts.length!==2||!parts.every(x=>/^\d+$/.test(x)))return null;
 const [x,y]=parts.map(Number);return x<map.w&&y<map.h?{x,y}:null;
}
export function lobbySource(assets,session,locations,requestedName){
 const state=mineState(session);
 if(requestedName){
  const p=destinationPath(assets,requestedName,locations);
  if(p)return p;
 }
 if(state.lobbySource&&assets.has(state.lobbySource))return state.lobbySource;
 // Existing saves predate source tracking; discover a matching imported map.
 return (assets.maps?.()||[]).find(p=>mineEntranceName(p))||null;
}
function actionRole(value){
 const first=String(value??'').trim().split(/\s+/)[0];
 if(/^(ExpeditionDescent|Descend|LadderDown|Mine|MineLadder)$/i.test(first))return 'stairs';
 if(/^(ExpeditionCart|MineCart|MineElevator|Elevator|RailCart)$/i.test(first))return 'cart';
 if(/^(ExpeditionExit|SurfaceExit)$/i.test(first))return 'exit';
 return null;
}
function actionPoints(map,assets,locations,surfacePath){
 const roles={stairs:[],cart:[],exit:[]};
 const add=(role,x,y)=>{if(role&&Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<map.w&&y<map.h&&!roles[role].some(p=>p.x===x&&p.y===y))roles[role].push({x,y})};
 for(const [role,key] of [['stairs','ExpeditionDescent'],['cart','ExpeditionCart'],['exit','ExpeditionExit']]){
  const p=coordinates(prop(map.properties,key),map);if(p)add(role,p.x,p.y);
 }
 for(const w of map.warps||[]){
  const target=destinationPath(assets,w.name,locations);
  if(surfacePath&&target===surfacePath)add('exit',w.x,w.y);
 }
 for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
  for(const l of map.layers||[]){
   const p=map.tileProperties(l,x,y);
   add(actionRole(prop(p,'Action')),x,y);
   add(actionRole(prop(p,'TouchAction')),x,y);
  }
  const door=map.doorAt(x,y);
  if(door&&surfacePath&&destinationPath(assets,door.name,locations)===surfacePath)add('exit',x,y);
 }
 return roles;
}
function component(map,start){
 const queue=[start],seen=new Set([start.x+':'+start.y]);
 for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
  const x=queue[i].x+dx,y=queue[i].y+dy,k=x+':'+y;
  if(!seen.has(k)&&landingFootprint(map,(x+.5)*map.tw,(y+.5)*map.th)){seen.add(k);queue.push({x,y})}
 }
 return queue;
}
export function adaptImportedLobby(raw,{assets,locations={},session,arrival}={}){
 const state=mineState(session);
 const m=Object.assign(new TileMap(),raw,{path:LOBBY_PATH,sourcePath:raw.path,mineLobby:true,importedLobby:true,decorated:true,label:'Estação subterrânea'});
 const roles=actionPoints(m,assets,locations,state.returnPoint?.path);
 const preferred=arrival||state.lobbyArrival||coordinates(prop(m.properties,'EntryLocation'),m)||roles.exit[0]||{};
 const entry=point(m,safeReturnLanding(m,preferred));
 const walkable=component(m,entry);
 const walkableKeys=new Set(walkable.map(p=>p.x+':'+p.y));
 const reachable=p=>[[0,0],[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>walkableKeys.has((p.x+dx)+':'+(p.y+dy)));
 const sort=(list,ref)=>list.filter(reachable).sort((a,b)=>distance(a,ref)-distance(b,ref));
 const exit=sort(roles.exit,entry)[0]||entry;
 // Add only a neutral interaction marker if a locally supplied map lacks role metadata.
 const options=walkable.filter(p=>clearLandingTile(m,p.x,p.y)&&distance(p,exit)>2).sort((a,b)=>distance(b,exit)-distance(a,exit));
 const stairs=sort(roles.stairs,entry)[0]||options[0];
 if(!stairs)throw Error('Mapa local sem espaço acessível para uma escada.');
 const cart=sort(roles.cart,entry)[0]||options.find(p=>distance(p,stairs)>2);
 const fromGallery=walkable.filter(p=>clearLandingTile(m,p.x,p.y)&&distance(p,exit)>1).sort((a,b)=>Math.abs(distance(a,stairs)-2)-Math.abs(distance(b,stairs)-2))[0]||entry;
 Object.assign(m,{entry,exit,stairs,cart,fromGallery,interactionPoints:{surface:[exit],descend:[stairs],cart:cart?[cart]:[]}});
 const fallback=[...(!roles.exit.some(p=>distance(p,exit)===0)?[{point:exit,label:'SAÍDA'}]:[]),...(!roles.stairs.some(p=>distance(p,stairs)===0)?[{point:stairs,label:'ESCADA'}]:[]),...(cart&&!roles.cart.some(p=>distance(p,cart)===0)?[{point:cart,label:'CARRINHO'}]:[])];
 m.draw=(ctx,cam,front,time)=>{
  raw.draw(ctx,cam,front,time);
  if(!front)return;
  for(const {point:p,label} of fallback){
   const x=p.x*m.tw-cam.x,y=p.y*m.th-cam.y;
   ctx.fillStyle='#493d32';ctx.fillRect(x+2,y+2,m.tw-4,m.th-4);
   ctx.fillStyle='#e2c98d';ctx.fillRect(x+4,y+4,m.tw-8,2);
   ctx.font='7px monospace';ctx.fillText(label+' · E',x,y-2);
  }
 };
 state.lobbySource=raw.path;
 state.lobbyArrival=entry;
 return m;
}
export async function loadImportedLobby(assets,session,locations,load,requestedName,arrival){
 const source=lobbySource(assets,session,locations,requestedName);
 if(!source)return null;
 const raw=await load(source);
 return adaptImportedLobby(raw,{assets,session,locations,arrival});
}
