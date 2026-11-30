// Conservative mathematical bounds and observed advancement. No invented tie-breaks.
export function pointsBounds(rows,seasonGames=38){
 if(!Array.isArray(rows)||rows.length!==20||new Set(rows.map(r=>r.id)).size!==20||rows.some(r=>!Number.isInteger(r.p)||r.p<0||r.p>seasonGames||!Number.isInteger(r.pts)))return [];
 return rows.map(r=>{const max=r.pts+3*(seasonGames-r.p),others=rows.filter(t=>t.id!==r.id),ahead=others.filter(t=>t.pts>max).length,possible=others.filter(t=>t.pts+3*(seasonGames-t.p)>=r.pts).length;return {id:r.id,name:r.name,points:r.pts,max,best:ahead+1,worst:possible+1,title:possible===0,topFour:possible<=3,relegated:ahead>=17,safe:possible<=16,titleImpossible:ahead>0,topFourImpossible:ahead>=4}});
}
export function publishedTies(games,order){
 const rounds=order.map(name=>{const map=new Map();for(const g of games.filter(g=>g.round===name)){if(g.teams?.length!==2)continue;const ids=g.teams.map(t=>String(t.id)).sort();if(ids[0]===ids[1])continue;const k=ids.join(':');if(!map.has(k))map.set(k,[]);if(!map.get(k).some(x=>x.id===g.id))map.get(k).push(g)}return {name,ties:[...map].map(([key,gs])=>({key:name+':'+key,games:gs.sort((a,b)=>String(a.date).localeCompare(String(b.date))),teams:gs[0].teams.map(t=>({id:String(t.id),name:t.name})),next:[],previous:[]}))}}).filter(r=>r.ties.length);
 // Link only participants actually published in a subsequent round. Third place is not advancement.
 for(let i=0;i<rounds.length;i++){const r=rounds[i];if(/third place/i.test(r.name))continue;const next=rounds.slice(i+1).find(x=>!/third place/i.test(x.name));if(!next)continue;for(const a of r.ties)for(const b of next.ties){const common=a.teams.filter(t=>b.teams.some(u=>u.id===t.id));if(common.length!==1)continue;const team=common[0];if(a.games.every(g=>g.completed)){a.next.push({key:b.key,round:next.name,team});b.previous.push({key:a.key,round:r.name,team})}}}
 return rounds;
}
export function careerRows(data){
 const out=[];const cats=data?.categories||data?.statistics?.categories||[];
 for(const c of Array.isArray(cats)?cats:[]){const labels=c.labels||c.names||c.displayNames||[],name=c.displayName||c.name||'Statistics';if(!Array.isArray(labels)||!labels.length)continue;
 for(const row of c.statistics||c.seasons||[]){const year=Number(row.season?.year??row.year??row.season);const vals=row.stats||row.values;if(!Number.isInteger(year)||year<1900||year>2200||!Array.isArray(vals))continue;out.push({category:name,year,team:row.team?.abbreviation||row.team?.displayName||'',stats:Object.fromEntries(labels.map((l,i)=>[String(l),vals[i]??null]))})}}
 // Core endpoint career totals are kept separate from year-by-year rows.
 const splits=data?.splits?.categories||data?.statistics?.splits?.categories||[];
 const totals=[];for(const c of Array.isArray(splits)?splits:[]){const metrics=(c.stats||[]).filter(s=>s.name||s.displayName).map(s=>[s.displayName||s.name,s.displayValue??s.value??null]);if(metrics.length)totals.push({category:c.displayName||c.name||'Career totals',stats:Object.fromEntries(metrics)})}
 return {rows:out,totals};
}
export function compareCareer(a,b,year){const totals=(rows)=>new Map(rows.filter(r=>r.year===year).flatMap(r=>Object.entries(r.stats).map(([k,v])=>[r.category+' · '+k,v])));const x=totals(a),y=totals(b);return [...new Set([...x.keys(),...y.keys()])].map(k=>[k,x.get(k)??null,y.get(k)??null])}
