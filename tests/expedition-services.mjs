import test from 'node:test';
import assert from 'node:assert/strict';
import {Inventory,catalogEntries} from '../src/inventory.js';
import {newSession,newDay,restoreSession} from '../src/session.js';
import {expeditionEquipment,expeditionStats,processGeode,buyExpeditionEquipment,upgradePick,recoverExpedition,claimGalleryReward} from '../src/expedition-services.js';
import {mineItems,mineState,makeMineMap,mineHit,mineInteraction,collectMineLoot,mineLevel,minePath,roomState,LAST_GALLERY,tickMine} from '../src/expedition.js';
import {starterTools} from '../src/farming.js';
const items=catalogEntries({'A':{Name:'Geode',SpriteIndex:1},'B':{Name:'Quartz',SpriteIndex:2},'C':{Name:'Stone',SpriteIndex:3},'D':{Name:'Shell',SpriteIndex:4}});
function setup(){
 const session=newSession({},10),inventory=new Inventory({texture:()=>null});
 for(const i of [...items,...mineItems,...starterTools,...expeditionEquipment])inventory.items.set(i.id,i);
 inventory.ensureStarterTools(session);inventory.selected=3;
 return {session,inventory};
}
const at=p=>({x:p.x*16+8,y:p.y*16+8});
test('40 levels, valid paths and expansion of old completed saves',()=>{
 const {session}=setup(),s=mineState(session);s.unlocked=8;
 s.rooms[8]={...roomState(session,8),cleared:true,nodes:[],guards:[],broken:2}; // old completed eighth room
 const m=makeMineMap(session,8);assert.deepEqual(mineInteraction(session,m,at(m.next)),{kind:'next',level:9});
 assert.equal(s.unlocked,9);assert.equal(makeMineMap(session,9).level,9);
 assert.equal(mineLevel(minePath(LAST_GALLERY)),40);assert.equal(mineLevel('expedition:41'),0);
});
test('gear purchase and upgrades only deduct money when successful; weapon attacks drop collectible loot',()=>{
 const f=setup(),s=f.session,i=f.inventory;
 assert.equal(buyExpeditionEquipment(s,i,'vale:survey-blade').ok,true);assert.equal(s.money,260);
 assert.equal(buyExpeditionEquipment(s,i,'vale:survey-blade').ok,false);assert.equal(s.money,260);
 const m=makeMineMap(s,1),g=m.expedition.guards[0];i.selected=i.slots.findIndex(a=>a?.id==='vale:survey-blade');
 assert.equal(mineHit({...f,map:m,x:g.x,y:g.y}).ok,true);
 assert.equal(m.expedition.guards.length,0);assert.equal(expeditionStats(s).defeated,1);
 const d=m.expedition.drops[0];assert.equal(d.itemId,'D');assert.equal(mineInteraction(s,m,at(d)).kind,'loot');
 assert.equal(collectMineLoot(m,i,d).ok,true);assert.equal(collectMineLoot(m,i,d).ok,false);
 assert.equal(i.slots.find(a=>a?.id==='D').count,1);
 assert.equal(upgradePick(s).ok,false);s.money=400;assert.equal(upgradePick(s).ok,true);assert.equal(s.expedition.pickStrength,2);
});
test('geode opening uses local mineral, preserves funds and inventory on full slots',()=>{
 const {session:s,inventory:i}=setup();i.add('A',2);
 const index=i.slots.findIndex(a=>a?.id==='A');i.slots=i.slots.map(a=>a||{id:'C',count:1});
 assert.equal(processGeode(s,i,index).ok,false);assert.equal(s.money,500);assert.equal(i.slots[index].count,2);
 i.slots[index].count=1;
 assert.equal(processGeode(s,i,index).ok,true);assert.equal(s.money,480);assert.equal(i.slots[index].id,'B');assert.equal(expeditionStats(s).opened,1);
});
test('milestone reward can only be claimed once and survives saves',()=>{
 const {session,inventory}=setup(),state=mineState(session);state.unlocked=4;roomState(session,4).cleared=true;
 assert.equal(claimGalleryReward(session,inventory,4).ok,true);
 assert.equal(session.money,560);assert.equal(inventory.slots.find(a=>a?.id==='B').count,2);
 const restored=restoreSession(JSON.parse(JSON.stringify(session)));
 assert.equal(claimGalleryReward(restored,inventory,4).ok,false);
});
test('health separate from stamina; knockout recovery and daily health reset',()=>{
 const {session}=setup(),m=makeMineMap(session,1);
 m.expedition.nodes=[];m.expedition.guards=[{id:0,x:4,y:5,hp:2,cooldown:0,species:'burrower'}];
 session.health=5;session.energy=50;assert.equal(tickMine(session,m,at({x:5,y:5}),1),true);
 assert.equal(session.health,0);assert.equal(session.energy,50);recoverExpedition(session,true);
 assert.equal(session.health,100);assert.equal(session.energy,80);assert.equal(session.money,450);
 session.health=30;newDay(session);assert.equal(session.health,100);
});
test('cleared gallery can be replenished once per day without resetting rewards or orphaning loot',async()=>{
 const {renewGallery}=await import('../src/expedition.js'),{session,inventory}=setup(),state=mineState(session);
 state.unlocked=4;const old=roomState(session,4);old.cleared=true;old.nodes=[];old.guards=[];old.broken=2;
 old.drops=[{id:0,x:3,y:4,itemId:'D',count:1}];
 assert.equal(renewGallery(session,4).ok,false);
 old.drops=[];claimGalleryReward(session,inventory,4);
 assert.equal(renewGallery(session,4).ok,true);
 assert.ok(state.rooms[4].nodes.length>0);assert.ok(state.rooms[4].guards.length>0);
 assert.equal(state.rooms[4].cleared,true);assert.equal(state.rewards[4],true);
 assert.equal(renewGallery(session,4).ok,false);
 assert.equal(state.unlocked,4);newDay(session);assert.equal(renewGallery(session,4).ok,true);
});
