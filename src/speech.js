// Parse local dialogue markup rather than displaying control tokens.
export function speechPages(raw,profile={}){
 const out=[];const emotions={h:1,s:2,u:3,l:4,a:5,n:0};
 for(let part of String(raw??'').split(/#?\$[be]#|#(?!\$)/g)){
  if(!part.trim()||/^\s*\$(?:q|r|y|p|c|v)\b/.test(part))continue;
  if(part.includes('^')){const options=part.split('^');part=options[profile.gender==='female'?1:0]||options[0]}
  let portrait=0;part=part.replace(/\$(\d+|[hsulan])(?=$|[\s#.!?,])/g,(_,p)=>{portrait=emotions[p]??Number(p);return ''});
  part=part.replace(/@/g,profile.name||'Fazendeiro').replace(/%farm\b/gi,profile.farm||'Vale').replace(/%favorite\b/gi,profile.favorite||'').replace(/%\d+\b/g,'').replace(/\$(?:pause|[0-9]+|[hsulanb e])(?=$|[\s#.!?,])/g,'').replace(/^%/,'').replace(/\\n/g,'\n').replace(/\\\"/g,'"').replace(/#[#$]+/g,'').replace(/\s+([,.!?])/g,'$1').trim();
  if(part)out.push({text:part,portrait:Number.isFinite(portrait)?portrait:0});
 }return out;
}
export function portraitRect(img,index){const cols=Math.floor(img.width/64),rows=Math.floor(img.height/64);if(!cols||!rows)return [0,0,Math.min(64,img.width),Math.min(64,img.height)];const i=index>=0&&index<cols*rows?index:0;return [i%cols*64,Math.floor(i/cols)*64,64,64]}
export async function localized(assets,path){const p=path.replace(/\.json$/,'');let data={};for(const name of [p+'.json',p+'.pt-br.json'])if(assets.has(name))try{Object.assign(data,await assets.json(name))}catch(e){console.warn(name,e)}return data}
export async function localString(assets,reference,profile={}){const [path,key]=reference.replace(/\\/g,'/').split(':');if(!key)return null;const d=await localized(assets,path);const s=d[key];return typeof s==='string'?s.replace(/\{0\}/g,profile.name||'').replace(/\{1\}/g,profile.farm||''):null}
