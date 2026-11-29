import {loadPublicPage} from './public-page.js';
// Never read the member session operation or forward cookies to a share crawler.
export async function publicSessionCard(id){
 if(typeof id!=='string'||! /^[a-f0-9-]{36}$/.test(id))return null;
 const {session}=await loadPublicPage('public-session-card',{id});
 if(!session||session.visibility!=='public')return null;
 const {profile}=await loadPublicPage('public-session-card-author',{target:session.ownerId});
 return {session,displayName:profile?.displayName||'Diver'};
}
