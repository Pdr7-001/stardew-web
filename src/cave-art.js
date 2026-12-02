// Hand-authored, procedural pixel art. No external or game-specific sprites.
// Shared rock language for the station and the compact galleries.
export const cavePalettes=[
 {name:'Veios de cobre',floor:'#897159',dust:'#a78a6b',grain:'#74604e',wall:'#646164',edge:'#98918b',shade:'#36363d',crack:'#4b484b',light:'#e7b778',void:'#20222c'},
 {name:'Grutas de musgo',floor:'#667366',dust:'#83917a',grain:'#526252',wall:'#545f5c',edge:'#89958a',shade:'#2d3a3a',crack:'#43514c',light:'#c4d78d',void:'#202c30'},
 {name:'Fendas ametistas',floor:'#777486',dust:'#9391a3',grain:'#625e73',wall:'#55556c',edge:'#8d8ba0',shade:'#303143',crack:'#46455b',light:'#c5a6f0',void:'#222237'},
 {name:'Câmara vulcânica',floor:'#866458',dust:'#a2816b',grain:'#70514b',wall:'#625358',edge:'#9a7e78',shade:'#392c35',crack:'#4d3b43',light:'#f5ab76',void:'#25222b'}
];
const hash=(x,y,s=0)=>((Math.imul(x+137,73856093)^Math.imul(y+197,19349663)^Math.imul(s+31,83492791))>>>0);
export function drawCaveFloor(ctx,map,cam,p,seed=0){
 const rect=(c,x,y,w,h)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x-cam.x),Math.round(y-cam.y),w,h)};
 const left=Math.max(0,Math.floor(cam.x/16)-1),right=Math.min(map.w,Math.ceil((cam.x+(cam.w??map.w*16))/16)+1),top=Math.max(0,Math.floor(cam.y/16)-1),bottom=Math.min(map.h,Math.ceil((cam.y+(cam.h??map.h*16))/16)+1);
 // Continuous dirt base; no alternating 16px checker pattern.
 rect(p.floor,left*16,top*16,(right-left)*16,(bottom-top)*16);
 for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
  if(map.rock(x,y))continue;
  const n=hash(x,y,seed),px=x*16,py=y*16;
  // Small irregular clusters, gravel and dust, not square patches.
  if(n%4===0){rect(p.dust,px+2,py+5,5,1);rect(p.dust,px+1,py+6,9,2);rect(p.dust,px+4,py+8,5,1)}
  if(n%3===0){rect(p.grain,px+9,py+11,4,2);rect(p.dust,px+9,py+10,3,1)}
  rect(p.grain,px+2+n%11,py+2+(n>>>8)%11,2,1);
  if(n%7===0){rect(p.grain,px+3,py+3,3,1);rect(p.grain,px+5,py+4,1,2)}
  if(n%11===0&&!map.rock(x,y+1)){rect(p.grain,px+11,py+5,3,3);rect(p.dust,px+11,py+5,2,1);rect(p.grain,px+3,py+13,3,1)}
 }
 // Draw continuous cliff faces; only exposed boundaries receive an outline.
 for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
  if(!map.rock(x,y))continue;
  const n=hash(x,y,seed),px=x*16,py=y*16;
  const south=!map.rock(x,y+1),north=!map.rock(x,y-1),west=!map.rock(x-1,y),east=!map.rock(x+1,y);
  rect(p.void,px,py,16,16);
  // Render rock only where the cavern wall borders a passage or another exposed rock.
  if(!(south||north||west||east))continue;
  rect(p.wall,px+(west?2:0),py+(north?2:0),16-(west?2:0)-(east?2:0),16-(north?2:0)-(south?3:0));
  if(north){rect(p.shade,px+2,py+2,12,2);rect(p.edge,px+3,py+4,9,1)}
  if(west){rect(p.shade,px,py+2,2,13);rect(p.edge,px+2,py+3,1,10)}
  if(east){rect(p.shade,px+14,py+1,2,14);rect(p.crack,px+12,py+5,2,8)}
  // Broad angular facets and chipped rock: vary the shape and orientation
  // instead of repeating a brick-shaped tile. All detail stays in collision space.
  const poly=(c,points)=>{
   for(let row=0;row<16;row++){
    const intersections=[];
    for(let i=0;i<points.length;i++){const [ax,ay]=points[i],[bx,by]=points[(i+1)%points.length];
     if((ay<=row+.5&&by>row+.5)||(by<=row+.5&&ay>row+.5))intersections.push(ax+(row+.5-ay)*(bx-ax)/(by-ay));
    }
    intersections.sort((a,b)=>a-b);
    for(let i=0;i+1<intersections.length;i+=2){const l=Math.ceil(intersections[i]),r=Math.floor(intersections[i+1]);if(r>=l)rect(c,px+l,py+row,r-l+1,1)}
   }
  };
  const v=n%3;
  if(v===0){
   poly(p.edge,[[2,2],[8,1],[12,4],[8,7],[2,6]]);
   poly(p.crack,[[8,7],[12,4],[14,6],[13,12],[8,14],[6,10]]);
  }else if(v===1){
   poly(p.edge,[[3,1],[11,2],[13,6],[6,8],[1,5]]);
   poly(p.crack,[[1,6],[6,8],[8,14],[2,13]]);
  }else{
   poly(p.edge,[[2,3],[6,1],[10,3],[8,7],[3,8]]);
   poly(p.crack,[[10,3],[14,4],[15,10],[10,14],[8,8]]);
  }
  if(south){
   const notch=3+n%5;
   rect(p.shade,px,py+13,16,3);
   rect(p.shade,px+notch,py+12,6,1);
   rect(p.crack,px+1,py+11,notch-1,1);
   rect(p.shade,px+3,py+16,10,1);
  }

 }
 return rect;
}
export function drawLadder(r,point,{open=true,up=false}={}){
 const x=point.x*16,y=point.y*16;
 r('#352e2f',x+1,y+1,14,14);r('#201f29',x+3,y+2,10,12);
 if(!open){r('#56443a',x+2,y+2,12,12);for(let i=0;i<3;i++)r('#987558',x+2,y+2+i*4,12,2);r('#c7a47a',x+6,y+6,4,4);r('#67513d',x+7,y+7,2,2);return}
 r('#59432f',x+3,y+1,3,14);r('#59432f',x+10,y+1,3,14);
 r('#ddba85',x+3,y+1,1,13);r('#ddba85',x+10,y+1,1,13);
 for(let i=0;i<4;i++){r('#ae8659',x+4,y+3+i*3,7,2);r('#725339',x+4,y+4+i*3,7,1)}
 r(up?'#b3dca0':'#e8c382',x+5,y+(up?0:14),6,1);
}
export function drawDeposit(r,n,color,p){
 const x=n.x*16,y=n.y*16,k=hash(n.id,n.x,n.y)%3;
 r('#0003',x+2,y+12,12,3);
 // Three small asymmetric rock silhouettes, lit from upper left.
 const offsets=[[2,4,10,9],[3,3,9,10],[1,5,13,8]][k], [a,b,w,h]=offsets;
 r(p.shade,x+a,y+b+2,w,h-2);r(p.wall,x+a+1,y+b,w-2,h-2);
 r(p.wall,x+a,y+b+3,w,h-5);r(p.edge,x+a+2,y+b,Math.max(3,w-5),2);
 r(p.crack,x+a+w-4,y+b+4,3,h-5);r(color,x+a+2,y+b+3,3,3);
 r(color,x+a+w-5,y+b+5,2,2);r('#e5d8c3',x+a+2,y+b+3,1,1);
 if(n.hp===1){r(p.shade,x+a+5,y+b+5,1,4);r(p.shade,x+a+4,y+b+5,2,1)}
}
export function drawCreature(r,g,level,time,p){
 const x=g.x*16,y=g.y*16,bob=Math.round(Math.sin(time/180+g.id)*1.5),kind=g.species||['crawler','burrower','wisp'][(g.id+level)%3];
 r('#0004',x+2,y+12,12,3);
 // Three original silhouettes: a plated crawler, bulky tunneler, and floating wisp.
 if(kind==='crawler'){
  for(const dx of [2,5,10,13])r('#485a55',x+dx,y+10+bob,2,3);
  r('#435b56',x+3,y+5+bob,10,7);r('#769b8a',x+4,y+3+bob,8,8);
  r('#b1c9b1',x+5,y+3+bob,5,2);r('#43645b',x+7,y+5+bob,1,6);
  r('#282f36',x+4,y+8+bob,2,2);r('#282f36',x+10,y+8+bob,2,2);
 }else if(kind==='burrower'){
  r('#654f49',x+1,y+6+bob,14,7);r('#a48869',x+3,y+3+bob,10,9);
  r('#c8ae82',x+5,y+2+bob,6,3);r('#755e51',x+2,y+7+bob,4,4);r('#755e51',x+10,y+7+bob,4,4);
  r('#262936',x+5,y+6+bob,2,2);r('#262936',x+9,y+6+bob,2,2);
 }else{
  r('#4a405e',x+5,y+2+bob,6,10);r('#8878ad',x+3,y+4+bob,10,6);r('#b5a2d2',x+5,y+3+bob,6,5);
  r('#e1d2ee',x+6,y+4+bob,4,2);r('#59436e',x+5,y+7+bob,1,2);r('#59436e',x+10,y+7+bob,1,2);
  r('#776391',x+6,y+11+bob,4,2);r('#776391',x+7,y+13+bob,2,1);
 }
 // Small bar only after a hit, to show the enemy's remaining resilience.
 const max=g.maxHp||2+Math.min(7,Math.floor(level/3));
 if(g.hp<max){r('#302b35',x+2,y,12,2);r('#e2c67d',x+2,y,Math.max(1,Math.round(12*g.hp/max)),1)}
}
