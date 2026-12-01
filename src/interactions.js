import {growPlots} from './farming.js';
import {drawGrid,slotButton} from './interface.js';import {shopAction,shopOpen,getShop,stockEntries,buyItem} from './shops.js';import {interiorDoor} from './world.js';
import {newDay} from './session.js';import {loadSchedules} from './schedule.js';import {localized,speechPages} from './speech.js';import {facingTiles} from './world.js';
export function nearbyFurniture(player,map){const tx=Math.floor(player.x/map.tw),ty=Math.floor(player.y/map.th),front=facingTiles(player,map);const score=a=>{const w=Math.max(1,a.hit?.[0]||Math.ceil(a.w/16)||1),h=Math.max(1,a.hit?.[1]||1);const dx=Math.max(a.x-tx,0,tx-(a.x+w-1)),dy=Math.max(a.y-h+1-ty,0,ty-a.y);return dx+dy};return (map.furniture||[]).filter(a=>a.type!=='rug'&&score(a)<=1).sort((a,b)=>score(a)-score(b))[0]||null}
export function transferStack(from,to,index){const s=from[index];if(!s)return false;const i=to.findIndex(a=>a?.id===s.id);if(i>=0){to[i].count+=s.count;from[index]=null;return true}const empty=to.indexOf(null);if(empty<0)return false;to[empty]={...s};from[index]=null;return true}
export class InteriorActions{
 constructor(engine){this.e=engine}
 get panel(){return document.querySelector('#objectpanel')}
 close(){this.panel.hidden=true;this.e.keys.clear()}
 open(title,text,actions=[]){const p=this.panel;p.querySelector('h2').textContent=title;p.querySelector('p').textContent=text;const c=p.querySelector('#objectactions');c.className='';c.replaceChildren(...actions.map(([label,fn])=>{const b=document.createElement('button');b.textContent=label;b.onclick=async()=>{try{await fn()}catch(e){this.e.notice(e.message)}};return b}));p.hidden=false;this.e.keys.clear()}
 chest(key){const e=this.e,s=e.session;s.chests??={};const slots=s.chests[key]??=Array(36).fill(null),items=e.inventory.slots;
 this.open('Baú','');const c=this.panel.querySelector('#objectactions');c.className='chest-layout';const upper=document.createElement('div'),lower=document.createElement('div'),label=document.createElement('h3');upper.className=lower.className='slot-grid';label.textContent='Inventário';c.append(upper,label,lower);
 const update=()=>{e.inventory.draw(document.querySelector('#bar'));this.chest(key)};drawGrid(upper,e.inventory,slots,i=>{if(transferStack(slots,items,i))update()});drawGrid(lower,e.inventory,items,i=>{if(transferStack(items,slots,i))update()},{numbers:true})}
 async shop(spec){const e=this.e;if(!shopOpen(spec,e.player,e.session)){e.notice('A loja está fechada neste horário.');return}const shop=await getShop(e.assets,spec.ids);if(!shop){e.notice('Dados da loja não reconhecidos.');return}const stock=stockEntries(shop.data,e.inventory,e.session),key=shop.id+':'+e.session.year+':'+e.session.season+':'+e.session.day;
 this.open(shop.id,'Saldo: '+e.session.money+'g');const c=this.panel.querySelector('#objectactions');c.className='shop-list';
 for(const entry of stock){const item=e.inventory.items.get(entry.id),used=e.session.shopPurchases?.[key+':'+entry.key]||0;if(used>=entry.stock)continue;const b=document.createElement('button'),icon=document.createElement('canvas'),label=document.createElement('span');icon.width=icon.height=32;label.textContent=item.name+' — '+entry.price+'g';b.append(icon,label);e.inventory.icon(icon,item).catch(console.warn);b.onclick=()=>{if(buyItem(e.inventory,e.session,entry,key)){e.inventory.draw(document.querySelector('#bar'));this.shop(spec)}else e.notice('Saldo insuficiente ou inventário cheio. ')};c.append(b)}
 if(!c.children.length)c.textContent='Nenhum item disponível para as condições atuais.'}

 async sleep(){const e=this.e;this.open('Dormir','Encerrar o dia?', [['Sim',async()=>{newDay(e.session);if(e.crops)growPlots(e.session,e.crops);e.clockTick=0;e.schedules=await loadSchedules(e.assets,e.homes,e.session);await e.populate();this.close();await e.persistGame?.()}],['Não',()=>this.close()]])}
 async tv(){const e=this.e;const data=await localized(e.assets,'strings/stringsfromcsfiles');const entries=Object.entries(data).filter(([k,v])=>/^TV\.cs\./i.test(k)&&typeof v==='string');const pick=entries.filter(([k,v])=>/weather|forecast/i.test(k));this.open('Televisão','Selecione um canal.',[['Previsão do tempo',()=>this.open('Previsão do tempo',speechPages(pick[0]?.[1]||'Previsão ainda indisponível.',e.session.profile).map(p=>p.text).join('\n'))],['Desligar',()=>this.close()]])}
 async interact(){const e=this.e;if(!e.session)return false;for(const [x,y] of facingTiles(e.player,e.map)){const door=interiorDoor(e.map,x,y,e.session);if(door){if(door==='locked')e.notice('Você ainda precisa ganhar a amizade dos moradores.');return true}for(const l of e.map.layers){const p=e.map.tileProperties(l,x,y),spec=shopAction(p.Action,e.map.path);if(spec){await this.shop(spec);return true}}}const a=nearbyFurniture(e.player,e.map);if(a){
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
