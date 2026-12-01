import {drawFarmer} from './actors.js';
export const titleRects={logo:[0,0,400,187],new:[0,187,74,58],load:[74,187,74,58],coop:[148,187,74,58],exit:[222,187,74,58],sky:[703,1912,1,264],far:[0,886,639,148],near:[0,737,639,148],cloud:[152,447,123,55],cloud2:[0,471,149,66],cloud3:[410,467,63,37]};
export function blit(ctx,img,rect,x,y,w=rect[2],h=rect[3]){const [sx,sy,sw,sh]=rect;if(!img||sx+sw>img.width||sy+sh>img.height)return false;ctx.drawImage(img,sx,sy,sw,sh,Math.round(x),Math.round(y),Math.round(w),Math.round(h));return true}
export class TitleScreen{
 constructor(el){this.el=el;this.canvas=el.querySelector('#titlebg');this.ctx=this.canvas.getContext('2d');this.frame=0;this.images={};this.language='pt-br'}
 async load(assets){
  this.stop();this.images={};
  const find=async(paths)=>{for(const p of paths)if(assets.has(p))try{return await assets.image(p)}catch(e){console.warn(e)}return null};
  const [title,cursors,clouds]=await Promise.all([find(['minigames/titlebuttons.pt-br.png','minigames/titlebuttons.png','loosesprites/titlebuttons.png']),find(['loosesprites/cursors.png']),find(['minigames/clouds.png'])]);
  if(!title||title.width<400||title.height<245)throw Error('Textura original do menu ausente ou incompatível (Minigames/TitleButtons).');
  this.images={title,cursors,clouds};
  const logo=this.el.querySelector('#titlelogo');const c=logo.getContext('2d');c.clearRect(0,0,400,187);c.imageSmoothingEnabled=false;blit(c,title,titleRects.logo,0,0);
  for(const b of this.el.querySelectorAll('[data-title]')){const cn=b.querySelector('canvas'),c=cn.getContext('2d');c.clearRect(0,0,74,58);c.imageSmoothingEnabled=false;blit(c,title,titleRects[b.dataset.title],0,0)}
  this.parts={};for(const [k,path] of [['body','farmer_base'],['pants','pants'],['shirt','shirts'],['hair','hairstyles']])this.parts[k]=await find(['characters/farmer/'+path+'.png']);this.femaleBody=await find(['characters/farmer/farmer_girl_base.png','characters/farmer/farmer_girl_base_bald.png']);
 }
 show(){this.el.hidden=false;this.stop();this.start=performance.now();const tick=t=>{if(this.el.hidden)return;this.draw(t);this.frame=requestAnimationFrame(tick)};this.frame=requestAnimationFrame(tick)}
 hide(){this.el.hidden=true;this.stop()}
 stop(){if(this.frame)cancelAnimationFrame(this.frame);this.frame=0}
 draw(t){const c=this.ctx,W=this.canvas.width,H=this.canvas.height,{cursors,clouds}=this.images,elapsed=(t-this.start)/1000;
  c.imageSmoothingEnabled=false;c.fillStyle='#4088f8';c.fillRect(0,0,W,H);
  blit(c,cursors,titleRects.sky,0,0,W,H-60);
  for(let i=0;i<5;i++){const rect=[titleRects.cloud,titleRects.cloud2,titleRects.cloud3][i%3],x=((i*203-elapsed*(4+i))%(W+300)+W+300)%(W+300)-150;blit(c,clouds,rect,x,40+i*25,rect[2]*2,rect[3]*2)}
  blit(c,cursors,titleRects.far,0,H-206,W,206);
  blit(c,cursors,titleRects.near,0,H-165,W,165);
 }
 preview(canvas,profile,dir=0){const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.imageSmoothingEnabled=false;if(!Object.values(this.parts||{}).every(Boolean)||!this.parts?.body)return; c.save();c.scale(3,3);drawFarmer(c,{...this.parts,body:profile.gender==='female'?(this.femaleBody||this.parts.body):this.parts.body,profile},dir,0,false,8,4);c.restore()}
}
