// The gaming arena. Geometry and light are baked in Blender (build/blender/rooms/gaming.py);
// this module adds what has to be alive: the match itself, the screens, and the people.
import * as T from 'three';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {HEADROOM,ACCENT,baked,studio,board,text,pill,display,sight,prepare,models,image,reflections} from './room.js';

const {sin,cos,PI,abs,min,max,floor}=Math,TAU=PI*2;



/* ------------------------------------------------------------------ the match
   A real little game world: two teams of rovers carry energy cores from the middle to
   their own dock. Every monitor in the room is a camera in this one scene. */
function match(){
  const s=new T.Scene();s.background=(()=>{
    const c=document.createElement('canvas');c.width=4;c.height=128;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,128);
    g.addColorStop(0,'#123a6b');g.addColorStop(.55,'#2f8fa8');g.addColorStop(1,'#f0b178');x.fillStyle=g;x.fillRect(0,0,4,128);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})();s.fog=new T.Fog(0x4a9bb0,24,70);
  const sun=new T.DirectionalLight(0xffe6bd,4.2);sun.position.set(-9,10,5);sun.castShadow=false;
  s.add(sun,new T.HemisphereLight(0xa9ecff,0x24434a,1.7));
  const M=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.6,...o});
  const G=(c)=>new T.MeshBasicMaterial({color:c});
  const add=(g,m,x=0,y=0,z=0,p=s)=>{const q=new T.Mesh(g,m);q.position.set(x,y,z);p.add(q);return q};
  const hexes=[],top=new T.Object3D();
  for(let q=-6;q<=6;q++)for(let r=-6;r<=6;r++){
    const x=q*1.5,z=(r+q/2)*1.732,d=Math.hypot(x*.78,z);
    if(d<8.2)hexes.push([x,z,d]);
  }
  const tiles=new T.InstancedMesh(new T.CylinderGeometry(.965,.90,.7,6),M(0xffffff),hexes.length);
  hexes.forEach(([x,z,d],i)=>{
    top.position.set(x,-.35-(d>7?.12:0),z);top.rotation.y=PI/6;top.updateMatrix();tiles.setMatrixAt(i,top.matrix);
    const c=new T.Color(x<-6.2?0x1aa79f:x>6.2?0xe08a2c:(i*7%5===0)?0x7ec4b4:(i*3%7===0)?0x4f9ea6:0x64b0ae);tiles.setColorAt(i,c);
  });
  s.add(tiles);
  const rocks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),M(0x7a5f58,{flatShading:true}),46);
  for(let i=0;i<46;i++){
    const a=i*2.399,r=i<14?i*.42:13+i%7*2.1;
    top.position.set(cos(a)*r*1.1,i<14?-2.1-(14-i)*.16:-3+sin(i*5)*4,sin(a)*r);top.scale.setScalar(i<14?1.7:.5+i%4*.5);top.rotation.set(i,i*2,0);top.updateMatrix();rocks.setMatrixAt(i,top.matrix);
  }
  top.scale.setScalar(1);s.add(rocks);
  const walls=[];
  for(const [x,z,w] of [[-3,2.6,1.6],[3,-2.6,1.6],[-3,-3.4,1.1],[3,3.4,1.1],[0,5.1,1.8],[0,-5.1,1.8]]){
    const m=add(new T.BoxGeometry(w,.62,.42),M(0xd9e2e0),x,.31,z);m.rotation.y=x*.22;walls.push(m);
    add(new T.BoxGeometry(w+.02,.08,.44),G(x<0?0x27f0df:x>0?0xffa436:0xffffff),0,.18,0,m);
  }
  for(const g of [-1,1]){
    const c=g<0?0x27f0df:0xffa436;
    add(new T.CylinderGeometry(1.05,1.15,.12,32),M(0x2a3c44),g*7.4,.06,0);
    const ring=add(new T.TorusGeometry(.95,.07,8,40),G(c),g*7.4,.16,0);ring.rotation.x=PI/2;
    const beam=add(new T.CylinderGeometry(.9,.9,5,32,1,true),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.13,side:2,depthWrite:false,blending:T.AdditiveBlending}),g*7.4,2.5,0);beam.renderOrder=3;
  }
  const well=add(new T.TorusGeometry(1.0,.09,8,40),G(0xf4fbff),0,.05,0);well.rotation.x=PI/2;
  const bots=[];
  for(let i=0;i<4;i++){
    const g=new T.Group(),team=i<2?-1:1,c=team<0?0x17b3a8:0xf08c26;s.add(g);
    const body=add(new T.CapsuleGeometry(.30,.34,6,16),M(0xf2f1ea,{roughness:.35}),0,.44,0,g);body.rotation.x=PI/2;body.scale.set(1.08,1,.82);
    add(new T.BoxGeometry(.60,.10,.70),M(c),0,.30,0,g);
    const face=add(new T.SphereGeometry(.245,20,12),M(0x10242c,{roughness:.12}),0,.49,.24,g);face.scale.set(1,.68,.8);
    for(const e of [-1,1]){
      add(new T.SphereGeometry(.045,10,8),G(c),e*.09,.51,.425,g);
      for(const f of [-1,1]){const w=add(new T.CylinderGeometry(.155,.155,.12,18),M(0x25343a),e*.34,.155,f*.25,g);w.rotation.z=PI/2;add(new T.CylinderGeometry(.07,.07,.13,12),M(c),0,0,0,w)}
    }
    add(new T.CylinderGeometry(.012,.012,.3,6),M(0x889),.16,.82,-.16,g);add(new T.SphereGeometry(.035,8,6),G(c),.16,.98,-.16,g);
    const core=add(new T.IcosahedronGeometry(.19,1),G(0xfff3b0),0,.98,-.05,g);
    const sh=add(new T.CircleGeometry(.52,24),new T.MeshBasicMaterial({color:0x0b2a30,transparent:true,opacity:.42,depthWrite:false}),0,.015,0,g);sh.rotation.x=-PI/2;
    bots.push({g,core,team,k:i});
  }
  const cores=[0,1,2].map(i=>add(new T.IcosahedronGeometry(.21,1),G(0xfff3b0),cos(i*2.1)*.5,.45,sin(i*2.1)*.5));
  // Each rover loops dock -> middle -> dock on a smooth lane; period P, so scores are a pure function of time.
  const P=11,lane=[1.9,-2.0,2.1,-1.9],shift=[0,.47,.27,.76];
  const where=(b,t,v)=>{
    const u=((t/P+shift[b.k])%1+1)%1,a=u*TAU,h=cos(a);
    v.set(b.team*(3.95+3.35*h),0,lane[b.k]*sin(a)+.55*sin(2*a+b.k));return u;
  };
  const A=new T.Vector3(),B=new T.Vector3();
  const flash=[0,0],score=[0,0];
  const step=t=>{
    score[0]=score[1]=0;flash[0]=flash[1]=9;
    for(const b of bots){
      const u=where(b,t,A);where(b,t+.05,B);
      b.g.position.copy(A);b.g.rotation.y=Math.atan2(B.x-A.x,B.z-A.z);
      b.g.position.y=.02*sin(t*23+b.k);
      b.core.visible=u>.5;b.core.rotation.set(t,t*1.3,0);b.core.position.y=.98+.04*sin(t*5+b.k);
      const i=b.team<0?0:1;
      score[i]+=max(0,floor(t/P+shift[b.k]));flash[i]=min(flash[i],u*P);
    }
    cores.forEach((c,i)=>{c.position.y=.45+.09*sin(t*2.4+i*2);c.rotation.y=t+i});
    well.scale.setScalar(1+.05*sin(t*4));
  };
  const cams={
    main:new T.PerspectiveCamera(36,4.80/1.86,.1,90),p:[0,1,2,3].map(()=>new T.PerspectiveCamera(58,.60/.34,.1,80)),
    vr:new T.PerspectiveCamera(74,1.28/.72,.1,80),map:new T.PerspectiveCamera(34,.66/.375,.1,80)
  };
  const aim=t=>{
    // broadcast direction: a slow orbit with two cuts
    const c=cams.main,k=t%24;
    if(k<12){c.position.set(9.5*sin(t*.11),7.2,13.5);c.lookAt(0,.2,.4)}
    else if(k<18){where(bots[floor(t/24)%2],t,A);c.position.set(A.x*.6,2.6,A.z+6.6);c.lookAt(A.x*.8,.4,A.z)}
    else{c.position.set(-11.5,3.1,5.8);c.lookAt(1,.2,-.6)}
    cams.p.forEach((q,i)=>{
      const b=bots[i],r=b.g.rotation.y;
      B.set(b.g.position.x-sin(r)*2.5,1.75,b.g.position.z-cos(r)*2.5);
      if(!q.userData.on){q.position.copy(B);q.userData.on=1}else q.position.lerp(B,.22);
      q.lookAt(b.g.position.x+sin(r)*1.6,.55,b.g.position.z+cos(r)*1.6);
    });
    const v=cams.vr;v.position.set(1.7*sin(t*.23),1.55,4.1+.4*sin(t*.4));v.rotation.set(-.2+.08*sin(t*.6),.35*sin(t*.37),0,'YXZ');
    cams.map.position.set(-6.5,13.5,12);cams.map.lookAt(0,0,0);
  };
  // hands for the headset view only
  const hands=new T.Group();s.add(hands);
  for(const g of [-1,1]){const h=add(new T.CapsuleGeometry(.055,.16,4,10),M(0xf2f1ea),g*.32,-.26,-.62,hands);h.rotation.set(-1,0,-g*.25);add(new T.TorusGeometry(.07,.012,6,20),G(g<0?0x27f0df:0xffa436),0,.13,0,h)}
  const held=add(new T.IcosahedronGeometry(.10,1),G(0xfff3b0),.32,-.10,-.72,hands);
  hands.visible=false;
  return {scene:s,step,aim,cams,score,flash,where,bots,hands,held};
}

