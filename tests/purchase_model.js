// Offline contract simulation only. No real receipts, store calls or game
// balance. Production must verify with Play and use durable atomic storage.
const assert=require('node:assert/strict');
const packs=new Map([['assist_2',2],['assist_10',10],['assist_20',20],['bonus_retry_2',2]]);
function ledger(){
  const entries=new Map(),revoked=new Set();
  return {
    event({token,sku,state,verified,account}){
      if(!verified||!token||!account||!packs.has(sku))return 0;
      const old=entries.get(token);
      if(old && (old.sku!==sku||old.account!==account))return 0;
      if(state==='VOIDED'){
        revoked.add(token);
        entries.delete(token);
        return old?-packs.get(sku):0;
      }
      if(state!=='PURCHASED'||old||revoked.has(token))return 0;
      entries.set(token,{sku,account});
      return packs.get(sku);
    }
  };
}
for(let i=0;i<240;i++){
  const store=ledger(),sku=Array.from(packs.keys())[i%packs.size];
  const event={token:'fake-'+i,sku,state:'PURCHASED',verified:true,account:'fixture'};
  for(const state of ['PENDING','CANCELED','UNSPECIFIED'])assert.equal(store.event({...event,state}),0);
  assert.equal(store.event({...event,verified:false}),0);
  assert.equal(store.event({...event,sku:'unknown'}),0);
  assert.equal(store.event(event),packs.get(sku));
  assert.equal(store.event(event),0);
  assert.equal(store.event({...event,account:'another'}),0);
  const refund={...event,state:'VOIDED'};
  assert.equal(store.event(refund),-packs.get(sku));
  assert.equal(store.event(refund),0);
  assert.equal(store.event(event),0);
  const reversed=ledger();
  assert.equal(reversed.event(refund),0);
  assert.equal(reversed.event(event),0);
}
console.log('PASS 240 synthetic purchase, duplicate and refund sequences');
