// Solve against exported Godot masks. Bind every placed parcel before search.
// A node limit returns no advice, never a false claim that a move is wrong.
function suggest(level,moves,budget=20000) {
  function complete(plan,used) {
    if(--budget<0)return false;
    if(used===65535)return true;
    const cell=31-Math.clz32((~used)&(used+1));
    for(let i=0;i<6;i++) {
      if(plan[i]>=0)continue;
      for(const m of [cell,cell+16]){
        const mask=level.tables[i][m];
        if(!mask || mask&used)continue;
        plan[i]=m;
        if(complete(plan,used|mask))return true;
        plan[i]=-1;
        if(budget<0)return false;
      }
    }
    return false;
  }
  const placed=moves.reduce((bits,m,i)=>m<0?bits:bits|(1<<i),0);
  for(let count=0;count<=6;count++)for(let removed=0;removed<64;removed++){
    if((removed&placed)!==removed || removed.toString(2).split('1').length-1!==count)continue;
    const plan=moves.map((m,i)=>removed&(1<<i)?-1:m);
    const used=plan.reduce((bits,m,i)=>m<0?bits:bits|level.tables[i][m],0);
    if(complete(plan,used))return removed?{remove:31-Math.clz32(removed&-removed)}:{plan};
    if(budget<0)return {};
  }
  return {};
}