const TEAL='#18c9bd',AMB='#ffa02e',INK='rgba(6,20,28,.86)';

function broadcast(b,score,flash,t){
  const {x,w,h}=b;x.clearRect(0,0,w,h);
  pill(x,w/2-370,22,740,86,16,INK);
  x.fillStyle=TEAL;x.fillRect(w/2-370,38,10,54);x.fillStyle=AMB;x.fillRect(w/2+360,38,10,54);
  text(x,'טורקיז',w/2-225,66,40,'#d9fffb');text(x,'ענבר',w/2+225,66,40,'#fff0d8');
  const pop=i=>58+26*max(0,1-flash[i]*1.6);
  text(x,String(score[0]),w/2-92,67,pop(0),TEAL,'center',800);text(x,String(score[1]),w/2+92,67,pop(1),AMB,'center',800);
  const left=max(0,300-floor(t%300));text(x,floor(left/60)+':'+String(left%60).padStart(2,'0'),w/2,66,34,'#fff','center',600);
  pill(x,w-392,h-92,364,62,14,INK);text(x,'גמר ליגת בתי הספר',w-210,h-60,31,'#fff','center',600);
  const i=flash[0]<flash[1]?0:1;
  if(flash[i]<2.4){
    const k=min(1,flash[i]*4)*min(1,(2.4-flash[i])*4);x.globalAlpha=k;
    pill(x,w/2-230,122,460,70,16,i?AMB:TEAL);text(x,'ליבת אנרגיה נמסרה!',w/2,158,38,'#08222a','center',800);x.globalAlpha=1;
  }
  b.t.needsUpdate=true;
}
function hud(b,i,score,u){
  const {x,w,h}=b,c=i<2?TEAL:AMB;x.clearRect(0,0,w,h);
  pill(x,w/2-88,12,176,46,10,INK);text(x,String(score[0]),w/2-46,36,30,TEAL,'center',800);text(x,':',w/2,34,26);text(x,String(score[1]),w/2+46,36,30,AMB,'center',800);
  pill(x,18,h-54,220,34,8,INK);pill(x,24,h-48,208*(.35+.6*abs(cos(u*PI))),22,5,c);
  pill(x,w-116,h-116,98,98,49,INK);x.strokeStyle=c;x.lineWidth=3;x.beginPath();x.arc(w-67,h-67,44,0,TAU);x.stroke();
  x.fillStyle=TEAL;x.fillRect(w-102,h-70,8,8);x.fillStyle=AMB;x.fillRect(w-40,h-70,8,8);x.fillStyle='#fff';x.beginPath();x.arc(w-67+(i<2?-1:1)*(20+15*cos(u*TAU)),h-67+16*sin(u*TAU),5,0,TAU);x.fill();
  pill(x,18,14,176,34,8,u>.5?c:INK);text(x,u>.5?'לחזור לבסיס':'לאסוף ליבה',106,32,20,u>.5?'#08222a':'#fff','center',700);
  x.strokeStyle='rgba(255,255,255,.75)';x.lineWidth=2;x.beginPath();x.moveTo(w/2-12,h/2);x.lineTo(w/2-4,h/2);x.moveTo(w/2+4,h/2);x.lineTo(w/2+12,h/2);x.moveTo(w/2,h/2-12);x.lineTo(w/2,h/2-4);x.moveTo(w/2,h/2+4);x.lineTo(w/2,h/2+12);x.stroke();
  b.t.needsUpdate=true;
}
/* Level editor chrome: the live arena shows through the middle. */
function editor(b,t){
  const {x,w,h}=b;x.clearRect(0,0,w,h);
  x.fillStyle='#17262e';x.fillRect(0,0,w,40);x.fillRect(0,0,150,h);x.fillRect(w-190,0,190,h);x.fillRect(0,h-54,w,54);
  text(x,'עורך השלבים',w/2,21,21,'#dff','center',600);
  ['סלע','קיר','ליבה','בסיס','גשר'].forEach((s,i)=>{const on=i===floor(t/3)%5;pill(x,12,56+i*62,126,50,8,on?TEAL:'#263b45');text(x,s,75,82+i*62,22,on?'#062':'#cfe',undefined,600)});
  text(x,'חוקי המשחק',w-95,66,21,'#dff','center',600);
  [['מהירות',.5+.25*sin(t*.4)],['כוח משיכה',.62],['זמן סיבוב',.4+.2*sin(t*.23+1)],['ליבות',.3]].forEach(([s,v],i)=>{
    text(x,s,w-16,108+i*62,18,'#9fb8c0','right',500);pill(x,w-174,122+i*62,158,8,4,'#31474f');pill(x,w-174,122+i*62,158*v,8,4,AMB);x.fillStyle='#fff';x.beginPath();x.arc(w-174+158*v,126+i*62,8,0,TAU);x.fill()});
  const k=t%7/7;pill(x,166,h-38,w-372,22,5,'#263b45');x.fillStyle=TEAL;for(let i=0;i<9;i++)x.fillRect(180+i*43,h-34,26,14);x.fillStyle='#fff';x.fillRect(170+k*(w-384),h-42,3,30);
  const px=300+90*sin(t*.7),py=200+50*cos(t*.9);x.strokeStyle='#fff';x.lineWidth=2;x.setLineDash([7,5]);x.strokeRect(px-34,py-26,68,52);x.setLineDash([]);
  x.fillStyle='#fff';x.beginPath();x.moveTo(px+30,py+22);x.lineTo(px+30,py+46);x.lineTo(px+37,py+40);x.lineTo(px+48,py+40);x.fill();
  b.t.needsUpdate=true;
}
/* Block code: the rule the coder is changing. */
function blocks(b,t){
  const {x,w,h}=b;x.fillStyle='#f3f1ea';x.fillRect(0,0,w,h);x.fillStyle='#22343c';x.fillRect(0,0,w,40);text(x,'הקוד של הרובוט',w/2,21,21,'#fff','center',600);
  x.fillStyle='#dfe4e0';x.fillRect(w-120,40,120,h-40);
  [['אירועים',AMB],['תנועה','#3d8fd6'],['תנאים','#2fa565'],['חיישנים',TEAL]].forEach(([s,c],i)=>{x.fillStyle=c;x.beginPath();x.arc(w-26,76+i*50,9,0,TAU);x.fill();text(x,s,w-42,77+i*50,18,'#22343c','right',600)});
  const run=floor(t*1.6)%6,rows=[['כשהמשחק מתחיל',AMB,0,250],['לחזור תמיד','#2fa565',0,220],['אם יש ליבה קרובה','#2fa565',1,260],['לאסוף את הליבה','#3d8fd6',2,230],['לנסוע לבסיס','#3d8fd6',2,200],['אחרת: לחפש','#d9407f',1,210]];
  rows.forEach(([s,c,d,bw],i)=>{const X=w-150-d*34,Y=58+i*47;pill(x,X-bw,Y,bw,41,8,c);if(i===run){x.strokeStyle='#ffe14a';x.lineWidth=5;x.stroke()}text(x,s,X-16,Y+21,22,'#fff','right',600)});
  pill(x,22,h-150,190,128,10,'#22343c');text(x,'בדיקת משחק',117,h-128,18,'#cfe','center',600);
  x.strokeStyle=TEAL;x.lineWidth=3;x.beginPath();for(let i=0;i<=40;i++){const y=h-66-26*sin(i*.23+t)*(.4+i/60);i?x.lineTo(36+i*4,y):x.moveTo(36,y)}x.stroke();
  if(t%1<.55){x.fillStyle='#22343c';x.fillRect(w-150-34-268,58+2*47+6,3,29)}
  b.t.needsUpdate=true;
}
/* Two honest little arcade games, drawn at their native chunky resolution. */
function breaker(b,t){
  const {x,w,h}=b;x.imageSmoothingEnabled=false;x.fillStyle='#071a22';x.fillRect(0,0,w,h);
  const tri=(v,m)=>{v%=2*m;return v<m?v:2*m-v},n=floor(t*1.3)%40;
  for(let r=0;r<5;r++)for(let c=0;c<8;c++)if((c*5+r*3)%40>=n||r>3){x.fillStyle=['#18c9bd','#7fe0b0','#ffd75a','#ffa02e','#ff6f59'][r];x.fillRect(3+c*19.4|0,14+r*8,17,6)}
  const X=tri(t*61,w-6),Y=58+tri(t*47,48);x.fillStyle='#fff';x.fillRect(X|0,Y|0,4,4);x.fillStyle='#cff';x.fillRect(max(0,min(w-28,X-12))|0,h-9,28,4);
  x.fillStyle='#fff';x.font='700 9px monospace';x.textAlign='left';x.fillText(String(120+n*10).padStart(5,'0'),4,7);b.t.needsUpdate=true;
}
function runner(b,t){
  const {x,w,h}=b;x.imageSmoothingEnabled=false;x.fillStyle='#2b1c2e';x.fillRect(0,0,w,h);x.fillStyle='#ffb35a';x.beginPath();x.arc(112,44,22,0,TAU);x.fill();
  for(const [v,c,y,a] of [[9,'#6b3a4c',62,17],[22,'#8f4a45',78,11]]){x.fillStyle=c;for(let i=-1;i<6;i++){const X=i*40-(t*v)%40;x.beginPath();x.moveTo(X,h);x.lineTo(X+20,y-a*(((i+floor(t*v/40))%3+3)%3)/3);x.lineTo(X+40,h);x.fill()}}
  x.fillStyle='#1b1220';x.fillRect(0,100,w,20);x.fillStyle='#ffd75a';for(let i=0;i<9;i++)x.fillRect((i*22-(t*60)%22)|0,102,11,2);
  const u=(t*60)%150,X=165-u,j=X>18&&X<74?sin((74-X)/56*PI)*30:0;x.fillStyle='#ff6f59';x.fillRect(X|0,90,9,11);x.fillStyle='#fff';const y=88-j|0;x.fillRect(38,y,12,9);x.fillStyle='#18c9bd';x.fillRect(40,y-6,9,7);x.fillStyle='#111';const f=floor(t*10)%2*3;x.fillRect(38+f,y+9,3,3);x.fillRect(46-f,y+9,3,3);
  x.fillStyle='#fff';x.font='700 9px monospace';x.textAlign='left';x.fillText(String(floor(t*7)%99999).padStart(5,'0'),4,8);b.t.needsUpdate=true;
}
function marquee(title,c1,c2){
  const b=board(512,144),x=b.x,g=x.createLinearGradient(0,0,512,0);g.addColorStop(0,c1);g.addColorStop(1,c2);x.fillStyle=g;x.fillRect(0,0,512,144);
  text(x,title,256,76,86,'#fff','center',900);b.t.flipY=false;b.t.needsUpdate=true;return b.t;
}


