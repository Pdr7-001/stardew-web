import {extractRar,rarError} from './rar.js';
const progress=message=>self.postMessage({kind:'progress',message});
self.onmessage=async ({data:file})=>{
 try{
  progress('Iniciando descompactador RAR (4/5)…');
  const {createExtractorFromData}=await import('../vendor/rar/unrar.mjs');
  const response=await fetch(new URL('../vendor/rar/unrar.wasm',import.meta.url));
  if(!response.ok)throw Error('Descompactador RAR indisponível. Recarregue a página.');
  const wasmBinary=await response.arrayBuffer();
  progress('Lendo RAR de '+Math.round(file.size/1048576)+' MB…');
  const extractor=await createExtractorFromData({data:await file.arrayBuffer(),wasmBinary});
  progress('Verificando estrutura e recursos Content…');
  const entries=extractRar(extractor,progress);
  self.postMessage({kind:'done',entries});
 }catch(error){self.postMessage({kind:'error',message:rarError(error)})}
};
