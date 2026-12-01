import {dialogueKey} from './session.js';import {speechPages,portraitRect,localized,localString} from './speech.js';
export function dialoguePages(text){return speechPages(text).map(p=>p.text)}
export class Dialogue{
 constructor(assets,element,session=null){Object.assign(this,{assets,el:element,session});this.pages=[];this.i=0;this.visits=new Map();this.pending=new Map();this.el.querySelector('#next').onclick=()=>this.next()}
 get active(){return !this.el.hidden}
 close(){this.el.hidden=true}
 draw(){const page=this.pages[this.i];if(!page)return this.close();this.el.querySelector('#speech').textContent=page.text;const buttons=this.el.querySelector('#choices');buttons.replaceChildren();this.el.querySelector('#next').hidden=!!page.choices?.length;for(const choice of page.choices||[]){const b=document.createElement('button');b.textContent=choice.text;b.onclick=()=>this.answer(choice);buttons.append(b)}const c=this.el.querySelector('#portrait');c.hidden=!this.image;if(this.image){const ctx=c.getContext('2d');ctx.clearRect(0,0,64,64);ctx.imageSmoothingEnabled=false;ctx.drawImage(this.image,...portraitRect(this.image,page.portrait),0,0,64,64)}}
 next(){const p=this.pages[this.i];if(p?.choices?.length)return;if(p?.breakAfter){this.pending.set(this.name,this.pages.slice(this.i+1));this.close();return}if(++this.i>=this.pages.length)this.close();else this.draw()}
 answer(choice){const s=this.session;if(s){s.answers??=[];if(!s.answers.includes(choice.id))s.answers.push(choice.id);s.friendship??={};const k=this.name.toLowerCase();s.friendship[k]=Math.max(0,(s.friendship[k]||0)+choice.points)}const raw=choice.reactionText||this.data?.[choice.reaction];if(raw){this.pages=speechPages(raw,s?.profile,{...s,dialogue:this.data});this.i=0;this.draw()}else this.close()}
 async open(name,scheduleDialogue=null,appearance=null){const data=await localized(this.assets,'characters/dialogue/'+name),k=dialogueKey(data,name,this.session);let text=k?data[k]:null;
 if(scheduleDialogue&&this.session?.met?.[name.toLowerCase()])text=await localString(this.assets,scheduleDialogue,this.session.profile)||text;
 if(!text){const shared=await localized(this.assets,'strings/characters');text=shared[name]||null}if(!text)throw Error('Nenhuma fala compatível para '+name+' neste momento.');
 this.name=name;this.data=data;this.pages=this.pending.get(name)||speechPages(text,this.session?.profile,{...this.session,dialogue:data});this.pending.delete(name);if(!this.pages.length)throw Error('Fala condicional ainda não suportada: '+name);this.i=0;this.image=null;
 for(const p of [appearance?.portrait,'portraits/'+name+'.png'].filter(Boolean))if(this.assets.has(p))try{this.image=await this.assets.image(p);break}catch(e){console.warn(e)}
 if(this.session){const k=name.toLowerCase();this.session.met[k]=true;this.session.friendship??={};this.session.talked??={};const day=this.session.year+':'+this.session.season+':'+this.session.day;if(this.session.talked[k]!==day){this.session.friendship[k]=(this.session.friendship[k]||0)+20;this.session.talked[k]=day}}this.el.querySelector('#speaker').textContent=name.charAt(0).toUpperCase()+name.slice(1);this.el.hidden=false;this.draw()}
}
