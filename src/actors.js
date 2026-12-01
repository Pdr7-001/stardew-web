import {characterCondition,characterEnabled} from './npc-conditions.js';
import {recoloredBody} from './clothing.js';
import {walkingPose,farmerLayers} from './farmer-animation.js';
import {spriteFrames} from './sprites.js';
// Interpret local character data; no invented village population.
export const direction=v=>typeof v==='number'?[3,1,0,2][v]??0:({down:0,right:1,left:2,up:3})[String(v).toLowerCase()]??0;
export function point(v){if(Array.isArray(v))return v.length===2&&v.every(Number.isFinite)?{x:v[0],y:v[1]}:null;if(typeof v==='string'){const a=v.trim().split(/[ ,]+/).map(Number);return a.length===2&&a.every(Number.isFinite)?{x:a[0],y:a[1]}:null}if(!v)return null;const x=Number(v.X??v.x),y=Number(v.Y??v.y);return Number.isFinite(x)&&Number.isFinite(y)?{x,y}:null}
export function npcHomes(data,session={}){const out=[];for(const [name,d] of Object.entries(data||{})){if(!d||typeof d!=='object'||!characterEnabled(d,session))continue;const hs=Array.isArray(d.Home)?d.Home:d.Home?[d.Home]:[];const h=hs.find(x=>(x.Location||x.Map)&&characterCondition(x.Condition,session)===true)||(!hs.length&&d.DefaultMap?{Location:d.DefaultMap,Tile:d.DefaultPosition}:null);const tile=point(h?.Tile??h?.Position);if(!h)continue;const size=point(d.Size??d.SpriteSize);out.push({name,location:h.Location||h.Map,tile,dir:direction(h.Direction),texture:d.TextureName||name,formerNames:Array.isArray(d.FormerCharacterNames)?d.FormerCharacterNames:[],displayName:d.DisplayName,appearances:Array.isArray(d.Appearance)?d.Appearance:[],w:size?.x>0?size.x:16,h:size?.y>0?size.y:32})}return out}
export function farmerFrame(dir,phase,moving){const row=dir===3?2:dir===0?0:1;return {sx:(moving?[0,1,0,2][Math.floor(phase*5)%4]:0)*16,sy:row*32,flip:dir===2,row}}
export function farmAnchor(map,locations){const prop=Object.entries(map.properties||{}).find(([k])=>k.toLowerCase()==='farmhouseentry')?.[1];return point(prop)||point(locations?.Farm?.DefaultArrivalTile)||{x:64,y:15}}
export function crop(ctx,image,sx,sy,w,h,x,y){if(!image||sx<0||sy<0||sx+w>image.width||sy+h>image.height)return false;ctx.drawImage(image,sx,sy,w,h,x,y,w,h);return true}
export function drawFarmer(ctx,parts,dir,phase,moving,x,y,pose=null){
 const {pants,shirt,hair}=parts,profile=parts.profile||{},body=recoloredBody(parts.body,shirt,profile.shirt);pose=pose||walkingPose(dir,phase,moving);const l=farmerLayers(profile,dir,pose,hair?.width);
 ctx.save();ctx.translate(x,y+(pose.dy||0));if(pose.flip){ctx.translate(16,0);ctx.scale(-1,1)}
 const draw=(img,r)=>crop(ctx,img,...r);
 if(!draw(body,l.body)){ctx.restore();return false}
 if(dir===3)draw(body,l.arm);
 if(!draw(pants,l.pants))draw(pants,[l.body[0],l.body[1],16,32,0,0]);
 // Left-facing shirt has an independent atlas tile: undo body mirroring for this layer only.
 if(pose.flip){ctx.save();ctx.translate(16,0);ctx.scale(-1,1);draw(shirt,l.shirt);draw(shirt,l.dye);ctx.restore()}else{draw(shirt,l.shirt);draw(shirt,l.dye)}
 draw(hair,l.hair);if(dir!==3)draw(body,l.arm);ctx.restore();return true
}

export function appearancePaths(n,session,outdoors=false){
 const base=n.texture||n.name,ext=p=>String(p).replace(/\.(xnb|png)$/i,'')+'.png',qualified=(p,dir)=>ext(/[\\/]/.test(p)?p:dir+'/'+p);
 const eligible=(n.appearances||[]).filter(a=>!a.IsIslandAttire&&characterCondition(a.Condition,session)===true&&(a.Season==null||(typeof a.Season==='number'?['spring','summer','fall','winter'][a.Season]:String(a.Season).toLowerCase())===session?.season)&&(outdoors?a.Outdoors!==false:a.Indoors!==false)).sort((a,b)=>Number(b.Season!=null)-Number(a.Season!=null)||(a.Precedence||0)-(b.Precedence||0));
 return {sprites:[...eligible.map(a=>a.Sprite).filter(Boolean).map(p=>qualified(p,'characters')),qualified(base,'characters'),qualified(n.name,'characters'),...(n.formerNames||[]).map(p=>qualified(p,'characters')),...((n.appearances||[]).filter(a=>a.Sprite&&!a.IsIslandAttire).map(a=>qualified(a.Sprite,'characters')))],portraits:[...eligible.map(a=>a.Portrait).filter(Boolean).map(p=>qualified(p,'portraits')),qualified(base,'portraits'),qualified(n.name,'portraits'),...(n.formerNames||[]).map(p=>qualified(p,'portraits'))]};
}
export async function actorImage(assets,n,session,outdoors){const paths=appearancePaths(n,session,outdoors);const name=n.name.toLowerCase();const extra=assets.keys?.('characters/','.png').filter(p=>{if(p.split('/').length!==2)return false;const stem=p.split('/').pop().replace(/\.png$/,'');return stem===name||stem===name+'_'+session?.season||stem===name+'_'+(session?.season==='winter'?'winter':'spring')})||[];for(const path of [...new Set([...paths.sprites,...extra])])if(assets.has(path))try{const image=await assets.image(path);const w=Math.min(n.w||16,image.width),h=Math.min(n.h||32,image.height);if(w>0&&h>0){const validFrames=spriteFrames(image,w,h);if(validFrames&&!validFrames.length)continue;return {image,w,h,validFrames,spritePath:path,portrait:paths.portraits.find(p=>assets.has(p))}}}catch(e){console.warn(path,e)}return null}

export function legacyHomes(data){return Object.entries(data||{}).flatMap(([name,d])=>{if(typeof d!=='string')return [];const a=d.split('/'),m=/^(.+?)\s+(-?\d+)\s+(-?\d+)$/.exec(a[10]||'');if(!m)return [];return [{name,location:m[1],tile:{x:+m[2],y:+m[3]},texture:name,appearances:[],w:16,h:32,dir:0}]})}
export function mergeHomes(modern,legacy){const out=new Map(legacy.map(n=>[n.name.toLowerCase(),n]));for(const n of modern)out.set(n.name.toLowerCase(),n);return [...out.values()]}
