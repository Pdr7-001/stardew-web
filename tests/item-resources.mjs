import test from 'node:test';
import assert from 'node:assert/strict';
import {Inventory,catalogEntries} from '../src/inventory.js';
import {spriteRect} from '../src/item-sprites.js';
import {resourceItems,depositResource} from '../src/item-resources.js';
import {mineItems,makeMineMap,prepareMineSprites,mineHit,mineState,mineGoal} from '../src/expedition.js';
import {collectBin,civicItems,civicState,donateMaterial} from '../src/civic.js';
import {newSession,newDay,restoreSession} from '../src/session.js';
import {starterTools} from '../src/farming.js';

const image={width:64,height:64},other={width:32,height:64};
const assets={texture:s=>s,image:async s=>s==='custom/minerals'?other:image};
const items=catalogEntries({
 '2':{Name:'Stone',DisplayName:'Pedra',SpriteIndex:-1},
 '4':{Name:'Geode',DisplayName:'Geodo',SpriteIndex:'5',Texture:'custom/minerals'},
 '5':{Name:'Copper Ore',DisplayName:'Minério de cobre',SpriteIndex:6},
 '6':{Name:'Scrap',DisplayName:'Sucata',SpriteIndex:7},
 '7':{Name:'Broken Glass',DisplayName:'Vidro quebrado',SpriteIndex:8}
});
function setup(){
 const inventory=new Inventory(assets),session=newSession({},1234);
 for(const i of [...starterTools,...mineItems,...civicItems,...items])inventory.items.set(i.id,i);
 inventory.ensureStarterTools(session);inventory.selected=3;
 return {inventory,session,map:makeMineMap(session,1)};
}
test('catalog handles numeric strings, negative default indexes, custom sheets and local names',async()=>{
 const f=setup(),geode=f.inventory.items.get('4'),stone=f.inventory.items.get('2');
 assert.equal(geode.sprite,5);assert.equal(stone.sprite,2);
 assert.equal(geode.name,'Geodo');assert.equal(geode.internalName,'Geode');assert.equal(geode.texture,'custom/minerals');
 const sprite=await f.inventory.prepareSprite(geode);
 assert.deepEqual(sprite,{image:other,x:16,y:32,w:16,h:16});
 assert.equal(await f.inventory.prepareSprite(geode),sprite);
 assert.equal(spriteRect({sprite:99},image),null);
 assert.deepEqual(spriteRect({sprite:3,big:true},image),{x:48,y:0,w:16,h:32});
 const calls=[],ctx={drawImage(...args){calls.push(args)},clearRect(){}};
 await f.inventory.icon({width:32,height:32,getContext:()=>ctx},geode);
 assert.deepEqual(calls[0],[other,16,32,16,16,0,0,32,32]);
});
test('mining rewards use actual catalogue entries and the world uses the same source rectangle',async()=>{
 const f=setup();await prepareMineSprites(f.map,f.inventory,f.session);
 const n=f.map.expedition.nodes.find(n=>n.id===0),item=depositResource(f.inventory,n,1,f.session.seed);
 assert.equal(item.id,'4');assert.deepEqual(f.map.depositSprites.get(n.id),await f.inventory.prepareSprite(item));
 const result=mineHit({...f,x:n.x,y:n.y});
 assert.equal(result.ok,true);assert.equal(result.itemId,item.id);
 assert.equal(f.inventory.slots.find(s=>s?.id==='4').count,1);assert.equal(f.map.depositSprites.has(n.id),false);
 assert.equal(f.map.expedition.broken,1);
 assert.equal(mineGoal(f.map.expedition),false);
 assert.deepEqual(resourceItems(f.inventory,'geode').map(x=>x.id),['4']);
});
test('bin rewards select real local entries, can be donated, and save the collection state',()=>{
 const f=setup(),bin={key:'test:bin'},item=collectBin(f.session,f.inventory,bin);
 assert.ok(['6','7'].includes(item.itemId));assert.equal(item.ok,true);
 assert.equal(collectBin(f.session,f.inventory,bin).ok,false);
 assert.equal(civicState(f.session).recovered[item.itemId],1);
 const s=restoreSession(JSON.parse(JSON.stringify(f.session)));
 assert.equal(donateMaterial(s,f.inventory).ok,true);
 assert.equal(civicState(s).donated,1);assert.equal(civicState(s).recovered[item.itemId],0);
 assert.equal(donateMaterial(s,f.inventory).ok,false);
 newDay(s);assert.equal(collectBin(s,f.inventory,bin).ok,true);
});
test('missing image is visible, rather than an empty slot',async()=>{
 const inventory=new Inventory({texture:()=>null}),ctx={fillRect(...args){this.rects.push(args)},rects:[]};
 await inventory.icon({width:32,height:32,getContext:()=>ctx},{id:'missing',name:'Missing',sprite:0});
 assert.ok(ctx.rects.length>2);
});
test('legacy custom resources remain in old inventory saves',()=>{
 const f=setup();
 const old=[{id:'vale:slate',count:3},{id:'vale:salvage',count:2}];
 f.inventory.restore(old);
 assert.deepEqual(f.inventory.slots.slice(0,2),old);
 assert.equal(donateMaterial(f.session,f.inventory).ok,true);
 assert.equal(f.inventory.slots[1].count,1);
});
test('generated galleries have accessible routes to exits and each deposit or creature',async()=>{
 const {galleryReachable}=await import('../src/expedition.js');
 for(let seed=0;seed<80;seed++){
  const session=newSession({},seed);mineState(session).unlocked=8;
  for(let level=1;level<=8;level++){
   const m=makeMineMap(session,level);
   assert.ok(galleryReachable(m.walls,m.expedition,m.w,m.h),'seed '+seed+', level '+level);
  }
 }
});
