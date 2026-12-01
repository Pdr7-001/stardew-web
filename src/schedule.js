import {transitAt,transitWeights} from './npc-network.js';
import {direction} from './actors.js';
import {destinationPath} from './world.js';
export function scheduleSegments(text){return String(text||'').match(/(?:"(?:[^"\\]|\\.)*"|[^/"])+/g)?.map(x=>x.trim()).filter(Boolean)||[]}
export function chooseSchedule(data,s,depth=0,key=null){
 if(depth>8||!data)return '';
 const day=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][((s.day||1)-1)%7],season=s.season||'spring',find=k=>data[k]??Object.entries(data).find(([x])=>x.toLowerCase()===String(k).toLowerCase())?.[1];
 const hearts=Math.min(14,Math.max(0,Math.floor((s.friendship?.[String(s.scheduleNPC||'').toLowerCase()]||0)/250))),levels=Array.from({length:hearts},(_,i)=>hearts-i),keys=key?[key]:[season+'_'+s.day,...levels.map(h=>s.day+'_'+h),String(s.day),...(s.scheduleNPC?.toLowerCase()==='pam'&&s.mailReceived?.includes('ccVault')?['bus']:[]),...(s.raining?[(s.day%2?'rain2':'rain'),'rain']:[]),...levels.map(h=>season+'_'+day+'_'+h),season+'_'+day,day,season,'spring_'+day,...levels.map(h=>season+'_spring_'+h),'spring','default'];
 for(const k of keys){let v=find(k);if(typeof v!=='string'||!v.trim())continue;v=v.trim();
 let pieces=scheduleSegments(v);
 if(/^NOT\s+friendship\b/i.test(pieces[0])){const pairs=pieces.shift().trim().split(/\s+/).slice(2);let met=false;for(let i=0;i+1<pairs.length;i+=2)if((s.friendship?.[pairs[i].toLowerCase()]||0)>=Number(pairs[i+1])*250)met=true;if(met){if(String(k).toLowerCase()==='spring')continue;const result=chooseSchedule(data,s,depth+1,'spring');if(result)return result;continue}}
 else if(/^MAIL\s+/i.test(pieces[0])){const mail=pieces.shift().trim().split(/\s+/)[1];const branch=(s.mailReceived||[]).includes(mail)||(s.worldState||[]).includes(mail)?1:0;const selected=pieces[branch];if(!selected)continue;pieces=[selected,...pieces.slice(2)];}
 v=pieces.join('/');
 const go=/^GOTO\s+(\S+)/i.exec(v);if(go){const target=go[1].split('/')[0];if(target.toLowerCase()==='no_schedule')return 'NO_SCHEDULE';const result=chooseSchedule(data,s,depth+1,target.toLowerCase()==='season'?season:target);if(result)return result;continue}
 if(/^a?\d{1,4}\s/i.test(v))return v;
 }return '';
}
export function parseSchedule(text,home){
 let location=home.location;const points=[{time:0,location,tile:home.tile||{},dir:home.dir}];
 for(const segment of scheduleSegments(text)){const a=segment.trim().match(/"[^"]*"|\S+/g)||[],t=/^(a)?(\d{1,4})$/i.exec(a.shift()||'');if(!t)continue;const h=Number(t[2]);if(h%100>=60)continue;const time=Math.floor(h/100)*60+h%100;if(a[0]?.toLowerCase()==='bed'){location=home.location;points.push({time,location,tile:home.tile||{},dir:home.dir,arrive:!!t[1],animation:home.name?.toLowerCase()+'_sleep'});continue}
 if(!/^-?\d+$/.test(a[0]||''))location=a.shift()||location;const x=Number(a.shift()),y=Number(a.shift());if(!Number.isInteger(x)||!Number.isInteger(y))continue;const d=/^[0-3]$/.test(a[0]||'')?direction(Number(a.shift())):0;const p={time,location,tile:{x,y},dir:d,arrive:!!t[1],animation:a[0]?.startsWith('"')?null:a[0]||null,dialogue:a.find(x=>x.startsWith('"'))?.slice(1,-1)};if(time===0)points[0]=p;else points.push(p);
 }return points.sort((a,b)=>a.time-b.time);
}
export function findPath(map,start,end,limit=20000){
 const k=(x,y)=>y*map.w+x, valid=(x,y)=>x>=0&&y>=0&&x<map.w&&y<map.h;
 if(!valid(start.x,start.y)||!valid(end.x,end.y))return [];
 const first=k(start.x,start.y),last=k(end.x,end.y),prev=new Map([[first,-1]]),queue=[first];
 for(let i=0;i<queue.length&&i<limit;i++){const n=queue[i];if(n===last){const out=[];let at=n;while(at!==first){out.push({x:at%map.w,y:Math.floor(at/map.w)});at=prev.get(at)}return out.reverse()}
 const x=n%map.w,y=Math.floor(n/map.w);
 for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){const X=x+dx,Y=y+dy,z=k(X,Y);if(!valid(X,Y)||prev.has(z)||(map.npcBlocked?map.npcBlocked((X+.5)*map.tw,(Y+.5)*map.th):map.blocked((X+.5)*map.tw,(Y+.5)*map.th)))continue;prev.set(z,n);queue.push(z)}
 }return [];
}
export function scheduledPosition(points,minutes){let i=0;while(i+1<points.length&&points[i+1].time<=minutes)i++;return {current:points[i],previous:points[Math.max(0,i-1)],index:i}}
export function npcFrame(a,time){if(!a.moving&&a.activityFrames?.length){const i=a.activityFrames[Math.floor(time/180)%a.activityFrames.length],cols=Math.max(1,Math.floor(a.image.width/a.w));return {sx:i%cols*a.w,sy:Math.floor(i/cols)*a.h}}const row=[0,1,3,2][a.dir]??0,frame=a.moving?[0,1,2,3][Math.floor(time/125)%4]:0,cols=Math.max(1,Math.floor((a.image?.width||a.w*4)/a.w)),i=row*4+frame;return {sx:i%cols*a.w,sy:Math.floor(i/cols)*a.h}}
export function advanceNPC(a,dt,map){if(!a.route?.length){a.moving=false;return}const n=a.route[0],x=(n.x+.5)*map.tw,y=(n.y+.5)*map.th,dx=x-a.x,dy=y-a.y,d=Math.hypot(dx,dy),step=40*dt;a.moving=true;a.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?1:2):(dy>0?0:3);if(d<=step){a.x=x;a.y=y;a.route.shift();if(!a.route.length){a.moving=false;a.dir=a.endDir??a.dir}}else{a.x+=dx/d*step;a.y+=dy/d*step}}
export async function loadSchedules(assets,homes,session,locations={}){return Promise.all(homes.map(async h=>{let data={},errors=[];for(const name of [h.name,...(h.formerNames||[])]){const p='characters/schedules/'+name+'.json';for(const path of [p,p.replace('.json','.pt-br.json')])if(assets.has(path))try{Object.assign(data,await assets.json(path))}catch(e){errors.push(e.message);console.warn(path,e)}if(Object.keys(data).length)break}const raw=chooseSchedule(data,{...session,scheduleNPC:h.name}),points=resolveSchedulePoints(parseSchedule(raw,h),data,h,assets,locations,session);return {...h,points,scheduleStatus:raw==='NO_SCHEDULE'?'inactive':points.length>1?'scheduled':raw?'home-only':errors.length?'decode-error':Object.keys(data).length?'no-matching-day':'no-file',scheduleErrors:errors}}))}
export function travelPosition(points,minutes,resolve,network=null){
 let current=points[0],previous=current,index=0,phase='stationary',transit=null;
 for(let i=1;i<points.length;i++){const next=points[i],prior=current,from=resolve(prior.location),to=resolve(next.location),cross=!!from&&!!to&&from!==to;if(!to)continue;const edges=cross&&network?network.route(from,to):[];
 const dist=Math.abs((next.tile?.x||0)-(prior.tile?.x||0))+Math.abs((next.tile?.y||0)-(prior.tile?.y||0)),weights=edges.length?transitWeights(edges,prior.tile,next.tile):null,travel=cross?(weights?weights.reduce((a,b)=>a+b,0):20):Math.max(5,Math.min(60,Math.ceil(dist*.65))),start=next.arrive?Math.max(prior.time,next.time-travel):next.time;
 if(minutes<start)break;previous=prior;current=next;index=i;const switchAt=cross?start+Math.min(10,travel/2):start;
 phase=cross&&minutes<switchAt?'departing':minutes<start+travel?'arriving':'stationary';transit=edges.length&&minutes<start+travel?transitAt(edges,(minutes-start)/travel,weights):null;
 }
 return {current,previous,index,phase,transit};
}
function connection(map,dest,resolve){
 const warp=(map.warps||[]).find(w=>resolve(w.name)===dest);
 if(warp)return {x:warp.x,y:warp.y};
 const doors=[...(map.derivedDoors||[]),...(map.npcDoors||[])],door=doors.find(d=>resolve(d.name)===dest);
 return door?{x:door.x,y:door.y+1}:null;
}
export function localPlan(assets,locations,map,n,minutes,network=null){
 const resolve=name=>destinationPath(assets,name,locations);
 if(!n.points?.length)return null;const {current,previous,index,phase,transit}=travelPosition(n.points,minutes,resolve,network),dest=resolve(current.location),from=resolve(previous.location);
 if(transit){if(transit.path!==map.path)return null;const entry=transit.entry||previous.tile||{},exit=transit.exit||current.tile||{},start=npcSpawn(map,entry.x,entry.y),target=npcSpawn(map,exit.x,exit.y),route=npcRoute(map,start,target),placed=routeProgress(map,start,route,transit.progress||0);return {start:route.length?placed.start:target,target,route:placed.route,index:index*100+transit.index+1,endDir:current.dir,dialogue:transit.exit?null:current.dialogue,animation:transit.exit?null:current.animation}}

 if(phase==='departing'){
  if(from!==map.path)return null;
  const start=npcSpawn(map,previous.tile?.x,previous.tile?.y),exit=connection(map,dest,resolve),target=exit?npcSpawn(map,exit.x,exit.y):start,route=npcRoute(map,start,target);
  return {start:route.length?start:target,target,route,index:-index,endDir:previous.dir,dialogue:previous.dialogue};
 }
 if(dest!==map.path)return null;
 const target=npcSpawn(map,current.tile?.x,current.tile?.y);let start=target;
 if(phase==='arriving'&&from===dest)start=npcSpawn(map,previous.tile?.x,previous.tile?.y);
 else if(phase==='arriving'){const entry=connection(map,from,resolve);if(entry)start=npcSpawn(map,entry.x,entry.y)}
 const route=npcRoute(map,start,target);return {start:route.length?start:target,target,route,index,endDir:current.dir,dialogue:current.dialogue,animation:current.animation};
}

