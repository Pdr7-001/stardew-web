import test from 'node:test';
import assert from 'node:assert/strict';
import {TileMap} from '../src/map.js';
import {Player} from '../src/player.js';

// Synthetic layered terrain: a strip of water with a narrow, walkable deck.
function bridge(vertical=false){
 const w=5,h=5,back=[],buildings=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const across=vertical?y:x,lane=vertical?x:y;
  back.push(across===0||across===4?1:2);
  buildings.push(across>0&&across<4?(lane===2?3:lane===1||lane===3?4:0):0);
 }
 return Object.assign(new TileMap(),{
  path:'maps/test-bridge.tmx',w,h,tw:16,th:16,warps:[],
  sets:[{first:1,p:new Map([[1,{Water:'T'}],[2,{Passable:'T'}]])}],
  layers:[{name:'Back',w,h,gids:back},{name:'Buildings',w,h,gids:buildings}]
 });
}
test('walkable bridge deck overrides water below without opening railings or water',()=>{
 const m=bridge();
 for(let x=1;x<=3;x++){
  assert.equal(m.blocked(x*16+8,40),false);
  assert.equal(m.blocked(x*16+8,24),true);
  assert.equal(m.blocked(x*16+8,8),true);
 }
});
test('player crosses a bridge horizontally and vertically in either direction',()=>{
 for(const [vertical,forward,reverse] of [[false,'d','a'],[true,'s','w']]){
  const m=bridge(vertical),axis=vertical?'y':'x',p=new Player(vertical?{x:40,y:8}:{x:8,y:40});
  for(let n=0;n<20;n++)p.update(.05,new Set([forward]),m);
  assert.ok(p[axis]>=72);
  for(let n=0;n<20;n++)p.update(.05,new Set([reverse]),m);
  assert.ok(p[axis]<=8.01);
 }
});
test('passability can be declared on an individual bridge tile',()=>{
 const m=bridge(),l=m.layers[1],i=2*m.w+2;
 l.gids[i]=4;assert.equal(m.blocked(40,40),true);
 l.cellProps=new Map([[i,{pAsSaBlE:'T'}]]);
 assert.equal(m.blocked(40,40),false);
});
test('bridge passability does not bypass solid terrain, objects or map bounds',()=>{
 const m=bridge();m.terrain=[{x:2,y:2,solid:true}];
 assert.equal(m.blocked(40,40),true);
 m.terrain=[];m.structures=[{tile:{x:2,y:2},size:{x:1,y:1},collision:'X'}];
 assert.equal(m.blocked(40,40),true);
 assert.equal(m.blocked(-1,40),true);
});
test('water property is case insensitive and solid upper layer still blocks walkable back',()=>{
 const m=bridge();m.sets[0].p.set(1,{wAtEr:'T',Passable:'T'});
 assert.equal(m.blocked(40,8),false);
 assert.equal(m.blocked(40,24),true);
 m.sets[0].p.set(1,{wAtEr:'T'});
 assert.equal(m.blocked(40,8),true);
});
