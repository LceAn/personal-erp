export const CHARACTER_FRONT = -0.25;

const skin=[209,160,129], hair=[43,38,35], ink=[34,40,40];
const mint=[120,157,134], jacket=[65,94,98], fabric=[56,65,69];

function addShape(mesh,center,radii,color,angle=0,rows=8,sides=12){
  const points=[],normals=[];
  const cos=Math.cos(angle),sin=Math.sin(angle);
  for(let row=0;row<=rows;row++){
    const phi=Math.PI*row/rows;
    for(let side=0;side<sides;side++){
      const theta=2*Math.PI*side/sides;
      const x=radii[0]*Math.sin(phi)*Math.cos(theta), y=radii[1]*Math.cos(phi);
      const z=radii[2]*Math.sin(phi)*Math.sin(theta);
      points.push([center[0]+x*cos-y*sin,center[1]+x*sin+y*cos,center[2]+z]);
      const nx=x/radii[0]**2,ny=y/radii[1]**2,nz=z/radii[2]**2,length=Math.hypot(nx,ny,nz);
      normals.push([(nx*cos-ny*sin)/length,(nx*sin+ny*cos)/length,nz/length]);
    }
  }
  for(let row=0;row<rows;row++){
    for(let side=0;side<sides;side++){
      const next=(side+1)%sides;
      const corners=[row*sides+side,row*sides+next,(row+1)*sides+next,(row+1)*sides+side];
      const [a,b,c,d]=corners.map(i=>points[i]);
      const u=b.map((value,i)=>value-a[i]),v=d.map((value,i)=>value-a[i]);
      let normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      let length=Math.hypot(...normal);
      if(length<1e-8){
        normal=c.map((value,i)=>(value+d[i])/2-center[i]);
        length=Math.hypot(...normal)||1;
      }
      const outward=normal.reduce((sum,value,i)=>sum+value*((a[i]+b[i]+c[i]+d[i])/4-center[i]),0);
      mesh.push({points:[a,b,c,d],normals:corners.map(i=>normals[i]),normal:normal.map(value=>value/length*(outward<0?-1:1)),color});
    }
  }
}

function addContour(mesh,sections,color,sides){
  const profile=sections.map(([x,y,z,width,depth],index)=>{
    const below=sections[Math.max(0,index-1)],above=sections[Math.min(index+1,sections.length-1)];
    const vertical=above[1]-below[1];
    return Array.from({length:sides},(_,side)=>{
      const angle=2*Math.PI*side/sides,cos=Math.cos(angle),sin=Math.sin(angle);
      const nx=cos/width,nz=sin/depth;
      const nxChange=above[0]-below[0]+(above[3]-below[3])*cos;
      const nzChange=above[2]-below[2]+(above[4]-below[4])*sin;
      const ny=-(nx*nxChange+nz*nzChange)/vertical,length=Math.hypot(nx,ny,nz);
      return {point:[x+width*cos,y,z+depth*sin],normal:[nx/length,ny/length,nz/length]};
    });
  });
  for(let ring=0;ring<profile.length-1;ring++){
    for(let side=0;side<sides;side++){
      const next=(side+1)%sides;
      const vertices=[profile[ring][side],profile[ring][next],profile[ring+1][next],profile[ring+1][side]];
      const normals=vertices.map(row=>row.normal);
      const sum=[0,0,0];
      for(const normal of normals)normal.forEach((value,i)=>{sum[i]+=value;});
      const length=Math.hypot(...sum)||1;
      mesh.push({points:vertices.map(row=>row.point),normals,normal:sum.map(value=>value/length),color});
    }
  }
}

