const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>x==null||x===''?null:Number.isFinite(Number(x))?Number(x):null;
export function playsFor(summary,mlb=false){
 const rows=mlb?(summary.plays||[]):[...(summary.drives?.previous||[]),...(summary.drives?.current?[summary.drives.current]:[])].flatMap(d=>d.plays||[]);
 return [...new Map(rows.filter(p=>p.id!=null).map(p=>[String(p.id),p])).values()].sort((a,b)=>(Number(a.sequenceNumber)||0)-(Number(b.sequenceNumber)||0));
}
export function elapsed(p,summary){
 const q=Number(p.period?.number),c=String(p.clock?.displayValue||'').split(':').map(Number);
 if(!q||c.length!==2||!c.every(Number.isFinite))return null;
 const postseason=Number(summary?.header?.season?.type??summary?.header?.seasonType?.type)===3,year=Number(summary?.header?.season?.year),ot=postseason||(year&&year<2017)?900:600;
 if(summary?.collegeFootball&&q>4)return 3600;
 return q<=4?(q-1)*900+Math.max(0,900-c[0]*60-c[1]):3600+(q-5)*ot+Math.max(0,ot-c[0]*60-c[1]);
}
export function probabilityPoints(summary,mlb=false){
 const plays=playsFor(summary,mlb),map=new Map(plays.map((p,i)=>[String(p.id),{play:p,index:i}]));
 return (summary.winprobability||[]).flatMap(r=>{const p=num(r.homeWinPercentage),v=map.get(String(r.playId));return p!==null&&p>=0&&p<=1&&v?[{p,...v,period:Number(v.play.period?.number)||0}]:[];}).sort((a,b)=>a.index-b.index);
}
const clock=(p,mlb)=>mlb?'Inning '+(p.period?.number||'—'):(Number(p.period?.number)>4?'OT '+(Number(p.period.number)-4):'Q'+(p.period?.number||'—'))+' · '+(p.clock?.displayValue||'');
export function analysisHTML(summary,mlb=false){
 if(!summary)return '';
 const points=probabilityPoints(summary,mlb),teams=summary.header?.competitions?.[0]?.competitors||[],home=teams.find(t=>t.homeAway==='home')?.team,away=teams.find(t=>t.homeAway==='away')?.team;
 let html='<section class="panel game-analysis"><h3>Win probability &amp; momentum</h3>';
 if(points.length<2)html+='<p class="small">Win probability is unavailable for this game.</p>';
 else{
 const X=i=>45+i/(points.length-1)*575,Y=p=>180-p*160;
 const swings=points.slice(1).map((v,i)=>({...v,i:i+1,delta:v.p-points[i].p})).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,5);
 const path=points.map((p,i)=>(i?'L':'M')+X(i)+','+Y(p.p)).join(' ');
 html+='<p class="small">'+esc(home?.abbreviation||'Home')+' win probability · '+esc(away?.abbreviation||'Away')+' at 0%</p><svg class="momentum-chart" viewBox="0 0 640 208" role="img" aria-label="Home team win probability by play">'+[0,.25,.5,.75,1].map(p=>'<line x1="45" x2="620" y1="'+Y(p)+'" y2="'+Y(p)+'" stroke="currentColor" opacity=".15"/><text x="38" y="'+(Y(p)+4)+'" text-anchor="end">'+Math.round(p*100)+'%</text>').join('')+points.filter((p,i)=>i===0||p.period!==points[i-1].period).map(p=>'<text x="'+X(points.indexOf(p))+'" y="200" text-anchor="start">'+(mlb?'I':p.period>4?'OT':'Q')+(p.period>4&&!mlb?p.period-4:p.period)+'</text>').join('')+'<path d="'+path+'" fill="none" stroke="#40bfa0" stroke-width="3" stroke-linejoin="round"/>'+swings.map((p,i)=>'<circle cx="'+X(p.i)+'" cy="'+Y(p.p)+'" r="5" fill="#40bfa0" stroke="currentColor"><title>'+esc(clock(p.play,mlb)+' '+(p.play.text||p.play.shortText||'')+' · '+Math.round(p.delta*100)+' percentage points')+'</title></circle>').join('')+'</svg><h3>Turning points</h3><ol class="turning-points">'+swings.map(p=>'<li><strong>'+esc(clock(p.play,mlb))+' · '+(p.delta>0?'+':'')+Math.round(p.delta*100)+' pp '+esc(home?.abbreviation||'home')+'</strong><p>'+esc(p.play.text||p.play.shortText||'Play description unavailable')+'</p></li>').join('')+'</ol>';
 }
 html+='</section>';
 if(!mlb){
 const drives=summary.drives?.previous||[];
 html+='<section class="panel game-analysis"><h3>Offensive drives</h3><p class="small">Field position relative to the offense’s own goal line. Only drives with known start and end positions are drawn.</p>';
 for(const t of teams){
 const team=t.team||{},rows=drives.filter(d=>String(d.team?.id)===String(team.id));
 html+='<h4>'+esc(team.displayName||team.abbreviation)+'</h4><div class="drive-axis"><span>Own goal</span><span>50</span><span>Opp. goal</span></div>';
 html+=rows.length?rows.map((d,i)=>{const a=num(d.start?.yardLine??d.plays?.[0]?.start?.yardLine),b=num(d.end?.yardLine??d.plays?.at(-1)?.end?.yardLine),result=d.result||d.description||'Unknown',color=/touchdown|field goal|^TD$|^FG$/i.test(result)?'score':/intercept|fumble|downs|safety/i.test(result)?'turnover':'other';return '<div class="drive-row"><span>'+ (i+1)+'</span><div class="drive-track">'+(a!==null&&b!==null&&a>=0&&a<=100&&b>=0&&b<=100?'<i class="'+color+'" style="left:'+Math.min(a,b)+'%;width:'+Math.max(1,Math.abs(b-a))+'%"></i>':'<small>—</small>')+'</div><span>'+esc(result)+'</span></div>';}).join(''):'<p class="small">No drive data available.</p>';
 }
 html+='</section>';
 }
 return html;
}
export function percentile(value,values){const pool=values.filter(Number.isFinite);if(!Number.isFinite(value)||!pool.length)return null;return Math.round(100*(pool.filter(v=>v<value).length+.5*pool.filter(v=>v===value).length)/pool.length);}
