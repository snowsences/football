import {read,write} from './sports-core.js?v=3';
const KEY='sports-calibration-v1',MAX=1000;
const valid=r=>r&&Number.isFinite(r.overall)&&r.overall>=1&&r.overall<=10&&!r.provisional,leagueOf=k=>k.slice(0,k.lastIndexOf(':'));
export function addSamples(archive,entries){const a={...archive};for(const e of entries){if(!e||!valid(e.rating)||!e.version||!/^[-a-z0-9./_]+:\d+$/i.test(e.key))continue;a[e.key]={v:String(e.version),r:e.rating.overall,t:Number(e.time)||Date.now(),d:typeof e.date==='string'?e.date.slice(0,10):null}}const groups=new Map();for(const [k,r] of Object.entries(a)){if(!r||!Number.isFinite(r.r)||r.r<1||r.r>10)continue;const l=leagueOf(k);if(!groups.has(l))groups.set(l,[]);groups.get(l).push([k,r])}return Object.fromEntries([...groups.values()].flatMap(g=>g.sort((a,b)=>b[1].t-a[1].t).slice(0,MAX)))}
export function reference(archive,league,version){const rows=Object.entries(archive).filter(([k,r])=>leagueOf(k)===league&&r?.v===version&&Number.isFinite(r.r)).map(([,r])=>r);const values=rows.map(r=>r.r).sort((a,b)=>a-b),dates=rows.map(r=>r.d).filter(Boolean).sort();return {n:values.length,values,from:dates[0]||null,to:dates.at(-1)||null,median:values.length?values[Math.floor((values.length-1)/2)]:null}}
export function percentile(value,ref,min=100){if(!Number.isFinite(value)||ref.n<min)return null;const a=ref.values;return Math.round(100*(a.filter(v=>v<value).length+.5*a.filter(v=>v===value).length)/a.length)}
export function loadArchive(){return read(KEY,{})}
export function persistArchive(archive){return write(KEY,archive)}
let pending=[];
export function recordRating(league,id,version,rating,date){if(!valid(rating))return;pending.push({key:league+':'+id,version,rating,date,time:Date.now()});if(pending.length>=10)flushRatings()}
export function flushRatings(){if(!pending.length)return;const a=addSamples(loadArchive(),pending);if(persistArchive(a))pending=[]}
if(typeof document!=='undefined'){document.addEventListener('visibilitychange',()=>{if(document.hidden)flushRatings()});globalThis.addEventListener?.('pagehide',flushRatings)}
