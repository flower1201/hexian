const fs=require('fs'),{chromium}=require('playwright-core')
;(async()=>{const b=await chromium.launch({channel:'msedge',args:['--disable-gpu']});try{
const p=await b.newPage();await p.setContent('<style>*{margin:0}svg{display:block;width:100vw}</style>'+fs.readFileSync('hexian.svg','utf8'))
let sizes=[16,24,32,48,64,128,256],head=Buffer.alloc(6+16*sizes.length),buf=[head],off=head.length;head.writeUInt16LE(1,2);head.writeUInt16LE(sizes.length,4)
for(const [i,size] of sizes.entries()){
await p.setViewportSize({width:size,height:size})
let png=await p.screenshot({omitBackground:true});if(size===256)fs.writeFileSync('hexian.png',png)
let j=6+16*i;head[j]=head[j+1]=size%256;head.writeUInt16LE(1,j+4);head.writeUInt16LE(32,j+6);head.writeUInt32LE(png.length,j+8);head.writeUInt32LE(off,j+12);off+=png.length;buf.push(png)}
fs.writeFileSync('hexian.ico',Buffer.concat(buf))
}finally{await b.close()}})()
