// Render local dialogue, evaluating supported commands before token removal.
const gender=(a,p)=>p.gender==='female'?(a[1]??a[0]):a[0];
export function speechPages(raw,profile={},state={}){
 let text=String(raw??'').replace(/\$\{([^{}]*?)\}/g,(_,v)=>gender(v.split('^'),profile)).replace(/\[PlayerName\]|\[FarmerName\]/gi,()=>profile.name||'Fazendeiro').replace(/\[FarmName\]/gi,()=>profile.farm||'Vale').replace(/\[FavoriteThing\]/gi,()=>profile.favorite||'');
 const weeks=text.split('||');text=weeks[Math.floor(((state.day||1)-1)/7)%weeks.length];
 const emotions={h:1,s:2,u:3,l:4,a:5,n:0},out=[],parts=text.split('#');
 let question=null,breakAfter=false;
 const clean=part=>{let portrait=0;part=part.replace(/\$(\d+|[hsulan])(?=$|[^A-Za-z0-9])/g,(_,p)=>{portrait=emotions[p]??Number(p);return ''});if(part.includes('^'))part=gender(part.split('^'),profile);
 const names={farm:profile.farm||'Vale',favorite:profile.favorite||'',firstnameletter:(profile.name||'').slice(0,Math.floor((profile.name||'').length/2)),pet:profile.pet||'',time:state.minutes!=null?String(Math.floor(state.minutes/60)).padStart(2,'0')+':'+String(state.minutes%60).padStart(2,'0'):'',spouse:state.spouse||''};
 part=part.replace(/@/g,()=>profile.name||'Fazendeiro').replace(/%([a-z]+)\b/gi,(_,k)=>names[k.toLowerCase()]??'').replace(/\{0\}/g,()=>profile.name||'').replace(/\{1\}/g,()=>profile.farm||'').replace(/%\d+\b/g,'').replace(/\$(?:pause|[a-zA-Z]+|\d+)(?:\s+\d+)?/g,'').replace(/^[%#]+/,'').replace(/\\n/g,'\n').replace(/\\"/g,'"').replace(/\s+([,.!?])/g,'$1').trim();return {text:part,portrait:Number.isFinite(portrait)?portrait:0}};
 for(let i=0;i<parts.length;i++){let part=parts[i].trim();if(!part)continue;
 if(part==='$b')continue;if(part==='$e'){if(out.length)out.at(-1).breakAfter=true;continue}if(part==='$k')break;
 let m;
 if((m=/^\$q\s+(\S+)\s+(\S+)/.exec(part))){const fallback=m[2],known=m[1].split('/').some(id=>state.answers?.includes(id));if(known&&state.dialogue?.[fallback]){out.push(...speechPages(state.dialogue[fallback],profile,{...state,dialogue:null}));break}question={...clean(parts[++i]||''),choices:[]};out.push(question);continue}
 if((m=/^\$r\s+(\S+)\s+(-?\d+)\s+(\S+)/.exec(part))){const label=clean(parts[++i]||'').text;if(question&&label)question.choices.push({id:m[1],points:Number(m[2]),reaction:m[3],text:label});continue}
 if((m=/^\$y\s+['"]?(.*)/.exec(part))){const a=m[1].replace(/['"]$/,'').split('*');const page={...clean(a.shift()||''),choices:[]};for(let j=0;j+1<a.length;j+=2)page.choices.push({id:'quick:'+a[j],points:0,reactionText:a[j+1],text:clean(a[j]).text});out.push(page);continue}
 if((m=/^\$(d|p|query)\s+(.+)/.exec(part))){const a=(parts[++i]||'').split('|');let yes=m[1]==='p'?m[2].split('|').some(x=>state.answers?.includes(x)):m[1]==='d'?!!state.flags?.[m[2]]:false;part=yes?a[0]:(a.slice(1).join('|')||'');}
 else if((m=/^\$c\s+([0-9.]+)/.exec(part))){const a=parts[++i]||'',b=parts[++i]||'';part=Number(m[1])>=.5?a:b}
 else if(/^\$[a-z]+(?:\s|$)/i.test(part)&&!/^\$[hsulan](?:\s|$)/.test(part))continue;
 const p=clean(part);if(p.text)out.push(p);
 }return out.filter(p=>p.text);
}
export function portraitRect(img,index){const cols=Math.floor(img.width/64),rows=Math.floor(img.height/64);if(!cols||!rows)return [0,0,Math.min(64,img.width),Math.min(64,img.height)];const i=index>=0&&index<cols*rows?index:0;return [i%cols*64,Math.floor(i/cols)*64,64,64]}
export async function localized(assets,path){const p=path.replace(/\.json$/,'');let data={};for(const name of [p+'.json',p+'.pt-br.json'])if(assets.has(name))try{Object.assign(data,await assets.json(name))}catch(e){console.warn(name,e)}return data}
export async function localString(assets,reference,profile={}){const [path,key]=reference.replace(/\\/g,'/').split(':');if(!key)return null;const d=await localized(assets,path);const s=d[key];return typeof s==='string'?s.replace(/\{0\}/g,profile.name||'').replace(/\{1\}/g,profile.farm||''):null}
