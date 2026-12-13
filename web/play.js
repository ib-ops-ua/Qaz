// Offline preview controller. Geometry comes from Godot's exported legal moves.
// Storing indexes alone prevents a saved profile from replacing the puzzle.
function createGame(levels, storage, tone, lang=0) {
  const empty = () => Array(6).fill(-1);
  let state = {stage:1, moves:empty(), lang, rev:0};
  const ui = {page:-1,pick:-1, turn:0, hint:-1, note:'', drag:null, sound:true};
  const history = [];
  function occupancy(s) {
    if (!Number.isInteger(s.stage) || !levels[s.stage-1] ||
        !Array.isArray(s.moves) || s.moves.length!==6) return -1;
    let used=0;
    for (const [i,m] of s.moves.entries()) {
      if (m===-1) continue;
      const mask=levels[s.stage-1].tables[i][m];
      if (!Number.isInteger(m) || !mask || (mask & used)) return -1;
      used |= mask;
    }
    return used;
  }
  // Malformed or stale generations never take precedence over verified progress.
  for (let i=0;i<2;i++) {
    try {
      const s=JSON.parse(storage.getItem('picnic-v1-'+i) ?? 'null');
      if (s && Number.isSafeInteger(s.rev) && s.rev>state.rev &&
          Number.isInteger(s.lang) && s.lang>=0 && s.lang<70 && occupancy(s)>=0) state=s;
    } catch { ui.note='error'; }
  }
  const level=()=>levels[state.stage-1];
  const won=()=>occupancy(state)===65535;
  function save() {
    state.rev++;
    try { storage.setItem('picnic-v1-'+(state.rev%2),JSON.stringify(state)); }
    catch { ui.note='error'; }
  }
  function clear() {
    Object.assign(ui,{pick:-1,turn:0,hint:-1,drag:null,note:''});
  }
  function place(i,m) {
    const moves=state.moves.slice();
    moves[i]=m;
    if (occupancy({...state,moves})<0) { ui.note='bad'; return; }
    history.push(state.moves);
    state.moves=moves;
    recent=m<0?-1:i; protectedUntil=performance.now()+350;
    clear();
    save();
    if (ui.sound) tone(won()?880:m<0?330:590);
  }
  // First empty cell is the anchor. A tap on a packed item returns it to the tray.
  function cell(x,y) {
    return x>=44 && x<356 && y>=145 && y<457 ?
      Math.floor((x-44)/78)+4*Math.floor((y-145)/78) : -1;
  }
  // Resolve only painted targets. Pressing a gap, heading or empty tray is inert.
  let press=null,recent=-1,protectedUntil=0;
  function target(x,y){
    const inside=(l,t,w,h)=>x>=l&&x<l+w&&y>=t&&y<t+h;
    if(ui.page>=0){
      if(inside(336,20,48,50))return 'close';
      if(inside(16,683,110,54))return 'prev';
      if(inside(274,683,110,54))return 'next';
      for(let i=0;i<14;i++)if(inside(15+190*(i%2),94+82*(i>>1),180,72))return 'lang'+i;
      return '';
    }
    if(inside(280,13,46,46))return 'fold';
    if(inside(331,13,62,46))return 'locale';
    if(inside(12,13,50,46))return 'sound';
    if(won())return inside(24,687,352,53)?'advance':'';
    const c=cell(x,y);
    if(c>=0)return 'cell'+c;
    for(let i=0;i<6;i++)if(state.moves[i]<0&&inside(24+120*(i%3),505+86*Math.floor(i/3),112,77))return 'tray'+i;
    for(let i=0;i<3;i++)if(inside(24+120*i,687,112,52))return ['rotate','undo','hint'][i];
    return '';
  }
  function down(x,y){
    const key=target(x,y);
    press={key,before:{...ui},x,y};
    if(key.startsWith('tray')){
      const i=Number(key.slice(4));
      if(ui.pick!==i)clear();
      ui.pick=i;ui.drag={x,y};
    }
  }
  function cancel(){
    if(press)Object.assign(ui,press.before);
    press=null;ui.drag=null;
  }
  function move(x,y){
    if(!press)return;
    if(ui.drag)ui.drag={x,y};
    else if(Math.hypot(x-press.x,y-press.y)>16)cancel();
  }
  // Commit taps on release only. Only tray drags may end on a different target.
  function up(x,y){
    if(!press)return;
    const {key}=press, c=cell(x,y);
    if(ui.drag&&c>=0){
      press=null;ui.drag=null;ui.note='';ui.hint=-1;
      place(ui.pick,c+16*ui.turn);return;
    }
    if(!key||key!==target(x,y)||Math.hypot(x-press.x,y-press.y)>16)return cancel();
    const deselect=key.startsWith('tray') && press.before.pick===ui.pick;
    press=null;ui.drag=null;
    if(deselect)clear();
    if(key==='fold')return 'fold';
    if(key==='close')ui.page=-1;
    if(key==='prev'||key==='next')ui.page=(ui.page+(key==='prev'?4:1))%5;
    if(key.startsWith('lang')){state.lang=ui.page*14+Number(key.slice(4));ui.page=-1;save()}
    if(key==='locale')ui.page=Math.floor(state.lang/14);
    if(key==='sound'){ui.sound=!ui.sound;if(ui.sound)tone(550)}
    if(key==='advance'){
      state.stage=state.stage%levels.length+1;
      state.moves=empty();history.length=0;recent=-1;clear();save();
    }
    if(c>=0){
      const old=state.moves.findIndex((m,i)=>m>=0&&(level().tables[i][m]&(1<<c)));
      if(old>=0){
        if(old===recent&&performance.now()<protectedUntil)return;
        if(ui.pick>=0){ui.note='bad';return}
        place(old,-1);
      }else if(ui.pick>=0)place(ui.pick,c+ui.turn*16);
    }
    if(key==='rotate'&&ui.pick>=0){ui.turn=1-ui.turn;ui.note='';ui.hint=-1}
    if(key==='undo'&&history.length){state.moves=history.pop();recent=-1;clear();save()}
    if(key==='hint'){
      const advice=suggest(level(),state.moves);
      clear();
      if(advice.plan){
        ui.pick=state.moves.indexOf(-1);
        ui.hint=advice.plan[ui.pick];ui.turn=ui.hint>>4;
      }else if(advice.remove!==undefined){
        recent=-1;ui.note='blocked';ui.conflict=advice.remove;ui.hint=state.moves[ui.conflict];
      }
    }
  }
  return {state,ui,level,won,down,up,cell,cancel,move};
}
