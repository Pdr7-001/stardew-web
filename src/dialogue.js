import {dialogueKey} from './session.js';import {speechPages,portraitRect,localized,localString} from './speech.js';
export function dialoguePages(text){return speechPages(text).map(p=>p.text)}
export class Dialogue{
 constructor(assets,element,session=null){Object.assign(this,{assets,el:element,session});this.pages=[];this.i=0;this.visits=new Map();this.el.querySelector('#next').onclick=()=>this.next()}
 get active(){return !this.el.hidden}
 close(){this.el.hidden=true}
 draw(){const page=this.pages[this.i];if(!page)return this.close();this.el.querySelector('#speech').textContent=page.text;const c=this.el.querySelector('#portrait');c.hidden=!this.image;if(this.image){const ctx=c.getContext('2d');ctx.clearRect(0,0,64,64);ctx.imageSmoothingEnabled=false;ctx.drawImage(this.image,...portraitRect(this.image,page.portrait),0,0,64,64)}}
 next(){if(++this.i>=this.pages.length)this.close();else this.draw()}
 async open(name,scheduleDialogue=null,appearance=null){const data=await localized(this.assets,'characters/dialogue/'+name),k=dialogueKey(data,name,this.session);let text=k?data[k]:null;
 if(scheduleDialogue&&this.session?.met?.[name.toLowerCase()])text=await localString(this.assets,scheduleDialogue,this.session.profile)||text;
 if(!text){const shared=await localized(this.assets,'strings/characters');text=shared[name]||null}if(!text)throw Error('Nenhuma fala compatível para '+name+' neste momento.');
 this.pages=speechPages(text,this.session?.profile);if(!this.pages.length)throw Error('Fala condicional ainda não suportada: '+name);this.i=0;this.image=null;
 for(const p of [appearance?.portrait,'portraits/'+name+'.png'].filter(Boolean))if(this.assets.has(p))try{this.image=await this.assets.image(p);break}catch(e){console.warn(e)}
 if(this.session)this.session.met[name.toLowerCase()]=true;this.el.querySelector('#speaker').textContent=name;this.el.hidden=false;this.draw()}
}
