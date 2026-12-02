
// Frame coordinates are expressed in the original 16x32 atlas, not the full texture width.
const idle=[0,6,6,12];
const offsets={0:[0,1],1:[0,2],2:[0,2],6:[0,1],7:[0,2],8:[0,2],12:[0,0],13:[0,1],14:[0,1],18:[0,3],19:[0,3],20:[0,2],21:[0,2],22:[0,1],23:[0,1],24:[0,0],25:[0,0],26:[0,2],27:[0,2],28:[0,4],29:[0,4],30:[0,0],31:[0,0],32:[0,1],33:[0,2],34:[0,1],35:[0,1],36:[0,1],37:[0,1],38:[0,0],39:[0,0],40:[0,1],41:[0,1],48:[0,1],49:[0,0],50:[0,-1],51:[0,-2],52:[-1,-1],54:[0,5],55:[0,4],58:[0,3],59:[0,2],62:[0,4],63:[0,2],66:[0,2],67:[0,1],68:[0,0],69:[0,-1],70:[0,1]};
export function frameRect(frame){return {sx:frame%6*16,sy:Math.floor(frame/6)*32}}
export function walkingPose(dir,phase,moving){const d=idle[dir]??0,step=moving?[1,0,2,0][Math.floor(phase*7)%4]:0;return {frame:d+step,flip:dir===2,secondary:false,dy:0}}
export function farmerLayers(profile,dir,pose,hairWidth=256){const frame=pose.frame,{sx,sy}=frameRect(frame),[fx,fy]=offsets[frame]||[0,0],shirt=Math.max(0,Number(profile?.shirt)||0),hair=Math.max(0,Number(profile?.hair)||0),female=profile?.gender==='female',shirtX=shirt*8%128,shirtY=Math.floor(shirt*8/128)*32+([0,8,16,24][dir]??0),cols=Math.max(1,Math.floor(hairWidth/16)),hairY=Math.floor(hair/cols)*96+([0,32,32,64][dir]??0);
 return {body:[sx,sy,16,32,0,0],pants:[sx+(female?96:0),sy,16,32,0,0],shirt:[shirtX,shirtY,8,8,4+(dir===2?-fx:fx),14+fy],dye:[shirtX+128,shirtY,8,8,4+(dir===2?-fx:fx),14+fy],hair:[hair%cols*16,hairY,16,32,fx,fy+(dir===3?1:0)+(female&&hair<16?1:!female&&hair>=16?-1:0)],arm:[sx+(pose.secondary?192:96),sy,16,32,0,0]}}
const swing=[[66,67,68,69,70],[48,49,50,51,52],[48,49,50,51,52],[36,37,38,63,62]];
const water=[[54,54,55,25],[58,58,59,45],[58,58,59,45],[62,62,63,46]];
const sweep=[[24,25,26,27,28,29],[30,31,32,33,34,35],[30,31,32,33,34,35],[36,37,38,39,40,41]];
export function toolSequence(id,dir){const d=dir>=0&&dir<4?dir:0;if(id==='Plant'){const poses=[[54,55,0],[58,59,6],[58,59,6],[62,63,12]][d];return {frames:poses,times:[110,130,140],hit:150,duration:380,flip:d===2,secondary:false,dir:d}}const watering=id==='T:WateringCan',scythe=id==='T:Scythe'||id.startsWith('vale:')&&id.endsWith('-blade'),frames=(watering?water:scythe?sweep:swing)[d],times=watering?[0,75,100,500]:scythe?[55,45,25,25,25,120]:[d===0?150:100,40,40,d===0?170:220,75],hit=watering?175:scythe?100:times[0]+times[1];return {frames,times,hit,duration:times.reduce((a,b)=>a+b,0),flip:d===2,secondary:scythe&&d!==3,secondaryLast:watering&&d!==0,dir:d}}
export function actionPose(seq,elapsed){let i=0,t=Math.max(0,elapsed);while(i<seq.frames.length-1&&t>=seq.times[i]){t-=seq.times[i];i++}return {frame:seq.frames[i],flip:seq.flip,secondary:seq.secondary||!!seq.secondaryLast&&i===seq.frames.length-1,dy:0,index:i,progress:Math.max(0,Math.min(1,elapsed/seq.duration))}}
export function startTool(id,dir,t,target,mapPath,slot){return {id,sequence:toolSequence(id,dir),start:t,target,mapPath,slot,hit:false}}
export function tickTool(action,t,impact){if(!action)return null;const elapsed=Math.max(0,t-action.start);if(!action.hit&&elapsed>=action.sequence.hit){action.hit=true;action.result=impact(action)}return elapsed>=action.sequence.duration?null:action}
export function toolArtPose(seq,elapsed,id){
 const p=actionPose(seq,elapsed),i=p.index,d=seq.dir,side=d===1||d===2,sign=d===2?-1:1,watering=id==='T:WateringCan';
 if(watering){const a=side?[[9,-18,0],[9,-18,0],[12,-20,.25],[10,-18,0]]:d===3?[[0,-27,0],[0,-27,0],[0,-34,0],[0,-38,0]]:[[0,-12,0],[0,-12,0],[0,-7,0],[0,1,0]],v=a[Math.min(i,a.length-1)];return {x:v[0]*sign,y:v[1],angle:v[2]*sign,pivotX:8,pivotY:16}}
 if(id==='T:Scythe'||id.startsWith('vale:')&&id.endsWith('-blade')){const angles=[-1.5,-.8,0,.7,1.3,1.5];return {x:side?sign*10:0,y:d===3?-22:d===0?-6:-14,angle:sign*(angles[i]||0),pivotX:8,pivotY:12}}
 const poses=side?[[ -9,-21,-.26],[2,-18,.26],[7,-20,.78],[15,-12,1.83],[15,-11,1.83]]:d===3?[[0,-31,0],[1,-19,0],[0,-15,0],[0,-21,0],[0,-22,0]]:[[-5,-25,0],[-3,-18,-.13],[0,-10,0],[0,1,0],[0,2,0]],v=poses[Math.min(i,poses.length-1)];
 return {x:side?v[0]*sign:v[0],y:v[1],angle:v[2]*sign,pivotX:8,pivotY:i===0?16:24}
}

const toolBase={'T:Hoe':21,'T:Pickaxe':105,'T:Axe':189,'T:WateringCan':273};
export function toolAtlasFrame(id,dir,step,width,height){const base=toolBase[id],cols=Math.floor(width/16);if(base==null||!cols)return null;const water=id==='T:WateringCan',offset=(water?[0,2,2,4]:[0,2,2,3])[dir]??0,advance=!water&&(dir===3&&step>=1||dir===0&&step>=2)?1:0,index=base+offset+advance,sx=index%cols*16,sy=Math.floor(index/cols)*16;if(sy+32>height)return null;return {sx,sy,w:16,h:32,flip:dir===2}}
