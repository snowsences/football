// Bridge existing controls to Gladhander without replacing event targets.
const TABS='.main-nav button.nav-tab,.segmented-control button,.player-subtabs button,.stats-tabs button,.season-player-tabs button,.schedule-primary-tabs button,.schedule-team-tabs button,.cfb-playoff-tabs button';
const SELECTOR='button.button,button.icon-button,'+TABS;
function iconFor(b){
 if(b.classList.contains('close'))return 'close';
 if(!b.classList.contains('nav-tab'))return null;
 const label=b.querySelector('span')?.textContent?.trim();
 return ({Best:'star',Settings:'settings',Watchlist:'queue',Teams:'artists',Players:'artists'})[label]||null
}
function adaptButton(b){
 if(!b.hasAttribute('data-ui')||b.dataset.sportsAdapter==='true'){
  b.dataset.ui='button';b.dataset.sportsAdapter='true';
  b.dataset.variant=b.matches(TABS)?'tab':b.classList.contains('primary')?'primary':b.classList.contains('danger')?'danger':b.classList.contains('ghost')||b.classList.contains('close')?'ghost':'secondary';
  if(b.classList.contains('icon-button'))b.dataset.size='icon';
 }
 if(b.classList.contains('nav-tab')){if(b.classList.contains('active'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
 const name=iconFor(b),gh=globalThis.Gladhander;
 if(name&&gh&&!b.dataset.sharedIcon){
  const old=b.querySelector('svg');const icon=gh.icon(name);b.dataset.sharedIcon=name;
  if(b.classList.contains('close'))b.replaceChildren(icon);else if(old)old.replaceWith(icon);else b.prepend(icon);
 }
}
function adapt(root){if(root.nodeType===1&&root.matches(SELECTOR))adaptButton(root);if(root.querySelectorAll)for(const b of root.querySelectorAll(SELECTOR))adaptButton(b)}
function init(){adapt(document);new MutationObserver(records=>{for(const rec of records){if(rec.type==='attributes'){if(rec.target.matches(SELECTOR))adaptButton(rec.target)}else for(const n of rec.addedNodes)adapt(n)}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
