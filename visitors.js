// Who stands, sits and walks where. How they are drawn and moved: crowd.js.
import {crowd,loadCrowd} from './crowd.js';
import {position,routes} from './paths.js';

const {hypot,PI}=Math,STRIDE=1.16;                              // metres in a full walking cycle
const CLIP={sit:{desk:'desk'},stand:{fold:'folded',up:'chat',desk:'chat'}};
export async function makeVisitors(scene,meta,walkers,assets){
  const kit=await loadCrowd(assets),people=[],accepted=[];
  const hash=n=>{const a=Math.sin(n*12.9898)*43758.5453;return a-Math.floor(a)};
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
    accepted.push({x,y});
    const n=accepted.length,sit=pose==='sit';
    people.push({x,y:h,z:-y,yaw,clip:CLIP[sit?'sit':'stand'][arms]||(sit?'sit':n%4?'idle':'chat'),
      who:sit?4+n%4:n%8,shirt:Math.floor(hash(n)*12),phase:hash(n+77),speed:.86+.28*hash(n+31),size:sit?1:.96+.07*hash(n+5)});
  }
  // people at work in the partners' yards (build/blender/rooms/yards.py)
  (meta.staff||[]).forEach(([x,y,h,yaw,clip,who,role,shirt],n)=>people.push({x,y:h,z:-y,yaw,clip,who,role,shirt,phase:hash(n+211),speed:.86+.28*hash(n+97),size:1}));
  for(const kind of ['atrium','entry'])for(let k=0;k<routes[kind].count;k++){
    const n=walkers.length,p={x:0,y:.013,z:0,yaw:0,clip:'walk',who:n%4,shirt:(n*5+1)%12,phase:0,step:0,size:1};
    walkers.push({kind,k,motion:{},p});people.push(p);
  }
  const update=crowd(scene,kit,people);
  let clock=0;
  const move=(dt,camera)=>{
    clock+=dt;
    for(const {kind,k,motion,p} of walkers){
      const q=position(kind,k,clock,motion);
      p.x=q.x;p.z=q.z;p.yaw=q.yaw;p.step=q.distance/STRIDE;
      p.hidden=hypot(p.x-camera.position.x,p.z-camera.position.z)<1.1;
    }
    update(camera,clock);
  };
  move.people=people;move.seen=update.seen;return move;
}
