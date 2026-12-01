import {loadTerrain,drawTerrain} from './terrain.js';import {advanceClock,newDay} from './session.js';
import {npcHomes,farmAnchor,point,crop} from './actors.js';
import {transitionAt,facingTiles,destinationPath} from './world.js';
import {TileMap} from './map.js';import {Player} from './player.js';
export class Engine{
 constructor(canvas,assets,dialogue,notice,paused){Object.assign(this,{canvas,assets,dialogue,notice,paused});this.ctx=canvas.getContext('2d');this.keys=new Set();this.cache=new Map();this.running=false;this.busy=false;this.frameId=0;this.warpLock=null}
 async mapFor(path){if(!this.cache.has(path))this.cache.set(path,TileMap.load(this.assets,path).catch(e=>{this.cache.delete(path);throw e}));return this.cache.get(path)}
 async start(path,saved,{strict=false,progress=()=>{},session=null,inventory=null}={}){this.strict=strict;this.session=session;this.inventory=inventory;this.clockTick=0;this.locations={};this.homes=[];this.buildings={};if(strict&&this.assets.has('data/locations.json'))try{this.locations=await this.assets.json('data/locations.json')}catch(e){console.warn(e)}if(strict){for(const [file,assign] of [['data/characters.json',v=>this.homes=npcHomes(v)],['data/buildings.json',v=>this.buildings=v]])if(this.assets.has(file))try{assign(await this.assets.json(file))}catch(e){console.warn(e)}}progress('Decodificando mapa e tilesheets: '+path);const m=await this.mapFor(path);await this.decorate(m);const isFarm=/\/farm(?:_[a-z]+)?\.(xnb|tmx|tbin)$/i.test(path);const anchor=isFarm&&strict?farmAnchor(m,this.locations):null;let p=anchor?m.spawn(anchor.x,anchor.y+2):m.spawn();if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)&&!m.blocked(saved.x,saved.y))p={x:saved.x,y:saved.y};this.map=m;const spritePath=['characters/farmer/farmer_base.png','characters/farmer/farmer_base_bald.png'].find(p=>this.assets.has(p));progress('Carregando sprite do fazendeiro…');let sprite=null;if(spritePath)try{sprite=await this.assets.image(spritePath)}catch(e){if(strict)throw e;this.notice(e.message)}if(strict&&!sprite)throw Error('Sprite do fazendeiro ausente (Characters/Farmer/farmer_base.xnb).');this.player=new Player(p,sprite);if(strict){const parts={body:sprite};for(const [k,n] of [['pants','pants'],['shirt','shirts'],['hair','hairstyles']]){const asset='characters/farmer/'+n+'.png';if(!this.assets.has(asset))throw Error('Camada do fazendeiro ausente: '+asset);parts[k]=await this.assets.image(asset)}this.player.parts={...parts,profile:session?.profile};}progress('Carregando personagens e diálogos…');await this.populate();progress('Renderizando a primeira imagem…');this.render(performance.now());this.running=true;this.last=performance.now();this.frameId=requestAnimationFrame(t=>this.frame(t))}

 async decorate(m){
  if(m.decorated)return;m.decorated=true;m.structures=[];m.terrain=[];
  if(!this.strict)return;if(this.session)m.terrain=await loadTerrain(this.assets,this.session,m);if(!/\/farm(?:_[a-z]+)?\.(xnb|tmx|tbin)$/i.test(m.path))return;
  const anchor=farmAnchor(m,this.locations);
  const find=id=>Object.entries(this.buildings||{}).find(([k])=>k.toLowerCase()===id.toLowerCase())?.[1];
  const add=async(id,base,doorAnchor)=>{
   const d=find(id);if(!d||!base)return;
   const file=this.assets.texture(d.Texture||'Buildings/'+id);if(!file)return;
   try{
    const image=await this.assets.image(file),size=point(d.Size)||{x:5,y:3},door=point(d.HumanDoor)||{x:2,y:size.y-1};
    const tile=doorAnchor?{x:base.x-door.x,y:base.y-door.y}:base;
    const r=d.SourceRect||{},sx=Number(r.X??0),sy=Number(r.Y??0),w=Number(r.Width??image.width),h=Number(r.Height??image.height);
    if(!(w>0&&h>0&&sx+w<=image.width&&sy+h<=image.height))return;
    const offset=point(d.DrawOffset)||{x:0,y:0},x=tile.x*16+offset.x/4,y=(tile.y+size.y)*16-h+offset.y/4;
    const target=d.NonInstancedIndoorLocation||d.IndoorMap||id;
    m.structures.push({image,sx,sy,w,h,x,y,sortY:(tile.y+size.y)*16,tile,size,door:{x:tile.x+door.x,y:tile.y+door.y,name:target,entry:true},collision:d.CollisionMap});
   }catch(e){console.warn('Building '+id,e)}
  };
  await add('Farmhouse',anchor,true);
  const greenhouse=point(Object.entries(m.properties||{}).find(([k])=>k.toLowerCase()==='greenhouselocation')?.[1]);
  if(greenhouse)await add('Greenhouse',greenhouse,false);
 }
 async populate(){
  this.npcs=[];
  if(this.strict){
   for(const n of this.homes){
    if(destinationPath(this.assets,n.location,this.locations)!==this.map.path)continue;
    const path='characters/'+n.texture+'.png';if(!this.assets.has(path))continue;
    try{const image=await this.assets.image(path),w=Math.min(n.w,image.width),h=Math.min(n.h,image.height);const x=(n.tile.x+.5)*this.map.tw,y=(n.tile.y+.5)*this.map.th;if(!Number.isFinite(x+y)||this.npcs.some(a=>a.x===x&&a.y===y))continue;this.npcs.push({...n,image,w,h,x,y})}catch(e){console.warn(e)}
   }return;
  }
  const names=this.assets.keys('characters/dialogue/','.json').filter(p=>!p.slice(0,-5).includes('.'));
  for(const path of names.slice(0,1)){const name=path.split('/').pop().replace(/\.json$/,''),asset='characters/'+name+'.png';if(this.assets.has(asset)){const pos=this.map.spawn(Math.floor(this.player.x/16)+2,Math.floor(this.player.y/16));this.npcs.push({name,...pos,image:await this.assets.image(asset),w:16,h:32,dir:0})}}
 }

 async interact(){if(this.busy||this.paused())return;if(this.dialogue.active){this.dialogue.next();return}if(this.session&&/\/farmhouse\.(xnb|tmx|tbin)$/i.test(this.map.path)&&!this.session.starterGift){this.inventory?.add('472',15);this.session.starterGift=true;this.inventory?.draw(document.querySelector('#bar'));this.notice('Presente inicial recebido.');return}for(const [x,y] of facingTiles(this.player,this.map)){const door=this.map.doorAt(x,y);if(door){await this.warp(door);return}}const n=this.npcs.map(n=>({n,d:Math.hypot(this.player.x-n.x,this.player.y-n.y)})).sort((a,b)=>a.d-b.d)[0];if(n&&n.d<34){this.busy=true;try{await this.dialogue.open(n.n.name)}finally{this.busy=false}}else this.notice('Aproxime-se de um personagem.')}
 async warp(w){this.busy=true;try{const p=String(w.name).toLowerCase()==='farm'&&this.session?this.assets.mapPath(this.session.profile.layout):destinationPath(this.assets,w.name,this.locations);if(!p)throw Error('Destino não importado: '+w.name);this.notice('Entrando em '+w.name+'…');const m=await this.mapFor(p);await this.decorate(m);const exit=m.warps.find(a=>destinationPath(this.assets,a.name,this.locations)===this.map.path);const entry=point(m.properties?.EntryLocation);const dest=w.entry?(entry||(exit?{x:exit.x,y:exit.y-1}:null)):null;const spawn=m.spawn(dest?.x??w.tx,dest?.y??w.ty);if(!this.running)return;this.map=m;Object.assign(this.player,spawn);this.player.attempt=null;this.keys.clear();this.warpLock=null;await this.populate();this.notice('Entrou em '+w.name)}catch(e){this.notice(e.message)}finally{this.busy=false}}
 frame(t){if(!this.running)return;const dt=Math.min(.05,(t-this.last)/1000);this.last=t;if(!this.busy&&!this.paused()&&!this.dialogue.active){if(this.strict&&this.session){this.clockTick+=dt;if(this.clockTick>=7){this.clockTick-=7;advanceClock(this.session,10)}}this.player.update(dt,this.keys,this.map);const w=transitionAt(this.map,this.player,this.player.attempt);if(!w)this.warpLock=null;else{const key=this.map.path+':'+w.x+':'+w.y;if(key!==this.warpLock){this.warpLock=key;this.warp(w)}}}try{this.render(t)}catch(e){this.stop();this.notice('Erro de renderização: '+e.message);return}this.frameId=requestAnimationFrame(n=>this.frame(n))}
 render(t){const c=this.ctx,m=this.map,p=this.player,scale=3,w=this.canvas.width/scale,h=this.canvas.height/scale,cam={w,h,x:Math.floor(m.w*m.tw<w?(m.w*m.tw-w)/2:Math.max(0,Math.min(p.x-w/2,m.w*m.tw-w))),y:Math.floor(m.h*m.th<h?(m.h*m.th-h)/2:Math.max(0,Math.min(p.y-h/2,m.h*m.th-h)))};c.setTransform(1,0,0,1,0,0);c.fillStyle='#101510';c.fillRect(0,0,this.canvas.width,this.canvas.height);c.setTransform(scale,0,0,scale,0,0);c.imageSmoothingEnabled=false;m.draw(c,cam,false,t);const actors=[...this.npcs,{...p,isPlayer:true},...(m.structures||[]).map(s=>({...s,isStructure:true})),...(m.terrain||[]).map(s=>({...s,isTerrain:true}))].sort((a,b)=>(a.sortY??a.y)-(b.sortY??b.y));
 for(const a of actors){if(a.isPlayer){p.draw(c,cam);continue}if(a.isTerrain){drawTerrain(c,a,cam);continue}if(a.isStructure){crop(c,a.image,a.sx,a.sy,a.w,a.h,Math.round(a.x-cam.x),Math.round(a.y-cam.y));continue}
 const x=Math.round(a.x-cam.x),y=Math.round(a.y-cam.y),row=a.dir===3?3:a.dir===1?1:a.dir===2?2:0,sy=row*a.h;crop(c,a.image,0,sy+a.h<=a.image.height?sy:0,a.w,a.h,x-a.w/2,y-a.h+3);
 }
 m.draw(c,cam,true,t)}
 snapshot(){return {map:this.map.path,x:this.player.x,y:this.player.y}}
 stop(){this.running=false;cancelAnimationFrame(this.frameId);this.keys.clear();this.dialogue.close()}
}
