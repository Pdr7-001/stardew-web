import {newDay} from './session.js';import {loadSchedules} from './schedule.js';import {localized,speechPages} from './speech.js';import {facingTiles} from './world.js';
export function nearbyFurniture(player,map){const tx=Math.floor(player.x/map.tw),ty=Math.floor(player.y/map.th),front=facingTiles(player,map);const score=a=>{const w=Math.max(1,a.hit?.[0]||Math.ceil(a.w/16)||1),h=Math.max(1,a.hit?.[1]||1);const dx=Math.max(a.x-tx,0,tx-(a.x+w-1)),dy=Math.max(a.y-h+1-ty,0,ty-a.y);return dx+dy};return (map.furniture||[]).filter(a=>a.type!=='rug'&&score(a)<=1).sort((a,b)=>score(a)-score(b))[0]||null}
export function transferStack(from,to,index){const s=from[index];if(!s)return false;const i=to.findIndex(a=>a?.id===s.id);if(i>=0){to[i].count+=s.count;from[index]=null;return true}const empty=to.indexOf(null);if(empty<0)return false;to[empty]={...s};from[index]=null;return true}
export class InteriorActions{
 constructor(engine){this.e=engine}
 get panel(){return document.querySelector('#objectpanel')}
 close(){this.panel.hidden=true;this.e.keys.clear()}
 open(title,text,actions=[]){const p=this.panel;p.querySelector('h2').textContent=title;p.querySelector('p').textContent=text;const c=p.querySelector('#objectactions');c.replaceChildren(...actions.map(([label,fn])=>{const b=document.createElement('button');b.textContent=label;b.onclick=async()=>{try{await fn()}catch(e){this.e.notice(e.message)}};return b}));p.hidden=false;this.e.keys.clear()}
 chest(key){const e=this.e,s=e.session;s.chests??={};const slots=s.chests[key]??=Array(36).fill(null);const items=e.inventory.slots,label=a=>e.inventory.items.get(a.id)?.name||a.id;this.open('Baú','Escolha uma pilha para transferir.',[...items.flatMap((a,i)=>a?[[ 'Guardar '+label(a)+' × '+a.count,()=>{transferStack(items,slots,i);e.inventory.draw(document.querySelector('#bar'));this.chest(key)}]]:[]),...slots.flatMap((a,i)=>a?[[ 'Retirar '+label(a)+' × '+a.count,()=>{transferStack(slots,items,i);e.inventory.draw(document.querySelector('#bar'));this.chest(key)}]]:[])])}
 async sleep(){const e=this.e;this.open('Dormir','Encerrar o dia?', [['Sim',async()=>{newDay(e.session);e.clockTick=0;e.schedules=await loadSchedules(e.assets,e.homes,e.session);await e.populate();this.close();await e.persistGame?.()}],['Não',()=>this.close()]])}
 async tv(){const e=this.e;const data=await localized(e.assets,'strings/stringsfromcsfiles');const entries=Object.entries(data).filter(([k,v])=>/^TV\.cs\./i.test(k)&&typeof v==='string');const pick=entries.filter(([k,v])=>/weather|forecast/i.test(k));this.open('Televisão','Selecione um canal.',[['Previsão do tempo',()=>this.open('Previsão do tempo',speechPages(pick[0]?.[1]||'Previsão ainda indisponível.',e.session.profile).map(p=>p.text).join('\n'))],['Desligar',()=>this.close()]])}
 async interact(){const e=this.e;if(!e.session)return false;const a=nearbyFurniture(e.player,e.map);if(a){
 if(a.id==='gift'&&!e.session.starterGift){if(!e.inventory.add('472',15)){e.notice('Inventário cheio.');return true}e.session.starterGift=true;e.map.furniture=e.map.furniture.filter(x=>x.id!=='gift');e.inventory.draw(document.querySelector('#bar'));e.notice('Presente inicial recebido.');return true}
 if(a.type==='bed'){await this.sleep();return true}
 if(a.type==='tv'||a.type==='television'||['1466','1680'].includes(a.id)){await this.tv();return true}
 if(a.type==='chest'){this.chest(e.map.path+':'+a.x+':'+a.y);return true}
 if(['chair','armchair','couch','bench','stool'].includes(a.type)){e.player.sitting=!e.player.sitting;e.notice(e.player.sitting?'Sentado.':'Em pé.');return true}
 if(['fireplace','lamp','sconce','torch'].includes(a.type)){e.session.furnitureSwitches??={};const k=e.map.path+':'+a.x+':'+a.y;e.session.furnitureSwitches[k]=!e.session.furnitureSwitches[k];a.lit=e.session.furnitureSwitches[k];e.notice(a.lit?'Aceso.':'Apagado.');return true}
 }
 for(const [x,y] of facingTiles(e.player,e.map))for(const l of e.map.layers){const p=e.map.tileProperties(l,x,y),action=String(p.Action||'');if(/^Message\s+/i.test(action)){const ref=action.slice(8).trim().replace(/^"|"$/g,'');const [file,key]=ref.replace(/\\/g,'/').split(':');if(key){const data=await localized(e.assets,file);if(typeof data[key]==='string'){this.open('',speechPages(data[key],e.session.profile).map(p=>p.text).join('\n'));return true}}}if(/^Chest\b/i.test(action)){this.chest(e.map.path+':'+x+':'+y);return true}}
 return false
 }
}
