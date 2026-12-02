// Source rectangles are metadata-driven. At no point is a texture recreated.
export function spriteIndex(value,fallback){
 for(const v of [value,fallback]){
  if(v===null||v===undefined||v==='')continue;
  const n=Number(v);if(Number.isSafeInteger(n)&&n>=0)return n;
 }
 return null;
}
export function spriteRect(item,image){
 const w=16,h=item.big?32:16,cols=Math.floor(image.width/w),rows=Math.floor(image.height/h),index=spriteIndex(item.sprite);
 if(!cols||!rows||index===null||index>=cols*rows)return null;
 return {x:index%cols*w,y:Math.floor(index/cols)*h,w,h};
}
export function spriteSources(item){
 return item.texture?[item.texture]:item.big?['TileSheets/Craftables']:['Maps/springobjects','TileSheets/Objects'];
}
export async function loadItemSprite(assets,item){
 for(const source of spriteSources(item)){
  const path=assets.texture(source);if(!path)continue;
  try{const image=await assets.image(path),rect=spriteRect(item,image);if(rect)return {image,...rect}}catch{}
 }
 return null;
}
export function paintItemSprite(ctx,sprite,x,y,size=32){
 if(!sprite||typeof ctx.drawImage!=='function')return false;
 const {image,x:sx,y:sy,w,h}=sprite,scale=size/Math.max(w,h),dw=w*scale,dh=h*scale;
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(image,sx,sy,w,h,x+(size-dw)/2,y+(size-dh)/2,dw,dh);
 return true;
}
// Visible, distinct placeholder only for genuinely missing local assets.
export function paintMissingItem(ctx,item,x,y,size){
 const u=size/16,r=(color,a,b,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x+a*u,y+b*u,w*u,h*u)};
 if(item.weapon){r('#0003',3,12,10,3);r('#d0d9df',10,2,3,8);r('#82949e',10,3,1,6);r('#d0d9df',7,8,4,3);r('#ba935e',5,10,6,2);r('#695046',5,12,3,3)}
 else if(item.color){r('#0003',3,12,10,3);r('#41444c',2,6,12,7);r(item.color,4,4,8,7);r('#ffffff66',5,4,4,2);r('#292e38',4,11,8,2)}
 else{r('#403843',2,2,12,12);r('#b99470',3,3,10,1);r('#e9d9ae',7,5,2,1);r('#e9d9ae',9,6,1,2);r('#e9d9ae',7,8,2,1);r('#e9d9ae',7,11,2,2)}
}
