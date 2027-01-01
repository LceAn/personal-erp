import {direction,greatCircle} from './atlas-geo.js?v=20270101.12';

// 足迹大屏的渲染器。整个世界是同一个单位球，国家和省份是从球面抬起来的厚板，
// 所以从地球推近到一座城市始终是同一个场景，不需要切换投影。
const FOV=34*Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
const multiply=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;};

const HEAD=`#version 300 es
precision highp float;precision highp int;`;
const PLACE=`
uniform mat4 uVP;uniform highp sampler2D uState;uniform float uThick;
vec3 dir(vec2 p){vec2 r=radians(p);float c=cos(r.y);return vec3(c*sin(r.x),sin(r.y),c*cos(r.x));}
vec4 stateOf(float id){int i=int(id+.5);return texelFetch(uState,ivec2(i%64,i/64),0);}`;
const LAND_V=HEAD+PLACE+`
layout(location=0) in vec4 aPos;out vec2 vLL;out vec4 vState;out float vUp;out vec3 vP;
void main(){vState=stateOf(aPos.z);vUp=aPos.w;vLL=aPos.xy;vec3 p=dir(aPos.xy)*(1.0+vState.a*uThick*aPos.w);vP=p;gl_Position=uVP*vec4(p,1.0);}`;
const LAND_F=HEAD+`
in vec2 vLL;in vec4 vState;in float vUp;in vec3 vP;out vec4 o;
uniform sampler2D uRelief,uReliefCN;uniform float uAlpha,uDim,uSide,uDetail;uniform vec3 uLow,uHigh,uLit,uGold,uEdge,uDeep,uFocus,uMist;uniform float uReach;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float relief(vec2 p){vec2 c=vec2((p.x-72.0)/65.0,(55.0-p.y)/40.0);
 float w=texture(uRelief,vec2((p.x+180.0)/360.0,(90.0-p.y)/180.0)).r;
 if(c.x>0.0&&c.x<1.0&&c.y>0.0&&c.y<1.0){vec2 e=min(c,1.0-c);return mix(w,texture(uReliefCN,c).r,smoothstep(0.0,.04,min(e.x,e.y)));}return w;}
void main(){
 float a=uAlpha*vState.b;if(a<.02)discard;
 vec3 c;
 if(uSide>.5){
  // 厚边：几层叠起来的亮带，越往下越沉。
  float band=.55+.45*smoothstep(.25,.75,abs(fract(vUp*4.0)-.5)*2.0);
  c=mix(uDeep,uEdge,pow(vUp,1.6)*band+.12*band);c=mix(c,uGold,vState.g*.75*vUp);
 }else{
  float g=relief(vLL),rough=clamp(abs(g-.78)*3.2,0.0,1.0);
  g+=(noise(vLL*26.0)-.5)*.16*uDetail*(.25+rough)+(noise(vLL*70.0)-.5)*.1*uDetail*(.2+rough);
  float s=clamp((g-.34)*1.75,0.0,1.25);
  c=mix(uLow,uHigh,s);
  c=mix(c,uLit*(.26+.86*s),vState.r);
  c=mix(c,uGold*(.5+.62*s),vState.g);
 }
 float near=exp(-pow(distance(vP,uFocus)/uReach,2.0));
 // 退到背景里的地区往雾色里沉，深色变暗、浅色变淡。
 c=mix(uMist,c*(.86+.2*near),mix(uDim,1.0,near*.35));
 o=vec4(c*a,a);}`;
