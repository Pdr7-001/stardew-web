import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.argv[2]);
const source=resolve(root,'src');
for(const file of await readdir(source)){
 if(!file.endsWith('.js'))continue;
 const path=resolve(source,file),code=await readFile(path,'utf8');
 for(const match of code.matchAll(/(?:from\s*|import\s*\(\s*)['"](\.\.?\/[^'"]+)['"]/g)){
  await readFile(resolve(dirname(path),match[1].split('?')[0]));
 }
}
const {Assets}=await import(pathToFileURL(resolve(source,'assets.js')));
const a=new Assets();
a.add('data/test.xnb',new Blob(['{"fixture":true}']));
assert.match((await a.diagnostics(['data/test.xnb']))[0],/json/);
assert.equal((await a.json('data/test.xnb')).fixture,true);
const core=await import(pathToFileURL(resolve(root,'vendor/core.js')));
assert.equal(typeof core.bufferToXnb,'function');
// Decode a minimal, original synthetic XNB string with a real upstream reader.
const reader=new TextEncoder().encode('Microsoft.Xna.Framework.Content.StringReader');
const value=new TextEncoder().encode('local decoder test');
const data=Uint8Array.from([1,reader.length,...reader,0,0,0,0,0,1,value.length,...value]);
const buf=new Uint8Array(10+data.length);buf.set([88,78,66,119,5,0]);new DataView(buf.buffer).setUint32(6,buf.length,true);buf.set(data,10);
const {decodeXnb}=await import(pathToFileURL(resolve(source,'xnb.js')));
const result=await decodeXnb(new Blob([buf]));assert.equal(result.type,'json');assert.equal(result.data,'local decoder test');
console.log('Versioned deployment and real XNB decoder smoke test passed');

await readFile(resolve(root,'vendor/archive/worker-bundle.js'));
const wasm=await readFile(resolve(root,'vendor/archive/libarchive.wasm'));assert.equal(WebAssembly.validate(wasm),true);
const {wrap,proxy}=await import(pathToFileURL(resolve(root,'vendor/archive/comlink.mjs')));assert.equal(typeof wrap,'function');assert.equal(typeof proxy,'function');
