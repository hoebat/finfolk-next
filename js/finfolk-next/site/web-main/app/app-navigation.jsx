'use client';
import Link from 'next/link';
import './account-widget.css';
import './mobile-navigation.css';
import {fanPosition} from './fan-position.js';
import {requestSignIn} from '../lib/sign-in-request.js';
import {accountPresentation,requestedPresentationActor} from '../lib/account-presentation.js';
import BuddyBadge from './buddy-badge.jsx';
import ThemeSettings from './(atlas)/account/theme-settings.jsx';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {usePathname} from 'next/navigation';
import {useSession} from '../lib/use-session.js';
import {usePageModel} from '../lib/use-page-model.js';
import {Portrait} from './(community)/profile/components.jsx';
import {useFeatureFlags} from './feature-flags.jsx';
import {paths} from './(community)/navigation-icons.js';
export const primarySections=[['explore','Explore','/map'],['community','Community','/community'],['buddies','Buddies','/buddies'],['events','Events','/events'],['sessions','Sessions','/logbook']];
export function sectionForPath(path){if(/^\/buddies(?:\/|$)/.test(path))return 'buddies';if(/^\/account(?:\/checkin)?\/?$/.test(path))return 'sessions';if(/^\/(map|discover)(\/|$)/.test(path))return 'explore';if(/^\/events(\/|$)/.test(path))return 'events';if(/^\/(practice|logbook|reports)(\/|$)/.test(path))return 'sessions';if(/^\/(you|profile|account)(\/|$)/.test(path))return 'you';if(/^\/(u|community|people|members|directory|shop|pages)(\/|$)/.test(path))return 'community';return null;}
const icons={explore:'discover',community:'people',buddies:'chat',events:'events',sessions:'logbook',pages:'pages',you:'me'};
const utilityPaths={settings:['M4 7h16M4 17h16M8 4v6M16 14v6'],logout:['M9 4H4v16h5M13 8l4 4-4 4M8 12h12'],appearance:['M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-3.7 1.5 1.5 0 0 1 .7-2.8H18a3 3 0 0 0 3-3c0-4.7-4-8.5-9-8.5Z','M7 10h.01M10 7h.01M15 7h.01'],back:['m14 7-5 5 5 5']};
export function NavigationIcon({name}){return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{(utilityPaths[name]||paths[icons[name]||name]||paths.more).map(d=><path key={d} d={d}/>)}</svg>;}
export function PrimaryNavigation({className='',session,onNavigate,fanOut=false}){const path=usePathname(),{flags}=useFeatureFlags();const visible=primarySections.filter(([key])=>(key!=='events'||flags.events)&&(key!=='buddies'||flags.buddies&&session?.status==='ready'&&session.user)&&(key!=='sessions'||session?.status==='ready'&&session.user));return <nav style={{'--nav-count':visible.length}} className={className+' ff-primary-nav'} aria-label="Main navigation">{visible.map(([key,label,href],index)=>{const style=fanOut?fanPosition(index,visible.length):undefined;return <Link prefetch={false} key={key} style={style} className="ff-nav-item" href={href} onClick={onNavigate} aria-current={sectionForPath(path)===key?'page':undefined}><NavigationIcon name={key}/><span className="ff-fan-caption">{label}</span>{key==='buddies'&&<BuddyBadge key={session.user.uid} session={session}/>}</Link>;})}</nav>;}
function useAccountIdentity(session){
 const {record}=usePageModel(session,'account-identity','me'),available=record?.data?.profile,fresh=record?.cached?null:available;
 const cached=useSyncExternalStore(accountPresentation.subscribe,accountPresentation.getSnapshot,accountPresentation.getServerSnapshot),restoring=session.status==='loading',requested=requestedPresentationActor();
 const saved=cached&&(!session.user||cached.actor===session.user.uid)&&(!requested||requested===cached.actor)?cached:null;
 useEffect(()=>{if(session.status!=='ready')return;if([401,403,404,410].includes(record?.error?.status)){accountPresentation.clear(session.user?.uid);return;}if(!session.user)accountPresentation.clear();else if(fresh)accountPresentation.save(session.user.uid,fresh);else{const previous=accountPresentation.getSnapshot();if(previous&&previous.actor!==session.user.uid)accountPresentation.clear(previous.actor);}},[session.status,session.user?.uid,fresh,record?.error?.status]);
 const showIdentity=session.status==='ready'&&!!session.user||restoring&&!!saved;
 return {member:showIdentity?((record?.cached&&saved?saved:available)||saved):null,identityId:session.user?.uid||saved?.actor,showIdentity,restoring};
}
function contextDestinations(path,flags,session){
 const section=sectionForPath(path),groups={explore:[['Map','/map','map'],['Discover','/discover','explore']],community:[['Overview','/community','community'],['People','/people','people'],['Pages','/directory','pages'],...(flags.shop?[['FinFolk Coop','/shop','pages']]:[])],sessions:session.user?[['Sessions','/logbook','sessions'],['History','/logbook?section=history','logbook'],['Statistics','/logbook?section=statistics','logbook']]:[]};
 return {section,links:groups[section]||[]};
}
function ContextNavigation({session,onNavigate}){const path=usePathname(),{flags}=useFeatureFlags(),{section,links}=contextDestinations(path,flags,session);return links.length?<section className="ff-context-section"><p className="ff-menu-eyebrow">{section==='sessions'?'Sessions':section==='community'?'Community':'Explore'}</p><div className="ff-menu-actions">{links.map(([label,href])=><Link prefetch={false} key={href} href={href} onClick={onNavigate}>{label}<span aria-hidden="true">↗</span></Link>)}</div></section>:null;}
function FanActions({actions,kind}){return <div className="ff-action-fan" role="group" aria-label={kind==='account'?'Account actions':'Page actions'}>{actions.map((action,index)=>{const props={className:'ff-fan-action',style:fanPosition(index,actions.length,kind),onClick:action.onClick},content=<><NavigationIcon name={action.icon}/><span className="ff-fan-caption">{action.label}</span></>;return action.href?<Link prefetch={false} key={action.href||action.icon} {...props} href={action.href}>{content}</Link>:<button key={action.href||action.icon} type="button" {...props} disabled={action.disabled}>{content}</button>;})}</div>;}
function FanBack({onClick,label='Back to page options'}){return <button type="button" className="ff-fan-back" aria-label={label} onClick={onClick}><NavigationIcon name="back"/></button>;}
export function UtilityMenu({session,accountLabel,menuPlacement='above',idPrefix='local-menu'}){
 const signedIn=session.status==='ready'&&!!session.user,{member,identityId,showIdentity,restoring}=useAccountIdentity(session),floating=idPrefix==='mobile-menu';
 const path=usePathname(),[pane,setPane]=useState(null),[interactive,setInteractive]=useState(false);
 const host=useRef(null),toggle=useRef(null),opener=useRef(null),open=pane!==null;
 const {record:adminRecord}=usePageModel(session,'account','status');
 const adminAction=signedIn&&adminRecord?.data?.admin?[{label:'Superadmin',icon:'pages',href:'/admin/businesses',onClick:()=>setPane(null)}]:[];
 const contextOpen=['context','page','themes'].includes(pane),{flags}=useFeatureFlags(),{links:pageLinks}=contextDestinations(path,flags,session);
 const close=()=>setPane(null),activate=(name,event)=>{opener.current=floating?toggle.current:event.currentTarget;setPane(current=>(current===name||name==='context'&&['page','themes'].includes(current))?null:name);};
 useEffect(()=>{setPane(null);setInteractive(true);},[path]);
 useEffect(()=>{
  if(!open)return;
  const panel=host.current.querySelector('.ff-menu-panel'),items=()=>pane==='themes'&&!panel.querySelector('input:checked,.ff-menu-theme-feedback:not(.ff-visually-hidden)')?[]:[...panel.querySelectorAll('a,button:not(:disabled):not(.ff-panel-close),input:checked')].filter(item=>item.getClientRects().length);
  const focus=()=>items()[0]?.focus(),observer=new MutationObserver(()=>{if(items().length){focus();observer.disconnect();}});
  if(items().length)focus();else observer.observe(panel,{childList:true,subtree:true});
  const dismiss=event=>{if(!host.current?.contains(event.target))setPane(null);};
  const key=event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setPane(null);(opener.current||toggle.current)?.focus();}else if((floating||!event.target.matches('input[type=radio]'))&&['ArrowUp','ArrowDown'].includes(event.key)){const radio=event.target.matches('input[type=radio]'),links=radio?[...panel.querySelectorAll('input[type=radio]')]:items(),index=links.indexOf(document.activeElement);if(index>=0){event.preventDefault();const next=links[(index+(event.key===(floating&&pane!=='primary'?'ArrowUp':'ArrowDown')?1:-1)+links.length)%links.length];next?.focus();if(radio)next?.click();}}};
  document.addEventListener('keydown',key,true);document.addEventListener('pointerdown',dismiss);document.addEventListener('focusin',dismiss);
  return()=>{observer.disconnect();document.removeEventListener('keydown',key,true);document.removeEventListener('pointerdown',dismiss);document.removeEventListener('focusin',dismiss);};
 },[pane]);
 const portrait=member?<Portrait member={{...member,id:identityId,displayName:member.displayName||'Account'}}/>:<NavigationIcon name="you"/>;
 const panelId=idPrefix+'-panel',title=pane==='primary'?'Navigation':pane==='themes'?'Appearance':pane==='page'?'On this page':'Page options';
 const directSignIn=!signedIn&&!restoring,AccountTrigger=restoring?'button':Link;
 const accountControls=(<div className="ff-account-widget" aria-busy={restoring||undefined}>
   <AccountTrigger prefetch={restoring?undefined:false} type={restoring?"button":undefined} href={restoring?undefined:directSignIn?"/account":"/account/settings"} data-signin-direct={directSignIn?true:undefined} className={'ff-account-profile ff-avatar-toggle'+(signedIn?' ff-account-mobile-link':' ff-signin')} disabled={restoring?true:undefined} aria-label={directSignIn?'Sign in':restoring?'Loading account…':'Account'} aria-current={signedIn&&path.startsWith('/account/settings')?'page':undefined} aria-haspopup={directSignIn?'dialog':undefined} onClick={directSignIn?event=>{event.preventDefault();requestSignIn('/account',event.currentTarget);close();}:close} onContextMenu={directSignIn?undefined:event=>{event.preventDefault();activate('context',event);}}>
    {portrait}{floating&&<span className="ff-branch-caption">{directSignIn?'Sign in':'Account'}</span>}<span className="ff-account-copy"><strong>{directSignIn?'Sign in':accountLabel||member?.displayName||(restoring?'Loading account…':signedIn?'Your account':'Sign in')}</strong></span>
   </AccountTrigger>
   <button type="button" className="ff-context-toggle" disabled={!interactive} aria-label={contextOpen?'Close page options':'Open page options'} aria-expanded={contextOpen} aria-controls={panelId} onClick={event=>activate('context',event)}><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>{floating&&<span className="ff-branch-caption">Page options</span>}</button>
  </div>);
 return <div className={'ff-utility-menu ff-navigation-controls'+(floating?' ff-floating-controls':'')+(!showIdentity?' ff-guest-account':'')+(restoring?' ff-account-restoring':'')} data-pane={pane||'closed'} ref={host}>
  {!floating&&accountControls}
  {floating&&<button ref={toggle} type="button" id={idPrefix+'-toggle'} className="ff-menu-toggle ff-primary-fab" disabled={!interactive} aria-label={open?'Close menu':'Open menu'} aria-expanded={open} aria-controls={panelId} onClick={event=>{opener.current=event.currentTarget;setPane(current=>current?null:'primary');}}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d={open?'m6 6 12 12M18 6 6 18':'M4 6h16M4 12h16M4 18h16'}/></svg></button>}
  <nav id={panelId} className={'ff-menu-panel ff-layered-menu ff-pane-'+(pane||'closed')} data-placement={menuPlacement} data-fan={floating&&open?'true':undefined} data-fan-origin={pane==='primary'?'primary':'context'} aria-label={title} hidden={!open}>
   <div className="ff-menu-heading"><span className="ff-menu-eyebrow">{title}</span><button type="button" className="ff-panel-close" aria-label="Close navigation panel" onClick={()=>{close();opener.current?.focus();}}>×</button></div>
   {floating&&<div className="ff-stack-items" hidden={pane!=='primary'}><PrimaryNavigation className="ff-mobile-destinations ff-fan-destinations" session={session} onNavigate={close} fanOut/>{accountControls}</div>}
   {pane==='context'&&(floating?<FanActions kind="context" actions={[...adminAction,...(pageLinks.length?[{label:'This page',icon:'pages',onClick:()=>setPane('page')}]:[]),{label:'Appearance',icon:'appearance',onClick:()=>setPane('themes')}]}/>:<><ContextNavigation session={session} onNavigate={close}/>{adminAction.length>0&&<div className="ff-menu-actions"><Link prefetch={false} href="/admin/businesses" onClick={close}>Superadmin</Link></div>}<ThemeSettings compact/></>)}
   {floating&&pane==='page'&&<><FanActions kind="context" actions={pageLinks.map(([label,href,icon])=>({label,href,icon,onClick:close}))}/><FanBack onClick={()=>setPane('context')}/></>}
   {floating&&pane==='themes'&&<><ThemeSettings compact fanOut/><FanBack onClick={()=>setPane('context')}/></>}
   {floating&&pane==='context'&&<FanBack label="Back to main menu" onClick={()=>setPane('primary')}/>}

  </nav>
 </div>;
}
export function MobileNavigation(){const session=useSession();return <div className="ff-mobile-navigation"><UtilityMenu session={session} idPrefix="mobile-menu"/></div>;}

export function DesktopNavigation(){
 const session=useSession(),path=usePathname(),hidden=path==='/'||path.startsWith('/account')&&session.status==='ready'&&(!session.user||session.user.recovery);
 return <aside className="sidebar app-rail profile-rail ff-desktop-navigation" hidden={hidden} aria-label="FinFolk navigation"><Link prefetch={false} className="brand profile-home" href="/" aria-label="FinFolk home"><span className="navigation-logo" aria-hidden="true"/></Link><PrimaryNavigation className="primary-nav profile-nav" session={session}/><UtilityMenu session={session} idPrefix="desktop-menu"/></aside>;
}
