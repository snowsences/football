import {completedSeason} from './reveal-policy.js?v=23';
export const DEFAULT_FAVORITES=['13','12'];
export const CLUBS=[
 ['29','Diamondbacks'],['11','Athletics'],['15','Braves'],['1','Orioles'],['2','Red Sox'],['16','Cubs'],['4','White Sox'],['17','Reds'],['5','Guardians'],['27','Rockies'],['6','Tigers'],['18','Astros'],['7','Royals'],['3','Angels'],['19','Dodgers'],['28','Marlins'],['8','Brewers'],['9','Twins'],['21','Mets'],['10','Yankees'],['22','Phillies'],['23','Pirates'],['25','Padres'],['26','Giants'],['12','Mariners'],['24','Cardinals'],['30','Rays'],['13','Rangers'],['14','Blue Jays'],['20','Nationals']
];
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dayFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
export function gameDay(date=new Date()){
 const d=new Date(date);if(!Number.isFinite(+d))return '';
 const p=Object.fromEntries(dayFormatter.formatToParts(d).map(({type,value})=>[type,value]));return [p.year,p.month,p.day].join('-');
}
export function shiftDay(day,n){
 const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);
}
export function validDay(day){return typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day;}
export function team(t){
 const id=String(t?.id??'');if(!/^\d+$/.test(id))return null;
 const abbr=String(t.abbreviation||'');
 const logo=[t.logo,...(Array.isArray(t.logos)?t.logos.map(l=>l.href):[])].find(url=>typeof url==='string'&&/^https:\/\/a\.espncdn\.com\/i\/teamlogos\/mlb\//.test(url));
 return {id,name:t.shortDisplayName||t.name||t.displayName||CLUBS.find(c=>c[0]===id)?.[1]||abbr,abbr,logo};
}
const display=x=>typeof x==='object'&&x!==null?x.displayValue??x.value:x;
export function readGame(event){
 const c=event?.competitions?.[0],id=String(event?.id??c?.id??''),date=c?.date||event?.date,day=gameDay(date||'invalid');
 if(!c||!day||!/^\d+$/.test(id))return null;
 const teams=(c.competitors||[]).map(t=>{
  const club=team(t.team);if(!club)return null;
  const record=[...(t.records||[]),...(Array.isArray(t.record)?t.record:[])].find(r=>r.type==='total');
  return {...club,side:t.homeAway,score:display(t.score),hits:t.hits,errors:t.errors,record:record?.summary??record?.displayValue,innings:(t.linescores||[]).map(display)};
 }).filter(Boolean).sort((a,b)=>Number(a.side==='home')-Number(b.side==='home'));
 if(teams.length!==2||teams[0].side!=='away'||teams[1].side!=='home')return null;
 const status=c.status?.type||event.status?.type||{};
 const state=status.completed&&status.state==='post'&&!/cancel|postpon|suspend/i.test(status.name||'')?'final':status.state==='in'?'live':/cancel|postpon|suspend|delay/i.test(status.name||'')?'unavailable':'upcoming';
 return {id,date,day,teams,state,season:Number(event.season?.year??day.slice(0,4)),stage:Number(event.seasonType?.type??event.season?.type??0),detail:status.shortDetail||status.description||''};
}
export function revealAllowed(game,prefs,activeYear=Number(gameDay().slice(0,4)),activeComplete=false){
 if(game.state!=='final'&&game.state!=='live')return false;
 const cutoff=prefs.cutoffs?.[game.season];
 return !!((game.state==='final'&&completedSeason(game.season,activeYear,activeComplete))||prefs.revealed?.[game.id]||prefs.watched?.[game.id]||(game.stage!==1&&validDay(cutoff)&&game.day<=cutoff));
}
export function advanceCutoff(previous,next,year,today){
 return validDay(next)&&next.startsWith(year+'-')&&next<=today&&(!validDay(previous)||next>=previous)?next:previous;
}
const clamp=x=>Math.max(0,Math.min(1,x));
export const MLB_RATING_VERSION=2;
export function rateBaseballDetails(summary){
 const all=(summary.plays||[]).filter(p=>p.id!=null).sort((a,b)=>(Number(a.sequenceNumber)||0)-(Number(b.sequenceNumber)||0)),plays=new Map(all.map((p,i)=>[String(p.id),{p,i}]));
 const points=(summary.winprobability||[]).flatMap(p=>{const v=plays.get(String(p.playId)),n=p.homeWinPercentage==null||p.homeWinPercentage===''?NaN:Number(p.homeWinPercentage),inning=Number(v?.p.period?.number);return v&&n>=0&&n<=1&&inning>0?[{p:n,inning,i:v.i}]:[]}).sort((a,b)=>a.i-b.i);
 if(points.length<15||points.at(-1).inning<5)return null;
 let tension=0,weight=0,swings=0,lateSwings=0,low=1,high=0,recovery=0;
 for(let i=1;i<points.length;i++){const prev=points[i-1],next=points[i],w=next.inning>=7?2.5:1,delta=Math.abs(next.p-prev.p);tension+=w*(4*prev.p*(1-prev.p))**2;weight+=w;swings+=Math.max(0,delta-.06);if(next.inning>=7)lateSwings+=Math.max(0,delta-.06);low=Math.min(low,prev.p);high=Math.max(high,prev.p);recovery=Math.max(recovery,low<=.25?next.p-low:0,high>=.75?high-next.p:0)}
 const c=summary.header?.competitions?.[0],final=c?.status?.type?.completed===true,extra=points.at(-1).inning>9,desc=p=>String(p.type?.text||'')+' '+String(p.text||''),last=all.at(-1),walkoff=final&&/walk.off/i.test(desc(last||{})),scoring=all.filter(p=>p.scoringPlay===true),hits=all.filter(p=>/\b(single|double|triple|home run|homered)\b/i.test(p.type?.text||'')),strikeouts=all.filter(p=>/strikeout|struck out/i.test(p.type?.text||'')),pressure=all.filter(p=>{const s=p.start||p.situation||{};return !!(s.onSecond||s.onThird||s.runnerOnSecond||s.runnerOnThird)});
 const competitors=c?.competitors||[],hitTotals=competitors.map(t=>t.hits==null?null:Number(t.hits)),noHit=final&&points.at(-1).inning>=9&&hitTotals.some(x=>x===0);
 const drama=1+9*clamp(.50*tension/weight+.19*clamp(swings/2.1)+.16*clamp(lateSwings/1.2)+.15*clamp(recovery/.8)+(extra?.05:0)+(walkoff?.08:0)+(noHit?.10:0));
 const action=1+9*clamp(.32*clamp(scoring.length/10)+.25*clamp(hits.length/20)+.23*clamp(strikeouts.length/20)+.20*clamp(pressure.length/25)+(noHit?.15:0));
 const notes=(c?.notes||[]).map(n=>n.headline||'').join(' '),significance=/world series/i.test(notes)?10:/championship series/i.test(notes)?9:/division series|wild card/i.test(notes)?8:null,round=n=>Math.round(n*10)/10;
 return {overall:round(.75*drama+.25*action),drama:round(drama),action:round(action),significance,version:MLB_RATING_VERSION,confidence:all.length>=35?'full':'basic'};
}
export function rateBaseball(summary){return rateBaseballDetails(summary)?.overall??null}
export async function eachLimit(items,limit,fn,signal){
 let i=0;
 await Promise.all(Array.from({length:Math.min(items.length,limit)},async()=>{
  while(!signal?.aborted&&i<items.length)await fn(items[i++]);
 }));
}
