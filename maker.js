// The makerspace: machines that really work through a job. Geometry and light come from
// build/blender/rooms/maker.py; the bracket on the screens is the one on the rover.
import * as T from 'three';
import {openRoom,display,board,text,pill} from './room.js';

const {sin,cos,PI,min,max,floor}=Math,TAU=PI*2;
const ease=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
const BLUE='#2f7bea',ORANGE='#f5832a',GREEN='#3fae66',INK='#14283c';
const PLASTIC=[0xf07a22,0x12a79f,0x2f7bea,0xf2bf2a,0xd8372c,0x4db36a,0xf1f1ec,0xf07a22];
const JOBS=['תושבת חיישן','גלגל שיניים','כיסוי סוללה','זרוע אחיזה','תושבת חיישן','ידית','מכסה','תושבת חיישן'];

/* Every printer runs the same kind of job at its own pace: print, cool, start again. */
const progress=(i,t)=>{const u=((t/(70+i*9)+i*.137)%1+1)%1;return min(1,u/.9)};

/* The laser's tool path: a row of ribs, a gear and the plate they sit on. */
const PATH=(()=>{
  const p=[],line=(...q)=>{q.forEach(([x,y],i)=>p.push([x,y,i>0]))};
  for(let k=0;k<3;k++){const x=70+k*105;line([x,70],[x+80,70],[x+80,96],[x+26,150],[x,150],[x,70])}
  const gear=[];for(let i=0;i<=96;i++){const a=i/96*TAU,r=i%8<4?88:72;gear.push([530+r*cos(a),190+r*sin(a)])}line(...gear);
  const hole=[];for(let i=0;i<=30;i++)hole.push([530+24*cos(i/30*TAU),190+24*sin(i/30*TAU)]);line(...hole);
  line([70,200],[375,200],[375,330],[70,330],[70,200]);
  for(let k=0;k<4;k++){const c=[];for(let i=0;i<=18;i++)c.push([110+k*75+14*cos(i/18*TAU),265+14*sin(i/18*TAU)]);line(...c)}
  let s=0;return p.map((q,i)=>{if(i)s+=Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])*(q[2]?1:.18);return [...q,s]});
})(),LONG=PATH.at(-1)[3];
const cut=t=>((t/64%1)+1)%1;

