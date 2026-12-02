// Independent expedition services: recovery, equipment and mineral processing.
// No game-specific coordinates, encounter tables or graphics.
import {chooseResource,resourceItems} from './item-resources.js';
export const MAX_HEALTH=100;
export const expeditionEquipment=[
 {id:'vale:survey-blade',name:'Lâmina de exploração',tool:true,weapon:true,damage:3,price:240,sprite:null,color:'#b9c2d0',description:'Arma de curto alcance para expedições.'},
 {id:'vale:steel-blade',name:'Lâmina reforçada',tool:true,weapon:true,damage:5,price:680,sprite:null,color:'#9daebb',description:'Lâmina resistente para galerias profundas.'}
];
export function expeditionStats(session){
 const s=session.expedition??={};
 s.stats??={};
 for(const key of ['mined','defeated','opened','visits'])s.stats[key]=Math.max(0,Number(s.stats[key])||0);
 s.rewards??={};s.pickStrength=Math.max(1,Math.min(3,Number(s.pickStrength)||1));
 session.health=Math.max(0,Math.min(MAX_HEALTH,Number.isFinite(session.health)?session.health:MAX_HEALTH));
 return s.stats;
}
export function recoverExpedition(session,knockout=false){
 expeditionStats(session);
 session.health=MAX_HEALTH;session.energy=Math.max(session.energy??270,knockout?80:135);
 if(knockout){session.money=Math.max(0,(session.money||0)-Math.min(80,Math.floor((session.money||0)*.1)));session.expedition.stats.knockouts=(session.expedition.stats.knockouts||0)+1}
}
function consume(inventory,index){
 if(--inventory.slots[index].count===0)inventory.slots[index]=null;
}
export function processGeode(session,inventory,index){
 const stack=inventory.slots[index],item=stack&&inventory.items.get(stack.id);
 if(!item||!resourceItems(inventory,'geode').some(i=>i.id===item.id))return {ok:false,message:'Selecione um geodo.'};
 if((session.money||0)<20)return {ok:false,message:'Você precisa de 20g.'};
 const stats=expeditionStats(session);
 const result=chooseResource(inventory,'crystal',[session.seed,stats.opened,stack.id].join(':'))||chooseResource(inventory,'ore',stats.opened)||inventory.items.get('vale:jade');
 if(!result)return {ok:false,message:'Não há minerais disponíveis.'};
 // Atomic inventory change: a single geode can free the slot needed for its mineral.
 const old=inventory.slots.map(s=>s&&{...s});
 consume(inventory,index);
 if(!inventory.add(result.id,1)){inventory.slots=old;return {ok:false,message:'Inventário cheio.'}}
 session.money-=20;stats.opened++;
 return {ok:true,itemId:result.id,message:'Geodo aberto: '+result.name+'.'};
}
export function buyExpeditionEquipment(session,inventory,id){
 const item=expeditionEquipment.find(i=>i.id===id);if(!item)return {ok:false,message:'Equipamento indisponível.'};
 if(inventory.slots.some(s=>s?.id===id))return {ok:false,message:'Você já possui este equipamento.'};
 if((session.money||0)<item.price)return {ok:false,message:'Dinheiro insuficiente.'};
 if(!inventory.add(id,1))return {ok:false,message:'Inventário cheio.'};
 session.money-=item.price;return {ok:true,message:item.name+' adquirido.'};
}
export function upgradePick(session){
 expeditionStats(session);const state=session.expedition,price=state.pickStrength*300;
 if(state.pickStrength>=3)return {ok:false,message:'Picareta no nível máximo.'};
 if((session.money||0)<price)return {ok:false,message:'Dinheiro insuficiente.'};
 session.money-=price;state.pickStrength++;return {ok:true,message:'Picareta reforçada: nível '+state.pickStrength+'.'};
}
export function claimGalleryReward(session,inventory,level){
 expeditionStats(session);const state=session.expedition;
 if(!state.rooms?.[level]?.cleared||state.rewards[level]||level%4!==0)return {ok:false,message:'Recompensa indisponível.'};
 const item=chooseResource(inventory,'crystal',[session.seed,level].join(':'))||inventory.items.get('vale:jade');
 if(item&&!inventory.add(item.id,2))return {ok:false,message:'Inventário cheio.'};
 state.rewards[level]=true;session.money=(session.money||0)+level*15;
 return {ok:true,message:'Suprimentos e '+level*15+'g recebidos!'};
}
