import * as T from 'three';
import {buildStadium} from './stadium.js';
import {makePlayer} from './players.js';

const $=s=>document.querySelector(s);
const vec=(...args)=>new T.Vector3(...args);
const white=0xfffef0;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const dom=document.getElementById('scene');
const camera=new T.PerspectiveCamera(45,1,.08,900);
const scene=new T.Scene();
const portrait=new T.Scene();
const faceCam=new T.OrthographicCamera(-1,1,1,-1,.1,10);
const look=vec(),goal=vec(),center=vec();
let width,height,renderer,cardRenderer,park,defaultPositions,portraitModel;
const portraits=new Map();
let game,localId,selected='SS',side=1,lastPaint=0,prevSwing=0,thrower='',lastMode='',view=0;
const models=new Map(),dots=[];
let batMode=false;
const angle=new T.Vector3();
const directions={right:[1,0],up:[0,1]};

function light(world,shadow) {
  world.add(new T.HemisphereLight(0xfffaff,0xc7d4fa,1.8));
  const sun=new T.DirectionalLight(0xfff1d7,2.22);
  sun.position.set(-39,66,22);
  if(shadow){
    sun.position.z-=30;
    sun.target.position.z=-30;
    world.add(sun.target);
    sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-83,right:83,top:83,bottom:-83,near:.5,far:195});
    sun.shadow.mapSize.set(2048,2048);
    sun.shadow.bias=-.0002;
    sun.shadow.normalBias=.025;
  }
  world.add(sun);
}
function sky(){
  scene.fog=new T.Fog(0xbfe8fa,135,475);
  const globe=new T.Mesh(new T.SphereGeometry(720,40,25),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;
    void main(){float y=normalize(dir).y;
    vec3 a=mix(vec3(.63,.9,1.),vec3(.095,.59,1.),smoothstep(-.15,.08,y));
    vec3 c=mix(a,vec3(.009,.225,.78),smoothstep(.04,.49,y));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`
  }));
  scene.add(globe);
  const shape=new T.IcosahedronGeometry(1,1);
  const clouds=new T.InstancedMesh(shape,new T.MeshBasicMaterial({color:0xfffdf1,fog:false}),108);
  let n=0;
  for(let i=0;i<18;i++){
    const a=i*2.4;
    for(let j=0;j<6;j++){
      const d=new T.Object3D();
      d.position.set(Math.sin(a)*389+18*(j-2),29+i%5*19+Math.sin(j*.7)*8,Math.cos(a)*389+Math.cos(j)*9);
      d.scale.set(19,4+Math.abs(Math.sin(a+j*3.48))*11,19);
      d.updateMatrix();clouds.setMatrixAt(n++,d.matrix);
    }
  }
  scene.add(clouds);
}
function hoop(color,inner,outer){
  const mesh=new T.Mesh(new T.RingGeometry(inner,outer,56),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
  mesh.rotation.x=-Math.PI/2;scene.add(mesh);return mesh;
}
const meRing=hoop(0xffda26,.91,1.08),drop=hoop(0xff7832,1.74,2.12),edge=hoop(white,2.12,2.24);
const ball=new T.Mesh(new T.SphereGeometry(.105,16,12),new T.MeshBasicMaterial({color:white}));
const shadow=new T.Mesh(new T.CircleGeometry(.27,20),new T.MeshBasicMaterial({color:0x102d13,transparent:true,opacity:.5}));
shadow.rotation.x=-Math.PI/2;
scene.add(ball,shadow);
for(let i=0;i<7;i++){
  const m=new T.Mesh(ball.geometry,new T.MeshBasicMaterial({color:0xffe674,transparent:true,opacity:.66-i*.084}));
  scene.add(m);dots.push(m);
}
function teamPerson(team,pos) {
  const key=team+pos;
  if(!models.has(key)){
    const n=Object.keys(defaultPositions).indexOf(pos)+1;
    const player=makePlayer(team,n);
    player.root.visible=false;
    models.set(key,player);
    scene.add(player.root);
  }
  return models.get(key);
}
function updateCard(){
  if(!cardRenderer)return;
  if(portraitModel)portrait.remove(portraitModel.root);
  const key=side+selected;
  if(!portraits.has(key))portraits.set(key,makePlayer(side,Object.keys(defaultPositions).indexOf(selected)+1));
  portraitModel=portraits.get(key);
  portrait.add(portraitModel.root);
  portraitModel.update('portrait',0,0);
  const box=$('#portrait');
  const w=box.clientWidth,h=box.clientHeight;
  if(!w||!h)return;
  cardRenderer.setSize(w,h,false);
  const span=.60*Math.max(1,h/w);
  Object.assign(faceCam,{left:-span*w/h,right:span*w/h,top:span,bottom:-span});
  faceCam.position.set(0,1.46,4);
  faceCam.lookAt(0,1.42,0);
  faceCam.updateProjectionMatrix();
  cardRenderer.render(portrait,faceCam);
}
function resize(){
  width=window.innerWidth;height=window.innerHeight;
  renderer.setSize(width,height,false);
  camera.aspect=width/height;
  if(!game){updateCard();placeLobby();draw(performance.now(),true);}
}
function project(x,z,y) {
  angle.set(x,z,-y).project(camera);
  return [(angle.x+1)*width/2,(1-angle.y)*height/2,angle.z>1||angle.z< -1];
}
function placeLobby(){
  if(!width||game)return;
  const panel=$('#chooser').getBoundingClientRect();
  const mobile=matchMedia('(max-width: 940px) and (orientation:portrait)').matches;
  const availableW=mobile?width:panel.left;
  const availableH=mobile?panel.top:height;
  const f=Math.min((availableW-60)*1.38, availableH*1.26);
  camera.position.set(0,54,53);
  camera.lookAt(0,0,-39);
  camera.fov=2*Math.atan(height/2/f)*180/Math.PI;
  camera.setViewOffset(width,height,(width-availableW)/2, (height-availableH)/2 - availableH*.032, width,height);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  for(const [pos,[x,y]] of Object.entries(defaultPositions)){
    const el=$('#seat-'+pos);
    if(!el)continue;
    const [px,py]=project(x,2.3,y);
    const shift=pos==='3B'?-15:pos==='1B'?15:0;
    el.style.left=px+shift+'px';
    el.style.top=py-(mobile?4:8)+'px';
  }
}
export function choose(team,pos){
  const changed=side!==team||selected!==pos;
  selected=pos;side=team;
  if(!renderer)return;
  if(changed)updateCard();
  placeLobby();draw(performance.now(),true);
}
export function switchCamera(){view=(view+1)%2;lastMode='';return view;}
export const reversed=()=>lastMode==='mound';
export function movement(x,y){
  return [x*directions.right[0]+y*directions.up[0],x*directions.right[1]+y*directions.up[1]];
}
function track(g,me,dt){
  const live=['play','throw','held'].includes(g.phase);
  const offense=g.batting===me.team;
  const mine=g.batter===me.id;
  batMode=!live&&(mine||me.pos==='C'&&!offense||g.pitcher===me.id||offense&&!view);
  const mode=batMode?(view&&g.pitcher===me.id?'mound':'plate'):view?'overview':offense?'running':'field';
  const mobile=width<650;
  let fov=mobile?66:50;
  if(mode==='plate'){
    fov=mobile?65:43;
    goal.set(0,1.72,(mobile?4.3:3.9)+(view?.85:0));
    center.set(0,.98,-1.24);
  }else if(mode==='mound'){
    fov=mobile?58:38;
    goal.set(-1.14,2.4,-22.8);
    center.set(0,1,0);
  }else if(mode==='field'){
    const deltaX=me.x,deltaY=me.y;
    const base=defaultPositions[me.pos];
    const toward=me.pos==='C'?Math.PI:Math.atan2(base[0],base[1]);
    const dx=Math.sin(toward),dy=Math.cos(toward);
    const amount=live?Math.min(1,20/Math.max(1,Math.hypot(g.ball.x-deltaX,g.ball.y-deltaY))):0;
    const tx=deltaX+(g.ball.x-deltaX)*amount*.34;
    const ty=deltaY+(g.ball.y-deltaY)*amount*.34;
    const dist=live?15:8;
    center.set(tx-dx*(live?1:4),.8,-ty+dy*(live?1:4));
    goal.set(tx+dx*dist,live?15:6.6,-ty-dy*dist);
  }else if(mode==='running'){
    const r=g.runners.find(p=>p.id===me.id);
    const target=r||g.ball;
    const x=target.x*.8+g.ball.x*.2, y=target.y*.8+g.ball.y*.2;
    goal.set(x,24,22-y);center.set(x,.8,-y-3);
  }else{
    const x=g.ball.x*.55,y=clamp(g.ball.y*.53+13,21,68);
    goal.set(x,52,43-y);center.set(x,0,-y);
    fov=mobile?78:59;
  }
  const alpha=lastMode===mode?1-Math.exp(-dt*9):1;
  lastMode=mode;
  camera.position.lerp(goal,alpha);look.lerp(center,alpha);
  camera.fov=fov;
  camera.lookAt(look);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  const dir=camera.getWorldDirection(vec());dir.y=0;dir.normalize();
  directions.up=[dir.x,-dir.z];
  directions.right=[-dir.z,-dir.x];
  if(batMode){
    const [cx,cy]=project(0,.95,0);
    const size=Math.max(project(.30,.95,0)[0]-cx, Math.min(62,width*.135,height*.108));
    const zone=$('#zone');
    zone.style.cssText='left:'+cx+'px;top:'+cy+'px;width:'+size*2+'px;height:'+size*2.8+'px;transform:translate(-50%,-50%) scaleX('+(reversed()?-1:1)+')';
    $('#beat').style.top=cy+size*1.4+16+'px';
  }
}
function person(player,x,y,t,pose,progress,yaw,attack,dt,instant){
  const obj=player.root;
  const ox=obj.position.x,oy=-obj.position.z;
  const m=Math.hypot(x-ox,y-oy);
  const running=pose==='run'||(pose==='ready'||pose==='idle')&&m>.13&&m<4&&!instant;
  const elev=(Math.hypot(x,y-18.44)<1.76?.2:0);
  obj.position.lerp(vec(x,elev,-y),instant||m>4?1:1-Math.exp(-dt*27));
  obj.visible=true;
  const facing=running&&m>.018?Math.atan2(x-ox,oy-y):yaw;
  obj.rotation.y=facing;
  player.update(running?'run':pose,t,progress,attack);
}
function draw(now,force=false){
  if(!renderer||!width)return;
  const dt=Math.min(.1,(now-lastPaint)/1000);
  if(!game&&!force&&dt<.055)return;
  lastPaint=now;
  const t=now/1000;
  for(const p of models.values())p.root.visible=false;
  drop.visible=edge.visible=ball.visible=shadow.visible=meRing.visible=false;
  for(const m of dots)m.visible=false;
  if(!game){
    for(const [pos,[x,y]] of Object.entries(defaultPositions)){
      const p=teamPerson(side,pos);
      p.root.scale.setScalar(pos===selected?1.65:1.32);
      person(p,x,y,t,pos===selected?'cheer':'idle',0,pos==='C'?Math.PI:0,false,dt,true);
      if(pos===selected){
        meRing.visible=true;meRing.position.set(x,pos==='P'?.23:.135,-y);
        meRing.scale.setScalar(1.9+Math.sin(t*3)*.07);
      }
    }
  }else{
    const g=game; const me=g.players.find(p=>p.id===localId);
    if(!me)return;
    const result=g.phase==='result'||g.phase==='over';
    const hit=['play','throw','held'].includes(g.phase);
    const idle=g.phase==='ready';
    const faceHome=me.team!==g.batting;
    if(!result||!lastMode)track(g,me,dt);
    park.userData.setScore?.(g.score[1],g.score[0],g.inning);
    for(const p of g.players){
      const attack=p.team===g.batting;
      const batter=attack&&g.batter===p.id;
      const r=attack&&g.runners.find(rr=>rr.id===p.id);
      if(attack&&!r&&(!batter||hit||result&&!batMode))continue;
      if(!attack&&p.pos==='C'&&batMode&&!reversed())continue;
      const model=teamPerson(p.team,p.pos);
      model.root.scale.setScalar(1);
      const x=r?r.x:batter?-.935:p.x,y=r?r.y:batter?-.035:p.y;
      let yaw=Math.atan2(g.ball.x-x,y-g.ball.y);
      let pose='ready', progress=0;
      if(r){
        pose=r.sliding?'slide':'idle';
        if(r.sliding)yaw=[2.356,-2.356,-.785,.785][Math.floor(r.progress)]||0;
      }else if(batter){
        yaw=0;progress=(performance.now()-prevSwing)/490;
        pose=g.swung&&progress<1?'swing':'batter';
      }else if(p.id===g.pitcher&&(idle||g.phase==='pitch')){
        yaw=0;pose='pitch';
        progress=idle?clamp((g.elapsed-g.duration+.7)/.9,0,.69):Math.min(1,.72+g.elapsed*.98);
      }else if(p.pos==='C'&&!hit){pose='catcher';yaw=Math.PI;}
      else if(p.id===thrower&&g.phase==='throw'){
        pose='throw';progress=Math.min(1,.45+g.elapsed*1.4);
      }else if(p.glove||p.id===g.holder)pose='catch';
      if(result&&g.phase==='over'&&g.score[p.team]>g.score[1-p.team])pose='cheer';
      person(model,x,y,t,pose,progress,yaw,attack,dt,idle||force);
      if(p.id===localId&&!batMode){
        meRing.visible=true;meRing.scale.setScalar(1.14);
        meRing.position.copy(model.root.position);meRing.position.y+=.135;
      }
    }
    if(g.landing&&!result){
      drop.visible=edge.visible=true;
      drop.position.set(g.landing.x,.22,-g.landing.y);edge.position.copy(drop.position);
      drop.scale.setScalar(1+.1*Math.sin(t*9));edge.scale.copy(drop.scale);
    }
    if(!result&&!idle){
      ball.visible=shadow.visible=true;
      const b=g.ball;
      ball.position.set(b.x,b.z,-b.y);
      const dist=camera.position.distanceTo(ball.position);
      const scale=Math.max(.64,dist*.079);
      ball.scale.setScalar(scale);
      shadow.position.set(b.x,.118,-b.y);shadow.scale.setScalar(scale);
      if(!g.holder){
        for(let i=dots.length-1;i>=0;i--){
          const m=dots[i];
          m.visible=g.elapsed>.03*(i+1);
          m.scale.setScalar(scale*(.87-i*.095));
          m.position.copy(i?dots[i-1].position:ball.position);
        }
      }
    }
    if(faceHome&&g.phase==='play'&&g.landing){
      const distance=Math.hypot(g.landing.x-me.x,g.landing.y-me.y);
      $('#hint').textContent=distance<3.5?'按住空白鍵接球！':'移向橘圈  ·  距離 '+Math.round(distance)+' 公尺';
    }
  }
  renderer.render(scene,camera);
}
export function frame(g,id) {
  if(!g){
    game=null;lastMode='';view=0;
    if(renderer){resize();park.userData.setScore?.(0,0,1);}
    return;
  }
  if(g.swung&&!game?.swung)prevSwing=performance.now();
  if(g.phase==='throw'&&game?.holder)thrower=game.holder;
  if(!game){camera.clearViewOffset();lastMode='';}
  game=g;localId=id;
}
export function init(positions){
  defaultPositions=positions;
  renderer=new T.WebGLRenderer({canvas:dom,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  light(scene,true);sky();
  park=buildStadium(scene);
  light(portrait,false);
  const fill=new T.DirectionalLight(0xffedca,1.5);
  fill.position.set(2,1,4);
  portrait.add(fill);
  cardRenderer=new T.WebGLRenderer({alpha:true,antialias:true});
  cardRenderer.setPixelRatio(Math.min(devicePixelRatio,2));
  $('#portrait').append(cardRenderer.domElement);
  resize();
  window.addEventListener('resize',resize);
  function tick(now){requestAnimationFrame(tick);draw(now);}
  requestAnimationFrame(tick);
}