export function characterMesh(equipment={},detail=1){
  const mesh=[];
  const add=(center,radii,color,angle=0,rows=8,sides=12)=>
    addShape(mesh,center,radii,color,angle,Math.round(rows*detail),Math.round(sides*detail));
  const contour=(sections,color)=>addContour(mesh,sections,color,Math.round(20*detail));
  const garment=equipment.top?.name?mint:jacket;
  const trousers=equipment.pants?.name?[63,90,96]:fabric;
  const footwear=equipment.shoes?.name?[219,219,196]:[185,187,175];

  contour([[0,1.36,0,.23,.14],[0,1.43,0,.31,.18],[0,1.55,0,.348,.205],[0,1.70,0,.341,.192],[0,1.77,0,.30,.16]],trousers);
  for(const sign of [-1,1]){
    const step=sign*.058;
    contour([
      [sign*.199,.278,step,.102,.103],[sign*.195,.37,step,.112,.119],
      [sign*.190,.59,step,.126,.137],[sign*.183,.86,step,.137,.14],
      [sign*.174,1.16,step/2,.156,.162],[sign*.169,1.42,step/2,.171,.175],
      [sign*.157,1.55,step/2,.14,.15],
    ],trousers);
    add([sign*.20,.252,.114+step],[.131,.105,.246],footwear,0,8);
    add([sign*.20,.187,.120+step],[.138,.048,.253],[144,157,149],0,6);
    add([sign*.20,.275,.273+step],[.106,.049,.087],[220,221,204],0,6);
  }
  contour([
    [0,1.65,0,.32,.18],[0,1.71,0,.339,.201],[0,1.88,0,.342,.206],
    [0,2.14,0,.365,.23],[0,2.38,0,.416,.238],[0,2.52,0,.431,.198],
    [0,2.64,0,.353,.164],[0,2.715,.01,.19,.114],[0,2.74,.02,.135,.106],
  ],garment);
  add([0,2.415,.19],[.122,.275,.069],[226,223,201]);
  add([0,2.14,.227],[.012,.26,.011],garment.map(value=>value*.80),0,6);
  add([.014,2.452,.253],[.017,.036,.013],[147,159,139],0,5);
  for(const sign of [-1,1]){
    add([sign*.122,2.59,.175],[.056,.128,.055],garment,sign*.33);
    add([sign*.235,2.015,.193],[.101,.039,.020],garment.map(x=>x*.87),sign*.17,6,10);
    contour([
      [sign*.574,1.764,.045,.085,.091],[sign*.566,1.82,.041,.093,.101],
      [sign*.548,1.97,.031,.103,.111],[sign*.517,2.18,.003,.117,.120],
      [sign*.475,2.38,-.009,.132,.147],[sign*.439,2.49,-.009,.141,.149],
      [sign*.414,2.58,-.005,.105,.113],[sign*.375,2.635,0,.046,.069],
    ],garment);
    add([sign*.574,1.783,.043],[.089,.047,.097],garment.map(x=>x*.84),0,6,12);
    add([sign*.575,1.684,.043],[.071,.136,.076],skin,sign*-.07);
    add([sign*.538,1.705,.082],[.037,.073,.038],skin,-sign*.24,6,9);
  }
  add([0,2.74,.025],[.128,.17,.132],skin);
  add([0,3.061,.064],[.249,.318,.236],skin,0,12,18);
  add([0,3.127,-.057],[.257,.278,.23],hair,0,11,17);
  add([-.101,3.336,.084],[.209,.104,.205],hair,.24);
  add([.123,3.303,.044],[.144,.086,.193],hair,-.37);
  add([-.162,3.237,.093],[.09,.138,.136],hair,.31);
  for(const sign of [-1,1]){
    add([sign*.231,3.044,.051],[.048,.070,.057],skin,0,7,10);
    add([sign*.089,3.105,.278],[.039,.014,.010],[229,222,206],sign*.06,5,9);
    add([sign*.085,3.105,.286],[.015,.014,.008],ink,0,5,9);
    add([sign*.099,3.148,.270],[.048,.009,.009],hair,sign*.09,5,8);
  }
  add([0,3.034,.289],[.035,.056,.039],skin,0,8,10);
  add([0,2.957,.270],[.044,.009,.01],[141,89,79],0,5,8);

  if(equipment.hat?.name){
    add([0,3.385,.045],[.28,.132,.263],[82,113,100]);
    add([0,3.33,.257],[.269,.026,.218],[110,143,123],0,5);
  }
  if(equipment.watch?.name){
    add([-.571,1.785,.038],[.103,.039,.106],[178,161,117],0,6);
    add([-.574,1.787,.137],[.058,.053,.027],ink,0,7,10);
    add([-.577,1.789,.161],[.039,.038,.008],[82,111,106],0,6,9);
  }
  if(equipment.bag?.name){
    add([0,2.228,-.288],[.347,.52,.205],[101,112,105]);
    add([0,2.116,-.464],[.294,.322,.085],[139,146,126]);
    add([0,2.693,-.331],[.144,.037,.127],[140,150,134]);
    for(const sign of [-1,1])add([sign*.278,2.398,.13],[.040,.296,.06],[105,124,115],sign*.085);
  }
  return mesh;
}

