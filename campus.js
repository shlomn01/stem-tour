import {position,routes} from './paths.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import * as T from 'three';
import {buildYards} from './yards.js';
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

function horizon(scene,random,sunDir,hdri){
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
    uniforms:{hdri:{value:hdri},noise:{value:noise},sun:{value:sunDir},dusk:{value:0}},
    vertexShader:`varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;
      uniform sampler2D noise,hdri;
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
        vec3 hdr=texture2D(hdri,vec2(atan(d.z,d.x)*.159155+.5,asin(d.y)*.31831+.5)).rgb;
        c=mix(c,hdr/(hdr+.66),.25+.57*dusk);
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
        ctx.beginPath();ctx.ellipse(128+l*cos(b),128+l*sin(b),3+random()*5,1.4+random()*2.3,b+sin(j)*.9,0,TAU);ctx.fill();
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
    branches.push([vec(p.x,h*.21,p.z),[.137,h*.42,.137],a]);
    const hue=.209+random()*.114;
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
        const at=center.clone().addScaledVector(vec(dx*cos(ang),u,dx*sin(ang)),size*.89);
        const s=size*(1.23+.55*random());
        sprays.push([at,[s,s,1],PI/2-ang,-Math.asin(u)*.85,tint(.12+u*.064+random()*.095),random()*PI]);
      }
    }
  }
  for(let i=0;i<24;i++)tree(23.85,(7.5+15*i+(i===11?-5.1:i===12?5.1:0))*PI/180,i===11||i===12?5.85:i%2?5.8:4.55);
  for(let i=0;i<30;i++){
    const a=(5+12*i)*PI/180;
    if(Math.abs(a-PI)>PI/20)tree(i%3?48.8:50.6,a,i%3?5.6:6.8);
  }

  batches(scene,new T.CylinderGeometry(.43,1.45,1,6),paint(0x473328),branches);
  batches(scene,new T.IcosahedronGeometry(1,1),paint(0xffffff),crowns);
  batches(scene,plane,paint(0xffffff,{map:leaves,side:T.DoubleSide,alphaTest:.28,roughness:1}),sprays,false);
  batches(scene,plane,new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),shadows,false);
  return shade;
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
  mesh(g,new T.SphereGeometry(1,18,8),ivory,0,.025,0).scale.set(.11,.058,.174);
  for(const x of [-1,1]){
    cylinder(g,graphite,x*.111,-.114,0,.01,.314).rotation.x=PI/2;
    block(g,cyan,x*.082,.04,.1,.042,.012,.032);
  }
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
    for(let i=0;i<14;i++){
      const a=TAU*i/14;
      block(tire,graphite,0,.076*cos(a),.076*sin(a),.065,.012,.019).rotation.x=a;
      if(i%2===0)cylinder(tire,ivory,x*.04,.036*cos(a),.036*sin(a),.005,.009).rotation.z=PI/2;
    }
    cylinder(tire,graphite,x*.04,0,0,.018,.02).rotation.z=PI/2;
    body(tire);tires.push(tire);
  }
  return {g,tires};
}

function exhibits(scene,root,shade){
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
  for(const [id,r,a] of [['drone',15.3,11],['robot',15.5,10],['g_droneport',31.4,11],['g_track',31.4,10]]){
    const base=new T.Group();base.name=id;
    base.position.copy(polar(r,a*PI/6,0));
    base.rotation.y=a*PI/6+PI/2;
    scene.add(base);
    const movers=[];
    const outdoor=r>20;
    if(a===11){
      if(!outdoor)flightMarkings(base);
      for(let i=0;i<routes[id].count;i++){
        const {g,rotors}=aircraft(base,outdoor?1.3:.91);
        g.name='quad-'+i;
        const shadow=mesh(base,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}));
        shadow.rotation.x=-PI/2;
        const state={};
        movers.push(t=>{
          const {x,y,z,yaw,pitch,bank}=position(id,i,t,state);
          g.position.set(x,y,z);g.rotation.set(pitch,yaw,bank,'YXZ');
          for(let k=0;k<4;k++)rotors[k].rotation.y=t*(k===0||k===3?39:-39);
          shadow.position.set(x,outdoor?.068:.021,z);shadow.material.opacity=.55/(1+y*.52);
        });
      }
    }else{
      const count=routes[id].count;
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
        const state={};
        const mat=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false});
        const shadow=mesh(base,new T.PlaneGeometry(.9,1),mat);
        shadow.rotation.x=-PI/2;shadow.scale.setScalar(g.scale.x);
        movers.push(t=>{
          const q=position(id,i,t,state);
          g.position.set(q.x,outdoor?.025:.012,q.z);g.rotation.y=q.yaw;
          shadow.position.copy(g.position);shadow.position.y+=.014;
          for(const tire of tires)tire.rotation.x=(q.distance-tire.position.x*g.scale.x*q.turn)/(.079*g.scale.x);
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

export async function buildCampus(scene,root,sun,direction,hemi,renderer,assets,anchors){
  const hdri=await finishes(scene,root,renderer,assets);
  const random=randomSource();
  const sky=horizon(scene,random,direction,hdri);
  const shade=landscape(scene,root,random);
  const animate=exhibits(scene,root,shade);
  facadeDetails(scene,root);
  const wind=flags(scene,root);
  exhibitsGraphics(scene);
  welcome(scene);
  const kinetic=installations(scene,random);
  entryPortal(scene);
  planting(scene,random);
  const display=fieldLab(scene);
  const yards=buildYards(scene,anchors);
  reflectionProbe(scene,root,renderer);
  wind(0);
  let time=0,warmth=0;
  const cool=new T.Color(0xffe1b3),warm=new T.Color(0xffa65e);
  const blue=new T.Color(0xddebff),violet=new T.Color(0xb1b5f1);
  const dayFog=new T.Color(0xb4cbd4),duskFog=new T.Color(0xe1aca0);
  return (dt,camera,dusk,moving)=>{
    if(moving)time+=dt;
    kinetic(time);display(time,camera);yards(time,camera);
    if(camera.position.x<-7&&moving)wind(time);
    animate(time,moving?dt:0,camera);
    const goal=dusk?1:0;
    if(warmth!==goal){
      warmth=T.MathUtils.damp(warmth,goal,4,moving?dt:10);
      if(Math.abs(warmth-goal)<.002)warmth=goal;
      sky.dusk.value=warmth;
      sun.color.lerpColors(cool,warm,warmth);
      sun.intensity=3.25-1.25*warmth;
      hemi.color.lerpColors(blue,violet,warmth);
      hemi.intensity=.62-.34*warmth;
      scene.fog.color.lerpColors(dayFog,duskFog,warmth);
      direction.set(-.5,.59-.39*warmth,.84).normalize();
    }
  };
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

  return observatory(scene);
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

/* The entrance hall's two long walls: a welcome, today's programme, and what one does here. */
function welcome(scene){
  const g=new T.Group(),lean=PI/12;g.rotation.y=PI-PI/2;scene.add(g);
  const panel=(right,s,height,w,h,draw,solid=true)=>{
    const c=document.createElement('canvas');c.width=Math.round(w*400);c.height=Math.round(h*400);
    const x=c.getContext('2d');x.textBaseline='middle';x.direction='rtl';x.textAlign='right';draw(x,c.width,c.height);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const k=right?1:-1,d=.17,m=mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false,transparent:!solid,color:solid?0xe8e8e8:0xf2f2f2}));
    m.position.set(k*(s*sin(lean)-d*cos(lean)),height,-(s*cos(lean)+d*sin(lean)));
    m.rotation.y=Math.atan2(-k*cos(lean),-sin(lean));
    if(solid){const e=mesh(g,new T.BoxGeometry(w+.07,h+.07,.05),new T.MeshStandardMaterial({color:0x1b2833,roughness:.5}));e.position.copy(m.position);e.rotation.y=m.rotation.y;e.translateZ(-.03)}
  };
  const say=(x,t,a,b,size,col,wt=700)=>{x.font=`${wt} ${size}px Rubik,Arial`;x.fillStyle=col;x.fillText(t,a,b)};
  panel(true,14.35,3.72,4.4,1.25,(x,w,h)=>{say(x,'מרכז כשירויות STEM',w-20,h*.36,186,'#ffffff',800);say(x,'שואלים, בונים, בודקים ומראים',w-24,h*.78,96,'#ffd08a',500)},false);
  panel(true,15.55,1.98,1.70,1.20,(x,w,h)=>{
    x.fillStyle='#0c2435';x.fillRect(0,0,w,h);say(x,'מה קורה היום?',w-30,46,46,'#fff',800);
    [['09:00','רחפנים: טיסה בין טבעות','#17b3a8'],['10:30','ביולוגיה: למה העלה נבל?','#47d17c'],['12:00','אולפן: מקליטים הסבר','#a07be0'],['14:00','רובוטיקה: מקצה שיפורים','#fca121'],['16:00','ערב מציגים להורים','#ff7a68']].forEach(([t,s,c],i)=>{
      const y=92+i*74;x.fillStyle='#14374e';x.beginPath();x.roundRect(20,y,w-40,62,10);x.fill();x.fillStyle=c;x.fillRect(w-32,y+8,8,46);say(x,s,w-50,y+32,32,'#fff',600);x.textAlign='left';say(x,t,38,y+32,32,'#bcd6e6',600);x.textAlign='right'});
  });
  panel(false,13.75,3.40,4.6,1.15,(x,w,h)=>{
    [['חוקרים','#3aa0f0'],['מתכננים','#17b3a8'],['בונים','#fca121'],['מציגים','#ff7a68']].forEach(([s,c],i)=>{
      const X=w-230-i*458,Y=165;x.fillStyle=c;x.beginPath();x.arc(X,Y,140,0,2*PI);x.fill();x.strokeStyle='#fff';x.fillStyle='#fff';x.lineWidth=16;x.lineCap=x.lineJoin='round';x.beginPath();
      if(i===0){x.arc(X-14,Y-14,52,0,2*PI);x.moveTo(X+26,Y+26);x.lineTo(X+72,Y+72)}
      if(i===1){x.moveTo(X-60,Y+60);x.lineTo(X+38,Y-38);x.lineTo(X+62,Y-14);x.lineTo(X-36,Y+84);x.lineTo(X-70,Y+84);x.closePath()}
      if(i===2){for(let k=0;k<8;k++){const a=k*PI/4;x.moveTo(X+46*Math.cos(a),Y+46*Math.sin(a));x.lineTo(X+76*Math.cos(a),Y+76*Math.sin(a))}x.moveTo(X+44,Y);x.arc(X,Y,44,0,2*PI)}
      if(i===3){x.rect(X-72,Y-56,144,92);x.moveTo(X,Y+36);x.lineTo(X,Y+76);x.moveTo(X-42,Y+10);x.lineTo(X-10,Y-22);x.lineTo(X+12,Y-4);x.lineTo(X+42,Y-32)}
      x.stroke();x.textAlign='center';say(x,s,X,Y+225,84,'#ffffff',700);x.textAlign='right';
    });
  },false);
}

function facadeDetails(scene,root){
  const fins=[],panels=[],trim=[],bays=[],caps=[];
  for(const [sector,w,stories] of [[0,22,3],[2,24,3],[4,24,2],[8,18,2],[10,20,2]]){
    const a=sector*PI/6,side=vec(-sin(a),0,-cos(a));
    const at=(r,t,y)=>polar(r,a,y).addScaledVector(side,t);
    for(let j=0;j<stories;j++){
      const y=1.95+j*3.6;
      const count=Math.round((w-1.3)/2.4),span=(w-1.3)/count;
      for(let b=0;b<count;b++){
        const t=span*(b+.5-count/2);
        if(j===0&&Math.abs(t)<3.4)continue;
        bays.push([at(36.482,t,y),[.018,1.64,span-.063],a]);
        panels.push([at(36.43,t-span*.5,y),[.18,1.7,.075],a]);
        panels.push([at(36.42,t,y+.48),[.13,.043,span],a]);
        if(j>0&&Math.abs(t)>3.3){
          caps.push([at(36.51,t,y-1.74),[.135,1.28,span-.032],a]);
          panels.push([at(36.36,t,y-1.03),[.31,.084,span],a]);
        }
      }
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
  const panes=batches(scene,box,officeWindows(),bays,false);
  panes.receiveShadow=false;
  batches(scene,box,paint(0xc4bfae,{roughness:.63}),caps);
  batches(scene,box,paint(0xffffff),fins);
  batches(scene,box,graphite,panels);
  batches(scene,box,solid(0xffdfae),trim,false);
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
}

function flags(scene,root){
  const fabric=[];
  for(let i=0;i<3;i++){
    cylinder(scene,graphite,-26.9,4.08,5.2+3.4*i,.046,8.16);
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


async function finishes(scene,root,renderer,assets){
  const loader=new T.TextureLoader();
  const [stone,normal,wood,floor,hdr]=await Promise.all([
    ...['stone','normal','wood','floor'].map(k=>loader.loadAsync(assets[k])),
    new RGBELoader().loadAsync(assets.sky)
  ]);
  const pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromEquirectangular(hdr).texture;
  pmrem.dispose();
  hdr.wrapS=T.RepeatWrapping;
  for(const m of [stone,normal,wood]){
    m.wrapS=m.wrapT=T.RepeatWrapping;
    m.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  }
  stone.colorSpace=wood.colorSpace=T.SRGBColorSpace;
  const ao=mesh(scene,new T.PlaneGeometry(44,44),new T.MeshBasicMaterial({
    map:floor,transparent:true,blending:T.MultiplyBlending,depthWrite:false,toneMapped:false
  }),0,.017,0);
  ao.rotation.x=-PI/2;ao.renderOrder=1;
  root.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material,n=m.name;
    m.envMapIntensity=n==='steel'||n==='alu'?1.15:n==='paving'?.72:.47;
    if(n==='steel_white'||n==='wall'||n==='render_wall')m.color.multiplyScalar(.83);
    if(n==='paving'||n==='asphalt'||n==='floor_terrazzo')m.color.multiplyScalar(.83);
    if(n==='tarmac')m.color.multiplyScalar(1.9);
    if(n==='obsidian')m.color.set(0x25343a);
    if(['perf','metal','plastic_white'].includes(n)&&o.name.endsWith('__C')){
      const g=o.geometry,idx=g.index,p=g.attributes.position;
      if(idx){
        const kept=[];
        for(let j=0;j<idx.count;j+=3){
          const i=idx.getX(j),y=p.getY(i);
          if(y>7.3&&y<8.07&&Math.hypot(p.getX(i),p.getZ(i))<11.45)continue;
          kept.push(i,idx.getX(j+1),idx.getX(j+2));
        }
        g.setIndex(kept);
      }
    }
    if(n==='lamp_warm')o.material=solid(0xffe7be);
    if(n==='sandstone'||n==='porcelain'){
      if(n==='sandstone'){m.map=stone;m.color.set(0xfff5db);}
      m.normalMap=normal;m.normalScale.setScalar(n==='sandstone'?.75:.063);
    }
    if(n==='honey'||n==='wood'||n==='wood_light'){
      m.map=wood;m.color.set(0xffe4ce);
    }
    if(n==='glass_facade'||n==='glass_vault'||n==='glass_office'){
      m.color.set(n==='glass_vault'?0x64cce2:0x417787);
      m.roughness=.057;m.metalness=.44;m.envMapIntensity=1.5;
      m.opacity=n==='glass_vault'?.41:n==='glass_facade'?.58:.7;
      m.forceSinglePass=true;
      m.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
          'diffuseColor.a+= (1.-diffuseColor.a)*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);\n#include <opaque_fragment>');
      };
    }
  });
  return hdr;
}

function entryPortal(scene){
  const g=new T.Group();scene.add(g);g.rotation.y=-PI/2;g.position.x=-17.63;
  const frame=paint(0x172e37,{roughness:.28,metalness:.61});
  const warm=solid(0xffdc8e);
  block(g,frame,0,3.912,0,7.62,1.39,.34);
  block(g,warm,0,3.24,.18,7.58,.028,.024);
  for(const side of [-1,1]){
    block(g,frame,side*1.9,1.63,0,.19,3.26,.44);
    block(g,warm,side*1.835,1.61,.229,.015,3.13,.016);
    for(let i=0;i<4;i++)block(g,frame,side*(3.92+.125*i),3.92,-.06,.077,1.28-i*.21,.24);
  }
  const c=document.createElement('canvas');c.width=2048;c.height=320;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#fff4db';ctx.textAlign='center';ctx.direction='rtl';
  ctx.font='800 203px Heebo, Arial';ctx.fillText('מרכז כשירויות STEM',1024,227,1920);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  mesh(g,new T.PlaneGeometry(7.47,1.15),new T.MeshBasicMaterial({map:tex,alphaTest:.28,toneMapped:false}),0,3.94,.186);
}

function observatory(scene){
  const brass=paint(0xe99848,{roughness:.21,metalness:.78});
  const ivory=solid(0xffecbf);
  const core=new T.Group();core.position.y=6.22;scene.add(core);
  const orb=mesh(core,new T.SphereGeometry(.81,48,32),paint(0x057c94,{roughness:.14,metalness:.63}));
  mesh(orb,new T.IcosahedronGeometry(.826,2),new T.MeshBasicMaterial({color:0x98f9f4,wireframe:true}));
  cylinder(scene,brass,0,10.35,0,.031,6.85);
  const orbits=[];
  for(let j=0;j<4;j++){
    const ring=new T.Group();core.add(ring);ring.rotation.set(.36+j*.39,.51+j*.73,.68);
    const r=1.22+j*.48;
    mesh(ring,new T.TorusGeometry(r,.032,8,144),brass);
    mesh(ring,new T.TorusGeometry(r-.027,.009,6,144),ivory);
    const pivot=new T.Group();ring.add(pivot);
    mesh(pivot,new T.SphereGeometry(.112+j*.016,20,14),j%2?ivory:brass,r);
    orbits.push(pivot);
  }
  const rows=[],rivets=[],bulbs=[],cables=[];
  for(let i=0;i<132;i++){
    const a=TAU*i/132;
    const r=4.76+.5*cos(3*a),bottom=6.51+1.27*sin(3*a)+.41*cos(5*a);
    const len=.81+.74*(1+sin(5*a));
    rows.push([polar(r,a,bottom+len*.5),[.039,len,.039]]);
    rivets.push([polar(r,a,bottom+.055),[.056,.139,.056]]);
    bulbs.push([polar(r,a,bottom-.16),[.033,.32,.033]]);
    cables.push([polar(r,a,(bottom+len+13.81)*.5),[.006,13.81-bottom-len,.006]]);
  }
  batches(scene,tube,brass,rows);
  batches(scene,tube,graphite,rivets,false);
  batches(scene,tube,ivory,bulbs,false);
  batches(scene,tube,graphite,cables,false);
  return t=>{
    orb.rotation.y=t*.18;
    orbits.forEach((p,j)=>p.rotation.z=j*1.34+t*(.47-j*.078));
  };
}

// Radiating beds of grasses. Each tuft is modelled as bent, tapered blades.
function planting(scene,random){
  const xy=[],rgb=[];
  function plant(p,r,h,color){
    for(let i=0;i<16;i++){
      const a=i*2.4+random()*.15,k=i/16;
      const width=r*(.06+.125*random()),dy=h*(1-.82*k)*(.85+.28*random());
      const len=r*(.22+.85*k),u=vec(cos(a),0,-sin(a)),v=vec(sin(a),0,cos(a));
      const base=p.clone().addScaledVector(u,.21*len);
      const mid=p.clone().addScaledVector(u,.61*len);mid.y+=dy*.81;
      const tip=p.clone().addScaledVector(u,len);tip.y+=dy*(1.32-.75*k);
      const c=new T.Color(color).multiplyScalar(.61+random()*.58);
      const point=(pos,w,light)=>{
        xy.push(pos.x+w*v.x,pos.y,pos.z+w*v.z);
        rgb.push(c.r*light,c.g*light,c.b*light);
      };
      point(base,-width*.29,.19);point(mid,-width,1);point(mid,width,.84);
      point(mid,width,.84);point(base,width*.29,.19);point(base,-width*.29,.19);
      point(mid,-width,1);point(tip,0,1.46);point(mid,width,.84);
    }
  }
  const grate=[],soil=[],flowers=[],links=[],coping=[];
  const colors=[0x547329,0x708340,0x476335,0x668e69,0x9dae53];
  for(const [a,r] of [[172,18.9],[188,18.9],[260,5.95]]){
    const p=polar(r,a*PI/180,.525);
    for(let j=0;j<41;j++){
      const b=j*2.4,rr=Math.sqrt(j/40);
      const point=p.clone().addScaledVector(vec(cos(b),0,sin(b)),rr);
      plant(point,.21+random()*.14,.21+.68*(1-rr)+random()*.32,colors[j%5]);
      if(j%2===0)flowers.push([point.add(vec(0,.54+.47*(1-rr),0)),[.042,.074,.042],0,.49,j%4?0xff9040:0xffc341]);
    }
    coping.push([p,[1.3,1.3,1.3],0,PI/2]);
  }
  for(let i=0;i<24;i++){
    const a=(7.5+15*i+(i===11?-5.1:i===12?5.1:0))*PI/180;
    const p=polar(23.85,a,.036);
    soil.push([p,[.89,.06,.89]]);
    for(let j=0;j<36;j++){
      const b=j*TAU/36;
      grate.push([p.clone().addScaledVector(vec(cos(b),0,-sin(b)),.885),[.105,.129,.149],b]);
      if(j%2===0)plant(p.clone().addScaledVector(vec(cos(b),0,-sin(b)),.58),.28,.32+random()*.33,colors[j%5]);
    }
  }
  for(const sg of [-1,1]){
    for(let i=0;i<52;i++){
      links.push([vec(-17.96-i*.19,.027,sg*(1.39+.00036*i*i)),[.163,.009,.033],sg*.0038*i]);
    }
    for(let j=0;j<80;j++){
      const a=PI+sg*(.23+.011*j);
      for(let i=0;i<3;i++)plant(polar(24.66+.21*i,a,.035),.178,.14+random()*.21,colors[j%5]);
    }
  }
  const garden=new T.BufferGeometry();
  garden.setAttribute('position',new T.Float32BufferAttribute(xy,3));
  garden.setAttribute('color',new T.Float32BufferAttribute(rgb,3));garden.computeVertexNormals();
  mesh(scene,garden,paint(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.83}));
  batches(scene,tube,paint(0x352a25),soil);
  batches(scene,box,paint(0x43515a,{roughness:.36,metalness:.65}),grate);
  batches(scene,box,paint(0xe8ac58,{metalness:.37}),links);
  batches(scene,new T.TorusGeometry(.973,.044,6,64),paint(0xbaa890),coping);
  batches(scene,new T.SphereGeometry(1,6,4),paint(0xffffff),flowers);
}

// Curved exhibit display. A live terrain section over a depth grid illustrates the sensor readings.
function fieldLab(scene){
  const c=document.createElement('canvas');c.width=1536;c.height=768;
  const ctx=c.getContext('2d'),tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const a=PI/3,arc=.624;
  const display=mesh(scene,new T.CylinderGeometry(7.91,7.91,2.58,42,1,true,a+PI/2-arc/2,arc),
    new T.MeshBasicMaterial({map:tex,side:T.BackSide,toneMapped:false}),0,1.95,0);
  tex.repeat.x=-1;tex.offset.x=1;
  const center=polar(6.2,a,1.5);
  let last=-1;
  return (t,camera)=>{
    if(last>=0&&(camera.position.distanceToSquared(center)>115||t-last<.075))return;
    last=t;
    const bg=ctx.createLinearGradient(0,0,0,768);
    bg.addColorStop(0,'#021427');bg.addColorStop(.68,'#105063');bg.addColorStop(1,'#00131e');
    ctx.fillStyle=bg;ctx.fillRect(0,0,1536,768);
    ctx.fillStyle='#cffaf7';ctx.textAlign='right';ctx.direction='rtl';
    ctx.font='bold 63px Heebo,Arial';ctx.fillText('מפת גבהים בתנועה',1460,103);
    ctx.fillStyle='#ffcf77';ctx.textAlign='left';ctx.font='bold 34px monospace';ctx.direction='ltr';
    ctx.fillText('XYZ  /  '+(t%60).toFixed(1)+' s',75,94);
    for(let k=0;k<62;k++){
      const depth=k/61;
      ctx.beginPath();
      for(let j=0;j<=130;j++){
        const u=j/130,x=(u-.5)*11,y=(depth-.5)*9;
        const h=Math.exp(-.089*(x*x+y*y))*(205+91*sin(x*.87+t*.7)*cos(1.27*y-t*.35))+32*sin(x*1.72+y+t*.5);
        const sx=768+(u-.5)*(1240+depth*564),sy=331+depth*418-h;
        ctx.lineTo(sx,sy);
      }
      ctx.strokeStyle='hsl('+(181+depth*42)+',85%,'+(76-depth*26)+'%)';ctx.lineWidth=2.6;ctx.stroke();
      ctx.lineTo(1800,900);ctx.lineTo(-200,900);ctx.fillStyle='#07283e';ctx.fill();
    }
    tex.needsUpdate=true;
  };
}

// Capture the surrounding campus once. A cylindrical parallax correction keeps
// reflected trees and the horizon in place as the visitor approaches the facade.
function reflectionProbe(scene,root,renderer){
  const panels=[];
  root.traverse(m=>{
    if(m.isMesh&&['glass_facade','glass_vault'].includes(m.material.name)){
      m.visible=false;panels.push(m);
    }
  });
  const target=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const probe=new T.CubeCamera(17.6,405,target);
  probe.position.set(0,4.3,0);probe.update(renderer,scene);
  for(const o of panels){
    o.visible=true;
    const m=o.material;
    m.customProgramCacheKey=()=>'exterior-reflection';
    m.onBeforeCompile=shader=>{
      shader.uniforms.campusView={value:target.texture};
      shader.vertexShader='varying vec3 glassPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nglassPosition=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='uniform samplerCube campusView; varying vec3 glassPosition;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 N=inverseTransformDirection(normal,viewMatrix);
        vec3 V=normalize(cameraPosition-glassPosition);
        vec3 R=reflect(-V,N);
        float rim=pow(1.-clamp(dot(V,N),0.,1.),3.);
        float reach=dot(glassPosition.xz,R.xz);
        float span=sqrt(max(0.,reach*reach+900.-dot(glassPosition.xz,glassPosition.xz)))-reach;
        vec3 lookup=glassPosition-vec3(0.,4.3,0.)+span*R;
        vec3 reflected=textureCube(campusView,lookup).rgb;
        float amount=smoothstep(16.8,20.,length(cameraPosition.xz));
        outgoingLight=mix(outgoingLight,reflected*vec3(.57,.78,.87),amount*(.56+.36*rim));
        diffuseColor.a=mix(diffuseColor.a*.62,diffuseColor.a+.18,amount)+.19*rim;
        #include <opaque_fragment>
      `);
    };
  }
}

