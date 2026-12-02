import test from 'node:test';
import assert from 'node:assert/strict';
import {Assets} from '../src/assets.js';
import {Inventory} from '../src/inventory.js';
import {newDay,newSession,restoreSession} from '../src/session.js';
import {starterTools,loadCrops,seedDefinition,toolAction,growPlots,harvestAt,plotState,cropStage,readyCrop,drawPlots} from '../src/farming.js';

const seed='test_seed',produce='test_produce';
function data(overrides={}){
 return {Seasons:[0],DaysInPhase:[1,2],HarvestItemId:'(O)'+produce,SpriteIndex:0,RegrowDays:-1,NeedsWatering:true,...overrides};
}
function fixture(d,season='spring',path='maps/farm.xnb'){
 const inventory=new Inventory(new Assets()),session=newSession();
 session.season=season;
 for(const item of [...starterTools,{id:seed,category:-74},{id:produce}])inventory.items.set(item.id,item);
 inventory.ensureStarterTools(session);inventory.add(seed,2);
 const crops=new Map([[seed,d]]),map={path,w:8,h:8,tw:16,th:16,layers:[{name:'Back'}],tileProperties:()=>({Diggable:'T'}),blocked:()=>false};
 const use=(selected,x=2,y=2)=>{inventory.selected=selected;return toolAction({session,map,inventory,crops,x,y})};
 const plot=()=>plotState(session,map.path)['2:2'];
 const next=()=>{newDay(session);growPlots(session,crops)};
 const harvest=()=>harvestAt(session,map,inventory,crops,2,2);
 return {inventory,session,crops,map,use,plot,next,harvest};
}
test('numeric imported season enums normalize, including qualified seed and harvest IDs',async()=>{
 const assets=new Assets();
 assets.add('data/crops.json',new Blob([JSON.stringify({['(O)'+seed]:data({Seasons:[0,2,'Winter']})})]));
 const crops=await loadCrops(assets),d=crops.get(seed);
 assert.deepEqual(d.seasons,['spring','fall','winter']);
 assert.equal(d.harvest,produce);assert.equal(d.id,seed);
 assert.equal(seedDefinition(seed,data({Seasons:[99]})),null);
});
test('modern enum seed can be planted, watered, saved, grown and harvested',()=>{
 const f=fixture(seedDefinition(seed,data()));
 assert.equal(f.use(5).ok,false);assert.equal(f.inventory.slots[5].count,2);
 assert.equal(f.use(1).ok,true);
 assert.equal(f.use(5).ok,true);assert.equal(f.inventory.slots[5].count,1);
 assert.equal(f.use(5).ok,false);assert.equal(f.inventory.slots[5].count,1);
 f.next();assert.equal(f.plot().age,0);
 assert.equal(f.use(2).ok,true);
 const water=f.session.water;assert.equal(f.use(2).ok,false);assert.equal(f.session.water,water);
 f.next();assert.equal(f.plot().age,1);assert.equal(f.plot().watered,false);
 assert.equal(cropStage(f.plot(),f.crops.get(seed)),1);
 const restored=restoreSession(JSON.parse(JSON.stringify(f.session)));
 assert.equal(plotState(restored,f.map.path)['2:2'].age,1);
 assert.equal(f.harvest(),false);
 f.use(2);f.next();f.use(2);f.next();
 assert.equal(readyCrop(f.plot(),f.crops.get(seed)),true);
 assert.equal(f.harvest(),true);assert.equal(f.harvest(),false);
 assert.equal(f.inventory.slots.find(s=>s?.id===produce).count,1);
 assert.equal(f.plot().seed,undefined);
});
test('out-of-season planting does not consume seeds; sheltered plots work',()=>{
 const d=seedDefinition(seed,data()),f=fixture(d,'winter');
 f.use(1);assert.equal(f.use(5).ok,false);assert.equal(f.inventory.slots[5].count,2);
 const g=fixture(d,'winter','maps/greenhouse.xnb');g.use(1);assert.equal(g.use(5).ok,true);g.use(2);g.next();assert.equal(g.plot().age,1);
});
test('season transition marks incompatible crops dead instead of growing',()=>{
 const f=fixture(seedDefinition(seed,data()));
 f.use(1);f.use(5);f.use(2);f.session.day=28;f.next();
 assert.equal(f.session.season,'summer');assert.equal(f.plot().dead,true);assert.equal(f.plot().age,0);assert.equal(f.harvest(),false);
});
test('zero-length phases and non-water-dependent plants still progress',()=>{
 const f=fixture(seedDefinition(seed,data({DaysInPhase:[0,1],NeedsWatering:false})));
 f.use(1);f.use(5);assert.equal(cropStage(f.plot(),f.crops.get(seed)),1);f.next();assert.equal(f.harvest(),true);
});
test('repeated harvest waits for every regrowth day, even if longer than initial maturity',()=>{
 const f=fixture(seedDefinition(seed,data({DaysInPhase:[1],RegrowDays:3})));
 f.use(1);f.use(5);f.use(2);f.next();assert.equal(f.harvest(),true);assert.equal(f.harvest(),false);
 for(let i=0;i<2;i++){f.use(2);f.next();assert.equal(f.harvest(),false)}
 f.next();assert.equal(f.harvest(),false);f.use(2);f.next();assert.equal(f.harvest(),true);
});
test('missing crop catalog is reported and seed not consumed',async()=>{
 const f=fixture(seedDefinition(seed,data()));const empty=await loadCrops(new Assets());
 f.use(1);f.inventory.selected=5;
 const r=toolAction({session:f.session,map:f.map,inventory:f.inventory,crops:empty,x:2,y:2});
 assert.equal(r.ok,false);assert.match(r.message,/Catálogo/);assert.equal(f.inventory.slots[5].count,2);
});
test('full inventory leaves mature crop available for later harvest',()=>{
 const f=fixture(seedDefinition(seed,data({DaysInPhase:[1]})));
 f.use(1);f.use(5);f.use(2);f.next();
 f.inventory.slots=f.inventory.slots.map(s=>s||{id:'filler',count:1});
 assert.equal(f.harvest(),false);assert.equal(readyCrop(f.plot(),f.crops.get(seed)),true);
 f.inventory.slots[11]=null;assert.equal(f.harvest(),true);
});
test('render stage changes after growth',()=>{
 const f=fixture(seedDefinition(seed,data()));
 f.use(1);f.use(5);const frames=[],ctx={drawImage(...args){frames.push(args[1])}},texture={width:128,height:32};
 const draw=()=>drawPlots(ctx,f.map,f.session,f.crops,{crops:texture},{x:0,y:0,w:160,h:160},true);
 draw();f.use(2);f.next();draw();assert.equal(frames.length,2);assert.notEqual(frames[0],frames[1]);
});
test('missing art does not hide a planted crop',()=>{
 const f=fixture(seedDefinition(seed,data()));
 f.use(1);f.use(5);const marks=[],ctx={fillRect(...args){marks.push(args)}};
 drawPlots(ctx,f.map,f.session,f.crops,{}, {x:0,y:0,w:160,h:160},true);
 assert.ok(marks.length>0);
});
test('temporarily unavailable crop definitions preserve existing plot progress',()=>{
 const f=fixture(seedDefinition(seed,data()));
 f.use(1);f.use(5);f.use(2);growPlots(f.session,new Map());
 assert.equal(f.plot().seed,seed);assert.equal(f.plot().age,0);assert.equal(f.plot().watered,true);
});
