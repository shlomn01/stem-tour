// What every light-baked room shares: its materials, its screens, and how it is brought in.
// Rooms are built in Blender (build/blender/rooms); see docs/gaming.md.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';

const {PI,abs}=Math;
export const HEADROOM=1/.3;              // baked light is stored at x0.3
export const ACCENT={ledteal:0x2af2e2,ledamber:0xffab3d,ledblue:0x4f9dff,lampwhite:0xfff3df,lampcool:0xdff4ff};
const FONT='Rubik, "Segoe UI", sans-serif';
// Light on people, in room space: x to the right, y up, -z towards the back wall.
const LOOKS={
  stage:`
        irradiance=mix(vec3(.30,.33,.37),vec3(1.0,1.02,1.04),up*up);                       // floor bounce to light ceiling
        irradiance+=vec3(1.,.93,.84)*1.55*max(0.,dot(N,normalize(vec3(-P.x*.25,.85,.75))));  // key, from the truss
        irradiance+=vec3(.42,.92,1.)*.75*max(0.,dot(N,normalize(vec3(0.,.35,-1.))));         // big screen behind
        irradiance+=mix(vec3(.12,.85,.80),vec3(1.,.56,.20),smoothstep(-.6,.6,P.x))*.55*max(0.,dot(N,normalize(vec3(P.x>0.?1.:-1.,.15,.1))));
`,
  workshop:`
        irradiance=mix(vec3(.62,.60,.57),vec3(1.25,1.25,1.22),up*up);                      // pale floor, even ceiling
        irradiance+=vec3(1.,.96,.90)*1.25*max(0.,dot(N,normalize(vec3(.15,.85,.65))));     // ceiling lines
        irradiance+=vec3(.86,.95,1.)*1.15*max(0.,dot(N,normalize(vec3(P.x*.1,.45,-1.))));  // daylight from the window
`};

/* Baked surfaces ignore the campus sun and sky: their light is already in the map
   (or, for small parts, in the vertex colours). Only reflections stay live. */
export function baked(m,env,daylight=false){
  m.envMap=env;m.envMapIntensity=.55;
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader
      .replace('#include <lights_fragment_begin>',daylight?'#include <lights_fragment_begin>':`
        vec3 geometryPosition=-vViewPosition,geometryNormal=normal,geometryViewDir=normalize(vViewPosition),geometryClearcoatNormal=vec3(0.);
        vec3 irradiance=vec3(0.),iblIrradiance=vec3(0.),radiance=vec3(0.),clearcoatRadiance=vec3(0.);`)
      .replace('#include <lights_fragment_maps>',`
        #ifdef USE_LIGHTMAP
          irradiance=texture2D(lightMap,vLightMapUv).rgb*lightMapIntensity*PI;
        #else
          irradiance=vec3(PI*${HEADROOM.toFixed(2)});
        #endif
        #ifdef USE_ENVMAP
        radiance=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);
        #endif
`);
  };
  m.customProgramCacheKey=()=>'baked-room'+daylight;
}

/* People move, so they cannot be baked. Three fixed studio lights stand in for the room. */
export function studio(m,env,look='stage'){
  m.envMap=env;m.envMapIntensity=.3;
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vRoom;varying vec3 vRoomN;\n'+s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nvRoom=(modelMatrix*vec4(transformed,1.)).xyz;vRoomN=normalize(mat3(modelMatrix)*objectNormal);');
    s.uniforms.uRoom={value:m.userData.room};
    s.fragmentShader='varying vec3 vRoom;varying vec3 vRoomN;uniform mat4 uRoom;\n'+s.fragmentShader
      .replace('#include <lights_fragment_begin>',`
        vec3 geometryPosition=-vViewPosition,geometryNormal=normal,geometryViewDir=normalize(vViewPosition),geometryClearcoatNormal=vec3(0.);
        vec3 irradiance=vec3(0.),iblIrradiance=vec3(0.),radiance=vec3(0.),clearcoatRadiance=vec3(0.);`)
      .replace('#include <lights_fragment_maps>',`
        vec3 P=(uRoom*vec4(vRoom,1.)).xyz,N=normalize(mat3(uRoom)*normalize(vRoomN));
        if(!gl_FrontFacing)N=-N;
        float up=N.y*.5+.5;
        ${LOOKS[look]}
        irradiance*=mix(.62,1.,smoothstep(.05,1.0,P.y))*.92;
        #ifdef USE_ENVMAP
        radiance=getIBLRadiance(geometryViewDir,geometryNormal,max(.5,material.roughness));
        #endif
`);
  };
  m.customProgramCacheKey=()=>'studio-people-'+look;
}