// Ray / box intersection in window coordinates, for depth behind the ribbons of glazing.
function officeWindows(){
  return new T.ShaderMaterial({
    vertexShader:`
      varying vec3 ray;
      varying vec2 pane;
      varying float seed;
      void main(){
        mat4 frame=modelMatrix*instanceMatrix;
        vec4 world=frame*vec4(position,1.);
        vec3 dir=world.xyz-cameraPosition;
        ray=vec3(dot(dir,normalize(frame[0].xyz)),dir.y,dot(dir,normalize(frame[2].xyz)));
        pane=position.zy*vec2(length(frame[2].xyz),1.69);
        seed=dot(frame[3].xyz,vec3(122.43,63.21,48.78));
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec3 ray;
      varying vec2 pane;
      varying float seed;
      void main(){
        float rng=fract(sin(seed)*8712.076);
        vec3 o=vec3(pane.x,pane.y+.1,0.);
        vec3 v=normalize(vec3(ray.z,ray.y,abs(ray.x)))+vec3(.0001);
        vec3 box=vec3(1.43,1.46,4.4);
        vec3 t=(sign(v)*box-o)/v;
        float depth=min(t.x,min(t.y,t.z));
        vec3 p=o+depth*v;
        vec3 base=mix(vec3(.048,.105,.14),vec3(.37,.284,.155),rng*rng);
        if(t.y<min(t.z,t.x)){
          base*=p.y>0.?1.3:.28;
          if(p.y>0.&&abs(p.x)<.56&&abs(fract(p.z*.56)-.5)<.1)base=vec3(1.6,1.34,.83);
        }else if(t.x<t.z)base*=.59;
        else {
          if(abs(p.x)<1.08&&p.y>-.65&&p.y<.87)base*=.19;
          if(abs(p.x-.54)<.06)base*=1.74;
        }
        float blind=step(.32+sin(seed)*.34,pane.y);
        base=mix(base,vec3(.16,.21,.23)*(.75+.24*sin(pane.y*130.)),blind*.81);
        float sky=smoothstep(-.22,.07,v.y+.024*sin(11.*v.x));
        vec3 gloss=mix(vec3(.02,.054,.068),vec3(.26,.51,.67),sky);
        gl_FragColor=vec4(base*.61+gloss*(.46+.4*pow(1.-v.z,3.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
