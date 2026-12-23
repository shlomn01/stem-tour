import * as T from 'three';
import {position,routes} from './paths.js';

const {sin,cos,PI,hypot}=Math;
const skins=[0xa66547,0xd89468,0xb97754,0x80432d,0xe0a480,0xe8b593];
const shirts=[0x236568,0x27446b,0xda8a28,0x853d4a,0x558079,0x35535a,0xd7d4c7,0xb05c42,0x437596];
const denim=[0x2e3644,0x3c4653,0x324763,0x454042];
const hair=[0x25191a,0x38251c,0x644531,0x201917,0x392b26];
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const unit=new T.SphereGeometry(1,8,6),segment=new T.CylinderGeometry(.82,1,1,8,1,true);
const cap=new T.SphereGeometry(1,10,7,0,2*PI,0,1.33);
const coat=new T.LatheGeometry([[.116,.79],[.181,.8],[.167,.91],[.145,1.03],[.189,1.22],[.202,1.285],[.157,1.33],[.069,1.356],[.059,1.354]].map(([x,y])=>new T.Vector2(x,y)),12);
const block=new T.BoxGeometry();
const material=new T.MeshStandardMaterial({roughness:.81,side:T.FrontSide});
const tmp=new T.Object3D(),up=v(0,1,0),a=v(),b=v(),world=new T.Matrix4(),quat=new T.Quaternion(),turn=v(0,1,0),size=v(1,1,1);
class Crowd {
  constructor(parent,n,live){
    this.group=new T.Group();parent.add(this.group);
    this.pools=new Map();
    for(const [shape,max] of [[unit,43],[segment,11],[cap,1],[coat,1],[block,9]]){
      const m=new T.InstancedMesh(shape,material,max*n);
      m.castShadow=m.receiveShadow=true;
      m.frustumCulled=!live;
      if(live)m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.pools.set(shape,m);this.group.add(m);
    }
    this.colors=new Map();
    this.reset();
  }
  reset(){for(const m of this.pools.values())m.count=0}
  push(shape,col){
    const m=this.pools.get(shape),k=m.count++;
    if(!this.colors.has(col))this.colors.set(col,new T.Color(col));
    tmp.updateMatrix();tmp.matrix.premultiply(world);
    m.setMatrixAt(k,tmp.matrix);m.setColorAt(k,this.colors.get(col));
  }
  solid(shape,col,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz);
    this.push(shape,col);
  }
  joint(col,x,y,z,x2,y2,z2,r){
    a.set(x,y,z);b.set(x2,y2,z2);
    tmp.position.lerpVectors(a,b,.5);b.sub(a);
    tmp.scale.set(r,b.length(),r);tmp.quaternion.setFromUnitVectors(up,b.normalize());
    this.push(segment,col);
  }
  finish(){
    for(const m of this.pools.values()){
      if(m.count>m.instanceMatrix.count)throw Error('Visitor buffer exceeded');
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
      m.visible=m.count>0;
    }
  }
  student(person,walk=false){
    const {g,i,pose,arms}=person,sit=pose==='sit',ph=person.step||0;
    const shirt=shirts[i%shirts.length],pants=denim[i%4],skin=skins[i%6],dark=hair[i%5];
    const lift=sit?-.354:walk?.021-.018*cos(2*ph):0;
    const scale=sit?1:.94+(i*7%9)*.012;
    size.setScalar(scale);
    world.compose(g.position,quat.setFromAxisAngle(turn,g.rotation.y),size);
    this.solid(coat,shirt,0,lift,0,1,1,.657);
    this.solid(unit,pants,0,.811+lift,0,.18,.122,.113);
    this.solid(unit,skin,0,1.39+lift,.004,.059,.103,.062);
    this.solid(unit,skin,0,1.544+lift,.016,.104,.142,.111);
    this.solid(unit,skin,0,1.502+lift,.119,.019,.032,.022);
    this.solid(cap,dark,0,1.534+lift,.001,.115,.168,.131,.24);
    this.solid(unit,dark,0,1.555+lift,-.057,.106,.117,.08);
    if(i%3===1){
      this.solid(unit,dark,0,1.505+lift,-.108,.091,.155,.072,.28);
      this.solid(unit,dark,.023,1.622+lift,-.126,.079,.076,.068);
    }
    if(i%5===0)this.solid(unit,dark,0,1.657+lift,.054,.11,.06,.089,.05,.08,.11);
    this.solid(unit,0x894c3b,0,1.464+lift,.107,.026,.005,.004);
    if(walk){
      this.solid(unit,0x29384b,0,1.102+lift,-.139,.156,.244,.09);
      this.solid(unit,0x475269,0,1.031+lift,-.203,.125,.115,.056);
      this.solid(block,0xdfb161,0,1.115+lift,-.25,.048,.029,.009);
    }
    for(const sg of [-1,1]){
      this.solid(unit,skin,sg*.101,1.535+lift,.006,.021,.036,.021);
      this.solid(unit,dark,sg*.043,1.547+lift,.115,.009,.011,.006);
      this.solid(unit,dark,sg*.043,1.573+lift,.109,.026,.006,.005,0,0,-sg*.077);
      if(i%8===1)this.solid(block,0x252836,sg*.046,1.55+lift,.122,.083,.032,.009,0,.16*sg);
      if(walk)this.solid(unit,0x2b3945,sg*.139,1.201+lift,.07,.024,.171,.03,.31);
      // Two-link IK. The planted foot moves back one stride, then clears the ground on its return.
      const cycle=(ph/PI/2+(sg<0?.5:0))%1, swing=(cycle-.5)*2;
      const ankleZ=sit?.409:walk?(cycle<.5?.29-1.16*cycle:-.29*cos(swing*PI)):sg*.046;
      const ankleY=.093+(walk&&cycle>.5?.118*sin(swing*PI)**2:0);
      const legX=sg*.097,hip=.807+lift;
      const dy=hip-ankleY,len=hypot(dy,ankleZ),bend=Math.sqrt(Math.max(.0001,(sit?.397:walk?.378:.36)**2-len*len/4));
      const kneeY=(hip+ankleY)/2+bend*ankleZ/len,kneeZ=ankleZ*.5+bend*dy/len;
      this.joint(pants,legX,hip,0,legX,kneeY,kneeZ,.085);
      this.solid(unit,pants,legX,kneeY,kneeZ,.07,.076,.071);
      this.joint(pants,legX,kneeY,kneeZ,legX,ankleY,ankleZ,.069);
      this.solid(unit,0x252831,legX,ankleY-.013,ankleZ+.045,.072,.065,.136);
      this.solid(unit,0xe2ddd2,legX,ankleY-.059,ankleZ+.05,.074,.029,.139);
      const swingArm=walk?-sg*.38*cos(ph):0;
      const active=arms==='desk'||arms==='up'||arms==='fold';
      const x=sg*.206,y=1.266+lift;
      const ey=y-.282*cos(swingArm),ez=.28*sin(swingArm);
      const hz=active?(arms==='fold'?.156:.305):.072+ez*1.76;
      const hy=arms==='up'&&sg===1?y+.077:active?ey+.065:ey-.238;
      const hx=arms==='fold'?-sg*.037:sg*.197;
      this.solid(unit,shirt,sg*.183,y,0,.076,.077,.082);
      this.joint(shirt,sg*.183,y,0,x,ey,ez,.07);
      this.solid(unit,shirt,x,ey,ez,.056,.06,.059);
      this.joint(skin,x,ey,ez,hx,hy,hz,.045);
      this.solid(unit,skin,hx,hy,hz,.04,.063,.043);
    }
  }
}
export function makeVisitors(scene,meta,walkers){
  const fixed=new Map(),accepted=[];
  for(const [x,y,h,yaw,i,pose,arms] of meta.visitors){
    const r=hypot(x,y);
    if((r>9.21&&r<11.2)||(x<-11&&x>-25&&Math.abs(y)<1.55))continue;
    const angle=Math.atan2(y,x);
    if(r>28.4&&r<34.3&&angle>-1.32&&angle<-.26)continue;
    if(r>12.4&&r<15.1&&Math.abs(Math.sin(angle+PI/6))<.083&&x>0)continue;
    if(r>12.5&&r<15&&Math.abs(Math.sin(angle+PI/3))<.072&&x>0)continue;
    if(r<8.3&&r>7&&Math.abs(angle+PI/3)<.1)continue;
    if((r>17.8&&r<21&&Math.abs(y)<5&&x<0)||(r>22.9&&r<24.8&&x<0&&Math.abs(y)<6.1))continue;
    if(accepted.some(q=>hypot(q.x-x,q.y-y)<.59))continue;
    const key=r<10?'hub':(r<20?'lab':'park')+Math.floor(angle*6/PI);
    if(!fixed.has(key))fixed.set(key,[]);
    const p={g:{position:v(x,h,-y),rotation:{y:yaw}},i,pose,arms};
    fixed.get(key).push(p);accepted.push({x,y});
  }
  const sectors=[];
  for(const group of fixed.values()){
    const pool=new Crowd(scene,group.length,false);
    for(const student of group)pool.student(student);
    pool.finish();
    const bounds=new T.Box3().setFromPoints(group.map(p=>p.g.position));
    sectors.push({bounds,group:pool.group});
  }
  for(const kind of ['atrium','entry'])for(let k=0;k<routes[kind].count;k++){
    walkers.push({i:walkers.length+2,kind,k,g:new T.Group(),motion:{}});
  }
  const pool=new Crowd(scene,walkers.length,true);
  let clock=0;
  return (dt,camera)=>{
    clock+=dt;
    for(const s of sectors)s.group.visible=s.bounds.distanceToPoint(camera.position)<32;
    pool.reset();
    for(const w of walkers){
      const q=position(w.kind,w.k,clock,w.motion);
      w.g.position.set(q.x,.013,q.z);w.g.rotation.y=q.yaw;
      w.step=PI*q.distance/.58;
      if(w.g.position.distanceToSquared(camera.position)>3.55)pool.student(w,true);
    }
    pool.finish();
  };
}
