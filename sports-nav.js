import {fetchJSON as sharedFetch,write as sharedWrite} from './sports-core.js?v=1';
// Men's World Cup visibility: January 1 of the qualifying year until one calendar
// month after the final. Keep this policy shared across every sport.
const knownFinals={2026:'2026-07-19'};
const key='sports-world-cup-finals-v1';
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export function monthAfter(date){const [y,m,d]=date.split('-').map(Number);const month=new Date(y,m,1);return iso(new Date(month.getFullYear(),month.getMonth(),Math.min(d,new Date(month.getFullYear(),month.getMonth()+1,0).getDate())))}
function isCupYear(y){return y>=2026&&(y-2026)%4===0}
function cachedFinals(){try{return {...JSON.parse(localStorage.getItem(key)||'{}'),...knownFinals}}catch{return {...knownFinals}}}
export function worldCupVisible(now=new Date(),finals=cachedFinals()){const y=now.getFullYear(),day=iso(now);if(isCupYear(y+1))return true;if(isCupYear(y))return !finals[y]||day<monthAfter(finals[y]);if(isCupYear(y-1)&&finals[y-1])return day<monthAfter(finals[y-1]);return false}
function update(){const visible=worldCupVisible();document.querySelectorAll('.sport-switch [data-world-cup]').forEach(a=>a.hidden=!visible);return visible}
let pending;
export async function refreshWorldCup(){const now=new Date(),y=now.getFullYear(),cup=isCupYear(y)?y:isCupYear(y-1)?y-1:null;const finals=cachedFinals();if(cup===null||finals[cup])return update();
 if(pending)return pending;
 pending=(async()=>{try{const url='https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard?dates='+cup+'0101-'+(cup+1)+'0131&limit=300';const data=await sharedFetch(url);const matches=(data.events||[]).filter(e=>{const c=e.competitions?.[0],st=c?.status?.type||e.status?.type;const text=[e.season?.slug,e.season?.name,e.season?.type?.name,e.season?.type?.slug,e.stage?.name,c?.stage?.name,...(c?.notes||[]).map(n=>n.headline||n.text||'')].filter(v=>typeof v==='string').join(' ');return st?.completed===true&&/^(?:\d{4}-)?\d{2}-\d{2}/.test(e.date||'')&&/(?:^|[\s-])final(?:$|[\s-])/i.test(text)&&!/semi[\s-]?final|quarter[\s-]?final|third.place|bronze|qualif/i.test(text)});if(matches.length===1){const date=matches[0].date.slice(0,10);if(/^\d{4}-\d{2}-\d{2}$/.test(date)){finals[cup]=date;try{localStorage.setItem(key,JSON.stringify(finals))}catch{}}}}catch{}finally{pending=null}return update()})();return pending}
if(typeof document!=='undefined'){update();refreshWorldCup();document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshWorldCup()});setInterval(refreshWorldCup,3600000)}
