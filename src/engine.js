import {recoverExpedition,expeditionStats} from './expedition-services.js';
import {loadImportedLobby} from './imported-lobby.js';
import {LOBBY_PATH,isMineArea,makeMineLobby,lobbyInteraction} from './mine-lobby.js';
import {safeReturnLanding,clearLandingTile,landingFootprint} from './landing.js';
import {attachCivicObjects,civicTarget,collectBin,makeSearch,tickSearch,searchMotion,drawCivic,communityName,civicScene,civicState} from './civic.js';
import {mineLevel,minePath,mineState,returnSurfacePath,mineEntranceName,makeMineMap,attachMineEntrance,mineHit,mineInteraction,tickMine,prepareMineSprites,collectMineLoot} from './expedition.js';
import {characterEnabled} from './npc-conditions.js';
import {buildNPCNetwork} from './npc-network.js';
import {loadGiftTastes,giveGift} from './social.js';
import {recoverResidents,preventOverlap} from './population.js';
import {startTool,tickTool,actionPose,toolArtPose,toolAtlasFrame} from './farmer-animation.js';
import {loadCrops,farmingTextures,drawPlots,toolAction,tileTarget,harvestAt,cropKey} from './farming.js';
import {recoverScheduleHomes,presentNPC,nearbyNPC,activityFrames} from './schedule.js';
import {visibleFrame} from './sprites.js';
import {InteriorActions} from './interactions.js';
import {loadSchedules,localPlan,advanceNPC,npcFrame,npcRoute} from './schedule.js';import {furnish,drawFurniture,isHouse} from './interiors.js';
import {isFarmMap,buildFarm,farmPositions} from './farm.js';
import {loadTerrain,drawTerrain} from './terrain.js';import {advanceClock,newDay} from './session.js';
import {npcHomes,farmAnchor,point,crop,actorImage,legacyHomes,mergeHomes} from './actors.js';
import {transitionAt,doorInReach,doorAllowed,arrivalPoint,destinationPath,residentialMaps,reverseDoors} from './world.js';
import {TileMap,parseWarps} from './map.js';import {parseTbin} from './tbin.js';import {Player} from './player.js';
export class Engine{
 constructor(canvas,assets,dialogue,notice,paused){Object.assign(this,{canvas,assets,dialogue,notice,paused});this.ctx=canvas.getContext('2d');this.keys=new Set();this.cache=new Map();this.metadataCache=new Map();this.running=false;this.busy=false;this.frameId=0;this.warpLock=null}
 async mapMetadata(path){if(this.cache.has(path))return this.cache.get(path);if(this.metadataCache.has(path))return this.metadataCache.get(path);if(/\.(xnb|tbin)$/i.test(path)){let data=this.assets.file(path);if(path.endsWith('.xnb')){const d=await this.assets.unpack(path);if(d.type!=='tbin')return null;data=d.data}const model=parseTbin(await data.arrayBuffer());const info={path,warps:parseWarps(model.properties.Warp||model.properties.warp||'')};this.metadataCache.set(path,info);return info}return this.mapFor(path)}
 async mapFor(path){if(path===LOBBY_PATH){const local=await loadImportedLobby(this.assets,this.session,this.locations,p=>this.mapFor(p));return local||makeMineLobby()}if(mineLevel(path))return prepareMineSprites(makeMineMap(this.session,mineLevel(path)),this.inventory,this.session);if(!this.cache.has(path))this.cache.set(path,TileMap.load(this.assets,path).catch(e=>{this.cache.delete(path);throw e}));return this.cache.get(path)}
 async start(path,saved,{strict=false,progress=()=>{},session=null,inventory=null}={}){this.strict=strict;this.session=session;this.inventory=inventory;this.clockTick=0;this.interiorActions=new InteriorActions(this);this.locations={};this.homes=[];this.buildings={};this.characterDefinitions={};if(strict&&this.assets.has('data/locations.json'))try{this.locations=await this.assets.json('data/locations.json')}catch(e){console.warn(e)}if(strict){for(const [file,assign] of [['data/characters.json',v=>{this.characterDefinitions=v;this.homes=npcHomes(v,session)}],['data/buildings.json',v=>this.buildings=v]])if(this.assets.has(file))try{assign(await this.assets.json(file))}catch(e){console.warn(e)}}if(strict&&session){progress('Lendo horários originais dos personagens…');let legacy=[];if(this.assets.has('data/npcdispositions.json'))try{legacy=legacyHomes(await this.assets.json('data/npcdispositions.json'))}catch(e){console.warn(e)}const excluded=new Set(Object.entries(this.characterDefinitions).filter(([,d])=>d&&!characterEnabled(d,session)).map(([name])=>name.toLowerCase()));this.homes=await recoverResidents(this.assets,mergeHomes(this.homes,legacy).filter(h=>!excluded.has(h.name.toLowerCase())),this.locations,session,excluded);this.homes=await recoverScheduleHomes(this.assets,this.homes,session,excluded);this.schedules=await loadSchedules(this.assets,this.homes,session,this.locations);progress('Indexando caminhos entre mapas…');this.npcNetwork=await buildNPCNetwork(this.assets,this.locations,this.schedules,p=>this.mapMetadata(p));this.npcAnimations={};if(this.assets.has('data/animationdescriptions.json'))try{this.npcAnimations=await this.assets.json('data/animationdescriptions.json')}catch(e){console.warn(e)}this.crops=await loadCrops(this.assets);this.giftTastes=await loadGiftTastes(this.assets);this.farmingTextures=await farmingTextures(this.assets,this.crops)}progress('Decodificando mapa e tilesheets: '+path);const m=await this.mapFor(path);await this.decorate(m);const isFarm=isFarmMap(path);const anchor=isFarm&&strict?farmPositions(m).house:null;let p=isMineArea(m.path)?m.spawn(m.entry.x,m.entry.y):anchor?m.spawn(anchor.x,anchor.y+2):m.spawn();if(saved&&(!m.mineLobby||saved.lobbySource===m.sourcePath)&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)){if(landingFootprint(m,saved.x,saved.y))p={x:saved.x,y:saved.y};else if(!isMineArea(m.path))try{p=safeReturnLanding(m,{x:Math.floor(saved.x/m.tw),y:Math.floor(saved.y/m.th)})}catch{}}this.map=m;const spritePath=[...(session?.profile?.gender==='female'?['characters/farmer/farmer_girl_base.png','characters/farmer/farmer_girl_base_bald.png']:[]),'characters/farmer/farmer_base.png','characters/farmer/farmer_base_bald.png'].find(p=>this.assets.has(p));progress('Carregando sprite do fazendeiro…');let sprite=null;if(spritePath)try{sprite=await this.assets.image(spritePath)}catch(e){if(strict)throw e;this.notice(e.message)}if(strict&&!sprite)throw Error('Sprite do fazendeiro ausente (Characters/Farmer/farmer_base.xnb).');this.player=new Player(p,sprite);if(strict){const parts={body:sprite};for(const [k,n] of [['pants','pants'],['shirt','shirts'],['hair','hairstyles']]){const asset='characters/farmer/'+n+'.png';if(!this.assets.has(asset))throw Error('Camada do fazendeiro ausente: '+asset);parts[k]=await this.assets.image(asset)}this.player.parts={...parts,profile:session?.profile};}progress('Carregando personagens e diálogos…');await this.populate();progress('Renderizando a primeira imagem…');this.render(performance.now());this.running=true;this.last=performance.now();this.frameId=requestAnimationFrame(t=>this.frame(t))}

 async decorate(m){
  if(m.decorated)return;m.structures=[];m.terrain=[];
  if(this.strict){
   if(isFarmMap(m.path)){
    const result=await buildFarm(this.assets,m,this.buildings);m.structures=result.structures;m.farmWarnings=result.warnings;
    if(!m.structures.some(s=>s.id==='Farmhouse'))throw Error('Não foi possível montar a casa da fazenda. '+result.warnings.join('; '));
    for(const w of result.warnings)console.warn(w);
   }
   if(this.session)m.terrain=await loadTerrain(this.assets,this.session,m);if(/\/busstop\./i.test(m.path)){const p='loosesprites/cursors.png';if(this.assets.has(p))try{const image=await this.assets.image(p);if(image.width>=416&&image.height>=1311)m.bus={image,x:176,y:96,sx:288,sy:1247,w:128,h:64,sortY:144}}catch(e){console.warn(e)}}
  }
  if(this.strict&&this.session){let farm=null;if(isHouse(m.path)){const p=this.assets.mapPath(this.session.profile.layout);if(p)farm=await this.mapFor(p)}m.furniture=await furnish(this.assets,m,farm,this.session);if(/\/(town|forest|mountain|beach|busstop|backwoods)\./i.test(m.path)){for(const name of residentialMaps){const p=destinationPath(this.assets,name,this.locations);if(!p||p===m.path)continue;try{const inside=await this.mapMetadata(p);if(!inside)continue;m.derivedDoors??=[];m.derivedDoors.push(...reverseDoors(m,inside,this.assets,this.locations))}catch(e){console.warn(p,e)}}}}m.npcDoors=[];for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){const d=m.doorAt(x,y);if(d)m.npcDoors.push(d)}if(this.strict&&this.session)attachMineEntrance(m);if(this.session)attachCivicObjects(m,{demo:!this.strict,hasHall:!!destinationPath(this.assets,'CommunityCenter',this.locations)});m.decorated=true;
 }


 async populate(preserve=false){
  const generation=this.populationGeneration=(this.populationGeneration||0)+1,map=this.map,old=preserve?new Map(this.npcs.map(n=>[n.name,n])):new Map(),next=[];const diagnostic={registered:this.homes?.length||0,scheduled:0,loaded:0,failures:[],scheduleStates:{},residents:[],scheduleIssues:[]};if(!preserve)this.npcs=[];
  if(isMineArea(map.path)){this.npcs=[];this.npcDiagnostics={...diagnostic,map:map.path,minute:this.session?.minutes,actors:[]};return;}
  if(this.strict){
   for(const n of this.schedules||[]){const status=n.scheduleStatus||'unknown';diagnostic.scheduleStates[status]=(diagnostic.scheduleStates[status]||0)+1;if(['decode-error','no-matching-day','no-file'].includes(status))diagnostic.scheduleIssues.push(n.name+': '+status+(n.scheduleErrors?.length?' ('+n.scheduleErrors[0]+')':''));let plan;try{plan=localPlan(this.assets,this.locations,map,n,this.session?.minutes||360,this.npcNetwork)}catch(e){diagnostic.failures.push(n.name+': '+e.message);console.warn(n.name,e);continue}if(!plan)continue;diagnostic.scheduled++;
    const prev=old.get(n.name);if(prev&&prev.index===plan.index&&presentNPC(prev,map)){next.push(prev);continue}
    try{const appearance=await actorImage(this.assets,n,this.session,!isHouse(this.map.path)&&/\/(farm|town|forest|mountain|beach|busstop|backwoods|desert)\b/i.test(this.map.path));if(!appearance){diagnostic.failures.push(n.name+': sprite ausente ou transparente');console.warn('Sprite não encontrado:',n.name);continue}let start=prev&&presentNPC(prev,map)?{x:prev.x,y:prev.y}:plan.start;const route=prev&&presentNPC(prev,map)?npcRoute(map,start,plan.target):plan.route;if(!route.length)start=plan.target;const actor={...n,...start,...appearance,route,target:plan.target,index:plan.index,endDir:plan.endDir,dir:plan.endDir,moving:false,scheduleDialogue:plan.dialogue,activityFrames:activityFrames(this.npcAnimations,plan.animation)};if(presentNPC(actor,map))next.push(preventOverlap(map,actor,next));else diagnostic.failures.push(n.name+': posição inválida')}catch(e){diagnostic.failures.push(n.name+': '+e.message);console.warn(e)}
   }if(this.map===map&&!this.cutscene&&this.populationGeneration===generation){this.npcs=next;diagnostic.loaded=next.length;diagnostic.residents=next.map(n=>n.name);diagnostic.map=map.path;diagnostic.minute=this.session?.minutes;diagnostic.actors=next.map(n=>({name:n.name,sprite:n.spritePath||null,x:Math.floor(n.x/map.tw),y:Math.floor(n.y/map.th),route:n.route.length}));this.npcDiagnostics=diagnostic}return;
  }
  const name=this.assets.keys('characters/dialogue/','.json')[0]?.split('/').pop().replace(/\.json$/,'');if(name&&this.assets.has('characters/'+name+'.png')){const pos=this.map.spawn(Math.floor(this.player.x/16)+2,Math.floor(this.player.y/16));this.npcs.push({name,...pos,image:await this.assets.image('characters/'+name+'.png'),w:16,h:32,dir:0})}
 }

 async gift(){if(this.searchAction)return;if(!this.session||this.busy||this.cutscene||this.toolAction||this.paused()||this.dialogue.active)return;const n=nearbyNPC(this.player,this.map,this.npcs);if(!n)return;const r=giveGift(this.giftTastes,n.name,this.inventory,this.session);if(!r.ok){this.notice(r.message);return}this.inventory.draw(document.querySelector('#bar'));this.keys.clear();await this.dialogue.showGift(n.name,r.text,n)}
 async interact(){if(this.cutscene||this.toolAction||this.searchAction)return;if(this.dialogue.active){this.dialogue.next();return}if(this.busy||this.paused())return;
  if(this.map.mineLobby){
   const action=lobbyInteraction(this.session,this.map,this.player);
   if(action?.kind==='surface')await this.leaveMine();
   else if(action?.kind==='cart'&&this.interiorActions?.expeditionStation&&this.inventory)this.interiorActions.expeditionStation();
   else if(action?.kind==='descend'||action?.kind==='cart')await this.warp({expeditionLevel:action.level,name:'Galeria '+action.level});
   else this.notice('E: escada para a primeira galeria, carrinho para escolher andares e serviços, ou saída.');
   return;
  }
  if(this.map.expedition){const action=mineInteraction(this.session,this.map,this.player);
   if(action?.kind==='notice')this.notice(action.text);
   if(action?.kind==='loot'){const r=collectMineLoot(this.map,this.inventory,action.drop);this.notice(r.message);if(r.ok)this.inventory.draw(document.querySelector('#bar'));}
   if(action?.kind==='exit')await this.warp({mineLobby:true,fromGallery:true,name:'Estação subterrânea',afterNotice:action.complete?'Expedição concluída! Você voltou à estação.':'Você voltou à estação. Use a saída para voltar à superfície.'});
   if(action?.kind==='next')await this.warp({expeditionLevel:action.level,name:'Galeria '+action.level,tx:9,ty:12});
   if(!action)this.notice('C / clique: usar ferramenta. E nos portais.');return;
  }
  const civic=this.session&&civicTarget(this.player,this.map);
  if(civic?.kind==='bin'){
   this.keys.clear();this.player.moving=false;this.player.attempt=null;
   this.searchAction=makeSearch(this.map,civic,performance.now());return;
  }
  if(civic?.kind==='board'){await this.showCivicScene();if(this.running)this.interiorActions.community();return}
  if(this.map.mineAccess){const a=this.map.mineAccess,x=Math.floor(this.player.x/this.map.tw),y=Math.floor(this.player.y/this.map.th);if(Math.abs(a.x-x)+Math.abs(a.y-y)<=1){await this.warp(a);return}}
  const door=doorInReach(this.player,this.map);if(door){if(!mineEntranceName(door.name)&&!communityName(door.name)&&!doorAllowed(door,this.session?.minutes,this.session)){this.notice(door.name==='Greenhouse'?'A estufa ainda precisa ser restaurada.':'A porta está fechada neste horário ou exige desbloqueio.');return}await this.warp(door);return}if(this.session&&this.crops){const t=tileTarget(this.player,this.map);if(harvestAt(this.session,this.map,this.inventory,this.crops,t.x,t.y)){this.inventory.draw(document.querySelector('#bar'));return}}if(this.interiorActions&&await this.interiorActions.interact())return;const n=nearbyNPC(this.player,this.map,this.npcs);if(n){this.busy=true;this.keys.clear();const dx=this.player.x-n.x,dy=this.player.y-n.y;n.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?1:2):(dy>0?0:3);try{await this.dialogue.open(n.name,n.scheduleDialogue,n)}finally{this.busy=false}}}
 useTool(){if(this.searchAction)return;if(this.map?.mineLobby){this.notice('Use E para interagir com a escada, o carrinho ou a saída.');return;}if(!this.session||(!this.crops&&!this.map.expedition)||this.busy||this.cutscene||this.paused()||this.dialogue.active||this.toolAction)return;const stack=this.inventory.slots[this.inventory.selected],item=stack&&this.inventory.items.get(stack.id),target=tileTarget(this.player,this.map);if(item?.tool||item&&this.crops?.has(cropKey(item.id))){this.toolAction=startTool(item.tool?item.id:'Plant',this.player.dir,performance.now(),target,this.map.path,this.inventory.selected);this.toolAction.itemId=item.id;this.player.moving=false;this.player.attempt=null;return true}return this.applyTool(target)}
 applyTool(target){const r=this.map.expedition?mineHit({session:this.session,map:this.map,inventory:this.inventory,...target}):toolAction({session:this.session,map:this.map,inventory:this.inventory,crops:this.crops,...target});if(r.ok)this.inventory.draw(document.querySelector('#bar'));if(r.message)this.notice(r.message);return r}
 advanceTool(t){this.toolAction=tickTool(this.toolAction,t,a=>{if(this.map.path!==a.mapPath||this.inventory.slots[a.slot]?.id!==(a.itemId||a.id))return {ok:false};const old=this.inventory.selected;this.inventory.selected=a.slot;try{const result=this.applyTool(a.target);if(result.ok){this.impact={...a.target,id:a.id,start:t};const terrain=(this.map.terrain||[]).find(o=>o.x===a.target.x&&o.y===a.target.y);if(terrain)terrain.shakeUntil=t+240}return result}finally{this.inventory.selected=old;this.inventory.draw(document.querySelector('#bar'))}})}
 drawTool(c,cam,p,t){const a=this.toolAction;if(!a)return;if(a.id==='Plant')return;const item=this.inventory.items.get(a.id),img=(a.id==='T:Scythe'||item?.weapon)?this.farmingTextures?.weapons:this.farmingTextures?.tools;if(item?.weapon){const pos=toolArtPose(a.sequence,t-a.start,a.id);c.save();c.translate(Math.round(p.x-cam.x+pos.x),Math.round(p.y-cam.y+pos.y));c.rotate(pos.angle);c.fillStyle='#d4dbe5';c.fillRect(-2,-15,4,14);c.fillStyle='#7b8d9b';c.fillRect(1,-14,1,13);c.fillStyle='#b38f62';c.fillRect(-5,-1,10,2);c.fillStyle='#51433d';c.fillRect(-1,1,3,5);c.restore();return}if(!item||!img)return;const elapsed=t-a.start,pos=toolArtPose(a.sequence,elapsed,a.id),pose=actionPose(a.sequence,elapsed),frame=toolAtlasFrame(a.id,a.sequence.dir,pose.index,img.width,img.height),cols=Math.floor(img.width/16),sx=item.sprite%cols*16,sy=Math.floor(item.sprite/cols)*16;c.save();c.translate(Math.round(p.x-cam.x+pos.x),Math.round(p.y-cam.y+pos.y));if(frame){c.rotate(pos.angle);if(frame.flip)c.scale(-1,1);crop(c,img,frame.sx,frame.sy,frame.w,frame.h,-pos.pivotX,-pos.pivotY)}else if(cols&&sy+16<=img.height){c.rotate(pos.angle);crop(c,img,sx,sy,16,16,-8,-8)}c.restore()}
 drawImpact(c,cam,t){const a=this.impact;if(!a)return;const age=(t-a.start)/300;if(age>=1){this.impact=null;return}const x=(a.x+.5)*this.map.tw-cam.x,y=(a.y+.5)*this.map.th-cam.y;c.save();c.globalAlpha=1-age;c.fillStyle=({'T:WateringCan':'#8dd5ef','T:Pickaxe':'#9ba2a2','T:Axe':'#c49a60','T:Scythe':'#86b44c',Plant:'#d1b16f'})[a.id]||'#b67b42';for(let i=0;i<5;i++){const angle=i*1.256,dist=3+age*12;c.fillRect(Math.round(x+Math.cos(angle)*dist),Math.round(y+Math.sin(angle)*dist-age*(1-age)*14),2,2)}c.restore()}

 async showCivicScene(){
  if(!this.events||!this.session||!this.running)return false;
  const scene=civicScene(this.session,this.map);if(!scene)return false;
  const finished=await this.events.playOriginalScene(scene);
  if(finished)civicState(this.session).scenes[scene.id]=true;
  return finished;
 }
 async leaveMine(message='Você voltou à superfície.'){
  const point=mineState(this.session).returnPoint,path=returnSurfacePath(this.assets,this.session);
  if(!path){this.notice('A saída da expedição não está disponível. Reimporte o mapa de origem.');return}
  const reached=await this.warp({name:'Superfície',returnPath:path,tx:path===point?.path?point.x:undefined,ty:path===point?.path?point.y:undefined,afterNotice:message});
  if(!reached&&this.running&&isMineArea(this.map.path)){
   const farm=this.assets.mapPath(this.session.profile.layout)||this.assets.mapPath('Farm');
   if(farm&&farm!==path)await this.warp({name:'Superfície',returnPath:farm,afterNotice:'A saída original estava bloqueada. Você voltou à fazenda.'});
  }
 }
 async warp(w){
  if(this.busy)return;this.toolAction=null;this.searchAction=null;this.busy=true;
  try{
   let p,entry=null,lobbyName,lobbyArrival;
   if(w.mineLobby||this.session&&mineEntranceName(w.name)){
    const state=mineState(this.session);
    if(!isMineArea(this.map.path)){
     const x=Math.floor(this.player.x/this.map.tw),y=Math.floor(this.player.y/this.map.th),last=this.lastSafeGround;
     const approach=last?.path===this.map.path&&Math.abs(last.x-x)+Math.abs(last.y-y)<=5?last:{x,y};
     const spot=safeReturnLanding(this.map,approach,w);
     state.returnPoint={path:this.map.path,x:Math.floor(spot.x/this.map.tw),y:Math.floor(spot.y/this.map.th)};
     lobbyName=w.name;if(!w.original&&Number.isFinite(w.tx)&&Number.isFinite(w.ty))lobbyArrival={x:w.tx,y:w.ty};
    }
    p=LOBBY_PATH;
   }else if(w.expeditionLevel&&isMineArea(this.map.path)){p=minePath(w.expeditionLevel);
   }else if(w.returnPath&&isMineArea(this.map.path)&&this.assets.has(w.returnPath))p=w.returnPath;
   else p=String(w.name).toLowerCase()==='farm'&&this.session?this.assets.mapPath(this.session.profile.layout):destinationPath(this.assets,w.name,this.locations);
   if(!p)throw Error('Destino não importado: '+w.name);
   this.notice('Entrando em '+w.name+'…');const m=p===LOBBY_PATH&&lobbyName?(await loadImportedLobby(this.assets,this.session,this.locations,path=>this.mapFor(path),lobbyName,lobbyArrival)||makeMineLobby()):await this.mapFor(p);await this.decorate(m);
   const exit=m.warps.find(a=>destinationPath(this.assets,a.name,this.locations)===this.map.path||(isFarmMap(this.map.path)&&String(a.name).toLowerCase()==='farm'));
   const returnHouse=isFarmMap(p)&&/\/farmhouse(?:0|1)?\.(xnb|tmx|tbin)$/i.test(this.map.path)?farmPositions(m).house:null;
   const dest=entry||(m.mineLobby?(w.fromGallery?m.fromGallery:m.entry):m.expedition?m.entry:arrivalPoint(m,w,exit,returnHouse)),spawn=w.returnPath?safeReturnLanding(m,dest):m.spawn(dest.x,dest.y);
   if(!this.running)return;this.map=m;if(m.expedition)expeditionStats(this.session).visits++;Object.assign(this.player,spawn);this.player.dir=w.entry?3:0;this.player.attempt=null;this.player.moving=false;this.player.phase=0;this.player.sitting=false;this.lastSafeGround=null;this.keys.clear();this.warpLock=null;this.impact=null;
   await this.populate();
   this.notice(w.afterNotice||(m.expedition?'Galeria '+m.level+' · Afaste as sentinelas e extraia 2 depósitos para abrir a passagem.':m.mineLobby?(m.importedLobby?'Mapa local carregado. ':'')+'Estação: E na escada para descer, no carrinho para ver andares e serviços, na saída para voltar.':m.mineAccess?'Expedição: procure o marcador dourado MINA nesta área.':''));
   if(this.events&&!isMineArea(m.path)){await this.showCivicScene();if(this.running)await this.events.check()}
   return true;
  }catch(e){this.notice(e.message);return false}finally{this.busy=false}
 }

 frame(t){if(!this.running)return;const dt=Math.min(.05,(t-this.last)/1000);this.last=t;if(!this.busy&&!this.cutscene&&!this.paused()&&!this.dialogue.active){if(this.map.expedition&&tickMine(this.session,this.map,this.player,dt)&&returnSurfacePath(this.assets,this.session)&&t>=(this.mineEvacuationAt||0)){this.mineEvacuationAt=t+2500;const knockedOut=(this.session.health??100)<=0;recoverExpedition(this.session,knockedOut);this.leaveMine(knockedOut?'Você foi resgatado e perdeu parte do dinheiro.':'Você ficou sem energia e voltou à superfície.');this.last=t;this.frameId=requestAnimationFrame(n=>this.frame(n));return}if(!isMineArea(this.map.path)){const x=Math.floor(this.player.x/this.map.tw),y=Math.floor(this.player.y/this.map.th);if((this.lastSafeGround?.path!==this.map.path||this.lastSafeGround.x!==x||this.lastSafeGround.y!==y)&&clearLandingTile(this.map,x,y))this.lastSafeGround={path:this.map.path,x,y}}for(const n of this.npcs)advanceNPC(n,dt,this.map);if(this.strict&&this.session){this.clockTick+=dt;if(this.clockTick>=7){this.clockTick-=7;advanceClock(this.session,10);if(!this.scheduleBusy){this.scheduleBusy=true;this.populate(true).catch(console.warn).finally(()=>this.scheduleBusy=false)}}}if(this.searchAction){this.searchAction=tickSearch(this.searchAction,t,a=>{if(a.mapPath!==this.map.path)return {ok:false};const result=collectBin(this.session,this.inventory,a.target);if(result.ok)this.inventory.draw(document.querySelector('#bar'));this.notice(result.message);return result});this.player.attempt=null}else if(this.toolAction){this.advanceTool(t);this.player.attempt=null}else this.player.update(dt,this.keys,this.map);const w=transitionAt(this.map,this.player,this.player.attempt);if(this.map.mineLobby){if(w&&this.map.importedLobby&&this.map.interactionPoints.surface.some(p=>p.x===w.x&&p.y===w.y))this.leaveMine();}else if(!w)this.warpLock=null;else{const key=this.map.path+':'+w.x+':'+w.y;if(key!==this.warpLock){this.warpLock=key;if(mineEntranceName(w.name)||communityName(w.name)||doorAllowed(w,this.session?.minutes,this.session))this.warp(w)}}}try{this.render(t)}catch(e){this.stop();this.notice('Erro de renderização: '+e.message);return}this.frameId=requestAnimationFrame(n=>this.frame(n))}
 render(t){const c=this.ctx,m=this.map,p=this.player,scale=3,w=this.canvas.width/scale,h=this.canvas.height/scale,cam={w,h,x:Math.floor(m.w*m.tw<w?(m.w*m.tw-w)/2:Math.max(0,Math.min((this.eventCamera?.x??p.x)-w/2,m.w*m.tw-w))),y:Math.floor(m.h*m.th<h?(m.h*m.th-h)/2:Math.max(0,Math.min((this.eventCamera?.y??p.y)-h/2,m.h*m.th-h)))};this.camera=cam;this.renderScale=scale;c.setTransform(1,0,0,1,0,0);c.fillStyle='#101510';c.fillRect(0,0,this.canvas.width,this.canvas.height);c.setTransform(scale,0,0,scale,0,0);c.imageSmoothingEnabled=false;m.draw(c,cam,false,t);if(this.crops)drawPlots(c,m,this.session,this.crops,this.farmingTextures,cam,false);for(const a of m.furniture||[])if(a.background)drawFurniture(c,a,cam);const actors=[...this.npcs.filter(n=>presentNPC(n,m)),{...p,isPlayer:true},...(m.structures||[]).map(s=>({...s,isStructure:true})),...(m.bus?[{...m.bus,isStructure:true}]:[]),...(m.terrain||[]).map(s=>({...s,isTerrain:true})),...(m.furniture||[]).filter(s=>!s.background).map(s=>({...s,isFurniture:true}))].sort((a,b)=>(a.sortY??a.y)-(b.sortY??b.y));
 for(const a of actors){if(a.isPlayer){const action=this.toolAction,pose=action?actionPose(action.sequence,t-action.start):null;if(p.dir===3)this.drawTool(c,cam,p,t);if(this.searchAction){const motion=searchMotion(this.searchAction,t),target=this.searchAction.target,dx=(target.x+.5)*m.tw-p.x,dy=(target.y+.5)*m.th-p.y;c.save();c.translate(Math.sign(dx)*motion*2,Math.sign(dy)*motion*2+motion*3);p.draw(c,cam,pose);c.restore()}else p.draw(c,cam,pose);if(p.dir!==3)this.drawTool(c,cam,p,t);continue}if(a.isFurniture){drawFurniture(c,a,cam);continue}if(a.isTerrain){const shake=a.shakeUntil>t?Math.round(Math.sin((a.shakeUntil-t)*.09)*2):0;drawTerrain(c,a,shake?{...cam,x:cam.x-shake}:cam);continue}if(a.isStructure){const draw=s=>crop(c,s.image,s.sx,s.sy,s.w,s.h,Math.round(s.x-cam.x),Math.round(s.y-cam.y));for(const l of a.overlays||[])if(l.background)draw(l);draw(a);for(const l of a.overlays||[])if(!l.background)draw(l);continue}
 const x=Math.round(a.x-cam.x),y=Math.round(a.y-cam.y),frame=npcFrame(a,t),cols=Math.floor(a.image.width/a.w),sx=a.eventFrame!=null?a.eventFrame%cols*a.w:frame.sx,sy=a.eventFrame!=null?Math.floor(a.eventFrame/cols)*a.h:frame.sy;const frameRect=visibleFrame(a,sx,sy);crop(c,a.image,frameRect.sx,frameRect.sy,a.w,a.h,x-a.w/2,y-a.h+3);
 }
 if(this.crops)drawPlots(c,m,this.session,this.crops,this.farmingTextures,cam,true);this.drawImpact(c,cam,t);m.draw(c,cam,true,t);if(this.session&&m.civicObjects?.length)drawCivic(c,m,this.session,cam,t,this.searchAction,this.inventory);if(m.mineAccess){const x=m.mineAccess.x*m.tw-cam.x,y=m.mineAccess.y*m.th-cam.y;c.fillStyle='#29263c';c.fillRect(x+1,y+1,14,14);c.fillStyle='#edc775';c.fillRect(x+3,y+3,10,2);c.fillRect(x+6,y+5,4,8);c.fillStyle='#f8e3ab';c.font='8px sans-serif';c.fillText('MINA',x-2,y-3)}}
 // Clicks only interact with adjacent civic objects, never through walls or from across the map.
 civicClick(x,y){
  if(!this.camera||!this.map.civicObjects?.length)return false;
  const tx=Math.floor((this.camera.x+x/this.renderScale)/this.map.tw),ty=Math.floor((this.camera.y+y/this.renderScale)/this.map.th);
  const px=Math.floor(this.player.x/this.map.tw),py=Math.floor(this.player.y/this.map.th);
  if(Math.abs(tx-px)+Math.abs(ty-py)>1||!this.map.civicObjects.some(o=>o.x===tx&&o.y===ty))return false;
  this.faceClick(x,y);return true;
 }
 faceClick(x,y){if(this.toolAction||this.searchAction)return;const c=this.camera;if(!c)return;const dx=c.x+x/this.renderScale-this.player.x,dy=c.y+y/this.renderScale-this.player.y;if(Math.hypot(dx,dy)>72)return;this.player.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?1:2):(dy>0?0:3)}
 snapshot(){return {map:this.map.path,x:this.player.x,y:this.player.y,...(this.map.sourcePath?{lobbySource:this.map.sourcePath}:{})}}
 stop(){this.running=false;this.events?.cancelOriginalScene?.();cancelAnimationFrame(this.frameId);this.keys.clear();this.dialogue.close()}
}
