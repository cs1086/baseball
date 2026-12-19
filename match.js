import {switchCamera,movement,reversed} from './ballpark.js';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const visible=(s,v)=>$(s).hidden=!v;
const keys=new Set(), move=[0,0];
let audio,wire,tip,roles,mode='',g,me,player,aim=[0,0],power=.45,pitchType='fast',glove=false,lastActive=false;
const isTouch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const buttons={bat:'揮棒',pitch:'投球',def:'接球',run:'滑壘'};
const pitchLabel={fast:'直球',curve:'曲球',change:'變速球'};
const clamp=(v,r=1)=>Math.max(-r,Math.min(r,v));
const changed=(el,v)=>{if(el.textContent!==String(v))el.textContent=v};
function setGlove(on){
  glove=on;
  $('#act').classList.toggle('down',on);
}
export function reset(){
  g=null;mode='';keys.clear();aim=[0,0];setGlove(false);move.fill(0);
  $('#say').hidden=true;$('#chatLog').replaceChildren();$('#stick i').style.transform='';
}
export function playSound(kind){
  if(!window.AudioContext)return;
  audio??=new AudioContext();
  if(audio.state==='suspended')audio.resume().catch(()=>{});
  const at=audio.currentTime;
  const notes={tap:[500,750],hit:[252,86,640],pitch:[280,155],catch:[155,90],end:[392,494,587,784],out:[330,247]}[kind];
  notes.forEach((hz,i)=>{
    const tone=audio.createOscillator(),volume=audio.createGain();
    const t=at+i*(kind==='end'?.13:kind==='hit'?.008:.045);
    tone.type=kind==='hit'?'triangle':'sine';
    tone.frequency.setValueAtTime(hz,t);tone.frequency.exponentialRampToValueAtTime(hz*(kind==='hit'?.24:1),t+.07);
    volume.gain.setValueAtTime(kind==='hit'?.28:.055,t);volume.gain.exponentialRampToValueAtTime(.0001,t+(kind==='end'?.4:.14));
    tone.connect(volume);volume.connect(audio.destination);tone.start(t);tone.stop(t+.51);
  });
}
function action(act,base){
  if(!g||g.phase==='over')return;
  wire({type:'input',act,base,aim,power,pitchType});
}
function mainAction(){
  if(mode==='def'){setGlove(true);action('catch');}
  if(mode==='bat'&&g.phase==='pitch'&&!g.swung)action('swing');
  if(mode==='pitch'&&g.phase==='ready'&&!g.winding)action('pitch');
  if(mode==='run')action('slide');
}
function release(){
  if(glove){setGlove(false);if(g)wire({type:'input',glove:false})}
}
function sight(){
  const ret=$('#reticle');
  ret.style.left=(1+aim[0])*50+'%';ret.style.top=(1-aim[1])*50+'%';
  ret.style.width=(mode==='pitch'?18:(1.28-power*.6)*78)+'%';
}
function point(e){
  const b=$('#zone').getBoundingClientRect();
  if(!b.width)return;
  const x=(e.clientX-b.left)/b.width*2-1,y=1-(e.clientY-b.top)/b.height*2;
  if(e.type==='pointermove'&&(Math.abs(x)>1.45||Math.abs(y)>1.45))return;
  aim=[clamp(x,1.43)*(reversed()?-1:1),clamp(y,1.43)];
  sight();
}
function choosePitch(type){
  pitchType=type;
  for(const el of all('[data-pitch]'))el.classList.toggle('on',el.dataset.pitch===type);
}
function outgoing(){
  if(!g||mode!=='def'&&mode!=='hold')return;
  const x=move[0]+Number(keys.has('d'))-Number(keys.has('a'));
  const y=move[1]+Number(keys.has('w'))-Number(keys.has('s'));
  if(x||y||glove||lastActive)wire({type:'input',move:movement(x,y),glove});
  lastActive=!!(x||y||glove);
}
function say(){
  $('#say').hidden=!$('#say').hidden;keys.clear();release();
  if(!$('#say').hidden)$('#say input').focus();
}
export function installGame(send,notice,names){
  wire=send;tip=notice;roles=names;
  $('#power input').oninput=e=>{power=e.target.value/100;$('#power b').textContent=e.target.value+'%';sight()};
  all('[data-pitch]').forEach(el=>el.onclick=()=>choosePitch(el.dataset.pitch));
  all('[data-base]').forEach(el=>el.onclick=()=>action('throw',+el.dataset.base));
  $('#act').onpointerdown=e=>{e.preventDefault();mainAction()};
  $('#act').onclick=e=>{if(e.detail===0)mainAction()};
  $('#back').onclick=()=>action('retreat');$('#forward').onclick=()=>action('advance');
  $('#scene').onpointermove=e=>{
    if(g&&!$('#zone').hidden&&(e.buttons||mode==='bat'&&e.pointerType==='mouse'))point(e);
  };
  $('#scene').onpointerdown=e=>{
    if(!g||$('#modal').open)return;
    if(!$('#zone').hidden)point(e);
    if((e.pointerType==='mouse'&&mode==='bat')||mode==='def')mainAction();
  };
  $('#camera').onclick=()=>{
    const alternate=switchCamera();
    tip(!alternate?'球員視角':mode==='pitch'?'投手視角':mode==='bat'?'廣角打擊視角':'全場視角');
  };
  $('#chat').onclick=say;
  $('#say').onsubmit=e=>{
    e.preventDefault();const input=$('#say input');
    if(input.value.trim())wire({type:'chat',text:input.value,teamOnly:$('#say select').value==='team'});
    input.value='';input.blur();say();
  };
  const stick=$('#stick');
  function drag(e){
    const r=stick.getBoundingClientRect();
    move[0]=clamp((e.clientX-r.left-r.width/2)/32);
    move[1]=clamp((r.top+r.height/2-e.clientY)/32);
    const norm=Math.max(1,Math.hypot(...move));move[0]/=norm;move[1]/=norm;
    $('#stick i').style.transform='translate('+move[0]*31+'px,'+-move[1]*31+'px)';
  }
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);drag(e);outgoing()};
  stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))drag(e)};
  stick.onlostpointercapture=()=>{move.fill(0);$('#stick i').style.transform='';outgoing()};
  const code=e=>({ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d'}[e.code]||e.key.toLowerCase());
  addEventListener('keydown',e=>{
    if(!g||$('#modal').open)return;
    const key=code(e);
    if(!$('#say').hidden){if(key==='escape')say();return;}
    if(key==='enter'){e.preventDefault();say();return;}
    if(key===' '||e.code.startsWith('Arrow'))e.preventDefault();
    if(key===' '&&!e.repeat)mainAction();
    if(key==='v'&&!e.repeat)$('#camera').click();
    if(['w','a','s','d'].includes(key)){
      keys.add(key);if(!e.repeat)outgoing();
      if(mode==='run'&&!e.repeat&&['w','s'].includes(key))action(key==='w'?'advance':'retreat');
      if(['bat','pitch'].includes(mode)){
        aim=[clamp(aim[0]+(key==='a'?-.18:key==='d'?.18:0)*(reversed()?-1:1),1.4),clamp(aim[1]+(key==='w'?.18:key==='s'?-.18:0),1.4)];sight();
      }
    }
    if(/^[1234]$/.test(key)&&!e.repeat){
      if(mode==='hold')action('throw',+key);
      if(mode==='pitch'&&key!=='4')choosePitch(['fast','curve','change'][+key-1]);
    }
  });
  addEventListener('keyup',e=>{keys.delete(code(e));if(e.code==='Space')release();outgoing()});
  addEventListener('blur',()=>{keys.clear();release();move.fill(0);outgoing()});
  addEventListener('pointerup',release);addEventListener('pointercancel',release);
  setInterval(outgoing,50);
  choosePitch('fast');
}
function radar(){
  const c=$('#radar').getContext('2d');
  c.clearRect(0,0,360,270);
  const dot=(x,y,r,color)=>{
    c.beginPath();c.arc(180+x*2.25,243-y*2.15,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  };
  c.lineWidth=3;c.strokeStyle='#c9e6ff91';
  c.beginPath();c.moveTo(180,243);c.lineTo(21,91);c.quadraticCurveTo(180,-43,339,91);c.closePath();c.stroke();
  c.beginPath();c.moveTo(136,201);c.lineTo(180,159);c.lineTo(224,201);c.stroke();
  for(const [x,y] of [[0,0],[19.4,19.4],[0,38.8],[-19.4,19.4]])dot(x,y,5,'#fff8');
  for(const p of [...g.players.filter(p=>p.team!==g.batting),...g.runners]){
    if(p.id===me)dot(p.x,p.y,13,'#ffd439');
    dot(p.x,p.y,7,p.team===undefined?'#ff663a':'#62bdff');
  }
  if(g.landing)dot(g.landing.x,g.landing.y,10,'#ff8730');
  dot(g.ball.x,g.ball.y,5,'white');
}
export function paint(state,id,sound){
  const prev=g;g=state;me=id;
  player=g.players.find(p=>p.id===me);
  if(!player)return;
  const defense=g.batting!==player.team;
  const active=['play','throw','held'].includes(g.phase);
  const runner=g.runners.find(r=>r.id===id);
  const ended=g.phase==='over'||g.phase==='result';
  const nextMode=ended?'result':defense?g.pitcher===id&&!active?'pitch':g.holder===id?'hold':'def':runner?'run':g.batter===id&&!active?'bat':'watch';
  if(nextMode!==mode){
    if(mode==='def')release();
    mode=nextMode;
    if(mode==='pitch'||mode==='bat')aim=[0,0];
    sight();
  }
  if(sound&&prev?.phase!==g.phase){
    const cue={over:'end',play:'hit',pitch:'pitch',held:'catch',result:'out'}[g.phase];
    if(cue)playSound(cue);
  }
  all('#runs>div').forEach((el,i)=>{changed(el.querySelector('b'),g.score[i]);el.classList.toggle('up',i===g.batting)});
  changed($('#diamond b'),g.inning+(g.batting?' ▼':' ▲'));
  all('#diamond i').forEach((el,i)=>el.classList.toggle('occupied',!!g.bases[i]));
  all('#counts>div').forEach((row,n)=>[...row.querySelectorAll('i')].forEach((el,i)=>el.classList.toggle('lit',[g.balls,g.strikes,g.outs][n]>i)));
  const batter=g.players.find(p=>p.id===g.batter);
  const role=defense?roles[player.pos][0]:g.batter===me&&!runner?'打擊':runner?'跑壘':'等待打擊';
  changed($('#identity b'),defense?player.pos:runner?'RUN':'BAT');
  changed($('#identity strong'),player.name+' · '+role);
  changed($('#identity small'),(player.team?'港灣藍隊':'烈日橘隊')+'　'+g.innings+' 局賽');
  changed($('#gameLog'),active?g.message:'打者　'+batter.name+(batter.bot?'  AI':'')+'　·　'+(defense?'守備':'進攻'));
  const selectable=mode==='bat'||mode==='pitch';
  $('#hud').classList.toggle('aiming',selectable);
  visible('#options',selectable);visible('#pitches',mode==='pitch');
  visible('#act',!!buttons[mode]);visible('#fieldActions',mode==='hold');visible('#baseActions',mode==='run'&&active);
  visible('#stick',isTouch&&['def','hold'].includes(mode));
  visible('#zone',selectable);visible('#beat',mode==='bat');
  visible('#target',g.phase==='pitch');
  visible('#radar',!selectable&&!ended);if(!selectable&&!ended)radar();
  visible('#banner',ended);if(ended)changed($('#banner'),g.message);
  if(buttons[mode])changed($('#act'),buttons[mode]+(isTouch?'':'  ␣'));
  $('#act').disabled=mode==='pitch'&&(g.phase!=='ready'||g.winding)||mode==='bat'&&(g.phase!=='pitch'||g.swung)||mode==='run'&&!active;
  if(g.phase==='pitch'){
    const {where,progress}=g.pitch;
    $('#target').style.cssText='left:'+(1+where[0])*50+'%;top:'+(1-where[1])*50+'%';
    $('#beat i').style.left=progress*84+'%';
  }else $('#beat i').style.left='0';
  const seconds=Math.ceil(g.duration-g.elapsed);
  const hint={
    pitch:g.winding?'投手準備出手！':g.phase==='ready'?'點選九宮格瞄準後投球　'+seconds+' 秒':pitchLabel[g.pitch?.type]+'  ·  投球中',
    bat:g.swung?'揮棒！':g.winding?'投手準備出手！':g.phase==='ready'?'瞄準來球，指針進入黃區時揮棒　'+seconds:'看準黃區揮棒！',
    def:isTouch?'搖桿移動　按住接球':'WASD 移動　按住空白鍵接球　1–4 傳壘',
    hold:'持球中！選擇傳球壘包　'+Math.max(0,g.duration-g.elapsed).toFixed(1),
    run:active?'前往'+(['本壘','一壘','二壘','三壘','本壘'][runner?.target])+'　·　接近壘包時滑壘':'觀察來球，準備跑壘',
    watch:'隊友打擊中　·　可切換視角觀戰'
  }[mode];
  visible('#hint',!!hint);
  if(hint&&!(mode==='def'&&g.landing))changed($('#hint'),hint);
}
