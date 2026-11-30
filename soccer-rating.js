export const VERSION=4;
const clamp=(v)=>Math.min(1,Math.max(0,v)), tenth=n=>Math.round((1+9*clamp(n))*10)/10;
export function number(v){if(v==null||v==='')return null;const s=String(typeof v==='object'?v.value??v.displayValue??'':v).replace(/,/g,'').replace(/%$/,'');return /^-?\d+(\.\d+)?$/.test(s)?Number(s):null}
export function minute(event){const v=String(event.clock?.displayValue??event.time?.displayValue??'').replace(/['’′]/g,'').trim(),m=v.match(/^(\d+)(?:\s*\+\s*(\d+))?(?::\d+)?\s*['’]?$/);return m?Number(m[1])+Number(m[2]||0):null}
export function events(summary){const raw=Array.isArray(summary.keyEvents)?summary.keyEvents:Array.isArray(summary.plays)?summary.plays:[];const seen=new Set();return raw.filter(e=>{if(e.id!=null){const id=String(e.id);if(seen.has(id))return false;seen.add(id)}return true})}
export function goalEvents(summary){return events(summary).filter(e=>!e.shootout&&Number(e.period?.number||0)!==5&&!/shootout|penalty shoot-out|missed|saved|disallowed|overturned/i.test(e.type?.text||'')&&(e.scoringPlay===true||/^(goal|own goal|penalty goal|penalty scored|penalty - scored)$/i.test(e.type?.text||'')))}
export function teamsStats(summary){const raw=summary.boxscore?.teams||summary.teamStats||[];return Array.isArray(raw)?raw:[]}
function shots(summary,pattern){const rows=teamsStats(summary);if(rows.length!==2)return null;const nums=rows.map(t=>{const stats=t.statistics||t.stats||[];const s=Array.isArray(stats)?stats.find(x=>pattern.test(String(x.name||x.abbreviation||x.label||'').replace(/\s/g,''))):null;return number(s?.value??s?.displayValue)});return nums.every(n=>n!==null)?nums[0]+nums[1]:null}
export function rate(summary,match){if(!match?.completed||match.teams?.length!==2)return null;const [a,b]=match.teams,final=[number(a.score),number(b.score)];if(final.some(n=>n===null||n<0))return null;
 const candidates=[summary.keyEvents,summary.plays,summary.header?.competitions?.[0]?.details,summary.scoreboardDetails].filter(Array.isArray);
 const parse=raw=>goalEvents({keyEvents:raw}).map(e=>({m:minute(e),id:String(e.team?.id??e.teamId??'')})).sort((a,b)=>a.m-b.m);
 const valid=g=>g.length===final[0]+final[1]&&g.every(e=>e.m!==null&&[a.id,b.id].includes(e.id))&&g.filter(e=>e.id===a.id).length===final[0]&&g.filter(e=>e.id===b.id).length===final[1];
 const goals=candidates.map(parse).find(valid)??(final[0]+final[1]===0?[]:null);if(!goals)return null;
 const extra=match.extra||goals.some(g=>g.m>105),duration=Math.max(extra?120:90,...goals.map(g=>g.m)),shootout=!!match.shootout;
 let s=[0,0],last=0,close=0,lateClose=0,lateTime=0,lead=0,lastLeader=0,changes=0,equalizers=0,late=0,deficit=[0,0],recovery=0;
 const accumulate=(time)=>{const diff=Math.abs(s[0]-s[1]),tension=diff===0?1:diff===1?.82:diff===2?.28:0,dt=Math.max(0,time-last),ldt=Math.max(0,time-Math.max(last,duration-25));close+=tension*dt;lateClose+=tension*ldt;lateTime+=ldt;last=time};
 for(const g of goals){accumulate(g.m);const i=g.id===a.id?0:1,before=s[0]-s[1];s[i]++;const after=s[0]-s[1];lead=Math.sign(after);if(lead&&lastLeader&&lead!==lastLeader)changes++;if(lead)lastLeader=lead;if(before!==0&&after===0)equalizers++;if(g.m>=duration-20&&(Math.abs(before)<=1||Math.abs(after)<=1))late+=g.m>=duration-8?1:.55;for(let j=0;j<2;j++){const margin=s[j]-s[1-j];deficit[j]=Math.max(deficit[j],-margin);if(deficit[j]>=1&&margin>=0)recovery=Math.max(recovery,deficit[j]+(margin>0?.5:0))}}
 if(s.some((v,i)=>v!==final[i]))return null;accumulate(duration);
 const on=shots(summary,/^(shotsontarget|shotsongoal|sot)$/i),total=shots(summary,/^(totalshots|shots|shottotal)$/i),goalAction=clamp(goals.length/5),shotAction=on===null?null:clamp(on/11),volume=total===null?null:clamp(total/28);
 const xg=shots(summary,/^(expectedgoals|xg)$/i),saves=shots(summary,/^(saves|goalsaves)$/i),woodwork=shots(summary,/^(hitwoodwork|woodwork|shotsoffwoodwork)$/i),missed=events(summary).filter(e=>/penalty.*(?:missed|saved)|(?:missed|saved).*penalty/i.test(e.type?.text||'')).length;
 const actionParts=[[goalAction,.40],[shotAction,.29],[volume,.12],[xg===null?null:clamp(xg/4),.10],[saves===null?null:clamp(saves/9),.05],[woodwork===null?null:clamp(woodwork/3),.025],[missed?clamp(missed/2):null,.015]].filter(([v])=>v!==null),action=actionParts.reduce((s,[v,w])=>s+v*w,0)/actionParts.reduce((s,[v,w])=>s+w,0);
 if(goals.length===0&&on===null&&total===null)return null;
 const drama=clamp(.31*close/duration+.23*lateClose/Math.max(1,lateTime)+.15*clamp((changes+equalizers*.6)/2)+.16*clamp(late/1.5)+.1*clamp(recovery/2)+.05*(extra||shootout?1:0)+(shootout?.09:0));
 // Quiet scoreless draws do not outrank eventful close games solely for staying tied.
 const adjusted=goals.length===0&&!shootout?drama*(.55+.45*action):drama;
 const stage=String(match.round||match.notes||'');const significance=/semi.?final/i.test(stage)?9:/quarter.?final/i.test(stage)?8:/\bfinal\b/i.test(stage)&&!/qualif/i.test(stage)?10:/round of|knockout|playoff/i.test(stage)?7:null;
 return {version:VERSION,overall:tenth(.75*adjusted+.25*action),drama:tenth(adjusted),action:tenth(action),significance,confidence:on!==null&&total!==null?'full':'basic'}
}
