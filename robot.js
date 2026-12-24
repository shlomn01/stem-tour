// The robotics lab. The rovers in the arena are driven by campus.js; every screen here
// reads those same rovers, so what is plotted is what is on the floor.
// Geometry and light: build/blender/rooms/robot.py
import * as T from 'three';
import {openRoom,display,board,text,pill} from './room.js';

const {sin,cos,PI,min,max,floor,abs,hypot,atan2,acos}=Math,TAU=PI*2;
const mix=(a,b,k)=>a+(b-a)*k,ease=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
const FLEET=[['כתום','#fca121'],['כחול','#3aa0f0'],['ירוק','#2fc09a']],INK='#10263a',RED='#ff5b4a',GREEN='#47d17c';

/* Watches the real rovers and keeps the last twelve seconds of their speed. */
function telemetry(scene){
  const cars=[0,1,2].map(i=>({x:0,z:0,v:0,log:[]}));let last=null,store=0;
  const find=()=>{const g=scene.getObjectByName('robot');return [0,1,2].map(i=>g.children.find(c=>c.name==='robot-'+i))};
  let set=null;
  return {cars,read(t){
    set??=find();const dt=last===null?0:t-last;last=t;
    cars.forEach((c,i)=>{const p=set[i].position;if(dt>0&&dt<.2){const v=hypot(p.x-c.x,p.z-c.z)/dt*100;c.v=c.v?mix(c.v,v,.25):v}c.x=p.x;c.z=p.z});
    if(dt>0&&t-store>.1){store=t;for(const c of cars){c.log.push(c.v);if(c.log.length>120)c.log.shift()}}
  }};
}
const bend=c=>abs(c.x)>.425;

