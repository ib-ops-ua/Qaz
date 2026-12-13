// Count local calendar dates, independent of daylight saving and time of launch.
function today(d=new Date()){
  return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
}
function newGarden(){return {day:0,visits:0,stars:0,bolts:0,sound:true,growth:0,best:0,trees:0}}
function validGarden(g){
  return g && typeof g.sound==='boolean' && Object.entries({day:99991231,visits:4000000,stars:1e10,bolts:6,growth:99,best:99,trees:4000000})
    .every(([k,max])=>Number.isSafeInteger(g[k])&&g[k]>=0&&g[k]<=max)&&g.best>=g.growth;
}
function visit(g,day){
  if(day<=g.day)return false;
  // Only the active pot restarts. The record and completed orchard are permanent.
  g.growth=day===g.day+1&&g.growth<99?g.growth+1:1;
  g.best=Math.max(g.best,g.growth);
  if(g.growth===99)g.trees++;
  g.day=day;g.stars+=10+5*(g.visits++%7);g.bolts=0;
  return true;
}
function boltOrder(day){
  let seed=day%65536,a=[1,2,3,4,5,6];
  for(let i=5;i>0;i--){
    seed=(seed*25173+13849)%65536;
    const j=seed%(i+1);
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
function turnBolt(g,i){
  if(boltOrder(g.day)[i]!==g.bolts+1)return false;
  if(++g.bolts===6)g.stars+=15;
  return true;
}