function bed(b,t){
  const {x}=b,w=720,h=440,at=min(1,cut(t)/.94)*LONG;x.setTransform(b.w/w,0,0,b.h/h,0,0);
  x.fillStyle='#0c1116';x.fillRect(0,0,w,h);
  x.strokeStyle='#1d262e';x.lineWidth=2;x.beginPath();for(let i=0;i<w;i+=12){x.moveTo(i,0);x.lineTo(i,h)}x.stroke();
  x.fillStyle='#c79a63';x.fillRect(34,32,w-68,h-64);
  x.strokeStyle='rgba(120,78,36,.20)';for(let i=0;i<9;i++){x.beginPath();x.moveTo(34,50+i*40);x.bezierCurveTo(240,40+i*42,420,64+i*38,w-34,50+i*40);x.stroke()}
  let head=[PATH[0][0],PATH[0][1]],on=false;
  x.strokeStyle='#2e1808';x.lineWidth=3;x.beginPath();
  for(let i=1;i<PATH.length;i++){
    const a=PATH[i-1],q=PATH[i];if(a[3]>at)break;
    const k=min(1,(at-a[3])/max(.001,q[3]-a[3])),X=a[0]+(q[0]-a[0])*k,Y=a[1]+(q[1]-a[1])*k;
    if(q[2]){x.moveTo(a[0],a[1]);x.lineTo(X,Y)}head=[X,Y];on=q[2]&&k<1;
  }
  x.stroke();
  x.fillStyle='#8f9aa3';x.fillRect(0,head[1]-46,w,13);x.fillStyle='#38434c';x.fillRect(head[0]-26,head[1]-62,52,46);x.fillStyle='#d23b2a';x.fillRect(head[0]-9,head[1]-22,18,14);
  if(on){
    const g=x.createRadialGradient(...head,1,...head,46);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.12,'rgba(170,215,255,.9)');g.addColorStop(1,'rgba(90,160,255,0)');
    x.fillStyle=g;x.fillRect(head[0]-46,head[1]-46,92,92);
    for(let i=0;i<5;i++){const v=(t*2.3+i*.2)%1;x.fillStyle=`rgba(220,225,230,${.16*(1-v)})`;x.beginPath();x.arc(head[0]+sin(i*7+t)*12*v,head[1]-46*v,5+16*v,0,TAU);x.fill()}
  }
  // the smoked acrylic lid
  x.fillStyle='rgba(24,60,96,.20)';x.fillRect(0,0,w,h);x.fillStyle='rgba(255,255,255,.055)';x.beginPath();x.moveTo(90,0);x.lineTo(250,0);x.lineTo(60,h);x.lineTo(-100,h);x.fill();
  b.t.needsUpdate=true;
}
function panel(b,t){
  const {x,w,h}=b,u=min(1,cut(t)/.94);x.fillStyle='#0d2238';x.fillRect(0,0,w,h);
  text(x,u<1?'חיתוך':'מוכן',w/2,34,34,'#fff');pill(x,18,66,w-36,20,10,'#24405e');pill(x,18,66,max(20,(w-36)*u),20,10,u<1?BLUE:GREEN);
  text(x,floor(u*100)+'%',w/2,122,42,'#bfe0ff');b.t.needsUpdate=true;
}
function farm(b,t){
  const {x,w,h}=b;x.fillStyle='#0f2135';x.fillRect(0,0,w,h);
  text(x,'חוות ההדפסה',w-34,42,40,'#fff','right',800);
  let done=0;for(let i=0;i<8;i++)done+=progress(i,t)>=1;
  text(x,`${8-done} מדפיסות · ${done} מוכנות`,34,42,28,'#9cc6f2','left',500);
  for(let i=0;i<8;i++){
    const c=i%4,r=i>>2,X=w-34-(c+1)*264-c*12+(c?0:0),Y=84+r*146,u=progress(i,t),ok=u>=1;
    pill(x,X,Y,264,132,14,ok?'#17472f':'#1a334f');
    x.fillStyle='#'+PLASTIC[i].toString(16).padStart(6,'0');x.beginPath();x.arc(X+236,Y+32,10,0,TAU);x.fill();
    text(x,JOBS[i],X+216,Y+33,25,'#fff','right',600);
    text(x,ok?'מוכן לבדיקה':`עוד ${max(1,Math.ceil((1-u)*(38+i*4)))} דק׳`,X+246,Y+74,23,ok?'#9ff0bd':'#a9c6e4','right',500);
    text(x,floor(u*100)+'%',X+20,Y+74,25,'#fff','left',700);
    pill(x,X+18,Y+102,228,12,6,'#0c1c2d');pill(x,X+18+228-max(12,228*u),Y+102,max(12,228*u),12,6,ok?GREEN:ORANGE);
  }
  b.t.needsUpdate=true;
}

