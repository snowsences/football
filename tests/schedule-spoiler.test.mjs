import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduleGameLocked,scheduleVisibleGames,scheduleStandingsAllowed,scheduleEventWeek} from '../schedule.js';
const g=(week,seasonType=2,season=2026,state='post')=>({week,seasonType,season,state});
test('schedule locks every regular-season result above the reveal cutoff regardless of state',()=>{
 for(const state of ['pre','in','post']) assert.equal(scheduleGameLocked(g(13,2,2026,state),2026,12),true);
 assert.equal(scheduleGameLocked(g(12),2026,12),false);
 assert.equal(scheduleGameLocked(g(1),2026,0),true);
 assert.equal(scheduleGameLocked(g(0),2026,12),true);
 assert.equal(scheduleGameLocked(g(1,3),2026,18),true);
 assert.equal(scheduleGameLocked(g(18,2,2025),2026,0),false);
});
test('only previously completed seasons expose postseason matchups',()=>{
 assert.deepEqual(scheduleVisibleGames([g(13),g(1,3),g(1,3,2025)],false,2026),[g(13),g(1,3,2025)]);
});
test('standings require verified current-week access, or a historical season',()=>{
 const current={season:2026,type:2,week:13};
 assert.equal(scheduleStandingsAllowed(2026,current,12),false);
 assert.equal(scheduleStandingsAllowed(2026,current,13),true);
 assert.equal(scheduleStandingsAllowed(2026,{...current,estimated:true},13),false);
 assert.equal(scheduleStandingsAllowed(2026,{...current,type:3},18),false);
 assert.equal(scheduleStandingsAllowed(2025,current,0),true);
});
test('unknown schedule week fails closed rather than falling back to week one',()=>{
 assert.equal(scheduleEventWeek({},2),0);
 assert.equal(scheduleEventWeek({week:{text:'Week 13'}},2),13);
 assert.equal(scheduleEventWeek({week:{number:99}},2),0);
});
