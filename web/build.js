// Run from repository root after tests/check.gd. No CDN or server needed.
const fs=require('fs');
const read=p=>fs.readFileSync(p,'utf8');
const js=['web/hints.js','web/layout.js','web/play.js','web/draw.js','web/start.js'].map(read).join('\n');
const art=['icons','skin','picnic','bench','case','cards'].map(id=>'data:image/webp;base64,'+fs.readFileSync('art/'+id+'.webp').toString('base64'));
const data='const atlasURLs='+JSON.stringify(art)+';'+'const levels='+read('build/levels.json')+', strings='+read('strings.json')+';';
fs.writeFileSync('build/PerfectOrder.html',read('web/page.html').replace('/*bundle*/',()=>data+js));
