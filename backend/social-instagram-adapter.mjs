// Provider I/O only. Commands, eligibility decisions and delivery leases belong
// to the Clojure-authored social protocol, also used by TikTok and local mock.
import {createMessagingWebhook} from './messaging-transport.mjs';
import {createInstagramMessagingTransport,normalizeInstagramMessages,verifyInstagramMessagingSignature} from './messaging-instagram-transport.mjs';
import {InstagramProvider} from './instagram-provider.mjs';
import {instagramImportNotifications,readInstagramImportSource,verifyInstagramImportIdentity} from './instagram-import-source.mjs';
import {nativeCommandEnvelopes} from './social-envelopes.mjs';

export function createSocialInstagramAdapter({runtime,appSecret,verifyToken,replyWindowSeconds=86400,loadProvider,wake,importsEnabled=false,importActiveSince=null,importTestPosts=[]}) {
  const {scope}=runtime;
  if(scope.provider!=='instagram'||typeof loadProvider!=='function'||!appSecret||!verifyToken)
    throw Error('A scoped Instagram runtime and credentials are required');
  const verify=verifyInstagramMessagingSignature;
  const postKey=value=>typeof value==='string'?value.match(/^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel)\/([A-Za-z0-9_-]+)\/?$/)?.[1]:null;
  if(importsEnabled&&(!Number.isFinite(Date.parse(importActiveSince))||!importTestPosts.length||importTestPosts.length>20||!importTestPosts.every(p=>/^\d{1,40}$/.test(p)||postKey(p))))throw Error('An explicit import pilot and activation time are required');
  const allowedImport=(id,url)=>importTestPosts.includes(id)||!!postKey(url)&&importTestPosts.some(p=>postKey(p)===postKey(url));
  const deniedImport=error=>['import_source_mismatch','import_comment_expired','import_author_unavailable','import_not_post_owner','import_owner_identity_unavailable','import_permalink_invalid','import_connection_required','import_identity_unverified'].includes(error?.code);
  const mediaIdAllowlist=importTestPosts.every(id=>/^\d{1,40}$/.test(id));
  const normalizeEvents=async body=>{
    const events=nativeCommandEnvelopes(normalizeInstagramMessages(body,{accountId:scope.accountId,replyWindowSeconds}));
    if(!importsEnabled)return events;
    const activeSince=Date.parse(importActiveSince);if(!Number.isFinite(activeSince))throw Error('Instagram import activation required');
    for(const target of instagramImportNotifications(body,scope.accountId)){
      if(mediaIdAllowlist&&!allowedImport(target.mediaId))continue;
      try {
      const provider=await loadProvider(),source=await readInstagramImportSource({target,provider,accountId:scope.accountId,activeSince,replyWindowSeconds});
      if(!source||!allowedImport(target.mediaId,source.url))continue;
      const connection=await runtime.importConnection(source);if(!connection)continue;
      const proof=await verifyInstagramImportIdentity({source,connection,provider});
      events.push({channel:'mention',messageId:target.commentId,mediaId:target.mediaId,senderId:proof.dmSenderId,
        body:'/import @finfolk.com.au',sentAt:source.sentAt*1000,deadline:source.deadline*1000,url:source.url,
        importSource:source,importProof:proof});
      } catch(error) {if(!deniedImport(error))throw error;}
    }
    return events;
  };
  const normalize=async body=>{try{return await normalizeEvents(body);}catch(error){error.providerRead=true;throw error;}};
  const receive=createMessagingWebhook({messaging:runtime,verify:(request,raw)=>verify(raw,request.headers.get('x-hub-signature-256'),appSecret),normalize,wake});
  return {
    async webhook(request) {
      if(request.method!=='GET')return receive(request);
      // Use the existing constant-time verifier for the token as well.
      const challenge=createInstagramMessagingTransport({messaging:runtime,accountId:scope.accountId,appSecret,verifyToken,
        replyWindowSeconds,provider:{sendText(){throw Error('Challenge only');}}});
      return challenge.webhook(request);
    },
    async refreshImport(payload){
      try {const events=await normalize({object:'instagram',entry:[{id:scope.accountId,changes:[{field:'mentions',value:{comment_id:payload.messageId,media_id:payload.mediaId}}]}]});return events.find(e=>e.channel==='mention'&&e.messageId===payload.messageId)||null;}
      catch(error){if(['import_identity_unverified','import_connection_required','import_comment_expired','import_not_post_owner','import_owner_identity_unavailable'].includes(error.code))return null;throw error;}
    },
    async verifyAccount(request,{includeHandle=false}={}) {
      if(request.provider!=='instagram'||request.namespace!==scope.namespace||typeof request.externalId!=='string')
        throw Error('Identity outside configured inbox');
      const profile=await (await loadProvider()).profile(request.externalId);
      return {provider:'instagram',namespace:scope.namespace,externalId:request.externalId,eligible:profile.follows===true,...(includeHandle?{handle:profile.handle}:{})};
    },
    async send(message) {
      if(message.provider==='instagram'&&message.accountId===scope.accountId&&message.destination?.channel==='mention'&&importsEnabled){
        if(!/^\d{1,40}$/.test(message.destination.commentId||'')||!allowedImport(message.destination.mediaId,message.destination.sourceUrl)||!Number.isSafeInteger(message.deadline)||message.deadline<=Date.now()*1000)return {status:'failed'};
        try{const result=await(await loadProvider()).request('/'+scope.accountId+'/mentions',{method:'POST',body:new URLSearchParams({comment_id:message.destination.commentId,media_id:message.destination.mediaId,message:message.body})});return typeof result?.id==='string'?{status:'accepted',messageId:result.id}:{status:'uncertain'};}
        catch(error){return {status:error.definiteRejection?'failed':'uncertain'};}
      }
      if(message.provider!=='instagram'||message.accountId!==scope.accountId||message.destination?.channel!=='message'||
        !/^\d{1,40}$/.test(message.destination.recipientId||'')||typeof message.body!=='string'||message.body.length>2000)
        return {status:'failed'};
      if(message.deadline!=null&&(!Number.isSafeInteger(message.deadline)||message.deadline<=Date.now()*1000))
        return {status:'failed'};
      try {
        const messageId=await (await loadProvider()).sendText(message.destination.recipientId,message.body);
        return {status:'accepted',messageId};
      } catch(error) {
        if(error.definiteRejection)return {status:'retry',retryAfter:error.retryAfter};
        if(['provider_rejected','token_invalid','token_missing'].includes(error.code))return {status:'failed'};
        return {status:'uncertain'};
      }
    },
  };
}

export function socialInstagramProvider({authorization,appId,accountId,pageId,graphVersion,fetcher=fetch}) {
  return async()=>{
    const current=await authorization.connection();
    if(current.provider!=='instagram'||current.accountId!==accountId||current.mode==='disabled'||
      current.checks?.authorized!==true||current.checks?.subscribed!==true||current.checks?.appId!==appId)
      throw Object.assign(Error('Instagram authorization is not ready'),{definiteRejection:true,retryAfter:60});
    return new InstagramProvider({provider:'instagram-facebook',appId,metaAppId:appId,accountId,pageId,graphVersion,
      token:await authorization.accessToken({authMethod:'instagram-facebook',appId,generation:current.generation})},fetcher);
  };
}
