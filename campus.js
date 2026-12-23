import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {sin,cos,PI}=Math, TAU=PI*2;
const vec=(...args)=>new T.Vector3(...args);
const polar=(r,a,y)=>vec(r*cos(a),y,-r*sin(a));
const paint=(color,options)=>new T.MeshStandardMaterial({color,...options});
const solid=color=>new T.MeshBasicMaterial({color,toneMapped:false});
const box=new T.BoxGeometry(), tube=new T.CylinderGeometry(1,1,1,16);
function mesh(parent,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material);
  m.position.set(x,y,z);
  m.castShadow=m.receiveShadow=!material.isMeshBasicMaterial;
  parent.add(m);
  return m;
}
function block(parent,mat,x,y,z,w,h,d){
  const m=mesh(parent,box,mat,x,y,z);
  m.scale.set(w,h,d);
  return m;
}
function cylinder(parent,mat,x,y,z,r,h){
  const m=mesh(parent,tube,mat,x,y,z);
  m.scale.set(r,h,r);
  return m;
}
function canvasTexture(size,draw){
  const c=document.createElement('canvas');
  c.width=c.height=size;
  draw(c.getContext('2d'),size);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
function randomSource(){
  let n=5823;
  return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
}
function batches(parent,geometry,material,items,shadow=true){
  if(!items.length)return;
  const m=new T.InstancedMesh(geometry,material,items.length);
  const temp=new T.Object3D();
  items.forEach(([p,s,yaw=0,pitch=0,col,roll=0],i)=>{
    temp.position.copy(p); temp.scale.set(...s);
    temp.rotation.set(pitch,yaw,roll,'YXZ'); temp.updateMatrix();
    m.setMatrixAt(i,temp.matrix);
    if(col)m.setColorAt(i,new T.Color(col));
  });
  m.castShadow=shadow;m.receiveShadow=true;
  parent.add(m);
  return m;
}

function horizon(scene,random,sunDir){
  const noise=canvasTexture(256,(ctx,n)=>{
    const data=ctx.createImageData(n,n);
    for(let j=0;j<data.data.length;j+=4){
      data.data[j]=data.data[j+1]=data.data[j+2]=random()*255;
      data.data[j+3]=255;
    }
    ctx.putImageData(data,0,0);
  });
  noise.colorSpace=T.NoColorSpace;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  const sky=new T.ShaderMaterial({
    uniforms:{noise:{value:noise},sun:{value:sunDir},dusk:{value:0}},
    vertexShader:`varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;
      uniform sampler2D noise;
      uniform vec3 sun;
      uniform float dusk;
      void main(){
        vec3 d=normalize(v);
        float mu=max(0.,dot(d,sun));
        vec3 horizon=mix(vec3(.92,.93,.9),vec3(1.,.53,.27),dusk);
        vec3 high=mix(vec3(.06,.32,.64),vec3(.065,.105,.28),dusk);
        vec3 c=mix(horizon,high,pow(smoothstep(-.07,.77,d.y),.39));
        vec2 uv=d.xz/max(.045,d.y+.055)*.014;
        float f=0.,w=.51;
        for(int i=0;i<6;i++){
          f+=texture2D(noise,uv).r*w;
          uv=mat2(1.7,1.1,-1.1,1.7)*uv; w*=.51;
        }
        float cloud=smoothstep(.53,.74,f)*smoothstep(.005,.18,d.y);
        c=mix(c,mix(vec3(1.,.989,.945),vec3(.99,.66,.53),dusk),cloud*.89);
        c+=vec3(1.,.79,.54)*(.46*pow(mu,9.)+1.2*pow(mu,180.)+5.*pow(mu,2100.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    side:T.BackSide,depthWrite:false
  });
  const dome=mesh(scene,new T.SphereGeometry(330,48,24),sky);
  dome.castShadow=false;dome.renderOrder=5;
  for(let j=0;j<3;j++){
    const geo=new T.CylinderGeometry(115+j*50,115+j*50,1,256,1,true);
    const attr=geo.attributes.position;
    for(let i=0;i<attr.count;i++){
      const a=i/256*TAU;
      attr.setY(i,attr.getY(i)<0?-10:6+j*7+sin(6*a+j)*3+sin(13*a)*1.8+sin(34*a+j)*.8+random());
    }
    const hills=mesh(scene,geo,new T.MeshBasicMaterial({color:[0x6b866d,0x668592,0x869dad][j],side:T.DoubleSide}));
    hills.frustumCulled=false;
  }
  const city=[],woods=[];
  for(let j=0;j<210;j++){
    const a=random()*TAU,r=72+random()*44,h=3+random()**3*14;
    city.push([polar(r,a,h/2-1),[4+random()*5,h,6],a,0,random()<.5?0xb3b8b3:0xdad4c8]);
    for(let i=0;i<3;i++)woods.push([polar(56+random()*25,a+.08*i,1),[4,1+random()*5,4],a,0,random()<.5?0x688350:0x416553]);
  }
  batches(scene,box,paint(0xffffff),city,false);
  batches(scene,new T.IcosahedronGeometry(1,1),paint(0xffffff,{flatShading:true}),woods,false);
  return sky.uniforms;
}

function landscape(scene,root,random){
  const leaves=canvasTexture(256,(ctx,n)=>{
    ctx.lineCap='round';
    for(let k=0;k<26;k++){
      const a=random()*TAU,len=35+random()*74;
      ctx.strokeStyle='#594730';ctx.lineWidth=1.7;
      ctx.beginPath();ctx.moveTo(n/2,n/2);ctx.lineTo(128+len*cos(a),128+len*sin(a));ctx.stroke();
      for(let j=0;j<21;j++){
        const l=(.28+.7*random())*len,b=a+(random()-.5)*.55;
        ctx.fillStyle=['#e5e9b2','#f6f3bd','#aabc85','#b6cf8f','#829865'][Math.floor(random()*5)];
        ctx.beginPath();ctx.ellipse(128+l*cos(b),128+l*sin(b),5+random()*6,3+random()*3,b+sin(j)*.9,0,TAU);ctx.fill();
      }
    }
  });
  const sprays=[],branches=[],shadows=[],crowns=[];
  const shade=canvasTexture(128,ctx=>{
    const gr=ctx.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0,'#16251cc0');gr.addColorStop(.48,'#18291d60');gr.addColorStop(1,'#13221300');
    ctx.fillStyle=gr;ctx.fillRect(0,0,128,128);
  });
  const plane=new T.PlaneGeometry();
  function tree(r,a,h){
    const p=polar(r,a,0);
    const hue=.223+random()*.071;
    shadows.push([polar(r,a,.032),[5,5,1],0,-PI/2]);
    for(let k=0;k<9;k++){
      const b=2.4*k+a, spread=k===0?0:.75+random()*.53;
      const y=h*(k===0?.94:.59+random()*.26);
      const center=vec(p.x+cos(b)*spread,y,p.z+sin(b)*spread);
      const len=Math.hypot(spread,y-h*.38);
      branches.push([vec((p.x+center.x)/2,(y+h*.38)/2,(p.z+center.z)/2),[.058,len,.058],PI/2-b,Math.asin(spread/len)]);
      const size=.68+random()*.36;
      const tint=l=>new T.Color().setHSL(hue,.36+random()*.16,l);
      crowns.push([center,[size*.39,size*.42,size*.39],a,b,tint(.062)]);
      for(let j=0;j<22;j++){
        const ang=random()*TAU,u=random()*2-1,dx=Math.sqrt(1-u*u);
        const at=center.clone().addScaledVector(vec(dx*cos(ang),u,dx*sin(ang)),size*.78);
        const s=size*(1.29+.39*random());
        sprays.push([at,[s,s,1],PI/2-ang,-Math.asin(u)*.85,tint(.12+u*.064+random()*.095),random()*PI]);
      }
    }
  }
  for(let i=0;i<24;i++)tree(23.85,(7.5+15*i)*PI/180,i%2?5.6:4.4);
  for(let i=0;i<30;i++){
    const a=(5+12*i)*PI/180;
    if(Math.abs(a-PI)>PI/20)tree(i%3?48.8:50.6,a,i%3?5.6:6.8);
  }
  root.traverse(m=>{
    if(m.isMesh && m.material.name==='foliage') filterFaces(m,(_,y)=>y>1.9);
  });
  batches(scene,new T.CylinderGeometry(.43,1.45,1,6),paint(0x654737),branches);
  batches(scene,new T.IcosahedronGeometry(1,1),paint(0xffffff),crowns);
  batches(scene,plane,paint(0xffffff,{map:leaves,side:T.DoubleSide,alphaTest:.28,roughness:1}),sprays,false);
  batches(scene,plane,new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),shadows,false);
  return shade;
}

// The export batches objects by material. Remove just the triangles of props being replaced.
function filterFaces(mesh,drop){
  const geo=mesh.geometry, attr=geo.attributes.position, idx=geo.index;
  const keep=[];
  for(let i=0;i<(idx?idx.count:attr.count);i+=3){
    const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;
    if(!drop((attr.getX(a)+attr.getX(b)+attr.getX(c))/3,
             (attr.getY(a)+attr.getY(b)+attr.getY(c))/3,
             (attr.getZ(a)+attr.getZ(b)+attr.getZ(c))/3))keep.push(a,b,c);
  }
  geo.setIndex(keep);
}

function architecture(scene,root,random){
  const bronze=paint(0x34414a,{metalness:.52,roughness:.36}),oak=paint(0xffffff);
  const light=solid(0xffdf9c), fins=[],bands=[],lines=[];
  function strip(list,r,y,d,h,count,start=0,arc=TAU){
    for(let i=0;i<count;i++){
      const a=start+(i+.5)*arc/count;
      list.push([polar(r,a,y),[d,h,2*r*Math.tan(arc/count/2)+.006],a]);
    }
  }
  const woodTone=()=>new T.Color().setHSL(.062+random()*.017,.46,.26+random()*.12,T.SRGBColorSpace);
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    for(let k=-20;k<=20;k++){
      if(Math.abs(k)<(i===6?16:11))continue;
      const b=a+k*.0127;
      fins.push([polar(17.61,b,2.12),[.245,4.13,.115],b+.21,0,woodTone()]);
    }
    if(i!==6){
      strip(bands,17.74,3.51,.64,.095,9,a-.14,.28);
      strip(bands,17.63,.95,.36,.09,9,a-.14,.28);
      strip(lines,17.89,3.45,.047,.026,9,a-.138,.276);
    }
    for(let k=-4;k<=4;k++){
      const b=a+k*.049;
      fins.push([polar(11.61,b,6.83),[.4,3.79,.083],b+.34,0,woodTone()]);
    }
    for(let k=-6;k<=6;k++){
      const b=a+k*.036;
      fins.push([polar(7.01,b,8.39),[7.63,.16,.083],b,0,woodTone()]);
    }
    strip(lines,10.98,3.24,.042,.048,16,a-.247,.494);
    strip(bands,11,3.32,.24,.09,16,a-.25,.5);
  }
  strip(bands,17.6,4.36,.62,.32,144);
  strip(bands,17.55,.126,.14,.22,144,PI+.2,TAU-.4);
  strip(lines,17.8,4.18,.065,.046,144);
  strip(bands,11.78,8.92,.66,.45,120);
  strip(bands,11.72,4.98,.48,.23,120);
  strip(lines,12,8.71,.06,.055,120);
  strip(lines,11.82,5.12,.09,.043,120);
  strip(bands,20.86,3.73,.24,.39,42,PI-.263,.526);
  strip(lines,20.96,3.52,.045,.042,42,PI-.263,.526);
  for(let k=-20;k<=20;k++){
    const a=PI+k*.0125;
    fins.push([polar(19.1,a,3.55),[3.35,.105,.123],a,0,woodTone()]);
  }
  for(const [r,y] of [[2.7,8.17],[8,8.1],[3.1,4.74],[3.04,3.39]]){
    const hoop=mesh(scene,new T.TorusGeometry(r,.028,6,128),light,0,y);
    hoop.rotation.x=PI/2;
  }
  batches(scene,box,oak,fins);
  batches(scene,box,bronze,bands);
  batches(scene,box,light,lines,false);
  const wordmark=canvasTexture(1024,(ctx,n)=>{
    ctx.fillStyle='#152733';ctx.fillRect(0,0,n,n);
    ctx.save();ctx.scale(1,6.8);ctx.fillStyle='#fff6dc';ctx.textAlign='center';
    ctx.direction='rtl';ctx.font='700 90px Rubik, Arial';
    ctx.fillText('מרכז כשירויות STEM',512,106,940);ctx.restore();
    ctx.fillStyle='#ffbf57';ctx.fillRect(0,995,n,29);
  });
  wordmark.anisotropy=12;
  const logo=mesh(scene,new T.PlaneGeometry(5.3,.78),new T.MeshBasicMaterial({map:wordmark,toneMapped:false}),-21,3.83);
  logo.rotation.y=-PI/2;
  // Project low furniture and wall contacts onto one soft occlusion layer at floor level.
  const contact=canvasTexture(1536,(ctx,n)=>{
    ctx.fillStyle='#291b0f';ctx.translate(n/2,n/2);ctx.scale(n/40,n/40);
    root.traverse(o=>{
      if(!o.isMesh||!o.name.startsWith('built__')||/floor|glass|paving|grass|sign|net/.test(o.material.name))return;
      const g=o.geometry,p=g.attributes.position;
      if(!g.index)return;
      for(let j=0;j<g.index.count;j+=3){
        const i=g.index.getX(j),b=g.index.getX(j+1),c=g.index.getX(j+2);
        if(p.getY(i)<.025||p.getY(i)>.62||Math.abs(p.getX(i))>19||Math.abs(p.getZ(i))>19)continue;
        ctx.beginPath();ctx.moveTo(p.getX(i),p.getZ(i));ctx.lineTo(p.getX(b),p.getZ(b));ctx.lineTo(p.getX(c),p.getZ(c));ctx.fill();
      }
    });
    ctx.resetTransform();
    const orig=document.createElement('canvas');orig.width=orig.height=n;orig.getContext('2d').drawImage(ctx.canvas,0,0);
    ctx.clearRect(0,0,n,n);ctx.globalAlpha=.65;ctx.filter='blur(7px)';ctx.drawImage(orig,0,0);
    ctx.filter='blur(1.7px)';ctx.drawImage(orig,0,0);
  });
  const ground=mesh(scene,new T.PlaneGeometry(40,40),new T.MeshBasicMaterial({map:contact,opacity:.66,transparent:true,depthWrite:false}),0,.016);
  ground.rotation.x=-PI/2;
}

// Merge the rigid coloured parts of each vehicle, keeping its wheels and rotors independent.
function body(parent){
  const parts=[];
  for(const part of [...parent.children]){
    part.updateMatrix();
    const g=part.geometry.clone().applyMatrix4(part.matrix);
    const color=[];
    for(let i=0;i<g.attributes.position.count;i++)color.push(...part.material.color.toArray());
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    parts.push(g);parent.remove(part);
  }
  mesh(parent,mergeGeometries(parts),paint(0xffffff,{vertexColors:true,metalness:.24,roughness:.35}));
  parts.forEach(p=>p.dispose());
}
const graphite=paint(0x1c2938), ivory=paint(0xf1f1e9), cyan=solid(0x49ffed), gold=paint(0xfa922d);
function aircraft(parent,scale){
  const g=new T.Group(), rotors=[];
  g.scale.setScalar(scale);parent.add(g);
  block(g,ivory,0,.02,0,.18,.072,.27);
  block(g,graphite,0,-.026,0,.144,.052,.26);
  block(g,gold,0,.06,0,.055,.015,.26);
  block(g,graphite,0,-.06,.127,.085,.073,.068);
  cylinder(g,cyan,0,-.06,.166,.023,.016).rotation.x=PI/2;
  for(const x of [-1,1])for(const z of [-1,1]){
    block(g,graphite,x*.119,0,z*.119,.036,.031,.313).rotation.y=x*z*PI/4;
    cylinder(g,graphite,x*.22,.01,z*.22,.034,.065);
    cylinder(g,z===1?cyan:gold,x*.22,.04,z*.22,.035,.016);
    cylinder(g,graphite,x*.111,-.057,z*.111,.009,.115);
  }
  body(g);
  for(const x of [-1,1])for(const z of [-1,1]){
    const blade=block(g,graphite,x*.22,.061,z*.22,.337,.005,.026);
    rotors.push(blade);
    const disc=cylinder(g,new T.MeshBasicMaterial({color:0x98a7b1,transparent:true,opacity:.19,depthWrite:false}),x*.22,.062,z*.22,.174,.002);
    disc.castShadow=false;
  }
  return {g,rotors};
}
function rover(parent,color){
  const g=new T.Group(), tires=[];
  parent.add(g);
  const shell=paint(color);
  block(g,graphite,0,.087,0,.29,.079,.39);
  block(g,shell,0,.153,-.02,.305,.082,.33);
  block(g,ivory,0,.203,-.019,.19,.025,.23);
  block(g,graphite,0,.236,.114,.215,.083,.076);
  cylinder(g,graphite,0,.25,-.08,.057,.08);
  cylinder(g,shell,0,.298,-.08,.063,.018);
  for(const x of [-1,1]){
    cylinder(g,cyan,x*.057,.24,.157,.024,.013).rotation.x=PI/2;
    block(g,ivory,x*.09,.11,.2,.066,.022,.016);
  }
  body(g);
  for(const x of [-1,1])for(const z of [-1,1]){
    const tire=new T.Group();g.add(tire);tire.position.set(.177*x,.084,.135*z);
    cylinder(tire,graphite,0,0,0,.079,.063).rotation.z=PI/2;
    cylinder(tire,shell,.032*x,0,0,.054,.012).rotation.z=PI/2;
    block(tire,ivory,.041*x,0,0,.006,.083,.01);
    body(tire);tires.push(tire);
  }
  return {g,tires};
}

function exhibits(scene,root,shade){
  const props=[
    [15.3,.9,1.65,.38],[15.6,-1.1,.03,.38],
    [15.9,-.9,.1,.31],[15,.6,.1,.31],[16.3,1.1,.1,.31]
  ].map(([r,t,y,tol],i)=>[polar(r,(i<2?11:10)*PI/6+t/r,y),tol]);
  root.traverse(o=>{
    if(!o.isMesh||!['plastic_black','glass_dark','alu','card_blue','pcb','led_green','rubber'].includes(o.material.name))return;
    filterFaces(o,(x,y,z)=>props.some(([p,r])=>y>=p.y-.01&&y<p.y+.18&&(p.x-x)**2+(p.z-z)**2<r*r));
  });
  const angle=10*PI/6;
  root.traverse(o=>{
    if(!o.isMesh||!['accent_robot','plastic_black','rubber','paint_hazard'].includes(o.material.name))return;
    filterFaces(o,(x,y,z)=>{
      const r=x*cos(angle)-z*sin(angle),t=-x*sin(angle)-z*cos(angle);
      return r>29.25&&r<33.65&&Math.abs(t)<4.1&&y<.96;
    });
  });
  const grid=canvasTexture(128,ctx=>{
    ctx.strokeStyle='#2b3840';ctx.lineWidth=2.2;
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(128,128);ctx.moveTo(0,128);ctx.lineTo(128,0);ctx.stroke();
  });
  grid.wrapS=grid.wrapT=T.RepeatWrapping;
  root.traverse(o=>{
    if(!o.isMesh||o.material.name!=='net')return;
    const mat=o.material.clone();
    mat.map=grid.clone();mat.map.repeat.setScalar(o.name.includes('__o')?9:1.2);
    mat.opacity=.17;mat.color.set(0xffffff);mat.needsUpdate=true;o.material=mat;
  });
  const modules=[];
  for(const [id,r,a] of [['drone',15.6,11],['robot',15.5,10],['g_droneport',31.4,11],['g_track',31.4,10]]){
    const base=new T.Group();base.name=id;
    base.position.copy(polar(r,a*PI/6,0));
    base.rotation.y=a*PI/6+PI/2;
    scene.add(base);
    const movers=[];
    const outdoor=r>20;
    if(a===11){
      if(!outdoor)flightMarkings(base);
      for(let i=0;i<2;i++){
        const {g,rotors}=aircraft(base,outdoor?1.3:.91);
        g.name='quad-'+i;
        const shadow=mesh(base,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}));
        shadow.rotation.x=-PI/2;
        movers.push(t=>{
          const u=t*(outdoor?.49:.86)+i*PI;
          const x=(outdoor?4.35:1.52)*sin(u),z=(outdoor?1.19:.68)*cos(u);
          const h=outdoor?3.68+.41*sin(u*2.0+i):1.58+.62*sin(u*2.0+i)+.09*sin(4*u);
          g.position.set(x,h,z);
          g.rotation.set(-.084*cos(u),Math.atan2((outdoor?4.35:1.52)*cos(u),-(outdoor?1.19:.68)*sin(u)),.14+.038*sin(u),'YXZ');
          for(let k=0;k<4;k++)rotors[k].rotation.y=t*(k===0||k===3?39:-39);
          shadow.position.set(x,outdoor?.068:.021,z);shadow.material.opacity=.55/(1+h*.52);
        });
      }
    }else{
      const count=outdoor?2:3;
      if(outdoor){
        const cones=[];
        for(let j=-2;j<=2;j++){
          const b=j*2/31.4;
          cones.push([vec(31.4*sin(b),.23,31.4*(1-cos(b))),[.23,.44,.23]]);
        }
        batches(base,new T.CylinderGeometry(.24,1,1,12),gold,cones);
      }
      for(let i=0;i<count;i++){
        const {g,tires}=rover(base,[0xfca121,0x168bde,0x28a181][i]);
        g.name='robot-'+i;
        if(outdoor)g.scale.setScalar(1.33);
        let distance=0;
        movers.push((t,dt)=>{
          const rate=outdoor?.42:.64;
          const u=t*rate+TAU*i/count;
          const rx=outdoor?5.26:1.22, rz=outdoor?1.02:.855;
          const x=rx*sin(u),z=rz*cos(u);
          const dx=rx*cos(u),dz=-rz*sin(u);
          if(outdoor){
            const b=x/31.4,r=31.4-z;
            g.position.set(r*sin(b),.025,31.4-r*cos(b));
            g.rotation.y=Math.atan2(dx*r/31.4,dz)-b;
          }else{
            g.position.set(x,.012,z);g.rotation.y=Math.atan2(dx,dz);
          }
          distance+=dt*rate*Math.hypot(outdoor?dx*(31.4-z)/31.4:dx,dz);
          for(const tire of tires)tire.rotation.x=distance/(.079*g.scale.x);
        });
      }
    }
    modules.push({base,movers});
  }
  return (t,dt,camera)=>{
    for(const m of modules){
      m.base.visible=m.base.position.distanceToSquared(camera.position)<42**2;
      if(m.base.visible)for(const move of m.movers)move(t,dt);
    }
  };
}

export function buildCampus(scene,root,sun,direction,hemi){
  const random=randomSource();
  const sky=horizon(scene,random,direction);
  const shade=landscape(scene,root,random);
  const animate=exhibits(scene,root,shade);
  facadeDetails(scene,root);
  const wind=flags(scene,root);
  figures(root);
  exhibitsGraphics(scene);
  const kinetic=installations(scene,random);
  architecture(scene,root,random);
  let time=0,warmth=0;
  const cool=new T.Color(0xffefda),warm=new T.Color(0xffa65e);
  const blue=new T.Color(0xddebff),violet=new T.Color(0xb1b5f1);
  const dayFog=new T.Color(0xb4cbd4),duskFog=new T.Color(0xe1aca0);
  return (dt,camera,dusk,moving)=>{
    if(moving)time+=dt;
    kinetic(time);
    if(camera.position.x<-7)wind(time);
    animate(time,moving?dt:0,camera);
    const goal=dusk?1:0;
    if(warmth!==goal){
      warmth=T.MathUtils.damp(warmth,goal,4,moving?dt:10);
      if(Math.abs(warmth-goal)<.002)warmth=goal;
      sky.dusk.value=warmth;
      sun.color.lerpColors(cool,warm,warmth);
      sun.intensity=2.16-.54*warmth;
      hemi.color.lerpColors(blue,violet,warmth);
      hemi.intensity=1.02-.49*warmth;
      scene.fog.color.lerpColors(dayFog,duskFog,warmth);
      direction.set(-.65,.74-.49*warmth,.41).normalize();
    }
  };
}

// Draco keeps hard edges split. Recover the individual rigid body parts by position and
// round their silhouettes while retaining the authored pose, atlas colours and leg pivots.
function figures(root){
  const blocked=[polar(13.3,11*PI/6-.1/13.3,0),polar(13.85,10*PI/6-.3/13.85,0)];
  for(const sector of [10,11]){
    const a=sector*PI/6;
    for(const [r,t] of [[30.5,-1.4],[30.9,2.9],[31.8,-3.4]]){
      blocked.push(polar(r,a,0).addScaledVector(vec(-sin(a),0,-cos(a)),t));
    }
  }
  blocked.push(polar(7.45,10*PI/6+PI/180,0));
  const cube=new T.BoxGeometry(1,1,1,3,3,3),ball=new T.SphereGeometry(1,12,8);
  root.traverse(o=>{
    if(!o.isMesh||o.material.name!=='people')return;
    const geo=o.geometry,{position:p,uv}=geo.attributes;
    const groups=new Map(),seen=new Map(),ids=new Int32Array(p.count);
    for(let i=0;i<p.count;i++){
      const key=[p.getX(i),p.getY(i),p.getZ(i),uv.getX(i),uv.getY(i)].join(',');
      if(!seen.has(key))seen.set(key,i);
      ids[i]=seen.get(key);
    }
    function rootId(i){
      while(ids[i]!==i)i=ids[i];
      return i;
    }
    const idx=geo.index.array;
    for(let i=0;i<idx.length;i+=3){
      const k=rootId(idx[i]);
      ids[rootId(idx[i+1])]=k;ids[rootId(idx[i+2])]=k;
    }
    for(const i of seen.values()){
      const k=rootId(i);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(vec().fromBufferAttribute(p,i));
    }
    const parts=[];
    for(const [k,pts] of groups){
      const bounds=new T.Box3().setFromPoints(pts),c=bounds.getCenter(vec()),size=bounds.getSize(vec());
      if(blocked.some(b=>Math.hypot(c.x-b.x,c.z-b.z)<.62))continue;
      let g;
      if(pts.length===8){
        const corner=pts[0];
        const edges=pts.slice(1).map(v=>v.clone().sub(corner)).sort((a,b)=>a.lengthSq()-b.lengthSq());
        const axes=[];
        for(const e of edges){
          const n=e.clone().normalize();
          if(axes.every(ax=>Math.abs(n.dot(ax))<.045))axes.push(n);
          if(axes.length===3)break;
        }
        if(axes.length!==3)continue;
        if(axes[0].clone().cross(axes[1]).dot(axes[2])<0)axes[2].negate();
        const half=axes.map(axis=>Math.max(...pts.map(v=>Math.abs(v.clone().sub(c).dot(axis)))));
        const rad=half[0]*.84;
        g=cube.clone();
        const pos=g.attributes.position,normal=g.attributes.normal;
        for(let j=0;j<pos.count;j++){
          const q=vec().fromBufferAttribute(pos,j);
          const n=vec(...q.toArray().map(v=>Math.abs(v)>.3?Math.sign(v):0)).normalize();
          const xyz=q.toArray().map((v,i)=>Math.sign(v)*(half[i]-rad)+rad*n.getComponent(i));
          pos.setXYZ(j,...xyz);normal.setXYZ(j,n.x,n.y,n.z);
        }
        g.applyMatrix4(new T.Matrix4().makeBasis(...axes));
      }else{
        const hair=size.y<.067;
        g=ball.clone().scale(size.x*.56,size.y*(hair?1.06:.6),size.z*.57);
      }
      g.translate(c.x,c.y,c.z);
      const u=g.attributes.uv;
      for(let j=0;j<u.count;j++)u.setXY(j,uv.getX(k),uv.getY(k));
      parts.push(g);
    }
    if(parts.length)o.geometry=mergeGeometries(parts);else o.visible=false;
    parts.forEach(g=>g.dispose());geo.dispose();
  });
}

function installations(scene,random){
  const seedling=[],garden=new T.Group();
  scene.add(garden);garden.rotation.y=PI/3+PI/2;
  garden.position.copy(polar(30.1,PI/3,0));
  for(let row=-1;row<=1;row++)for(let x=-4;x<=4;x++)for(let side of [-1,1]){
    for(let k=0;k<10;k++){
      const a=k*2.4+side*.4, h=random()*.14;
      seedling.push([vec(row*4.9+x*.295+.08*sin(a),.57+h,side*.21+.08*cos(a)),
          [.056,.02,.15+h*.35],a,-.33-h*6,k%3?0x509343:0x99b849]);
    }
  }
  batches(garden,new T.SphereGeometry(1,7,4),paint(0xffffff),seedling);

  const mobile=new T.Group();
  mobile.position.y=3.16;scene.add(mobile);
  const satellites=[];
  for(let k=0;k<3;k++){
    const pivot=new T.Group();pivot.rotation.y=k*PI/3;pivot.rotation.x=.58;
    mobile.add(pivot);
    const rim=mesh(pivot,new T.TorusGeometry(.84,.012,5,72),solid([0xffce72,0x53ebdf,0x53aaff][k]));
    rim.rotation.x=PI/2;
    satellites.push(mesh(pivot,new T.SphereGeometry(.092,14,10),rim.material));
  }
  mesh(mobile,new T.IcosahedronGeometry(.278,1),paint(0x137b9e,{metalness:.43,roughness:.19,flatShading:true}));
  mesh(mobile,new T.IcosahedronGeometry(.28,1),new T.MeshBasicMaterial({color:0xbafffa,wireframe:true}));
  cylinder(scene,graphite,0,5.85,0,.009,4.96);
  return t=>{
    mobile.rotation.y=t*.32;
    for(let i=0;i<3;i++){
      const a=t*(.77+i*.19)+i*2.1;
      satellites[i].position.set(.84*cos(a),0,.84*sin(a));
    }
  };
}

function exhibitsGraphics(scene){
  function board(sector,r,t,height,width,depth,title,body,accent){
    const a=sector*PI/6, ratio=width/depth;
    const c=document.createElement('canvas');
    c.width=1024;c.height=Math.round(1024/ratio);
    const ctx=c.getContext('2d'),h=c.height;
    ctx.fillStyle='#0c2939';ctx.fillRect(0,0,1024,h);
    ctx.strokeStyle=accent;ctx.lineWidth=2;
    for(let i=0;i<9;i++){
      ctx.beginPath();ctx.ellipse(169,h*.53,58+15*i,h*.24,i*.32,0,TAU);ctx.stroke();
    }
    ctx.fillStyle=accent;
    ctx.beginPath();ctx.arc(169,h*.53,22,0,TAU);ctx.fill();
    ctx.textAlign='right';ctx.direction='rtl';ctx.font='700 '+Math.min(76,h*.2)+'px Rubik,Arial';
    ctx.fillStyle='white';ctx.fillText(title,967,h*.48,595);
    ctx.font='500 '+Math.min(48,h*.143)+'px Heebo,Arial';ctx.fillStyle=accent;
    ctx.fillText(body,967,h*.68,595);
    ctx.fillRect(1004,0,20,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const m=mesh(scene,new T.PlaneGeometry(width,depth),new T.MeshBasicMaterial({map,toneMapped:false}));
    m.position.copy(polar(r,a,height)).addScaledVector(vec(-sin(a),0,-cos(a)),t);
    m.rotation.y=a-PI/2;
  }
  board(7,33.77,0,3.1,7.55,2.95,'מדע על המסך','סרטים קצרים של תלמידי המרכז','#ffbb62');
  for(const [i,[title,body]] of [
    ['צל בדרך לכיתה','מיפוי חום בחצר'],['מה צומח בגן?','מחשבים מתי להשקות'],['רובוט בתנועה','בודקים את מרחק העצירה'],
    ['משחק משלנו','איך בודקים את חוקי המשחק?'],['מעוף ראשון','מתכננים נתיב טיסה']
  ].entries())board(4,i<3?28.55:31.25,i<3?i*4-4:i*4-14,1.55,2.36,1.26,title,body,i%2?'#ffb563':'#69e6cd');
  board(10,7.82,0,1.75,3.48,1.33,'איפה חסר צל?','אתגר לתכנון חצר בית הספר','#ffcc72');
  board(0,7.77,0,1.86,2.83,.86,'מעבדה משותפת','תכנון, בנייה ובדיקה','#6adbce');
  board(4,7.85,0,2.44,3.15,.57,'מנבט למערכת השקיה','רצף למידה מהגן ועד לתיכון','#7fbfff');
}

function facadeDetails(scene,root){
  const fins=[],panels=[],trim=[];
  for(const [sector,w,stories] of [[0,22,3],[2,24,3],[4,24,2],[8,18,2],[10,20,2]]){
    const a=sector*PI/6,side=vec(-sin(a),0,-cos(a));
    const at=(r,t,y)=>polar(r,a,y).addScaledVector(side,t);
    for(let j=0;j<stories;j++){
      const y=1.95+j*3.6;
      for(const sign of [-1,1]){
        const wing=(w-7)/2;
        panels.push([at(36.28,sign*(3.45+wing/2),y+.92),[.76,.14,wing],a]);
        trim.push([at(35.91,sign*(3.45+wing/2),y+.844),[.038,.04,wing],a]);
        for(let i=0;i<7;i++){
          const t=sign*(w/2-.34-.35*i);
          fins.push([at(36.26,t,y),[.59,3.23,.095],a+.24,0,i%2?0xae7146:0x99603a]);
        }
      }
    }
    panels.push([at(33.63,0,3.39),[.17,.32,5.82],a]);
    trim.push([at(33.56,0,3.2),[.08,.048,5.84],a]);
    for(let i=-2;i<=2;i++){
      panels.push([at(36.33,i*.81,1.28),[.12,2.56,.052],a]);
    }
  }
  batches(scene,box,paint(0xffffff),fins);
  batches(scene,box,graphite,panels);
  batches(scene,box,solid(0xffe5b0),trim,false);
  // Free the centre of the entry axis and keep the flagpoles beside the promenade.
  root.traverse(o=>{
    if(!o.isMesh||!['steel_white','gacc_g_plaza','part_p_university','accent_entry'].includes(o.material.name))return;
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      if(Math.abs(p.getX(i)+26.9)<.09&&Math.abs(p.getZ(i))<5.22){
        p.setZ(i,p.getZ(i)+8.6);
      }
    }
    p.needsUpdate=true;o.geometry.computeBoundingSphere();
  });
}
function flightMarkings(base){
  const tex=canvasTexture(512,ctx=>{
    ctx.fillStyle='#203243';ctx.beginPath();ctx.arc(256,256,253,0,TAU);ctx.fill();
    ctx.lineWidth=14;ctx.strokeStyle='#ffbc57';ctx.stroke();
    ctx.setLineDash([12,11]);ctx.lineWidth=5;
    ctx.beginPath();ctx.arc(256,256,202,0,TAU);ctx.stroke();
    ctx.fillStyle='#eff5ed';ctx.font='bold 242px Arial';ctx.textAlign='center';ctx.fillText('H',256,340);
  });
  tex.anisotropy=8;
  for(const sign of [-1,1]){
    const pad=mesh(base,new T.PlaneGeometry(1.25,1.25),new T.MeshBasicMaterial({map:tex,alphaTest:.4}),1.16*sign,.026,.13);
    pad.rotation.x=-PI/2;
  }
  const rails=[];
  for(let i=0;i<14;i++)rails.push([vec((i-6.5)*.31,.029,1.26),[.16,.015,.084],.36]);
  batches(base,box,solid(0xffb949),rails,false);
}

function flags(scene,root){
  root.traverse(o=>{
    if(!o.isMesh||!['gacc_g_plaza','part_p_university','accent_entry'].includes(o.material.name))return;
    filterFaces(o,(x,y,z)=>Math.abs(x+26.9)<.06&&y>6.9&&z>5&&z<14);
  });
  const fabric=[];
  for(let i=0;i<3;i++){
    const design=canvasTexture(256,ctx=>{
      ctx.fillStyle=['#0d716f','#2b5281','#93453a'][i];ctx.fillRect(0,0,256,256);
      ctx.strokeStyle='#faf3dd';ctx.lineWidth=7;
      ctx.beginPath();
      for(let k=0;k<=64;k++){
        const a=k*TAU/64;
        const r=i===1?.77+.17*cos(6*a):1;
        ctx.lineTo(128+58*r*cos(a),128+92*r*sin(a));
      }
      ctx.stroke();
      ctx.fillStyle='#ffcc70';ctx.beginPath();
      ctx.ellipse(128,128,18,29,0,0,TAU);ctx.fill();
      if(i===0){
        ctx.beginPath();ctx.ellipse(128,128,85,31,-.42,0,TAU);ctx.stroke();
      }
    });
    const geo=new T.PlaneGeometry(1.72,1.04,20,6);
    geo.boundingSphere=new T.Sphere(vec(.84,0,0),1.25);
    const flag=mesh(scene,geo,paint(0xffffff,{side:T.DoubleSide,map:design}),-26.9,7.55,5.2+3.4*i);
    flag.rotation.y=-PI/2;
    fabric.push(geo);
  }
  return t=>{
    for(let i=0;i<fabric.length;i++){
      const geo=fabric[i],p=geo.attributes.position;
      for(let j=0;j<p.count;j++){
        const x=geo.attributes.uv.getX(j),y=geo.attributes.uv.getY(j);
        const phase=x*8-t*3+i*1.3+y*.86;
        p.setXYZ(j,1.68*x,.52-1.04*(1-y)+x*(.045*cos(phase)-.092),.16*x*sin(phase));
      }
      p.needsUpdate=true;
      geo.computeVertexNormals();
    }
  };
}
