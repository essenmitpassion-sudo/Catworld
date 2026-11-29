import { readFile,writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {rasterize} from './icon-artwork.mjs';

// Avoid reopening identical PNGs for writing: Windows preview/indexing can
// temporarily hold them. Generation stays deterministic and content-checked.
export async function writeIconFile(path,data) {
  try {if((await readFile(path)).equals(data))return;}
  catch(error){if(error.code!=='ENOENT')throw error;}
  await writeFile(path,data);
}

// Central working mark, supersampled with built-in PNG/zlib.
// Historical asset filenames remain stable; this is code-drawn, not a merchant asset.
function chunk(name,data) {
  const type=Buffer.from(name), input=Buffer.concat([type,data]);
  let crc=0xffffffff;
  for(const byte of input) { crc^=byte; for(let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0); }
  const output=Buffer.alloc(data.length+12);
  output.writeUInt32BE(data.length); type.copy(output,4); data.copy(output,8); output.writeUInt32BE((crc^0xffffffff)>>>0,output.length-4);
  return output;
}
export function iconPng(size,options={}) {
  const alpha=options.alpha??true;
  const pixels=rasterize(size,options);
  const header=Buffer.alloc(13);header.writeUInt32BE(size);header.writeUInt32BE(size,4);header[8]=8;header[9]=alpha?6:2;
  return Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0)),
  ]);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)for(const size of [180,192,512])await writeIconFile(new URL('../src/assets/udi-'+size+'.png',import.meta.url),iconPng(size));
