// Assembles the single-file HTML build: code, data and every asset inline.
// Run: node web/build.js  -> preview/Picnic.html
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p));
const uri = (p, mime) => 'data:' + mime + ';base64,' + read(p).toString('base64');

const sprites = JSON.parse(read('art/sprites.json'));
const scenes = JSON.parse(read('art/scenes.json'));
const languages = JSON.parse(read('data/i18n/languages.json'));
const dicts = {};
for (const l of languages) dicts[l.code] = JSON.parse(read('data/i18n/' + l.code + '.json'));
const data = {
  levels: JSON.parse(read('data/levels.json')).levels,
  meta: JSON.parse(read('data/meta.json')),
  sprites,
  i18n: { languages, dicts }
};
const assets = {
  sprites: uri('art/sprites.webp', 'image/webp'),
  scenes: {},
  fonts: {},
  sfx: {},
  music: {}
};
for (const k of Object.keys(scenes)) assets.scenes[k] = uri('art/scenes/' + k + '.webp', 'image/webp');
for (const w of ['700', '800', '900']) assets.fonts[w] = uri('art/fonts/Nunito-' + w + '.ttf', 'font/ttf');
for (const f of fs.readdirSync(path.join(root, 'art/sfx')).filter(n => n.endsWith('.wav')).sort()) assets.sfx[f.replace('.wav', '')] = uri('art/sfx/' + f, 'audio/wav');

for (const m of ['home', 'play']) assets.music[m] = uri('art/music/' + m + '.mp3', 'audio/mpeg');
// Exact loop lengths: the MP3 decoder may add padding at the end.
data.musicLen = JSON.parse(read('art/music/loops.json'));
const code = ['engine', 'base', 'fx', 'board', 'live', 'screens', 'main'].map(n => read('web/' + n + '.js').toString()).join('\n');
const page = read('web/page.html').toString()
  .replace('/*DATA*/', () => 'window.GAME_DATA=' + JSON.stringify(data) + ';window.GAME_ASSETS=' + JSON.stringify(assets) + ';')
  .replace('/*CODE*/', () => code);
fs.mkdirSync(path.join(root, 'preview'), { recursive: true });
fs.writeFileSync(path.join(root, 'preview/Picnic.html'), page);
console.log('preview/Picnic.html', Math.round(page.length / 1024) + ' KB');
