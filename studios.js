// The rooms built from the shared furniture (build/blender/rooms/common.py): what moves in
// each of them, and what its screens show. One builder per room, listed at the bottom.
import * as T from 'three';
import {openRoom,display,board,text,pill} from './room.js';

const {sin,cos,PI,min,max,floor,abs,hypot,atan2,exp,sqrt}=Math,TAU=PI*2;
const mix=(a,b,k)=>a+(b-a)*k,clamp=x=>min(1,max(0,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)},wrap=(a,n)=>((a%n)+n)%n;
const INK='#10263a',NIGHT='#0c1e2f',PAPER='#f4f6f6',ORANGE='#fca121',TEAL='#17b3a8',BLUE='#3aa0f0',GREEN='#47d17c',RED='#ff5b4a',YELLOW='#f2bf2a',MUTE='#5b6f7d';

/* A set of canvases with the filtering screens need. */
const boards=o=>{const S={};for(const k in o){S[k]=board(...o[k]);S[k].t.generateMipmaps=false;S[k].t.minFilter=T.LinearFilter}return S};
const fill=(b,c)=>{b.x.fillStyle=c;b.x.fillRect(0,0,b.w,b.h)};
const head=(b,s,c=INK,size=26)=>{b.x.fillStyle=c;b.x.fillRect(0,0,b.w,46);text(b.x,s,b.w-18,25,size,'#fff','right',700)};
const done=b=>{b.t.needsUpdate=true};
const curve=(x,pts,c,w=4)=>{x.strokeStyle=c;x.lineWidth=w;x.lineJoin=x.lineCap='round';x.beginPath();pts.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.stroke()};
const disc=(x,a,b,r,c)=>{x.fillStyle=c;x.beginPath();x.arc(a,b,r,0,TAU);x.fill()};
/* Block code. rows: [label, colour, indent, width, lit]. */
function blocks(b,title,rows,top=62,step=55){
  fill(b,'#f3f1ea');head(b,title);
  rows.forEach(([s,c,d,w,lit],i)=>{const X=b.w-24-d*40,Y=top+i*step;pill(b.x,X-w,Y,w,step-8,10,c);text(b.x,s,X-18,Y+step/2-2,26,'#fff','right',600);if(lit){b.x.strokeStyle='#ffd23a';b.x.lineWidth=5;b.x.beginPath();b.x.roundRect(X-w,Y,w,step-8,10);b.x.stroke()}});
}
const lit=(env,c,rough=.5,more={})=>new T.MeshStandardMaterial({color:c,roughness:rough,envMap:env,envMapIntensity:1.5,...more});
/* A group on one of the room's anchors, in three's axes. */
const stand=(base,[x,y,z,a])=>{const g=new T.Group();g.position.set(x,z,-y);g.rotation.y=a;base.add(g);return g};
const still=m=>{m.frustumCulled=false;m.castShadow=false;return m};
const M=new T.Matrix4(),C=new T.Color();

/* ------------------------------------------------------------------ drones */
async function drone(scene,renderer,R,zone){
  const S=boards({plan:[690,400],code:[690,400],track:[1130,642]});
  const g=document.createElement('canvas');g.width=g.height=64;{const x=g.getContext('2d');x.strokeStyle='#dfe9ee';x.lineWidth=3;x.beginPath();x.moveTo(0,0);x.lineTo(64,64);x.moveTo(64,0);x.lineTo(0,64);x.stroke()}
  const net=(w,h)=>{const t=new T.CanvasTexture(g);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(w/.11,h/.11);t.anisotropy=8;return new T.MeshBasicMaterial({map:t,transparent:true,opacity:.34,depthWrite:false})};
  const nets={NET_f:net(4.4,3.23),NET_b:net(4.4,3.23),NET_l:net(2.6,3.23),NET_r:net(2.6,3.23)};
  const it=await openRoom(scene,renderer,R,zone,{screens:{SCR_plan:display(S.plan.t,null,.95),SCR_code:display(S.code.t,null,.9),SCR_track:display(S.track.t,null),...nets}});
  for(const m of Object.values(nets))m.side=T.DoubleSide;
  const fleet=[0,1].map(()=>({x:0,y:0,z:0,px:0,pz:0,v:0,off:0,log:[]})),NAMES=[['כתום',ORANGE],['כחול',BLUE]],plan=[];
  for(let i=0;i<=80;i++){const v=i/80*TAU;plan.push([1.51*sin(v),.73*cos(v),1.58+.58*sin(v*2+.75)])}
  let craft=null,last=null,stored=0;
  const read=t=>{
    craft??=[0,1].map(i=>scene.getObjectByName('drone').children.find(c=>c.name==='quad-'+i));
    const dt=last===null?0:t-last;last=t;
    fleet.forEach((c,i)=>{
      const p=craft[i].position;if(dt>0&&dt<.2)c.v=mix(c.v,hypot(p.x-c.px,p.z-c.pz)/dt*100,.2);c.px=c.x=p.x;c.pz=c.z=p.z;c.y=p.y;
      const v=atan2(p.x/1.51,p.z/.73);c.phase=wrap(v/TAU,1);c.off=(p.y-(1.58+.58*sin(v*2+.75)))*100;
      if(t-stored>.1){c.log.push([p.x,p.z,p.y]);if(c.log.length>70)c.log.shift()}
    });
    if(t-stored>.1||t<stored)stored=t;
  };
  const above=(x,cx,cy,s)=>{                                  // plan view, as seen from the door
    curve(x,plan.map(([a,b])=>[cx-a*s,cy-b*s]),'rgba(255,255,255,.55)',3);
    for(const k of [-1,1]){x.strokeStyle=k<0?TEAL:ORANGE;x.lineWidth=8;x.beginPath();x.moveTo(cx+k*1.51*s-.42*s,cy);x.lineTo(cx+k*1.51*s+.42*s,cy);x.stroke()}
    fleet.forEach((c,i)=>{curve(x,c.log.map(([a,b])=>[cx-a*s,cy-b*s]),NAMES[i][1],5);disc(x,cx-c.x*s,cy-c.z*s,13,NAMES[i][1])});
  };
  const planning=()=>{
    const b=S.plan,x=b.x;fill(b,'#12304a');head(b,'הנתיב המתוכנן והטיסה בפועל');
    for(let i=0;i<9;i++){x.fillStyle='rgba(255,255,255,.05)';x.fillRect(40+i*76,56,2,b.h)}
    above(x,b.w/2,220,150);text(x,'לבן: התכנון. צבעוני: מה שנמדד',b.w-24,b.h-28,24,'#cfe3f2','right',500);done(b);
  };
  const program=()=>{
    const k=floor(fleet[0].phase*4)%4;
    blocks(S.code,'הקוד של הרחפן הכתום',[['להמריא לגובה 1.6 מ׳','#2f9e63',0,300],['לחזור תמיד','#d98a1f',0,220],['לעבור בטבעת הכתומה','#3d8fd6',1,320,k===0],['לרדת ולפנות','#3d8fd6',1,250,k===1],['לעבור בטבעת הטורקיז','#3d8fd6',1,320,k===2],['לעלות ולפנות','#3d8fd6',1,250,k===3]]);done(S.code);
  };
  const tracking=()=>{
    const b=S.track,x=b.x;fill(b,NIGHT);text(x,'מעקב טיסה',b.w-34,48,44,'#fff','right',800);
    pill(x,28,84,560,300,16,'#14324a');above(x,308,234,128);text(x,'מבט מלמעלה',308,408,26,'#9fc0d8','center',500);
    pill(x,28,436,b.w-56,180,16,'#14324a');text(x,'גובה, במטרים',b.w-48,462,24,'#9fc0d8','right',500);
    for(const m of [1,2]){const Y=600-m*56;x.fillStyle='rgba(255,255,255,.13)';x.fillRect(80,Y,b.w-130,2);text(x,String(m),60,Y,22,'#9fc0d8')}
    fleet.forEach((c,i)=>{
      curve(x,c.log.map(([,,h],k)=>[90+k*(b.w-150)/69,600-h*56]),NAMES[i][1],5);
      const Y=104+i*146;pill(x,616,Y-14,b.w-644,132,16,'#14324a');disc(x,b.w-62,Y+18,14,NAMES[i][1]);text(x,'רחפן '+NAMES[i][0],b.w-90,Y+19,32,'#fff','right',700);
      text(x,'גובה '+c.y.toFixed(1)+' מ׳',b.w-48,Y+62,29,'#fff','right',500);text(x,'מהירות '+(c.v/100).toFixed(1)+' מ׳/ש׳',b.w-240,Y+62,29,'#fff','right',500);
      text(x,'סטייה מהתכנון '+abs(c.off).toFixed(0)+' ס״מ',b.w-48,Y+98,27,abs(c.off)>4?'#ffce73':'#8ff0bb','right',600);
    });done(b);
  };
  const go=it.play(read,[{on:'SCR_track',every:7,run:tracking},{on:'SCR_plan',every:10,run:planning},{on:'SCR_code',every:26,run:program}]);
  go.debug.fleet=fleet;return go;
}