export async function recoverScheduleHomes(assets,homes,session,excluded=new Set()){const known=new Map(homes.map(h=>[h.name.toLowerCase(),h]));for(const p of assets.keys('characters/schedules/','.json')){const name=p.split('/').pop().replace(/(?:\.pt-br)?\.json$/,'');if(name.includes('.')||known.has(name)||excluded.has(name)||/^(leo|leomainland|krobus|dwarf|sandy|birdie|professorsnail|qi|marlon|gil|wizard|bouncer)$/.test(name))continue;if(!assets.has('characters/'+name+'.png')&&!assets.keys('characters/','.png').some(p=>p.split('/').length===2&&p.split('/').pop().startsWith(name+'_')))continue;try{const d=await assets.json(p),text=chooseSchedule(d,session)||Object.values(d).find(v=>typeof v==='string'&&/^(?:a?\d|NOT\s|MAIL\s)/i.test(v));const m=/(?:^|\/)a?\d+\s+(\S+)\s+(-?\d+)\s+(-?\d+)(?:\s+([0-3])(?=\s|\/|$))?/.exec(text||'');if(m)known.set(name,{name,location:m[1],tile:{x:+m[2],y:+m[3]},dir:direction(m[4]==null?2:+m[4]),texture:name,w:16,h:32,appearances:[]})}catch(e){console.warn(p,e)}}return [...known.values()]}

