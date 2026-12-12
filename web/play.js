// Offline preview controller. Geometry comes from Godot's exported legal moves.
// Storing indexes alone prevents a saved profile from replacing the puzzle.
function createGame(levels, storage, tone) {
  const empty = () => Array(6).fill(-1);
  let state = {stage:1, moves:empty(), lang:0, rev:0};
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
    clear();
    save();
    if (ui.sound) tone(won()?880:m<0?330:590);
  }
  // First empty cell is the anchor. A tap on a packed item returns it to the tray.
  function cell(x,y) {
    return x>=44 && x<356 && y>=145 && y<457 ?
      Math.floor((x-44)/78)+4*Math.floor((y-145)/78) : -1;
  }
  function down(x,y) {
    ui.note=''; ui.hint=-1;
    if(ui.page>=0) {
      if(y<85) ui.page=-1;
      else if(y>=680) ui.page=(ui.page+(x<200?4:1))%5;
      else if(y>=90 && y<664) {
        state.lang=ui.page*14+Math.floor((y-90)/82)*2+Number(x>=200);
        ui.page=-1;save();
      }
      return;
    }
    if (y<65) {
      if (x>330) { ui.page=Math.floor(state.lang/14); }
      if (x<70) { ui.sound=!ui.sound; if(ui.sound) tone(550); }
      return;
    }
    if (won()) {
      if(y>=680) {
        state.stage=state.stage%levels.length+1;
        state.moves=empty(); history.length=0; clear(); save();
      }
      return;
    }
    const c=cell(x,y);
    if(c>=0) {
      const old=state.moves.findIndex((m,i)=>m>=0 && (level().tables[i][m] & (1<<c)));
      if(old>=0) place(old,-1);
      else if(ui.pick>=0) place(ui.pick,c+ui.turn*16);
    } else if(x>=20 && x<380 && y>=502 && y<674) {
      const i=Math.floor((x-20)/120)+3*Math.floor((y-502)/86);
      if(state.moves[i]>=0) return;
      ui.turn=ui.pick===i?1-ui.turn:0; ui.pick=i; ui.drag={x,y};
    } else if(y>=680) {
      if(x<140) ui.turn=1-ui.turn;
      else if(x<260) {
        if(history.length) { state.moves=history.pop(); clear(); save(); }
      } else {
        // A witness is a suggestion only. Highlight the conflicting piece first.
        const conflict=state.moves.findIndex((m,i)=>m>=0 && m!==level().solution[i]);
        if(conflict>=0) { clear(); ui.note='blocked'; ui.hint=state.moves[conflict]; ui.conflict=conflict; }
        else {
          ui.pick=state.moves.indexOf(-1);
          ui.hint=level().solution[ui.pick]; ui.turn=ui.hint>>4;
        }
      }
    }
  }
  function up(x,y) {
    const c=cell(x,y);
    if(ui.drag && c>=0) place(ui.pick,c+16*ui.turn);
    ui.drag=null;
  }
  return {state,ui,level,won,down,up,cell};
}
