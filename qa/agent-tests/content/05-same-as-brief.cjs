// Sanity: the year-by-year runner in lib.cjs gives the same life as the recipe in the task brief (nextDecision + choose(0)).
const {E,run}=require('./lib.cjs');let bad=0;
for(const [seed,mode,country] of [[1000,'china','CN-河南'],[5212,'world','UKR'],[1370,'china','CN-四川'],[5954,'world','SOM']]){
  const a=run({seed,mode,country}).s;const s=E.newPerson({auto:true,seed,mode,country});s.mode='life';
  for(let i=0;i<4000&&s.mode!=='result';i++){E.nextDecision(s);if(s.pending)E.choose(s,0);}
  const same=a.age===s.age&&a.cause===s.cause&&a.history.length===s.history.length&&a.history.every((h,i)=>h.text===s.history[i].text);
  console.log(seed,country,same?'identical':'DIFFERENT',a.age,s.age);if(!same)bad++;
}
process.exit(bad?1:0);
