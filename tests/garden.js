// Simulate day changes and process restarts without changing the device clock.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const src=fs.readFileSync('build/PerfectOrder.html','utf8').split('<script>')[1].split('// Browser-only input/audio adapter')[0];
const {createGame,levels,boltOrder,today}=vm.runInNewContext(src+';({createGame,levels,boltOrder,today})',{performance});
assert.equal(today(new Date(2028,2,1))-today(new Date(2028,1,28)),2);
const cache=new Map(),storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)};
const load=()=>createGame(levels,storage,()=>{});
let game=load(),expected=0;
function tap(x,y){game.down(x,y);game.up(x,y)}
for(let i=0;i<240;i++){
  const day=21000+i;
  assert(game.refresh(day));
  expected+=10+5*(i%7);
  assert.equal(game.state.garden.growth,i%99+1);
  assert.equal(game.state.garden.trees,Math.floor((i+1)/99));
  assert(!game.refresh(day-1));
  const order=boltOrder(day);
  for(let n=1;n<=6;n++){
    if(!game.ui.panel)tap(45,32);
    tap(133,355);
    assert.equal(game.ui.panel,'');
    tap(45,32);tap(313,355);
    assert.equal(game.ui.panel,'bolts');
    function bolt(num){const k=order.indexOf(num);tap(100+k%3*100,152+Math.floor(k/3)*98)}
    if(n===1)bolt(3);
    bolt(n);bolt(n);
    if(n===6)expected+=15;
    game=load();
    assert(!game.refresh(day));
    assert.equal(game.state.garden.bolts,n);
    assert.equal(game.state.garden.stars,expected);
    assert(game.state.moves.every(m=>m===-1));
  }
}
assert(game.refresh(22000));
assert.equal(game.state.garden.growth,1);
assert.equal(game.state.garden.best,99);
assert.equal(game.state.garden.trees,2);
assert(game.state.garden.stars>expected);
console.log('PASS web 240 daily gifts, 1440 bolt restores, skipped dates and 99-day rollovers');