function race(b,f){
  const {x,w,h}=b;x.fillStyle='#0c1e2f';x.fillRect(0,0,w,h);
  text(x,'הזירה בזמן אמת',w-36,46,42,'#fff','right',800);
  // plan of the arena: same line, same positions
  const S=112,cx=214,cy=h/2+4,q=(X,Z)=>[cx-X*S,cy-Z*S];                 // as seen from the door
  const lane=(lw,c)=>{x.strokeStyle=c;x.lineWidth=lw;x.beginPath();x.moveTo(cx-.425*S,cy-.785*S);x.lineTo(cx+.425*S,cy-.785*S);x.arc(cx+.425*S,cy,.785*S,-PI/2,PI/2);x.lineTo(cx-.425*S,cy+.785*S);x.arc(cx-.425*S,cy,.785*S,PI/2,PI*1.5);x.stroke()};
  pill(x,cx-1.66*S,cy-1.26*S,3.32*S,2.52*S,14,'#16334b');lane(38,'#294a66');lane(3,'#dfeaf3');
  f.cars.forEach((c,i)=>{const [X,Y]=q(c.x,c.z);x.fillStyle=FLEET[i][1];x.beginPath();x.arc(X,Y,15,0,TAU);x.fill();x.strokeStyle='#fff';x.lineWidth=3;x.stroke()});
  f.cars.forEach((c,i)=>{
    const Y=104+i*92,slow=bend(c);x.fillStyle=FLEET[i][1];x.beginPath();x.arc(w-54,Y+20,14,0,TAU);x.fill();
    text(x,'רובוט '+FLEET[i][0],w-82,Y+21,31,'#fff','right',600);
    pill(x,w-560,Y+4,220,34,17,slow?'rgba(255,91,74,.22)':'rgba(71,209,124,.22)');text(x,slow?'מאט בפנייה':'מאיץ בישורת',w-450,Y+22,25,slow?'#ffb0a6':'#a8f2c4','center',600);
    text(x,c.v.toFixed(0)+' ס״מ/ש׳',w-590,Y+21,31,'#fff','right',700);
    pill(x,w-560,Y+50,524,12,6,'#1d3c56');const k=min(1,c.v/90)*524;pill(x,w-36-max(12,k),Y+50,max(12,k),12,6,FLEET[i][1]);
  });
  b.t.needsUpdate=true;
}
function graph(b,f){
  const {x,w,h}=b;x.fillStyle='#f4f6f6';x.fillRect(0,0,w,h);x.fillStyle=INK;x.fillRect(0,0,w,46);text(x,'מהירות לאורך המסלול',w-18,25,26,'#fff','right',700);
  const L=62,R=w-20,Tp=66,B=h-62,y=v=>B-(B-Tp)*min(1,v/90);
  x.strokeStyle='#d3dade';x.lineWidth=2;for(const v of [0,30,60,90]){x.beginPath();x.moveTo(L,y(v));x.lineTo(R,y(v));x.stroke();text(x,String(v),L-12,y(v)+2,20,'#5b6f7d','right',500)}
  f.cars.forEach((c,i)=>{x.strokeStyle=FLEET[i][1];x.lineWidth=5;x.lineJoin='round';x.beginPath();c.log.forEach((v,k)=>{const X=mix(L,R,(k+120-c.log.length)/119);k?x.lineTo(X,y(v)):x.moveTo(X,y(v))});x.stroke()});
  text(x,'כל שקע בגרף הוא פנייה',w-20,h-26,24,INK,'right',600);text(x,'ס״מ/ש׳',L-8,h-26,20,'#5b6f7d','left',500);b.t.needsUpdate=true;
}
function code(b,f){
  const {x,w,h}=b;x.fillStyle='#f3f1ea';x.fillRect(0,0,w,h);x.fillStyle=INK;x.fillRect(0,0,w,46);text(x,'הקוד של הרובוט הכתום',w-18,25,26,'#fff','right',700);
  const slow=bend(f.cars[0]),rows=[['לחזור תמיד','#2f9e63',0,230,1],['לעקוב אחרי הקו','#3d8fd6',1,280,1],['אם החיישן רואה אדום','#d98a1f',1,350,slow],['להאט ל־40','#d9407f',2,220,slow],['אם החיישן רואה ירוק','#d98a1f',1,350,!slow],['להאיץ ל־75','#d9407f',2,230,!slow]];
  rows.forEach(([s,c,d,bw,on],i)=>{const X=w-24-d*40,Y=62+i*55;x.globalAlpha=on?1:.45;pill(x,X-bw,Y,bw,47,10,c);text(x,s,X-18,Y+25,26,'#fff','right',600);x.globalAlpha=1;if(on&&i>1){x.strokeStyle='#ffd23a';x.lineWidth=5;x.beginPath();x.roundRect(X-bw,Y,bw,47,10);x.stroke()}});
  pill(x,22,72,170,150,14,INK);text(x,'חיישן צבע',107,98,22,'#cfe0ee','center',600);x.fillStyle=slow?RED:GREEN;x.beginPath();x.arc(107,164,36,0,TAU);x.fill();b.t.needsUpdate=true;
}
function town(b,on,saved){
  const {x,w,h}=b;x.fillStyle='#0f2a44';x.fillRect(0,0,w,h);text(x,'עיר חכמה',w-34,52,50,'#fff','right',800);
  text(x,'הפנסים נדלקים רק כשמכונית מתקרבת',w-34,116,33,'#a9cdea','right',500);
  for(let i=0;i<10;i++){const X=w-70-i*62,lit=on[i];x.fillStyle=lit?'#ffd45e':'#2a4d6c';x.beginPath();x.arc(X,192,lit?22:17,0,TAU);x.fill()}
  text(x,`${on.filter(Boolean).length} מתוך 10 דולקים`,w-34,262,33,'#fff','right',600);
  pill(x,34,34,250,h-68,20,'#173b5c');text(x,'חיסכון בחשמל',159,84,30,'#a9cdea','center',600);text(x,Math.round(saved*100)+'%',159,176,84,'#7ff0b0','center',800);b.t.needsUpdate=true;
}

