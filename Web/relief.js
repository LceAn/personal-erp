// 浮雕引擎：把一组方块画成有光有影的实体。日历、流水、账户、预算和陈列台共用。
// 只负责画和动，不认识账目；每个方块的含义由调用方决定。
import { calm } from './motion.js?v=20270101.12';

const STRIDE=20,SHADOW=2048;
const VS=`#version 300 es
layout(location=0) in vec3 aSign;layout(location=1) in vec3 aDir;
layout(location=2) in vec3 iPos;layout(location=3) in vec3 iSize;layout(location=4) in vec4 iColor;layout(location=5) in vec4 iTile;layout(location=6) in vec4 iMisc;layout(location=7) in vec2 iMore;
uniform mat4 uView,uLight;uniform bool uDepth;
out vec3 vN,vW,vS;out vec4 vC,vM;out vec3 vT;flat out float vMix;out float vUp;
void main(){
  vec3 half3=max(iSize*.5,vec3(.0005));float r=min(iMisc.x,min(half3.x,min(half3.y,half3.z))*.98);
  vec3 p=aSign*(half3-r)+aDir*r;vec3 w=iPos+vec3(0.,half3.y,0.)+p;
  vW=w;vN=aDir;vC=iColor;vM=iMisc;vMix=iTile.w;vUp=w.y-iPos.y;
  vT=vec3(iTile.xy+((iMisc.z>.5?vec2(p.x,-p.y)/iSize.xy:p.xz/iSize.xz)+.5)*vec2(iMore.x,iMore.y),iTile.z);
  vec4 s=uLight*vec4(w+aDir*.018,1.);vS=s.xyz*.5+.5;
  gl_Position=uDepth?uLight*vec4(w,1.):uView*vec4(w,1.);
}`;
const FS=`#version 300 es
precision highp float;precision highp sampler2DArray;precision highp sampler2DShadow;
in vec3 vN,vW,vS;in vec4 vC,vM;in vec3 vT;flat in float vMix;in float vUp;
uniform bool uDepth;uniform vec3 uSun,uEye,uEdge,uDeep;uniform float uSea,uTime,uSoft,uFade,uGloss;uniform sampler2DShadow uShadow;uniform sampler2DArray uTiles;
out vec4 o;
float lit(){vec3 s=vS;if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.))))return 1.;float t=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)t+=texture(uShadow,vec3(s.xy+vec2(x,y)*uSoft/${SHADOW}.,s.z-.0012));return t/9.;}
void main(){
  if(uDepth){o=vec4(1.);return;}
  vec3 N=normalize(vN);float sun=clamp(dot(N,uSun)/uSun.y,0.,1.2),sh=lit();
  float light=.60+.40*sun*sh;light*=mix(1.,mix(.8,1.,smoothstep(0.,.6,vUp)),1.-max(N.y,0.));
  vec3 c=vC.rgb;
  // Keep the printed face legible even when a tall neighbouring bar casts a shadow.
  bool printed=(vM.z>.5?N.z:N.y)>.55&&vMix>0.;
  if(printed && vM.z<.5)light=mix(light,1.,vMix*.9);
  c*=mix(vec3(.86,.94,1.13)*light,vec3(light),clamp(light,0.,1.));
  float edge=1.-max(abs(N.x),max(abs(N.y),abs(N.z)));
  c+=uEdge*edge*(1.4+vM.y*5.);c+=vC.rgb*vM.y*.35;
  if(uSea>0.&&vW.y<0.){float d=clamp(-vW.y*.16+.12,0.,.62);c=mix(c,uDeep,d);vec2 q=vW.xz*2.3+vec2(vW.y*.7,uTime*.5);float ca=sin(q.x+sin(q.y*1.7+uTime*.6))*sin(q.y*1.3-uTime*.4+sin(q.x*.9));c+=uEdge*pow(max(ca,0.),3.)*.5*exp(vW.y*.5)*max(N.z+N.y,0.);}
  if(vC.a>=1.){vec3 V=normalize(uEye-vW),R=reflect(-V,N);float f=pow(1.-clamp(dot(N,V),0.,1.),4.),sky=smoothstep(-.1,.9,R.y);c+=uGloss*(pow(max(dot(N,normalize(uSun+V)),0.),70.)*.55*sh+f*sky*.22+pow(max(R.y,0.),14.)*.05*sh);}
  float a=vC.a;if(a<1.){vec3 V=normalize(uEye-vW);float f=pow(1.-clamp(dot(N,V),0.,1.),3.);if(N.y>.5){float w=sin(vW.x*2.6+uTime*.9+sin(vW.z*2.1+uTime*.6))*sin(vW.z*3.4-uTime*.7);c+=.09*w*w*w;a=mix(a*1.9,.8,f);}else a*=1.25*smoothstep(uFade,uFade*.25,vW.y);}
  if(printed){
    vec4 t=texture(uTiles,vT);
    c=mix(c,t.rgb/max(t.a,.001),t.a*vMix);
  }
  o=vec4(c*a,a);
}`;
const FLOOR_V=`#version 300 es
uniform mat4 uView,uLight;uniform vec4 uBox;uniform float uY;out vec3 vS;out vec2 vQ;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vQ=q*2.-1.;vec3 w=vec3(uBox.x+vQ.x*uBox.z,uY,uBox.y+vQ.y*uBox.w);vec4 s=uLight*vec4(w,1.);vS=s.xyz*.5+.5;gl_Position=uView*vec4(w,1.);}`;
const FLOOR_F=`#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 vS;in vec2 vQ;uniform sampler2DShadow uShadow;uniform vec4 uInk;out vec4 o;
void main(){float t=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++)t+=texture(uShadow,vec3(vS.xy+vec2(x,y)*2.2/${SHADOW}.,vS.z-.001));float a=(1.-t/25.)*uInk.a*smoothstep(1.,.8,max(abs(vQ.x),abs(vQ.y)));o=vec4(uInk.rgb*a,a);}`;

