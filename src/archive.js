// Extract a user-owned archive locally through libarchive's WASM worker.
const MiB=1024*1024;
export function resourcePath(path){
 const p=String(path).replaceAll('\\','/').split('/').filter(Boolean);
 if(p.some(x=>x==='..'||x==='__MACOSX'||x.startsWith('._')||x==='__proto__'||x==='constructor'||x==='prototype'))return null;
 const root=p.findIndex(x=>/^content(?: \(unpacked\))?$/i.test(x));
 const start=root>=0?root+1:p.findIndex(x=>/^(maps|characters|data|portraits|strings|tilesheets|audio|music|sounds|loosesprites|terrainfeatures|buildings|animals|fonts|effects|menus|tools|minigames|fishing)$/i.test(x));
 if(start<0||start>=p.length-1||!/\.(xnb|png|json|tmx|tsx|tbin|wav|ogg|mp3|m4a)$/i.test(p.at(-1)))return null;
 return p.join('/');
}
export function archiveEntries(entries){
 if(!Array.isArray(entries)||entries.length>60000)throw Error('Arquivo compactado contém entradas demais.');
 let total=0;const selected=new Map();
 for(const e of entries){
  if(e.type!=='FILE')continue;
  const n=Number(e.size);
  if(!Number.isSafeInteger(n)||n<0||n>512*MiB)throw Error('Tamanho de entrada inválido: '+e.path);
  total+=n;if(total>1536*MiB)throw Error('Conteúdo descompactado acima de 1,5 GiB. Selecione apenas Content.');
  const path=resourcePath(e.path);if(path&&n>0)selected.set(e.path,{path,size:n});
 }
 if(!selected.size)throw Error('Nenhum recurso Content não vazio encontrado no arquivo compactado.');
 return selected;
}
export function extractedFiles(entries,selected){
 const files=[];let bytes=0;
 for(const e of entries){
  const spec=selected.get(e.path);if(!spec||e.type!=='FILE')continue;
  if(!(e.fileData instanceof Uint8Array)&&!(e.fileData instanceof ArrayBuffer))throw Error('Entrada não extraída: '+e.path);
  if(e.fileData.byteLength!==spec.size)throw Error('Extração incompleta: '+e.path);
  bytes+=e.fileData.byteLength;
  const path=spec.path,file=new File([e.fileData],path.split('/').pop(),{type:'application/octet-stream'});
  Object.defineProperty(file,'webkitRelativePath',{value:path});files.push(file);
 }
 if(files.length!==selected.size)throw Error('Alguns recursos não foram extraídos: '+files.length+' de '+selected.size);
 return {files,bytes};
}
export async function unpackArchive(file,progress=()=>{}){
 if(!file||file.size===0)throw Error('Selecione um arquivo compactado válido.');
 if(file.size>768*MiB)throw Error('Arquivo acima de 768 MiB. Compacte somente Content.');
 const h=new Uint8Array(await file.slice(0,8).arrayBuffer());
 if(!(h[0]===80&&h[1]===75)&&!(h[0]===82&&h[1]===97&&h[2]===114&&h[3]===33)&&!(h[0]===55&&h[1]===122&&h[2]===188&&h[3]===175))throw Error('Formato não reconhecido. Use RAR, ZIP ou 7Z.');
 const {wrap,proxy}=await import('../vendor/archive/comlink.mjs');
 const worker=new Worker(new URL('../vendor/archive/worker-bundle.js',import.meta.url),{type:'module'});
 let timer, rejectWorker;
 const failure=new Promise((_,reject)=>{rejectWorker=reject;worker.onerror=e=>reject(Error('Falha no descompactador: '+(e.message||'memória ou inicialização')));worker.onmessageerror=()=>reject(Error('Falha ao transferir dados do arquivo'));});
 const step=async(p,label)=>{clearTimeout(timer);try{return await Promise.race([p,failure,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Tempo limite: '+label+'. Tente compactar somente Content ou usar ZIP.')),300000)})])}finally{clearTimeout(timer)}};
 try{
  progress('Inicializando descompactador local…');
  const Remote=wrap(worker);let signal;const ready=new Promise(r=>signal=r);
  const client=await step(new Remote(proxy(()=>signal())),'inicialização');
  await step(ready,'WebAssembly');
  progress('Lendo arquivo compactado ('+Math.round(file.size/MiB)+' MB)…');
  let opened;const openReady=new Promise(r=>opened=r);
  await step(Promise.all([client.open(file,proxy(()=>opened())),openReady]),'abertura do arquivo');
  const encrypted=await step(client.hasEncryptedData(),'verificação');
  if(encrypted===true)throw Error('Arquivo protegido por senha não é suportado nesta versão.');
  progress('Identificando os recursos Content…');
  const selected=archiveEntries(await step(client.listFiles(),'listagem'));
  progress('Descompactando '+selected.size+' recursos do jogo. Arquivos grandes podem exigir muita memória…');
  const entries=await step(client.extractFiles(),'descompactação');
  const {files,bytes}=extractedFiles(entries,selected);
  progress(files.length+' recursos extraídos ('+Math.round(bytes/MiB)+' MB). Validando XNB…');
  return files;
 }finally{clearTimeout(timer);worker.terminate()}
}
