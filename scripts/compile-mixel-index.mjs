import {mkdir,readFile,stat,writeFile} from 'node:fs/promises';
import {compileMixelIndex,compileOfficemarktIndex} from './mixel-index.mjs';

const [input,officeInput,...extra]=process.argv.slice(2);
if(!input||extra.length||(await stat(input)).size>8_000_000)throw new Error('Expected a bounded MIXEL sitemap snapshot');
const index=compileMixelIndex(JSON.parse(await readFile(input,'utf8')));
if(!index.coverage.indexedLinks||!index.coverage.snapshotSource||!index.coverage.capturedAt) {
  throw new Error('The snapshot needs the public MIXEL sitemap origin, capture time and product links');
}
if(officeInput) {
  if((await stat(officeInput)).size>8_000_000)throw new Error('Officemarkt snapshot exceeds the input limit');
  index.officemarkt=compileOfficemarktIndex(JSON.parse(await readFile(officeInput,'utf8')));
  console.log(JSON.stringify(index.officemarkt.coverage));
}
const output=new URL('../.udi/mixel-index.json',import.meta.url);
await mkdir(new URL('./',output),{recursive:true});
await writeFile(output,JSON.stringify(index));
console.log(JSON.stringify(index.coverage));
