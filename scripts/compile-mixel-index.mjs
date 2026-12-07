import {mkdir,readFile,stat,writeFile} from 'node:fs/promises';
import {compileMixelIndex} from './mixel-index.mjs';

const [input,...extra]=process.argv.slice(2);
if(!input||extra.length||(await stat(input)).size>8_000_000)throw new Error('Expected one bounded MIXEL sitemap snapshot');
const index=compileMixelIndex(JSON.parse(await readFile(input,'utf8')));
if(!index.coverage.indexedLinks||!index.coverage.snapshotSource||!index.coverage.capturedAt) {
  throw new Error('The snapshot needs the public MIXEL sitemap origin, capture time and product links');
}
const output=new URL('../.udi/mixel-index.json',import.meta.url);
await mkdir(new URL('./',output),{recursive:true});
await writeFile(output,JSON.stringify(index));
console.log(JSON.stringify(index.coverage));
