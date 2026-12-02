import test from 'node:test';
import assert from 'node:assert/strict';
import {mineLevel,minePath,mineEntranceName,mineState,roomState,makeMineMap,mineHit,mineGoal,mineInteraction,tickMine,attachMineEntrance,returnSurfacePath,mineItems,LAST_GALLERY} from '../src/expedition.js';
import {Inventory} from '../src/inventory.js';
import {Assets} from '../src/assets.js';
import {Engine} from '../src/engine.js';
import {Player} from '../src/player.js';
import {starterTools} from '../src/farming.js';
import {newSession,restoreSession} from '../src/session.js';

const session=()=>newSession({},123);
function setup(){
 const s=session(),i=new Inventory(new Assets());
 for(const item of [...starterTools,...mineItems])i.items.set(item.id,item);
 i.ensureStarterTools(s);i.selected=3;
 return {session:s,inventory:i,map:makeMineMap(s,1)};
}
const hit=(f,t)=>mineHit({...f,x:t.x,y:t.y});
const playerAt=(p)=>({x:p.x*16+8,y:p.y*16+8});
test('original expedition rooms are deterministic, unique, bounded and have free access',()=>{
 const a=session(),b=session();for(let level=1;level<=LAST_GALLERY;level++){
  mineState(a).unlocked=level;mineState(b).unlocked=level;
  const m=makeMineMap(a,level),r=roomState(b,level);
  assert.deepEqual(m.expedition,r);
  assert.equal(m.blocked(8,8),true);
  for(const p of [m.entry,m.exit,m.next])assert.equal(m.blocked(...Object.values(playerAt(p))),false);
  const all=[...r.nodes,...r.guards].map(p=>p.x+':'+p.y);
  assert.equal(new Set(all).size,all.length);
  assert.equal(r.nodes.some(n=>n.x===9),false);
 }
 assert.notDeepEqual(roomState(a,1).nodes,roomState(a,2).nodes);
 assert.equal(mineLevel('expedition:99'),0);
});
test('catalog recognizes only intended cave aliases; locked levels cannot be entered',()=>{
 assert.equal(mineEntranceName('Maps/Mine.xnb'),true);
 assert.equal(mineEntranceName('Farm_Mining'),false);
 assert.throws(()=>makeMineMap(session(),2),/fechada/);
});
test('pickaxe extracts deposits, removes collision, stores resources and spends energy',()=>{
 const f=setup(),n=f.map.expedition.nodes[0],px=n.x*16+8,py=n.y*16+8;
 assert.equal(f.map.blocked(px,py),true);
 assert.equal(hit(f,n).ok,true);
 assert.equal(f.map.blocked(px,py),false);
 assert.equal(f.map.expedition.broken,1);
 assert.equal(f.inventory.slots.some(s=>s?.id===n.kind),true);
 assert.equal(f.session.energy,268);
});
test('full bag preserves deposit, health and energy; wrong tool does not mine',()=>{
 const f=setup(),n=f.map.expedition.nodes[0];
 f.inventory.slots=f.inventory.slots.map(s=>s||{id:'filler',count:1});
 assert.equal(hit(f,n).ok,false);assert.equal(n.hp,1);assert.equal(f.session.energy,270);
 f.inventory.selected=0;assert.equal(hit(f,n).ok,false);assert.equal(f.map.expedition.broken,0);
});
test('portal waits for monsters and two deposits, then unlocks next gallery',()=>{
 const f=setup(),near=playerAt(f.map.next),room=f.map.expedition;
 assert.equal(mineInteraction(f.session,f.map,near).kind,'notice');
 hit(f,room.nodes[0]);hit(f,room.nodes[0]);assert.equal(mineGoal(room),false);
 assert.equal(mineInteraction(f.session,f.map,near).kind,'notice');
 const g=room.guards[0];while(g.hp>0)assert.equal(hit(f,g).ok,true);
 assert.equal(mineGoal(room),true);
 assert.deepEqual(mineInteraction(f.session,f.map,near),{kind:'next',level:2});
 assert.equal(mineState(f.session).unlocked,2);
 assert.equal(makeMineMap(f.session,2).level,2);
});
test('always possible to leave before finishing, and final gallery completes',()=>{
 const f=setup();assert.equal(mineInteraction(f.session,f.map,playerAt(f.map.exit)).kind,'exit');
 mineState(f.session).unlocked=LAST_GALLERY;
 const m=makeMineMap(f.session,LAST_GALLERY);m.expedition.guards=[];m.expedition.broken=2;
 assert.deepEqual(mineInteraction(f.session,m,playerAt(m.next)),{kind:'exit',complete:true});
});
test('sentinels move toward player and reduce energy at close range with cooldown',()=>{
 const f=setup(),r=f.map.expedition;r.nodes=[];r.guards=[{x:5,y:5,hp:2,cooldown:0}];
 const p=playerAt({x:8,y:5});
 tickMine(f.session,f.map,p,1);assert.equal(r.guards[0].x,6);
 tickMine(f.session,f.map,p,1);assert.equal(r.guards[0].x,7);
 tickMine(f.session,f.map,p,1);assert.equal(f.session.energy,267);
 tickMine(f.session,f.map,p,.1);assert.equal(f.session.energy,267);
 f.session.energy=1;assert.equal(tickMine(f.session,f.map,p,1),true);
});
test('save round trip preserves resources, damaged monsters, progress and exit point',()=>{
 const f=setup(),r=f.map.expedition;hit(f,r.nodes[0]);hit(f,r.guards[0]);
 mineState(f.session).returnPoint={path:'maps/mountain.tmx',x:3,y:2};
 const restored=restoreSession(JSON.parse(JSON.stringify(f.session)));
 assert.deepEqual(makeMineMap(restored,1).expedition,r);
 assert.equal(mineState(restored).returnPoint.x,3);
});
test('entry fallback is on a connected, walkable map region and never duplicates existing entry',()=>{
 const m={path:'maps/mountain.tmx',w:9,h:9,tw:16,th:16,warps:[],npcDoors:[],doorAt:()=>null,warpAt:()=>null,blocked:(px,py)=>{const x=Math.floor(px/16),y=Math.floor(py/16);return x<1||x>7||y<1||y>7||x===6}};
 attachMineEntrance(m);assert.ok(m.mineAccess);assert.ok(m.mineAccess.x<6);
 const other={...m,mineAccess:null,warps:[{name:'Mine'}]};attachMineEntrance(other);assert.equal(other.mineAccess,null);
});
test('engine enters and exits original gallery without requiring imported mine maps',async()=>{
 const a=new Assets();a.add('maps/mountain.tmx',new Blob(['fixture']));
 const s=session(),surface={path:'maps/mountain.tmx',tw:16,th:16,warps:[],spawn:(x,y)=>({x:(x+.5)*16,y:(y+.5)*16}),decorated:true};
 const e=new Engine({getContext:()=>({})},a,{},()=>{},()=>false);
 e.running=true;e.map=surface;e.session=s;e.player=new Player({x:40,y:56});e.locations={};e.cache.set(surface.path,surface);
 e.populate=async()=>{};e.decorate=async()=>{};
 await e.warp({name:'Mine',tx:0,ty:0});assert.equal(e.map.path,minePath(1));assert.equal(e.player.y,200);
 assert.deepEqual(mineState(s).returnPoint,{path:surface.path,x:2,y:3});assert.equal(returnSurfacePath(a,s),surface.path);
 await e.leaveMine();assert.equal(e.map,surface);assert.equal(e.player.x,40);assert.equal(e.player.y,56);
});
test('gallery renders independently of imported sprite sheets',()=>{
 const f=setup(),rects=[],ctx={fillRect(...args){rects.push(args)}};
 f.map.draw(ctx,{x:0,y:0},false);
 assert.ok(rects.length>f.map.w*f.map.h);
});
