const year=new Date().getFullYear();const worldCupYear=y=>y>=2026&&(y-2026)%4===0;
const visible=worldCupYear(year)||worldCupYear(year+1);
document.querySelectorAll('.sport-switch').forEach(n=>{n.querySelectorAll('[data-world-cup]').forEach(a=>a.hidden=!visible);});