// 圆角方块的网格：每个面 6×6 个点，角上的点沿圆角展开。
function blockMesh(){
  const out=[],k=2,u=[];
  for(const s of [-1,1])for(let i=0;i<=k;i++)u.push([s,(s<0?-1+i/k:i/k)*Math.PI/4]);
  for(const [a,b,c,sign] of [[1,2,0,1],[1,2,0,-1],[2,0,1,1],[0,1,2,1],[0,1,2,-1]]){
    const at=(i,j)=>{const S=[0,0,0],D=[0,0,0];S[c]=sign;S[a]=u[i][0];S[b]=u[j][0];D[c]=sign;D[a]=Math.tan(u[i][1]);D[b]=Math.tan(u[j][1]);const l=Math.hypot(...D);return [...S,...D.map(v=>v/l)];};
    for(let i=0;i<u.length-1;i++)for(let j=0;j<u.length-1;j++){const q=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)];out.push(...(sign>0?[0,1,2,0,2,3]:[0,2,1,0,3,2]).flatMap(n=>q[n]));}
  }
  return new Float32Array(out);
}
const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
const look=(eye,to,up=[0,1,0])=>{const z=unit(sub(eye,to)),x=unit(cross(up,z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);};
const lens=(fov,aspect,n,f)=>{const t=1/Math.tan(fov/2);return new Float32Array([t/aspect,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]);};
const flat=(r,n,f)=>new Float32Array([1/r,0,0,0,0,1/r,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1]);
const FOV=.42,DRIVEN=['x','y','z','w','h','d','r','g','b','a','mix','glow'];
const inOut=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
export const hex=value=>{const n=parseInt(value.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
export const blend=(stops,t)=>{const p=Math.max(0,Math.min(1,t))*(stops.length-1),i=Math.min(stops.length-2,Math.floor(p)),f=p-i;return stops[i].map((v,k)=>v+(stops[i+1][k]-v)*f);};

export function createRelief(canvas,{onFrame,sea=false,floor:ground=!sea,tileSize=0,layers=0}={}){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl)return null;
  const build=(v,f)=>{const p=gl.createProgram();for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error('浮雕着色器：'+gl.getShaderInfoLog(s));gl.attachShader(p,s);}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('浮雕着色器：'+gl.getProgramInfoLog(p));const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n);}return {p,u};};
  const main=build(VS,FS),floor=build(FLOOR_V,FLOOR_F),mesh=blockMesh(),count=mesh.length/6;
  const vao=gl.createVertexArray(),empty=gl.createVertexArray(),inst=gl.createBuffer();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
  for(const i of [0,1]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);}
  gl.bindBuffer(gl.ARRAY_BUFFER,inst);let off=0;[3,3,4,4,4,2].forEach((n,i)=>{gl.enableVertexAttribArray(i+2);gl.vertexAttribPointer(i+2,n,gl.FLOAT,false,STRIDE*4,off*4);gl.vertexAttribDivisor(i+2,1);off+=n;});
  const depth=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,depth);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHADOW,SHADOW);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);gl.drawBuffers([gl.NONE]);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const tiles=gl.createTexture(),side=tileSize||2,sheets=layers||1;gl.bindTexture(gl.TEXTURE_2D_ARRAY,tiles);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,Math.floor(Math.log2(side))+1,gl.RGBA8,side,side,sheets);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic');if(aniso)gl.texParameterf(gl.TEXTURE_2D_ARRAY,aniso.TEXTURE_MAX_ANISOTROPY_EXT,8);

  const items=new Map();let view=null,w=0,h=0,dpr=1,frame=0,last=0,visible=true,dead=false,data=new Float32Array(0);
  const cam={x:0,y:0,z:0,yaw:-.2,pitch:.95,dist:20,r:8,cx:0,cz:0,bw:6,bd:6},tilt={x:0,y:0,tx:0,ty:0};let flight=null,waves=0,chase=null;
  const theme={sun:unit([-.55,1,.42]),edge:[0,0,0],deep:[.1,.4,.4],ink:[.08,.14,.13,.22]};let dawn=1;
  const request=()=>{if(!frame&&visible&&!dead&&w)frame=requestAnimationFrame(draw);};
  function eyeOf(c=cam){const yaw=c.yaw+tilt.x,pitch=c.pitch+tilt.y;return [c.x+Math.sin(yaw)*Math.cos(pitch)*c.dist,c.y+Math.sin(pitch)*c.dist,c.z+Math.cos(yaw)*Math.cos(pitch)*c.dist];}
  const matrix=(c=cam)=>mul(lens(FOV,w/h,Math.max(.5,c.dist*.2),c.dist*3+40),look(eyeOf(c),[c.x,c.y,c.z]));
  const through=(m,p)=>{const o=[0,1,2,3].map(r=>m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r]);return [o[0]/o[3],o[1]/o[3],o[3]];};
  // 给一个盒子找到刚好装满画面的机位。
  function frameBox(box,{yaw=-.2,pitch=.95,pad=[24,24,24,24]}={}){
    const c={...cam,yaw,pitch,x:(box[0]+box[3])/2,y:(box[1]+box[4])/2,z:(box[2]+box[5])/2,dist:20},corners=[];
    for(const x of [box[0],box[3]])for(const y of [box[1],box[4]])for(const z of [box[2],box[5]])corners.push([x,y,z]);
    const keep={...tilt};tilt.x=tilt.y=0;
    const [t,r,b,l]=pad,L=-1+2*l/w,R=1-2*r/w,B=-1+2*b/h,T=1-2*t/h;
    for(let i=0;i<14;i++){
      const m=matrix(c),q=corners.map(p=>through(m,p)),x0=Math.min(...q.map(p=>p[0])),x1=Math.max(...q.map(p=>p[0])),y0=Math.min(...q.map(p=>p[1])),y1=Math.max(...q.map(p=>p[1]));
      const s=Math.max((x1-x0)/(R-L),(y1-y0)/(T-B)),tan=Math.tan(FOV/2)*c.dist,dx=((x0+x1)/2-(L+R)/2*s)*tan*w/h,dy=((y0+y1)/2-(B+T)/2*s)*tan;
      const e=eyeOf(c),z=unit(sub(e,[c.x,c.y,c.z])),rx=unit(cross([0,1,0],z)),up=cross(z,rx);
      for(const [i2,k] of ['x','y','z'].entries())c[k]+=rx[i2]*dx+up[i2]*dy;c.dist*=1+(s-1)*.9;
    }
    Object.assign(tilt,keep);
    c.r=Math.hypot(box[3]-box[0],box[4]-box[1],box[5]-box[2])/2+1;c.cx=(box[0]+box[3])/2;c.cz=(box[2]+box[5])/2;c.bw=(box[3]-box[0])/2+2.4;c.bd=(box[5]-box[2])/2+2.4;
    return c;
  }
  function follow(to){chase={...to};flight=null;request();}
  function fly(to,ms=900){chase=null;if(calm()||!ms){Object.assign(cam,to);flight=null;}else flight={from:{...cam},to,t:0,ms};request();}
  function set(list){
    const now=performance.now(),seen=new Set(),still=calm();
    for(const spec of list){
      seen.add(spec.id);const goal={y:0,a:1,mix:1,glow:0,...spec,r:spec.color[0],g:spec.color[1],b:spec.color[2]};let it=items.get(spec.id);
      if(!it){it={now:{...Object.fromEntries(DRIVEN.map(k=>[k,goal[k]])),...(spec.from||{})},vel:Object.fromEntries(DRIVEN.map(k=>[k,0]))};items.set(spec.id,it);}
      it.goal=goal;it.spec=spec;it.wake=now+(still?0:spec.delay||0);it.gone=false;if(still)for(const k of DRIVEN){it.now[k]=goal[k];it.vel[k]=0;}
    }
    for(const [id,it] of items)if(!seen.has(id)){if(still)items.delete(id);else{it.goal={...it.goal,h:0,a:it.goal.a,mix:0};it.gone=true;it.wake=now;}}
    request();
  }
  function step(dt,now){
    let busy=false;
    for(const [id,it] of items){
      if(now<it.wake){busy=true;continue;}
      let moving=false;
      for(const k of DRIVEN){const soft=k==='r'||k==='g'||k==='b'||k==='mix'||k==='a',K=soft?90:it.spec.stiff||150,D=soft?19:it.spec.damp||17.5;let left=dt;while(left>0){const s=Math.min(left,.008);it.vel[k]+=((it.goal[k]-it.now[k])*K-it.vel[k]*D)*s;it.now[k]+=it.vel[k]*s;left-=s;}
        if(Math.abs(it.goal[k]-it.now[k])>.0006||Math.abs(it.vel[k])>.004)moving=true;else{it.now[k]=it.goal[k];it.vel[k]=0;}}
      if(moving)busy=true;else if(it.gone)items.delete(id);
    }
    return busy;
  }
  function draw(now){
    frame=0;if(dead||gl.isContextLost())return;
    const dt=last?Math.min(.05,(now-last)/1000):.016;last=now;let busy=step(dt,now);
    if(flight){flight.t+=dt*1000;const p=Math.min(1,flight.t/flight.ms),e=inOut(p);for(const k of Object.keys(flight.to))cam[k]=k==='dist'?Math.exp(Math.log(flight.from[k])+(Math.log(flight.to[k])-Math.log(flight.from[k]))*e):flight.from[k]+(flight.to[k]-flight.from[k])*e;if(p<1)busy=true;else flight=null;}
    if(chase){let near=true;for(const k of Object.keys(chase)){const gap=chase[k]-cam[k];if(Math.abs(gap)>.002){cam[k]+=gap*(calm()?1:1-Math.exp(-dt*8));near=false;}else cam[k]=chase[k];}if(near)chase=null;else busy=true;}
    for(const k of ['x','y']){const gap=tilt['t'+k]-tilt[k];if(Math.abs(gap)>.0004){tilt[k]+=gap*Math.min(1,dt*7);busy=true;}else tilt[k]=tilt['t'+k];}
    if(dawn<1){dawn=Math.min(1,dawn+dt/1.7);busy=true;}
    const swing=(1-(1-dawn)**3),base=theme.sun,sun=unit([base[0]-(1-swing)*2.4,base[1]*(.35+.65*swing),base[2]+(1-swing)*.7]);
    const all=[...items.values()].filter(it=>it.now.h>.004&&it.now.a>.01),solid=all.filter(it=>it.goal.a>=1),glass=all.filter(it=>it.goal.a<1),n=all.length;
    if(data.length<n*STRIDE)data=new Float32Array((n+32)*STRIDE);
    [...solid,...glass].forEach((it,i)=>{const c=it.now,t=it.goal.tile,bob=it.goal.bob?Math.sin(waves*1.5+c.x*1.7+c.z*2.3)*it.goal.bob:0;data.set([c.x,c.y+bob,c.z,c.w,c.h,c.d,c.r,c.g,c.b,c.a,t?t[0]:0,t?t[1]:0,t?t[2]:0,t?c.mix:0,it.goal.round??.07,c.glow,it.goal.front?1:0,0,t?t[3]:0,t?t[4]:0],i*STRIDE);});
    gl.bindBuffer(gl.ARRAY_BUFFER,inst);gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,n*STRIDE),gl.DYNAMIC_DRAW);
    const center=[cam.cx,0,cam.cz],from=center.map((v,i)=>v+sun[i]*cam.r*2.4),light=mul(flat(cam.r*1.12,.1,cam.r*5),look(from,center));
    view=matrix();const eye=eyeOf(),{p,u}=main;
    gl.useProgram(p);gl.bindVertexArray(vao);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.disable(gl.BLEND);
    gl.uniformMatrix4fv(u.uLight,false,light);gl.uniformMatrix4fv(u.uView,false,view);gl.uniform1i(u.uShadow,0);gl.uniform1i(u.uTiles,1);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D_ARRAY,tiles);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,SHADOW,SHADOW);gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform1i(u.uDepth,1);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);gl.drawArraysInstanced(gl.TRIANGLES,0,count,solid.length);gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.bindTexture(gl.TEXTURE_2D,depth);
    if(ground){gl.useProgram(floor.p);gl.bindVertexArray(empty);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);gl.depthMask(false);gl.uniformMatrix4fv(floor.u.uView,false,view);gl.uniformMatrix4fv(floor.u.uLight,false,light);gl.uniform4f(floor.u.uBox,cam.cx,cam.cz,cam.bw,cam.bd);gl.uniform1f(floor.u.uY,0);gl.uniform1i(floor.u.uShadow,0);gl.uniform4fv(floor.u.uInk,theme.ink);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.depthMask(true);gl.disable(gl.BLEND);gl.enable(gl.CULL_FACE);gl.useProgram(p);gl.bindVertexArray(vao);}
    gl.uniform1i(u.uDepth,0);gl.uniform3fv(u.uSun,sun);gl.uniform3fv(u.uEye,eye);gl.uniform3fv(u.uEdge,theme.edge);gl.uniform3fv(u.uDeep,theme.deep);gl.uniform1f(u.uSea,sea?1:0);gl.uniform1f(u.uTime,waves);gl.uniform1f(u.uSoft,1.5);gl.uniform1f(u.uGloss,theme.gloss??1);gl.uniform1f(u.uFade,-(theme.deepest||4));
    gl.drawArraysInstanced(gl.TRIANGLES,0,count,solid.length);
    if(glass.length){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const from2=solid.length*STRIDE*4;let at=0;[3,3,4,4,4,2].forEach((size,i)=>{gl.vertexAttribPointer(i+2,size,gl.FLOAT,false,STRIDE*4,from2+at*4);at+=size;});gl.drawArraysInstanced(gl.TRIANGLES,0,count,glass.length);at=0;[3,3,4,4,4,2].forEach((size,i)=>{gl.vertexAttribPointer(i+2,size,gl.FLOAT,false,STRIDE*4,at*4);at+=size;});gl.depthMask(true);gl.disable(gl.BLEND);}
    onFrame?.();
    // 水面在操作后荡几秒就静下来，不一直耗电。
    if(sea&&!calm()&&now<ripple){waves+=dt*Math.min(1,(ripple-now)/2500);busy=true;}
    if(busy)request();else last=0;
  }
  let ripple=0;
  function resize(){const b=canvas.getBoundingClientRect();if(!b.width||!b.height)return false;w=b.width;h=b.height;dpr=Math.min(2,devicePixelRatio||1);const W=Math.round(w*dpr),H=Math.round(h*dpr);if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}request();return true;}
  const seen=new IntersectionObserver(([e])=>{visible=e.isIntersecting;last=0;if(visible)request();});seen.observe(canvas);
  return {
    set,fly,follow,frameBox,request,resize,items,cam,
    get size(){return [w,h];},
    paint(next){Object.assign(theme,next);if(next.sun)theme.sun=unit(next.sun);request();},
    sunrise(){if(!calm()){dawn=0;request();}},
    stir(ms=6000){ripple=performance.now()+ms;request();},
    lean(x,y){if(calm())return;tilt.tx=x;tilt.ty=y;request();},
    sheet(layer,source){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D_ARRAY,tiles);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,layer,side,side,1,gl.RGBA,gl.UNSIGNED_BYTE,source);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.activeTexture(gl.TEXTURE0);request();},
    project(p){if(!view)return null;const q=through(view,p);return [(q[0]+1)/2*w,(1-q[1])/2*h,q[2]];},
    pick(px,py,filter=()=>true){
      if(!view)return null;const eye=eyeOf(),z=unit(sub([cam.x,cam.y,cam.z],eye)),x=unit(cross(z,[0,1,0])),y=cross(x,z),t=Math.tan(FOV/2),nx=(px/w*2-1)*t*w/h,ny=(1-py/h*2)*t,dir=unit([0,1,2].map(i=>z[i]+x[i]*nx+y[i]*ny));
      let best=null,near=Infinity;
      for(const [id,it] of items){if(!filter(id,it))continue;const c=it.now,lo=[c.x-c.w/2,c.y,c.z-c.d/2],hi=[c.x+c.w/2,c.y+c.h,c.z+c.d/2];let a=0,b=Infinity;for(let i=0;i<3;i++){let p=(lo[i]-eye[i])/dir[i],q=(hi[i]-eye[i])/dir[i];if(p>q)[p,q]=[q,p];a=Math.max(a,p);b=Math.min(b,q);}if(a<=b&&a<near){near=a;best=id;}}
      return best;
    },
    destroy(){dead=true;cancelAnimationFrame(frame);seen.disconnect();gl.getExtension('WEBGL_lose_context')?.loseContext();},
  };
}
