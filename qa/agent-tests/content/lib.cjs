// Shared helpers: run one auto life and record per-line state snapshots for consistency checks.
const path=require('path');const root=path.join(__dirname,'..','..','..');
const E=require(path.join(root,'assets/scripts/Engine.js'));
const D=require(path.join(root,'assets/scripts/Data.js'));const Data=D.default||D;
E.bindStorage({getItem:()=>null,setItem:()=>{}});
// pickFn(s) -> index of choice; default 0 (as the task brief specifies)
function run(opts,pickFn){
  const s=E.newPerson(Object.assign({auto:true},opts));s.mode='life';
  const snaps=new Map();let seen=0;
  const snap=()=>{ // attach state to each new history entry (history is newest-first)
    const fresh=s.history.length-seen;for(let i=fresh-1;i>=0;i--){const h=s.history[i];if(!snaps.has(h))snaps.set(h,{age:s.age,inSchool:s.inSchool,job:s.job,jobKind:s.jobKind,partner:!!s.partner,kids:s.kids.length,alive:s.kids.filter(k=>k.alive).length,gk:s.grandchildren,mGone:s.motherGone,fGone:s.fatherGone,war:!!s.war,refugee:s.refugee!=null,abroad:s.abroad!=null,retired:s.retired,urban:s.urban,city:s.city,edu:s.education,sy:s.schoolYears,country:s.country});}
    seen=s.history.length;};
  snap();
  // one year per step, so that every line gets the state of the year it was written in (same RNG path as nextDecision; auto mode picks choices itself)
  for(let i=0;i<400&&s.mode!=='result';i++){s.paused=false;E.advance(s,s.yearSec*1000/s.speed);snap();if(s.pending){E.choose(s,pickFn?pickFn(s):0);snap();}}
  const lines=s.history.slice().reverse().map(h=>Object.assign({text:h.text,big:h.big,hAge:h.age},snaps.get(h)||{}));
  return {s,lines};
}
module.exports={E,Data,run,root};
