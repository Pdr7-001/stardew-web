import {terrainFor} from './session.js';
import {crop} from './actors.js';
export async function loadTerrain(assets,session,map){
 const markers=terrainFor(session,map),sprites=[];
 let wild={};if(assets.has('data/wildtrees.json'))try{wild=await assets.json('data/wildtrees.json')}catch(e){console.warn(e)}
 const image=async p=>{const path=assets.texture(p);if(!path)return null;try{return await assets.image(path)}catch{return null}};
 const objects=await image('Maps/springobjects'),features=await image('TileSheets/grass')||await image('TerrainFeatures/grass')||await image('TileSheets/terrainFeatures'),bushes=await image('TileSheets/bushes');
 const trees=new Map();
 for(const t of markers){let img,sx=0,sy=0,w=16,h=16;
 if(t.kind==='tree'){
  const d=wild[t.type],entry=(d?.Textures||[]).find(v=>v.Season===0||String(v.Season).toLowerCase()==='spring')||d?.Textures?.[0];
  const source=entry?.Texture||'TerrainFeatures/tree'+t.type;
  if(!trees.has(source))trees.set(source,await image(source));img=trees.get(source);
  if(t.young){sx=16+16*(t.variant%2);sy=96;w=16;h=32}else{w=48;h=96}
 }else if(t.kind==='object'||t.kind==='clump'){
  img=objects;const id=Number(t.id),cols=Math.floor((img?.width||0)/16);if(!cols)continue;sx=(id%cols)*16;sy=Math.floor(id/cols)*16;if(t.kind==='clump'){w=32;h=32}
 }else if(t.kind==='grass'){img=features;sx=t.variant*16;sy=t.blue?80:0}
 else if(t.kind==='bush'){img=bushes;w=t.size===0?48:t.size===1?32:16;h=32;sx=t.size===0?0:t.size===1?48:80}
 if(!img||sx+w>img.width||sy+h>img.height)continue;
 const x=t.kind==='clump'?t.x*map.tw:(t.x+.5)*map.tw-w/2,y=(t.y+(t.kind==='clump'?2:1))*map.th-h;
 sprites.push({...t,image:img,sx,sy,w,h,drawX:x,drawY:y,sortY:(t.y+(t.kind==='clump'?2:1))*map.th,solid:t.kind!=='grass'});
 }return sprites;
}
export function drawTerrain(ctx,a,cam){crop(ctx,a.image,a.sx,a.sy,a.w,a.h,Math.round(a.drawX-cam.x),Math.round(a.drawY-cam.y))}