/* ------------------------------------------------------------------ physics */
async function physics(scene,renderer,R,zone){
  const S=boards({motion:[1200,526],fit:[690,400],osc:[300,230]});
  const tank=new T.ShaderMaterial({uniforms:{t:{value:0}},vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float t;varying vec2 q;void main(){vec2 p=(q-.5)*vec2(1.7,1.);float a=length(p-vec2(-.55,.16)),b=length(p-vec2(-.55,-.16));
      float w=sin(a*62.-t*7.)/(1.+3.2*a)+sin(b*62.-t*7.)/(1.+3.2*b);float c=smoothstep(-.9,1.1,w);
      gl_FragColor=vec4(mix(vec3(.03,.16,.34),vec3(.62,.92,1.),c*c*.9),1.);
      #include <colorspace_fragment>
    }`});
  const it=await openRoom(scene,renderer,R,zone,{screens:{SCR_motion:display(S.motion.t,null),SCR_fit:display(S.fit.t,null,.95),SCR_osc:display(S.osc.t,null),SCR_tank:tank}});
  const {base,places,env}=it,V0=1.12,LANES=[['חלק',.40,-.27,ORANGE],['שטיח',.98,.06,BLUE]],CYCLE=8;
  // every round differs a little, as repeated measurements do
  const slow=(lane,round)=>LANES[lane][1]*(1+.055*sin(round*2.4+lane*1.7)),dist=(l,r)=>V0*V0/2/slow(l,r);
  const at=(l,t)=>{const r=floor(t/CYCLE),u=wrap(t,CYCLE)-.6,a=slow(l,r),stop=V0/a,back=ease((u-5.6)/1.5);
    if(u<0)return {x:0,v:0,u,r};const s=min(u,stop);return {x:(V0*s-a*s*s/2)*(1-back),v:u<stop?V0-a*u:0,u,r}};
  const lanes=stand(base,places.lanes[0]),start=places.lane.start,cars=LANES.map(([, ,y,c])=>{
    const g=new T.Group(),shell=lit(env,c),dark=lit(env,0x20303e);lanes.add(g);
    const b=new T.Mesh(new T.BoxGeometry(.15,.035,.095),shell);b.position.y=.045;const top=new T.Mesh(new T.BoxGeometry(.07,.03,.06),dark);top.position.set(-.015,.077,0);
    const eye=new T.Mesh(new T.BoxGeometry(.012,.02,.05),new T.MeshBasicMaterial({color:0x9ffff4}));eye.position.set(.076,.05,0);g.add(b,top,eye);
    g.wheels=[];for(const x of [-.048,.048])for(const z of [-.052,.052]){const w=new T.Mesh(new T.CylinderGeometry(.026,.026,.018,16).rotateX(PI/2),dark);w.position.set(x,.026,z);const hub=new T.Mesh(new T.BoxGeometry(.030,.007,.020),shell);w.add(hub);g.add(w);g.wheels.push(w)}
    g.position.set(start,.012,-y);return g;
  });
  const N=12,bobs=stand(base,places.bobs[0]),ball=still(new T.InstancedMesh(new T.SphereGeometry(.028,20,14),lit(env,0xffffff,.25,{metalness:.1}),N)),cord=still(new T.InstancedMesh(new T.CylinderGeometry(.0018,.0018,1,5).translate(0,-.5,0),lit(env,0x394852),N));
  for(let i=0;i<N;i++)ball.setColorAt(i,C.setHSL(.05+.52*i/N,.85,.52));bobs.add(ball,cord);
  const swing=t=>{for(let i=0;i<N;i++){const p=40/(26+i),l=9.81*(p/TAU)**2,a=.30*cos(TAU*t/p),x=-.77+i*.14;
    ball.setMatrixAt(i,M.makeTranslation(x,-l*cos(a),l*sin(a)));cord.setMatrixAt(i,M.makeRotationX(-a).scale(new T.Vector3(1,l,1)).setPosition(x,0,0))}ball.instanceMatrix.needsUpdate=cord.instanceMatrix.needsUpdate=true};
  const live=t=>{tank.uniforms.t.value=t;swing(t);cars.forEach((g,l)=>{const s=at(l,t);g.position.x=start+s.x;for(const w of g.wheels)w.rotation.z=-s.x/.026})};
  const motion=t=>{
    const b=S.motion,x=b.x;fill(b,NIGHT);text(x,'אותה פקודה, מרחק עצירה אחר',b.w-34,48,42,'#fff','right',800);
    const L=80,Rr=720,B=460,Tp=104,X=s=>L+s/3.2*(Rr-L),Y=v=>B-v/1.25*(B-Tp);
    for(const v of [0,.5,1]){x.fillStyle='rgba(255,255,255,.14)';x.fillRect(L,Y(v),Rr-L,2);text(x,v.toFixed(1),L-14,Y(v),22,'#9fc0d8','right')}
    text(x,'מהירות (מ׳/ש׳) לאורך הזמן',Rr,B+36,24,'#9fc0d8','right',500);
    LANES.forEach(([n,,,c],l)=>{const s=at(l,t),a=slow(l,s.r),end=min(max(0,s.u),V0/a),pts=[];for(let k=0;k<=24;k++)pts.push([X(end*k/24),Y(V0-a*end*k/24)]);if(s.u>0){curve(x,pts,c,7);disc(x,...pts[24],10,c)}
      const Q=110+l*188;pill(x,756,Q,b.w-790,168,18,'#14324a');disc(x,b.w-66,Q+36,14,c);text(x,'משטח '+n,b.w-94,Q+37,32,'#fff','right',700);
      const d=at(l,wrap(t,CYCLE)<6.2?t:t-(wrap(t,CYCLE)-6.1)).x;text(x,(d*100).toFixed(0)+' ס״מ',b.w-60,Q+94,50,'#fff','right',800);
      for(let k=1;k<4;k++){const w=dist(l,s.r-k);pill(x,772,Q+14+k*36,105*w/1.7,22,6,c);text(x,(w*100).toFixed(0),772+105*w/1.7+26,Q+26+k*36,21,'#cfe3f2')}});
    text(x,'שלושת הסבבים הקודמים מוצגים משמאל לכל תוצאה',b.w-34,b.h-28,23,'#9fc0d8','right',500);done(b);
  };
  const fit=t=>{
    const b=S.fit,x=b.x,r=floor(t/CYCLE);fill(b,PAPER);head(b,'ממוצע של חמישה סבבים');
    LANES.forEach(([n,,,c],l)=>{const v=[1,2,3,4,5].map(k=>dist(l,r-k)*100),m=v.reduce((a,q)=>a+q)/5,Y=98+l*140;text(x,'משטח '+n,b.w-26,Y,27,INK,'right',700);
      pill(x,40,Y+24,b.w-80,44,10,'#dfe6e8');pill(x,40,Y+24,(b.w-80)*m/190,44,10,c);for(const q of v)disc(x,40+(b.w-80)*q/190,Y+46,7,INK);text(x,m.toFixed(0)+' ס״מ',52,Y,30,INK,'left',800)});
    text(x,'כל נקודה היא מדידה אחת',b.w-26,b.h-26,23,MUTE,'right',500);done(b);
  };
  const osc=t=>{const b=S.osc,x=b.x;fill(b,'#04181a');x.fillStyle='rgba(120,255,220,.16)';for(let i=1;i<8;i++)x.fillRect(i*38,0,1,b.h);for(let i=1;i<6;i++)x.fillRect(0,i*38,b.w,1);
    for(const [f,a,c,o] of [[3,60,'#ffe24a',0],[5+.6*sin(t*.3),34,'#4af2d0',1]]){const p=[];for(let i=0;i<=75;i++)p.push([i*4,115+a*sin(i/75*TAU*f+t*3*(1+o*.4))]);curve(x,p,c,3)}done(b)};
  return it.play(live,[{on:'SCR_motion',every:7,run:motion},{on:'SCR_fit',every:51,run:fit},{on:'SCR_osc',every:7,run:osc}]);
}

/* ------------------------------------------------------------------ chemistry */
const ELEMENTS='H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
function cell(z){                                             // column and row on the wall chart
  if(z===1)return [1,1];if(z===2)return [18,1];
  if(z<=4)return [z-2,2];if(z<=10)return [z+8,2];if(z<=12)return [z-10,3];if(z<=18)return [z,3];
  if(z<=36)return [z-18,4];if(z<=54)return [z-36,5];
  if(z<=56)return [z-54,6];if(z<=71)return [z-54,8.4];if(z<=86)return [z-68,6];
  if(z<=88)return [z-86,7];if(z<=103)return [z-86,9.4];return [z-100,7];
}
function family(z){const [c,r]=cell(z);if(r>8)return r<9?'#f0a8c8':'#d9a0dc';if([1,6,7,8,15,16,34].includes(z))return '#8fd48a';if(c===18)return '#9cc8f2';if(c===17)return '#7fe0d2';if(c===1)return '#ff9d86';if(c===2)return '#ffc875';if([5,14,32,33,51,52].includes(z))return '#c9d66a';if(c>12)return '#b9c6cf';return '#ffe08a'}
function chart(){
  const b=board(1380,744),x=b.x;fill(b,'#f7f5ee');text(x,'הטבלה המחזורית',b.w/2,46,50,INK,'center',800);
  ELEMENTS.forEach((s,i)=>{const [c,r]=cell(i+1),X=24+(c-1)*74,Y=92+(r-1)*66;pill(x,X,Y,70,62,8,family(i+1));text(x,String(i+1),X+7,Y+14,14,'#33424e','left',600);text(x,s,X+35,Y+38,28,INK,'center',700)});
  b.t.flipY=false;done(b);return b.t;
}
async function chemistry(scene,renderer,R,zone){
  const S=boards({meter:[260,140],compare:[1200,432]});
  const it=await openRoom(scene,renderer,R,zone,{screens:{SCR_meter:display(S.meter.t,null),SCR_compare:display(S.compare.t,null),ART_table:new T.MeshBasicMaterial({map:chart()})}});
  const {base,places,env}=it;
  const stir=stand(base,places.stir[0]),bar=new T.Mesh(new T.CapsuleGeometry(.007,.05,4,10).rotateZ(PI/2),lit(env,0xffffff,.3));bar.position.y=.126;stir.add(bar);
  const foam=still(new T.InstancedMesh(new T.SphereGeometry(.005,8,6),lit(env,0xeafff2,.2),26));stir.add(foam);
  const fall=stand(base,places.drip[0]),drop=new T.Mesh(new T.SphereGeometry(.0055,12,10),lit(env,0xf04766,.15));fall.add(drop);
  const live=t=>{
    bar.rotation.y=-t*9;
    for(let i=0;i<26;i++){const a=i*2.4-t*(2.2-.03*i),r=.012+.045*((i*.618)%1),s=.5+.7*((i*.37+t*.6)%1);foam.setMatrixAt(i,M.makeScale(s,s,s).setPosition(r*cos(a),.121+.002*sin(t*3+i),r*sin(a)))}foam.instanceMatrix.needsUpdate=true;
    const u=wrap(t,1.5);drop.position.y=u<1?.238:.238-4.9*(u-1)**2;const s=u<1?.3+.7*u:1;drop.scale.set(s,s*(u<1?1:1.25),s);drop.visible=drop.position.y>.145;
  };
  const read=(s,t)=>[418+4*sin(t*1.3),912+7*sin(t*1.1+1)][s];
  const meter=t=>{const b=S.meter,x=b.x;fill(b,'#cfe6d2');const s=floor(t/5)%2;text(x,'דגימה '+'אב'[s],b.w-12,28,28,'#12301c','right',700);text(x,read(s,t).toFixed(0),b.w/2,76,62,'#12301c','center',800);text(x,'µS/cm',b.w/2,120,24,'#2c5a3a');done(b)};
  const compare=t=>{
    const b=S.compare,x=b.x;fill(b,NIGHT);text(x,'שתי דגימות שנראות זהות',b.w-34,46,42,'#fff','right',800);text(x,'נתוני הדגמה',40,46,22,'#7f9fb8','left',500);
    const k=min(5,floor(wrap(t,30)/4)+1);
    [['מוליכות (µS/cm)',[418,421,415,424,417],[912,905,918,909,914],1000],['חומציות (pH)',[7.2,7.1,7.2,7.3,7.2],[7.1,7.2,7.2,7.1,7.2],14]].forEach(([n,A,B,m],j)=>{
      const X=j?40:620,w=540;pill(x,X,90,w,276,18,'#14324a');text(x,n,X+w-22,122,29,'#cfe3f2','right',600);
      [A,B].forEach((v,l)=>{const Y=176+l*92,c=l?'#ff7a68':'#35c9bd';text(x,'אב'[l],X+w-32,Y+12,38,c,'center',800);pill(x,X+22,Y-10,w-96,44,10,'#0c2336');pill(x,X+22,Y-10,(w-96)*v[k-1]/m,44,10,c);for(let i=0;i<k;i++)disc(x,X+22+(w-96)*v[i]/m,Y+12,7,'#fff');text(x,String(v[k-1]),X+44,Y+13,27,'#fff','left',700)});
    });
    text(x,k<3?'ממשיכים למדוד לפני שמסיקים':'הפער במוליכות חוזר בכל מדידה, גם כשהחומציות דומה',b.w-34,b.h-30,28,'#ffe08a','right',600);done(b);
  };
  return it.play(live,[{on:'SCR_compare',every:34,run:compare},{on:'SCR_meter',every:20,run:meter}]);
}

/* ------------------------------------------------------------------ biology */
async function biology(scene,renderer,R,zone){
  const S=boards({c0:[500,340],c1:[500,340],water:[1200,432]});
  const it=await openRoom(scene,renderer,R,zone,{screens:{SCR_cells0:display(S.c0.t,null),SCR_cells1:display(S.c1.t,null),SCR_water:display(S.water.t,null)}});
  const {base,places,env}=it,tank=stand(base,places.tank[0]),F=9;
  const fishBody=new T.SphereGeometry(1,14,10).scale(.044,.020,.011),tail=new T.ConeGeometry(.018,.032,4).rotateZ(-PI/2).scale(1,1,.25).translate(-.050,0,0);
  const fish=still(new T.InstancedMesh(fishBody,lit(env,0xffffff,.3),F)),fins=still(new T.InstancedMesh(tail,lit(env,0xffffff,.3),F));
  for(let i=0;i<F;i++){C.set([0xff8a2a,0xffc23a,0xf4f4f0][i%3]);fish.setColorAt(i,C);fins.setColorAt(i,C)}tank.add(fish,fins);
  const air=still(new T.InstancedMesh(new T.SphereGeometry(.006,8,6),new T.MeshBasicMaterial({color:0xe6fbff,transparent:true,opacity:.7}),18));tank.add(air);
  const water=new T.Mesh(new T.BoxGeometry(1.42,.52,.46),new T.MeshBasicMaterial({color:0x59b9d6,transparent:true,opacity:.20,depthWrite:false}));water.position.set(0,.26,0);water.renderOrder=3;tank.add(water);
  const W=new T.Matrix4(),live=t=>{
    for(let i=0;i<F;i++){const w=(.32+.05*(i%4))*(i%2?1:-1),a=t*w+i*2.1,x=.56*sin(a),z=.13*cos(a)*(i%3?1:.6),y=.13+.036*i+.02*sin(t*.7+i),dir=atan2(.13*sin(a)*w,.56*cos(a)*w);
      M.makeRotationY(dir).setPosition(x,y,z);fish.setMatrixAt(i,M);W.makeRotationY(.45*sin(t*9+i*2));fins.setMatrixAt(i,M.multiply(W))}
    for(let i=0;i<18;i++){const u=(t*.22+i/18)%1,s=.5+u;air.setMatrixAt(i,M.makeScale(s,s,s).setPosition(.62+.018*sin(t*3+i*2),.02+u*.48,-.10+.018*cos(t*2.6+i)))}
    for(const m of [fish,fins,air])m.instanceMatrix.needsUpdate=true;
  };
  // leaf surface under the microscope: open pores on the watered leaf, shut on the thirsty one
  const cells=(b,dry)=>t=>{
    const x=b.x;fill(b,dry?'#d9cf96':'#bfe0a0');const sx=11*sin(t*.35),sy=7*cos(t*.28);
    for(let r=-1;r<6;r++)for(let c=-1;c<7;c++){const X=c*92+(r%2?46:0)+sx,Y=r*72+sy;x.strokeStyle=dry?'#a08b48':'#5f9a4c';x.lineWidth=5;x.fillStyle=dry?'#e4dba8':'#cfeab4';x.beginPath();for(let k=0;k<6;k++){const a=k*PI/3+PI/6,q=48+4*sin(k*3+r*2+c);k?x.lineTo(X+q*cos(a),Y+q*.9*sin(a)):x.moveTo(X+q*cos(a),Y+q*.9*sin(a))}x.closePath();x.fill();x.stroke();
      if((r*2+c*3+9)%4!==0)for(let k=0;k<(dry?4:8);k++){const a=k*TAU/(dry?4:8)+t*(dry?.12:.5)+c;disc(x,X+28*cos(a),Y+24*sin(a),6,dry?'#8f9a3a':'#2f8a3c')}
      else{const o=dry?2:9+3*sin(t*.5+r+c);x.fillStyle=dry?'#7d8a3c':'#3f9a48';x.beginPath();x.ellipse(X,Y,30,20,0,0,TAU);x.fill();x.fillStyle='#17301c';x.beginPath();x.ellipse(X,Y,20,o,0,0,TAU);x.fill()}}
    pill(x,b.w-250,b.h-54,236,42,10,'rgba(10,30,22,.82)');text(x,dry?'עלה צמא: פיוניות סגורות':'עלה רווי: פיוניות פתוחות',b.w-132,b.h-32,20,'#fff','center',600);done(b);
  };
  const compare=t=>{
    const b=S.water,x=b.x;fill(b,'#0e2a22');text(x,'מה קורה לעלה בלי השקיה?',b.w-34,46,42,'#fff','right',800);text(x,'נתוני הדגמה',40,46,22,'#8fb8a4','left',500);
    const L=70,Rr=780,B=372,Tp=92,k=1+wrap(t*.35,7.5),X=d=>L+d/7*(Rr-L),Y=v=>B-v/100*(B-Tp);
    for(const v of [0,50,100]){x.fillStyle='rgba(255,255,255,.14)';x.fillRect(L,Y(v),Rr-L,2);text(x,v+'%',L-10,Y(v),20,'#8fb8a4','right')}for(let d=0;d<8;d++)text(x,String(d),X(d),B+24,20,'#8fb8a4');text(x,'ימים',Rr+34,B+24,20,'#8fb8a4');
    const wet=d=>78+6*sin(d*TAU),dry=d=>80*exp(-d*.30)+4;for(const [f,c] of [[wet,'#35c9bd'],[dry,ORANGE]]){const p=[];for(let i=0;i<=40;i++){const d=7*i/40;if(d<=k)p.push([X(d),Y(f(d))])}if(p.length>1){curve(x,p,c,7);disc(x,...p.at(-1),10,c)}}
    [['עם השקיה','#35c9bd',wet,0],['בלי השקיה',ORANGE,dry,1]].forEach(([n,c,f,l],i)=>{const Q=88+i*150,d=min(7,k);pill(x,850,Q,b.w-884,136,18,'#17402f');disc(x,b.w-60,Q+34,13,c);text(x,n,b.w-86,Q+35,30,'#fff','right',700);text(x,'לחות '+f(d).toFixed(0)+'%',b.w-54,Q+92,36,'#fff','right',800);
      const droop=l?min(1,d/6):.05;x.strokeStyle=l?'#e3b64a':'#6ed06a';x.lineWidth=11;x.lineCap='round';x.beginPath();x.moveTo(890,Q+112);x.quadraticCurveTo(900,Q+30,950+10*droop,Q+34+62*droop);x.stroke()});
    done(b);
  };
  return it.play(live,[{on:'SCR_cells0',every:7,run:cells(S.c0,false)},{on:'SCR_cells1',every:7,run:cells(S.c1,true)},{on:'SCR_water',every:26,run:compare}]);
}

/* A photograph of a potted plant, drawn: dry droops, dim is a badly lit picture. */
function plant(x,X,Y,W,H,{dry=0,dim=0,seed=0}={}){
  x.save();x.beginPath();x.roundRect(X,Y,W,H,14);x.clip();
  const g=x.createLinearGradient(0,Y,0,Y+H);g.addColorStop(0,'#dfeff2');g.addColorStop(1,'#a9c6c4');x.fillStyle=g;x.fillRect(X,Y,W,H);x.fillStyle='#c9a77c';x.fillRect(X,Y+H*.84,W,H*.16);
  const cx=X+W/2,b=Y+H*.66,u=H/100;
  for(let i=0;i<9;i++){const s=i%2?1:-1,o=(.25+.75*((i*.37+seed*.13)%1))*s,top=b-u*(46-10*abs(o))*(1-.45*dry),ex=cx+o*u*(30+10*dry),ey=top+u*dry*34*abs(o)+u*8*abs(o);
    x.fillStyle=dry?['#d7b04c','#b9a24a','#a7923e'][i%3]:['#3f9a45','#2f8340','#56b053'][i%3];const nx=u*6;x.beginPath();x.moveTo(cx-nx*.3,b);x.quadraticCurveTo(cx+o*u*8-nx,top-u*6,ex,ey);x.quadraticCurveTo(cx+o*u*8+nx,top+u*2,cx+nx*.3,b);x.fill()}
  x.fillStyle='#d9693c';x.beginPath();x.moveTo(cx-u*16,b);x.lineTo(cx+u*16,b);x.lineTo(cx+u*12,b+u*22);x.lineTo(cx-u*12,b+u*22);x.fill();x.fillStyle='#c25a30';x.fillRect(cx-u*18,b-u*2,u*36,u*6);
  if(dim){x.fillStyle=`rgba(8,16,30,${.62*dim})`;x.fillRect(X,Y,W,H)}
  x.restore();
}
/* ------------------------------------------------------------------ data and AI */
async function vision(scene,renderer,R,zone){
  const S=boards({model:[1240,600],train:[690,400],data:[690,400],wrong:[1000,505]});
  const it=await openRoom(scene,renderer,R,zone,{screens:{SCR_model:display(S.model.t,null),SCR_train:display(S.train.t,null,.95),SCR_data:display(S.data.t,null,.95),SCR_wrong:display(S.wrong.t,null)}});
  // the photo, what it really is, and how sure each version of the model is that the plant is thirsty
  const SHOTS=[[{dry:0,dim:0,seed:1},.06,.05],[{dry:1,dim:0,seed:2},.93,.95],[{dry:0,dim:1,seed:3},.84,.12],[{dry:1,dim:1,seed:4},.95,.91]],LONG=6;
  const model=t=>{
    const b=S.model,x=b.x,u=wrap(t,LONG),i=floor(t/LONG)%4,[p,old,now]=SHOTS[i],k=ease((u-1.4)/1.3);fill(b,NIGHT);
    text(x,'צמא או סתם צילום חשוך?',b.w-36,50,46,'#fff','right',800);plant(x,b.w-480,100,440,440,p);
    if(u<2.7){const Y=100+440*wrap(u*.9,1);x.fillStyle='rgba(74,242,224,.75)';x.fillRect(b.w-480,Y,440,4)}
    [['המודל הראשון',old],['אחרי אימון נוסף',now]].forEach(([n,v],j)=>{const Y=100+j*226;pill(x,36,Y,690,210,20,'#14324a');text(x,n,700,Y+36,31,'#fff','right',700);
      const right=(v>.5)===!!p.dry;[['צמא',v,ORANGE],['בריא',1-v,GREEN]].forEach(([w,q,c],l)=>{const y=Y+68+l*46;text(x,w,700,y+17,28,'#cfe3f2','right',600);pill(x,150,y,440,34,9,'#0c2336');if(k>0)pill(x,150,y,max(10,440*q*k),34,9,c);text(x,(q*k*100).toFixed(0)+'%',60,y+18,27,'#fff','left',700)});
      if(u>3)text(x,right?'צדק':'טעה',700,Y+182,29,right?'#8ff0bb':'#ff9a8c','right',800)});
    text(x,(p.dry?'לפי הבדיקה בגינה: צמא':'לפי הבדיקה בגינה: בריא')+(p.dim?', צולם בחושך':''),b.w-260,572,27,'#ffe08a','center',600);done(b);
  };
  const train=t=>{
    const b=S.train,x=b.x,k=min(1,wrap(t,24)/18),L=60,W=560,Y=v=>352-v*2.5;fill(b,PAPER);head(b,'כמה תמונות זוהו נכון?');
    for(const v of [0,50,100]){x.fillStyle='#d3dcdf';x.fillRect(L,Y(v),W,2);text(x,v+'%',L-6,Y(v),18,MUTE,'right')}
    for(const [f,c] of [[e=>97-47*exp(-e*4.5),BLUE],[e=>86-38*exp(-e*3.6)+1.6*sin(e*25),ORANGE]]){const p=[];for(let i=0;i<=50*k;i++)p.push([L+W*i/50,Y(f(i/50))]);if(p.length>1)curve(x,p,c,6)}
    pill(x,300,250,16,16,4,BLUE);text(x,'תמונות שהמודל התאמן עליהן',b.w-76,258,20,INK,'right',500);pill(x,300,284,16,16,4,ORANGE);text(x,'תמונות חדשות',b.w-76,292,20,INK,'right',500);done(b);
  };
  let drawn=false;
  const data=()=>{if(drawn)return;drawn=true;const b=S.data,x=b.x;fill(b,PAPER);head(b,'ממיינים תמונות לאימון');
    for(let i=0;i<10;i++){const X=22+(i%5)*131,Y=62+floor(i/5)*166,dry=[0,1,0,1,1,0,1,0,0,1][i];plant(x,X,Y,120,122,{dry,dim:[0,0,1,0,1,0,0,1,0,1][i]*.8,seed:i});pill(x,X,Y+127,120,30,8,dry?ORANGE:'#2f9e63');text(x,dry?'צמא':'בריא',X+60,Y+143,20,'#fff')}done(b)};
  const wrong=t=>{
    const b=S.wrong,x=b.x;fill(b,'#f7f4ea');text(x,'איפה המודל טעה?',b.w-34,48,42,INK,'right',800);text(x,'נתוני הדגמה',36,48,21,MUTE,'left',500);
    text(x,'המודל אמר צמא',640,104,24,MUTE);text(x,'המודל אמר בריא',400,104,24,MUTE);const hot=floor(t/4)%4;
    [['באמת צמא',46,4],['באמת בריא',13,37]].forEach(([n,p,q],r)=>{const Y=128+r*140;text(x,n,b.w-40,Y+64,28,INK,'right',700);[[p,!r,530],[q,!!r,290]].forEach(([v,ok,X],c)=>{pill(x,X,Y,224,126,16,ok?'#bfe8cd':'#ffcfc2');text(x,String(v),X+112,Y+66,56,INK,'center',800);if(hot===r*2+c){x.strokeStyle=INK;x.lineWidth=6;x.beginPath();x.roundRect(X+3,Y+3,218,120,14);x.stroke()}})});
    text(x,'רוב הטעויות: צמחים בריאים שצולמו בחושך',b.w-34,454,31,'#b2452f','right',700);done(b);
  };
  return it.play(()=>{},[{on:'SCR_model',every:7,run:model},{on:'SCR_train',every:20,run:train},{on:'SCR_wrong',every:68,run:wrong},{on:'SCR_data',every:1020,run:data}]);
}

/* ------------------------------------------------------------------ media */
async function studioRoom(scene,renderer,R,zone){
  const S=boards({back:[640,360],view:[16,9],edit:[690,400],mix:[690,400]});
  const shot=new T.WebGLRenderTarget(640,360,{samples:4});shot.texture.userData.target=shot;
  const air=board(640,176);fill(air,'#2a0a0a');air.x.strokeStyle='#ff5a48';air.x.lineWidth=8;air.x.beginPath();air.x.roundRect(12,12,616,152,20);air.x.stroke();text(air.x,'מצלמים עכשיו',320,92,84,'#ff7a68','center',800);air.t.flipY=false;done(air);
  fill(S.view,'#18a83c');done(S.view);
  const it=await openRoom(scene,renderer,R,zone,{look:'workshop',screens:{SCR_out:display(S.back.t,shot.texture),SCR_view:display(S.view.t,shot.texture),SCR_edit:display(S.edit.t,null,.95),SCR_mix:display(S.mix.t,null,.95),ART_air:new T.MeshBasicMaterial({map:air.t})}});
  const {base,places}=it;
  // Only the presenter is drawn for the monitor: a green screen that really is cut out.
  const inner=new T.Scene(),eye=new T.PerspectiveCamera(30,16/9,.3,12),twins=[];
  const who=it.update.debug.actors[0].getRoot();who.traverse(o=>{if(!o.isMesh)return;const m=o.isSkinnedMesh?new T.SkinnedMesh(o.geometry,o.material):new T.Mesh(o.geometry,o.material);if(o.isSkinnedMesh){m.bindMode='detached';m.bind(o.skeleton,o.bindMatrix)}m.frustumCulled=false;m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.matrixWorld=o.matrixWorld;inner.add(m);twins.push(m)});
  const c=places.cam,p=places.show;
  eye.position.set(c.x+.05,1.42,-c.y-.4).applyMatrix4(base.matrixWorld);eye.lookAt(new T.Vector3(p.x-.42,1.30,-p.y).applyMatrix4(base.matrixWorld));eye.updateMatrixWorld();
  const clear=new T.Color(),film=()=>{
    const old=renderer.getRenderTarget(),tone=renderer.toneMapping,au=renderer.shadowMap.needsUpdate,al=renderer.getClearAlpha();renderer.getClearColor(clear);
    renderer.shadowMap.needsUpdate=false;renderer.toneMapping=T.NoToneMapping;renderer.setClearColor(0,0);renderer.setRenderTarget(shot);renderer.clear();renderer.render(inner,eye);
    renderer.setRenderTarget(old);renderer.setClearColor(clear,al);renderer.toneMapping=tone;renderer.shadowMap.needsUpdate=au;
  };
  const picture=(b,t)=>{                                     // the graph the presenter is explaining
    const x=b.x,k=min(1,wrap(t,16)/11);const g=x.createLinearGradient(0,0,b.w,b.h);g.addColorStop(0,'#123c56');g.addColorStop(1,'#0c6a6a');x.fillStyle=g;x.fillRect(0,0,b.w,b.h);
    text(x,'למה הרובוט נעצר מאוחר?',b.w-26,38,33,'#fff','right',800);pill(x,22,74,330,226,14,'rgba(255,255,255,.10)');
    [['שטיח',.42,TEAL],['פרקט',.74,ORANGE],['אריח רטוב',1,RED]].forEach(([n,v,c],i)=>{const Y=94+i*66,q=ease(k*3-i);text(x,n,336,Y+9,20,'#dff3f6','right',600);pill(x,38,Y+22,296,22,7,'rgba(0,0,0,.25)');if(q>0)pill(x,38,Y+22,max(8,296*v*q),22,7,c)});
    pill(x,22,312,330,34,10,ORANGE);text(x,'דקה של הסבר, ניסוי אחד',187,330,20,INK,'center',700);done(b);
  };
  const edit=t=>{
    const b=S.edit,x=b.x,k=wrap(t*.06,1);fill(b,'#1b2130');pill(x,16,14,420,216,10,'#0d1119');x.drawImage(S.back.c,20,18,412,208);pill(x,450,14,226,216,10,'#262e41');
    ['פתיחה','הניסוי','הגרף','סיכום'].forEach((s,i)=>{pill(x,462,26+i*50,202,42,8,['#3b7dd8','#d98a1f','#2f9e63','#8b5cc7'][i]);text(x,s,652,48+i*50,22,'#fff','right',600)});
    [['#3b7dd8','#d98a1f','#2f9e63','#8b5cc7'],['#5a6a8a','#6a7a9a','#5a6a8a','#6a7a9a']].forEach((r,j)=>{let X=b.w-16;[150,220,170,118].forEach((w,i)=>{X-=w;pill(x,X+2,250+j*66,w-4,56,8,r[i]);if(j)for(let q=4;q<w-8;q+=7){const h=6+34*abs(sin(q*.7+i*3)*sin(q*.23));x.fillStyle='#cfe0ff';x.fillRect(X+q,250+66+28-h/2,4,h)}})});
    x.fillStyle='#ff5b4a';x.fillRect(b.w-16-658*k,242,4,136);done(b);
  };
  const mixer=t=>{
    const b=S.mix,x=b.x;fill(b,'#1b2130');head(b,'הפודקאסט','#5b3b86');const talk=[wrap(t,8)<4.2?1:.12,wrap(t+4,8)<4.2?1:.12];
    ['המראיינת','האורח','מוזיקה'].forEach((n,i)=>{const Y=66+i*108,g=i<2?talk[i]:.3;text(x,n,b.w-20,Y+20,23,'#fff','right',600);for(let q=0;q<78;q++){const h=3+62*g*abs(sin(q*.61+t*5+i*2)*sin(q*.17-t*2.3+i));x.fillStyle=['#f2bf2a','#35c9bd','#9a7be0'][i];x.fillRect(18+q*6.6,Y+52-h/2,4.4,h)}pill(x,b.w-140,Y+44,120,16,6,'#0d1119');pill(x,b.w-140,Y+44,max(8,120*g*(.75+.25*sin(t*9+i))),16,6,g>.5?GREEN:'#4b6a5a')});done(b);
  };
  return it.play(()=>{},[{on:'SCR_out',every:2,run:t=>{film();if(floor(t*8)%2===0)picture(S.back,t)}},{on:'SCR_view',every:3,run:film},{on:'SCR_edit',every:15,run:edit},{on:'SCR_mix',every:7,run:mixer}],[[inner,eye,shot]]);
}

/* ------------------------------------------------------------------ entrepreneurship */
async function venture(scene,renderer,R,zone){
  const S=boards({pitch:[1100,620]}),B=board(1220,670),x=B.x;fill(B,'#fbfaf5');text(x,'מערכת השקיה חכמה: מה הגננים צריכים?',B.w-34,48,44,INK,'right',800);
  const NOTES=[['מי המשתמשים?',['צוות הגינון','תלמידי הגינה','אב הבית'],'#ffe27a'],['מה מפריע להם?',['שוכחים להשקות','ערוגה אחת מוצפת','אין מי בחופש'],'#ffc2ad'],['מה ננסה?',['חיישן בכל ערוגה','ברז שנסגר לבד','הודעה לטלפון'],'#b5ead7'],['איך נדע שעבד?',['פחות מים בשבוע','העלים לא נובלים','הגננים מרוצים'],'#bcdcff']];
  NOTES.forEach(([h,n,c],i)=>{const X=B.w-34-(i+1)*288;text(x,h,X+278,112,29,'#33485a','right',700);if(i){x.fillStyle='#cfd8d8';x.fillRect(X+286,100,3,540)}n.forEach((s,j)=>{x.save();x.translate(X+140,218+j*160);x.rotate([-.03,.025,-.015][(i+j)%3]);x.shadowColor='rgba(0,0,0,.22)';x.shadowBlur=10;x.shadowOffsetY=5;pill(x,-122,-64,244,128,4,c);x.shadowColor='transparent';text(x,s,0,2,29,'#22313d','center',600);x.restore()})});
  B.t.flipY=false;done(B);
  const it=await openRoom(scene,renderer,R,zone,{screens:{SCR_pitch:display(S.pitch.t,null),ART_board:new T.MeshBasicMaterial({map:B.t})}});
  const {base,places,env}=it,N=places.drip.length*4,drops=still(new T.InstancedMesh(new T.SphereGeometry(.0045,8,6),lit(env,0x4aa8ff,.1),N));base.add(drops);
  const live=t=>{for(let i=0;i<N;i++){const [X,Y,Z]=places.drip[floor(i/4)],bed=floor(i/8),u=wrap(t*1.6+i*.25,1),on=floor(t/6)%3===bed?1:.0001;M.makeScale(on,on*1.3,on).setPosition(X,Z-.098*u*u,-Y);drops.setMatrixAt(i,M)}drops.instanceMatrix.needsUpdate=true};
  const pitch=t=>{
    const b=S.pitch,x=b.x,u=wrap(t,24),s=floor(u/8),k=ease(wrap(u,8)/2);
    if(s===0){fill(b,'#0f4f4a');text(x,'גינה שיודעת לבקש מים',b.w-50,86,56,'#fff','right',800);for(let i=0;i<3;i++)plant(x,b.w-50-(i+1)*330+20,150,310,310,{dry:0,seed:i+2});text(x,'שלוש ערוגות, שלושה חיישנים, ברז אחד לכל ערוגה',b.w-50,532,36,'#c8f2e6','right',600)}
    else if(s===1){fill(b,'#fff7e6');text(x,'מה גילינו בשבוע של ניסוי?',b.w-50,80,52,INK,'right',800);[['השקיה לפי שעון',100,'#8fa3ad'],['השקיה לפי חיישן',64,TEAL]].forEach(([n,v,c],i)=>{const Y=180+i*160;text(x,n,b.w-50,Y,38,INK,'right',700);pill(x,60,Y+34,b.w-110,70,14,'#e9dfc8');pill(x,60,Y+34,max(20,(b.w-110)*v/100*k),70,14,c);text(x,(v*k).toFixed(0)+' ליטר',84,Y+70,38,'#fff','left',800)});text(x,'נתוני הדגמה',60,560,26,MUTE,'left',500)}
    else{fill(b,'#3a2352');text(x,'מה נשפר בגרסה הבאה?',b.w-50,86,54,'#fff','right',800);['הגננים ביקשו כפתור עצירה ידני','החיישן בצל הראה פחות מדי מים','נבדוק שוב אחרי שבוע חם'].forEach((q,i)=>{const e=ease(wrap(u,8)-.3-i*.7);if(e>0){x.globalAlpha=e;pill(x,60,160+i*132,b.w-110,108,18,['#fca121','#17b3a8','#ff7a68'][i]);text(x,q,b.w-90,214+i*132,40,'#fff','right',700);x.globalAlpha=1}})}
    done(b);
  };
  return it.play(live,[{on:'SCR_pitch',every:8,run:pitch}]);
}

/* ------------------------------------------------------------------ staff room */
async function backstage(scene,renderer,R,zone){
  const S=boards({stock:[690,400],plan:[690,400],rooms:[1100,524]});
  const it=await openRoom(scene,renderer,R,zone,{screens:{SCR_stock:display(S.stock.t,null,.95),SCR_plan:display(S.plan.t,null,.95),SCR_rooms:display(S.rooms.t,null)}});
  const stock=t=>{const b=S.stock,x=b.x;fill(b,PAPER);head(b,'מלאי הציוד');[['סוללות לרחפנים',18,24],['גלילי הדפסה',9,12],['ערכות חיישנים',21,30],['משקפי מגן',34,36],['צלחות פטרי',16,60]].forEach(([n,a,q],i)=>{const Y=62+i*66,low=a/q<.4;text(x,n,b.w-22,Y+24,25,INK,'right',600);pill(x,90,Y+10,330,28,8,'#dfe6e8');pill(x,90,Y+10,330*a/q,28,8,low?RED:'#2f9e63');text(x,a+'/'+q,16,Y+25,22,INK,'left',700);if(low&&wrap(t,2)<1.2)text(x,'להזמין',254,Y+25,20,INK,'center',700)});done(b)};
  const plan=()=>{const b=S.plan,x=b.x;fill(b,PAPER);head(b,'עבודות ששמרנו להמשך','#0f6e66');['רובוט הסלאלום, קבוצה 3','דגם ההשקיה, גרסה 2','סרטון על חיכוך, לפני עריכה','רחפן בתיקון, חסר מדחף'].forEach((s,i)=>{const Y=64+i*82;pill(x,16,Y,b.w-32,70,12,'#fff');pill(x,b.w-38,Y+8,10,54,5,[ORANGE,TEAL,'#8b5cc7',RED][i]);text(x,s,b.w-56,Y+26,25,INK,'right',700);text(x,'מדף '+(i+2)+', '+['כחול','ירוק','צהוב','לבן'][i],b.w-56,Y+53,20,MUTE,'right',500)});done(b)};
  const rooms=t=>{const b=S.rooms,x=b.x,now=wrap(t*.012,1);fill(b,NIGHT);text(x,'מה מכינים היום?',b.w-34,48,42,'#fff','right',800);text(x,'לוח לדוגמה',36,48,22,'#7f9fb8','left',500);
    for(let h=8;h<=16;h+=2)text(x,h+':00',b.w-220-(h-8)*100,98,20,'#7f9fb8');
    [['פיזיקה',[[0,2,BLUE],[3.4,2.2,BLUE]]],['מייקרים',[[.5,3,ORANGE],[5,2.4,ORANGE]]],['רחפנים',[[1.6,2.4,TEAL]]],['ביולוגיה',[[0,1.6,GREEN],[4,3,GREEN]]],['אולפן',[[2.6,3.4,'#a07be0']]]].forEach(([n,e],i)=>{const Y=122+i*74;text(x,n,b.w-34,Y+30,28,'#fff','right',700);pill(x,40,Y,b.w-250,60,12,'#14324a');for(const [a,w,c] of e)pill(x,b.w-215-(a+w)*100,Y+6,w*100-6,48,10,c)});
    x.fillStyle='#ff5b4a';x.fillRect(b.w-215-now*820,112,5,380);done(b)};
  return it.play(()=>{},[{on:'SCR_rooms',every:68,run:rooms},{on:'SCR_stock',every:51,run:stock},{on:'SCR_plan',every:1530,run:plan}]);
}

export const STUDIOS={drone,media:studioRoom,lab_phys:physics,lab_chem:chemistry,lab_bio:biology,ai:vision,venture,support:backstage};
