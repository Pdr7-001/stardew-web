import {decodeXnb,inspectFile} from './xnb.js';
export const norm=p=>p.replaceAll('\\','/').replace(/^\.?\//,'').toLowerCase();
export function relative(base,source){const parts=base.split('/').slice(0,-1);for(const s of source.replaceAll('\\','/').split('/')){if(s==='..')parts.pop();else if(s&&s!=='.')parts.push(s)}return parts.join('/')}
export class Assets{
 constructor(files=[]){
  this.files=new Map();this.images=new Map();this.decoded=new Map();this.keyCache=new Map();this.pathCache=new Map();this.resolutionCache=new Map();this.selected=files.length;this.ignored=0;this.roots=new Set();
  for(const f of files){
   const parts=(f.webkitRelativePath||f.name).replaceAll('\\','/').split('/').filter(Boolean);
   const content=parts.findIndex(x=>/^content(?: \(unpacked\))?$/i.test(x));
   const dirs=/^(maps|characters|data|portraits|strings|tilesheets|audio|music|sounds|minigames|loosesprites|terrainfeatures|buildings|animals|fonts|effects|credits|fishing|menus|tools)$/i;
   const root=content>=0?content+1:parts.findIndex(x=>dirs.test(x));
   if(root<0||root>=parts.length-1||!/\.(xnb|png|json|tmx|tsx|tbin|wav|ogg|mp3|m4a)$/i.test(parts.at(-1))){this.ignored++;continue}
   if(parts.some(p=>p==='__MACOSX'||p.startsWith('._'))){this.ignored++;continue}const key=norm(parts.slice(root).join('/'));this.roots.add(parts.slice(0,root).join('/'));const previous=this.files.get(key);if(!previous||(f.size??0)>(previous.size??0))this.files.set(key,f);
  }
 }
 async diagnostics(paths){
  return Promise.all(paths.map(async path=>{const key=this.resolve(path);if(!key)return path+': ausente';try{const s=await inspectFile(this.files.get(key));return key+': '+s.size+' bytes | '+s.format+' | '+(s.hex||'(vazio)')}catch(e){return key+': falha de leitura: '+e.message}}));
 }
 summary(){return {selected:this.selected,accepted:this.files.size,empty:[...this.files.values()].filter(f=>f.size===0).length,ignored:this.ignored,xnb:this.keys('','.xnb').length,maps:this.maps().length,characters:this.keys('characters/','.png').filter(p=>p.split('/').length===2).length,dialogues:this.keys('characters/dialogue/','.json').length,portraits:this.keys('portraits/','.png').length};}

 add(path,file){const k=norm(path);this.files.set(k,file);this.keyCache.clear();this.pathCache.clear();this.resolutionCache.clear();this.mapList=null;this.decoded.delete(k);this.images.delete(k)}
 keys(prefix='',ext=''){const p=norm(prefix),key=p+'|'+ext;if(this.keyCache.has(key))return this.keyCache.get(key).slice();const all=new Set(this.files.keys());if(ext==='.json'||ext==='.png')for(const k of this.files.keys())if(k.endsWith('.xnb'))all.add(k.slice(0,-4)+ext);const result=[...all].filter(k=>k.startsWith(p)&&k.endsWith(ext)).sort();this.keyCache.set(key,result);return result.slice()}
 resolve(p){const k=norm(p);if(this.resolutionCache.has(k))return this.resolutionCache.get(k);const resolved=this.resolveUncached(k);this.resolutionCache.set(k,resolved);return resolved}
 resolveUncached(k){if(this.files.has(k))return k;const matches=[...this.files.keys()].filter(x=>x.endsWith('/'+k));if(matches.length===1)return matches[0];if(/\.(png|json|tbin)$/.test(k)){const x=k.replace(/\.[^.]+$/,'.xnb');if(this.files.has(x))return x;const a=[...this.files.keys()].filter(y=>y.endsWith('/'+x));if(a.length===1)return a[0]}return null}
 has(p){return !!this.resolve(p)}
 file(p){const k=this.resolve(p);if(!k)throw Error('Arquivo ausente: '+p);return this.files.get(k)}
 async unpack(p){const k=this.resolve(p);if(!k||!k.endsWith('.xnb'))throw Error('XNB ausente: '+p);if(!this.decoded.has(k))this.decoded.set(k,decodeXnb(this.files.get(k)).catch(e=>{this.decoded.delete(k);throw Error(k+': '+e.message)}));return this.decoded.get(k)}
 async text(p){return this.file(p).text()}
 async json(p){const k=this.resolve(p);const obj=k?.endsWith('.xnb')?(await this.unpack(k)).data:JSON.parse(await this.text(p));if(!obj||obj instanceof Blob||typeof obj!=='object')throw Error('Dados JSON incompatíveis: '+p);return 'header'in obj&&'content'in obj?obj.content:obj}
 async image(p){const k=this.resolve(p);if(!k)throw Error('Textura ausente: '+p);if(!this.images.has(k))this.images.set(k,(async()=>{let data=this.files.get(k);if(k.endsWith('.xnb')){const x=await this.unpack(k);if(x.type!=='png')throw Error('Não é uma textura: '+p);data=x.data}return createImageBitmap(data)})().catch(e=>{this.images.delete(k);throw e}));return this.images.get(k)}
 texture(source,base='maps/map.tmx'){const normalized=norm(source).replace(/\.(xnb|png)$/i,'')+'.png',name=normalized.split('/').pop(),seasonal=name.replace(/^(summer|fall|winter)_/,'spring_');return [normalized,relative(base,normalized),relative(base,name),'maps/'+name,'tilesheets/'+name,name,'maps/'+seasonal,'tilesheets/'+seasonal].find(p=>this.has(p))}
 maps(){if(this.mapList)return this.mapList.slice();const result=new Map();for(const p of this.keys('maps/')){if(!/\.(tmx|tbin|xnb)$/.test(p)||/\.[a-z]{2}(-[a-z]{2})?\./.test(p))continue;const key=p.replace(/\.[^.]+$/,'');if(p.endsWith('.tmx')||!result.has(key)||p.endsWith('.tbin')&&result.get(key).endsWith('.xnb'))result.set(key,p)}this.mapList=[...result.values()].sort();return this.mapList.slice()}
 mapPath(name){const target=norm(name).replace(/\.(tmx|tbin|xnb)$/,'').replace(/^maps\//,'');if(this.pathCache.has(target))return this.pathCache.get(target);const maps=this.maps(),path=maps.find(p=>p.replace(/^maps\//,'').replace(/\.[^.]+$/,'')===target)||maps.find(p=>p.split('/').pop().replace(/\.[^.]+$/,'')===target.split('/').pop());this.pathCache.set(target,path);return path}
 dispose(){for(const p of this.images.values())p.then(i=>i.close()).catch(()=>{});this.images.clear();this.decoded.clear()}
}
