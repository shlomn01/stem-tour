// SI units. Constant arc-length lanes with a shared clock keep spacing independent of frame rate.
const {sin,cos,PI,atan2,hypot}=Math,TAU=2*PI;
export const routes = {
  drone: {period:16,count:2,rx:1.51,rz:.73,radius:.39},
  g_droneport:{period:23,count:2,rx:4.64,rz:1.21,radius:.54},
  robot:{period:14,count:3,rx:1.21,rz:.785,radius:.30},
  g_track:{period:24,count:2,rx:5.45,rz:1.24,radius:.41},
  atrium:{period:60,count:7,r:10.13,radius:.33},
  entry:{period:24,count:2,rx:5.92,rz:.715,radius:.33}
};
function stadium(length,radius,phase,out){
  const span=length-radius,straight=2*span,bend=PI*radius;
  const loop=2*(straight+bend);
  let d=phase*loop;
  const side=d<straight+bend?1:-1;
  if(side<0)d-=straight+bend;
  const b=Math.max(0,d-straight)/radius;
  out.x=side*(Math.min(straight,d)-span+radius*sin(b));
  out.z=side*radius*cos(b);
  out.yaw=PI/2+b+(side===1?0:PI);
  out.distance=phase*loop;
  out.length=loop;
  out.turn=out.yaw-PI/2;
}

export function position(id,index,seconds,out={}){
  const {count,rx,rz,period,r}=routes[id];
  const t=seconds/period+index/count,phase=t-Math.floor(t),u=TAU*phase;
  out.pitch=out.bank=out.y=0;
  if(id==='atrium'){
    const a=u+.15;
    out.x=r*cos(a);out.z=-r*sin(a);out.yaw=PI+a;
    out.distance=t*TAU*r;
  }else if(id==='drone'||id==='g_droneport'){
    const outside=id==='g_droneport';
    const direction=outside?-1:1;
    const v=u*direction,dx=rx*cos(v),dz=-rz*sin(v);
    out.x=rx*sin(v);out.z=rz*cos(v);
    out.yaw=atan2(direction*dx,direction*dz);
    out.y=(outside?3.66:1.58)+(outside?.41:.58)*sin(v*2+.75)+.058*sin(v*5);
    const a=(TAU/period)**2/9.81;
    out.bank=Math.atan(a*rx*rz/(hypot(dx,dz)))*direction;
    out.pitch=Math.atan(a*(rx*rx-rz*rz)*cos(v)*sin(v)/hypot(dx,dz))*direction;
  }else{
    stadium(rx,rz,phase,out);
    out.distance+=out.length*Math.floor(t);
    out.turn+=TAU*Math.floor(t);
    if(id==='entry'){
      out.x-=18.15;
    }else if(id==='g_track'){
      const b=out.x/31.4,rr=31.4-out.z;
      out.x=rr*sin(b);out.z=31.4-rr*cos(b);
      out.yaw=atan2(Math.sin(out.yaw)*rr/31.4,Math.cos(out.yaw))-b;
      out.turn-=b;
    }
  }
  return out;
}
