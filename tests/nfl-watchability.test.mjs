import test from 'node:test';
import assert from 'node:assert/strict';
import {rateGame,RATING_VERSION} from '../rating.js';

function fixture({scores, yards=()=>3, types=()=> 'Rush', probability=.5, college=false, incomplete=false, omitScores=false, players=[]}) {
  const plays=Array.from({length:120},(_,i)=>{
    const time=i*30+30,quarter=Math.ceil(time/900),left=quarter*900-time;
    const score=scores(time);
    return {id:String(i+1),sequenceNumber:i+1,period:{number:quarter},clock:{displayValue:Math.floor(left/60)+':'+String(left%60).padStart(2,'0')},start:{down:1+i%3},statYardage:yards(i),type:{text:types(i)},text:types(i),...(omitScores?{}:{homeScore:score[0],awayScore:score[1]})};
  });
  const timeline=incomplete?plays.slice(0,20):plays;
  const drives=Array.from({length:Math.ceil(timeline.length/6)},(_,i)=>({plays:timeline.slice(i*6,i*6+6),result:'PUNT'}));
  return {collegeFootball:college,header:{season:{type:2},competitions:[{status:{type:{completed:!incomplete}},competitors:[]}]},drives:{previous:drives},winprobability:timeline.map(p=>({playId:p.id,homeWinPercentage:probability})),boxscore:{players}};
}
const tight=t=>[Math.min(27,Math.floor(t/900)*7),Math.min(24,Math.floor(t/900)*7-(t>=900?3:0))];
const low=t=>t<900?[0,0]:t<1800?[3,0]:t<2700?[3,7]:[10,7];
const blowout=t=>[Math.floor(t/360)*7,t>=1800?7:0];
const routine=t=>[Math.floor(t/720)*7,Math.floor(t/1800)*7];
test('sustained competitive game with steady win probability is compelling',()=>{
 const r=rateGame(fixture({scores:tight,probability:.8,yards:i=>i%4===0?9:3}));
 assert.ok(r.overall>=7.5,JSON.stringify(r));
});
test('historic scoring spectacle has an independent path to 9.5+',()=>{
 const r=rateGame(fixture({scores:blowout,probability:.99}));
 assert.ok(r.overall>=9.5,JSON.stringify(r));
});
test('defensive excellence makes a low-scoring game excellent; poor execution does not',()=>{
 const elite=rateGame(fixture({scores:low,types:i=>i%10===0?'Sack':i%17===0?'Tackle for loss':'Rush',yards:i=>i%10===0?-6:3}));
 const poor=rateGame(fixture({scores:low,types:i=>i%8===0?'Dropped pass':'Rush',yards:()=>2}));
 assert.ok(elite.overall>=8,JSON.stringify(elite));
 assert.ok(poor.overall<=4,JSON.stringify(poor));
 assert.ok(elite.overall>poor.overall+3);
});
test('routine blowout does not receive historic spectacle credit',()=>{
 const r=rateGame(fixture({scores:routine,probability:.97}));
 assert.ok(r.overall<6.5,JSON.stringify(r));
});
test('individual excellence can independently elevate a game',()=>{
 const r=rateGame(fixture({scores:routine,probability:.97,players:[{statistics:[{name:'rushing',labels:['CAR','YDS','TD'],athletes:[{stats:['30','250','2']}]}]}]}));
 assert.ok(r.overall>=9.5,JSON.stringify(r));
});
test('no outcome details are returned; incomplete data does not invent ratings',()=>{
 const r=rateGame(fixture({scores:tight}));
 assert.deepEqual(Object.keys(r).sort(),['action','confidence','drama','overall','provisional','significance','version'].sort());
 assert.equal(r.version,RATING_VERSION);
 assert.equal(rateGame(fixture({scores:tight,omitScores:true})),null);
 const live=rateGame(fixture({scores:tight,incomplete:true}));
 assert.equal(live?.provisional,true);
});
