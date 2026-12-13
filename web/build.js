// Run from repository root after tests/check.gd. No CDN or server needed.
const fs=require('fs');
const read=p=>fs.readFileSync(p,'utf8');
const js=['web/daily.js','web/hints.js','web/layout.js','web/play.js','web/draw.js','web/start.js'].map(read).join('\n');
const art=['icons','skin','picnic','bench','case','cards'].map(id=>'data:image/webp;base64,'+fs.readFileSync('art/'+id+'.webp').toString('base64'));
// Share identical legacy move tables by shape to keep the offline file small.
const old=JSON.parse(read('build/legacy.json')),byShape={};
for(const l of JSON.parse(read('build/levels.json')))l.items.forEach((item,i)=>byShape[item.slice(0,3)]=l.tables[i]);
const legacy=old.map(row=>row.map(a=>{if(!byShape[a.slice(0,3)])throw Error('missing mask '+a);return a}));
const data='const legacyItems='+JSON.stringify(legacy)+', masks='+JSON.stringify(byShape)+';const atlasURLs='+JSON.stringify(art)+';'+'const levels='+read('build/levels.json')+', strings='+read('strings.json')+';';
fs.writeFileSync('build/PerfectOrder.html',read('web/page.html').replace('<style>','<style>/*'+read('art/OFL.txt')+'*/\n@font-face{font-family:GardenArabic;font-weight:bold;src:url(data:font/ttf;base64,'+fs.readFileSync('art/arabic.bin').toString('base64')+')}').replace('/*bundle*/',()=>data+js));
