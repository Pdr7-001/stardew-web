import {presentNPC} from './schedule.js';
import {speechPages,portraitRect,localized} from './speech.js';import {actorImage} from './actors.js';
import {splitCommands} from './intro.js';import {direction} from './actors.js';
const tokens=s=>(s.match(/"(?:[^"\\]|\\.)*"|\S+/g)||[]).map(v=>v.replace(/^"|"$/g,''));
export function compileEvent(script){const a=splitCommands(script),music=a.shift(),view=tokens(a.shift()||'').map(Number),actors=[],p=tokens(a.shift()||'');for(let i=0;i+3<p.length;i+=4){const [name,x,y,d]=p.slice(i,i+4);if([x,y,d].every(v=>Number.isFinite(Number(v))))actors.push({name,x:Number(x),y:Number(y),dir:direction(Number(d))})}return {music,view,actors,commands:a.map(tokens)}}
export function eventEligible(key,session){const [id,...rules]=key.split('/');if(session.seenEvents?.includes(id))return false;if(id==='60367'&&session.introSeen)return false;for(const rule of rules){const [cmd,...args]=rule.split(' ');switch(cmd){case 't':{const t=Math.floor(session.minutes/60)*100+session.minutes%60;if(t<Number(args[0])||t>Number(args[1]))return false;break}case 'd':if(args.includes(String(session.day)))return false;break;case 'e':if(!args.every(v=>session.seenEvents?.includes(v)))return false;break;case 'k':if(args.some(v=>session.seenEvents?.includes(v)))return false;break;case 's':if(!args.includes(session.season))return false;break;case 'y':if(session.year<Number(args[0]))return false;break;case 'f':if(args.length%2!==0||!args.every((n,i)=>i%2===0?(session.friendship?.[n.toLowerCase()]||0)>=Number(args[i+1]):true))return false;break;default:return false}}return true}
const sleep=ms=>new Promise(r=>setTimeout(r,Math.max(0,Math.min(8000,ms||0))));
export class EventPlayer{
 constructor(engine,el){this.engine=engine;this.el=el;this.active=false;this.unsupported=new Set()}
 async text(name,text){const el=this.el,portrait=el.querySelector('canvas'),e=this.engine;el.hidden=false;el.querySelector('strong').textContent=name;let img=null;const n=e.npcs.find(a=>a.name.toLowerCase()===name.toLowerCase());for(const p of [n?.portrait,'portraits/'+name+'.png'].filter(Boolean))if(name&&e.assets.has(p))try{img=await e.assets.image(p);break}catch{}
 for(const page of speechPages(text,e.session.profile,e.session)){el.querySelector('p').textContent=page.text;portrait.hidden=!img;if(img){const c=portrait.getContext('2d');c.clearRect(0,0,64,64);c.imageSmoothingEnabled=false;c.drawImage(img,...portraitRect(img,page.portrait),0,0,64,64)}await new Promise(r=>{el.querySelector('button').onclick=r})}el.hidden=true}

