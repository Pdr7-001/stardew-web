import {spriteFrames} from './sprites.js';
// Interpret local character data; no invented village population.
export const direction=v=>typeof v==='number'?[3,1,0,2][v]??0:({down:0,right:1,left:2,up:3})[String(v).toLowerCase()]??0;
export function point(v){if(Array.isArray(v))return v.length===2&&v.every(Number.isFinite)?{x:v[0],y:v[1]}:null;if(typeof v==='string'){const a=v.trim().split(/[ ,]+/).map(Number);return a.length===2&&a.every(Number.isFinite)?{x:a[0],y:a[1]}:null}if(!v)return null;const x=Number(v.X??v.x),y=Number(v.Y??v.y);return Number.isFinite(x)&&Number.isFinite(y)?{x,y}:null}
export function npcHomes(data){const out=[];for(const [name,d] of Object.entries(data||{})){if(!d||typeof d!=='object'||d.SpawnIfMissing===false||(d.UnlockConditions&&d.UnlockConditions!=='TRUE'))continue;const hs=Array.isArray(d.Home)?d.Home:d.Home?[d.Home]:[];const h=hs.find(x=>(x.Location||x.Map)&&(!x.Condition||x.Condition==='TRUE'))||(!hs.length&&d.DefaultMap?{Location:d.DefaultMap,Tile:d.DefaultPosition}:null);const tile=point(h?.Tile??h?.Position);if(!h||!tile)continue;const size=point(d.Size??d.SpriteSize);out.push({name,location:h.Location||h.Map,tile,dir:direction(h.Direction),texture:d.TextureName||name,appearances:Array.isArray(d.Appearance)?d.Appearance:[],w:size?.x>0?size.x:16,h:size?.y>0?size.y:32})}return out}
export function farmerFrame(dir,phase,moving){const row=dir===3?2:dir===0?0:1;return {sx:(moving?[0,1,0,2][Math.floor(phase*5)%4]:0)*16,sy:row*32,flip:dir===2,row}}
export function farmAnchor(map,locations){const prop=Object.entries(map.properties||{}).find(([k])=>k.toLowerCase()==='farmhouseentry')?.[1];return point(prop)||point(locations?.Farm?.DefaultArrivalTile)||{x:64,y:15}}
export function crop(ctx,image,sx,sy,w,h,x,y){if(!image||sx<0||sy<0||sx+w>image.width||sy+h>image.height)return false;ctx.drawImage(image,sx,sy,w,h,x,y,w,h);return true}
export function drawFarmer(ctx,parts,dir,phase,moving,x,y){
 const {sx,sy,flip,row}=farmerFrame(dir,phase,moving),{body,pants,shirt,hair}=parts;
 ctx.save();ctx.translate(x,y);if(flip){ctx.translate(16,0);ctx.scale(-1,1)}
 crop(ctx,body,sx,sy,16,32,0,0);
 // First style, male frame bank; the original texture contains separate clothes.
 crop(ctx,pants,sx,sy,16,32,0,0);
 const shirtY=[0,8,16][row],shirtId=parts.profile?.shirt||0;crop(ctx,shirt,shirtId*8,shirtY,8,8,4,18);
 const hairId=parts.profile?.hair||0,hairCols=Math.max(1,Math.floor(hair.width/16)),hairY=Math.floor(hairId/hairCols)*96+[0,32,64][row];crop(ctx,hair,hairId%hairCols*16,hairY,16,32,0,0);
 // Separate arms bank on the base sprite.
 if(body.width>=192)crop(ctx,body,sx+96,sy,16,32,0,0);
 ctx.restore();
}

export function appearancePaths(n,session,outdoors=false){
 const base=n.texture||n.name,ext=p=>String(p).replace(/\.(xnb|png)$/i,'')+'.png',qualified=(p,dir)=>ext(/[\\/]/.test(p)?p:dir+'/'+p);
 const eligible=(n.appearances||[]).filter(a=>!a.IsIslandAttire&&(!a.Condition||a.Condition==='TRUE')&&(a.Season==null||(typeof a.Season==='number'?['spring','summer','fall','winter'][a.Season]:String(a.Season).toLowerCase())===session?.season)&&(outdoors?a.Outdoors!==false:a.Indoors!==false)).sort((a,b)=>Number(b.Season!=null)-Number(a.Season!=null)||(a.Precedence||0)-(b.Precedence||0));
 return {sprites:[...eligible.map(a=>a.Sprite).filter(Boolean).map(p=>qualified(p,'characters')),qualified(base,'characters'),qualified(n.name,'characters'),...((n.appearances||[]).filter(a=>a.Sprite&&!a.IsIslandAttire).map(a=>qualified(a.Sprite,'characters')))],portraits:[...eligible.map(a=>a.Portrait).filter(Boolean).map(p=>qualified(p,'portraits')),qualified(base,'portraits'),qualified(n.name,'portraits')]};
}
export async function actorImage(assets,n,session,outdoors){const paths=appearancePaths(n,session,outdoors);const name=n.name.toLowerCase();const extra=assets.keys?.('characters/','.png').filter(p=>p.split('/').length===2&&p.split('/').pop().replace(/\.png$/,'')===name)||[];for(const path of [...new Set([...paths.sprites,...extra])])if(assets.has(path))try{const image=await assets.image(path);const w=Math.min(n.w||16,image.width),h=Math.min(n.h||32,image.height);if(w>0&&h>0){const validFrames=spriteFrames(image,w,h);if(validFrames&&!validFrames.length)continue;return {image,w,h,validFrames,portrait:paths.portraits.find(p=>assets.has(p))}}}catch(e){console.warn(path,e)}return null}

export function legacyHomes(data){return Object.entries(data||{}).flatMap(([name,d])=>{if(typeof d!=='string')return [];const a=d.split('/'),m=/^(.+?)\s+(-?\d+)\s+(-?\d+)$/.exec(a[10]||'');if(!m)return [];return [{name,location:m[1],tile:{x:+m[2],y:+m[3]},texture:name,appearances:[],w:16,h:32,dir:0}]})}
export function mergeHomes(modern,legacy){const out=new Map(legacy.map(n=>[n.name.toLowerCase(),n]));for(const n of modern)out.set(n.name.toLowerCase(),n);return [...out.values()]}