export async function buildRobot(scene,renderer,R,zone){
  const S={race:board(1200,415),code:board(690,400),sense:board(690,400),city:board(930,330)};
  for(const b of Object.values(S)){b.t.generateMipmaps=false;b.t.minFilter=T.LinearFilter}
  const it=await openRoom(scene,renderer,R,zone,{look:'workshop',daylight:true,screens:{
    SCR_race:display(S.race.t,null),SCR_code:display(S.code.t,null,.9),SCR_sense:display(S.sense.t,null,.9),SCR_city:display(S.city.t,null)}});
  const {base,places,moving,env}=it,fleet=telemetry(scene);
  const lit=(c,rough=.5)=>new T.MeshStandardMaterial({color:c,roughness:rough,envMap:env,envMapIntensity:1.5});
  const stand=([x,y,z,a])=>{const g=new T.Group();g.position.set(x,z,-y);g.rotation.y=a;base.add(g);return g};

  /* The arm: base turn, shoulder, elbow, wrist. The tool always points straight down. */
  const A=places.dims,joint=['a0','a1','a2','a3'].map(n=>moving['MV_'+n]);
  for(let i=3;i>0;i--)joint[i-1].attach(joint[i]);
  const rest=joint.map(j=>j.quaternion.clone()),turn=new T.Quaternion(),X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0);
  const pose=(i,axis,a)=>joint[i].quaternion.copy(rest[i]).multiply(turn.setFromAxisAngle(axis,a));
  const reach=(yaw,f,z)=>{
    const h=z-A.shoulder,d=min(hypot(f,h),(A.upper+A.fore)*.998);
    const up=atan2(f,h)-acos((A.upper**2+d*d-A.fore**2)/(2*A.upper*d));
    const down=atan2(-(h-A.upper*cos(up)),f-A.upper*sin(up));
    pose(0,Y,yaw);pose(1,X,up);pose(2,X,down-up);pose(3,X,-down);
  };
  const cell=stand(places.arm[0]),cubes=[0xf2bf2a,0xd8372c,0x2f7bea].map(c=>{const m=new T.Mesh(new T.BoxGeometry(.05,.05,.05),lit(c));cell.add(m);return m});
  const slot=(side,k)=>{const x=side*.42,y=-.12+(k-1)*.09;return {x,y,yaw:atan2(x,-y),f:hypot(x,y)}};
  const LOW=.039,HOLD=.105,HIGH=.30,STEP=4;
  const sort=t=>{
    const n=((floor(t/STEP)%6)+6)%6,u=t/STEP-floor(t/STEP),k=n%3,go=n<3?-1:1;
    cubes.forEach((c,i)=>{const s=slot((n<3?i<k:i>=k)?1:-1,i);c.position.set(s.x,LOW,-s.y);c.rotation.y=0});
    const p=n%6,q=(p+5)%6,from=slot(q<3?1:-1,q%3),a=slot(go,k),b=slot(-go,k);
    const seg=(s,e)=>ease((u-s)/(e-s));
    let yaw=mix(mix(from.yaw,a.yaw,seg(0,.20)),b.yaw,seg(.42,.70)),f=mix(mix(from.f,a.f,seg(0,.20)),b.f,seg(.42,.70));
    const z=HIGH-(HIGH-LOW)*(seg(.20,.30)*(1-seg(.33,.43))+seg(.70,.80)*(1-seg(.84,.94)));
    reach(yaw,f,z+HOLD);
    if(u>.315){const c=cubes[k];if(u<.82){c.position.set(sin(yaw)*f,z,cos(yaw)*f);c.rotation.y=yaw-a.yaw}else c.position.set(b.x,LOW,-b.y)}
  };

  /* The town: four cars on the ring road; lamps answer to whoever is near. */
  const plan=stand(places.city[0]),W=.74,D=.30,r=.14,sx=2*(W-r),sy=2*(D-r),q=PI*r/2,LOOP=2*(sx+sy)+4*q;
  const road=(s,o)=>{
    s=((s%LOOP)+LOOP)%LOOP;const half=LOOP/2,flip=s>=half?-1:1;if(flip<0)s-=half;
    let x,y,a;
    if(s<sx){x=-(W-r)+s;y=-D;a=0}
    else if(s<sx+q){const k=(s-sx)/r;x=W-r+r*sin(k);y=-D+r-r*cos(k);a=k}
    else if(s<sx+q+sy){x=W;y=-(D-r)+(s-sx-q);a=PI/2}
    else{const k=(s-sx-q-sy)/r;x=W-r+r*cos(k);y=D-r+r*sin(k);a=PI/2+k}
    o.x=flip*x;o.y=flip*y;o.a=a+(flip<0?PI:0);return o;
  };
  const cars=new T.InstancedMesh(new T.BoxGeometry(.062,.022,.030),lit(0xffffff,.35),4),cabs=new T.InstancedMesh(new T.BoxGeometry(.032,.016,.026),lit(0x22303c,.2),4);
  [0xf2bf2a,0xd8372c,0xf4f4f0,0x2f7bea].forEach((c,i)=>cars.setColorAt(i,new T.Color(c)));
  const lamps=new T.InstancedMesh(new T.SphereGeometry(.0085,10,8),new T.MeshBasicMaterial(),10),pools=new T.InstancedMesh(new T.CircleGeometry(.075,20).rotateX(-PI/2),new T.MeshBasicMaterial({color:0xffc84a,transparent:true,opacity:.42,depthWrite:false}),10);
  for(const m of [cars,cabs,lamps,pools]){m.frustumCulled=false;plan.add(m)}
  const posts=[];for(const s of [-1,1])for(let i=0;i<5;i++)posts.push([-.52+i*.26,s*.335]);
  const M=new T.Matrix4(),E=new T.Matrix4(),o={},on=posts.map(()=>false),glow=posts.map(()=>0),ON=new T.Color(0xfff0b8),OFF=new T.Color(0x66727c),C=new T.Color();let saved=.7,before=null;
  posts.forEach(([x,y],i)=>lamps.setMatrixAt(i,M.makeTranslation(x,.110,-y)));
  const drive=t=>{
    const dt=before===null?0:max(0,min(.1,t-before));before=t;const at=[];
    for(let i=0;i<4;i++){
      road(t*.115+LOOP*i/4+.05*sin(t*.4+i*2),o);at.push([o.x,o.y]);
      M.makeRotationY(o.a).setPosition(o.x,.024,-o.y);cars.setMatrixAt(i,M);E.makeRotationY(o.a).setPosition(o.x,.042,-o.y);cabs.setMatrixAt(i,E);
    }
    posts.forEach(([x,y],i)=>{
      on[i]=at.some(([a,b])=>hypot(a-x,b-y)<.19);glow[i]=dt?mix(glow[i],on[i]?1:0,1-Math.exp(-dt*9)):+on[i];
      lamps.setColorAt(i,C.lerpColors(OFF,ON,glow[i]));pools.setMatrixAt(i,M.makeScale(max(.001,glow[i]),1,max(.001,glow[i])).setPosition(x,.0125,-y*.90));
    });
    saved=mix(saved,1-on.filter(Boolean).length/10,dt*.15);
    for(const m of [cars,cabs,lamps,pools])m.instanceMatrix.needsUpdate=true;lamps.instanceColor.needsUpdate=true;
  };
  const mill=moving.MV_mill,m0=mill.quaternion.clone(),Z=new T.Vector3(0,0,1);
  const live=t=>{fleet.read(t);sort(t);drive(t);mill.quaternion.copy(m0).multiply(turn.setFromAxisAngle(Z,t*2.4))};
  const go=it.play(live,[
    {on:'SCR_race',every:4,run:()=>race(S.race,fleet)},{on:'SCR_sense',every:9,run:()=>graph(S.sense,fleet)},{on:'SCR_code',every:12,run:()=>code(S.code,fleet)},{on:'SCR_city',every:12,run:()=>town(S.city,on,saved)}]);
  go.debug.fleet=fleet.cars;return go;
}
