// The people in the lobby, on the paths and in the park (build/blender/crowd.py).
// Every body is an instance. Bones live in a texture that the vertex shader reads, so a
// hundred moving people cost a few draw calls and almost nothing on the processor.
import * as T from 'three';
import {image} from './room.js';

const SHIRTS=['#1c8f8a','#2f5fa8','#f0a02c','#c2473f','#6a4aa0','#4f9a5b','#e8e4da','#d9683a','#5aa3c9','#33475a','#e0c24a','#a83e6c'].map(c=>new T.Color(c));
const HEAD=`
  attribute vec4 aMove;                                       // first row, frames, position in the loop, unused
  attribute vec3 aTint;attribute vec4 aBone,aWeight;
  uniform highp sampler2D uBones;
  varying vec3 vTint;
  mat4 bone(int b,int row){vec4 x=texelFetch(uBones,ivec2(b*3,row),0),y=texelFetch(uBones,ivec2(b*3+1,row),0),z=texelFetch(uBones,ivec2(b*3+2,row),0);
    return mat4(x.x,y.x,z.x,0.,x.y,y.y,z.y,0.,x.z,y.z,z.z,0.,x.w,y.w,z.w,1.);}
  mat4 pose(int row){return bone(int(aBone.x),row)*aWeight.x+bone(int(aBone.y),row)*aWeight.y+bone(int(aBone.z),row)*aWeight.z+bone(int(aBone.w),row)*aWeight.w;}
  mat4 body(){float f=fract(aMove.z)*aMove.y,a=floor(f);int r=int(aMove.x);
    mat4 p=pose(r+int(a)),q=pose(r+int(mod(a+1.,aMove.y)));float k=f-a;return p*(1.-k)+q*k;}
`;
/* Modelled facing -Y with Z up; three wants Y up. */
const TURN='vec3(p.x,p.z,-p.y)';
function teach(m,uniforms,colour){
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader=HEAD+s.vertexShader
      .replace('#include <beginnormal_vertex>',`mat4 B=body();vec3 objectNormal;{vec3 p=mat3(B)*normal;objectNormal=normalize(${TURN});}`)
      .replace('#include <begin_vertex>',`${colour?'':'mat4 B=body();'}vec3 transformed;{vec3 p=(B*vec4(position,1.)).xyz;transformed=${TURN};}vTint=aTint;`);
    s.fragmentShader='varying vec3 vTint;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec4 texel=texture2D(map,vMapUv);if(texel.a<.36)discard;
      float shirt=smoothstep(.68,.76,texel.a)*(1.-smoothstep(.88,.94,texel.a));
      ${colour?'diffuseColor.rgb*=texel.rgb*mix(vec3(1.),vTint*1.08,shirt);':''}`);
  };
  m.customProgramCacheKey=()=>'crowd'+colour;
  return m;
}

export async function loadCrowd(url){
  const [head,bin,atlas]=await Promise.all([fetch(url.json).then(r=>r.json()),fetch(url.bin).then(r=>r.arrayBuffer()),image(url.atlas)]);
  atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;atlas.needsUpdate=true;
  const bones=new T.DataTexture(new Uint16Array(bin,head.anim,head.bones*3*head.rows*4),head.bones*3,head.rows,T.RGBAFormat,T.HalfFloatType);bones.needsUpdate=true;
  const uniforms={uBones:{value:bones}};
  const skin=teach(new T.MeshStandardMaterial({map:atlas,roughness:.78,side:T.DoubleSide}),uniforms,true),
    shade=teach(new T.MeshDepthMaterial({map:atlas,depthPacking:T.RGBADepthPacking,side:T.DoubleSide}),uniforms,false);
  const shapes=head.people.map(p=>p.lods.map(l=>{
    const g=new T.BufferGeometry(),at=(C,o,n)=>new C(bin,o,l.n*n);
    const q=at(Uint16Array,l.pos,4),pos=new Float32Array(l.n*3);for(let i=0;i<l.n;i++)for(let k=0;k<3;k++)pos[i*3+k]=l.lo[k]+q[i*4+k]/65535*l.size[k];
    g.setAttribute('position',new T.BufferAttribute(pos,3));
    g.setAttribute('normal',new T.BufferAttribute(at(Int8Array,l.normal,4),4,true));
    g.setAttribute('uv',new T.BufferAttribute(at(Uint16Array,l.uv,2),2,true));
    g.setAttribute('aBone',new T.BufferAttribute(at(Uint8Array,l.bone,4),4));
    g.setAttribute('aWeight',new T.BufferAttribute(at(Uint8Array,l.weight,4),4,true));
    g.setIndex(new T.BufferAttribute(new Uint16Array(bin,l.index,l.tris*3),1));
    return g;
  }));
  return {head,skin,shade,shapes};
}

/* people: {x,y,z,yaw,clip,who,phase,speed?,shirt?}; y is the floor. Returns update(camera,time). */
export function crowd(scene,kit,people){
  const {head,shapes,skin,shade}=kit,group=new T.Group();group.name='crowd';scene.add(group);
  const pools=shapes.map((lods,w)=>lods.map(shape=>{
    const n=people.filter(p=>p.who===w).length,g=shape.clone();
    g.setAttribute('aMove',new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage));
    g.setAttribute('aTint',new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage));
    const m=new T.InstancedMesh(g,skin,Math.max(1,n));m.customDepthMaterial=shade;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(m);return m;
  }));
  const view=new T.Frustum(),mat=new T.Matrix4(),ball=new T.Sphere(new T.Vector3(),1.25),up=new T.Vector3(0,1,0),q=new T.Quaternion(),one=new T.Vector3(1,1,1),at=new T.Vector3();
  const seen={near:0,far:0};
  const update=(camera,time)=>{
    view.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const p of pools)for(const m of p)m.count=0;
    seen.near=seen.far=0;
    for(const p of people){
      if(p.hidden)continue;
      const d=Math.hypot(p.x-camera.position.x,p.y+1-camera.position.y,p.z-camera.position.z);
      if(d>75||d<.55)continue;
      ball.center.set(p.x,p.y+.9,p.z);if(!view.intersectsSphere(ball))continue;
      const lod=d<8.5?0:1,m=pools[p.who][lod],k=m.count++,[row,frames]=head.clips[p.clip];
      lod?seen.far++:seen.near++;
      const s=p.size||1;m.setMatrixAt(k,mat.compose(at.set(p.x,p.y,p.z),q.setFromAxisAngle(up,p.yaw),one.setScalar(s)));
      m.geometry.attributes.aMove.setXYZW(k,head.people[p.who].row+row,frames,p.step!==undefined?p.step:time/8*(p.speed||1)+p.phase,0);
      const c=SHIRTS[p.shirt%SHIRTS.length];m.geometry.attributes.aTint.setXYZ(k,c.r,c.g,c.b);
    }
    for(const l of pools)for(const m of l){m.visible=m.count>0;if(!m.visible)continue;m.instanceMatrix.needsUpdate=m.geometry.attributes.aMove.needsUpdate=m.geometry.attributes.aTint.needsUpdate=true}
  };
  update.seen=seen;update.group=group;return update;
}
