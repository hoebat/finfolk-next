import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {ImageResponse} from 'next/og.js';
import {publicSessionCard} from '../js/finfolk-next/site/web-main/lib/public-session-card.js';
const oldFetch=globalThis.fetch,oldProvider=process.env.FINFOLK_AUTH_PROVIDER;
process.env.FINFOLK_AUTH_PROVIDER='supabase';
const calls=[];
globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);calls.push(body);return Response.json(body.operation==='publicSession'?{id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',ownerId:'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',visibility:'public',locationName:'Portsea',date:'2026-11-29',notes:'A session',dives:[]}:{displayName:'Chris'});};
const id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
try{
 assert.equal(await publicSessionCard('invalid'),null);assert.equal(calls.length,0);
 assert.equal((await publicSessionCard(id)).displayName,'Chris');assert.deepEqual(calls.map(c=>c.operation),['publicSession','publicProfile']);
 globalThis.fetch=async()=>Response.json(null);assert.equal(await publicSessionCard(id),null);
}finally{globalThis.fetch=oldFetch;if(oldProvider===undefined)delete process.env.FINFOLK_AUTH_PROVIDER;else process.env.FINFOLK_AUTH_PROVIDER=oldProvider;}
let card={session:{id,visibility:'public',locationName:'Portsea',date:'2026-11-29',notes:'A session',dives:[]},displayName:'Chris'};
globalThis.__ogCard=()=>card;
for(const [entry,kind] of [['js/finfolk-next/site/web-main/app/(atlas)/logbook/page.jsx','page'],['js/finfolk-next/site/web-main/app/og/logbook/route.jsx','image']]){
 const result=await build({entryPoints:[entry],write:false,bundle:true,jsx:'automatic',platform:'node',format:'cjs',plugins:[{name:'fixtures',setup(b){b.onResolve({filter:/public-session-card\.js$/},()=>({path:'loader',namespace:'fixture'}));b.onResolve({filter:/screen\.jsx$/},()=>({path:'screen',namespace:'fixture'}));b.onResolve({filter:/^next\/og$/},()=>({path:'og',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:args.path==='loader'?'export async function publicSessionCard(){return globalThis.__ogCard();}':args.path==='og'?'export const ImageResponse=globalThis.__ogResponse;':'export default function Screen(){return null;}'}));}}]});
 globalThis.__ogResponse=ImageResponse;const module={exports:{}};new Function('module','exports','require',result.outputFiles[0].text)(module,module.exports,()=>{});
 if(kind==='page'){const meta=await module.exports.generateMetadata({searchParams:Promise.resolve({session:id})});assert.equal(meta.openGraph.images[0].width,1200);assert.equal(meta.twitter.card,'summary_large_image');assert.ok(meta.openGraph.url.endsWith(id));card=null;assert.equal((await module.exports.generateMetadata({searchParams:{session:id}})).openGraph,undefined);}
 else {const response=await module.exports.GET(new Request('https://finfolk.com.au/og/logbook?session='+id));assert.equal(response.headers.get('Cache-Control'),'no-store');assert.equal(Buffer.from(await response.arrayBuffer()).readUInt32BE(16),1200);globalThis.__ogCard=()=>{throw Error('Offline');};assert.equal((await module.exports.GET(new Request('https://finfolk.com.au/og/logbook'))).status,503);}
}
console.log('SESSION_CARD_ROUTES_PASS');
