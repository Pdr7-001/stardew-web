import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveFormat} from '../src/archive.js';
import {rarSelection,extractRar,rarError} from '../src/rar.js';

const bytes=(...parts)=>Buffer.concat(parts.map(p=>Buffer.from(p)));
const u16=x=>{const b=Buffer.alloc(2);b.writeUInt16LE(x);return b};
const u32=x=>{const b=Buffer.alloc(4);b.writeUInt32LE(x>>>0);return b};
function crc32(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (~c)>>>0}
const vint=x=>{const b=[];while(x>=128){b.push((x&127)|128);x>>>=7}b.push(x);return b};
function block4(type,flags,raw){const body=bytes([type],u16(flags),u16(7+raw.length),raw);return bytes(u16(crc32(body)&0xffff),body)}
function block5(header,data=Buffer.alloc(0)){const body=bytes(vint(header.length),header);return bytes(u32(crc32(body)),body,data)}

// Standards-based minimal stored archives of original synthetic data.
export function fixtureRar(version,files){
 if(version===4)return bytes([0x52,0x61,0x72,0x21,0x1a,0x07,0],block4(0x73,0,Buffer.alloc(6)),
  ...files.map(([name,data])=>{name=Buffer.from(name);data=Buffer.from(data);return bytes(block4(0x74,0x8000,bytes(u32(data.length),u32(data.length),[2],u32(crc32(data)),u32(0),[20,0x30],u16(name.length),u32(0x20),name)),data)}),block4(0x7b,0,Buffer.alloc(0)));
 return bytes([0x52,0x61,0x72,0x21,0x1a,0x07,1,0],block5([1,0,0]),
  ...files.map(([name,data])=>{name=Buffer.from(name);data=Buffer.from(data);return block5(bytes([2,2],vint(data.length),[4],vint(data.length),[0x20],u32(crc32(data)),[0,0],vint(name.length),name),data)}),block5([5,0,0]));
}
export const sampleFiles=[['Example/Content/Maps/Test.tmx','<map/>'],['Example/Content/Data/Test.json','{"valid":true}'],['Example/ignore.exe','not a program']];
const header=(name,unpSize,flags={})=>({name,unpSize,flags});
const listing=(headers,flags={})=>({arcHeader:{flags},fileHeaders:headers});
test('recognizes RAR 4/5 signatures and keeps ZIP and 7Z',()=>{
 for(const version of [4,5])assert.equal(archiveFormat(fixtureRar(version,sampleFiles)),'RAR'+version);
 assert.equal(archiveFormat([80,75,3,4]),'ZIP');assert.equal(archiveFormat([80,75,5,6]),'ZIP');
 assert.equal(archiveFormat([55,122,188,175,39,28]),'7Z');
 assert.equal(archiveFormat([82,97,114,33,0,0,0]),null);
});
test('RAR selection ignores nonresources and preserves paths',()=>{
 const chosen=rarSelection(listing([header('Example\\Content\\Maps\\Test.tmx',6),header('Example/ignore.exe',20),header('../Content/Maps/Bad.tmx',5),header('Content/Maps',0,{directory:true})]));
 assert.deepEqual([...chosen.values()],[{path:'Example/Content/Maps/Test.tmx',size:6}]);
});
test('rejects encrypted, multipart and oversized RAR',()=>{
 const entries=[header('Content/Maps/Test.tmx',6)];
 assert.throws(()=>rarSelection(listing(entries,{volume:true})),/partes/);
 assert.throws(()=>rarSelection(listing(entries,{headerEncrypted:true})),/senha/);
 assert.throws(()=>rarSelection(listing([header('Content/Maps/Test.tmx',6,{encrypted:true})])),/senha/);
 assert.throws(()=>rarSelection(listing([header('Content/Maps/Test.tmx',2**30)])),/Tamanho/);
 assert.match(rarError({reason:'ERAR_BAD_DATA'}),/danificado/);
});
test('RAR extraction validates exact file lengths and filters executables',async()=>{
 const h=header('Content/Maps/Test.tmx',6),other=header('test.exe',3);
 const make=extraction=>({getFileList:()=>listing([h,other]),extract:({files})=>({files:[h,other].filter(files).map(fileHeader=>({fileHeader,extraction}))})});
 const entries=extractRar(make(new TextEncoder().encode('<map/>')));
 assert.equal(entries.length,1);assert.equal(await entries[0].blob.text(),'<map/>');
 assert.throws(()=>extractRar(make(new Uint8Array(5))),/incompleta/);
});
