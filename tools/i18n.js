// Compiles localization/<code>.txt (key=value lines) into data/i18n/<code>.json
// and data/i18n/languages.json, and checks that every language has every key
// with the same {placeholders} as the Ukrainian master.
// Run: node tools/i18n.js   (fails on a missing key or placeholder;
//      --partial skips languages whose file is not written yet)
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const RTL = ['ar', 'he', 'fa', 'ur'];

function parse(file) {
  const out = {};
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (!line.trim() || line.startsWith('#')) continue;
    const k = line.indexOf('=');
    if (k < 1) throw new Error(file + ': bad line ' + line);
    out[line.slice(0, k).trim()] = line.slice(k + 1).trim();
  }
  return out;
}
const holes = s => (s.match(/\{[a-z]+\}/g) || []).sort().join(',');

const langs = JSON.parse(fs.readFileSync(path.join(root, 'localization/languages.json'), 'utf8'));
const master = parse(path.join(root, 'localization/uk.txt'));
const keys = Object.keys(master);
fs.mkdirSync(path.join(root, 'data/i18n'), { recursive: true });
const problems = [];
const list = [];
for (const [code, name] of langs) {
  const file = path.join(root, 'localization', code + '.txt');
  if (!fs.existsSync(file)) { if (!process.argv.includes('--partial')) problems.push(code + ': missing file'); continue; }
  const dict = parse(file);
  for (const k of keys) {
    if (!(k in dict)) problems.push(code + ': missing ' + k);
    else if (holes(dict[k]) !== holes(master[k])) problems.push(code + ': placeholders differ in ' + k);
  }
  for (const k of Object.keys(dict)) if (!(k in master)) problems.push(code + ': unknown key ' + k);
  const ordered = {};
  for (const k of keys) if (k in dict) ordered[k] = dict[k];
  fs.writeFileSync(path.join(root, 'data/i18n', code + '.json'), JSON.stringify(ordered, null, 0) + '\n');
  list.push({ code, name, rtl: RTL.includes(code) });
}
fs.writeFileSync(path.join(root, 'data/i18n/languages.json'), JSON.stringify(list, null, 0) + '\n');

// Launcher name on Android: project.godot application/config/name_localized.
const ANDROID = { 'en-US': ['en'], 'en-GB': ['en_GB'], 'pt-PT': ['pt'], 'zh-Hans': ['zh', 'zh_CN'], 'zh-Hant': ['zh_TW', 'zh_HK'],
  nb: ['nb', 'no'], he: ['he', 'iw'], id: ['id', 'in'], fil: ['fil', 'tl'] };
const names = {};
for (const l of list) {
  const title = JSON.parse(fs.readFileSync(path.join(root, 'data/i18n', l.code + '.json'), 'utf8')).title;
  for (const k of ANDROID[l.code] || [l.code]) names[k] = title;
}
const gd = path.join(root, 'project.godot');
let proj = fs.readFileSync(gd, 'utf8').replace(/\nconfig\/name_localized=.*\n/, '\n');
const entries = Object.keys(names).sort().map(k => JSON.stringify(k) + ': ' + JSON.stringify(names[k])).join(', ');
proj = proj.replace(/(\nconfig\/name=.*\n)/, '$1config/name_localized={' + entries + '}\n');
fs.writeFileSync(gd, proj);
if (problems.length) { console.error('FAIL i18n\n' + problems.slice(0, 40).join('\n') + (problems.length > 40 ? '\n…' + (problems.length - 40) + ' more' : '')); process.exit(1); }
console.log('PASS i18n ' + list.length + ' languages × ' + keys.length + ' keys');