 // The original engine's short narrated scenes have an explicit cancellation and
 // completion lifecycle; they never mark a scene as seen when interrupted.
 async playOriginalScene(scene){
  if(this.active||!this.engine.running||!scene?.pages?.length)return false;
  const e=this.engine,el=this.el,button=el.querySelector('button'),oldCamera=e.eventCamera,oldCutscene=e.cutscene;
  this.active=true;e.cutscene=true;e.keys.clear();e.eventCamera=scene.focus||null;
  try{
   el.querySelector('canvas').hidden=true;el.querySelector('strong').textContent='Projeto do bairro';el.hidden=false;
   for(const page of scene.pages){
    if(!e.running)return false;el.querySelector('p').textContent=page;
    const continued=await new Promise(resolve=>{this.cancelOriginalScene=()=>resolve(false);button.onclick=()=>resolve(true)});
    if(!continued||!e.running)return false;
   }
   return true;
  }finally{button.onclick=null;delete this.cancelOriginalScene;el.hidden=true;e.eventCamera=oldCamera;e.cutscene=oldCutscene;e.keys.clear();this.active=false}
 }
 async play(script,mapPath){if(this.active)return false;const e=this.engine,s=e.session,ev=compileEvent(script);if(!eventCastValid(ev))return false;const images=new Map();for(const name of eventSpeakers(ev)){if(name.toLowerCase()==='farmer')continue;const def=e.homes.find(h=>h.name.toLowerCase()===name.toLowerCase())||{name,w:16,h:32};const img=await actorImage(e.assets,def,s,true);if(!img)return false;images.set(name.toLowerCase(),img)}const old={map:e.map,npcs:e.npcs,x:e.player.x,y:e.player.y,dir:e.player.dir};this.active=true;e.cutscene=true;e.keys.clear();const actors=new Map();
 try{if(mapPath&&mapPath!==e.map.path){e.map=await e.mapFor(mapPath);await e.decorate(e.map)}e.npcs=[];
 for(const a of ev.actors){const pos={x:(a.x+.5)*e.map.tw,y:(a.y+.5)*e.map.th,dir:a.dir};if(/^farmer$/i.test(a.name)){Object.assign(e.player,pos);actors.set('farmer',e.player);continue}const def=e.homes.find(h=>h.name.toLowerCase()===a.name.toLowerCase())||{name:a.name,w:16,h:32};const appearance=images.get(a.name.toLowerCase())||await actorImage(e.assets,def,s,true);if(!appearance)continue;const n={...pos,name:a.name,...appearance,moving:false};e.npcs.push(n);actors.set(a.name.toLowerCase(),n)}
 const addActor=async(name,x,y,d)=>{if(!name||![x,y,d].every(Number.isFinite))return;const key=name.toLowerCase(),existing=actors.get(key);if(existing){existing.x=(x+.5)*e.map.tw;existing.y=(y+.5)*e.map.th;existing.dir=direction(d);existing.hidden=false;return}const def=e.homes.find(h=>h.name.toLowerCase()===key)||{name,w:16,h:32};const appearance=images.get(key)||await actorImage(e.assets,def,s,true);if(!appearance)return;const n={...appearance,name,x:(x+.5)*e.map.tw,y:(y+.5)*e.map.th,dir:direction(d),moving:false};actors.set(key,n);e.npcs.push(n)};
 const setView=(x,y)=>{e.eventCamera=Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&y>=0?{x:x*e.map.tw,y:y*e.map.th}:null};setView(...ev.view);
 for(const [cmd,...args] of ev.commands){if(!e.running)return false;const c=cmd.toLowerCase(),a=actors.get(args[0]?.toLowerCase());
 if(c==='end'){if(args[0]==='beginGame')this.beginGame=true;break;}
 if(c==='speak'||c==='textabovehead'){if(!a||a!==e.player&&(!presentNPC(a,e.map)||e.map.npcOccluded?.(a.x,a.y)))return false;if(a!==e.player){e.eventCamera={x:a.x,y:a.y-12}}await this.text(args[0]||'',args.slice(1).join(' '));continue}
 if(c==='message'){await this.text('',args.join(' '));continue}
 if(c==='pause'){await sleep(Number(args[0]));continue}
 if(c==='facedirection'&&a){a.dir=direction(Number(args[1]));continue}
 if(c==='viewport'){const follow=actors.get(args[0]?.toLowerCase());if(follow)e.eventCamera={x:follow.x,y:follow.y};else setView(Number(args[0]),Number(args[1]));continue}if(c==='changeLocation'||c==='changelocation'){const path=e.assets.mapPath(args[0]);if(path){e.map=await e.mapFor(path);await e.decorate(e.map);e.eventCamera=null}continue}if(c==='busdriveoff'&&e.map.bus){e.map.bus={...e.map.bus};const start=e.map.bus.x;for(let i=0;i<35;i++){e.map.bus.x=start+i*5;await sleep(35)}continue}
 if(c==='warp'&&a){a.x=(Number(args[1])+.5)*e.map.tw;a.y=(Number(args[2])+.5)*e.map.th;continue}
 if(c==='showframe'&&a){a.eventFrame=Number(args[1]);continue}if(c==='addactor'){await addActor(args[0],Number(args[1]),Number(args[2]),Number(args[3]??2));continue}if(c==='removeactor'&&a){a.hidden=true;continue}if((c==='unshowframe'||c==='stopanimation')&&a){delete a.eventFrame;continue}
 if(c==='move'){const jobs=[];for(let i=0;i+3<args.length;i+=4){const actor=actors.get(args[i]?.toLowerCase()),dx=Number(args[i+1]),dy=Number(args[i+2]),d=Number(args[i+3]);if(actor&&[dx,dy,d].every(Number.isFinite))jobs.push(this.move(actor,dx*e.map.tw,dy*e.map.th,d))}await Promise.all(jobs);continue}
 if(['playmusic','playsound','stopmusic','skippable','emote','globalfade','fade','waitforalldownloads'].includes(c))continue;
 this.unsupported.add(cmd);
 }return true;
 }finally{e.map=old.map;e.npcs=old.npcs;Object.assign(e.player,{x:old.x,y:old.y,dir:old.dir,moving:false});delete e.player.eventFrame;e.eventCamera=null;e.cutscene=false;e.keys.clear();this.el.hidden=true;this.active=false}
 }
 move(a,dx,dy,d){const x=a.x,y=a.y,duration=Math.max(100,Math.min(10000,Math.hypot(dx,dy)/45*1000)),start=performance.now();a.moving=true;delete a.eventFrame;a.dir=Math.abs(dx)>Math.abs(dy)?dx>0?1:2:dy>0?0:3;return new Promise(resolve=>{const frame=t=>{const f=Math.min(1,(t-start)/duration);a.x=x+dx*f;a.y=y+dy*f;a.phase=(t-start)/1000;if(f<1&&this.engine.running)requestAnimationFrame(frame);else{a.moving=false;a.dir=direction(d);resolve()}};requestAnimationFrame(frame)})}
 async check(){if(this.active)return;const e=this.engine,p=e.map.path.split('/').pop().replace(/\.[^.]+$/,'');const data=await localized(e.assets,'data/events/'+p);for(const [k,v] of Object.entries(data)){if(typeof v!=='string'||!automaticEventAllowed(k,e.session)||!eventCastValid(compileEvent(v)))continue;try{if(await this.play(v,e.map.path)){e.session.seenEvents.push(k.split('/')[0]);break}}catch(err){console.warn('Evento adiado:',k,err)}}}
}

export function eventSpeakers(ev){return [...new Set(ev.commands.filter(([cmd])=>/^(speak|textabovehead)$/i.test(cmd)).map(([,name])=>name).filter(Boolean))]}
export function eventCastValid(ev){const active=new Set(ev.actors.map(a=>a.name.toLowerCase()));for(const [cmd,name] of ev.commands){const c=cmd.toLowerCase(),n=name?.toLowerCase();if(c==='addactor'&&n)active.add(n);if(c==='removeactor'&&n)active.delete(n);if((c==='speak'||c==='textabovehead')&&(!n||!active.has(n)))return false}return ev.actors.length>0}
export function automaticEventAllowed(key,session){const [id,...rules]=key.split('/');return id!=='60367'&&rules.length>0&&rules.some(r=>/^(t|f|e|k|d|s|y)\s/.test(r))&&eventEligible(key,session)}
