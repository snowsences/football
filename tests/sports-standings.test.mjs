import test from 'node:test';
import assert from 'node:assert/strict';
import {leagueHistory,samplePercentile} from '../sports-standings.js';
const teams=[{id:'a',name:'A'},{id:'b',name:'B'}],game=(id,date,a,b)=>({id,date,completed:true,teams:[{id:'a',score:a},{id:'b',score:b}]});
test('standings exclude future games, dedupe fixtures, distinguish missing goals',()=>{const g=game('1','2026-08-01',2,0);const result=leagueHistory([g,g,game('2','2026-08-02',null,0),game('3','2026-08-03',0,4)],teams,'2026-08-02');assert.equal(result.rows[0].pts,3);assert.equal(result.rows[0].p,1);assert.equal(result.ignored,1);assert.equal(result.snapshots.length,1)});
test('percentile requires sample and handles ties',()=>{assert.equal(samplePercentile(5,[1,5,5,9]),null);assert.equal(samplePercentile(5,[1,5,5,9],4),50)});
