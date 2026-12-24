// What moves or carries lettering in the partners' yards. The yards themselves are part of
// the campus model (build/blender/rooms/yards.py), which leaves an anchor for each of these.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {sin,cos,PI}=Math,TAU=PI*2,PPM=230;
const paint=(color,o)=>new T.MeshStandardMaterial({color,roughness:.5,...o});
function text(x,s,a,b,size,color,weight=700,align='center'){
  x.font=`${weight} ${size}px Rubik,Arial`;x.fillStyle=color;x.textAlign=align;x.fillText(s,a,b);
}
function star(x,a,b,r,color){                                          // six bars, the general sign of emergency care
  x.fillStyle=color;for(let i=0;i<3;i++){x.save();x.translate(a,b);x.rotate(i*PI/3);x.fillRect(-r*.23,-r,r*.46,2*r);x.restore()}
}
const plate=(x,w,h,color)=>{x.fillStyle=color;x.fillRect(0,0,w,h)};
const LABELS={
  emergency:[3.4,.78,(x,w,h)=>{plate(x,w,h,'#c4262e');text(x,'מיון',w*.44,h*.54,h*.82,'#fff',800);star(x,w*.78,h*.5,h*.34,'#fff')}],
  ambulance:[2.05,.40,(x,w,h)=>{text(x,'אמבולנס',w*.42,h*.55,h*.92,'#c4262e',800);star(x,w*.90,h*.5,h*.44,'#1f5fae')}],
  direct:[0,0,(x,w,h,[s,c])=>{plate(x,w,h,c);x.fillStyle='#ffffff';x.fillRect(0,h-9,w,9);text(x,s,w/2,h*.49,Math.min(h*.44,w*1.75/s.length),'#fff',700)}],
  bin:[0,0,(x,w,h,[s])=>text(x,s,w/2,h*.55,Math.min(h*.72,w*1.6/s.length),'#fff',800)],
  dock:[.62,.62,(x,w,h,[n])=>{plate(x,w,h,'#f4f5f2');text(x,n,w/2,h*.55,h*.8,'#1d2c33',800)}],
  lorry:[4.6,1.0,(x,w,h)=>{text(x,'חומרים ואריזה',w*.42,h*.36,h*.52,'#1c6b43',800);text(x,'פחות אריזה, אותו מוצר',w*.42,h*.80,h*.27,'#3a4a50',500);
    x.strokeStyle='#1c6b43';x.lineWidth=h*.06;x.lineJoin='round';const a=w*.88,b=h*.5,r=h*.36;x.beginPath();for(let i=0;i<7;i++)x.lineTo(a+r*sin(i*PI/3),b-r*cos(i*PI/3));x.moveTo(a,b);x.lineTo(a,b+r);x.moveTo(a,b);x.lineTo(a+r*sin(PI/3),b-r/2);x.moveTo(a,b);x.lineTo(a-r*sin(PI/3),b-r/2);x.stroke()}],
  electric:[1.35,.34,(x,w,h)=>{text(x,'חשמלי',w*.40,h*.55,h*.86,'#f4f7ee',800);x.fillStyle='#ffd34d';x.beginPath();for(const [a,b] of [[.88,0],[.80,.56],[.86,.56],[.83,1],[.95,.40],[.885,.40],[.93,0]])x.lineTo(w*a,h*b);x.fill()}],
  observatory:[0,0,(x,w,h)=>{plate(x,w,h,'#10283c');text(x,'מצפה כוכבים',w/2,h*.36,h*.36,'#fff',800);text(x,'הערב: הטבעות של שבתאי',w/2,h*.74,h*.19,'#ffd08a',500)}],
  laptop:[.33,.21,(x,w,h)=>{plate(x,w,h,'#0b2536');x.fillStyle='#4be0b4';for(let i=0;i<6;i++)x.fillRect(7,8+i*6.5,w*(.25+.5*Math.abs(sin(i*2.3))),3)}],
  ops:[0,0,(x,w,h)=>{
    plate(x,w,h,'#081c2b');x.strokeStyle='#15405a';x.lineWidth=1.5;for(let i=1;i<14;i++){x.beginPath();x.moveTo(i*w/14,0);x.lineTo(i*w/14,h);x.moveTo(0,i*h/14);x.lineTo(w,i*h/14);x.stroke()}
    const p=[[.10,.62],[.23,.34],[.25,.80],[.40,.55],[.53,.28],[.56,.78],[.70,.50],[.84,.70],[.86,.34]];
    for(const [a,b] of [[0,1],[0,2],[1,3],[2,3],[3,4],[3,5],[4,6],[5,6],[6,7],[6,8]]){x.strokeStyle=b===5?'#ff6a55':'#3fd0ea';x.lineWidth=3;x.beginPath();x.moveTo(p[a][0]*w,p[a][1]*h);x.lineTo(p[b][0]*w,p[b][1]*h);x.stroke()}
    p.forEach(([a,b],i)=>{x.fillStyle=i===5?'#ff6a55':'#bdf3ff';x.beginPath();x.arc(a*w,b*h,i===3||i===6?11:7,0,TAU);x.fill()});
    text(x,'תרגיל הגנה: איפה הפרצה?',w-14,24,27,'#fff',700,'right')}],
  lecture:[0,0,(x,w,h)=>{
    plate(x,w,h,'#f6f7f4');text(x,'איך מודדים מרחק לכוכב?',w/2,h*.13,h*.13,'#17303f',800);
    x.strokeStyle='#1f5fae';x.lineWidth=5;x.beginPath();x.ellipse(w*.2,h*.62,w*.045,h*.24,0,0,TAU);x.stroke();
    x.strokeStyle='#d9541e';x.beginPath();x.moveTo(w*.2,h*.38);x.lineTo(w*.92,h*.62);x.lineTo(w*.2,h*.86);x.stroke();
    x.fillStyle='#f0a02c';x.beginPath();x.arc(w*.2,h*.62,15,0,TAU);x.arc(w*.92,h*.62,11,0,TAU);x.fill();
    text(x,'ינואר',w*.32,h*.34,h*.085,'#17303f',500);text(x,'יולי',w*.32,h*.92,h*.085,'#17303f',500)}]
};

