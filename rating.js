import {elapsed as gameElapsed} from './game-analysis.js?v=25';
// Only these aggregated fields leave the rating engine. No scores, events, or probabilities.
export const RATING_VERSION = 6;
const clamp = (v, lo=0, hi=1) => Math.max(lo, Math.min(hi, v));
const tenth = v => Math.round(clamp(v, 1, 10)*10)/10;


// NFL watchability uses independent paths: sustained tension, unusual drama,
// and exceptional performance. Thresholds are initial NFL-specific heuristics,
// not historical percentiles. The college model is intentionally unchanged.
const nflClose=margin=>margin<=3?1:margin<=8?1-(margin-3)*.04:margin<=14?.8-(margin-8)*.1:clamp(.2-(margin-14)*.025);
const ramp=(v,lo,hi)=>clamp((v-lo)/(hi-lo));
function nflWatchability(summary, m) {
  const {closeness,late,tension,lateTension,lateDuration,volatility,recovery,lateEvents,overtime,complete,lastElapsed,snaps,gamePlays,drives,explosive,productive,scoringRate,goalLineStops,description,home,away,enoughProb}=m;
  const total=home+away, high=Math.max(home,away), fraction=clamp(lastElapsed/3600);
  const sacks=snaps.filter(p=>/\bsack(?:ed)?\b/i.test(description(p))).length;
  const otherImpact=snaps.filter(p=>!/\bsack(?:ed)?\b/i.test(description(p))&&/intercept(?:ed|ion)?|forced fumble|tackle for loss|tackled for (?:a )?loss/i.test(description(p))).length;
  const fourthStops=drives.filter(d=>/downs/i.test(String(d.result||''))).length;
  const defensiveImpact=sacks+otherImpact*.9+fourthStops*.9+goalLineStops*.35;
  const defenseQuality=Math.max(ramp(defensiveImpact/Math.max(1,snaps.length),.015,.095),ramp(defensiveImpact,2,12));
  const offenseQuality=Math.max(ramp(total,12,54),.55*ramp(productive,.12,.36)+.45*ramp(explosive,.015,.10),.85*ramp(scoringRate,.12,.65));
  const errors=gamePlays.filter(p=>/dropped pass|pass dropped|bad snap|missed field goal|field goal.*no good|false start|delay of game/i.test(description(p))).length;
  const quality=clamp(Math.max(offenseQuality,defenseQuality)-.15*ramp(errors,3,12));
  const lateWeight=clamp(lateDuration/600);
  const sustained=(.70*closeness+.30*late*lateWeight)/(.70+.30*lateWeight);
  const probability=enoughProb?(.65*tension+.35*(lateDuration?lateTension:tension)):sustained;
  const tensionStrength=.88*sustained+.12*probability;
  // A scoreless slog is not automatically a great game; strong execution
  // unlocks the full value of sustained suspense. Big plays remain optional.
  const tensionPath=1+7.6*tensionStrength*(.18+.82*quality);
  const dramaStrength=clamp(.55*recovery+.25*lateEvents+.20*(enoughProb?volatility:0)+(overtime?.12:0));
  const dramaPath=1+8.2*dramaStrength;
  // Absolute rarity must not be diluted by a lack of competitiveness.
  const scoringSpectacle=Math.max(.96*ramp(high,35,70),.94*ramp(total,55,100));
  const defensiveSpectacle=Math.max(.94*ramp(sacks,4,13),.91*ramp(defensiveImpact,5,18));
  let individual=0;
  const benchmarks={passing:[['YDS',350,550],['TD',3,7]],rushing:[['YDS',125,250],['TD',2,5]],receiving:[['YDS',150,300],['TD',2,5]],defensive:[['SACKS',1.5,5],['SACK',1.5,5],['INT',1,4]],interceptions:[['INT',1,4]]};
  for(const team of summary.boxscore?.players||[])for(const group of team.statistics||[]){
    for(const [label,lo,hi] of benchmarks[group.name]||[]){
      const i=(group.labels||[]).findIndex(x=>String(x).toUpperCase()===label);
      if(i<0)continue;
      for(const player of group.athletes||[]){
        const raw=player.stats?.[i];
        if(raw==null||String(raw).trim()==='')continue;
        const v=Number(raw);if(Number.isFinite(v))individual=Math.max(individual,.96*ramp(v,lo,hi));
      }
    }
  }
  const rare=Math.max(scoringSpectacle,defensiveSpectacle,individual);
  const actionQuality=Math.max(.55*offenseQuality,.73*defenseQuality,rare);
  const spectaclePath=1+9*actionQuality;
  const paths=[tensionPath,dramaPath,spectaclePath].sort((a,b)=>b-a);
  // A second strong dimension adds credit, but a weak one cannot dilute the best.
  // Diminishing returns prevent ordinary excellent games from saturating.
  const bonus=clamp(.18*ramp(paths[1],5,9)+.08*ramp(paths[2],6,9));
  const blended=paths[0]+(10-paths[0])*bonus;
  // Perfect is an explicit, rare achievement, never a rounding accident.
  const perfect=complete&&((rare>=.95&&tensionStrength>=.94&&quality>=.95&&dramaStrength>=.85)||
    ((high>=77||total>=110||sacks>=16)&&rare>=.93&&quality>=.95));
  const overall=perfect?10:tenth(Math.min(9.9,blended));
  return {overall,drama:tenth(Math.max(tensionPath,dramaPath)),action:tenth(spectaclePath)};
}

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
  let competitive=0, lateClose=0, duration=0, lateDuration=0,home=0,away=0,scoreRows=0,scoreDuration=0,scoreKnown=false;
  let prevTime=0, prevMargin=0, previousDiff=0,lastLeader=0,lateReversals=0,lateTies=0,lateDecisive=0,deficits=[0,0],recovered=0;const college=!!summary.collegeFootball;
  for(const p of gamePlays){
    const time=elapsed(p); if(time===null||time<prevTime) continue;
    const dt=time-prevTime;
    const closeness=college?clamp(1-Math.max(0,prevMargin-3)/18):nflClose(prevMargin);
    if(scoreKnown)scoreDuration+=dt;
    competitive+=closeness*dt; duration+=dt;
    const lateDt=Math.max(0,time-Math.max(prevTime,2700));
    lateClose+=closeness*lateDt; lateDuration+=lateDt;
    if(p.homeScore!=null&&p.awayScore!=null&&Number.isFinite(Number(p.homeScore))&&Number.isFinite(Number(p.awayScore))){home=Number(p.homeScore);away=Number(p.awayScore);scoreRows++;scoreKnown=true;const diff=home-away,leader=Math.sign(diff),changed=diff!==previousDiff;deficits[0]=Math.max(deficits[0],-diff);deficits[1]=Math.max(deficits[1],diff);if(diff>=0)recovered=Math.max(recovered,deficits[0]);if(diff<=0)recovered=Math.max(recovered,deficits[1]);if(changed&&time>=2700){if(leader&&lastLeader&&leader!==lastLeader)lateReversals++;if(!leader&&previousDiff)lateTies++;if(time>=3300&&Math.abs(previousDiff)<=8&&Math.abs(diff)<=8&&leader!==Math.sign(previousDiff))lateDecisive++;}if(leader)lastLeader=leader;previousDiff=diff;prevMargin=Math.abs(diff);}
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
  if(!college&&(scoreRows<2||scoreDuration<duration*.65))return null;
  const revised=college?{overall:tenth(.75*drama+.25*action),drama,action}:nflWatchability(summary,{closeness,late,tension,lateTension,lateDuration,volatility,recovery,lateEvents,overtime,complete,lastElapsed,snaps,gamePlays,drives,explosive,productive,scoringRate,goalLineStops,description,home,away,enoughProb});
  return {...revised,significance,provisional:!complete,confidence:enoughProb?'full':'basic',version:RATING_VERSION};
}
