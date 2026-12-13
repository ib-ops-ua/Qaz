const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
// No solution data in the greedy player. It tries an entire orientation
// row by row before turning. Check both orders among equal sized items.
const file='build/PerfectOrder.html';
 const src=fs.readFileSync(file,'utf8').split('<script>')[1].split('</script>')[0];
 let clock=0;const env={performance:{now:()=>clock}};
 const {game:g,levels}=vm.runInNewContext(src.split('// Browser-only input/audio adapter')[0]+';({game:createGame(levels,{getItem:()=>null,setItem(){}},()=>{}),levels})',env);
 function tap(x,y){clock+=500;g.down(x,y);g.up(x,y)}
 function prep(n){Object.assign(g.state,{stage:n,moves:[-1,-1,-1,-1,-1,-1]});Object.assign(g.ui,{hint:-1,pick:-1,turn:0,note:'',drag:null})}

const groups=new Set(),wins=[0,0];
for(let n=1;n<=240;n++){
 const level=levels[n-1];
 groups.add(level.items.map(([w,h,z])=>[Math.min(w,h),Math.max(w,h),z].join(':')).sort().join('/'));
 assert.equal(new Set(level.sprites).size,6);
 for(const reverse of [false,true]){
 prep(n);const items=g.level().items;
 let seq=items.map(([w,h,z],i)=>({w,h,z,i})).sort((a,b)=>b.w*b.h-a.w*a.h||(reverse?b.i-a.i:a.i-b.i));
 let busy=0;
 for(let {w,h,z,i} of seq){
 let pick=null;
 for(let r of [0,1]){let a=r?h:w,b=r?w:h;
 for(let k=0;k<16;k++){
 let x=k%4,y=k>>2;if(x+a>4||y+b>4||z>=0&&(y<z*2||y+b>z*2+2))continue;
 let shape=0;for(let j=0;j<b;j++)shape|=((1<<a)-1)<<(k+4*j);
 if((shape&busy)===0){pick={x,y,r};busy|=shape;break}
 }if(pick)break}
 if(!pick)break;const {x,y,r}=pick;tap(80+120*(i%3),545+86*Math.floor(i/3));if(r)tap(80,710);tap(83+78*x,184+78*y);assert.equal(g.state.moves[i],x+4*y+16*r)
 }

 wins[+reverse]+=Number(g.won());
 }
}
assert(groups.size>=60 && wins.every(n=>n>0&&n<240));
console.log('PASS shape and zone sets',groups.size,'largest first',wins);
// Old save slots may have identical indices but different legal geometry.
const old=vm.runInNewContext('legacyItems',env);
for(let stage=1;stage<=240;stage++){
 let snapshot={stage,lang:0,moves:Array(6).fill(-1),rev:1};
 const restore=()=>env.createGame(levels,{getItem:k=>k.endsWith('1')?JSON.stringify(snapshot):null,setItem:(k,v)=>snapshot=JSON.parse(v)},()=>{});
 const game=restore();
 assert.deepEqual(game.level().items,old[stage-1]);
 game.down(320,710);game.up(320,710);
 const m=game.ui.hint,x=83+m%4*78,y=184+((m%16)>>2)*78;
 game.down(x,y);game.up(x,y);
 assert.equal(snapshot.moves[0],m);
 const again=env.createGame(levels,{getItem:()=>JSON.stringify(snapshot),setItem(){}},()=>{});
 assert.deepEqual(again.level().items,old[stage-1]);
 assert.equal(again.state.moves[0],m);
}
console.log('PASS 240 previous catalog reopenings');
