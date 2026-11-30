import {read,write} from './sports-core.js?v=2';
const KEY='sports-viewing-v1';
export const viewingKey=(league,id)=>league+':'+id;
export function viewing(league,id){return read(KEY)[viewingKey(league,id)]||{}}
export function setViewing(league,id,patch){const all=read(KEY),k=viewingKey(league,id);all[k]={...all[k],...patch,updated:Date.now()};return write(KEY,all)}
export function watched(league,id,legacy){const v=viewing(league,id).watched;return typeof v==='boolean'?v:!!legacy}
export function revealed(league,id,legacy){const v=viewing(league,id).revealed;return typeof v==='boolean'?v:!!legacy}

export function hideRevealed(prefix=''){const all=read(KEY);for(const [k,v] of Object.entries(all))if(k.startsWith(prefix))all[k]={...v,revealed:false,updated:Date.now()};return write(KEY,all)}
export function teamLinks(element,league,teams){if(!element)return;let links=element.parentElement.querySelector('.sports-team-links');if(!links){links=document.createElement('div');links.className='sports-team-links';element.after(links)}links.replaceChildren();for(const t of teams||[]){if(!/^\d+$/.test(String(t.id)))continue;const a=document.createElement('a');a.href='explore.html?league='+encodeURIComponent(league)+'&team='+encodeURIComponent(t.id);a.textContent=t.name||'Team';links.append(a)}}
