import Logbook from './screen.jsx';
import {publicSessionCard} from '../../../lib/public-session-card.js';
import {clip} from '../../../lib/session-card.js';
export async function generateMetadata({searchParams}){
 const {session:id}=await searchParams;
 const base={title:'Sessions',robots:{index:false,follow:false}};
 if(!id)return base;
 let data;try{data=await publicSessionCard(id);}catch{return base;}
 if(!data)return base;
 const {session,displayName}=data,title=clip(session.locationName,80)+' · '+session.date;
 const description=clip(session.notes,160)||`${displayName}’s freediving session on FinFolk.`;
 const url='https://finfolk.com.au/logbook?session='+encodeURIComponent(id);
 const images=[{url:'https://finfolk.com.au/og/logbook?session='+encodeURIComponent(id),width:1200,height:630,alt:'Dive depth and time splits · '+title}];
 return {...base,title,description,alternates:{canonical:url},openGraph:{title,description,url,type:'website',images},twitter:{card:'summary_large_image',title,description,images:images.map(i=>i.url)}};
}
export default async function Page({searchParams}){const query=await searchParams;return <Logbook values={{section:['plans','history','statistics'].includes(query.section)?query.section:'overview',site:typeof query.site==='string'?query.site:'',mode:['current','upcoming'].includes(query.mode)?query.mode:'',create:typeof query.new==='string'?query.new:'',session:typeof query.session==='string'?query.session:'',profile:typeof query.profile==='string'?query.profile:''}}/>;}
