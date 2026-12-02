// Adapter for the local UnRAR decoder; no game content is supplied by this module.
import {archiveEntries} from './archive.js';

export function rarSelection(list){
 if(list.arcHeader.flags.volume)throw Error('RAR dividido em partes não é suportado. Extraia todas as partes e selecione a pasta Content.');
 if(list.arcHeader.flags.headerEncrypted)throw Error('RAR protegido por senha. Extraia o arquivo localmente e selecione a pasta Content.');
 const entries=[],headers=new Map();
 for(const h of list.fileHeaders){
  if(entries.length>=60000)throw Error('RAR contém entradas demais.');
  entries.push({type:h.flags.directory?'DIR':'FILE',path:h.name,size:h.unpSize});
  if(!h.flags.directory)headers.set(h.name,h);
 }
 const selected=archiveEntries(entries);
 for(const name of selected.keys()){
  if(headers.get(name).flags.encrypted)throw Error('RAR protegido por senha. Extraia o arquivo localmente e selecione a pasta Content.');
 }
 return selected;
}

export function extractRar(extractor,progress=()=>{}){
 const selected=rarSelection(extractor.getFileList()),entries=[],seen=new Set();
 progress('RAR: '+selected.size+' recursos encontrados. Descompactando…');
 let bytes=0;
 for(const {fileHeader:h,extraction} of extractor.extract({files:h=>selected.has(h.name)}).files){
  const spec=selected.get(h.name);
  if(!spec||seen.has(h.name)||h.flags.directory)continue;
  if(!(extraction instanceof Uint8Array)||extraction.byteLength!==spec.size)throw Error('Extração RAR incompleta: '+h.name);
  seen.add(h.name);bytes+=extraction.byteLength;
  entries.push({path:spec.path,blob:new Blob([extraction])});
  if(entries.length%50===0)progress('RAR: '+entries.length+' / '+selected.size+' recursos extraídos…');
 }
 if(entries.length!==selected.size)throw Error('Extração RAR incompleta: '+entries.length+' de '+selected.size+' recursos.');
 progress(entries.length+' recursos extraídos ('+Math.round(bytes/1048576)+' MB). Validando XNB…');
 return entries;
}
export function rarError(error){
 const reason=String(error?.reason??'');
 if(/PASSWORD/.test(reason))return 'RAR protegido por senha. Extraia o arquivo localmente e selecione a pasta Content.';
 if(/BAD_ARCHIVE|BAD_DATA|UNKNOWN_FORMAT|MISSING/.test(reason))return 'RAR danificado, incompleto ou incompatível. Verifique o arquivo e se ele não está dividido em partes.';
 return error?.message||String(error);
}