/* Every label shares one texture and one mesh. */
function labels(scene,anchors){
  const items=[];
  for(const [name,[w0,h0,draw]] of Object.entries(LABELS))for(const [x,y,z,yaw,...rest] of anchors[name]||[]){
    const fixed=w0>0,sizes=fixed?[w0,h0]:rest.filter(q=>typeof q==='number'),[w,h]=sizes;if(!fixed)rest.splice(0,rest.length,...rest.filter(q=>typeof q!=='number'));
    items.push({x,y,z,yaw,w,h,draw,rest,key:name+rest.join()});
  }
  items.sort((a,b)=>b.h-a.h);
  const size=2048,c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');ctx.textBaseline='middle';ctx.direction='rtl';
  const done={},parts=[];let u=4,v=4,row=0;
  for(const i of items){
    let at=done[i.key];
    if(!at){
      const W=Math.ceil(i.w*PPM),H=Math.ceil(i.h*PPM);
      if(u+W+4>size){u=4;v+=row+8;row=0}
      ctx.save();ctx.translate(u,v);ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();i.draw(ctx,W,H,i.rest);ctx.restore();
      at=done[i.key]=[u,v,W,H];u+=W+8;row=Math.max(row,H);
    }
    const g=new T.PlaneGeometry(i.w,i.h),uv=g.attributes.uv,[a,b,W,H]=at;
    for(let k=0;k<4;k++)uv.setXY(k,(a+uv.getX(k)*W)/size,1-(b+(1-uv.getY(k))*H)/size);
    parts.push(g.rotateY(i.yaw).translate(i.x,i.z,-i.y));
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  scene.add(new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({map,alphaTest:.35,toneMapped:false,color:0xe6e6e6,polygonOffset:true,polygonOffsetFactor:-2})));
}

