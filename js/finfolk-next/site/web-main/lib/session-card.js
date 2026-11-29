export const clip=(value,max)=>{const text=String(value??'').replace(/\s+/g,' ').trim();return text.length>max?text.slice(0,max-1)+'…':text;};
export const time=seconds=>Number.isFinite(seconds)?`${Math.floor(Math.round(seconds)/60)}:${String(Math.round(seconds)%60).padStart(2,'0')}`:'—';
export const depth=value=>Number.isFinite(value)?`${Number(value.toFixed(1))} m`:'—';
export function cardData(session){
 const dives=(session.dives||[]).slice(0,500).map((d,i)=>({...d,number:i+1,restSeconds:i===(session.dives||[]).length-1?null:d.restSeconds}));
 const deepest=[...dives].sort((a,b)=>(Number.isFinite(b.depthMetres)?b.depthMetres:-1)-(Number.isFinite(a.depthMetres)?a.depthMetres:-1)||a.number-b.number).slice(0,6);
 return {dives,deepest,remaining:Math.max(0,dives.length-6)};
}
