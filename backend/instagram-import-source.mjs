// Provider reads only. Native transactions must independently fence the linked
// member, connection generation and rollout before storing an import.
const numeric=value=>typeof value==='string'&&/^\d{1,40}$/.test(value);
const denied=code=>Object.assign(Error('Instagram import could not be verified.'),{code});
export function isInstagramImportComment(text){
 return typeof text==='string'&&text.length<=2000&&!/[\r\n]/.test(text)&&/^(?:\/import\s+@finfolk\.com\.au|@finfolk\.com\.au\s+\/import)\s*[.!]?$/i.test(text.trim());
}
export function instagramImportNotifications(body,accountId){
 if(!numeric(accountId)||body?.object!=='instagram')return [];
 const found=new Map();
 for(const entry of body.entry||[]){
  if(String(entry.id)!==accountId)continue;
  for(const change of entry.changes||[]){
   if(!['mentions','comments'].includes(change.field))continue;
   const commentId=String(change.value?.comment_id||change.value?.id||'');
   const mediaId=String(change.value?.media_id||change.value?.media?.id||'');
   if(numeric(commentId)&&numeric(mediaId))found.set(commentId,{commentId,mediaId});
  }
 }
 return [...found.values()];
}
export async function readInstagramImportSource({target,provider,accountId,now=Date.now(),activeSince,replyWindowSeconds=86400}){
 if(!numeric(accountId)||!numeric(target?.commentId)||!numeric(target?.mediaId)||!provider?.request||!Number.isFinite(activeSince)||!Number.isInteger(replyWindowSeconds)||replyWindowSeconds<1||replyWindowSeconds>172800)throw denied('invalid_import_configuration');
 // Mentioned-comment retrieval is required for posts outside FinFolk's account.
 // Never trust author, text, timestamp or ownership supplied in a notification.
 const result=await provider.request('/'+accountId+'?fields=mentioned_comment.comment_id('+target.commentId+'){id,text,timestamp,from{id,username},media{id,username,owner{id,username},permalink,media_type,timestamp,caption}}');
 const comment=result?.mentioned_comment,media=comment?.media;
 if(String(comment?.id)!==target.commentId||String(media?.id)!==target.mediaId)throw denied('import_source_mismatch');
 if(!isInstagramImportComment(comment.text))return null;
 const sentAt=Date.parse(comment.timestamp),postedAt=Date.parse(media.timestamp);
 if(!Number.isFinite(sentAt)||sentAt<activeSince||sentAt>now+300000||sentAt+replyWindowSeconds*1000<=now)throw denied('import_comment_expired');
 const authorId=String(comment.from?.id||''),ownerId=String(media.owner?.id||'');
 // Meta deliberately omits owner IDs for another account's media. This is
 // an identity-binding gap, not evidence of missing comment permissions.
 const authorUsername=String(comment.from?.username||'').toLowerCase(),ownerUsername=String(media.username||'').toLowerCase();
 if(!numeric(authorId))throw denied('import_author_unavailable');
 if(numeric(ownerId)){if(authorId!==ownerId)throw denied('import_not_post_owner');}
 else if(!/^[a-z0-9._]{1,30}$/.test(authorUsername)||ownerUsername!==authorUsername)throw denied('import_owner_identity_unavailable');
 let url;try{url=new URL(media.permalink);}catch{throw denied('import_permalink_invalid');}
 if(url.protocol!=='https:'||!['instagram.com','www.instagram.com'].includes(url.hostname)||url.username||url.password||url.port||!/^\/(?:p|reel)\/[A-Za-z0-9_-]+\/?$/.test(url.pathname))throw denied('import_permalink_invalid');
 url.hostname='www.instagram.com';url.search='';url.hash='';
 if(!url.pathname.endsWith('/'))url.pathname+='/';
 return {commentId:target.commentId,mediaId:target.mediaId,commentAuthorId:authorId,mediaOwnerId:numeric(ownerId)?ownerId:null,commentAuthorUsername:authorUsername,mediaOwnerUsername:ownerUsername,
  identityNamespace:'instagram-graph:'+accountId,url:url.href,kind:media.media_type==='VIDEO'?'reel':'post',
  postedAt:Number.isFinite(postedAt)?postedAt:null,notes:typeof media.caption==='string'?media.caption.slice(0,10000):'',sentAt,deadline:sentAt+replyWindowSeconds*1000};
}

// Connection comes from a trusted native preflight, never from browser input.
// A stored handle locates candidates; only fresh provider evidence authorizes one.
export async function verifyInstagramImportIdentity({source,connection,provider,now=Date.now()}){
 if(!source||!connection||connection.status!=='active'||!connection.userId||!connection.id||!connection.identityVersion||!numeric(connection.senderId)||!connection.namespace||!Number.isInteger(connection.generation)||!Number.isInteger(connection.inboxGeneration)||!provider?.profile)throw denied('import_connection_required');
 const profile=await provider.profile(connection.senderId);
 const handle=String(profile?.handle||'').toLowerCase();
 if(profile?.follows!==true||!handle||handle!==source.commentAuthorUsername||handle!==source.mediaOwnerUsername)throw denied('import_identity_unverified');
 return {userId:connection.userId,connectionId:connection.id,identityVersion:connection.identityVersion,
  connectionGeneration:connection.generation,inboxGeneration:connection.inboxGeneration,
  dmNamespace:connection.namespace,dmSenderId:connection.senderId,commentNamespace:source.identityNamespace,
  commenterId:source.commentAuthorId,handle,checkedAt:now};
}