const LINE_V=HEAD+PLACE+`
layout(location=0) in vec2 aQuad;layout(location=1) in vec4 aSeg;layout(location=2) in vec2 aMeta;
uniform vec2 uSize;uniform float uWidth;out float vD;out vec4 vState;out float vOuter;
void main(){vState=stateOf(aMeta.x);vOuter=aMeta.y;float r=1.0+vState.a*uThick+uThick*.012+.00004;
 vec4 A=uVP*vec4(dir(aSeg.xy)*r,1.0),B=uVP*vec4(dir(aSeg.zw)*r,1.0);
 vec2 a=A.xy/A.w*uSize,b=B.xy/B.w*uSize,d=b-a;float n=length(d);d=n>1e-4?d/n:vec2(1,0);
 float w=uWidth*(vOuter>.5?1.0:.42);vec4 p=aQuad.x<.5?A:B;
 p.xy+=(vec2(-d.y,d.x)*aQuad.y*w+d*(aQuad.x*2.0-1.0)*.7)/uSize*p.w;vD=aQuad.y;gl_Position=p;}`;
const LINE_F=HEAD+`
in float vD;in vec4 vState;in float vOuter;out vec4 o;uniform vec3 uLine,uGold;uniform float uAlpha,uGlow,uCore,uSolid;
void main(){float core=1.0-smoothstep(uCore*.5,uCore,abs(vD)),halo=exp(-vD*vD*7.0)*uGlow*(vOuter>.5?1.0:.35);
 float on=max(vState.r,vState.g),i=(core*(vOuter>.5?1.0:.34+.4*on)+halo*(.35+.65*on))*uAlpha*vState.b;
 vec3 c=mix(uLine,uGold,vState.g*.9);o=vec4(c*i,i*uSolid);}`;
const BALL_V=HEAD+`
layout(location=0) in vec2 aQuad;out vec2 vN;void main(){vN=aQuad;gl_Position=vec4(aQuad,.99999,1.0);}`;
const BALL_F=HEAD+`
in vec2 vN;out vec4 o;uniform vec3 uCam,uRight,uUp,uFwd,uSea,uSeaLight,uAir,uFocus;uniform vec2 uTan,uShift;uniform mat4 uVP;uniform float uSolid,uReach,uGrid;
void main(){
 vec2 n=vN-uShift;vec3 d=normalize(uFwd+uRight*n.x*uTan.x+uUp*n.y*uTan.y);
 float b=dot(uCam,d),c=dot(uCam,uCam)-.9968,h=b*b-c;float near=length(uCam-d*b);
 if(h>0.0&&b<0.0){vec3 p=uCam+d*(-b-sqrt(h));vec4 q=uVP*vec4(p,1.0);gl_FragDepth=q.z/q.w*.5+.5;
  vec3 s=normalize(p);float rim=1.0-max(0.0,dot(s,-d));
  vec2 ll=degrees(vec2(atan(s.x,s.z),asin(s.y)))/uGrid;vec2 f=abs(fract(ll-.5)-.5)/fwidth(ll);
  float line=(1.0-min(min(f.x,f.y),1.0))*.1*(1.0-smoothstep(.55,.95,rim));
  vec3 col=mix(uSea,uSeaLight,exp(-pow(distance(p,uFocus)/uReach,2.0))*.75)+uAir*(line+pow(rim,3.2)*.62);o=vec4(col,1.0);
 }else{gl_FragDepth=.99999;float a=b<0.0?exp(-(near-1.0)*17.0)*.62:0.0;o=vec4(uAir*a,a*uSolid);}}`;
const MARK_V=HEAD+`
layout(location=0) in vec2 aQuad;layout(location=1) in vec4 aBase;layout(location=2) in vec4 aLook;
uniform mat4 uVP;uniform vec2 uSize;uniform vec3 uCam,uAxis;uniform float uRing,uPx,uParallel;out vec2 vQ;out vec4 vLook;out float vFace;
void main(){vQ=aQuad;vLook=aLook;vec3 n=normalize(aBase.xyz);vFace=smoothstep(.0,.12,dot(n,uCam)-1.0+.02*step(length(uCam),1.4));
 if(uRing>.5){vec3 e=normalize(cross(vec3(0,1,0),n)),t=cross(n,e);gl_Position=uVP*vec4(aBase.xyz*1.00006+(e*aQuad.x+t*aQuad.y)*aLook.z*uPx,1.0);}
 else{float u=aQuad.y*.5+.5;vec3 a=normalize(mix(n,uAxis,uParallel));vec4 p=uVP*vec4(aBase.xyz+a*aBase.w*u,1.0);p.x+=aQuad.x*aLook.w/uSize.x*p.w;gl_Position=p;}}`;
