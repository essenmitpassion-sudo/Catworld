import {readFileSync} from 'node:fs';
import {load} from 'cheerio';

const readArt=file=>readFileSync(new URL('../docs/design/'+file,import.meta.url),'utf8').trim();
export const master=readArt('udi-icon.svg');
export const searchArt=readArt('udi-search.svg');
const $=load(master,{xmlMode:true});
export const paper=$('rect').attr('fill');
const circle=$('circle');
const dot={x:Number(circle.attr('cx')),y:Number(circle.attr('cy')),r:Number(circle.attr('r'))};
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const colors=[paper,$('path').attr('fill'),circle.attr('fill')].map(rgb);
const view=$('svg').attr('viewBox').split(/\s+/).map(Number);
if(view[0]||view[1]||view[2]!==view[3])throw Error('Expected square icon canvas at origin');
const units=view[2];

// Supersampled scan conversion of the closed silhouette in the SVG master.
function outline(data) {
  const tokens=data.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)/g);
  let i=0;
  const pair=()=>[Number(tokens[i++]),Number(tokens[i++])];
  const points=[];
  while(i<tokens.length){
    const op=tokens[i++];
    if(op==='M'||op==='L'){points.push(pair());continue;}
    if(op==='Z'){points.push(points[0]);continue;}
    if(op!=='C')throw Error('Unsupported icon path command '+op);
    const start=points.at(-1),a=pair(),b=pair(),end=pair();
    for(let step=1;step<=64;step++){
      const t=step/64,u=1-t;
      points.push(start.map((v,k)=>u**3*v+3*u*u*t*a[k]+3*u*t*t*b[k]+t**3*end[k]));
    }
  }
  return points;
}
const points=outline($('path').attr('d'));
const radius=Math.max(...points.map(([x,y])=>Math.hypot(x-units/2,y-units/2)),Math.hypot(dot.x-units/2,dot.y-units/2)+dot.r);
const adaptiveScale=Math.min(2/3,(32/108)*units/radius);

export function rasterize(size,{alpha=true,adaptive=false,round=false}={}){
  if((adaptive||round)&&!alpha)throw Error('Transparent variant requires alpha');
  const channels=alpha?4:3,samples=4,high=size*samples;
  const pixels=Buffer.alloc(size*(size*channels+1));
  const scale=high/units*(adaptive?adaptiveScale:1);
  const toPixel=v=>(v-units/2)*scale+high/2;
  const boundary=v=>Math.max(0,Math.min(high,Math.ceil(toPixel(v)-.5)));
  const sum=new Uint16Array(size*4),line=new Uint8Array(high);
  for(let y=0;y<high;y++){
    const v=(y+.5-high/2)/scale+units/2;
    const cuts=[];
    for(let i=1;i<points.length;i++){
      const [ax,ay]=points[i-1],[bx,by]=points[i];
      if((ay>v)!==(by>v))cuts.push(ax+(v-ay)*(bx-ax)/(by-ay));
    }
    cuts.sort((a,b)=>a-b);line.fill(0);
    for(let i=0;i<cuts.length;i+=2)line.fill(1,boundary(cuts[i]),boundary(cuts[i+1]));
    if(Math.abs(v-dot.y)<=dot.r){const dx=Math.sqrt(dot.r**2-(v-dot.y)**2);line.fill(2,boundary(dot.x-dx),boundary(dot.x+dx));}
    for(let x=0;x<high;x++){
      if((adaptive&&!line[x])||(round&&Math.hypot(x+.5-high/2,y+.5-high/2)>high/2))continue;
      const color=colors[line[x]],at=Math.floor(x/samples)*4;
      for(let c=0;c<3;c++)sum[at+c]+=color[c];
      sum[at+3]++;
    }
    if(y%samples!==samples-1)continue;
    for(let x=0;x<size;x++){
      const at=x*4,n=sum[at+3],out=Math.floor(y/samples)*(size*channels+1)+1+x*channels;
      for(let c=0;c<3;c++)pixels[out+c]=n?Math.round(sum[at+c]/n):0;
      if(alpha)pixels[out+3]=Math.round(255*n/(samples*samples));
    }
    sum.fill(0);
  }
  return pixels;
}
