import {ImageResponse} from 'next/og';
import {publicSessionCard} from '../../../lib/public-session-card.js';
import {SessionCardImage} from '../../../lib/session-card-image.jsx';
export const dynamic='force-dynamic';
export async function GET(request){
 try{
  const data=await publicSessionCard(new URL(request.url).searchParams.get('session'));
  return new ImageResponse(<SessionCardImage {...data}/>,{width:1200,height:630,headers:{'Cache-Control':'no-store'}});
 }catch{
  return new Response('Session image temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'30'}});
 }
}