function drawModel(canvas,ctx,mesh,yaw){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return;
  const ratio=Math.min(2,window.devicePixelRatio||1);
  if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){
    canvas.width=Math.round(width*ratio);
    canvas.height=Math.round(height*ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,width,height);
  const scale=Math.min(width/1.72,height/3.85),cos=Math.cos(yaw),sin=Math.sin(yaw),pitch=.12;
  const cosPitch=Math.cos(pitch),sinPitch=Math.sin(pitch);
  const transform=([x,y,z])=>{
    const depth=-sin*x+cos*z;
    return [cos*x+sin*z,y*cosPitch-depth*sinPitch,y*sinPitch+depth*cosPitch];
  };
  const base=height*.965,mid=width/2;
  ctx.save();
  ctx.translate(mid,base-3);
  ctx.scale(1,.22);
  const shadow=ctx.createRadialGradient(0,0,0,0,0,scale*.65);
  shadow.addColorStop(0,'rgb(4 16 17 / .7)');
  shadow.addColorStop(1,'rgb(4 16 17 / 0)');
  ctx.fillStyle=shadow;
  ctx.beginPath();
  ctx.arc(0,0,scale*.65,0,2*Math.PI);
  ctx.fill();
  ctx.restore();
  const visible=[];
  for(const face of mesh){
    const normal=transform(face.normal);
    if(normal[2]<-.02)continue;
    const points=face.points.map(transform);
    const depth=points.reduce((sum,p)=>sum+p[2],0)/points.length;
    const light=.66+Math.max(0,-.36*normal[0]+.52*normal[1]+.62*normal[2])*.45;
    visible.push({points,depth,fill:'rgb('+face.color.map(value=>Math.round(Math.min(255,value*light+7))).join(' ')+')'});
  }
  visible.sort((a,b)=>a.depth-b.depth);
  for(const {points,fill} of visible){
    ctx.beginPath();
    points.forEach(([x,y],index)=>ctx[index?'lineTo':'moveTo'](mid+x*scale,base-y*scale));
    ctx.closePath();
    ctx.fillStyle=ctx.strokeStyle=fill;
    ctx.lineWidth=.65;
    ctx.stroke();
    ctx.fill();
  }
}

