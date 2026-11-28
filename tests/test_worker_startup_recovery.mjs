import assert from 'node:assert/strict';
import {connectionReady,createScope,reconnect,receive} from '../js/finfolk-next/packages/edge/worker-bridge.js';
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function context(){const messages=[],ctx={client:'startup-fixture',environment:'startup-fixture',connected:true,ready:Promise.resolve(),scopes:new Map(),pending:new Map(),http:new Map(),sequence:0};ctx.port={postMessage(message){messages.push(message);if(message.type==='call'&&message.name==='preferences')return;queueMicrotask(()=>receive(ctx,{type:'result',id:message.id,result:message.type==='attach'?'startup-fixture|alice':true}));}};return {ctx,messages};}
// A cold worker can legitimately need more than two seconds to load and compile.
{
 const {ctx}=context();ctx.connected=false;const originalSet=setTimeout,originalClear=clearTimeout,timers=new Map();let serial=0;
 globalThis.setTimeout=(fn,ms)=>{const id=++serial;timers.set(id,{fn,ms});return id;};globalThis.clearTimeout=id=>timers.delete(id);
 try{let state='pending';const ready=connectionReady(ctx);ready.then(()=>state='ready',()=>state='failed');for(const[id,timer]of timers)if(timer.ms<=3000){timers.delete(id);timer.fn();}await turn();assert.equal(state,'pending','A worker that boots after three seconds must not be treated as a failed startup');receive(ctx,{type:'ready',epoch:'cold-worker'});await ready;assert.equal(state,'ready');}finally{globalThis.setTimeout=originalSet;globalThis.clearTimeout=originalClear;}
}
// Reproduce a host restart: its replacement times out after an in-flight write.
{
 const {ctx,messages}=context(),http=[];const api=createScope(ctx,'alice',async name=>{http.push(name);return {source:'online',actor:'alice'};});await api.ready;const states=[];const stop=api.subscribe('me',{},state=>states.push(state));await turn();
 const sub=messages.find(m=>m.type==='subscribe').subscription;receive(ctx,{type:'state',scope:'startup-fixture|alice',subscription:sub,key:'me:{}',state:{status:'ready',data:{source:'old worker'},cached:true}});
 const write=api.call('preferences',{profile:{displayName:'Pending'}});write.catch(()=>{});await turn();
 const originalSet=setTimeout;let failStartup;globalThis.setTimeout=(fn,ms)=>{failStartup=fn;const timer=originalSet(()=>{},60000);timer.unref();return timer;};try{reconnect(ctx,true);}finally{globalThis.setTimeout=originalSet;}
 failStartup();clearTimeout(ctx.timer);await turn();await turn();assert.equal(states.at(-1).status,'ready','Recovery must refresh existing subscriptions without requiring another click');const read=api.call('me',{});read.catch(()=>{});
 try{await assert.rejects(write,error=>error.mutationOutcomeUnknown===true);assert.deepEqual(await read,{source:'online',actor:'alice'},'After a failed cache restart, Retry must recover reads through the normal online transport');assert.equal(states.at(-1).status,'ready');assert.equal(states.at(-1).data.source,'online');
 receive(ctx,{type:'snapshot',scope:'startup-fixture|alice',subscription:sub,key:'me:{}',state:{status:'ready',data:{source:'stale worker'},cached:true}});assert.equal(api.read('me',{}).source,'online','Late worker snapshots cannot replace recovered online data');
 await assert.rejects(()=>api.call('preferences',{profile:{displayName:'Do not replay'}}),/Reload before/);assert(http.length>0&&http.every(name=>name==='me'),'An uncertain write must never be replayed through the fallback');stop();const count=states.length;await api.call('me',{});assert.equal(states.length,count,'Original subscription disposal also stops the recovered subscription');
 }finally{stop();await api.close().catch(()=>{});}
}
console.log('WORKER_STARTUP_RECOVERY_PASS: delayed boot, failed-host read recovery, subscriptions, actor scope and uncertain-write fencing.');
