import assert from'node:assert/strict';
import{isInstagramImportComment,instagramImportNotifications,readInstagramImportSource}from'../backend/instagram-import-source.mjs';
assert(isInstagramImportComment('/import @finfolk.com.au'));assert(isInstagramImportComment('@finfolk.com.au /IMPORT'));
for(const s of['@finfolk.com.au','/import','/import\n@finfolk.com.au','/import @finfolk.com.au please','/import @finfolk.com.au\n/private','/log @finfolk.com.au'])assert(!isInstagramImportComment(s));
const event={object:'instagram',entry:[{id:'10',changes:[{field:'mentions',value:{comment_id:'20',media_id:'30'}},{field:'comments',value:{id:'20',media:{id:'30'}}}]}]};assert.deepEqual(instagramImportNotifications(event,'10'),[{commentId:'20',mediaId:'30'}]);assert.deepEqual(instagramImportNotifications(event,'11'),[]);
const now=Date.parse('2026-11-29T00:00:00Z'),value={mentioned_comment:{id:'20',text:'/import @finfolk.com.au',timestamp:'2026-11-28T23:59:00Z',from:{id:'40'},media:{id:'30',owner:{id:'40'},permalink:'https://www.instagram.com/p/older_post/?igsh=tracking',timestamp:'2022-01-01T00:00:00Z',caption:'Private imported notes'}}};
const options={target:{commentId:'20',mediaId:'30'},accountId:'10',now,activeSince:now-120000,provider:{request:async()=>structuredClone(value)}};
const source=await readInstagramImportSource(options);assert.equal(source.url,'https://www.instagram.com/p/older_post/');assert.equal(source.postedAt,Date.parse('2022-01-01T00:00:00Z'));assert.equal(source.identityNamespace,'instagram-graph:10');assert(!('userId'in source),'Graph identity must not be treated as a DM/member identity');
for(const [change,code]of[[v=>v.mentioned_comment.media.owner.id='41','import_not_post_owner'],[v=>v.mentioned_comment.media.permalink='https://evil.test/p/example/','import_permalink_invalid'],[v=>v.mentioned_comment.id='21','import_source_mismatch'],[v=>v.mentioned_comment.timestamp='2020-01-01','import_comment_expired']]){const v=structuredClone(value);change(v);await assert.rejects(readInstagramImportSource({...options,provider:{request:async()=>v}}),e=>e.code===code);}
for(const shortcode of ['DgFJmYGtuA2','DfUgZ5yOR1a']){
 const v=structuredClone(value);v.mentioned_comment.media.permalink='https://www.instagram.com/p/'+shortcode+'/';
 const selected=await readInstagramImportSource({...options,provider:{request:async()=>v}});
 assert.equal(selected.url,v.mentioned_comment.media.permalink);
 assert.equal(selected.postedAt,Date.parse('2022-01-01T00:00:00Z'));
}
// Real mention responses may expose a commenter but omit the media owner.
// That response proves delivery, not that the connected member owns the post.
const incomplete=structuredClone(value);delete incomplete.mentioned_comment.media.owner;
await assert.rejects(readInstagramImportSource({...options,provider:{request:async()=>incomplete}}),e=>e.code==='import_owner_identity_unavailable');
console.log('INSTAGRAM_IMPORT_SOURCE_PASS: explicit commands, duplicate notifications, verified source identity, older media/fresh comments, canonical links and rejection paths.');
const {verifyInstagramImportIdentity}=await import('../backend/instagram-import-source.mjs');
const own=structuredClone(value);delete own.mentioned_comment.media.owner;own.mentioned_comment.from.username='chriszfree';own.mentioned_comment.media.username='chriszfree';
const realShape=await readInstagramImportSource({...options,provider:{request:async()=>own}});
const connection={id:'connection',userId:'member',identityVersion:'version',generation:1,inboxGeneration:3,status:'active',senderId:'900',namespace:'dm-scope',handle:'untrusted-old-handle'};
const verified=await verifyInstagramImportIdentity({source:realShape,connection,provider:{profile:async id=>{assert.equal(id,'900');return {handle:'chriszfree',follows:true};}},now});assert.equal(verified.commenterId,'40');assert.equal(verified.dmSenderId,'900');assert.equal(verified.userId,'member');
for(const profile of[{handle:'someoneelse',follows:true},{handle:'chriszfree',follows:false}])await assert.rejects(verifyInstagramImportIdentity({source:realShape,connection,provider:{profile:async()=>profile}}),e=>e.code==='import_identity_unverified');
await assert.rejects(verifyInstagramImportIdentity({source:realShape,connection:{...connection,status:'revoked'},provider:{profile:async()=>{throw Error('Must not query revoked connection');}}}),e=>e.code==='import_connection_required');
console.log('INSTAGRAM_IMPORT_IDENTITY_PASS: existing connection, distinct DM/comment IDs, fresh provider ownership, recycled handle and revoked connection rejection.');
