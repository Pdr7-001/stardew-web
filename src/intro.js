// Play the text commands present in the user's local event; never ship dialogue assets.
export function splitCommands(script){const out=[];let q=false,s='';for(const c of String(script)){if(c==='"')q=!q;if(c==='/'&&!q){out.push(s.trim());s=''}else s+=c}if(s.trim())out.push(s.trim());return out}
export function introLines(script){
 const lines=[];for(const command of splitCommands(script)){
 const match=/^(speak|message|textAboveHead)\s+(?:(\S+)\s+)?("(?:[^"\\]|\\.)*")/i.exec(command);
 if(match){lines.push({name:match[1].toLowerCase()==='message'?'':match[2]||'',text:match[3].slice(1,-1)});continue}
 const message=/^message\s+"([^"]+)"/i.exec(command);if(message)lines.push({name:'',text:message[1]});
 }return lines;
}
export async function loadIntro(assets){
 // The arrival event is distinct from the hardcoded grandfather/office scene.
 for(const p of ['data/events/busstop.pt-br.json','data/events/busstop.json','data/events/farm.pt-br.json','data/events/farm.json']){
 if(!assets.has(p))continue;
 try{const data=await assets.json(p),entry=Object.entries(data).find(([k])=>k.split('/')[0]==='60367');
 if(entry&&typeof entry[1]==='string'){const lines=introLines(entry[1]);if(lines.length)return {id:'60367',lines,script:entry[1],map:assets.mapPath(p.includes('busstop')?'BusStop':'Farm')}}}catch(e){console.warn(e)}
 }return null;
}
export async function presentIntro(assets,session,el,player=null){
 if(session.introSeen)return;
 const script=await loadIntro(assets);if(!script){session.introSeen=true;return}
 if(player&&script.script){if(await player.play(script.script,script.map)){session.introSeen=true;session.seenEvents.push(script.id);return}}
 const name=el.querySelector('strong'),text=el.querySelector('p'),next=el.querySelector('button'),portrait=el.querySelector('canvas');
 el.hidden=false;let i=0;
 await new Promise(resolve=>{
 const show=async()=>{if(i>=script.lines.length){el.hidden=true;session.introSeen=true;session.seenEvents.push(script.id);next.onclick=null;resolve();return}
 const line=script.lines[i++];name.textContent=line.name;text.textContent=line.text.replaceAll('@',session.profile.name).replace(/\$[hslua]\b/g,'');portrait.hidden=true;const p='portraits/'+line.name+'.png';if(line.name&&assets.has(p))try{const img=await assets.image(p);const c=portrait.getContext('2d');c.clearRect(0,0,64,64);c.imageSmoothingEnabled=false;c.drawImage(img,0,0,64,64,0,0,64,64);portrait.hidden=false}catch{}};
 next.onclick=()=>show();show();
 });
}