/* ------------------------------------------------------------------ assembly */
export async function buildGaming(scene,renderer,assets,zone){
  const loader=models();
  const R=assets.gaming;
  const [room,light,carpet,oak,hdr,places,...rest]=await Promise.all([
    loader.loadAsync(R.room),image(R.light),image(R.carpet),image(R.oak),new RGBELoader().loadAsync(R.env),fetch(R.places).then(r=>r.json()),
    ...R.art.map(image),...R.cast.map(u=>loader.loadAsync(u))]);
  const art=rest.slice(0,R.art.length),cast=rest.slice(R.art.length);
  for(const t of [light,carpet,oak]){t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8}
  light.channel=1;light.wrapS=light.wrapT=T.ClampToEdgeWrapping;light.generateMipmaps=false;light.minFilter=T.LinearFilter;
  for(const t of art){t.colorSpace=T.SRGBColorSpace;t.anisotropy=8}

  const open=sight(zone),a=(zone.a[0]+zone.a[1])/2,base=new T.Group();base.name='gaming-arena';base.rotation.y=a-PI/2;scene.add(base);base.updateMatrixWorld();
  base.add(room.scene);

  const game=match();
  const rt=(w,h)=>{const t=new T.WebGLRenderTarget(w,h,{samples:2,colorSpace:T.NoColorSpace});t.texture.userData.target=t;return t};
  const feeds={main:rt(1152,446),p:[0,1,2,3].map(()=>rt(448,254)),vr:rt(640,360),map:rt(560,318)};
  const big=board(1280,496),huds=[0,1,2,3].map(()=>board(640,362)),dev=[board(660,375),board(660,375)],arc=[board(160,120),board(160,120)];
  for(const b of arc){b.t.magFilter=T.NearestFilter;b.t.generateMipmaps=false;b.t.minFilter=T.LinearFilter}
  const surf={
    SCR_main:display(feeds.main.texture,big.t,1.05),SCR_vr:display(feeds.vr.texture,null),
    SCR_dev0:display(feeds.map.texture,dev[0].t),SCR_dev1:display(dev[1].t,null,.86),SCR_arc0:display(arc[0].t,null),SCR_arc1:display(arc[1].t,null),
    SCR_L0:display(feeds.p[0].texture,huds[0].t),SCR_L1:display(feeds.p[1].texture,huds[1].t),SCR_R0:display(feeds.p[2].texture,huds[2].t),SCR_R1:display(feeds.p[3].texture,huds[3].t),
    ART_top_arc0:new T.MeshBasicMaterial({map:marquee('שוברים לבנים','#0c8f88','#15c3a3')}),ART_top_arc1:new T.MeshBasicMaterial({map:marquee('רצים למדבר','#c8542c','#ffa02e')})
  };

  // The room reflects itself, not the park outside.
  const lit=[],panels={};
  base.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=o.receiveShadow=false;
    const m=o.material,n=m.name;
    if(surf[o.name]){o.material=surf[o.name];o.material.side=T.FrontSide;panels[o.name]=o;return}
    if(/^ART_p/.test(o.name)){
      const t=art[+o.name.at(-1)];t.repeat.set(.76,1);t.offset.set(.12,0);
      o.material=new T.MeshStandardMaterial({map:t,roughness:.35});
      o.material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=diffuseColor.rgb*.86;\n#include <opaque_fragment>')};return;
    }
    if(ACCENT[n]!==undefined){o.material=new T.MeshBasicMaterial({color:new T.Color(ACCENT[n]).multiplyScalar(n.startsWith('lamp')?1.7:1.25)});return}
    if(n==='carpet'){m.map=carpet;m.color.set(0xffffff)}
    if(n==='oak'){m.map=oak;m.color.set(0xffffff)}
    if(o.name.includes('_big_')){m.lightMap=light;m.lightMapIntensity=HEADROOM;o.material=m}
    m.side=T.FrontSide;lit.push(m);
  });

  base.visible=false;const env=reflections(renderer,hdr);
  for(const m of lit)baked(m,env);
  game.step(3);game.aim(3);
  const show=(cam,target,vr)=>{
    game.hands.visible=!!vr;
    if(vr){game.hands.position.copy(cam.position);game.hands.quaternion.copy(cam.quaternion);game.held.visible=true}
    const old=renderer.getRenderTarget(),au=renderer.shadowMap.needsUpdate,tm=renderer.toneMapping;
    renderer.toneMapping=T.NoToneMapping;renderer.shadowMap.needsUpdate=false;
    renderer.setRenderTarget(target);renderer.render(game.scene,cam);renderer.setRenderTarget(old);renderer.shadowMap.needsUpdate=au;renderer.toneMapping=tm;
  };

  const toRoom=base.matrixWorld.clone().invert(),actors=[];
  cast.forEach((g,i)=>{
    const p=places['gm_'+i],o=g.scene;
    o.position.set(p.x,p.z,-p.y);o.rotation.y=p.yaw;base.add(o);
    o.traverse(q=>{
      if(!q.isMesh)return;
      q.frustumCulled=false;q.castShadow=q.receiveShadow=false;
      const m=q.material;m.alphaTest=.42;m.transparent=false;m.depthWrite=true;m.side=T.DoubleSide;m.metalness=0;m.userData.room=toRoom;if(m.map)m.map.anisotropy=4;studio(m,env);
    });
    const mix=new T.AnimationMixer(o);mix.clipAction(g.animations[0]).play();mix.setTime(0);actors.push(mix);
  });

  /* Soft contact shadows under everyone, since nothing here uses the shadow map. */
  const blob=board(64,64);{const g=blob.x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(0,0,0,.62)');g.addColorStop(1,'rgba(0,0,0,0)');blob.x.fillStyle=g;blob.x.fillRect(0,0,64,64);blob.t.needsUpdate=true}
  for(const k of ['gm_6','gm_7','gm_8']){
    const p=places[k],m=new T.Mesh(new T.PlaneGeometry(.78,.62),new T.MeshBasicMaterial({map:blob.t,transparent:true,depthWrite:false}));
    m.rotation.x=-PI/2;m.position.set(p.x,p.z+.012,-p.y);base.add(m);
  }
  /* Light shafts from the truss: additive cones, strongest at the lamp. */
  const shaft=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{c:{value:new T.Color()}},
    vertexShader:'varying float h;varying vec3 n,v;void main(){h=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader:'uniform vec3 c;varying float h;varying vec3 n,v;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(c*e*h*h*.17,1.);}'});
  const cone=new T.CylinderGeometry(.07,.62,2.9,40,1,true);cone.translate(0,-1.45,0);
  [[-2.7,0x7ff5ea],[-1.5,0xd8fbff],[1.5,0xffecd0],[2.7,0xffc070]].forEach(([x,c])=>{
    const m=new T.Mesh(cone,shaft.clone());m.material.uniforms.c.value.set(c);m.position.set(x,2.90,-14.62);m.rotation.x=-.42;m.renderOrder=6;base.add(m);
  });

  const centre=new T.Vector3(0,1.6,-14).applyMatrix4(base.matrixWorld);
  /* Every screen has its own small job. Only those facing the visitor and inside the frame
     get a turn, one camera render per frame at most, so a glance at the stage costs little. */
  for(const o of Object.values(panels)){
    o.geometry.computeBoundingSphere();
    o.userData.at=o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
    o.userData.out=new T.Vector3().fromBufferAttribute(o.geometry.attributes.normal,0).transformDirection(o.matrixWorld);
  }
  const phase=[0,.47,.27,.76];
  const jobs=[
    {on:'SCR_main',every:2,cam:true,run:()=>show(game.cams.main,feeds.main)},
    {on:'SCR_main',every:15,run:()=>broadcast(big,game.score,game.flash,t)},
    {on:'SCR_vr',every:4,cam:true,run:()=>show(game.cams.vr,feeds.vr,true)},
    {on:'SCR_dev0',every:6,cam:true,run:()=>show(game.cams.map,feeds.map)},
    {on:'SCR_dev0',every:6,run:()=>editor(dev[0],t)},{on:'SCR_dev1',every:12,run:()=>blocks(dev[1],t)},
    {on:'SCR_arc0',every:2,run:()=>breaker(arc[0],t)},{on:'SCR_arc1',every:2,run:()=>runner(arc[1],t)},
    ...['L0','L1','R0','R1'].flatMap((n,k)=>[
      {on:'SCR_'+n,every:3,cam:true,run:()=>show(game.cams.p[k],feeds.p[k])},
      {on:'SCR_'+n,every:15,run:()=>hud(huds[k],k,game.score,((t/11+phase[k])%1+1)%1)}])
  ];
  jobs.forEach((j,i)=>{j.last=-i});
  let tick=0,t=31;
  const line=new T.Vector3();
  const seen=(o,camera)=>view.intersectsSphere(o.userData.at)&&line.subVectors(camera.position,o.userData.at.center).dot(o.userData.out)>0;
  const paint=(all,camera)=>{
    game.step(t);game.aim(t);
    if(all){for(const j of jobs)j.run();return}
    tick++;
    // the most overdue job of each kind goes first
    const due=jobs.filter(j=>tick-j.last>=j.every&&seen(panels[j.on],camera)).sort((a,b)=>(tick-b.last)/b.every-(tick-a.last)/a.every);
    let cams=1,drawings=2;
    for(const j of due){if(j.cam?cams-->0:drawings-->0){j.run();j.last=tick}}
  };
  const view=new T.Frustum(),mat=new T.Matrix4(),ball=new T.Sphere(centre,4.6);
  const update=(dt,camera)=>{
    const d=camera.position.distanceTo(centre);
    view.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const shown=d<34&&open(camera,view);if(shown&&!base.visible)renderer.shadowMap.needsUpdate=true;
    base.visible=shown;
    if(!base.visible)return;
    // only spend anything on the arena when it is close enough to matter and in the frame
    const inside=view.intersectsSphere(ball),near=d<13&&inside;
    for(const o of base.children)if(o.type==='Group'&&o!==room.scene)o.visible=d<19&&inside;
    if(!near||!dt)return;
    t+=dt;for(const m of actors)m.update(dt);
    paint(false,camera);
  };
  update.debug={base,game,actors,places,set:v=>{t=v;for(const m of actors)m.setTime(v);for(let i=0;i<30;i++){game.step(t);game.aim(t)}paint(true)}};
  update.inner=[game.scene];
  update.ready=prepare(renderer,scene,base,jobs.map(j=>()=>j.run()),[[game.scene,game.cams.main,feeds.main]]);
  return update;
}
