import {point} from './actors.js';
export const isFarmMap=path=>/\/farm(?:_(?:fishing|foraging|mining|combat|fourcorners|beach|meadowlands|ranching))?\.(xnb|tmx|tbin)$/i.test(path);
export function mapPoint(map,key){return point(Object.entries(map.properties||{}).find(([k])=>k.toLowerCase()===key.toLowerCase())?.[1])}
export function farmPositions(map){const path=map.path.toLowerCase(),four=path.includes('fourcorners'),beach=path.includes('beach');return {house:mapPoint(map,'FarmHouseEntry')||{x:64,y:15},greenhouse:mapPoint(map,'GreenhouseLocation')||(four?{x:36,y:29}:beach?{x:14,y:14}:{x:25,y:10}),bin:mapPoint(map,'ShippingBinLocation')||{x:71,y:14}}}
export function rect(value){if(typeof value==='string'){const a=value.trim().split(/[ ,]+/).map(Number);if(a.length===4&&a.every(Number.isFinite))return {x:a[0],y:a[1],w:a[2],h:a[3]}}if(!value)return null;const r={x:Number(value.X??value.x??0),y:Number(value.Y??value.y??0),w:Number(value.Width??value.width),h:Number(value.Height??value.height)};return Object.values(r).every(Number.isFinite)&&r.w>0&&r.h>0?r:null}
export function structureGeometry(id,data,image,base,doorAnchor){
 const house=id==='Farmhouse',green=id==='Greenhouse',bin=id==='Shipping Bin';
 const size=point(data?.Size)||(house?{x:9,y:5}:green?{x:7,y:6}:{x:2,y:1});
 const rawDoor=point(data?.HumanDoor);const door=rawDoor&&rawDoor.x>=0&&rawDoor.y>=0?rawDoor:(house?{x:5,y:4}:green?{x:3,y:5}:{x:-1,y:-1});
 let r=rect(data?.SourceRect);
 if(house&&(!r||r.h>160)&&image.width>=160&&image.height>=144)r={x:0,y:0,w:160,h:144};
 // The greenhouse is ruined until repaired. Its legacy atlas stores the ruined frame below the intact one.
 if(green&&image.width>=112&&image.height>=320)r={x:0,y:160,w:112,h:160};
 if(!r||r.x+r.w>image.width||r.y+r.h>image.height)r={x:0,y:0,w:image.width,h:green?Math.min(160,image.height):house?Math.min(144,image.height):Math.min(32,image.height)};
 const tile=doorAnchor?{x:base.x-door.x,y:base.y-door.y}:base;
 const offset=point(data?.DrawOffset)||{x:0,y:0};
 const legacyHouse=house&&!data;
 const x=legacyHouse?base.x*16-96:tile.x*16+offset.x,y=legacyHouse?base.y*16-110:(tile.y+size.y)*16-r.h+offset.y;
 const target=house?'FarmHouse':green?'Greenhouse':null;
 return {id,image,sx:r.x,sy:r.y,w:r.w,h:r.h,x,y,sortY:(tile.y+size.y+(Number(data?.SortTileOffset)||0))*16,tile,size,door:target&&(house||door.x>=0&&door.y>=0)?{x:house?base.x:tile.x+door.x,y:house?base.y:tile.y+door.y,name:target,entry:true,locked:green}:null,collision:data?.CollisionMap,overlays:[]};
}
export async function buildFarm(assets,map,definitions={}){
 const pos=farmPositions(map),structures=[],warnings=[];
 const get=async names=>{for(const name of names.filter(x=>typeof x==='string'&&x)){const p=assets.texture(name,map.path);if(p)try{return await assets.image(p)}catch(e){warnings.push(p+': '+e.message)}}return null};
 for(const [id,base,anchor,paths] of [
 ['Farmhouse',pos.house,true,['Buildings/Houses','Buildings/House','Buildings/Farmhouse']],
 ['Greenhouse',pos.greenhouse,false,['Buildings/Greenhouse']],
 ['Shipping Bin',pos.bin,false,['Buildings/Shipping Bin','Buildings/ShippingBin']]]){
 const d=Object.entries(definitions||{}).find(([k])=>k.toLowerCase().replace(/\s/g,'')===id.toLowerCase().replace(/\s/g,''))?.[1];
 const img=await get([d?.Texture,...paths]);
 if(!img){warnings.push(id+': textura ausente');continue}
 const s=structureGeometry(id,d,img,base,anchor);
 for(const l of d?.DrawLayers||[]){
 // State-dependent overlays are skipped unless they are unconditional.
 if(l.Condition||l.OnlyDrawIfChestHasContents||l.AnimalDoorOffset)continue;
 const r=rect(l.SourceRect),p=point(l.DrawPosition);if(!r||!p)continue;
 const image=l.Texture?await get([l.Texture]):img;if(!image||r.x+r.w>image.width||r.y+r.h>image.height)continue;
 s.overlays.push({image,sx:r.x,sy:r.y,w:r.w,h:r.h,x:s.tile.x*16+p.x,y:s.tile.y*16+p.y,background:!!l.DrawInBackground});
 }
 structures.push(s);
 }
 return {structures,warnings,pos};
}
export function occupies(structure,x,y){return x>=structure.tile.x&&y>=structure.tile.y&&x<structure.tile.x+structure.size.x&&y<structure.tile.y+structure.size.y}
export function reserved(map,x,y){
 return (map.structures||[]).some(s=>occupies(s,x,y)||s.door&&Math.abs(x-s.door.x)<=1&&y>=s.door.y&&y<=s.door.y+2);
}
