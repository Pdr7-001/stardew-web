
// Recolor the three sleeve palette swatches using the chosen local shirt texture.
// The returned canvas is cached; no per-frame pixel readback.
const cache=new WeakMap();
const rgba=(p,i)=>[p[i*4],p[i*4+1],p[i*4+2],p[i*4+3]];
export function recolorSleevePixels(body,shirt,shirtWidth,shirtId){
 const col=shirtId*8%128,row=Math.floor(shirtId*8/128)*32;
 if(body.length<263*4||shirtWidth<=col||shirt.length<(row+5)*shirtWidth*4)return false;
 const swatches=[256,257,258].map((i,j)=>{const y=row+4-j,base=rgba(shirt,y*shirtWidth+col),dye=shirtWidth>col+128?rgba(shirt,y*shirtWidth+col+128):[0,0,0,0],skin=rgba(body,260+j);return {from:rgba(body,i),to:dye[3]===255?dye:base[3]===255?base:skin}});
 const map=new Map(swatches.filter(s=>s.from[3]===255&&s.to[3]===255).map(s=>[s.from.join(','),s.to]));
 if(!map.size)return false;
 for(let i=0;i<body.length;i+=4){if(body[i+3]!==255)continue;const to=map.get(body[i]+','+body[i+1]+','+body[i+2]+','+body[i+3]);if(to){body[i]=to[0];body[i+1]=to[1];body[i+2]=to[2]}}
 return true
}
function canvas(w,h){const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');c.width=w;c.height=h;return c}
export function recoloredBody(body,shirt,shirtId){if(!body||!shirt)return body;let shirts=cache.get(body);if(!shirts){shirts=new WeakMap();cache.set(body,shirts)}let ids=shirts.get(shirt);if(!ids){ids=new Map();shirts.set(shirt,ids)}const id=Math.max(0,Math.floor(Number(shirtId)||0));if(ids.has(id))return ids.get(id);let out=body;try{const b=canvas(body.width,body.height),s=canvas(shirt.width,shirt.height),bc=b.getContext('2d',{willReadFrequently:true}),sc=s.getContext('2d',{willReadFrequently:true});bc.drawImage(body,0,0);sc.drawImage(shirt,0,0);const bd=bc.getImageData(0,0,b.width,b.height),sd=sc.getImageData(0,0,s.width,s.height);if(recolorSleevePixels(bd.data,sd.data,s.width,id)){bc.putImageData(bd,0,0);out=b}}catch{}ids.set(id,out);if(ids.size>24)ids.delete(ids.keys().next().value);return out}
