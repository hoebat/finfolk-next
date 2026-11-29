import assert from'node:assert/strict';
import{test}from'node:test';
import{operations,validate}from'../js/finfolk-next/packages/edge/native-account-contracts.js';
import{createNativeAccount}from'../backend/native-account.mjs';
const actor='11111111-1111-4111-8111-111111111111',item='22222222-2222-4222-8222-222222222222';
test('an imported post may have an unmatched beach or a valid beach UUID',()=>{
 for(const beachId of[null,actor]){const values={id:item,values:{notes:'Private import',day:'2026-11-23',locationName:'',beachId}};assert.deepEqual(validate(operations.updateImportedMedia.request,values),values);}
});
test('nullable formats retain UUID and date validation for strings and required IDs',()=>{
 assert.throws(()=>validate(operations.updateImportedMedia.request,{id:item,values:{beachId:'invalid'}}),/input.values.beachId/);
 assert.throws(()=>validate(operations.updateImportedMedia.request,{id:null,values:{beachId:null}}),/input.id/);
 assert.equal(validate({type:['string','null'],format:'date'},null),null);
 assert.throws(()=>validate({type:['string','null'],format:'date'},'invalid'),/Invalid/);
 assert.throws(()=>validate({type:'string',format:'uuid'},null),/Invalid/);
});
test('authenticated import edits carry an unmatched beach through the account transport',async t=>{
 t.mock.method(globalThis,'fetch',async()=>Response.json({id:actor,email_confirmed_at:'2026-11-29T00:00:00Z'}));const calls=[];
 const query=async(sql,args)=>{calls.push({sql,args});return[{value:sql.includes('"update_imported_media"')?{id:item}:{}}];};
 const handler=createNativeAccount({query,transaction:fn=>fn(query),supabaseUrl:'https://auth.invalid',publishableKey:'fixture'});
 const response=await handler(new Request('https://local.test/account',{method:'POST',headers:{Authorization:'Bearer fixture'},body:JSON.stringify({operation:'updateImportedMedia',values:{id:item,values:{notes:'Private',locationName:'',day:'2026-11-23',beachId:null}}})}));
 assert.equal(response.status,200);const call=calls.find(c=>c.sql.includes('"update_imported_media"'));assert(call);assert.equal(JSON.parse(call.args[2]).beachId,null);assert.equal(call.args[0],actor);
});
