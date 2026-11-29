import React from 'react';
import {cardData,clip,time,depth} from './session-card.js';
const ink='#142b37',yellow='#efff37';
const row={display:'flex',alignItems:'center'};
function Plot({dives,metric,label,format}){
 const values=dives.map(d=>d[metric]).filter(Number.isFinite),max=Math.max(0,...values),scale=Math.max(1,max);
 if(!values.length)return <div style={{display:'flex',height:153,alignItems:'center',fontSize:18}}>{label} · No values recorded</div>;
 const points=dives.flatMap((d,i)=>Number.isFinite(d[metric])?[<circle key={i} cx={22+(dives.length===1?0:i/(dives.length-1)*535)} cy={100-d[metric]/scale*78} r={dives.length>100?1.8:3.5} fill={ink}/>]:[]);
 return <div style={{display:'flex',flexDirection:'column',marginBottom:12}}><div style={{...row,justifyContent:'space-between',fontSize:17}}><span>{label}</span><span>0 – {format(max)}</span></div><svg width="580" height="120" viewBox="0 0 580 120"><path d="M22 15V100H557" fill="none" stroke={ink} opacity="0.3"/>{points}</svg></div>;
}
export function SessionCardImage({session,displayName='Diver'}){
 const data=session?cardData(session):null;
 return <div style={{display:'flex',flexDirection:'column',width:'100%',height:'100%',padding:36,background:yellow,color:ink,fontFamily:'sans-serif'}}>
 <div style={{...row,justifyContent:'space-between',fontSize:22,fontWeight:700}}><span>FinFolk</span><span>FREEDIVING LOGBOOK</span></div>
 {!session?<div style={{display:'flex',flexDirection:'column',marginTop:120}}><span style={{fontSize:64,fontWeight:700}}>Every dive has a story.</span><span style={{fontSize:26,marginTop:24}}>Record your sessions with FinFolk.</span></div>:<div style={{display:'flex',flexDirection:'column',flex:1}}>
 <div style={{display:'flex',fontSize:40,fontWeight:700,marginTop:16}}>{clip(session.locationName,48)}</div>
 <div style={{display:'flex',fontSize:19,marginTop:6}}>{clip(displayName,32)} · {session.date} · {data.dives.length} dives · {Number.isFinite(session.durationMinutes)?session.durationMinutes+' min':'Duration —'} · Max {depth(session.maxDepthMetres)}</div>
 <div style={{display:'flex',gap:32,marginTop:22}}><div style={{display:'flex',flexDirection:'column',width:580}}>{data.dives.length?<div style={{display:'flex',flexDirection:'column'}}><Plot dives={data.dives} metric="depthMetres" label="MAXIMUM DEPTH · METRES" format={depth}/><Plot dives={data.dives} metric="durationSeconds" label="DIVE TIME · MIN:SEC" format={time}/><span style={{fontSize:15}}>Dive number 1 – {data.dives.length} · Recorded splits</span></div>:<span style={{fontSize:28,marginTop:60}}>No dive splits recorded</span>}</div>
 <div style={{display:'flex',flexDirection:'column',width:440}}><span style={{fontSize:18,fontWeight:700,marginBottom:12}}>DEEPEST DIVES</span><div style={{...row,fontSize:15,borderBottom:'1px solid '+ink,paddingBottom:8}}>{['Dive','Depth','Time','Rest after'].map(t=><span key={t} style={{width:110}}>{t}</span>)}</div>{data.deepest.map(d=><div key={d.number} style={{...row,fontSize:21,padding:'10px 0',borderBottom:'1px solid #142b3730'}}>{['#'+d.number,depth(d.depthMetres),time(d.durationSeconds),time(d.restSeconds)].map((t,i)=><span key={i} style={{width:110}}>{t}</span>)}</div>)}{data.remaining>0&&<span style={{fontSize:16,marginTop:10}}>+ {data.remaining} more dives in the full log</span>}</div></div>
 <div style={{display:'flex',marginTop:'auto',fontSize:19,paddingTop:16,borderTop:'1px solid '+ink}}>{clip(session.notes,150)||'View the full session on FinFolk.'}</div></div>}
 </div>;
}