/* The CAD view is the real part, turning; the overlay is the program around it. */
function drawing(){
  const s=new T.Scene();s.background=new T.Color(0xdfe8ef);
  const cam=new T.PerspectiveCamera(30,.79/.45,.1,50);cam.position.set(0,3.4,8.4);cam.lookAt(-.35,.95,0);
  s.add(new T.HemisphereLight(0xffffff,0x90a4b8,2.2));const l=new T.DirectionalLight(0xffffff,2.6);l.position.set(4,7,5);s.add(l);
  const grid=new T.GridHelper(12,24,0x9fb4c6,0xc3d1dc);s.add(grid);
  const g=new T.Group();s.add(g);g.position.x=-.35;
  const m=new T.MeshStandardMaterial({color:0xf5832a,roughness:.5}),edge=new T.LineBasicMaterial({color:0x5a2c0a});
  const add=(q,x,y,z)=>{const o=new T.Mesh(q,m);o.position.set(x,y,z);g.add(o);const e=new T.LineSegments(new T.EdgesGeometry(q,25),edge);e.position.copy(o.position);g.add(e);return [o,e]};
  add(new T.BoxGeometry(2.2,.32,1.8),0,.16,0);
  const plate=new T.Shape();plate.moveTo(-1.1,0);plate.lineTo(1.1,0);plate.lineTo(1.1,2.1);plate.lineTo(-1.1,2.1);
  for(const x of [-.5,.5]){const h=new T.Path();h.absarc(x,1.35,.3,0,TAU,true);plate.holes.push(h)}
  add(new T.ExtrudeGeometry(plate,{depth:.3,bevelEnabled:false}),0,.32,-.9);
  const rib=new T.Shape();rib.moveTo(0,0);rib.lineTo(1.3,0);rib.lineTo(0,1.5);
  const ribs=[-.95,.80].map(x=>add(new T.ExtrudeGeometry(rib,{depth:.15,bevelEnabled:false}),x,.32,-.6)).flat();for(const r of ribs)r.rotation.y=-PI/2;
  for(const [i,r] of ribs.entries())r.position.x+=i<2?.15:.15;
  return {s,cam,turn(t){g.rotation.y=.6+.55*sin(t*.35);const k=.35+.65*ease(sin(t*.5)*1.2+.6);for(const r of ribs)r.scale.set(k,k,1)}};
}
function cad(b,t){
  const {x,w,h}=b;x.clearRect(0,0,w,h);
  x.fillStyle=INK;x.fillRect(0,0,w,46);text(x,'תושבת חיישן · גרסה 4',w-20,24,25,'#fff','right',700);
  for(let i=0;i<6;i++){pill(x,16+i*42,9,30,28,6,i===floor(t/2)%6?ORANGE:'#35506b')}
  pill(x,w-236,62,220,214,12,'rgba(255,255,255,.92)');
  const k=.35+.65*ease(sin(t*.5)*1.2+.6);
  [['גובה צלע',(12+k*16).toFixed(1)+' מ״מ'],['עובי דופן','4.0 מ״מ'],['מילוי','35%'],['חומר','PLA']].forEach(([a,v],i)=>{text(x,a,w-32,92+i*48,22,'#4c6377','right',500);text(x,v,w-222,92+i*48,22,INK,'left',700)});
  pill(x,16,h-58,300,42,10,'rgba(20,40,60,.88)');text(x,'האם היא תחזיק בסיבוב?',166,h-36,24,'#fff');
  b.t.needsUpdate=true;
}
function steps(){
  const b=board(1240,190),{x,w,h}=b;x.fillStyle='#16385f';x.fillRect(0,0,w,h);
  ['משרטטים','בונים','בודקים','משפרים'].forEach((s,i)=>{
    const X=w-155-i*310;x.fillStyle=[ORANGE,'#f2bf2a','#17b3a8','#6db7ff'][i];x.beginPath();x.arc(X+112,h/2,30,0,TAU);x.fill();
    text(x,String(i+1),X+112,h/2+3,36,'#10243a','center',800);text(x,s,X+70,h/2+3,48,'#fff','right',700);
  });
  b.t.flipY=false;b.t.needsUpdate=true;return b.t;
}

