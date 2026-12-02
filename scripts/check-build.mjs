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

// Exercise the actual packaged RAR 4/5 WebAssembly binary and the resource filter.
// The two small stored archives contain only synthetic test text and a dummy executable.
const rarWasm=await readFile(resolve(root,'vendor/rar/unrar.wasm'));
assert.equal(WebAssembly.validate(rarWasm),true);
// The browser-only build expects a worker environment; no DOM or network is needed
// when the WASM binary is supplied directly.
globalThis.self=globalThis;
globalThis.importScripts=()=>{};
globalThis.location={href:'https://example.invalid/vendor/rar/unrar.mjs'};
const {createExtractorFromData}=await import(pathToFileURL(resolve(root,'vendor/rar/unrar.mjs')));
const {extractRar}=await import(pathToFileURL(resolve(source,'rar.js')));
for(const fixture of [
 'UmFyIRoHAM+QcwAADQAAAAAAAABRvnQAgD0ABgAAAAYAAAACeQjOpwAAAAAUMB0AIAAAAEV4YW1wbGUvQ29udGVudC9NYXBzL1Rlc3QudG14PG1hcC8+C6V0AIA+AA4AAAAOAAAAAsMF+sYAAAAAFDAeACAAAABFeGFtcGxlL0NvbnRlbnQvRGF0YS9UZXN0Lmpzb257InZhbGlkIjp0cnVlfZPhdACAMgANAAAADQAAAAL/Hu4dAAAAABQwEgAgAAAARXhhbXBsZS9pZ25vcmUuZXhlbm90IGEgcHJvZ3JhbQSwewAABwA=',
 'UmFyIRoHAQDFGjMyAwEAAGksYL8qAgIGBAYgeQjOpwAAHUV4YW1wbGUvQ29udGVudC9NYXBzL1Rlc3QudG14PG1hcC8+4mwcwisCAg4EDiDDBfrGAAAeRXhhbXBsZS9Db250ZW50L0RhdGEvVGVzdC5qc29ueyJ2YWxpZCI6dHJ1ZX3BPvh4HwICDQQNIP8e7h0AABJFeGFtcGxlL2lnbm9yZS5leGVub3QgYSBwcm9ncmFtGbI6NQMFAAA='
]){
 const extractor=await createExtractorFromData({data:Uint8Array.from(Buffer.from(fixture,'base64')).buffer,wasmBinary:Uint8Array.from(rarWasm).buffer});
 const files=extractRar(extractor);
 assert.deepEqual(await Promise.all(files.map(async ({path,blob})=>[path,await blob.text()])),[
  ['Example/Content/Maps/Test.tmx','<map/>'],['Example/Content/Data/Test.json','{"valid":true}']
 ]);
}
console.log('Real RAR 4/5 decoder and selective extraction smoke test passed');
