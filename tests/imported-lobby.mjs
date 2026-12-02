import test from 'node:test';
import assert from 'node:assert/strict';
import {TileMap} from '../src/map.js';
import {Assets} from '../src/assets.js';
import {Engine} from '../src/engine.js';
import {Player} from '../src/player.js';
import {newSession,restoreSession} from '../src/session.js';
import {mineState,minePath} from '../src/expedition.js';
import {LOBBY_PATH,lobbyInteraction} from '../src/mine-lobby.js';
import {adaptImportedLobby,lobbySource} from '../src/imported-lobby.js';
import {landingFootprint} from '../src/landing.js';

const at=(x,y)=>({x:x*16+8,y:y*16+8});
function fixture(){
 const assets=new Assets(),session=newSession({},187);
 for(const path of ['maps/mountain.tmx','maps/mine.tmx'])assets.add(path,new Blob(['synthetic map fixture']));
 const w=12,h=10,back=Array(w*h).fill(1),build=Array(w*h).fill(0);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!x||!y||x===w-1||y===h-1)build[y*w+x]=2;
 build[2*w+8]=2;build[3*w+3]=2;
 const layer={name:'Buildings',w,h,gids:build,visible:true,cellProps:new Map([[2*w+8,{Action:'ExpeditionDescent'}],[3*w+3,{Action:'ExpeditionCart'}]])};
 const raw=Object.assign(new TileMap(),{path:'maps/mine.tmx',w,h,tw:16,th:16,properties:{},sets:[],layers:[{name:'Back',w,h,gids:back,visible:true},layer],warps:[{x:5,y:9,name:'Mountain',tx:5,ty:5}]});
 mineState(session).returnPoint={path:'maps/mountain.tmx',x:5,y:5};
 return {assets,session,raw,layer};
}
test('station uses imported geometry, tileset layers, actions and collision without replacing raw map',()=>{
 const f=fixture(),m=adaptImportedLobby(f.raw,{...f,arrival:{x:5,y:8}});
 assert.equal(m.path,LOBBY_PATH);assert.equal(m.sourcePath,f.raw.path);
 assert.equal(m.layers,f.raw.layers);assert.equal(m.sets,f.raw.sets);assert.equal(m.w,f.raw.w);
 assert.deepEqual(m.stairs,{x:8,y:2});assert.deepEqual(m.cart,{x:3,y:3});assert.deepEqual(m.exit,{x:5,y:9});
 for(const p of [m.entry,m.fromGallery])assert.ok(landingFootprint(m,...Object.values(at(p.x,p.y))));
 assert.equal(m.blocked(...Object.values(at(8,2))),true);
 assert.deepEqual(lobbyInteraction(f.session,m,at(8,3)),{kind:'descend',level:1});
 mineState(f.session).unlocked=4;assert.deepEqual(lobbyInteraction(f.session,m,at(3,4)),{kind:'cart',level:4});
 assert.deepEqual(lobbyInteraction(f.session,m,at(5,8)),{kind:'surface'});
 assert.equal(f.raw.path,'maps/mine.tmx');assert.equal(f.raw.mineLobby,undefined);
 assert.equal(lobbySource(f.assets,f.session,{},'Mine'),f.raw.path);
});
test('unannotated imported map retains art and receives safe neutral interaction points',()=>{
 const f=fixture();f.layer.cellProps.clear();const m=adaptImportedLobby(f.raw,{...f,arrival:{x:5,y:8}});
 for(const p of [m.stairs,m.cart,m.fromGallery])assert.ok(landingFootprint(m,...Object.values(at(p.x,p.y))));
 assert.ok(Math.abs(m.stairs.x-m.exit.x)+Math.abs(m.stairs.y-m.exit.y)>2);
 assert.deepEqual(lobbyInteraction(f.session,m,at(m.stairs.x,m.stairs.y)),{kind:'descend',level:1});
});
test('engine enters provided station, descends, returns to its loaded map, and exits safely',async()=>{
 const f=fixture(),surface={path:'maps/mountain.tmx',tw:16,th:16,warps:[],spawn:(x,y)=>at(x??5,y??5),decorated:true};
 const e=new Engine({getContext:()=>({})},f.assets,{},()=>{},()=>false);e.running=true;e.map=surface;e.session=f.session;e.player=new Player(at(5,5));e.locations={};e.cache.set(surface.path,surface);e.cache.set(f.raw.path,f.raw);e.populate=async()=>{};e.decorate=async()=>{};
 await e.warp({name:'Mine',tx:5,ty:8});assert.ok(e.map.importedLobby);assert.equal(e.map.layers,f.raw.layers);
 Object.assign(e.player,at(8,3));await e.interact();assert.equal(e.map.path,minePath(1));
 await e.interact();assert.ok(e.map.importedLobby);assert.equal(e.map.sourcePath,f.raw.path);
 assert.ok(landingFootprint(e.map,e.player.x,e.player.y));
 Object.assign(e.player,at(5,8));await e.interact();assert.equal(e.map,surface);assert.deepEqual({x:e.player.x,y:e.player.y},at(5,5));
 assert.equal(lobbySource(f.assets,restoreSession(JSON.parse(JSON.stringify(f.session))),{}),f.raw.path);
});
test('old procedural lobby save migrates to a safe imported entrance rather than stale coordinates',async()=>{
 const f=fixture(),e=new Engine({getContext:()=>({})},f.assets,{},()=>{},()=>false);
 e.cache.set(f.raw.path,f.raw);e.populate=async()=>{e.npcs=[]};e.render=()=>{};
 const orig=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=()=>1;
 try{
  const saved={map:LOBBY_PATH,...at(2,2)};
  await e.start(saved.map,saved,{session:f.session});
  assert.ok(e.map.importedLobby);assert.deepEqual({x:e.player.x,y:e.player.y},at(e.map.entry.x,e.map.entry.y));
  assert.equal(e.snapshot().lobbySource,f.raw.path);
  const actual={...e.snapshot(),...at(4,4)};
  await e.start(actual.map,actual,{session:f.session});
  assert.deepEqual({x:e.player.x,y:e.player.y},at(4,4));
 }finally{globalThis.requestAnimationFrame=orig}
});
