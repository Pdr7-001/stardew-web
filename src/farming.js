import {isFarmMap} from './farm.js';import {crop} from './actors.js';
export const starterTools=[{id:'T:Axe',name:'Machado',sprite:215},{id:'T:Hoe',name:'Enxada',sprite:47},{id:'T:WateringCan',name:'Regador',sprite:296},{id:'T:Pickaxe',name:'Picareta',sprite:131},{id:'T:Scythe',name:'Foice',sprite:47,texture:'TileSheets/weapons'}].map(t=>({...t,tool:true,texture:t.texture||'TileSheets/tools'}));
// Normalize imported data at the boundary so planting and daily growth use the same keys.
const seasonNames=['spring','summer','fall','winter'];
export const cropKey=id=>String(id??'').trim().replace(/^\(O\)/i,'');
function seasonName(value){
 const v=String(value??'').trim().toLowerCase().replace(/^season[.:]/,'');
 return /^\d+$/.test(v)?seasonNames[Number(v)]:v==='autumn'?'fall':seasonNames.includes(v)?v:undefined;
}
function seasonList(values){
 if(values==null)return [];
 const list=Array.isArray(values)?values:String(values).trim().split(/\s+/).filter(Boolean);
 const result=list.map(seasonName);
 return result.every(Boolean)?[...new Set(result)]:null;
}
function phases(value){
 const source=Array.isArray(value)?value:typeof value==='string'?value.trim().split(/\s+/).filter(Boolean):[];
 const days=source.map(Number);
 return days.length&&days.every(n=>Number.isSafeInteger(n)&&n>=0)&&days.some(n=>n>0)?days:null;
}
function definition(id,days,harvest,sprite,seasons,regrow,texture,needsWatering=true){
 const d=phases(days),h=cropKey(harvest),ss=seasonList(seasons),key=cropKey(id),n=Number(regrow),i=Number(sprite);
 if(!key||!d||!h||!ss)return null;
 return {id:key,days:d,harvest:h,sprite:sprite!=null&&Number.isInteger(i)&&i>=0?i:null,seasons:ss,regrow:Number.isInteger(n)?n:-1,texture:typeof texture==='string'&&texture.trim()?texture.trim():'TileSheets/crops',needsWatering:needsWatering!==false};
}
export function seedDefinition(id,raw){
 if(typeof raw==='string'){
  const a=raw.split('/');
  if(a.length>=4)return definition(id,a[0],a[3],a[2],a[1],a[4],null);
 }
 if(raw&&typeof raw==='object')return definition(id,raw.DaysInPhase??raw.Phases,raw.HarvestItemId,raw.SpriteIndex??raw.RowInSpriteSheet,raw.Seasons,raw.RegrowDays,raw.Texture,raw.NeedsWatering);
 return null;
}
export async function loadCrops(assets){
 const out=new Map(),path='data/crops.json';
 if(!assets.has(path)){out.loadError='Catálogo de cultivo ausente na importação.';return out}
 try{
  const data=await assets.json(path);
  let skipped=0;
  for(const [id,v] of Object.entries(data)){const d=seedDefinition(id,v);if(d)out.set(d.id,d);else skipped++}
  if(!out.size)out.loadError='Nenhuma definição de cultivo reconhecida.';
  if(skipped||out.loadError)console.warn('Catálogo de cultivo:',out.size,'válidas,',skipped,'ignoradas.',out.loadError||'');
 }catch(e){out.loadError='Falha ao ler catálogo de cultivo: '+e.message;console.warn(e)}
 return out;
}
export function plotState(session,path){session.plots??={};return session.plots[path]??={}}
const sheltered=path=>/\/greenhouse\./i.test(path);
const inSeason=(session,path,d)=>sheltered(path)||!d.seasons.length||d.seasons.includes(seasonName(session.season));
export function growPlots(session,crops){
 for(const [path,plots] of Object.entries(session.plots||{}))for(const p of Object.values(plots)){
  const d=crops.get(cropKey(p.seed));
  if(p.seed&&!d)continue; // Do not erase progress if the data is temporarily unavailable.
  if(d){
   if(!inSeason(session,path,d))p.dead=true;
   if(!p.dead&&(p.watered||d.needsWatering===false)){
    if(p.regrowRemaining>0)p.regrowRemaining--;
    else if(cropStage(p,d)<d.days.length)p.age=(p.age||0)+1;
   }
  }
  p.watered=false;
 }
}
export function cropStage(p,d){let age=Math.max(0,Number(p.age)||0),i=0;while(i<d.days.length&&age>=d.days[i]){age-=d.days[i];i++}return i}
export function readyCrop(p,d){return !!d&&!p.dead&&!(p.regrowRemaining>0)&&cropStage(p,d)===d.days.length}
export function tileTarget(player,map){const [dx,dy]=[[0,1],[1,0],[-1,0],[0,-1]][player.dir]||[0,1];return {x:Math.floor(player.x/map.tw)+dx,y:Math.floor(player.y/map.th)+dy}}
export function tillable(map,x,y){if(!isFarmMap(map.path)&&!/\/greenhouse\./i.test(map.path))return false;if(x<0||y<0||x>=map.w||y>=map.h||map.blocked((x+.5)*map.tw,(y+.5)*map.th))return false;const back=map.layers.find(l=>/^back$/i.test(l.name));const props=back?map.tileProperties(back,x,y):{};return Object.entries(props).some(([k,v])=>k.toLowerCase()==='diggable'&&!['false','f','0','no'].includes(String(v).toLowerCase()))}
export function toolAction({session,map,inventory,crops,x,y}){const stack=inventory.slots[inventory.selected],item=stack&&inventory.items.get(stack.id),plots=plotState(session,map.path),key=x+':'+y,p=plots[key];if(!item)return {ok:false,message:'Selecione uma ferramenta ou semente.'};const cost=n=>{session.energy??=270;if(session.energy<n)return false;session.energy-=n;return true};
 const terrain=(map.terrain||[]).find(t=>x>=t.x&&y>=t.y&&x<t.x+(t.kind==='clump'?2:1)&&y<t.y+(t.kind==='clump'?2:1));const id=String(terrain?.id);
 if(item.tool){let reward=null,needed=1;
 if(stack.id==='T:Axe'&&terrain&&(terrain.kind==='tree'||id==='294'||id==='295')){reward='388';needed=terrain.kind==='tree'&&!terrain.young?10:1}
 if(stack.id==='T:Pickaxe'&&terrain?.kind==='object'&&['343','450','390'].includes(id))reward='390';
 if(stack.id==='T:Scythe'&&terrain&&(terrain.kind==='grass'||terrain.kind==='object'&&['674','675','676'].includes(id)))reward=terrain.kind==='grass'?null:'771';
 if(reward!==null||stack.id==='T:Scythe'&&terrain?.kind==='grass'){if(stack.id!=='T:Scythe'&&!cost(2))return {ok:false,message:'Sem energia.'};session.damage??={};const k=map.path+':'+terrain.x+':'+terrain.y;const hits=(session.damage[k]||0)+1;if(hits<needed){session.damage[k]=hits;return {ok:true,message:''}}if(reward&&inventory.items.has(reward)&&!inventory.add(reward,terrain.kind==='tree'?10:1))return {ok:false,message:'Inventário cheio.'};map.terrain=map.terrain.filter(t=>t!==terrain);const a=session.terrain[map.path]||[];session.terrain[map.path]=a.filter(t=>!(t.x===terrain.x&&t.y===terrain.y));delete session.damage[k];return {ok:true,message:''}}
 if(stack.id==='T:Hoe'){if(p)return {ok:false,message:'O solo já está preparado.'};if(terrain||!tillable(map,x,y))return {ok:false,message:'Este solo não pode ser cultivado.'};if(!cost(2))return {ok:false,message:'Sem energia.'};plots[key]={x,y,age:0,watered:false};return {ok:true,message:''}}
 if(stack.id==='T:WateringCan'){session.water??=40;const back=map.layers.find(l=>/^back$/i.test(l.name)),props=back?map.tileProperties(back,x,y):{};if(Object.keys(props).some(k=>k.toLowerCase()==='water')){session.water=40;return {ok:true,message:'Regador cheio.'}}if(p){if(p.watered)return {ok:false,message:'O solo já está regado.'};if(!session.water)return {ok:false,message:'Regador vazio.'};if(!cost(2))return {ok:false,message:'Sem energia.'};session.water--;p.watered=true;return {ok:true,message:''}}}
 if(stack.id==='T:Pickaxe'&&p&&(!p.seed||p.dead)){delete plots[key];return {ok:true,message:''}}
 return {ok:false,message:''}
 }
 const d=crops.get(cropKey(stack.id));
 if(!d)return {ok:false,message:crops.loadError||(Number(item.category)===-74?'Semente sem definição de cultivo nos dados importados.':'Este item não é uma semente de cultivo reconhecida.')};
 if(!p)return {ok:false,message:'Prepare este solo com a enxada antes de plantar.'};
 if(terrain||map.blocked((x+.5)*map.tw,(y+.5)*map.th))return {ok:false,message:'O local está ocupado.'};
 if(p.seed)return {ok:false,message:'Já existe uma planta neste solo.'};
 if(!inSeason(session,map.path,d))return {ok:false,message:'Esta semente não pode ser plantada nesta estação.'};
 p.seed=d.id;p.age=0;delete p.dead;delete p.regrowRemaining;
 if(--stack.count===0)inventory.slots[inventory.selected]=null;
 return {ok:true,message:''}
}
export function harvestAt(session,map,inventory,crops,x,y){
 const p=plotState(session,map.path)[x+':'+y],d=p&&crops.get(cropKey(p.seed));
 if(!p||!readyCrop(p,d)||!inventory.add(d.harvest,1))return false;
 if(d.regrow>0){p.regrowRemaining=d.regrow}
 else{delete p.seed;delete p.regrowRemaining;delete p.dead;p.age=0}
 return true;
}
export async function farmingTextures(assets,catalog=new Map()){
 const get=async p=>{const q=assets.texture(p);if(q)try{return await assets.image(q)}catch{}return null};
 const result={soil:await get('TerrainFeatures/hoeDirt'),crops:await get('TileSheets/crops'),tools:await get('TileSheets/tools'),weapons:await get('TileSheets/weapons'),byTexture:new Map()};
 const names=new Set([...catalog.values()].map(d=>d.texture).filter(Boolean));
 for(const name of names){
  if(name.replaceAll('\\','/').toLowerCase().replace(/\.(png|xnb)$/,'')==='tilesheets/crops')result.byTexture.set(name,result.crops);
  else result.byTexture.set(name,await get(name));
 }
 return result;
}
function drawGrowthMarker(ctx,x,y,p,stage,stages){
 // Original geometric fallback for missing/unreadable crop art, not a game sprite.
 const size=stage===0?3:Math.min(14,5+Math.floor(9*stage/Math.max(1,stages)));
 ctx.fillStyle=p.dead?'#826f4c':stage===0?'#a5c46a':'#4d943c';
 ctx.fillRect(x+7,y+15-size,2,size);
 if(stage>0){ctx.fillRect(x+4,y+16-size,8,3);ctx.fillRect(x+5,y+13-size,6,3)}
 if(!p.dead&&stage===stages){ctx.fillStyle='#f1cb62';ctx.fillRect(x+5,y+12-size,6,5)}
}
export function drawPlots(ctx,map,session,crops,textures,cam,front){
 if(!session)return;
 for(const p of Object.values(plotState(session,map.path))){
  const x=p.x*map.tw-cam.x,y=p.y*map.th-cam.y;
  if(x<-32||y<-32||x>cam.w+32||y>cam.h+32)continue;
  if(!front){
   const img=textures?.soil;
   if(img&&img.width>=16&&img.height>=16)crop(ctx,img,0,p.watered&&img.height>=32?16:0,16,16,x,y);
   else{ctx.fillStyle=p.watered?'#70411e':'#a76b32';ctx.fillRect(x+1,y+1,14,14)}
   continue;
  }
  if(!p.seed)continue;
  const d=crops.get(cropKey(p.seed)),img=textures?.byTexture?.has(d?.texture)?textures.byTexture.get(d.texture):textures?.crops;
  const stage=d?(p.regrowRemaining>0?Math.max(0,d.days.length-1):cropStage(p,d)):0;
  if(!p.dead&&d&&img&&Number.isInteger(d.sprite)){
   const sx=Math.min(stage+1,Math.floor(img.width/16)-1)*16,sy=d.sprite*32;
   if(crop(ctx,img,sx,sy,16,32,x,y-16))continue;
  }
  drawGrowthMarker(ctx,x,y,p,stage,d?.days.length??1);
 }
}
