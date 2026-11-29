'use client';
import {useFeatureFlags} from './feature-flags.jsx';
import {useSession} from '../lib/use-session.js';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import './community-navigation.css';
export default function CommunityNavigation(){
 const {flags}=useFeatureFlags(),session=useSession(),member=session.status==='ready'&&!!session.user,path=usePathname();
 const section=path==='/community'?'overview':path.startsWith('/profile/edit')?'profile':path==='/profile'?'profile':/^\/(people|members|u)(\/|$)/.test(path)?'overview':/^\/(pages|directory)(\/|$)/.test(path)?'directory':path.startsWith('/shop')?'shop':null;
 if(!section)return null;
 const links=[['overview','Overview','/community'],['directory','Pages','/directory'],...(member?[['profile','My Profile','/profile']]:[]),...(flags.shop?[['shop','FinFolk Coop','/shop']]:[])];
 return <nav className="community-sections" aria-label="Community sections">{links.map(([key,label,url])=><Link key={key} prefetch={false} href={url} aria-current={section===key?'page':undefined}>{label}</Link>)}</nav>;
}
