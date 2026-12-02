// Safe return landings for tile-map navigation. No assumptions about imported map indices.
const neighbors=[[0,1],[1,0],[0,-1],[-1,0]];
const key=(x,y)=>x+':'+y;
export function landingFootprint(map,x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y)||!map.blocked)return false;
 return [-4,0,4].every(dx=>[-2,0,2].every(dy=>!map.blocked(x+dx,y+dy)));
}
function tileCenter(map,x,y){return {x:(x+.5)*map.tw,y:(y+.5)*map.th}}
function walkable(map,x,y){
 if(x<0||y<0||x>=map.w||y>=map.h)return false;
 const p=tileCenter(map,x,y);return landingFootprint(map,p.x,p.y);
}
function portal(map,x,y,extra){
 const p=tileCenter(map,x,y);
 return !!(map.warpAt?.(p.x,p.y)||map.doorAt?.(x,y)||map.mineAccess?.x===x&&map.mineAccess?.y===y||extra&&extra.x===x&&extra.y===y);
}
function occluded(map,x,y){
 const p=tileCenter(map,x,y);
 if(map.npcOccluded?.(p.x,p.y)||map.npcOccluded?.(p.x,p.y-map.th))return true;
 return (map.layers||[]).some(l=>l.visible!==false&&/^(front|alwaysfront)/i.test(l.name)&&[y,y-1].some(ty=>map.raw?.(l,x,ty)));
}
export function clearLandingTile(map,x,y,extra=null){
 return walkable(map,x,y)&&!portal(map,x,y,extra)&&!occluded(map,x,y)&&neighbors.some(([dx,dy])=>walkable(map,x+dx,y+dy)&&!portal(map,x+dx,y+dy,extra));
}
// Select a usable point in the same walkable component as the approach tile.
// For a legacy save whose point is inside collision, prefer the nearest viable
// component, never a portal tile or a tile with no safe way to step away.
export function safeReturnLanding(map,reference={},extra=null){
 if(!map.blocked||!Number.isInteger(map.w)||!Number.isInteger(map.h))return map.spawn(reference.x,reference.y);
 const rx=Number.isFinite(reference.x)?reference.x:Math.floor(map.w/2),ry=Number.isFinite(reference.y)?reference.y:Math.floor(map.h/2);
 const sx=Math.max(0,Math.min(map.w-1,Math.floor(rx))),sy=Math.max(0,Math.min(map.h-1,Math.floor(ry)));
 const seeds=walkable(map,sx,sy)?[{x:sx,y:sy}]:[];
 if(!seeds.length){
  let best=Infinity;
  for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
   const d=Math.abs(x-sx)+Math.abs(y-sy);if(d>best||!walkable(map,x,y))continue;
   if(d<best){seeds.length=0;best=d}seeds.push({x,y});
  }
 }
 const seen=new Set(),queue=[];
 for(const p of seeds){queue.push(p);seen.add(key(p.x,p.y))}
 const candidates=[];
 function consider(x,y){
  if(!portal(map,x,y,extra)&&!occluded(map,x,y)){
   const exits=neighbors.filter(([dx,dy])=>walkable(map,x+dx,y+dy)&&!portal(map,x+dx,y+dy,extra)).length;
   if(exits){
    const nearPortal=neighbors.some(([dx,dy])=>portal(map,x+dx,y+dy,extra));
    candidates.push({x,y,score:Math.abs(x-rx)+Math.abs(y-ry)+(nearPortal?8:0)+(exits<2?3:0)});
   }
  }
 }
 for(let i=0;i<queue.length;i++){
  const {x,y}=queue[i];consider(x,y);
  for(const [dx,dy] of neighbors){const nx=x+dx,ny=y+dy,k=key(nx,ny);if(seen.has(k)||!walkable(map,nx,ny)||portal(map,nx,ny,extra))continue;seen.add(k);queue.push({x:nx,y:ny})}
 }
 // Legacy saves may point into a sealed nook; if their component has no
 // valid landing, search other components rather than leaving the player stuck.
 if(!candidates.length)for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++)if(walkable(map,x,y))consider(x,y);
 candidates.sort((a,b)=>a.score-b.score||a.y-b.y||a.x-b.x);
 if(!candidates.length)throw Error('Não há uma saída segura neste mapa.');
 return tileCenter(map,candidates[0].x,candidates[0].y);
}
