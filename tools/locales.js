// Append-only order keeps v1 numeric profile IDs stable. Reject missing text.
const fs=require('fs'),assert=require('assert/strict');
const keys='level pack sort rotate undo hint next win bad remove error again device mixed daily'.split(' ');
const rows=fs.readFileSync('localization/catalog.txt','utf8').trim().split(/\r?\n/);
const locales=rows.map(line=>{
  const [id,name,picnic,workshop,...values]=line.split('|');
  assert.equal(values.length,keys.length,id);
  assert(line.split('|').every(v=>v.trim()),id);
  const copy=Object.fromEntries(keys.map((key,i)=>[key,values[i]]));
  // Keep the pair in tray order inside a right-to-left sentence.
  assert(copy.mixed.includes('▲■'),id);
  if(['ar','ur','fa','he'].includes(id))copy.mixed=copy.mixed.replace('▲■','\u200e▲■\u200e');
  return {...copy,id,name,title:[picnic,workshop],blocked:copy.remove,done:copy.win,
    rtl:['ar','ur','fa','he'].includes(id),lang:({'uk':'UA','en-US':'US','en-GB':'GB','zh-Hant':'繁','zh-Hans':'简','pt-PT':'PT','pt-BR':'BR','sr-Latn':'LAT'})[id]||id.toUpperCase()};
});
assert.equal(new Set(locales.map(t=>t.lang)).size,74);
assert.equal(new Set(locales.map(t=>t.id)).size,74);
assert.deepEqual(locales.slice(0,2).map(t=>t.id),['uk','en-US']);
fs.writeFileSync('strings.json',JSON.stringify(locales,null,2)+'\n');
