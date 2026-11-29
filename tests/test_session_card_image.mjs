import {build} from 'esbuild';
import {ImageResponse} from 'next/og.js';
import React from 'react';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const bundle=await build({entryPoints:['js/finfolk-next/site/web-main/lib/session-card-image.jsx'],bundle:true,write:false,platform:'node',format:'cjs'});
const module={exports:{}};new Function('module','exports','require',bundle.outputFiles[0].text)(module,module.exports,()=>{});
const {SessionCardImage}=module.exports;
const session={locationName:'Port Melbourne Beach',date:'2026-11-29',durationMinutes:45,maxDepthMetres:19,notes:'Calm water, relaxed dives with my buddy.',dives:Array.from({length:12},(_,i)=>({depthMetres:8+i,durationSeconds:60+i*5,restSeconds:120}))};
for(const [name,s] of [['sample',session],['empty',{...session,dives:[]}],['generic',null],['long',{...session,locationName:'A long location name '.repeat(8),notes:'Long notes '.repeat(100),dives:Array.from({length:500},(_,i)=>({depthMetres:i%30,durationSeconds:i,restSeconds:120}))}]]){
 const bytes=Buffer.from(await new ImageResponse(React.createElement(SessionCardImage,{session:s,displayName:'Chris'}),{width:1200,height:630}).arrayBuffer());
 assert.equal(bytes.readUInt32BE(16),1200);assert.equal(bytes.readUInt32BE(20),630);await writeFile('/tmp/finfolk-og-'+name+'.png',bytes);
}
console.log('SESSION_CARD_IMAGE_PASS');
