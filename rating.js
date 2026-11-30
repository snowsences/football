import {elapsed as gameElapsed} from './game-analysis.js?v=25';
// Only these aggregated fields leave the rating engine. No scores, events, or probabilities.
export const RATING_VERSION = 4;
const clamp = (v, lo=0, hi=1) => Math.max(lo, Math.min(hi, v));
const tenth = v => Math.round(clamp(v, 1, 10)*10)/10;

export function collectPlays(summary) {
  const drives=[...(summary.drives?.previous||[])];
  if(summary.drives?.current) drives.push(summary.drives.current);
  const seen=new Map();
  for(const d of drives) for(const p of d.plays||[]) if(p.id) seen.set(String(p.id),p);
  return [...seen.values()].sort((a,b)=>Number(a.sequenceNumber||0)-Number(b.sequenceNumber||0));
}
export function rateGame(summary) {
  const elapsed=p=>gameElapsed(p,summary);
  const plays=collectPlays(summary), complete=summary.header?.competitions?.[0]?.status?.type?.completed===true;
  const gamePlays=plays.filter(p=>elapsed(p)!==null);
  const lastElapsed=Math.max(0,...gamePlays.map(elapsed));
  // An incomplete or missing timeline is not enough evidence to invent a rating.
  if(gamePlays.length<20 || (!complete && lastElapsed<600)) return null;
  if(complete && lastElapsed<3300) return null;
  let competitive=0, lateClose=0, duration=0, lateDuration=0;
  let prevTime=0, prevMargin=0, previousDiff=0,lastLeader=0,lateReversals=0,lateTies=0,lateDecisive=0,deficits=[0,0],recovered=0;const college=!!summary.collegeFootball;
  for(const p of gamePlays){
    const time=elapsed(p); if(time===null||time<prevTime) continue;
    const dt=time-prevTime;
    const closeness=clamp(1-Math.max(0,prevMargin-3)/18);
    competitive+=closeness*dt; duration+=dt;
    const lateDt=Math.max(0,time-Math.max(prevTime,2700));
    lateClose+=closeness*lateDt; lateDuration+=lateDt;
    if(p.homeScore!=null&&p.awayScore!=null&&Number.isFinite(Number(p.homeScore))&&Number.isFinite(Number(p.awayScore))){const diff=Number(p.homeScore)-Number(p.awayScore),leader=Math.sign(diff),changed=diff!==previousDiff;deficits[0]=Math.max(deficits[0],-diff);deficits[1]=Math.max(deficits[1],diff);if(diff>=0)recovered=Math.max(recovered,deficits[0]);if(diff<=0)recovered=Math.max(recovered,deficits[1]);if(changed&&time>=2700){if(leader&&lastLeader&&leader!==lastLeader)lateReversals++;if(!leader&&previousDiff)lateTies++;if(time>=3300&&Math.abs(previousDiff)<=8&&Math.abs(diff)<=8&&leader!==Math.sign(previousDiff))lateDecisive++;}if(leader)lastLeader=leader;previousDiff=diff;prevMargin=Math.abs(diff);}
    prevTime=time;
  }
  const timeById=new Map(gamePlays.map(p=>[String(p.id),elapsed(p)]));
  const probabilities=(summary.winprobability||[]).filter(p=>p.homeWinPercentage!=null&&p.homeWinPercentage!=='').map(p=>({p:Number(p.homeWinPercentage),time:timeById.get(String(p.playId))})).filter(x=>Number.isFinite(x.p)&&x.p>=0&&x.p<=1&&x.time!==undefined).sort((a,b)=>a.time-b.time);
  let suspense=0, suspenseDuration=0, lateSuspense=0, lateSuspenseDuration=0, swings=0, prev=probabilities[0];
  for(const point of probabilities.slice(1)){
    const dt=point.time-prev.time;
    const tension=4*prev.p*(1-prev.p);
    suspense+=tension*dt; suspenseDuration+=dt;
    const lateDt=Math.max(0,point.time-Math.max(prev.time,2700)); lateSuspense+=tension*lateDt; lateSuspenseDuration+=lateDt;
    if(point.time<=lastElapsed) swings+=Math.max(0,Math.abs(point.p-prev.p)-0.04);
    prev=point;
  }
  const enoughProb=probabilities.length>=20 && suspenseDuration>=duration*.65;
  const closeness=duration?competitive/duration:0;
  const late=lateDuration?lateClose/lateDuration:closeness;
  const tension=enoughProb?suspense/Math.max(1,suspenseDuration):closeness;
  const lateTension=enoughProb&&lateSuspenseDuration?lateSuspense/lateSuspenseDuration:late;
  const volatility=enoughProb?clamp(swings/(Math.max(lastElapsed/3600,.25)*1.35)):closeness;
  // A sustained reversal must persist across multiple recorded plays, not just one spike.
  let comeback=0;
  for(const side of [1,-1]){
    const ps=probabilities.map(x=>side===1?x.p:1-x.p);
    let low=1;
    for(let i=0;i<ps.length-2;i++){low=Math.min(low,ps[i]);if(low<=.35)comeback=Math.max(comeback,Math.min(ps[i],ps[i+1],ps[i+2])-low);}
  }
  const overtime=gamePlays.some(p=>Number(p.period?.number)>4),closeFinish=prevMargin<=8,lateEvents=clamp((lateReversals+lateTies*.65+lateDecisive*.75)/3),recovery=Math.max(clamp(recovered/21),enoughProb?clamp(comeback/.65):0),otRounds=college?Math.max(0,...gamePlays.map(p=>Number(p.period?.number)||0))-4:0;
  const drama=tenth(1+9*clamp(.20*closeness+.15*tension+.22*lateTension+.13*volatility+.12*recovery+.10*lateEvents+.08*(closeFinish?1:0)+(overtime?.06:0)+(college?clamp(otRounds/4)*.04:0)));
  const snaps=gamePlays.filter(p=>Number(p.start?.down)>0 && !/timeout|end of|two.minute|kneel|spike/i.test(p.type?.text||'') && !p.isPenalty);
  if(snaps.length<12) return null;
  const explosive=snaps.filter(p=>Number(p.statYardage)>=20).length/snaps.length;
  const productive=snaps.filter(p=>Number(p.statYardage)>=8).length/snaps.length;
  const scoringDrives=(summary.drives?.previous||[]).filter(d=>/^(TD|FG)$|touchdown|field goal/i.test(d.result||''));
  const drives=(summary.drives?.previous||[]).filter(d=>(d.plays||[]).some(p=>Number(p.start?.down)>0));
  const scoringRate=drives.length?scoringDrives.length/drives.length:0;
  const description=p=>String(p.type?.text||'')+' '+String(p.text||'');
  const defensive=snaps.filter(p=>/\bsack(?:ed)?\b|intercept|forced fumble|fumble recovered|tackle for loss/i.test(description(p))).length;
  const stops=drives.filter(d=>/downs|safety|interception|fumble/i.test(String(d.result||''))).length;
  const special=gamePlays.filter(p=>/block(?:ed)? (?:punt|field goal|kick)|(?:punt|kickoff|kick) return/i.test(description(p))&&(/block/i.test(description(p))||Number(p.statYardage)>=30)).length;
  const defense=clamp((defensive+stops)/(Math.max(1,snaps.length)*.12));
  const specialTeams=clamp(special/Math.max(1,gamePlays.length)*35);
  const goalLineStops=snaps.filter(p=>Number(p.start?.yardsToEndzone)<=5&&p.start?.yardsToEndzone!=null&&/sack|intercept|fumble|turnover on downs|no gain/i.test(description(p))).length;
  const action=tenth(1+9*(.28*clamp(explosive/.10)+.20*clamp(productive/.36)+.17*clamp(scoringRate/.65)+.23*defense+.07*specialTeams+.05*clamp(goalLineStops/3)));
  const seasonType=Number(summary.header?.season?.type??summary.header?.seasonType?.type);
  const stage=seasonType===3?1:0;
  const notes=(summary.header?.competitions?.[0]?.notes||[]).map(n=>n.headline||'').join(' ');
  const ids=(summary.header?.competitions?.[0]?.competitors||[]).map(t=>String(t.team?.id??t.id));
  const divisions=[['2','15','17','20'],['33','4','5','23'],['34','11','30','10'],['7','12','13','24'],['6','19','21','28'],['3','8','9','16'],['1','29','18','27'],['22','14','25','26']];
  const divisional=!summary.collegeFootball&&ids.length===2&&divisions.some(d=>ids.every(id=>d.includes(id)));
  const week=Number(summary.header?.week?.number)||0;
  const significance=summary.collegeFootball?(/national championship/i.test(notes)?10:/college football playoff|\bCFP\b/i.test(notes)?9:null):stage?(/super bowl/i.test(notes)?10:/conference/i.test(notes)?9:8):seasonType===2&&divisional?(week>=14?8:7):null;
  return {overall:tenth(.75*drama+.25*action),drama,action,significance,provisional:!complete,confidence:enoughProb?'full':'basic',version:RATING_VERSION};
}
