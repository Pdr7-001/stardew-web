// Independent reader for tBIN10. Format reference:
// https://github.com/mapeditor/tiled/blob/master/src/plugins/tbin/tbin/Map.cpp
export function parseTbin(buffer){
 const b=new Uint8Array(buffer),v=new DataView(buffer),d=new TextDecoder();let p=0;
 function take(n){if(!Number.isInteger(n)||n<0||p+n>b.length)throw Error('TBIN truncado');const a=p;p+=n;return a}
 const u=()=>v.getUint8(take(1)),i=()=>v.getInt32(take(4),true),fl=()=>v.getFloat32(take(4),true),s=()=>{const n=i(),a=take(n);return d.decode(b.subarray(a,a+n))},pair=()=>[i(),i()];
 function count(max){const n=i();if(n<0||n>max)throw Error('Contagem TBIN inválida');return n}
 function props(){const out=Object.create(null),n=count(50000);for(let j=0;j<n;j++){const k=s(),t=u();if(t===0)out[k]=String(!!u());else if(t===1)out[k]=String(i());else if(t===2)out[k]=String(fl());else if(t===3)out[k]=s();else throw Error('Tipo de propriedade TBIN: '+t)}return out}
 if(d.decode(b.subarray(take(6),6))!=='tBIN10')throw Error('Formato de mapa TBIN não suportado');
 const name=s();s();const properties=props(),sheets=[];
 for(let n=count(512);n--;){const id=s();s();const image=s(),[cols,rows]=pair(),[w,h]=pair(),[mx,my]=pair(),[sx,sy]=pair(),properties=props();if([cols,rows,w,h].some(x=>x<1)||cols*rows>1000000)throw Error('Tilesheet TBIN inválido');sheets.push({id,image,cols,rows,w,h,mx,my,sx,sy,properties})}
 function tile(sheet){const index=i();u();return {sheet,index,properties:props()}}
 function anim(){const ms=Math.max(1,i()),n=count(10000),frames=[];let sheet='';while(frames.length<n){const tag=u();if(tag===84)sheet=s();else if(tag===83)frames.push(tile(sheet));else throw Error('Frame TBIN inválido')}if(!frames.length)throw Error('Animação vazia');return {...frames[0],frames,ms,properties:props()}}
 const layers=[];for(let n=count(100);n--;){const name=s(),visible=!!u();s();const [w,h]=pair(),[tw,th]=pair(),properties=props();if(w<1||h<1||tw<1||th<1||w*h>2000000)throw Error('Dimensões TBIN inválidas');const tiles=Array(w*h).fill(null);let sheet='';for(let y=0;y<h;y++){let x=0;while(x<w){const tag=u();if(tag===84)sheet=s();else if(tag===78){const run=i();if(run<1||x+run>w)throw Error('Sequência TBIN inválida');x+=run}else if(tag===83||tag===65){tiles[y*w+x]=tag===83?tile(sheet):anim();x++}else throw Error('Tile TBIN inválido: '+tag)}}layers.push({name,visible,w,h,tw,th,properties,tiles})}
 if(!layers.length)throw Error('TBIN sem camadas');return {name,properties,sheets,layers};
}
