import test from 'node:test';import assert from 'node:assert/strict';import {revealWeek,coveredByRevealWeek,nextRevealSetting,championshipFinished,completedSeason} from '../reveal-policy.js';
const game={season:2026,seasonType:2,week:4,state:'post'},setting={season:2026,week:4};
test('reveal cutoff applies to started regular-season games through the chosen week only',()=>{
 assert.equal(coveredByRevealWeek(game,setting,2026),true);assert.equal(coveredByRevealWeek({...game,state:'in'},setting,2026),true);
 for(const change of [{week:5},{week:0},{state:'pre'},{season:2025},{seasonType:1},{seasonType:3}])assert.equal(coveredByRevealWeek({...game,...change},setting,2026),false);
 assert.equal(coveredByRevealWeek(game,{season:2026,week:3},2026),false);assert.equal(coveredByRevealWeek(game,{season:2026,week:5},2026),true);assert.equal(coveredByRevealWeek(undefined,setting,2026),false);
});
test('new seasons start unset and malformed cutoff settings never reveal games',()=>{
 assert.equal(revealWeek(setting,2027),0);assert.equal(coveredByRevealWeek({...game,season:2027},setting,2027),false);
 for(const week of [0,19,-1,1.5,'4',null])assert.equal(revealWeek({season:2026,week},2026),0);assert.equal(revealWeek(undefined,2026),0);assert.equal(revealWeek(setting,2026),4);
});

test('a completed World Series unlocks the MLB season, but an earlier round or an unfinished series does not',()=>{
 const c={notes:[{headline:'World Series - Game 5'}],series:{completed:false},status:{type:{state:'post',completed:true}}};
 const feed={events:[{season:{year:2026,type:3},competitions:[c]}]};
 assert.equal(championshipFinished(feed,'mlb',2026),false);
 c.series.completed=true;
 assert.equal(championshipFinished(feed,'mlb',2026),true);
 assert.equal(championshipFinished(feed,'mlb',2027),false);
 c.notes[0].headline='ALCS - Game 5';
 assert.equal(championshipFinished(feed,'mlb',2026),false);
 assert.equal(completedSeason(2025,2026),true);
 assert.equal(completedSeason(2026,2026),false);
 assert.equal(completedSeason(2027,2026,true),false);
 c.notes[0].headline='Super Bowl LXI';
 assert.equal(championshipFinished(feed,'nfl',2026),true);
});

test('current-week reveal requires explicit confirmation; cancellation preserves the cutoff',()=>{
 const current={season:2026,type:2,week:14},saved={season:2026,week:12};let prompts=0;
 const cancel=()=>{prompts++;return false;};
 assert.deepEqual(nextRevealSetting(saved,current,13,cancel),{season:2026,week:13});assert.equal(prompts,0);
 assert.equal(nextRevealSetting(saved,current,14,cancel),null);assert.equal(prompts,1);assert.equal(saved.week,12);
 assert.equal(nextRevealSetting(saved,current,14),null);
 assert.deepEqual(nextRevealSetting(saved,current,14,()=>true),{season:2026,week:14});
 for(const week of [12,11,15,0,13.5])assert.equal(nextRevealSetting(saved,current,week,()=>{throw Error('unexpected prompt');}),null);
 assert.equal(nextRevealSetting(saved,{...current,estimated:true},14,()=>true),null);
 assert.deepEqual(nextRevealSetting(saved,{...current,type:3,week:1},18,cancel),{season:2026,week:18});assert.equal(prompts,1);
});