const MARK_F=HEAD+`
in vec2 vQ;in vec4 vLook;in float vFace;out vec4 o;uniform float uRing,uTime,uSolid,uAlpha;uniform vec3 uBeam,uGold,uPlan;
void main(){vec3 c=vLook.x>1.5?uPlan:mix(uBeam,uGold,vLook.x);float i;
 if(uRing>.5){float r=length(vQ);if(r>1.0)discard;float w=fract(uTime*.42+vLook.y),pulse=smoothstep(.09,0.0,abs(r-w))*(1.0-w)*.8;
  i=smoothstep(.17,.1,r)+smoothstep(.045,0.0,abs(r-.36))*.85+exp(-r*r*9.0)*.35+pulse;}
 else{float u=vQ.y*.5+.5,x=abs(vQ.x);i=(smoothstep(.34,.12,x)+exp(-x*x*8.0)*.45)*mix(1.0,.62,u)*smoothstep(1.0,.965,u);}
 i*=uAlpha*vFace;o=vec4(c*min(i,1.3),min(i,1.0)*uSolid);}`;
const ARC_V=HEAD+`
layout(location=0) in vec2 aQuad;layout(location=1) in vec4 aA;layout(location=2) in vec4 aB;layout(location=3) in vec3 aMeta;
uniform mat4 uVP;uniform vec2 uSize;uniform float uWidth,uBase;out float vD,vT;out vec3 vMeta;
void main(){vec4 A=uVP*vec4(aA.xyz*uBase,1.0),B=uVP*vec4(aB.xyz*uBase,1.0);vec2 d=B.xy/B.w*uSize-A.xy/A.w*uSize;float n=length(d);d=n>1e-4?d/n:vec2(1,0);
 vec4 p=aQuad.x<.5?A:B;p.xy+=vec2(-d.y,d.x)*aQuad.y*uWidth/uSize*p.w;vD=aQuad.y;vT=aQuad.x<.5?aA.w:aB.w;vMeta=aMeta;gl_Position=p;}`;
const ARC_F=HEAD+`
in float vD,vT;in vec3 vMeta;out vec4 o;uniform float uTime,uSolid,uAlpha,uCalm,uHead;uniform vec3 uBeam,uGold,uPlan;
void main(){if(vMeta.z+vT>uHead)discard;float playing=step(uHead,9e4),fresh=playing*exp((vMeta.z+vT-uHead)*5.0);float head=fract(uTime*.24+vMeta.y)*1.5,tail=uCalm>.5||playing>.5?0.0:smoothstep(head-.42,head,vT)*step(vT,head);
 float dash=vMeta.x>1.5?step(.45,fract(vT*26.0)):1.0,x=abs(vD),core=smoothstep(.36,.1,x),i=(core*.42*dash+(core+exp(-x*x*6.0)*.7)*tail*1.15+(core*.35+exp(-x*x*6.0)*.6*fresh)*playing)*uAlpha;
 vec3 c=vMeta.x>1.5?uPlan:mix(uBeam,uGold,max(max(vMeta.x,tail*.75),playing*.85));o=vec4(c*i,min(i,1.0)*uSolid);}`;

