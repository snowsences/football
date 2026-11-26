const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const score=x=>x==null||x===''?null:Number.isFinite(Number(x?.value??x?.displayValue??x))?Number(x?.value??x?.displayValue??x):null;
const runs=new WeakMap();
export async function showPreview(el,g,{sport,fetchJSON,cutoff}){
 if(!el)return;runs.get(el)?.abort();const controller=new AbortController();runs.set(el,controller);const signal=controller.signal;
 const mlb=sport==='mlb',teams=g.teams,ids=teams.map(t=>String(t.id)),year=g.season;
 el.innerHTML='<section class="panel game-analysis"><h3>Matchup preview</h3><p class="small">Loading results through your reveal cutoff…</p></section>';
 const paths=mlb?(cutoff&&cutoff>=year+'-01-01'?['scoreboard?dates='+year+'0301-'+String(cutoff<g.day?cutoff:g.day).replace(/-/g,'')+'&limit=1000']:[]):Array.from({length:Math.max(0,Math.min(Number(cutoff)||0,g.seasonType===2?g.week-1:18))},(_,i)=>'scoreboard?dates='+year+'&seasontype=2&week='+(i+1));
 // MLB uses bounded date chunks to avoid scoreboard truncation.
 if(mlb&&paths.length){paths.length=0;const end=new Date((cutoff<g.day?cutoff:g.day)+'T00:00:00Z');for(let start=new Date(year+'-03-01T00:00:00Z');start<=end;){const last=new Date(Math.min(+end,+start+13*86400000));paths.push('scoreboard?dates='+start.toISOString().slice(0,10).replace(/-/g,'')+'-'+last.toISOString().slice(0,10).replace(/-/g,'')+'&limit=300');start=new Date(+last+86400000);}}
 const data=[],errors=[];let i=0;
 await Promise.all(Array.from({length:Math.min(4,paths.length)},async()=>{while(i<paths.length&&!signal.aborted){const path=paths[i++];try{const feed=await fetchJSON(path,AbortSignal.any([signal,AbortSignal.timeout(15000)]));data.push(...(feed.events||[]));}catch{errors.push(path);}}}));
 if(signal.aborted||runs.get(el)!==controller||!el.closest('dialog')?.open)return;
 const events=[...new Map(data.map(e=>[e.id,e])).values()].filter(e=>{const c=e.competitions?.[0];return c?.status?.type?.completed===true&&c.status.type.state==='post'&&!/cancel|postpon|suspend/i.test(c.status.type.name||'')&&Date.parse(e.date)<Date.parse(g.date)&&Number(e.season?.type??e.seasonType?.type??2)===2;}).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
 const records=ids.map(id=>events.flatMap(e=>{const c=e.competitions[0],a=c.competitors?.find(t=>String(t.team?.id)===id),b=c.competitors?.find(t=>String(t.team?.id)!==id),x=score(a?.score),y=score(b?.score);return a&&b&&x!==null&&y!==null?[{x,y,opponent:String(b.team?.id),date:e.date}]:[];}));
 const wl=rows=>rows.length?rows.filter(r=>r.x>r.y).length+'–'+rows.filter(r=>r.x<r.y).length+(rows.some(r=>r.x===r.y)?'–'+rows.filter(r=>r.x===r.y).length:''):'—';
 const avg=(rows,k)=>rows.length?(rows.reduce((s,r)=>s+r[k],0)/rows.length).toFixed(1):'—';
 const metrics=[['Record',...records.map(wl)],['Last 5',...records.map(r=>wl(r.slice(-5)))],[mlb?'Runs / game':'Points / game',...records.map(r=>avg(r,'x'))],[mlb?'Runs allowed / game':'Points allowed / game',...records.map(r=>avg(r,'y'))],['Head to head',...records.map((r,i)=>wl(r.filter(x=>x.opponent===ids[1-i])))]];
 const strength=records.map(r=>r.length?(r.filter(x=>x.x>x.y).length+.5*r.filter(x=>x.x===x.y).length)/r.length:null);
 const anticipation=strength.every(Number.isFinite)?(1+9*(1-Math.abs(strength[0]-strength[1]))).toFixed(1):null;
 el.innerHTML='<section class="panel game-analysis"><h3>Matchup preview</h3><p class="small">Only completed regular-season games before kickoff and within your reveal cutoff. '+(errors.length?'Some schedule requests failed; data is partial.':'')+'</p>'+(records.some(r=>r.length)?'<div class="stats-table-scroll"><table class="stats-table"><thead><tr><th>Metric</th>'+teams.map(t=>'<th>'+esc(t.abbr)+'</th>').join('')+'</tr></thead><tbody>'+metrics.map(r=>'<tr><th>'+esc(r[0])+'</th><td>'+esc(r[1])+'</td><td>'+esc(r[2])+'</td></tr>').join('')+'</tbody></table></div>'+(anticipation?'<p><strong>Anticipation '+anticipation+' / 10</strong> <small>· record parity, not a game prediction</small></p>':''):'<p>No results are available within your reveal cutoff.</p>')+'</section>';
}

export function clearPreview(el){if(!el)return;runs.get(el)?.abort();runs.delete(el);el.innerHTML='';}