/* ------------------------------------------------------------------ drawn screens */
export function board(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d',{willReadFrequently:true}),t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
  x.textBaseline='middle';return {c,x,t,w,h};
}

export const text=(x,s,px,py,size,col='#fff',al='center',wt=700)=>{x.font=`${wt} ${size}px ${FONT}`;x.textAlign=al;x.fillStyle=col;x.direction=/[\u0590-\u05ff]/.test(s)?'rtl':'ltr';x.fillText(s,px,py)};

export const pill=(x,a,b,w,h,r,col)=>{x.fillStyle=col;x.beginPath();x.roundRect(a,b,w,h,r);x.fill()};

/* A display = a feed (camera or canvas) + optional overlay, with a faint LCD falloff at grazing angles. */
export function display(feed,over,gain=1){
  return new T.ShaderMaterial({uniforms:{a:{value:feed},b:{value:over},on:{value:over?1:0},gain:{value:gain}},
    vertexShader:'varying vec2 q;varying vec3 n,v;void main(){q=vec2(uv.x,1.-uv.y);vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader:`uniform sampler2D a,b;uniform float on,gain;varying vec2 q;varying vec3 n,v;
      void main(){vec3 c=texture2D(a,q).rgb;vec4 o=texture2D(b,q)*on;c=mix(c,o.rgb,o.a);
        float f=abs(dot(normalize(n),normalize(v)));c=c*gain*(.55+.45*smoothstep(0.,.55,f))+vec3(.006);
        vec2 e=smoothstep(vec2(0.),vec2(.004),q)*smoothstep(vec2(0.),vec2(.004),1.-q);
        gl_FragColor=vec4(c*e.x*e.y,1.);
        #include <colorspace_fragment>
      }`});
}

/* Loads one room, dresses its materials and puts its people in place.
   R: urls {room,light,places,cast[],tex{material:url}}; screens: {meshName:material}. */
const breath=()=>new Promise(r=>setTimeout(r,12));
/* The two side walls are solid: from next door, or from most of the street, none of a room can be seen. */
export function sight(zone){
  const turn=(zone.a[0]+zone.a[1])/2-PI/2,half=(zone.a[1]-zone.a[0])/2,slope=Math.tan(half),long=1/Math.cos(half),spots=[];
  for(const y of [11.6,12.8,14.2,15.6,16.5])for(const q of [-.9,-.45,0,.45,.9])spots.push([q*y*slope,y]);
  const ball=new T.Sphere(new T.Vector3(),1.1);
  return (camera,view)=>{
    const c=camera.position;if(c.y>3.6)return true;
    const x=c.x*Math.cos(turn)-c.z*Math.sin(turn),y=-(c.x*Math.sin(turn)+c.z*Math.cos(turn));
    if(y>11&&y<17&&Math.abs(x)<y*slope)return true;           // already inside
    return spots.some(([u,v])=>(ball.center.set(u*Math.cos(turn)-v*Math.sin(turn),1.6,-u*Math.sin(turn)-v*Math.cos(turn)),!view||view.intersectsSphere(ball))&&[-1,1].every(s=>{             // does the line of sight cross wall s between its two ends?
      const a=x-s*y*slope,b=u-s*v*slope;if(a*b>=0)return true;
      const r=(y+(v-y)*a/(a-b))*long;return r<11.45||r>16.7;
    }));
  };
}
/* Compile and upload in small steps while the room is still hidden, so walking up to it stutters as little as possible. */
export const prepare=(renderer,scene,base,jobs=[],targets=[])=>async camera=>{
  // drawn before the campus: whatever the room hides is then never shaded, which is worth a third of the frame rate
  base.traverse(o=>{if(o.isMesh&&![o.material].flat().some(m=>m.transparent))o.renderOrder=-5});
  base.traverse(o=>{if(o.isSkinnedMesh){o.geometry.computeBoundingSphere();o.boundingSphere=o.geometry.boundingSphere.clone()}});
  await renderer.compileAsync(base,camera,scene);
  for(const [inner,eye,target] of targets){               // programs differ when the output is a texture
    const old=renderer.getRenderTarget(),tone=renderer.toneMapping;
    renderer.toneMapping=T.NoToneMapping;renderer.setRenderTarget(target);const done=renderer.compileAsync(inner,eye);
    renderer.setRenderTarget(old);renderer.toneMapping=tone;await done;
  }
  for(const run of jobs){run();await breath()}
  const maps=new Set();base.traverse(o=>{if(o.isMesh)for(const v of Object.values(o.material))if(v?.isTexture&&v.image)maps.add(v)});
  for(const m of maps){renderer.initTexture(m);await breath()}
};
let gltf=null,pmrem=null;
export function models(){
  if(!gltf){
    const draco=new DRACOLoader();gltf=new GLTFLoader();
    draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.1/examples/jsm/libs/draco/');draco.setDecoderConfig({type:'js'});gltf.setDRACOLoader(draco);
  }
  return gltf;
}
/* Decoded off the main thread, so the upload itself is quick. */
export async function image(url){
  const b=await createImageBitmap(await (await fetch(url)).blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'});
  const t=new T.Texture(b);t.flipY=false;t.needsUpdate=true;return t;
}
export function reflections(renderer,hdr){
  pmrem??=new T.PMREMGenerator(renderer);const target=pmrem.fromEquirectangular(hdr),env=target.texture;env.userData.target=target;hdr.dispose();return env;
}
/* Give a room's graphics memory back. Everything it holds was fetched for it alone, so it can simply be opened again later. */
export function release(update){
  const {base}=update.debug,maps=new Set(),drop=v=>{if(v?.isTexture)maps.add(v)};
  for(const top of [base,...(update.inner||[])])top.traverse(o=>{
    o.geometry?.dispose();o.skeleton?.dispose();if(o.isInstancedMesh)o.dispose();
    for(const m of [o.material].flat())if(m){Object.values(m).forEach(drop);for(const u of Object.values(m.uniforms||{}))drop(u.value);m.dispose()}
  });
  for(const t of maps){t.dispose();t.userData.target?.dispose();t.image?.close?.()}
  base.removeFromParent();
}
/* Called behind the opening curtain: the filter's own shaders are ready before the first room needs them. */
export function warmUp(renderer){
  const t=new T.DataTexture(new Uint16Array(256*128*4),256,128,T.RGBAFormat,T.HalfFloatType);t.needsUpdate=true;reflections(renderer,t).userData.target.dispose();
}
export async function openRoom(scene,renderer,R,zone,{screens={},look='workshop',daylight=true}={}){
  const loader=models();
  const names=Object.keys(R.tex);
  const [room,light,places,texs,hdr,cast]=await Promise.all([loader.loadAsync(R.room),image(R.light),fetch(R.places).then(r=>r.json()),
    Promise.all(names.map(n=>image(R.tex[n]))),new RGBELoader().loadAsync(R.env),Promise.all(R.cast.map(u=>loader.loadAsync(u)))]);
  for(const t of [light,...texs]){t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8}
  light.channel=1;light.wrapS=light.wrapT=T.ClampToEdgeWrapping;light.generateMipmaps=false;light.minFilter=T.LinearFilter;
  const base=new T.Group(),panels={},moving={},lit=[];
  base.rotation.y=(zone.a[0]+zone.a[1])/2-PI/2;base.add(room.scene);base.updateMatrixWorld();
  base.traverse(o=>{
    if(/^MV_/.test(o.name)&&!moving[o.name])moving[o.name]=o;
    if(!o.isMesh)return;
    o.castShadow=o.receiveShadow=false;
    const m=o.material,n=m.name;
    if(screens[o.name]){o.material=screens[o.name];o.material.side=T.FrontSide;panels[o.name]=o;return}
    if(ACCENT[n]!==undefined){o.material=new T.MeshBasicMaterial({color:new T.Color(ACCENT[n]).multiplyScalar(n.startsWith('lamp')?1.7:1.25)});return}
    const i=names.indexOf(n);if(i>=0){m.map=texs[i];m.color.set(0xffffff)}
    const big=o.name.includes('_big_');
    if(big){m.lightMap=light;m.lightMapIntensity=HEADROOM}
    if(daylight){const over=o.name.includes('_over_')||n==='ceil';o.receiveShadow=!over;o.castShadow=!over&&!big;baked(m,null,!over)}else baked(m,null);
    m.side=T.FrontSide;lit.push(m);
  });
  // the room reflects itself: captured once by build/room_env.cjs
  scene.add(base);base.visible=false;const env=reflections(renderer,hdr);await breath();
  for(const m of lit)m.envMap=env;
  await breath();
  const toRoom=base.matrixWorld.clone().invert(),actors=[],folk=[];
  cast.forEach((g,i)=>{
    const p=places.people[i],o=g.scene;o.position.set(p.x,p.z,-p.y);o.rotation.y=p.yaw;base.add(o);folk.push(o);
    o.traverse(q=>{
      if(!q.isMesh)return;
      q.frustumCulled=false;q.castShadow=q.receiveShadow=false;
      const m=q.material;m.alphaTest=.42;m.transparent=false;m.depthWrite=true;m.side=T.DoubleSide;m.metalness=0;m.userData.room=toRoom;if(m.map)m.map.anisotropy=4;studio(m,env,look);
    });
    const mix=new T.AnimationMixer(o);mix.clipAction(g.animations[0]).play();mix.setTime(0);actors.push(mix);
  });
  const blob=board(64,64);{const g=blob.x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,0)');blob.x.fillStyle=g;blob.x.fillRect(0,0,64,64);blob.t.needsUpdate=true}
  for(const p of places.people)if(p.stand){
    const m=new T.Mesh(new T.PlaneGeometry(.78,.62),new T.MeshBasicMaterial({map:blob.t,transparent:true,depthWrite:false}));
    m.rotation.x=-PI/2;m.position.set(p.x,p.z+.012,-p.y);base.add(m);
  }
  for(const o of Object.values(panels)){
    o.geometry.computeBoundingSphere();
    o.userData.at=o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
    o.userData.out=new T.Vector3().fromBufferAttribute(o.geometry.attributes.normal,0).transformDirection(o.matrixWorld);
  }
  const open=sight(zone);
  /* jobs: [{on:screen,every:frames,run(t)}], live(t): whatever else moves. */
  const centre=new T.Vector3(0,1.6,-14).applyMatrix4(base.matrixWorld),ball=new T.Sphere(centre,4.6),view=new T.Frustum(),mat=new T.Matrix4(),line=new T.Vector3();
  let t=31,tick=0,rest=0,jobs=[],live=()=>{};
  const all=()=>{live(t);for(const j of jobs)j.run(t)};
  const seen=(o,camera)=>view.intersectsSphere(o.userData.at)&&line.subVectors(camera.position,o.userData.at.center).dot(o.userData.out)>0;
  const update=(dt,camera)=>{
    const d=camera.position.distanceTo(centre);
    view.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const shown=d<34&&open(camera,view);if(shown&&!base.visible)renderer.shadowMap.needsUpdate=true;
    base.visible=shown;if(!base.visible)return;
    const inside=view.intersectsSphere(ball);
    for(const o of folk)o.visible=d<19&&inside;
    if(!dt||d>=13||!inside)return;
    t+=dt;tick++;for(const m of actors)m.update(dt);live(t);
    const due=jobs.filter(j=>tick-(j.last||0)>=j.every&&seen(panels[j.on],camera)).sort((a,b)=>(tick-(b.last||0))/b.every-(tick-(a.last||0))/a.every);
    // one small repaint at a time, with a frame or two of rest after it
    if(due.length&&(tick-rest>2||due[0].every<4)){due[0].run(t);due[0].last=rest=tick}
  };
  update.debug={base,actors,places,moving,set:v=>{t=v;for(const m of actors)m.setTime(v);all()}};
  return {base,room,places,moving,update,env,play(l,j,targets){live=l;jobs=j;live(t);update.inner=targets?.map(q=>q[0]);update.ready=prepare(renderer,scene,base,jobs.map(q=>()=>q.run(t)),targets);return update}};
}
