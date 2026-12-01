import {localized,speechPages} from './speech.js';
// Reconstruct the prologue presentation using the installed minigame atlas and localized strings.
export async function prologue(assets,session,el){
 if(session.prologueSeen)return false;const path='minigames/jojacorps.png';if(!assets.has(path))return false;
 const data=await localized(assets,'strings/stringsfromcsfiles'),prefix='GrandpaStory.cs.',female=session.profile.gender==='female',keys=[female?12028:12026,12029,12030,12031,12034,12035,female?12038:12036,12040];
 const lines=keys.flatMap(k=>typeof data[prefix+k]==='string'?speechPages(data[prefix+k],session.profile):[]);if(!lines.length)return false;
 const image=await assets.image(path);if(image.width<854||image.height<480)return false;
 const canvas=el.querySelector('canvas'),ctx=canvas.getContext('2d'),text=el.querySelector('p'),next=el.querySelector('button');el.hidden=false;let frame=0;
 const paint=t=>{if(el.hidden)return;ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,427,240);ctx.drawImage(image,0,0,427,240,0,0,427,240);frame=requestAnimationFrame(paint)};frame=requestAnimationFrame(paint);
 const wait=()=>new Promise(r=>next.onclick=r);
 try{for(const p of lines){text.textContent=p.text;await wait()}
 cancelAnimationFrame(frame);ctx.drawImage(image,427,0,427,240,0,0,427,240);
 const letter=data[prefix+(female?12055:12051)];if(typeof letter==='string'){text.textContent='';next.textContent='Abrir carta';await wait();next.textContent='Continuar';text.textContent=speechPages(letter.replace(/\{0\}/g,session.profile.name).replace(/\{1\}/g,session.profile.farm),session.profile).map(p=>p.text).join('\n');await wait()}session.prologueSeen=true;return true
 }finally{cancelAnimationFrame(frame);el.hidden=true;next.onclick=null;next.textContent='Continuar'}
}
