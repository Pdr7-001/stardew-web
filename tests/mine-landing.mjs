import test from 'node:test';
import assert from 'node:assert/strict';
import {TileMap} from '../src/map.js';
import {Engine} from '../src/engine.js';
import {Assets} from '../src/assets.js';
import {Player} from '../src/player.js';
import {newSession,restoreSession} from '../src/session.js';
import {mineState,makeMineMap,guardStep} from '../src/expedition.js';
import {safeReturnLanding,clearLandingTile,landingFootprint} from '../src/landing.js';

function surface(){
 const w=12,h=10,back=Array(w*h).fill(1),build=Array(w*h).fill(0),front=Array(w*h).fill(0);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(x===0||y===0||x===w-1||y===h-1||y===2)build[y*w+x]=2;
 build[2*w+6]=0;front[2*w+6]=2;front[3*w+6]=2;
 const m=Object.assign(new TileMap(),{path:'maps/mountain.tmx',w,h,tw:16,th:16,sets:[],
  warps:[{x:6,y:2,name:'Mine',tx:0,ty:0}],layers:[{name:'Back',w,h,gids:back},{name:'Buildings',w,h,gids:build},{name:'Front',w,h,gids:front,visible:true}],decorated:true});
 return m;
}
function engine(surf){
 const a=new Assets();a.add(surf.path,new Blob(['fixture']));
 const e=new Engine({getContext:()=>({})},a,{},()=>{},()=>false);
 e.running=true;e.map=surf;e.session=newSession({},10);e.player=new Player({x:104,y:56});e.locations={};e.cache.set(surf.path,surf);
 e.populate=async()=>{};e.decorate=async()=>{};
 return e;
}
test('landing avoids the entrance, walls and visible foreground over the player',()=>{
 const m=surface(),p=safeReturnLanding(m,{x:6,y:2});
 assert.equal(landingFootprint(m,p.x,p.y),true);
 assert.equal(clearLandingTile(m,Math.floor(p.x/16),Math.floor(p.y/16)),true);
 assert.equal(m.warpAt(p.x,p.y),null);
});
test('return uses the last safe approach, not a blocked or occluded portal',async()=>{
 const m=surface(),e=engine(m);
 e.lastSafeGround={path:m.path,x:6,y:5};
 await e.warp({name:'Mine',x:6,y:2,tx:0,ty:0});
 assert.equal(e.map.expedition!=null,true);
 const saved=mineState(e.session).returnPoint;assert.ok(saved.y>=4);
 e.player.moving=true;e.player.phase=3;e.player.sitting=true;e.keys.add('w');
 await e.leaveMine();
 assert.equal(e.map,m);assert.equal(clearLandingTile(m,Math.floor(e.player.x/16),Math.floor(e.player.y/16)),true);
 assert.equal(e.keys.size,0);assert.equal(e.player.moving,false);assert.equal(e.player.phase,0);assert.equal(e.player.sitting,false);
 const before=e.player.y;for(let i=0;i<5;i++)e.player.update(.05,new Set(['s']),m);
 assert.ok(e.player.y>before);
});
test('legacy saved return in a wall is recovered instead of respawning inside it',async()=>{
 const m=surface(),e=engine(m);e.session.expedition={rooms:{},unlocked:1,returnPoint:{path:m.path,x:5,y:2}};
 e.map=makeMineMap(e.session,1);await e.leaveMine();
 assert.equal(e.map,m);assert.equal(landingFootprint(m,e.player.x,e.player.y),true);assert.equal(m.warpAt(e.player.x,e.player.y),null);
});
test('isolated safe-looking tile is avoided in favor of an area with a way out',()=>{
 const m=surface();m.blocked=(px,py)=>{const x=Math.floor(px/16),y=Math.floor(py/16);return !(x===1&&y===1||x>=4&&x<=9&&y>=4&&y<=8)};
 const p=safeReturnLanding(m,{x:1,y:1});
 assert.ok(p.x>=4*16);assert.equal(landingFootprint(m,p.x,p.y),true);
});
test('new cave walls preserve clear access to all portals and every rock-free tile',()=>{
 const s=newSession({},567);
 for(let level=1;level<=8;level++){
  mineState(s).unlocked=level;const m=makeMineMap(s,level);
  assert.ok(m.walls.size>6);assert.ok(m.walls.size<100);
  for(const p of [m.entry,m.exit,m.next])assert.equal(m.rock(p.x,p.y),false);
  for(const n of [...m.expedition.nodes,...m.expedition.guards])assert.equal(m.rock(n.x,n.y),false);
  const seen=new Set([m.entry.x+':'+m.entry.y]),q=[m.entry];
  for(let i=0;i<q.length;i++)for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
   const x=q[i].x+dx,y=q[i].y+dy,k=x+':'+y;if(!m.rock(x,y)&&!seen.has(k)){seen.add(k);q.push({x,y})}
  }
  assert.equal(seen.size,(m.w-2)*(m.h-2)-m.walls.size);
 }
});
test('wall layout survives save and removing a deposit',()=>{
 const s=newSession({},100),m=makeMineMap(s,1),walls=[...m.walls];
 m.expedition.nodes.shift();const restored=restoreSession(JSON.parse(JSON.stringify(s)));
 assert.deepEqual([...makeMineMap(restored,1).walls],walls);
});
test('guard path can detour around a newly introduced rock',()=>{
 const m=makeMineMap(newSession({},10),1);
 m.walls.clear();m.expedition.nodes=[];m.expedition.guards=[{x:4,y:5,id:0,hp:2}];
 m.walls.add('5:5');
 const step=guardStep(m,m.expedition.guards[0],7,5);
 assert.ok(step);assert.notDeepEqual(step,{x:5,y:5});assert.equal(m.blocked(step.x*16+8,step.y*16+8),false);
});
test('unusable surface falls back to the farm without losing expedition state',async()=>{
 const m=surface(),e=engine(m),farm=surface();
 farm.path='maps/farm.tmx';e.assets.add(farm.path,new Blob(['fixture']));e.cache.set(farm.path,farm);
 const state=mineState(e.session);state.returnPoint={path:m.path,x:6,y:2};e.map=makeMineMap(e.session,1);
 m.blocked=()=>true;
 await e.leaveMine();assert.equal(e.map,farm);assert.ok(landingFootprint(farm,e.player.x,e.player.y));
 assert.ok(state.rooms[1]);
});
test('return avoids all foreground-obscured tiles even if they are closer',()=>{
 const m=surface();m.npcOccluded=(px,py)=>Math.floor(px/16)<5;
 const p=safeReturnLanding(m,{x:2,y:6});assert.ok(p.x>=80);
});
