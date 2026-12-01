// World navigation is derived from locally imported map properties, not a menu.
export function parseDoorAction(value){
 const t=(String(value??'').trim().match(/"[^"]*"|[^\s]+/g)||[]).map(s=>s.replace(/^"|"$/g,''));
 if(!/^(Warp|LockedDoorWarp|MagicWarp|LoadMap|ObeliskWarp)$/i.test(t[0])||t.length<4)return null;
 if(/^(LoadMap|ObeliskWarp)$/i.test(t[0]))return /^-?\d+$/.test(t[2])&&/^-?\d+$/.test(t[3])?{name:t[1],tx:Number(t[2]),ty:Number(t[3]),locked:false,conditions:[]}:null;
 if(!/^-?\d+$/.test(t[1])||!/^-?\d+$/.test(t[2])||!t[3])return null;
 return {name:t[3],tx:Number(t[1]),ty:Number(t[2]),locked:/^LockedDoorWarp$/i.test(t[0]),conditions:t.slice(4)};
}
export function transitionAt(map,player,attempt){
 if(!attempt)return null;
 const dx=Math.sign(attempt.x-player.x),dy=Math.sign(attempt.y-player.y);
 const probes=[[player.x,player.y],[attempt.x,attempt.y],[attempt.x+dx*5,attempt.y+dy*5]];
 for(const [x,y] of probes){const w=map.warpAt(x,y);if(w)return w}for(const [x,y] of probes.slice(1)){const door=map.doorAt?.(Math.floor(x/map.tw),Math.floor(y/map.th));if(door&&(!door.locked||isResidence(door.name)))return door}
 return null;
}
export function facingTiles(player,map){
 const offsets=[[0,1],[1,0],[-1,0],[0,-1]], [dx,dy]=offsets[player.dir]||offsets[0];
 const tx=Math.floor(player.x/map.tw),ty=Math.floor(player.y/map.th);
 return [[tx+dx,ty+dy],[tx,ty],[tx+dx*2,ty+dy*2]];
}
export function destinationPath(assets,name,locations={}){
 const clean=String(name).trim().replace(/\\/g,'/').replace(/^Maps\//i,'');
 const def=Object.entries(locations||{}).find(([k])=>k.toLowerCase()===clean.toLowerCase())?.[1];
 const candidates=[def?.CreateOnLoad?.MapPath,def?.MapPath,clean,...(({pierre:['SeedShop'],generalstore:['SeedShop'],hospital:['Hospital','Clinic'],clinic:['Hospital'],harvey:['Hospital'],alexhouse:['JoshHouse'],georgehouse:['JoshHouse'],evelynhouse:['JoshHouse'],pennyhouse:['Trailer','Trailer_Big'],pamhouse:['Trailer','Trailer_Big'],trailer:['Trailer_Big'],trailer_big:['Trailer'],sebastianroom:['ScienceHouse'],sandyhouse:['SandyHouse','DesertShop'],desertshop:['SandyHouse'],emilyhouse:['HaleyHouse'],jodihouse:['SamHouse'],robinhouse:['ScienceHouse'],mayorhouse:['ManorHouse'],carpenter:['ScienceHouse'],ranch:['AnimalShop'],blacksmith:['Blacksmith'],fishshop:['FishShop'],saloon:['Saloon'],jojamart:['JojaMart'],museum:['ArchaeologyHouse'],library:['ArchaeologyHouse']})[clean.toLowerCase()]||[]),...(/^(farmhouse|farmhouse0|farmhouse1)$/i.test(clean)?['FarmHouse','FarmHouse1','FarmHouse0']:[]),({farmhouse:'FarmHouse',mine:'Mine',mines:'Mine',skullcave:'SkullCave',islandwest:'Island_W',islandeast:'Island_E',islandnorth:'Island_N',islandsouth:'Island_S',islandsoutheast:'Island_SE',islandfarmhouse:'IslandFarmHouse'})[clean.toLowerCase()]];
 for(const candidate of candidates){if(!candidate||typeof candidate!=='string')continue;const p=assets.mapPath(candidate);if(p)return p}return null;
}
export function chooseFrame(frames,time){
 if(!frames?.length)return null;
 const total=frames.reduce((n,f)=>n+Math.max(1,f.ms),0);let t=((time%total)+total)%total;
 for(const f of frames){const ms=Math.max(1,f.ms);if(t<ms)return f;t-=ms}return frames[0];
}

export function doorInReach(player,map){
 for(const [x,y] of facingTiles(player,map)){const door=map.doorAt(x,y)||map.warpAt((x+.5)*map.tw,(y+.5)*map.th);if(door)return door}
 // Some doors have an interaction tile slightly beside the drawn entrance.
 const tx=Math.floor(player.x/map.tw),ty=Math.floor(player.y/map.th);
 const adjacent=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const d=map.doorAt(tx+dx,ty+dy);if(d)adjacent.push(d)}const candidates=[...(map.structures||[]).map(s=>s.door).filter(Boolean),...(map.derivedDoors||[]),...adjacent].filter(d=>Math.abs(d.x-tx)<=1&&Math.abs(d.y-ty)<=2&&ty>=d.y);
 return candidates.sort((a,b)=>Math.abs(a.x-tx)+Math.abs(a.y-ty)-Math.abs(b.x-tx)-Math.abs(b.y-ty))[0]||null;
}
export const publicHomes=new Set(['joshhouse','haleyhouse','samhouse','trailer','trailer_big','manorhouse','leahhouse','elliotthouse','tent','alexhouse','georgehouse','evelynhouse','pennyhouse','pamhouse','emilyhouse','jodihouse','mayorhouse']);
export function isResidence(name){return publicHomes.has(String(name||'').replace(/^maps[\\/]/i,'').replace(/\.(xnb|tmx|tbin)$/i,'').toLowerCase())}
export function doorAllowed(door,minutes=360,session={}){
 if(!door.locked)return true;
 if(door.entry)return false;if(door.name?.toLowerCase()==='seedshop'&&(session.day||0)%7===3&&!session.seenEvents?.includes('191393'))return false;
 const [open,close,...extra]=door.conditions||[];
 if(isResidence(door.name)&&(extra.length===0||extra.length===2&&Number(extra[1])===0))return true;
 if(!/^\d+$/.test(open||'')||!/^\d+$/.test(close||''))return false;
 if(extra.length>=2&&session.season!=='winter'){const points=Number(extra[1]);if(!Number.isFinite(points)||(session.friendship?.[extra[0].toLowerCase()]||0)<points)return false;}
 const hhmm=Math.floor(minutes/60)*100+minutes%60;
 return hhmm>=Number(open)&&hhmm<Number(close);
}
export function arrivalPoint(map,warp,reverseExit,returnHouse){
 if(returnHouse)return {x:returnHouse.x,y:returnHouse.y+1};
 if(!warp.entry&&Number.isFinite(warp.tx)&&Number.isFinite(warp.ty))return {x:warp.tx,y:warp.ty};
 const value=Object.entries(map.properties||{}).find(([k])=>/^entrylocation$/i.test(k))?.[1];
 const p=String(value??'').trim().split(/[ ,]+/).map(Number);
 if(value!=null&&p.length===2&&p.every(Number.isFinite))return {x:p[0],y:p[1]};
 if(reverseExit)return {x:reverseExit.x,y:reverseExit.y-1};
 // No invented center spawn for farmhouse: use the usual entrance in the small level-zero map.
 if(/\/farmhouse(?:0|1)?\./i.test(map.path))return {x:3,y:10};
 return {x:warp.tx,y:warp.ty};
}

export function interiorDoor(map,x,y,session={}){
 const layer=map.layers.find(l=>/^buildings$/i.test(l.name));if(!layer)return false;
 const action=String(map.tileProperties(layer,x,y).Action||'').split(/\s+/);if(action[0].toLowerCase()!=='door')return false;
 if(action.length>1&&!action.slice(1).some(n=>(session.friendship?.[n.toLowerCase()]||0)>=500))return 'locked';
 map.openDoors??=new Set();map.openDoors.add(x+':'+y);map.openDoors.add(x+':'+(y-1));return true;
}

export const residentialMaps=['JoshHouse','HaleyHouse','SamHouse','Trailer','Trailer_Big','ManorHouse','ScienceHouse','SebastianRoom','LeahHouse','ElliottHouse','Tent','WitchHut','WizardHouse','AnimalShop','SeedShop','Hospital','Blacksmith','FishShop','Saloon','JojaMart','ArchaeologyHouse','CommunityCenter','AdventureGuild'];
export function reverseDoors(outside,inside,assets,locations){const result=[];for(const w of inside.warps||[]){if(destinationPath(assets,w.name,locations)!==outside.path||!Number.isInteger(w.tx)||!Number.isInteger(w.ty)||w.tx<0||w.ty<1||w.tx>=outside.w||w.ty>=outside.h)continue;const x=w.tx,y=w.ty-1;
 let explicit=false;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(outside.doorAt(x+dx,y+dy))explicit=true;if(explicit)continue;
 // Reverse warp points at the outside landing tile; require adjacent building collision.
 if(!outside.blocked((x+.5)*outside.tw,(y+.5)*outside.th)&&!isResidence(inside.path.split('/').pop()))continue;
 const name=inside.path.split('/').pop().replace(/\.[^.]+$/,'');result.push({x,y,name,tx:w.x,ty:w.y-1,locked:!isResidence(name),conditions:isResidence(name)?[]:['900','2000'],inferred:true})}return result}
