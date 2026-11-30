// Use Gladhander native control semantics and styling without replacing existing event targets.
const SELECTOR='button.button,button.icon-button';
function adapt(root){const items=[];if(root.nodeType===1&&root.matches(SELECTOR))items.push(root);if(root.querySelectorAll)items.push(...root.querySelectorAll(SELECTOR));for(const b of items){if(b.hasAttribute('data-ui'))continue;b.dataset.ui='button';b.dataset.variant=b.classList.contains('primary')?'primary':b.classList.contains('danger')?'danger':b.classList.contains('ghost')?'ghost':'secondary';if(b.classList.contains('icon-button'))b.dataset.size='icon'}}
function init(){adapt(document);new MutationObserver(records=>{for(const rec of records)for(const n of rec.addedNodes)adapt(n)}).observe(document.body,{childList:true,subtree:true})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
