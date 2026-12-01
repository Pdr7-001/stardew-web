// Route only through connections present in imported maps. No synthetic street destinations.
import {destinationPath} from './world.js';
export class NPCNetwork {
 constructor(){this.links=new Map();this.routes=new Map()}
 add(from,to,exit,entry){if(!from||!to||from===to)return;const list=this.links.get(from)||[];if(list.some(e=>e.to===to))return;list.push({from,to,exit,entry});this.links.set(from,list);this.routes.clear()}
 addMap(map,resolve){for(const w of map.warps||[]){const dest=resolve(w.name);if(!dest)continue;const exit={x:w.x,y:w.y},entry={x:w.tx,y:w.ty};this.add(map.path,dest,exit,entry);this.add(dest,map.path,entry,exit)}}
 route(from,to){if(!from||!to||from===to)return [];const key=from+'>'+to;if(this.routes.has(key))return this.routes.get(key);const seen=new Set([from]),queue=[{path:from,route:[]}];for(let i=0;i<queue.length;i++){const a=queue[i];for(const e of this.links.get(a.path)||[]){if(seen.has(e.to))continue;const route=[...a.route,e];if(e.to===to){this.routes.set(key,route);return route}seen.add(e.to);queue.push({path:e.to,route})}}this.routes.set(key,[]);return []}
}
export async function buildNPCNetwork(assets,locations,schedules,metadata){const net=new NPCNetwork(),names=new Set(['Town','BusStop','Forest','Mountain','Beach','Backwoods','Farm','Railroad','Desert','Tunnel']);for(const n of schedules)for(const p of n.points)if(p.location)names.add(p.location);const resolve=n=>destinationPath(assets,n,locations),paths=[...new Set([...names].map(resolve).filter(Boolean))];for(const path of paths){try{const map=await metadata(path);if(map)net.addMap(map,resolve)}catch(e){console.warn('NPC map graph:',path,e.message)}}return net}
export function transitLegs(edges){if(!edges.length)return [];return [{path:edges[0].from,entry:null,exit:edges[0].exit},...edges.map((e,i)=>({path:e.to,entry:e.entry,exit:edges[i+1]?.exit||null}))]}
export function transitAt(edges,progress){const legs=transitLegs(edges);if(!legs.length)return null;const index=Math.min(legs.length-1,Math.floor(Math.max(0,Math.min(.999999,progress))*legs.length));return {...legs[index],index,count:legs.length}}
