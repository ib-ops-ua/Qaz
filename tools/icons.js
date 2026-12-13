// Package just the two active Blender UI sprites. Avoid decoding the 30
// obsolete stamps on low-memory phones. Original atlas stays available.
const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('fs');
async function pack(){
  const atlas=await loadImage(fs.readFileSync('art/miniatures.webp'));
  const icons=createCanvas(320,160);
  icons.getContext('2d').drawImage(atlas,320,800,320,160,0,0,320,160);
  fs.writeFileSync('art/icons.webp',icons.toBuffer('image/webp',94));
}
pack().catch(e=>{console.error(e);process.exitCode=1});
