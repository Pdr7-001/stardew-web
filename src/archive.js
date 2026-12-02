// Extract user-owned archives locally; RAR has a dedicated UnRAR worker.
const MiB=1024*1024;
export function resourcePath(path){
 const p=String(path).replaceAll('\\','/').split('/').filter(Boolean);
 if(p.some(x=>x==='..'||x==='__MACOSX'||x.startsWith('._')||x==='__proto__'||x==='constructor'||x==='prototype'))return null;
 const root=p.findIndex(x=>/^content(?: \(unpacked\))?$/i.test(x));
 const start=root>=0?root+1:p.findIndex(x=>/^(maps|characters|data|portraits|strings|tilesheets|audio|music|sounds|loosesprites|terrainfeatures|buildings|animals|fonts|effects|menus|tools|minigames|credits|fishing)$/i.test(x));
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
// Use the actual signature, not the extension (which varies by file picker).
export function archiveFormat(h){
 const starts=bytes=>bytes.every((b,i)=>h[i]===b);
 if(starts([0x52,0x61,0x72,0x21,0x1a,0x07,0x01,0x00]))return 'RAR5';
 if(starts([0x52,0x61,0x72,0x21,0x1a,0x07,0x00]))return 'RAR4';
 if(starts([0x50,0x4b,0x03,0x04])||starts([0x50,0x4b,0x05,0x06])||starts([0x50,0x4b,0x07,0x08]))return 'ZIP';
 if(starts([0x37,0x7a,0xbc,0xaf,0x27,0x1c]))return '7Z';
 return null;
}
export async function unpackRar(file,progress){
 const worker=new Worker(new URL('./rar-worker.js',import.meta.url),{type:'module'});
 try{
  return await new Promise((resolve,reject)=>{
   let timer;
   const stop=()=>clearTimeout(timer);
   const fail=message=>{stop();reject(Error(message))};
   const arm=()=>{stop();timer=setTimeout(()=>fail('Tempo limite do leitor RAR. Tente compactar somente Content ou usar a pasta descompactada.'),300000)};
   worker.onerror=e=>fail('Falha no leitor RAR: '+(e.message||'memória ou inicialização'));
   worker.onmessageerror=()=>fail('Falha ao receber recursos descompactados do RAR.');
   worker.onmessage=({data})=>{
    if(data.kind==='progress'){progress(data.message);arm();return}
    if(data.kind==='error'){fail(data.message);return}
    if(data.kind==='done'){
     stop();
     try{
      const files=data.entries.map(({path,blob})=>{
       const f=new File([blob],path.split('/').pop(),{type:'application/octet-stream'});
       Object.defineProperty(f,'webkitRelativePath',{value:path});return f;
      });
      resolve(files);
     }catch(e){reject(e)}
    }
   };
   progress('Inicializando leitor RAR local…');arm();worker.postMessage(file);
  });
 }finally{worker.terminate()}
}
export async function unpackArchive(file,progress=()=>{}){
 if(!file||file.size===0)throw Error('Selecione um arquivo compactado válido.');
 if(file.size>768*MiB)throw Error('Arquivo acima de 768 MiB. Compacte somente Content ou selecione uma pasta descompactada.');
 const format=archiveFormat(new Uint8Array(await file.slice(0,8).arrayBuffer()));
 if(!format)throw Error('Formato não reconhecido ou arquivo danificado. Use RAR 4/5, ZIP ou 7Z.');
 if(format.startsWith('RAR')){progress(format+' detectado.');return unpackRar(file,progress)}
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
