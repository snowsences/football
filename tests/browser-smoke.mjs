// Run: npm install --no-save --package-lock=false playwright@1.51.1
// npx playwright install chromium && node tests/browser-smoke.mjs
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const base=resolve('.'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),p=resolve(base,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));if(!p.startsWith(base+sep)){res.writeHead(403).end();return}const data=await readFile(p);res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream'}).end(data)}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const errors=[];const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.clock.setFixedTime(new Date('2026-11-30T12:00:00Z'));
 const match={id:'987654',date:'2026-11-29T15:00:00Z',season:{year:2026},competitions:[{status:{type:{state:'post',completed:true,name:'STATUS_FULL_TIME'}},competitors:[{team:{id:'1',displayName:'Fixture Home'},homeAway:'home',score:'2'},{team:{id:'2',displayName:'Fixture Away'},homeAway:'away',score:'1'}]}]};
 const goals=[['1',15],['2',55],['1',90]].map(([id,m],i)=>({id:String(i),team:{id},scoringPlay:true,clock:{displayValue:String(m)},type:{text:'Goal'}}));
 let standingsRequests=0;
 await context.route(/^https:\/\/(?:site\.api|sports\.core\.api|site\.web\.api)\.espn\.com\//,async route=>{const u=new URL(route.request().url());let data={events:[],leagues:[],items:[],children:[],rankings:[],sports:[]};if(u.pathname.includes('/standings'))standingsRequests++;if(u.pathname.includes('/soccer/eng.1/scoreboard'))data={events:[match]};if(u.pathname.includes('/soccer/eng.1/summary'))data={header:match,keyEvents:goals,boxscore:{teams:[{team:{id:'1'},statistics:[{name:'shotsOnTarget',value:5},{name:'totalShots',value:10}]},{team:{id:'2'},statistics:[{name:'shotsOnTarget',value:4},{name:'totalShots',value:8}]}]}};await route.fulfill({json:data,headers:{'Access-Control-Allow-Origin':'*'}})});
 await context.route('https://a.espncdn.com/**',route=>route.fulfill({status:404,body:''}));
 for(const path of ['/','/baseball.html','/ncaaf.html','/soccer.html?section=fifa','/soccer.html?section=epl','/dashboard.html','/explore.html']){await page.goto(origin+path,{waitUntil:'domcontentloaded'});await page.locator('.sport-switch a[href="dashboard.html"]').waitFor();assert.equal((await page.locator('.sport-switch a[href="dashboard.html"]').textContent()).trim(),'All');assert.equal(await page.locator('.sport-switch [data-world-cup]').isVisible(),false);assert.equal(await page.evaluate(()=>document.querySelectorAll('link[href="gladhander/components.css?v=1.1.1"]').length),1)}
 // NFL must initialize and handle navigation even while its scoreboard is unavailable.
 await page.goto(origin+'/');await page.locator('#season option').first().waitFor({state:'attached'});await page.locator('[data-tab="settings"]').click();assert.equal(await page.locator('#settingsView').isVisible(),true);await page.locator('[data-tab="best"]').click();assert.equal(await page.locator('#bestView').isVisible(),true);await page.locator('[data-tab="games"]').click();assert.equal(await page.locator('#gamesView').isVisible(),true);
 await page.goto(origin+'/soccer.html?section=epl');const matchCard=page.locator('#gamesList [data-match]').first();await matchCard.waitFor({timeout:15000});assert.equal(await matchCard.locator('.soccer-team strong').count(),0);await matchCard.click();assert.equal(await page.locator('#matchDetails').isVisible(),false);await page.locator('#reveal').click();await page.locator('#matchDetails .soccer-score').waitFor({timeout:15000});assert.match(await page.locator('#matchDetails .soccer-score').textContent(),/2\s*–\s*1/);
 await page.goto(origin+'/explore.html');await page.locator('[data-view="standings"]').click();const before=standingsRequests;await page.locator('#refresh').click();await page.waitForTimeout(200);assert.equal(standingsRequests,before,'Refresh must not bypass standings reveal');
 await page.goto(origin+'/soccer.html?section=world');assert.match(page.url(),/section=fifa/);
 assert.deepEqual(errors,[],'No uncaught runtime errors');console.log('Sports browser smoke passed');
}finally{await browser.close();await new Promise(r=>server.close(r))}
