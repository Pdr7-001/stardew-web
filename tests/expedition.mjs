import test from 'node:test';
import {LOBBY_PATH,isMineArea,makeMineLobby,lobbyInteraction} from '../src/mine-lobby.js';
import {landingFootprint} from '../src/landing.js';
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
  assert.equal(r.nodes.some(n=>n.x===m.entry.x),false);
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
test('sentinels move toward player and reduce health at close range with cooldown',()=>{
 const f=setup(),r=f.map.expedition;r.nodes=[];r.guards=[{x:5,y:5,hp:2,cooldown:0}];
 const p=playerAt({x:8,y:5});
 tickMine(f.session,f.map,p,1);assert.equal(r.guards[0].x,6);
 tickMine(f.session,f.map,p,1);assert.equal(r.guards[0].x,7);
 tickMine(f.session,f.map,p,1);assert.equal(f.session.health,94);assert.equal(f.session.energy,270);
 tickMine(f.session,f.map,p,.1);assert.equal(f.session.health,94);assert.equal(f.session.energy,270);
 f.session.health=1;assert.equal(tickMine(f.session,f.map,p,1),true);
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
test('engine enters the station, descends and returns to surface without imported mine maps',async()=>{
 const a=new Assets();a.add('maps/mountain.tmx',new Blob(['fixture']));
 const s=session(),surface={path:'maps/mountain.tmx',tw:16,th:16,warps:[],spawn:(x,y)=>({x:(x+.5)*16,y:(y+.5)*16}),decorated:true};
 const e=new Engine({getContext:()=>({})},a,{},()=>{},()=>false);
 e.running=true;e.map=surface;e.session=s;e.player=new Player({x:40,y:56});e.locations={};e.cache.set(surface.path,surface);
 e.populate=async()=>{};e.decorate=async()=>{};
 await e.warp({name:'Mine',tx:0,ty:0});assert.equal(e.map.path,LOBBY_PATH);
 assert.equal(e.map.expedition,undefined);assert.ok(landingFootprint(e.map,e.player.x,e.player.y));
 e.player.x=18*16+8;e.player.y=4*16+8;
 await e.interact();assert.equal(e.map.path,minePath(1));assert.equal(e.player.y,e.map.entry.y*16+8);
 assert.deepEqual(mineState(s).returnPoint,{path:surface.path,x:2,y:3});assert.equal(returnSurfacePath(a,s),surface.path);
 await e.interact();assert.equal(e.map.path,LOBBY_PATH);assert.deepEqual({x:e.player.x,y:e.player.y},playerAt(e.map.fromGallery));
 assert.ok(landingFootprint(e.map,e.player.x,e.player.y));
 mineState(s).unlocked=3;Object.assign(e.player,playerAt({x:7,y:6}));await e.interact();
 assert.equal(e.map.path,minePath(3));
 await e.interact();assert.equal(e.map.path,LOBBY_PATH);
 Object.assign(e.player,playerAt(e.map.entry));await e.interact();assert.equal(e.map,surface);assert.equal(e.player.x,40);assert.equal(e.player.y,56);
});
test('gallery renders independently of imported sprite sheets',()=>{
 const f=setup(),rects=[],ctx={fillRect(...args){rects.push(args)}};
 f.map.draw(ctx,{x:0,y:0},false);
 assert.ok(rects.length>f.map.w*f.map.h);
});

test('station has safe connected routes between entrance, stairs, cart and return landing',()=>{
 const m=makeMineLobby(),s=session();
 assert.ok(isMineArea(m.path));assert.ok(isMineArea(minePath(1)));assert.equal(isMineArea('maps/mountain.tmx'),false);
 const q=[m.entry],seen=new Set([m.entry.x+':'+m.entry.y]);
 for(let i=0;i<q.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const x=q[i].x+dx,y=q[i].y+dy,k=x+':'+y;
  if(!seen.has(k)&&landingFootprint(m,x*16+8,y*16+8)){q.push({x,y});seen.add(k)}
 }
 for(const p of [m.entry,m.fromGallery,m.exit,m.stairs,{x:m.cart.x,y:m.cart.y+1}]){
  assert.ok(seen.has(p.x+':'+p.y));assert.ok(landingFootprint(m,...Object.values(playerAt(p))));
 }
 assert.equal(m.blocked(...Object.values(playerAt(m.cart))),true);
 assert.deepEqual(lobbyInteraction(s,m,playerAt(m.stairs)),{kind:'descend',level:1});
 mineState(s).unlocked=5;
 assert.deepEqual(lobbyInteraction(s,m,playerAt({x:7,y:6})),{kind:'cart',level:5});
 assert.deepEqual(lobbyInteraction(s,m,playerAt(m.entry)),{kind:'surface'});
 assert.equal(lobbyInteraction(s,m,playerAt({x:10,y:8})),null);
});
test('station rendering includes independent scenery and labels, with no mine assets',()=>{
 const m=makeMineLobby(),rects=[],labels=[],ctx={fillRect(...args){rects.push(args)},fillText(label){labels.push(label)}};
 m.draw(ctx,{x:0,y:0},false);
 assert.ok(rects.length>m.w*m.h);assert.deepEqual(labels,['CARRINHO · E','ESCADA · E','SAÍDA · E']);
 const n=rects.length;m.draw(ctx,{x:0,y:0},true);assert.equal(rects.length,n);
});
test('saved station restores its location, safe exit and unlocked galleries',async()=>{
 const s=session(),m=makeMineLobby(),state=mineState(s);
 state.unlocked=4;state.returnPoint={path:'maps/mountain.tmx',x:2,y:3};
 const a=new Assets();a.add(state.returnPoint.path,new Blob(['fixture']));
 const e=new Engine({getContext:()=>({})},a,{},()=>{},()=>false);
 e.render=()=>{};e.populate=async()=>{e.npcs=[]};
 const frame=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=()=>1;
 try{
  const pos=playerAt({x:17,y:5}),saved={map:m.path,...pos,session:JSON.parse(JSON.stringify(s))};
  await e.start(saved.map,saved,{session:restoreSession(saved.session)});
  assert.equal(e.map.path,LOBBY_PATH);assert.deepEqual({x:e.player.x,y:e.player.y},pos);
  assert.deepEqual(mineState(e.session).returnPoint,state.returnPoint);
  assert.equal(mineState(e.session).unlocked,4);
  Object.assign(e.player,playerAt({x:8,y:6}));await e.interact();
  assert.equal(e.map.path,minePath(4));assert.deepEqual(mineState(e.session).returnPoint,state.returnPoint);
 }finally{globalThis.requestAnimationFrame=frame}
});
test('new galleries are compact and contain only a small set of mineable deposits and guards',()=>{
 for(let seed=0;seed<20;seed++){
  const s=newSession({},seed);mineState(s).unlocked=LAST_GALLERY;
  for(let level=1;level<=LAST_GALLERY;level++){
   const m=makeMineMap(s,level),room=m.expedition;
   assert.equal(m.w,15);assert.equal(m.h,13);
   assert.ok(room.nodes.length>=2&&room.nodes.length<=6);
   assert.ok(room.guards.length>=1&&room.guards.length<=3);
   for(const p of [m.entry,m.exit,m.next])assert.ok(landingFootprint(m,...Object.values(playerAt(p))));
   const q=[m.entry],seen=new Set([m.entry.x+':'+m.entry.y]);
   for(let i=0;i<q.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=q[i].x+dx,y=q[i].y+dy,k=x+':'+y;
    if(!seen.has(k)&&!m.rock(x,y)){q.push({x,y});seen.add(k)}
   }
   assert.equal(seen.size,(m.w-2)*(m.h-2)-m.walls.size);
  }
 }
});
test('V27 gallery is kept at its original dimensions and preserves mined deposits and guards',()=>{
 const s=session(),state=mineState(s);
 const legacy={nodes:[{id:0,x:16,y:10,kind:'vale:amber',hp:1}],guards:[{id:0,x:17,y:11,hp:2,cooldown:0}],walls:['1:2','2:2'],broken:3,cleared:false};
 state.rooms[1]=legacy;
 const m=makeMineMap(restoreSession(JSON.parse(JSON.stringify(s))),1);
 assert.equal(m.w,19);assert.equal(m.h,15);assert.deepEqual(m.entry,{x:9,y:12});
 assert.deepEqual(m.expedition,legacy);
 assert.ok(m.blocked(16*16+8,10*16+8));
 assert.ok(m.blocked(17*16+8,11*16+8));
});
