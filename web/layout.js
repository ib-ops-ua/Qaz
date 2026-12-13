// Compact portrait reserves the full width for controls. Only the board shrinks.
// These transforms are inverted on input so visual margins never select a cell.
function panelTop(wide,compact,fold){return wide?44:fold===2?4:compact?70:158}
function layout(w,h,dpr=1,low=false,fold=0) {
  const wide=fold===1 || (!fold && w/h>=1.18);
  const compact=!fold && !wide && h/w<1.64;
  const width=wide?800:400, height=wide?500:fold===2?1040:compact?560:760;
  const scale=Math.min(w/width,h/height);
  const density=Math.min(low?1:2,Math.max(.5,scale*dpr));
  return {wide,compact,width,height,scale,density};
}
function logical(x,y,wide,menu,fold=0,compact=false) {
  const miss=[-1,-1];
  if(compact) {
    if(menu)y*=760/560;
    else if(y>=480)y+=200;
    else if(y>=344)y=502+(y-344)/.78;
    else if(y>=110){x=200+(x-200)/.61;y=110+(y-110)/.61}
  }
  if(fold===2) {
    const split=menu?418:502;
    if(y>=split && y<split+160)return miss;
    if(y>=split+160)y-=160;
  }
  if(!wide)return [x,y];
  if(!menu)return x>=400?(y<122?miss:[x-400,y+380]):[x,y];
  if(y<85)return [x<720?x-408:x-394,y];
  if(y>=420)return [x-200,y+254];
  const i=Math.floor((y-85)/82)*4+Math.floor(x/200);
  if(i>=14 || y>=413 || Math.abs(x%200-100)>90 || Math.abs((y-85)%82-41)>36)return miss;
  return [105+190*(i%2),130+82*(i>>1)];
}

// Preserve the v1 numeric locale order. Explicit overrides win on restore.
function languageFor(tag,catalog,fallback=1){
  const parts=tag.toLowerCase().replaceAll('_','-').split('-');
  let code=parts[0];
  if(code==='zh')code=parts.includes('hant')||(!parts.includes('hans')&&parts.some(v=>['tw','hk','mo'].includes(v)))?'zh-hant':'zh-hans';
  if(code==='en')code=parts.includes('gb')||parts.includes('uk')?'en-gb':'en-us';
  if(code==='pt'&&parts.includes('br'))code='pt-br';
  if(code==='pa'&&(parts.includes('arab')||(parts.includes('pk')&&!parts.includes('guru'))))return fallback;
  if(code==='sr'&&parts.includes('latn'))code='sr-latn';
  else if(code==='sr'&&parts.includes('me'))code='cnr';
  code=({no:'nb',iw:'he',in:'id',tl:'fil',pt:'pt-pt'})[code]||code;
  const index=catalog.findIndex(t=>t.id.toLowerCase()===code);
  return index<0?fallback:index;
}
