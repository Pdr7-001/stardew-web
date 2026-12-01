import {dialogueKey} from './session.js';
export function dialoguePages(text){return text.split(/#\$[be]#/).map(p=>p.replace(/\$[hslua]\b/g,'').trim()).filter(Boolean)}
export class Dialogue{
 constructor(assets,element,session=null){this.assets=assets;this.session=session;this.el=element;this.pages=[];this.i=0;this.visits=new Map();this.el.querySelector('#next').onclick=()=>this.next()}
 get active(){return !this.el.hidden}
 close(){this.el.hidden=true}
 next(){if(++this.i>=this.pages.length)this.close();else this.el.querySelector('#speech').textContent=this.pages[this.i]}
 async open(name){const path=[`characters/dialogue/${name}.pt-br.json`,`characters/dialogue/${name}.json`].find(p=>this.assets.has(p));if(!path)throw Error('Diálogo ausente: '+name);const data=await this.assets.json(path);const k=dialogueKey(data,name,this.session),text=k?data[k]:null;if(this.session&&text)this.session.met[name.toLowerCase()]=true;if(!text)throw Error('Diálogo vazio');this.pages=dialoguePages(text.replaceAll('@',this.session?.profile?.name||'Fazendeiro'));if(!this.pages.length)throw Error('Diálogo sem texto');this.i=0;this.el.querySelector('#speaker').textContent=name.charAt(0).toUpperCase()+name.slice(1);this.el.querySelector('#speech').textContent=this.pages[0];const c=this.el.querySelector('#portrait'),ctx=c.getContext('2d');ctx.clearRect(0,0,64,64);const p=`portraits/${name}.png`;c.hidden=!this.assets.has(p);if(!c.hidden){const img=await this.assets.image(p);ctx.imageSmoothingEnabled=false;ctx.drawImage(img,0,0,Math.min(64,img.width),Math.min(64,img.height),0,0,64,64)}this.el.hidden=false}
}
