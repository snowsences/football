import {rateGame,RATING_VERSION} from './rating.js?v=25';
import {extractStats,scoreHTML,overviewHTML,teamStatsHTML,playerSectionHTML} from './stats.js?v=7';
import {analysisHTML} from './game-analysis.js?v=26';
const $=id=>document.getElementById(id), SITE='https://site.api.espn.com/apis/site/v2/sports/football/college-football/',CORE='https://sports.core.api.espn.com/v2/sports/football/leagues/college-football/';
const esc=s=>String(s??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))||f}catch{return f}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const num=v=>v==null||v===''||!Number.isFinite(Number(v))?null:Number(v);
const idOf=t=>String(t?.id??String(t?.$ref||'').match(/\/teams\/(\d+)/)?.[1]??'');
const logo=id=>/^\d+$/.test(id)?'<img class="cfb-logo" src="https://a.espncdn.com/i/teamlogos/ncaa/500/'+id+'.png" alt="" loading="lazy">':'';
const fmtDate=d=>Number.isFinite(Date.parse(d))?new Date(d).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'';
const currentYear=()=>{const d=new Date();return d.getMonth()<7?d.getFullYear()-1:d.getFullYear()};
let tab='poll',poll=read('cfb-poll-v1',null),ratings=read('cfb-ratings-v1',{}),pollCache=read('cfb-history-v1',{}),gameCache=read('cfb-games-v1',{}),watched=read('cfb-watched-v1',{}),revealed=read('cfb-revealed-v1',{});
let games=[],gameRun=0,statsRun=0,gameController,statsController,pollRun=0,selected=null,detailRun=0;
const summaryMemory=new Map();
document.documentElement.dataset.theme=read('football-user-v1',{}).preferences?.theme==='light'?'light':'dark';
async function get(url,signal){const timeout=AbortSignal.timeout(20000),res=await fetch(url,{signal:signal?AbortSignal.any([signal,timeout]):timeout});if(!res.ok)throw Error('HTTP '+res.status);return res.json()}
function team(t){const id=idOf(t);return {id,name:t?.shortDisplayName||t?.location||t?.displayName||t?.name||'Team '+id,full:t?.displayName||t?.name||'',abbr:t?.abbreviation||''}}
function pollRows(p){return (p?.ranks||[]).map(r=>({...team(r.team),rank:num(r.current??r.rank),previous:num(r.previous),record:r.recordSummary||r.record?.summary||r.team?.recordSummary||'',points:num(r.points),votes:num(r.firstPlaceVotes)})).filter(r=>r.id&&r.rank>=1&&r.rank<=25).sort((a,b)=>a.rank-b.rank)}
function isAP(p){return p?.type==='ap'||String(p?.id)==='1'||/^(AP Top 25|AP Poll|Associated Press)$/i.test(p?.name||'')}
function validPoll(rows){return rows.length>=25&&new Set(rows.map(r=>r.id)).size===rows.length}
function teamHTML(t){return '<span class="cfb-team">'+logo(t.id)+'<span>'+esc(t.rank?'#'+t.rank+' ':'')+esc(t.name)+'</span></span>'}
function renderPoll(stale=false){if(!poll)return;const rows=poll.rows;$('pollStatus').textContent=[poll.label,poll.date?fmtDate(poll.date):'',stale?'Cached poll · refresh to retry':'AP poll · live data'].filter(Boolean).join(' · ');
$('pollList').innerHTML='<table class="cfb-poll"><thead><tr><th>Rank</th><th>Team</th><th>Record</th><th>Change</th><th>Points</th><th class="votes">1st</th></tr></thead><tbody>'+rows.map(r=>{const delta=r.previous>0&&r.previous<=25?r.previous-r.rank:null;return '<tr><td>'+r.rank+'</td><td><span class="cfb-team">'+logo(r.id)+'<span>'+esc(r.name)+'</span></span></td><td>'+esc(r.record||'—')+'</td><td class="'+(delta>0?'cfb-up':delta<0?'cfb-down':'')+'">'+(delta==null?(r.previous>25?'NEW':'—'):delta>0?'↑ '+delta:delta<0?'↓ '+Math.abs(delta):'—')+'</td><td>'+esc(r.points)+'</td><td class="votes">'+esc(r.votes)+'</td></tr>'}).join('')+'</tbody></table>';
const old=$('statsTeam').value;$('statsTeam').innerHTML=rows.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name)+'</option>').join('');if(rows.some(r=>r.id===old))$('statsTeam').value=old;
}
async function loadPoll(){const run=++pollRun;if(poll)renderPoll(true);else $('pollStatus').textContent='Loading latest AP poll…';try{const data=await get(SITE+'rankings'),p=(data.rankings||[]).find(isAP),rows=pollRows(p);if(!validPoll(rows))throw Error('AP poll unavailable');if(run!==pollRun)return;poll={rows,label:[data.season?.year||'',p.occurrence?.displayValue||''].filter(Boolean).join(' · '),date:p.date||p.lastUpdated||'',time:Date.now()};write('cfb-poll-v1',poll);renderPoll()}catch(e){if(run!==pollRun)return;if(poll)renderPoll(true);else $('pollStatus').textContent='AP rankings unavailable. Use Refresh to retry.'}}
async function historicalPoll(year,week,signal,force=false){
 const key=year+'-'+week,old=pollCache[key];if(!force&&old&&validPoll(old.rows)&&Date.now()-old.time<(year===currentYear()?3600000:86400000*30))return old;
 const base=CORE+'seasons/'+year+'/types/2/weeks/'+week+'/rankings';
 let p;
 try{const direct=await get(base+'/1?lang=en&region=us',signal);if(isAP(direct)&&validPoll(pollRows(direct)))p=direct}catch(e){if(signal.aborted)throw e}
 if(!p){const index=await get(base+'?lang=en&region=us',signal);p=(index.items||[]).find(x=>isAP(x)&&Array.isArray(x.ranks));if(!p){const item=(index.items||[]).find(x=>/\/rankings\/1(?:\?|$)/.test(x.$ref||''));if(item){const u=new URL(item.$ref);if(u.hostname!=='sports.core.api.espn.com')throw Error('Unexpected ranking host');u.protocol='https:';p=await get(u.href,signal)}}}
 const rows=pollRows(p);if(!isAP(p)||!validPoll(rows))throw Error('Missing AP poll for week '+week);
 const result={rows,date:p.date||p.lastUpdated||'',time:Date.now()};pollCache[key]=result;write('cfb-history-v1',pollCache);return result
}
function matchup(event,ranks,year,week,type){const c=event.competitions?.[0],status=c?.status?.type||event.status?.type;if(!status?.completed||!Array.isArray(c?.competitors)||c.competitors.length!==2||Number(event.season?.year??year)!==year)return null;const teams=c.competitors.map(x=>({...team(x.team),side:x.homeAway,rank:ranks.get(idOf(x.team))})).sort((a,b)=>(a.side==='away'?0:1)-(b.side==='away'?0:1));if(teams.some(t=>!t.rank)||!/^\d+$/.test(String(event.id)))return null;return {id:String(event.id),date:event.date||c.date,week,type,teams}}
function renderGames(){const sorted=games.filter(g=>ratings[g.id]?.version===RATING_VERSION&&!ratings[g.id].provisional).sort((a,b)=>ratings[b.id].overall-ratings[a.id].overall||String(a.date).localeCompare(String(b.date)));
 $('gameList').innerHTML=sorted.length?sorted.map((g,i)=>'<div class="ranked-card"><div class="rank-line"><span class="rank-number">#'+(i+1)+'</span><span>'+esc(g.type===3?'Postseason':'Week '+g.week)+'</span></div><button class="game-card" data-game="'+g.id+'"><span class="game-date">'+esc(fmtDate(g.date))+(watched[g.id]?' · ✓ Watched':'')+'</span><span class="cfb-match">'+g.teams.map(teamHTML).join('')+'</span><span class="cfb-rating">'+ratings[g.id].overall.toFixed(1)+' <small>/ 10'+(ratings[g.id].confidence==='basic'?' · Basic rating':'')+'</small></span></button></div>').join(''):'<div class="empty"><h3>No rated games yet</h3><p>Rankings appear as completed matchups are analyzed.</p></div>';
}
async function pool(items,n,worker,signal){let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<items.length&&!signal.aborted){const item=items[i++];await worker(item)}}))}
async function summary(id,signal){if(summaryMemory.has(id))return summaryMemory.get(id);const s=await get(SITE+'summary?event='+encodeURIComponent(id),signal);s.collegeFootball=true;summaryMemory.set(id,s);if(summaryMemory.size>48)summaryMemory.delete(summaryMemory.keys().next().value);return s}
async function loadGames(force=false){
 const year=Number($('season').value),run=++gameRun;gameController?.abort();const ctrl=new AbortController();gameController=ctrl;const signal=ctrl.signal;games=gameCache[year]?.games||[];renderGames();$('progress').classList.remove('hidden');$('pause').classList.remove('hidden');$('pause').textContent='Pause';let done=0,missing=0;
 const active=()=>run===gameRun&&!signal.aborted,progress=(message,value,max)=>{if(active()){$('gamesStatus').textContent=message;$('progress').max=Math.max(1,max);$('progress').value=value}};
 try{
 const old=gameCache[year];if(force||!old||Date.now()-old.time>(year===currentYear()?3600000:86400000*7)||old.missing){
 const found=new Map(),polls=new Map();const weeks=Array.from({length:16},(_,i)=>i+1);
 await pool(weeks,3,async week=>{try{
 const data=await get(SITE+'scoreboard?dates='+year+'&seasontype=2&week='+week+'&groups=80&limit=300',signal);
 const events=(data.events||[]).filter(e=>Number(e.season?.year??year)===year&&Number(e.week?.number??week)===week&&Number(e.season?.type??2)===2);
 if(!events.length||!events.some(e=>e.competitions?.[0]?.status?.type?.completed||e.status?.type?.completed))return;
 const p=await historicalPoll(year,week,signal,force);polls.set(week,p);
 const ranks=new Map(p.rows.map(r=>[r.id,r.rank]));for(const e of events){const g=matchup(e,ranks,year,week,2);if(g)found.set(g.id,g)}
 }catch(e){if(!signal.aborted)missing++}finally{progress('Checking AP-ranked matchups · '+(++done)+' of 16 weeks',done,16)}},signal);
 if(!active())return;
 // For bowls and playoffs use the last regular-season AP poll, never the post-championship final poll.
 try{const data=await get(SITE+'scoreboard?dates='+year+'1201-'+(year+1)+'0131&seasontype=3&groups=80&limit=300',signal);
 const events=(data.events||[]).filter(e=>Number(e.season?.year)===year&&Number(e.season?.type)===3&&(e.competitions?.[0]?.status?.type?.completed||e.status?.type?.completed));
 if(events.length){let finalPoll;for(const week of [16,15,14,13]){try{const p=polls.get(week)||await historicalPoll(year,week,signal,force);if(p.date&&Date.parse(p.date)>Math.min(...events.map(e=>Date.parse(e.date))))continue;finalPoll=p;break}catch(e){if(signal.aborted)throw e}}
 if(!finalPoll)throw Error('Missing pre-bowl AP poll');const ranks=new Map(finalPoll.rows.map(r=>[r.id,r.rank]));for(const e of events){const g=matchup(e,ranks,year,Number(e.week?.number)||1,3);if(g)found.set(g.id,g)}}
 }catch(e){if(!signal.aborted)missing++}
 if(!active())return;
 // Never substitute current/CFP ranks for an unavailable historical AP poll; keep verified cached games on partial refresh.
 if(missing)for(const g of old?.games||[])if(!found.has(g.id))found.set(g.id,g);
 games=[...found.values()];gameCache[year]={games,time:Date.now(),missing};write('cfb-games-v1',gameCache);renderGames();
 }else missing=old.missing||0;
 const queue=games.filter(g=>force||ratings[g.id]?.version!==RATING_VERSION||ratings[g.id]?.provisional);let attempted=games.length-queue.length;
 progress('Analyzing '+attempted+' of '+games.length+' matchups',attempted,games.length);
 await pool(queue,3,async g=>{try{const s=await summary(g.id,signal),r=rateGame(s);if(active()&&r&&!r.provisional){ratings[g.id]=r;write('cfb-ratings-v1',ratings)}}catch{}finally{if(active()){progress('Analyzing '+(++attempted)+' of '+games.length+' matchups',attempted,games.length);renderGames()}}},signal);
 if(active()){const count=games.filter(g=>ratings[g.id]?.version===RATING_VERSION&&!ratings[g.id].provisional).length;$('gamesStatus').textContent=count+' of '+games.length+' ranked matchups rated'+(missing?' · Some historical feeds unavailable; list may be incomplete. Refresh to retry.':'')+(count<games.length?' · Games missing play-by-play are unrated.':'')}
 }catch(e){if(active())$('gamesStatus').textContent='Unable to finish analysis. Refresh to retry.'}
 finally{if(run===gameRun){$('progress').classList.add('hidden');$('pause').classList.add('hidden');renderGames()}}
}
function openGame(g){selected=g;detailRun++;$('dialogDate').textContent=fmtDate(g.date);$('dialogMatchup').textContent=g.teams.map(t=>'#'+t.rank+' '+t.name).join(' vs ');$('dialogRating').innerHTML='<p class="cfb-rating">'+esc(ratings[g.id]?.overall?.toFixed(1))+' / 10</p>';$('watched').checked=!!watched[g.id];$('gameDetails').innerHTML='';$('gameDetails').classList.add('hidden');$('reveal').classList.remove('hidden');$('gameDialog').showModal();if(watched[g.id]||revealed[g.id])showDetails()}
async function showDetails(){if(!selected)return;const g=selected,run=++detailRun;revealed[g.id]=true;write('cfb-revealed-v1',revealed);$('gameDetails').classList.remove('hidden');$('gameDetails').textContent='Loading game stats…';$('reveal').classList.add('hidden');try{const s=await summary(g.id),data=extractStats(s);if(run!==detailRun)return;if(!data)throw Error('Missing box score');$('gameDetails').innerHTML='<div class="cfb-detail">'+scoreHTML(data)+overviewHTML(data)+'<h3>Team Stats</h3>'+teamStatsHTML(data)+'<h3>Offense</h3>'+playerSectionHTML(data,'offense')+'<h3>Defense</h3>'+playerSectionHTML(data,'defense')+'<h3>Special Teams</h3>'+playerSectionHTML(data,'special')+'<h3>Game Analysis</h3>'+analysisHTML(s)+'</div>'}catch(e){if(run===detailRun){$('gameDetails').textContent='Game stats unavailable. Try again.';$('reveal').classList.remove('hidden')}}}
const statGroups=[['passing','Passing yards','YDS'],['rushing','Rushing yards','YDS'],['receiving','Receiving yards','YDS'],['passing','Passing touchdowns','TD'],['rushing','Rushing touchdowns','TD'],['receiving','Receiving touchdowns','TD']];
function table(headers,rows){return '<div class="stats-table-scroll" tabindex="0"><table class="stats-table"><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((v,i)=>i?'<td>'+esc(v)+'</td>':'<th scope="row" class="stat-name">'+esc(v)+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>'}
async function loadStats(){const id=$('statsTeam').value,year=Number($('statsYear').value);if(!/^\d+$/.test(id)){$('statsStatus').textContent='Load the AP poll first to select a team.';return}const run=++statsRun;statsController?.abort();const ctrl=new AbortController();statsController=ctrl;const signal=ctrl.signal,active=()=>run===statsRun&&!signal.aborted;$('statsContent').innerHTML='';$('statsStatus').textContent='Loading team schedule…';
 try{const results=await Promise.allSettled([2,3].map(type=>get(SITE+'teams/'+id+'/schedule?season='+year+'&seasontype='+type,signal)));const schedule=new Map();let missing=0;
 for(const r of results){if(r.status==='rejected'){missing++;continue}for(const e of r.value.events||[]){if(Number(e.season?.year??year)!==year)continue;const c=e.competitions?.[0];if(c?.status?.type?.completed||e.status?.type?.completed)schedule.set(String(e.id),e)}}
 let n=0,failed=0;const data=[];await pool([...schedule.keys()],3,async game=>{try{const d=extractStats(await summary(game,signal));if(d?.teams.some(t=>t.id===id)&&d.teams.every(t=>num(t.score)!==null))data.push(d);else failed++}catch{failed++}finally{if(active())$('statsStatus').textContent='Loading game statistics · '+(++n)+' of '+schedule.size}},signal);
 if(!active())return;if(!data.length){$('statsStatus').textContent='No completed games with available statistics for this season.'+(missing||failed?' Some requests failed.':'');return}
 const own=data.map(d=>d.teams.find(t=>t.id===id)),opp=data.map(d=>d.teams.find(t=>t.id!==id));let wins=0,losses=0,ties=0;
 for(let i=0;i<own.length;i++){const diff=Number(own[i].score)-Number(opp[i].score);if(diff>0)wins++;else if(diff<0)losses++;else ties++}
 const avg=(arr,key)=>{const nums=arr.map(t=>num(key==='score'?t.score:t.stats.find(s=>s.key===key)?.value?.replace(/,/g,''))).filter(v=>v!==null);return nums.length?String((nums.reduce((a,b)=>a+b,0)/nums.length).toFixed(1))+' ('+nums.length+' GP)':'—'};
 const teamTable=table(['Per game','Offense','Opponent'],[['Points',avg(own,'score'),avg(opp,'score')],['Total yards',avg(own,'totalYards'),avg(opp,'totalYards')],['Passing yards',avg(own,'netPassingYards'),avg(opp,'netPassingYards')],['Rushing yards',avg(own,'rushingYards'),avg(opp,'rushingYards')],['Turnovers',avg(own,'turnovers'),avg(opp,'turnovers')]]);
 const blocks=statGroups.map(([key,label,column])=>{const map=new Map();for(const d of data){const group=d.players.find(p=>p.teamId===id)?.groups.find(g=>g.key===key);const index=group?.columns.findIndex(c=>c.label.toUpperCase()===column)??-1;if(index<0)continue;for(const r of group.rows){const v=num(r.values[index]?.replace(/,/g,''));if(v===null||!r.id||r.id==='—')continue;const p=map.get(r.id)||{name:r.name,total:0,games:0};p.total+=v;p.games++;map.set(r.id,p)}}const rows=[...map.values()].sort((a,b)=>b.total-a.total).slice(0,15).map(p=>[p.name,p.games,p.total]);return '<div class="cfb-stat-block"><h3>'+esc(label)+'</h3>'+(rows.length?table(['Player','GP','Total'],rows):'<p class="small">Unavailable</p>')+'</div>'}).join('');
 $('statsContent').innerHTML='<h3>'+esc(own[0].name)+' · '+year+'</h3><p>'+wins+'–'+losses+(ties?'–'+ties:'')+' · '+data.length+' games with stats</p>'+teamTable+blocks;$('statsStatus').textContent=data.length+' of '+schedule.size+' completed games included'+(missing||failed?' · Partial data; refresh to retry.':'');
 }catch(e){if(active())$('statsStatus').textContent='Team statistics unavailable. Try again.'}
}
function switchTab(t){tab=t;for(const name of ['poll','games','stats']){$(name+'View').classList.toggle('hidden',name!==t);const btn=document.querySelector('[data-tab="'+name+'"]');btn.classList.toggle('active',name===t);if(name===t)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current')}if(t==='games'&&!games.length&&!gameController)loadGames();if(t==='stats'&&!poll)loadPoll()}
for(const select of [$('season'),$('statsYear')])for(let y=currentYear();y>=2014;y--){const o=document.createElement('option');o.value=y;o.textContent=y;select.append(o)}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));$('season').onchange=()=>loadGames();$('pause').onclick=()=>{gameController?.abort();$('gamesStatus').textContent='Analysis paused. Refresh to continue.'};$('refresh').onclick=()=>tab==='poll'?loadPoll():tab==='games'?loadGames(true):loadStats();$('loadStats').onclick=loadStats;$('statsTeam').onchange=()=>{statsController?.abort();statsRun++;$('statsContent').innerHTML='';$('statsStatus').textContent='Select Load stats to view this team.'};$('statsYear').onchange=$('statsTeam').onchange;
$('gameList').onclick=e=>{const button=e.target.closest('[data-game]');if(button){const g=games.find(g=>g.id===button.dataset.game);if(g)openGame(g)}};$('closeDialog').onclick=()=>$('gameDialog').close();$('gameDialog').addEventListener('close',()=>{detailRun++;selected=null});$('reveal').onclick=showDetails;$('watched').onchange=()=>{if(!selected)return;if($('watched').checked){watched[selected.id]=true;showDetails()}else delete watched[selected.id];write('cfb-watched-v1',watched);renderGames()};
if(poll)renderPoll(true);loadPoll();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
