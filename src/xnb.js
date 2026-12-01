// The upstream LGPL decoder is staged locally by scripts/vendor.sh.
let decoder;
async function library(){
 if(!decoder)decoder=Promise.all([import('../vendor/core.js'),import('../vendor/readers.js'),import('../vendor/stardew.js')]).then(([core,readers,sd])=>{const {BaseReader,LightweightTexture2DReader,...standard}=readers;core.setReaders(standard);core.addReaders(sd.readers);core.addSchemes(sd.schemes);core.addEnum(sd.enums);return core}).catch(e=>{decoder=null;throw Error('Decodificador XNB indisponível: '+e.message)});
 return decoder;
}
export function identifyHeader(buf){
 const b=new Uint8Array(buf),ascii=String.fromCharCode(...b.slice(0,16));
 const hex=[...b.slice(0,12)].map(n=>n.toString(16).padStart(2,'0')).join(' ');
 const format=b.length===0?'vazio':ascii.startsWith('XNB')?'xnb':ascii.startsWith('tBIN10')?'tbin':b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)?'png':/^[\s\uFEFF]*[\[{]/.test(new TextDecoder().decode(b.slice(0,128)))?'json':ascii.startsWith('PK')?'zip':ascii.startsWith('Rar!')?'rar':b.slice(0,4).every((v,i)=>v===[0,5,22,7][i])&&b.length>=4?'AppleDouble':'desconhecido';
 return {format,hex};
}
export async function inspectFile(file){
 const {format,hex}=identifyHeader(await file.slice(0,128).arrayBuffer());
 return {format,hex,size:file.size};
}
export async function decodeXnb(file){
 const buf=await file.arrayBuffer(),h=new DataView(buf);
 const {format,hex}=identifyHeader(buf);
 if(format==='tbin')return {type:'tbin',data:new Blob([buf])};
 if(format==='png')return {type:'png',data:new Blob([buf],{type:'image/png'})};
 if(format==='json')return {type:'json',data:JSON.parse(new TextDecoder().decode(buf))};
 if(format!=='xnb'||buf.byteLength<10)throw Error('Cabeçalho XNB inválido: '+buf.byteLength+' bytes; formato '+format+'; assinatura '+(hex||'(vazio)'));
 if(h.getUint32(6,true)!==buf.byteLength)throw Error('XNB incompleto: cabeçalho indica '+h.getUint32(6,true)+' bytes, arquivo tem '+buf.byteLength);
 if((h.getUint8(5)&192)&&(buf.byteLength<14||h.getUint32(10,true)>128*1024*1024))throw Error('XNB excede o limite de descompressão');
 const core=await library(),x=core.bufferToXnb(buf);
 if(x.contentType==='JSON')return {type:'json',data:x.content};
 const result=core.xnbDataToContent(x);
 const type={Texture2D:'png',TBin:'tbin'}[result.type];
 if(!type)throw Error('Tipo XNB não suportado: '+result.type);
 return {type,data:result.content instanceof Blob?result.content:new Blob([result.content],{type:type==='png'?'image/png':'application/octet-stream'})};
}
