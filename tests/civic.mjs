import test from 'node:test';
import assert from 'node:assert/strict';
import {Assets} from '../src/assets.js';
import {Inventory} from '../src/inventory.js';
import {TileMap} from '../src/map.js';
import {EventPlayer} from '../src/events.js';
import {Engine} from '../src/engine.js';
import {newSession,newDay,restoreSession} from '../src/session.js';
import {civicItems,civicState,attachCivicObjects,civicTarget,collectBin,makeSearch,tickSearch,searchMotion,donateMaterial,questLog,claimQuest,civicScene,drawCivic} from '../src/civic.js';
const item=civicItems[0],session=()=>newSession({},77);
function fixture(path='maps/town.tmx',props={}){
 const w=10,h=10,gids=Array(w*h).fill(1),cellProps=new Map(Object.entries(props).map(([xy,p])=>{const [x,y]=xy.split(':').map(Number);return [y*w+x,p]}));
 return Object.assign(new TileMap(),{path,w,h,tw:16,th:16,sets:[],warps:[],layers:[{name:'Back',w,h,gids,cellProps}]});
}
function bag(){const i=new Inventory(new Assets());i.items.set(item.id,item);return i}
const lookup=(s,id)=>questLog(s).find(q=>q.id===id);
test('map action metadata recognizes bin and board, including case and touch action',()=>{
 const m=fixture('maps/town.tmx',{'3:4':{Action:'Garbage Town 2'},'4:4':{action:'Garbage Town 2'},'6:6':{TouchAction:'TrashCan 3'},'4:5':{Action:'CivicBoard'}});
 attachCivicObjects(m);
 assert.equal(m.civicObjects.length,4);
 assert.equal(m.civicObjects[0].key,m.civicObjects[1].key);
 assert.equal(civicTarget({x:56,y:56,dir:0},m).kind,'bin');
 assert.equal(civicTarget({x:72,y:104,dir:3},m).kind,'board');
});
test('default stations are original, reachable and do not replace existing objects',()=>{
 const m=fixture();attachCivicObjects(m,{hasHall:false});
 assert.equal(m.civicObjects.filter(o=>o.kind==='bin').length,3);
 assert.equal(m.civicObjects.filter(o=>o.kind==='board').length,1);
 for(const o of m.civicObjects)assert.equal(m.blocked(o.x*16+8,o.y*16+8),false);
 const old=m.civicObjects;attachCivicObjects(m);assert.equal(m.civicObjects,old);
});
test('community hall without actions obtains an original donation board',()=>{
 const m=fixture('maps/communitycenter.xnb');attachCivicObjects(m);
 assert.equal(m.civicObjects.length,1);assert.equal(m.civicObjects[0].kind,'board');
});
test('collection once per object per game day; full bag does not consume opportunity',()=>{
 const s=session(),i=bag(),o={key:'bin'};
 i.slots.fill({id:'filler',count:1});assert.equal(collectBin(s,i,o).ok,false);assert.equal(civicState(s).collections,0);
 i.slots[0]=null;assert.equal(collectBin(s,i,o).ok,true);
 assert.equal(collectBin(s,i,o).ok,false);
 newDay(s);assert.equal(collectBin(s,i,o).ok,true);
 assert.equal(i.slots[0].count,2);
});
test('search animation impact fires once even at low frame rate',()=>{
 const a=makeSearch({path:'map'},{key:'bin'},100),calls=[];
 assert.equal(searchMotion(a,100),0);assert.ok(searchMotion(a,430)>.99);
 assert.equal(tickSearch(a,200,()=>calls.push(1)),a);assert.equal(calls.length,0);
 tickSearch(a,400,()=>calls.push(1));assert.equal(calls.length,1);
 tickSearch(a,500,()=>calls.push(1));assert.equal(calls.length,1);
 assert.equal(tickSearch(a,800,()=>calls.push(1)),null);
 assert.ok(searchMotion(a,800)<.001);
});
test('community donations consume only salvage; completion and claim are persistent',()=>{
 const s=session(),i=bag();
 assert.equal(donateMaterial(s,i).ok,false);i.add(item.id,4);
 for(let n=0;n<3;n++)assert.equal(donateMaterial(s,i).ok,true);
 assert.equal(donateMaterial(s,i).ok,false);assert.equal(i.slots[0].count,1);
 assert.equal(lookup(s,'neighborhood').current,3);
 const before=s.money;assert.equal(claimQuest(s,'neighborhood'),true);assert.equal(s.money,before+100);
 const restored=restoreSession(JSON.parse(JSON.stringify(s)));
 assert.equal(claimQuest(restored,'neighborhood'),false);assert.equal(restored.money,before+100);
});
test('quest progress follows recovery and existing mine completion without double rewards',()=>{
 const s=session(),i=bag();assert.equal(claimQuest(s,'recovery'),false);
 for(let n=0;n<3;n++)collectBin(s,i,{key:String(n)});
 assert.equal(lookup(s,'recovery').current,3);assert.equal(claimQuest(s,'recovery'),true);assert.equal(claimQuest(s,'recovery'),false);
 s.expedition={rooms:{1:{cleared:true}}};assert.equal(claimQuest(s,'explorer'),true);
});
test('scene state selects welcome once then completion when all materials delivered',()=>{
 const s=session(),m=fixture('maps/communitycenter.xnb');attachCivicObjects(m);
 assert.equal(civicScene(s,m).id,'welcome');civicState(s).scenes.welcome=true;assert.equal(civicScene(s,m),null);
 civicState(s).donated=3;assert.equal(civicScene(s,m).id,'finished');civicState(s).scenes.finished=true;assert.equal(civicScene(s,m),null);
});
function sceneFixture(){
 const elements={canvas:{},strong:{},p:{},button:{}},el={hidden:true,querySelector:s=>elements[s]},e={running:true,keys:new Set(['w']),cutscene:false,eventCamera:null};
 return {elements,el,e,player:new EventPlayer(e,el)};
}
test('original cutscene advances pages, locks movement, then cleans up',async()=>{
 const f=sceneFixture(),promise=f.player.playOriginalScene({focus:{x:16,y:32},pages:['A','B']});
 assert.equal(f.e.cutscene,true);assert.equal(f.elements.p.textContent,'A');assert.equal(f.e.keys.size,0);
 f.elements.button.onclick();await Promise.resolve();assert.equal(f.elements.p.textContent,'B');
 f.elements.button.onclick();assert.equal(await promise,true);assert.equal(f.e.cutscene,false);assert.equal(f.el.hidden,true);assert.equal(f.e.eventCamera,null);
});
test('canceled scene never reports completion',async()=>{
 const f=sceneFixture(),promise=f.player.playOriginalScene({pages:['A']});
 f.player.cancelOriginalScene();assert.equal(await promise,false);assert.equal(f.e.cutscene,false);
});
test('engine routes interaction through animation rather than instant inventory grant',async()=>{
 const s=session(),m=fixture('maps/town.tmx',{'3:4':{Action:'Garbage 5'}});attachCivicObjects(m);
 const e=new Engine({getContext:()=>({})},new Assets(),{},()=>{},()=>false);e.session=s;e.map=m;e.inventory=bag();e.player={x:56,y:56,dir:0};e.running=true;
 await e.interact();assert.ok(e.searchAction);assert.equal(e.inventory.slots[0],null);
 const a=e.searchAction;tickSearch(a,a.start+300,()=>collectBin(s,e.inventory,a.target));assert.equal(e.inventory.slots[0].count,1);
});
test('rendering original board and search effect needs no imported sprites',()=>{
 const m=fixture('maps/town.tmx'),s=session(),rects=[];attachCivicObjects(m,{hasHall:false});
 const ctx={fillRect(...a){rects.push(a)},fillText(){}};
 const a=makeSearch(m,m.civicObjects.find(o=>o.kind==='bin'),0);
 drawCivic(ctx,m,s,{x:0,y:0,w:200,h:200},330,a);
 assert.ok(rects.length>5);
});
test('mouse interaction checks clicked coordinates and adjacency',()=>{
 const e=new Engine({getContext:()=>({})},new Assets(),{},()=>{},()=>false);
 e.map=fixture('maps/town.tmx',{'3:4':{Action:'Garbage 1'}});attachCivicObjects(e.map);
 e.camera={x:0,y:0};e.renderScale=3;e.player={x:56,y:56,dir:1};
 assert.equal(e.civicClick(56*3,72*3),true);assert.equal(e.player.dir,0);
 assert.equal(e.civicClick(88*3,72*3),false);
 e.player.x=8;assert.equal(e.civicClick(56*3,72*3),false);
});