function smoothRenderer(canvas,ctx,equipment){
  const surface=canvas.ownerDocument.createElement('canvas');
  const gl=surface.getContext('webgl',{alpha:true,antialias:true,depth:true});
  if(!gl)return null;
  const compile=(type,source)=>{
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    return shader;
  };
  const vertex=compile(gl.VERTEX_SHADER,`
    attribute vec3 point;
    attribute vec3 normal;
    attribute vec3 color;
    uniform vec2 yaw;
    uniform vec3 frame;
    varying vec3 lightNormal;
    varying vec3 pigment;
    varying vec3 localPoint;
    vec3 pose(vec3 p){
      float depth=-p.x*yaw.y+p.z*yaw.x;
      return vec3(p.x*yaw.x+p.z*yaw.y, p.y*.993-depth*.120, p.y*.120+depth*.993);
    }
    void main(){
      vec3 p=pose(point);
      gl_Position=vec4(p.x*frame.x,p.y*frame.y+frame.z,-p.z*.18,1.);
      lightNormal=pose(normal);
      pigment=color;
      localPoint=point;
    }
  `);
  const fragment=compile(gl.FRAGMENT_SHADER,`
    precision mediump float;
    varying vec3 lightNormal;
    varying vec3 pigment;
    varying vec3 localPoint;
    void main(){
      vec3 n=normalize(lightNormal);
      vec3 key=normalize(vec3(-.55,.68,.75));
      vec3 fill=normalize(vec3(.64,.24,.45));
      float diffuse=max(0.,dot(n,key));
      float bounce=max(0.,dot(n,fill))*.13;
      float spec=pow(max(0.,dot(n,normalize(key+vec3(0.,0.,1.)))),22.)*.09;
      float edge=pow(1.-max(n.z,0.),2.2)*max(0.,dot(n,normalize(vec3(.7,.6,-.15))));
      float weave=1.+sin(localPoint.y*160.)*sin(localPoint.x*145.)*.012;
      vec3 lit=pigment*(.56+diffuse*.54+bounce)*weave+vec3(.94,1.,.98)*spec+vec3(.35,.56,.62)*edge*.13;
      gl_FragColor=vec4(lit,1.);
    }
  `);
  const program=gl.createProgram();
  gl.attachShader(program,vertex);
  gl.attachShader(program,fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return null;
  }
  const mesh=characterMesh(equipment,1.55);
  const shape=new Float32Array(mesh.length*6*9);
  let offset=0;
  for(const {points,normals,color} of mesh){
    const tint=color.map(value=>value/255);
    for(const corner of [0,1,2,0,2,3]){
      shape.set(points[corner],offset);
      shape.set(normals[corner],offset+3);
      shape.set(tint,offset+6);
      offset+=9;
    }
  }
  gl.useProgram(program);
  const geometry=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,geometry);
  gl.bufferData(gl.ARRAY_BUFFER,shape,gl.STATIC_DRAW);
  ['point','normal','color'].forEach((name,index)=>{
    const attribute=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute,3,gl.FLOAT,false,36,index*12);
  });
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);
  const turn=gl.getUniformLocation(program,'yaw'),frame=gl.getUniformLocation(program,'frame');
  return {
    draw(angle){
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if(gl.isContextLost()||!width||!height)return false;
      const ratio=Math.min(2,window.devicePixelRatio||1);
      const w=Math.round(width*ratio),h=Math.round(height*ratio);
      if(surface.width!==w||surface.height!==h){
        canvas.width=surface.width=w;
        canvas.height=surface.height=h;
      }
      const scale=Math.min(width/1.60,height/3.72);
      gl.viewport(0,0,w,h);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(turn,Math.cos(angle),Math.sin(angle));
      gl.uniform3f(frame,2*scale/width,2*scale/height,-.96);
      gl.drawArrays(gl.TRIANGLES,0,shape.length/9);
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(surface,0,0);
      return true;
    },
    disconnect(){
      gl.deleteBuffer(geometry);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

export function mountCharacterModel(host,equipment,view){
  const canvas=host.querySelector('canvas');
  if(!canvas||typeof ResizeObserver!=='function')return {rotate:()=>{},disconnect:()=>{}};
  const ctx=canvas.getContext('2d');
  if(!ctx)return {rotate:()=>{},disconnect:()=>{}};
  const studio=smoothRenderer(canvas,ctx,equipment);
  host.classList.add('has-model');
  let mesh;
  let drag,frame=0;
  const draw=()=>{
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      if(studio?.draw(view.angle))return;
      mesh||=characterMesh(equipment);
      drawModel(canvas,ctx,mesh,view.angle);
    });
  };
  const rotate=direction=>{
    view.angle=direction===null?CHARACTER_FRONT:view.angle+direction;
    draw();
  };
  const controller=new AbortController(),options={signal:controller.signal};
  canvas.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0)return;
    drag={id:event.pointerId,x:event.clientX};
    canvas.setPointerCapture(event.pointerId);
  },options);
  canvas.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    rotate((event.clientX-drag.x)*.012);
    drag.x=event.clientX;
  },options);
  canvas.addEventListener('lostpointercapture',()=>{drag=null;},options);
  canvas.addEventListener('keydown',event=>{
    const turn={ArrowLeft:-.28,ArrowRight:.28,Home:null};
    if(!Object.hasOwn(turn,event.key))return;
    event.preventDefault();
    rotate(turn[event.key]);
  },options);
  const observer=new ResizeObserver(draw);
  observer.observe(canvas);
  draw();
  return {rotate,disconnect(){controller.abort();observer.disconnect();cancelAnimationFrame(frame);studio?.disconnect();}};
}
