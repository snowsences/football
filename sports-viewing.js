import {read,write} from './sports-core.js?v=2';
const KEY='sports-viewing-v1';
export const viewingKey=(league,id)=>league+':'+id;
export function viewing(league,id){return read(KEY)[viewingKey(league,id)]||{}}
export function setViewing(league,id,patch){const all=read(KEY),k=viewingKey(league,id);all[k]={...all[k],...patch,updated:Date.now()};return write(KEY,all)}
export function watched(league,id,legacy){const v=viewing(league,id).watched;return typeof v==='boolean'?v:!!legacy}
export function revealed(league,id,legacy){const v=viewing(league,id).revealed;return typeof v==='boolean'?v:!!legacy}