const THEMES={
  dark:{low:'#070e1c',high:'#3b4d6f',lit:'#6c9cf6',gold:'#ffe0a0',edge:'#3f86ff',deep:'#0a2160',line:'#6fa6ff',sea:'#050b18',light:'#0f2348',air:'#4a8bff',beam:'#cfe2ff',plan:'#7fd8c8',mist:'#04070f',solid:0,glow:.62},
  light:{low:'#8fa3bd',high:'#f8fbff',lit:'#8fc0ff',gold:'#ffd27a',edge:'#5b97f2',deep:'#2b5cb4',line:'#2563d8',sea:'#c9d9ec',light:'#e2ecf8',air:'#8db6ee',beam:'#1c56c8',plan:'#0f8a78',mist:'#dde7f3',solid:1,glow:.12},
};
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);

export function createAtlasGL(canvas,{theme='dark',calm=false,onFrame}={}){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl)return null;
  const program=(vs,fs)=>{
    const p=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error('地图着色器无法编译：'+gl.getShaderInfoLog(s));gl.attachShader(p,s);}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('地图着色器无法链接：'+gl.getProgramInfoLog(p));
    const at={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const u=gl.getActiveUniform(p,i);at[u.name]=[gl.getUniformLocation(p,u.name),u.type];}
    return {p,set(values){for(const [name,value] of Object.entries(values)){const u=at[name];if(!u)continue;const [loc,type]=u;if(type===gl.FLOAT)gl.uniform1f(loc,value);else if(type===gl.FLOAT_VEC2)gl.uniform2fv(loc,value);else if(type===gl.FLOAT_VEC3)gl.uniform3fv(loc,value);else if(type===gl.FLOAT_MAT4)gl.uniformMatrix4fv(loc,false,value);else gl.uniform1i(loc,value);}}};
  };
  const P={land:program(LAND_V,LAND_F),line:program(LINE_V,LINE_F),ball:program(BALL_V,BALL_F),mark:program(MARK_V,MARK_F),arc:program(ARC_V,ARC_F)};
  const buffer=(data,usage=gl.STATIC_DRAW)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,usage);return b;};
  const attribute=(at,size,stride,offset,every=0)=>{gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,size,gl.FLOAT,false,stride*4,offset*4);gl.vertexAttribDivisor(at,every);};
  const screenQuad=buffer(new Float32Array([-1,-1,1,-1,-1,1,1,1])),strip=buffer(new Float32Array([0,-1,1,-1,0,1,1,1]));
  const vao=setup=>{const v=gl.createVertexArray();gl.bindVertexArray(v);setup();gl.bindVertexArray(null);return v;};
  const flat=vao(()=>{gl.bindBuffer(gl.ARRAY_BUFFER,screenQuad);attribute(0,2,2,0);});
  const texture=(unit,url)=>{
    const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([200,200,200,255]));
    const image=new Image();image.onload=()=>{if(dead)return;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);wake();};
    image.src=url;return t;
  };
  let dead=false,frame=0,last=0,busy=0,width=1,height=1,dpr=1,colors=THEMES[theme],moving=null,inset={left:0,right:0,top:0,bottom:0};
  const textures=[texture(0,'./data/atlas/relief.webp?v=20270101.12'),texture(1,'./data/atlas/relief-cn.webp?v=20270101.12')];
  const view={lng:105,lat:30,dist:3.1,pitch:0},layers=new Map();
  let marks={data:new Float32Array(0),vao:null,buffer:null,count:0,rows:[]},arcs={vao:null,buffer:null,count:0},marksAlpha=0,arcsAlpha=0,arcBase=1,arcHead=1e5;

  function setLayer(name,built,{thick=0,alpha=1}={}){
    dropLayer(name);if(!built)return;
    const n=built.regions.length,rows=Math.max(1,Math.ceil(n/64)),segments=new Float32Array(built.line.length*6);
    built.line.forEach(([a,b,id,outer],i)=>segments.set([a[0],a[1],b[0],b[1],id,outer],i*6));
    const buffers=[buffer(built.top),buffer(built.wall),buffer(segments)],state=gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,state);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    layers.set(name,{regions:built.regions,buffers,state,rows,thick,alpha:0,goal:{alpha,dim:1,thick},dim:1,
      now:new Float32Array(rows*256),to:new Float32Array(rows*256),counts:[built.top.length/3,built.wall.length/4,built.line.length],
      top:vao(()=>{gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);attribute(0,3,3,0);}),
      wall:vao(()=>{gl.bindBuffer(gl.ARRAY_BUFFER,buffers[1]);attribute(0,4,4,0);}),
      line:vao(()=>{gl.bindBuffer(gl.ARRAY_BUFFER,strip);attribute(0,2,2,0);gl.bindBuffer(gl.ARRAY_BUFFER,buffers[2]);attribute(1,4,6,0,1);attribute(2,2,6,4,1);})});
    wake();
  }
  function dropLayer(name){const l=layers.get(name);if(!l)return;l.buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteTexture(l.state);for(const v of [l.top,l.wall,l.line])gl.deleteVertexArray(v);layers.delete(name);}
  // look(region,index) → {lit,gold,show,lift}，都在 0 到 1 之间，画面自己过渡过去。
  function paint(name,look,{instant=false}={}){
    const l=layers.get(name);if(!l)return;
    l.regions.forEach((item,i)=>{const {lit=0,gold=0,show=1,lift=0}=look(item,i)||{};l.to.set([lit,gold,show,lift],i*4);});
    if(instant||calm)l.now.set(l.to);wake();
  }
  function setLayerGoal(name,goal){const l=layers.get(name);if(l){Object.assign(l.goal,goal);wake();}}

  function setMarks(rows){
    marks.rows=rows;marks.count=rows.length;marks.data=new Float32Array(rows.length*8);
    if(marks.buffer){gl.deleteBuffer(marks.buffer);gl.deleteVertexArray(marks.vao);}
    marks.buffer=buffer(marks.data,gl.DYNAMIC_DRAW);
    marks.vao=vao(()=>{gl.bindBuffer(gl.ARRAY_BUFFER,screenQuad);attribute(0,2,2,0);gl.bindBuffer(gl.ARRAY_BUFFER,marks.buffer);attribute(1,4,8,0,1);attribute(2,4,8,4,1);});
    marksAlpha=calm?1:0;wake();
  }
  function setArcs(legs){
    const data=[];
    legs.forEach((leg,k)=>{const line=greatCircle(leg.from,leg.to,48,leg.rise),n=line.length-1;for(let i=0;i<n;i++)data.push(...line[i],i/n,...line[i+1],(i+1)/n,leg.tone||0,(k*.37)%1,k);});
    if(arcs.buffer){gl.deleteBuffer(arcs.buffer);gl.deleteVertexArray(arcs.vao);}
    arcs.count=data.length/11;arcs.buffer=buffer(new Float32Array(data));
    arcs.vao=vao(()=>{gl.bindBuffer(gl.ARRAY_BUFFER,strip);attribute(0,2,2,0);gl.bindBuffer(gl.ARRAY_BUFFER,arcs.buffer);attribute(1,4,11,0,1);attribute(2,4,11,4,1);attribute(3,3,11,8,1);});
    arcsAlpha=calm?1:0;wake();
  }

  function camera(){
    const n=direction(view.lng,view.lat),e=unit(cross([0,1,0],n)),t=cross(n,e),s=Math.sin(view.pitch),c=Math.cos(view.pitch);
    const eye=[0,1,2].map(i=>n[i]+(n[i]*c-t[i]*s)*view.dist),forward=unit(sub(n,eye)),up=unit(t.map((v,i)=>v*c+n[i]*s)),right=unit(cross(forward,up)),top=cross(right,forward);
    const aspect=width/height,f=1/Math.tan(FOV/2),near=Math.max(.0015,view.dist*.12),far=view.dist+2.4;
    // 两侧有面板时，把画面中心移到留白的正中。
    const shift=[(inset.left-inset.right)/width,(inset.bottom-inset.top)/height];
    const V=new Float32Array([right[0],top[0],-forward[0],0,right[1],top[1],-forward[1],0,right[2],top[2],-forward[2],0,-dot(right,eye),-dot(top,eye),dot(forward,eye),1]);
    const M=new Float32Array([f/aspect,0,0,0,0,f,0,0,-shift[0],-shift[1],(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);
    return {eye,forward,right,up:top,vp:multiply(M,V),shift,tan:[Math.tan(FOV/2)*aspect,Math.tan(FOV/2)],n};
  }
  let cam=camera();
  function project(lng,lat,lift=0){
    const p=direction(lng,lat,1+lift),m=cam.vp,w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];
    return {x:((m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5)*width,y:(.5-(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5)*height,visible:w>0&&dot(direction(lng,lat),cam.eye)>1.0};
  }
  // 光柱在国家和省份里彼此平行，像插在沙盘上；在地球上则各自朝外。
  const projectPoint=p=>{const m=cam.vp,w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return {x:((m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5)*width,y:(.5-(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5)*height,visible:w>0&&(dot(p,cam.eye)>1.0||Math.hypot(...p)>1.02&&dot(unit(p),cam.eye)>.8)};};
  const parallel=()=>clamp((2.3-view.dist)*2,0,1);
  function projectTop(lng,lat,lift,tall){
    const n=direction(lng,lat),k=parallel(),a=unit(n.map((v,i)=>v+(cam.n[i]-v)*k)),p=n.map((v,i)=>v*(1+lift)+a[i]*tall),m=cam.vp,w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];
    return {x:((m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5)*width,y:(.5-(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5)*height,visible:w>0&&dot(n,cam.eye)>1.0};
  }
  function locate(x,y,lift=0){
    const n=[x/width*2-1-cam.shift[0],1-y/height*2-cam.shift[1]],d=unit([0,1,2].map(i=>cam.forward[i]+cam.right[i]*n[0]*cam.tan[0]+cam.up[i]*n[1]*cam.tan[1]));
    const b=dot(cam.eye,d),h=b*b-dot(cam.eye,cam.eye)+(1+lift)**2;if(h<0)return null;
    const t=-b-Math.sqrt(h);if(t<0)return null;
    const p=unit(cam.eye.map((v,i)=>v+d[i]*t));return [Math.atan2(p[0],p[2])*180/Math.PI,Math.asin(clamp(p[1],-1,1))*180/Math.PI];
  }
  /** 刚好框住一个经纬度范围需要的镜头。 */
  function fit([west,south,east,north],{pitch=.55,room=1.18}={}){
    const lat=(south+north)/2,k=Math.cos(lat*Math.PI/180),w=2*Math.sin(Math.min(150,(east-west)*k)*Math.PI/360),h=2*Math.sin(Math.min(150,north-south)*Math.PI/360)*Math.cos(pitch*.75);
    const usableW=Math.max(.2,(width-inset.left-inset.right)/width)*2*Math.tan(FOV/2)*width/height,usableH=Math.max(.2,(height-inset.top-inset.bottom)/height)*2*Math.tan(FOV/2);
    return {lng:(west+east)/2,lat,dist:clamp(Math.max(w/usableW,h/usableH)*room,.03,3.4),pitch};
  }
  function flyTo(target,{time=1500}={}){
    const from={...view},to={...view,...target};let turn=((to.lng-from.lng+540)%360)-180;
    if(calm||time<=0){Object.assign(view,to);moving=null;wake();return Promise.resolve();}
    moving?.done(false);
    // 远距离换地方时先拉高再落下。
    const far=Math.hypot(turn*Math.cos((from.lat+to.lat)/2*Math.PI/180),to.lat-from.lat)*Math.PI/180,hop=Math.max(0,far*.9-Math.max(from.dist,to.dist)*.6);
    return new Promise(done=>{moving={from,to,turn,hop,time,start:0,done};wake();});
  }
  function drag(dx,dy){moving?.done(false);moving=null;const k=2*Math.tan(FOV/2)*view.dist/height*180/Math.PI*(view.dist>1.6?.62:1);view.lng=((view.lng-dx*k/Math.max(.25,Math.cos(view.lat*Math.PI/180))+540)%360)-180;view.lat=clamp(view.lat+dy*k/Math.max(.45,Math.cos(view.pitch)),-78,82);wake();}
  function zoom(factor,{min=.03,max=3.6}={}){moving?.done(false);moving=null;view.dist=clamp(view.dist*factor,min,max);wake();}

  const premultiplied=()=>{gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);};
  const palette=()=>({uLow:rgb(colors.low),uHigh:rgb(colors.high),uLit:rgb(colors.lit),uGold:rgb(colors.gold),uEdge:rgb(colors.edge),uDeep:rgb(colors.deep),uLine:rgb(colors.line),uBeam:rgb(colors.beam),uMist:rgb(colors.mist),uPlan:rgb(colors.plan),uSolid:colors.solid});
  function draw(now){
    frame=0;if(dead)return;
    const dt=last?Math.min(.05,(now-last)/1000):.016;last=now;let active=false;
    if(moving){
      moving.start||=now;const t=clamp((now-moving.start)/moving.time,0,1),e=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,{from,to,turn,hop}=moving;
      view.lng=((from.lng+turn*e+540)%360)-180;view.lat=from.lat+(to.lat-from.lat)*e;view.pitch=from.pitch+(to.pitch-from.pitch)*e;
      view.dist=Math.exp(Math.log(from.dist)+(Math.log(to.dist)-Math.log(from.dist))*e)+Math.sin(t*Math.PI)*hop;
      if(t>=1){const {done}=moving;Object.assign(view,to);moving=null;done(true);}active=true;
    }
    const ease=1-Math.exp(-dt*5.2);
    for(const l of layers.values()){
      for(const key of ['alpha','dim','thick']){const d=l.goal[key]-l[key];if(Math.abs(d)>(key==='thick'?1e-5:.002)){l[key]+=calm?d:d*ease;active=true;}else l[key]=l.goal[key];}
      let changed=false;for(let i=0;i<l.now.length;i++){const d=l.to[i]-l.now[i];if(Math.abs(d)>.002){l.now[i]+=d*ease;changed=true;}else l.now[i]=l.to[i];}
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,l.state);
      if(changed||!l.sent){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,64,l.rows,0,gl.RGBA,gl.FLOAT,l.now);l.sent=true;}
      active||=changed;
    }
    if(marksAlpha<1&&marks.count){marksAlpha=Math.min(1,marksAlpha+dt*1.2);active=true;}
    if(arcsAlpha<1&&arcs.count){arcsAlpha=Math.min(1,arcsAlpha+dt*1.2);active=true;}
    cam=camera();
    const size=[width/2,height/2],time=now/1000,reach=clamp(view.dist*.55,.02,1.1),shared={uVP:cam.vp,uSize:size,uFocus:cam.n,uReach:reach,uTime:calm?.3:time,uCalm:calm?1:0,...palette()};
    gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    premultiplied();gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.useProgram(P.ball.p);P.ball.set({...shared,uCam:cam.eye,uRight:cam.right,uUp:cam.up,uFwd:cam.forward,uTan:cam.tan,uShift:cam.shift,uSea:rgb(colors.sea),uSeaLight:rgb(colors.light),uAir:rgb(colors.air),uGrid:view.dist>1?15:view.dist>.3?5:1});
    gl.bindVertexArray(flat);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    for(const l of layers.values()){
      if(l.alpha<.01)continue;
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,l.state);
      const common={...shared,uThick:l.thick,uAlpha:l.alpha,uDim:l.dim,uState:2,uRelief:0,uReliefCN:1,uDetail:clamp(1.3-view.dist*1.4,0,1)};
      gl.useProgram(P.land.p);P.land.set(common);
      if(l.thick>0){P.land.set({uSide:1});gl.bindVertexArray(l.wall);gl.drawArrays(gl.TRIANGLES,0,l.counts[1]);}
      P.land.set({uSide:0});gl.bindVertexArray(l.top);gl.disableVertexAttribArray(3);gl.drawArrays(gl.TRIANGLES,0,l.counts[0]);
      gl.depthMask(false);gl.useProgram(P.line.p);gl.bindVertexArray(l.line);
      // 海岸线由很多短线段拼成，取最大值而不是相加，拐角处才不会过亮。
      if(!colors.solid)gl.blendEquation(gl.MAX);
      const wide=l.thick>0?14:6;P.line.set({...common,uAlpha:l.alpha*(.35+.65*l.dim),uWidth:wide,uCore:(l.thick>0?1.5:1)/wide,uGlow:colors.glow*(l.thick>0?.62:.3)});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,l.counts[2]);gl.blendEquation(gl.FUNC_ADD);
      gl.depthMask(true);
    }
    gl.depthMask(false);
    if(marks.count){
      marks.rows.forEach((row,i)=>{const p=direction(row.lng,row.lat,1+(row.lift?.()||0));marks.data.set([...p,row.height*view.dist*marksAlpha,row.tone||0,(i*.29)%1,row.size||16,row.width||7],i*8);});
      gl.bindBuffer(gl.ARRAY_BUFFER,marks.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,marks.data);
      gl.useProgram(P.mark.p);gl.bindVertexArray(marks.vao);
      P.mark.set({...shared,uCam:cam.eye,uAxis:cam.n,uParallel:parallel(),uRing:1,uPx:2*Math.tan(FOV/2)*view.dist/height,uAlpha:marksAlpha});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,marks.count);
      P.mark.set({uRing:0});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,marks.count);
    }
    if(arcs.count){gl.useProgram(P.arc.p);gl.bindVertexArray(arcs.vao);P.arc.set({...shared,uHead:arcHead,uWidth:arcHead<9e4?8:5,uBase:arcBase,uAlpha:arcsAlpha});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,arcs.count);}
    gl.bindVertexArray(null);
    onFrame?.({dt,active});
    if(active||busy>now||!calm&&(marks.count||arcs.count))wake();else last=0;
  }
  function wake(){if(!frame&&!dead&&!paused)frame=window.requestAnimationFrame(draw);}
  let paused=false;
  function resize(){const box=canvas.getBoundingClientRect();if(!box.width)return;width=box.width;height=box.height;dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);cam=camera();wake();}
  return {view,setLayer,dropLayer,paint,setLayerGoal,setMarks,setArcs,project,projectTop,locate,fit,flyTo,drag,zoom,resize,wake,
    layer:name=>layers.get(name),liftOf:(name,i)=>{const l=layers.get(name);return l?l.now[i*4+3]*l.thick:0;},
    setInset(next){inset={...inset,...next};cam=camera();wake();},setTheme(next){colors=THEMES[next];wake();},setArcBase(v){arcBase=1+v;},setHead(v=1e5){arcHead=v;wake();},projectArc:p=>projectPoint(p.map(v=>v*arcBase)),keepAwake(ms){busy=performance.now()+ms;wake();},
    pause(on){paused=on;if(on){window.cancelAnimationFrame(frame);frame=0;last=0;}else wake();},get size(){return {width,height};},get margin(){return inset;},get flying(){return Boolean(moving);},
    destroy(){dead=true;window.cancelAnimationFrame(frame);[...layers.keys()].forEach(dropLayer);textures.forEach(t=>gl.deleteTexture(t));for(const x of Object.values(P))gl.deleteProgram(x.p);gl.getExtension('WEBGL_lose_context')?.loseContext();}};
}