export async function buildMaker(scene,renderer,R,zone){
  const rt=new T.WebGLRenderTarget(790,450,{samples:2,colorSpace:T.NoColorSpace});rt.texture.userData.target=rt;
  const S={bed:board(540,330),panel:board(200,160),farm:board(1160,403),cad:board(790,450)};
  const it=await openRoom(scene,renderer,R,zone,{look:'workshop',daylight:true,screens:{
    SCR_laser:display(S.bed.t,null,.95),SCR_lpanel:display(S.panel.t,null),SCR_farm:display(S.farm.t,null),SCR_cad:display(rt.texture,S.cad.t),
    ART_steps:new T.MeshBasicMaterial({map:steps()})}});
  for(const b of Object.values(S)){b.t.generateMipmaps=false;b.t.minFilter=T.LinearFilter}
  const {base,places,moving,env}=it;

  /* Printer insides: instanced, lit by a flat share of the baked light. */
  const n=places.printers.length,at=places.printers.map(([x,y,z,a])=>new T.Matrix4().makeRotationY(a).setPosition(x,z,-y));
  const inst=(g,c,count=n,rough=.5)=>{
    const m=new T.InstancedMesh(g,new T.MeshStandardMaterial({color:c,roughness:rough,envMap:env,envMapIntensity:1.5}),count);
    m.frustumCulled=false;base.add(m);return m;
  };
  const box=(w,h,d)=>new T.BoxGeometry(w,h,d);
  const plate=inst(box(.31,.010,.29),0x39424a),rail=inst(box(.35,.022,.022),0xaab2b8,n,.3),head=inst(box(.056,.075,.050),0x20262b),nozzle=inst(new T.ConeGeometry(.010,.022,12).rotateX(PI),0xd9a441,n,.3);
  const L=new T.Shape();L.moveTo(-.062,-.045);L.lineTo(.062,-.045);L.lineTo(.062,-.028);L.lineTo(-.040,.050);L.lineTo(-.062,.050);
  const G=new T.Shape();for(let i=0;i<=80;i++){const a=i/80*TAU,r=i%8<4?.066:.054;G[i?'lineTo':'moveTo'](r*cos(a),r*sin(a))}const hole=new T.Path();hole.absarc(0,0,.02,0,TAU,true);G.holes.push(hole);
  const up=g=>g.rotateX(-PI/2),grow=[L,G].map(q=>up(new T.ExtrudeGeometry(q,{depth:.15,bevelEnabled:false,curveSegments:16})));
  const kind=JOBS.map(j=>j==='תושבת חיישן'?0:1),parts=grow.map((g,k)=>inst(g,0xffffff,kind.filter(v=>v===k).length));
  const slot=kind.map((k,i)=>kind.slice(0,i).filter(v=>v===k).length);
  kind.forEach((k,i)=>parts[k].setColorAt(slot[i],new T.Color(PLASTIC[i])));
  const M=new T.Matrix4(),put=(m,i,k,x,y,z,s=1)=>{M.makeScale(1,s,1).setPosition(x,y,z).premultiply(at[i]);m.setMatrixAt(k,M)};
  const print=t=>{
    for(let i=0;i<n;i++){
      const u=progress(i,t),run=u<1,tall=kind[i]?.05:.14,y=.092+tall*u;
      // the head sweeps the part in two directions and lifts with each layer; it parks when done
      const a=t*(5.2+i*.23)+i,sx=run?.055*sin(a)+.012*sin(a*3.7):.13,sz=run?.040*sin(a*.37+i):-.09;
      put(plate,i,i,0,.086,0);put(parts[kind[i]],i,slot[i],0,.092,0,max(.004,tall*u/.15));
      put(rail,i,i,0,y+.062,sz-.018);put(head,i,i,sx,y+.060,sz+.012);put(nozzle,i,i,sx,y+.013,sz+.012);
    }
    for(const m of [plate,rail,head,nozzle,...parts])m.instanceMatrix.needsUpdate=true;
  };

  /* Router: walks the outline of the chassis plate. Turntable: spin up, hold, brake, reverse. */
  const gy=moving.MV_cnc_y,gx=moving.MV_cnc_x,rig=moving.MV_rig,y0=gy.position.clone(),x0=gx.position.clone(),ya=gy.rotation.y,r0=rig.rotation.y;
  const track=t=>{const u=(t/26%1+1)%1*4,k=u%1,s=floor(u),e=ease(k)*2-1;return [[e*.36,-.25],[.36,e*.25],[-e*.36,.25],[-.36,-e*.25]][s]};
  const spun=t=>{const u=(t%16+16)%16,v=u<8?u:16-u;return v<2?v*v/4*2.2:v<6?(v-1)*2.2:(5+(1-(8-v)*(8-v)/4))*2.2};
  const live=t=>{
    print(t);
    const [cx,cy]=track(t);
    gy.position.set(y0.x+sin(ya)*-cy,y0.y,y0.z+cos(ya)*-cy);
    gx.position.set(x0.x+cos(ya)*cx+sin(ya)*-cy,x0.y,x0.z-sin(ya)*cx+cos(ya)*-cy);
    rig.rotation.y=r0+spun(t);
  };
  const D=drawing();
  const show=t=>{D.turn(t);const o=renderer.getRenderTarget(),a=renderer.shadowMap.needsUpdate,m=renderer.toneMapping;renderer.toneMapping=T.NoToneMapping;renderer.shadowMap.needsUpdate=false;renderer.setRenderTarget(rt);renderer.render(D.s,D.cam);renderer.setRenderTarget(o);renderer.shadowMap.needsUpdate=a;renderer.toneMapping=m};
  return it.play(live,[
    {on:'SCR_laser',every:5,run:t=>bed(S.bed,t)},{on:'SCR_lpanel',every:30,run:t=>panel(S.panel,t)},{on:'SCR_farm',every:30,run:t=>farm(S.farm,t)},
    {on:'SCR_cad',every:4,run:show},{on:'SCR_cad',every:20,run:t=>cad(S.cad,t)}],[[D.s,D.cam,rt]]);
}
