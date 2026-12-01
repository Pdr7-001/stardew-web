export const norm=p=>p.replaceAll('\\','/').replace(/^\.?\//,'').toLowerCase();
export function relative(base,source){const parts=base.split('/').slice(0,-1);for(const s of source.replaceAll('\\','/').split('/')){if(s==='..')parts.pop();else if(s&&s!=='.')parts.push(s)}return parts.join('/')}
export class Assets{
 constructor(files=[]){this.files=new Map();this.images=new Map();for(const f of files){const p=f.webkitRelativePath||f.name;this.files.set(norm(p.includes('/')?p.split('/').slice(1).join('/'):p),f)}}
 add(path,file){this.files.set(norm(path),file)}
 keys(prefix='',ext=''){return [...this.files.keys()].filter(p=>p.startsWith(norm(prefix))&&p.endsWith(ext)).sort()}
 resolve(p){const k=norm(p);if(this.files.has(k))return k;const matches=this.keys().filter(x=>x.endsWith('/'+k));return matches.length===1?matches[0]:null}
 has(p){return !!this.resolve(p)}
 file(p){const k=this.resolve(p);if(!k)throw Error('Arquivo ausente: '+p);return this.files.get(k)}
 async text(p){return this.file(p).text()}
 async json(p){const obj=JSON.parse(await this.text(p));return obj&&typeof obj==='object'&&'header'in obj&&'content'in obj?obj.content:obj}
 async image(p){const k=this.resolve(p);if(!k)throw Error('Textura ausente: '+p);if(!this.images.has(k))this.images.set(k,createImageBitmap(this.file(k)).catch(e=>{this.images.delete(k);throw e}));return this.images.get(k)}
 texture(source,base='maps/map.tmx'){const name=source.replaceAll('\\','/').split('/').pop().replace(/\.(xnb|png)$/i,'')+'.png';return [relative(base,source),relative(base,name),'maps/'+name,'tilesheets/'+name,name].find(p=>this.has(p))}
 mapPath(name){return this.keys('maps/','.tmx').find(p=>p.split('/').pop()===norm(name).replace(/\.tmx$/,'')+'.tmx')}
 dispose(){for(const p of this.images.values())p.then(i=>i.close()).catch(()=>{});this.images.clear()}
}
