// Independent controllers share only storage, as separate same-origin tabs do.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const src=fs.readFileSync('build/PerfectOrder.html','utf8').split('<script>')[1].split('// Browser-only input/audio adapter')[0];
let now=0;
const {createGame,levels,layout,logical}=vm.runInNewContext(src+';({createGame,levels,layout,logical})',{performance:{now:()=>now}});
const cache=new Map(),storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)};
const load=()=>createGame(levels,storage,()=>{});
const tap=(a,x,y)=>{a.down(x,y);a.up(x,y)};
const place=a=>{tap(a,320,710);tap(a,83,184)};
for(let n=0;n<240;n++){
  cache.clear();
  const a=load(),b=load();
  tap(b,354,31);
  place(a);
  tap(b,112,225);
  const c=load();
  assert.equal(c.state.moves[0],0);
  assert.equal(c.ui.sound,false);
  tap(c,354,31);tap(c,200,125);tap(c,360,45);tap(c,360,45);
  assert.equal(c.ui.panel,'');
  now+=351;tap(c,354,31);assert.equal(c.ui.panel,'settings');
  tap(c,359,30);tap(c,200,710);
  assert(load().state.moves.every(m=>m===-1));
  const d=load();
  d.down(80,545);a.reconcile();place(a);d.up(83,184);
  assert.equal(d.ui.drag,null);
  assert.equal(load().state.moves[0],0);
  const mode=n%2+1;
  assert.equal(layout(915+n,412,1,false,mode).mode,1);
  assert.equal(layout(740,884+n,1,false,mode).mode,3);
  assert.equal(layout(412,915+n,1,false,mode).mode,2);
  assert.equal(logical(200,360,false,false,3)[1],-1);
  assert.equal(logical(200,633,false,false,3)[1],713);
}
console.log('PASS 240 tab conflicts, interrupted drags, restored undo, menu bounce and folded layouts');
// Two queued writes against the same generation. The second must adopt the winner.
async function race(){
  let queue=Promise.resolve();
  storage.serialize=fn=>queue=queue.then(fn);
  storage.repaint=()=>{};
  for(let n=0;n<240;n++){
    cache.clear();
    const a=load(),b=load();
    place(a);tap(b,354,31);tap(b,112,225);
    await queue;
    assert.equal(load().state.moves[0],0);
    assert.equal(b.state.moves[0],0);
  }
  console.log('PASS 240 queued writers');
}
race().catch(e=>{console.error(e);process.exitCode=1});