// Respect schedule coordinates, but prefer nearby walkable ground not hidden behind an opaque foreground tile.
export function npcSpawn(map,x,y){const base=map.spawn(x,y);if(!map.npcOccluded||!map.npcOccluded(base.x,base.y))return base;for(let r=1;r<=3;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;const px=(Math.floor(base.x/map.tw)+dx+.5)*map.tw,py=(Math.floor(base.y/map.th)+dy+.5)*map.th;if(!map.blocked(px,py)&&!map.warpAt(px,py)&&!map.npcOccluded(px,py))return {x:px,y:py}}return base}
export function presentNPC(actor,map){return !!actor&&!actor.hidden&&!!actor.image&&actor.w>0&&actor.h>0&&(!actor.validFrames||actor.validFrames.length>0)&&Number.isFinite(actor.x)&&Number.isFinite(actor.y)&&actor.x>=0&&actor.y>=0&&actor.x<map.w*map.tw&&actor.y<map.h*map.th}
export function nearbyNPC(player,map,actors,radius=26){return actors.filter(a=>presentNPC(a,map)&&!map.npcOccluded?.(a.x,a.y)).map(n=>({n,d:Math.hypot(player.x-n.x,player.y-n.y)})).filter(a=>a.d<=radius).sort((a,b)=>a.d-b.d)[0]?.n||null}

