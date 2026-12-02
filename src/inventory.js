import {civicItems} from './civic.js';
import {expeditionEquipment} from './expedition-services.js';
import {mineItems} from './expedition.js';
import {starterTools} from './farming.js';
import {slotSkin,drawGrid} from './interface.js';
import {localized,localString} from './speech.js';
import {spriteIndex,loadItemSprite,paintItemSprite,paintMissingItem} from './item-sprites.js';
export function catalogEntries(data,big=false){return Object.entries(data||{}).flatMap(([id,v])=>{
 const key=(big?'BC:':'')+id;
 if(typeof v==='string'){const a=v.split('/');return [{id:key,name:a[4]||a[0]||id,internalName:a[0]||id,description:a[5]||'',sprite:spriteIndex(id),big,texture:null,price:Math.max(0,Number(a[1])||0),category:Number(a[3]?.split(' ').at(-1)),tags:[]}]}
 if(v&&typeof v==='object')return [{id:key,name:(typeof v.DisplayName==='string'&&!v.DisplayName.startsWith('[')?v.DisplayName:v.Name)||id,internalName:v.Name||id,description:v.Description||'',sprite:spriteIndex(v.SpriteIndex,id),big,texture:typeof v.Texture==='string'&&v.Texture.trim()?v.Texture:null,price:Number(v.Price)||0,category:v.Category,tags:Array.isArray(v.ContextTags)?v.ContextTags.filter(t=>typeof t==='string'):[]}];
 return [];
})}
export class Inventory{
 constructor(assets){this.assets=assets;this.items=new Map();this.slots=Array(12).fill(null);this.selected=0;this.sprites=new Map();this.spriteRequests=new Map()}
 async load(){for(const [paths,big] of [[['data/objects.json','data/objectinformation.json'],false],[['data/bigcraftables.json','data/bigcraftablesinformation.json'],true]]){for(const p of paths.filter(x=>this.assets.has(x)))try{const entries=catalogEntries(await localized(this.assets,p),big);if(!entries.length)throw Error(p+': catálogo vazio');for(const item of entries){this.items.set(item.id,item)}break}catch(e){console.warn(e);this.error=(this.error?this.error+'; ':'')+e.message}}for(const t of [...starterTools,...mineItems,...civicItems,...expeditionEquipment])this.items.set(t.id,t);this.skin=await slotSkin(this.assets);return this.items.size}
 add(id,count=1){if(!this.items.has(id)||!Number.isSafeInteger(count)||count<1)return false;const s=this.slots.find(x=>x?.id===id);if(this.items.get(id).tool&&(s||count!==1))return false;if(s){if(!Number.isSafeInteger(s.count+count))return false;s.count+=count;return true}const i=this.slots.indexOf(null);if(i<0)return false;this.slots[i]={id,count};return true}
 restore(slots){this.slots=Array.from({length:12},(_,i)=>{const s=slots?.[i];return s&&this.items.has(s.id)&&Number.isSafeInteger(s.count)&&s.count>0?{id:s.id,count:s.count}:null})}
 ensureStarterTools(session){if(session.toolsInitialized)return;const existing=new Set(this.slots.filter(Boolean).map(s=>s.id));for(const t of starterTools)if(!existing.has(t.id))this.add(t.id);session.toolsInitialized=starterTools.every(t=>this.slots.some(s=>s?.id===t.id));}
 async prepareSprite(item){
  if(!item)return null;
  if(this.sprites.has(item.id))return this.sprites.get(item.id);
  if(!this.spriteRequests.has(item.id))this.spriteRequests.set(item.id,loadItemSprite(this.assets,item).then(sprite=>{this.sprites.set(item.id,sprite);return sprite}).finally(()=>this.spriteRequests.delete(item.id)));
  return this.spriteRequests.get(item.id);
 }
 async icon(canvas,item){const ctx=canvas.getContext('2d'),size=Math.min(canvas.width,canvas.height),sprite=await this.prepareSprite(item);ctx.clearRect?.(0,0,canvas.width,canvas.height);if(!paintItemSprite(ctx,sprite,(canvas.width-size)/2,(canvas.height-size)/2,size))paintMissingItem(ctx,item,0,0,size)}
 draw(bar){drawGrid(bar,this,this.slots,i=>{this.selected=i;this.draw(bar)},{numbers:true,selected:this.selected})}
}
