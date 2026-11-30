// Shared network layer. Cache only confirmed final summaries, not live scores.
const DB='sports-data-v1', STORE='responses', jobs=new Map(), memory=new Map(), healthKey='sports-feed-health-v1';
let dbPromise;
export function read(key,fallback={}){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
export function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch(e){if(typeof document!=='undefined')document.dispatchEvent(new CustomEvent('sports-storage-error',{detail:{key}}));return false}}
function db(){if(!dbPromise)dbPromise=new Promise(resolve=>{try{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore(STORE)};r.onsuccess=()=>resolve(r.result);r.onerror=r.onblocked=()=>resolve(null)}catch{resolve(null)}});return dbPromise}
async function diskGet(k){const d=await db();if(!d)return null;return new Promise(resolve=>{try{const r=d.transaction(STORE).objectStore(STORE).get(k);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>resolve(null)}catch{resolve(null)}})}
async function diskPut(k,v){const d=await db();if(!d)return;try{const tx=d.transaction(STORE,'readwrite');tx.objectStore(STORE).put(v,k);tx.oncomplete=()=>{};tx.onerror=()=>{}}catch{}}
export async function clearFeedCache(){memory.clear();const d=await db();if(d)await new Promise((resolve,reject)=>{const tx=d.transaction(STORE,'readwrite');tx.objectStore(STORE).clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
function feed(url){return new URL(url).pathname.split('/').filter(Boolean).slice(-2,-1)[0]||'ESPN'}
function health(url,error){const h=read(healthKey),k=feed(url),old=h[k]||{};h[k]={...old,checked:Date.now(),...(error?{error:String(error.message||error).slice(0,180)}:{lastSuccess:Date.now(),error:null})};try{localStorage.setItem(healthKey,JSON.stringify(h))}catch{}}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function validated(url){const u=new URL(url);if(u.protocol!=='https:'||!['site.api.espn.com','sports.core.api.espn.com','site.web.api.espn.com'].includes(u.hostname))throw Error('Unsupported data source');return u}
function wait(p,signal){if(!signal)return p;if(signal.aborted)return Promise.reject(new DOMException('Aborted','AbortError'));return new Promise((resolve,reject)=>{const abort=()=>reject(new DOMException('Aborted','AbortError'));signal.addEventListener('abort',abort,{once:true});p.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort))})}
let active=0;const queue=[];
async function slot(fn){if(active>=4)await new Promise(r=>queue.push(r));else active++;try{return await fn()}finally{const next=queue.shift();if(next)next();else active--}}
async function network(url){return slot(async()=>{let err;for(let attempt=0;attempt<3;attempt++){try{const response=await fetch(url,{signal:AbortSignal.timeout(18000),cache:'no-store',referrerPolicy:'no-referrer'});if(!response.ok){const e=new Error('HTTP '+response.status);e.status=response.status;throw e}const data=await response.json();if(!data||typeof data!=='object'||data.error)throw Error('Invalid feed response');health(url,null);return data}catch(e){err=e;if(e.status&&e.status!==429&&e.status<500)break;if(attempt<2)await delay(450*2**attempt)}}health(url,err);throw err})}
async function single(url,{signal,force=false}={}){if(signal?.aborted)throw new DOMException('Aborted','AbortError');const u=validated(url),k=u.href,summary=u.pathname.endsWith('/summary'),old=memory.get(k);if(!force&&old&&Date.now()-old.time<old.ttl)return old.data;
 if(!force&&summary){const saved=await diskGet(k);if(saved&&Date.now()-saved.time<7*86400000)return saved.data}
 if(!jobs.has(k)){const p=network(k).then(data=>{const final=summary&&data.header?.competitions?.[0]?.status?.type?.completed===true;const row={data,time:Date.now(),ttl:final?3600000:30000};memory.set(k,row);if(memory.size>80)memory.delete(memory.keys().next().value);if(final)diskPut(k,row);return data}).finally(()=>jobs.delete(k));jobs.set(k,p)}
 return wait(jobs.get(k),signal)}
function iso(d){return d.toISOString().slice(0,10)}
export function dateTokens(start,end){if(!/^\d{8}$/.test(start)||!/^\d{8}$/.test(end))throw Error('Invalid date window');const parse=s=>new Date(s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8)+'T12:00:00Z');const a=parse(start),b=parse(end);if(!Number.isFinite(+a)||!Number.isFinite(+b)||a>b||b-a>370*86400000)throw Error('Invalid date window');const out=[];for(let d=a;d<=b;d=new Date(+d+86400000))out.push(iso(d).replaceAll('-',''));return out}
export async function fetchJSON(url,signal,{force=false}={}){const u=validated(url),dates=u.searchParams.get('dates')||'',m=dates.match(/^(\d{8})-(\d{8})$/);if(!m)return single(u.href,{signal,force});
 const days=dateTokens(m[1],m[2]),events=new Map();let index=0,first=null;const errors=[];
 await Promise.all(Array.from({length:Math.min(4,days.length)},async()=>{while(index<days.length&&!signal?.aborted){const day=days[index++],q=new URL(u);q.searchParams.set('dates',day);try{const result=await single(q.href,{signal,force});if(!Array.isArray(result.events))throw Error('Missing schedule');first??=result;for(const e of result.events)if(e.id!=null)events.set(String(e.id),e)}catch(e){errors.push(e)}}}));
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');if(errors.length)throw Error('Schedule incomplete ('+errors.length+' dates unavailable)');return {...first,events:[...events.values()].sort((a,b)=>String(a.date).localeCompare(String(b.date)))}}
export const healthStatus=()=>read(healthKey);