export function npcRoute(map,start,end){const tile=p=>({x:Math.floor(p.x/map.tw),y:Math.floor(p.y/map.th)});return findPath(map,tile(start),tile(end))}

export function activityFrames(data,name){if(!name)return [];const v=data?.[name]??Object.entries(data||{}).find(([k])=>k.toLowerCase()===name.toLowerCase())?.[1];if(typeof v!=='string')return [];const part=v.split('/')[1]||v.split('/')[0];return part.trim().split(/\s+/).filter(x=>/^\d+$/.test(x)).map(Number)}

export function resolveSchedulePoints(points,data,home,assets,locations,session){
 const defaultRaw=chooseSchedule(data,session,0,'default')||chooseSchedule(data,session,0,'spring'),defaultPoints=parseSchedule(defaultRaw,home),last=defaultPoints.at(-1);
 return points.map(p=>{let v=p;if(p.animation===home.name?.toLowerCase()+'_sleep'&&last&&last!==defaultPoints[0]&&!last.animation?.endsWith('_sleep'))v={...p,location:last.location,tile:last.tile,dir:last.dir};if(destinationPath(assets,v.location,locations))return v;
 const replacement=Object.entries(data).find(([k])=>k.toLowerCase()===String(v.location).toLowerCase()+'_replacement')?.[1];if(typeof replacement==='string'){const [loc,x,y,d]=replacement.trim().split(/\s+/);if(destinationPath(assets,loc,locations)&&Number.isInteger(+x)&&Number.isInteger(+y))return {...v,location:loc,tile:{x:+x,y:+y},dir:direction(Number(d))}}
 return v});
}
export function routeProgress(map,start,route,progress){if(!route.length)return {start,route};const i=Math.min(route.length-1,Math.max(0,Math.floor(route.length*Math.max(0,Math.min(.999,progress)))));if(i===0)return {start,route};const p=route[i-1];return {start:{x:(p.x+.5)*map.tw,y:(p.y+.5)*map.th},route:route.slice(i)}}