export function buildYards(scene,anchors){
  if(!anchors)return ()=>{};
  labels(scene,anchors);
  const put=(name,make)=>(anchors[name]||[]).map(([x,y,z,yaw,...rest],i)=>{
    const g=new T.Group();g.position.set(x,z,-y);g.rotation.y=yaw;scene.add(g);make(g,rest,i);return g;
  });
  const add=(g,geo,mat,x=0,y=0,z=0)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=!mat.isMeshBasicMaterial;g.add(m);return m};
  const dark=paint(0x20272b),white=paint(0xdfe3e4),red=paint(0xb3261e),olive=paint(0x4a5230);

  // soft contact shadows under the vehicles
  const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),blob=x.createRadialGradient(32,32,8,32,32,32);
  blob.addColorStop(0,'#0a1212c8');blob.addColorStop(.55,'#0a121278');blob.addColorStop(1,'#0a121200');x.fillStyle=blob;x.fillRect(0,0,64,64);
  const ground=[];
  for(const [px,py,pz,yaw,w,l] of anchors.shade||[])ground.push(new T.PlaneGeometry(w,l).rotateX(-PI/2).rotateY(yaw).translate(px,pz+.024,-py));
  if(ground.length){const m=new T.Mesh(mergeGeometries(ground),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));m.renderOrder=3;scene.add(m)}

  // helicopter rotor, parked
  put('rotor',g=>{const r=[];for(let i=0;i<4;i++)r.push(new T.BoxGeometry(3.7,.03,.20).translate(1.95,0,0).rotateZ(-.035).rotateY(i*PI/2+.4));r.push(new T.CylinderGeometry(.16,.2,.14,14));add(g,mergeGeometries(r.map(q=>q.index?q.toNonIndexed():q)),dark)});

  // boom barrier: opens now and then
  const booms=put('boom',(g,[l])=>{
    const arm=new T.Group();g.add(arm);
    for(let i=0;i<7;i++)add(arm,new T.BoxGeometry(l/7,.10,.06),i%2?red:white,-(i+.5)*l/7,0,0);
    add(arm,new T.BoxGeometry(.5,.18,.16),dark,.34,0,0);g.arm=arm;
  });
  // the dish on the signals truck
  const dishes=put('dish',g=>{
    const head=new T.Group();head.rotation.x=.62;head.position.y=.34;g.add(head);
    const pts=[];for(let i=0;i<=9;i++)pts.push(new T.Vector2(.92*i/9,.30*(i/9)**2));
    add(head,new T.LatheGeometry(pts,28),paint(0xc9cdb8,{side:T.DoubleSide}));add(head,new T.CylinderGeometry(.02,.02,.62,6),dark,0,.31,0);add(head,new T.SphereGeometry(.07,10,8),dark,0,.62,0);
    add(g,new T.CylinderGeometry(.09,.12,.36,10),olive,0,.12,0);
  });
  const mills=put('turbine',g=>{const r=[];for(let i=0;i<3;i++)r.push(new T.BoxGeometry(.17,2.3,.035).translate(0,1.25,0).rotateY(.22).rotateZ(i*TAU/3));r.push(new T.SphereGeometry(.2,14,10));add(g,mergeGeometries(r.map(q=>q.index?q.toNonIndexed():q)),white)});
  // roof lights of the ambulances
  const glow=document.createElement('canvas');glow.width=glow.height=64;{const x=glow.getContext('2d'),r=x.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(.25,'#ffffff90');r.addColorStop(1,'#ffffff00');x.fillStyle=r;x.fillRect(0,0,64,64)}
  const beam=new T.CanvasTexture(glow),flash=[];
  put('flash',(g,[blue],i)=>{const s=new T.Sprite(new T.SpriteMaterial({map:beam,color:blue?0x3f86ff:0xff3b2e,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));s.scale.setScalar(1.15);g.add(s);flash.push([s,blue,i>>1])});
  // the flag over the signals post
  const flags=put('flag',g=>{
    const f=document.createElement('canvas');f.width=512;f.height=372;const x=f.getContext('2d');x.fillStyle='#fdfdfb';x.fillRect(0,0,512,372);x.fillStyle='#1f4fa3';x.fillRect(0,34,512,58);x.fillRect(0,280,512,58);
    x.strokeStyle='#1f4fa3';x.lineWidth=11;x.lineJoin='miter';for(const s of [1,-1]){x.beginPath();for(let i=0;i<3;i++)x.lineTo(256+62*sin(i*TAU/3),186-s*62*cos(i*TAU/3));x.closePath();x.stroke()}
    const map=new T.CanvasTexture(f);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const geo=new T.PlaneGeometry(1.9,1.38,16,4).translate(.98,-.72,0);geo.boundingSphere=new T.Sphere(new T.Vector3(.95,-.7,0),1.5);
    add(g,geo,paint(0xffffff,{map,side:T.DoubleSide,roughness:.8}));g.rotation.y=.35;g.cloth=geo;g.rest=geo.attributes.position.array.slice();
  });

  const near=(g,camera,d)=>g.position.distanceToSquared(camera.position)<d*d;
  return (t,camera)=>{
    for(const g of booms)if(near(g,camera,45)){const k=t%22,o=k<13?0:k<15?(k-13)/2:k<20?1:1-(k-20)/2;g.arm.rotation.z=-1.25*o*o*(3-2*o)}
    for(const g of dishes)g.rotation.y=.5*t%TAU;
    for(const g of mills)g.rotation.z=-1.9*t%TAU;
    for(const [s,blue,car] of flash){const k=(t*1.7+car*.31)%1;s.material.opacity=car%3===2?0:(blue?k<.5:k>=.5)?Math.max(0,sin(k*TAU*4))*.95:0}
    for(const g of flags)if(near(g,camera,48)){
      const p=g.cloth.attributes.position;for(let i=0;i<p.count;i++){const X=g.rest[i*3];p.setXYZ(i,X,g.rest[i*3+1]-.05*X*X*.4,.13*X*sin(X*3.4-t*3.2+g.rest[i*3+1]))}
      p.needsUpdate=true;g.cloth.computeVertexNormals();
    }
  };
}
