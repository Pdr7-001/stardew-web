// World navigation is derived from locally imported map properties, not a menu.
export function parseDoorAction(value){
 const t=String(value??'').trim().split(/\s+/);
 if(!/^(Warp|LockedDoorWarp|MagicWarp)$/i.test(t[0])||t.length<4)return null;
 if(!/^-?\d+$/.test(t[1])||!/^-?\d+$/.test(t[2])||!t[3])return null;
 return {name:t[3],tx:Number(t[1]),ty:Number(t[2]),locked:/^LockedDoorWarp$/i.test(t[0]),conditions:t.slice(4)};
}
export function transitionAt(map,player,attempt){
 if(!attempt)return null;
 const dx=Math.sign(attempt.x-player.x),dy=Math.sign(attempt.y-player.y);
 const probes=[[player.x,player.y],[attempt.x,attempt.y],[attempt.x+dx*4,attempt.y+dy*4]];
 for(const [x,y] of probes){const w=map.warpAt(x,y);if(w)return w}
 return null;
}
export function facingTiles(player,map){
 const offsets=[[0,1],[1,0],[-1,0],[0,-1]], [dx,dy]=offsets[player.dir]||offsets[0];
 const tx=Math.floor(player.x/map.tw),ty=Math.floor(player.y/map.th);
 return [[tx+dx,ty+dy],[tx,ty],[tx+dx*2,ty+dy*2]];
}
export function destinationPath(assets,name,locations={}){
 const clean=String(name).replace(/\\/g,'/').replace(/^Maps\//i,'');
 const def=Object.entries(locations||{}).find(([k])=>k.toLowerCase()===clean.toLowerCase())?.[1];
 const candidates=[def?.CreateOnLoad?.MapPath,def?.MapPath,clean,({farmhouse:'FarmHouse',mine:'Mine',mines:'Mine',skullcave:'SkullCave',islandwest:'Island_W',islandeast:'Island_E',islandnorth:'Island_N',islandsouth:'Island_S',islandsoutheast:'Island_SE',islandfarmhouse:'IslandFarmHouse'})[clean.toLowerCase()]];
 for(const candidate of candidates){if(!candidate||typeof candidate!=='string')continue;const p=assets.mapPath(candidate);if(p)return p}return null;
}
export function chooseFrame(frames,time){
 if(!frames?.length)return null;
 const total=frames.reduce((n,f)=>n+Math.max(1,f.ms),0);let t=((time%total)+total)%total;
 for(const f of frames){const ms=Math.max(1,f.ms);if(t<ms)return f;t-=ms}return frames[0];
}
