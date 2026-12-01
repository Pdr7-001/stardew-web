// The upstream LGPL decoder is staged locally by scripts/vendor.sh.
let decoder;
async function library(){
 if(!decoder)decoder=Promise.all([import('../vendor/core.js'),import('../vendor/readers.js'),import('../vendor/stardew.js')]).then(([core,readers,sd])=>{const {BaseReader,LightweightTexture2DReader,...standard}=readers;core.setReaders(standard);core.addReaders(sd.readers);core.addSchemes(sd.schemes);core.addEnum(sd.enums);return core}).catch(e=>{decoder=null;throw Error('Decodificador XNB indisponível: '+e.message)});
 return decoder;
}
export async function decodeXnb(file){
 const buf=await file.arrayBuffer(),h=new DataView(buf);
 if(buf.byteLength<10||h.getUint8(0)!==88||h.getUint8(1)!==78||h.getUint8(2)!==66)throw Error('Cabeçalho XNB inválido');
 if((h.getUint8(5)&192)&&(buf.byteLength<14||h.getUint32(10,true)>128*1024*1024))throw Error('XNB excede o limite de descompressão');
 const core=await library(),x=core.bufferToXnb(buf);
 if(x.contentType==='JSON')return {type:'json',data:x.content};
 const result=core.xnbDataToContent(x);
 const type={Texture2D:'png',TBin:'tbin'}[result.type];
 if(!type)throw Error('Tipo XNB não suportado: '+result.type);
 return {type,data:result.content instanceof Blob?result.content:new Blob([result.content],{type:type==='png'?'image/png':'application/octet-stream'})};
}
