/* SCORCHLINE / Swarm. Particles that live on the GPU: moved by transform feedback, never read back.
   Smoke and fire are eroded noise, lit by the sun, by cloud shade and by the fires around them.
   Sparks fly in linear light, bounce off the relief and feed the bloom. The simulation is not involved. */
window.Swarm=(()=>{
 'use strict';
 const {CLOUD,LAMPS}=Gpu,TAU=Math.PI*2,MAX=16384,KIND={smoke:0,fire:1,dust:2,spark:3,ember:4,mist:5,flash:6,glow:7},rand=Math.random,sat=(v,a=0,b=1)=>v<a?a:v>b?b:v,H=(x,y)=>Ridge.height(x,y);
 let gl=null,P=null,moving=[],fixed=null,sim=[],look=[],front=0,head=0,high=0,cap=MAX,endAt=0,now=0,dt=0,on=false,seen=new WeakSet(),trail=new WeakMap(),budget=0,share=1;
 const stageA=new Float32Array(8*2048),stageB=new Float32Array(8*2048);let staged=0;
 const MOVE=`
layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;uniform sampler2D tHeight,tNoise;uniform float uDt;uniform vec2 uWind;out vec4 b0;out vec4 b1;
void main(){b0=a0;b1=a1;gl_Position=vec4(2.);gl_PointSize=1.;if(a0.w>=a1.w)return;b0.w+=uDt;if(b0.w<=0.)return;
 int k=int(a2.w+.5);vec3 p=a0.xyz,v=a1.xyz;float h=textureLod(tHeight,(p.xy+.5)/map.x,0.).r,t=b0.w/a1.w;
 vec2 breeze=uWind*(.7+.6*wind.z)*(1.+air.w*1.6);
 vec4 n=textureLod(tNoise,p.xy*.11+vec2(p.z*.004,map.w*.021)+a2.z,0.),n2=textureLod(tNoise,p.yx*.31-vec2(map.w*.05,p.z*.009)+a2.z*3.,0.);vec2 curl=(vec2(n.r-.5,n2.r-.5)*1.5+vec2(n2.b-.5,n.g-.5)*.8);
 if(k==3){v.z-=250.*uDt;v.xy*=1.-min(.9,uDt*.9);p+=v*uDt;if(p.z<h){p.z=h+.4;v.z=abs(v.z)*.36;v.xy*=.55;if(v.z<16.)b0.w+=a1.w*.35;}}
 else if(k==4){v.z+=(26.+30.*n.g-v.z)*uDt*1.4;v.xy+=(breeze*1.4+curl*2.2-v.xy)*uDt*1.6;p+=v*uDt;p.z=max(p.z,h+1.);}
 else if(k>=6){p+=v*uDt;}
 else{float drag=k==2?3.1:2.3,rise=k==2?5.:k==1?34.:k==5?13.:19.;rise*=a2.x>12.?1.25:1.;v.xy+=(breeze*(k==2?.55:.9)+curl*(k==2?.34:.62)*(.3+t)-v.xy)*min(1.,uDt*drag);v.z+=(rise*(1.15-t*.8)-v.z)*min(1.,uDt*(k==2?2.6:1.5));p+=v*uDt;p.z=max(p.z,h+mix(a2.x,a2.y,t)*.22);}
 b0.xyz=p;b1.xyz=v;}`;
 const NONE='out vec4 o;void main(){o=vec4(0.);}';
 const ATTR=`layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;layout(location=3) in vec4 a3;`;
 const PUFF_V=ATTR+CLOUD+LAMPS+`uniform sampler2D tSee;
out vec2 v;flat out vec4 pA,pB;flat out vec3 tint,lampL,sunL;
void main(){gl_Position=vec4(2.,2.,2.,1.);int k=int(a2.w+.5);float t=a0.w/a1.w;if(a0.w<=0.||t>=1.||k==3||k==4||k>=6)return;
 float see=1.-smoothstep(.08,.34,textureLod(tSee,(a0.xy+.5)/map.x,0.).r);if(see<=0.)return;
 float s=mix(a2.x,a2.y,1.-pow(1.-t,k==2?2.4:1.9)),a=a2.z*40.+(fract(a2.z*77.)-.5)*a0.w*(k==1?1.3:.5);vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;v=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
 vec2 flat2=vec2((a0.x-a0.y)*30.,(a0.x+a0.y)*15.),at=vec2(flat2.x,flat2.y-a0.z);vec3 P=place(at,a0.z);
 pA=vec4(t,a2.z,float(k),1.3333*flat2.y+.75*a0.z+s*.35);pB=vec4(s,a3.w,see,a);tint=a3.rgb;lampL=lampsAt(P);sunL=mix(sky.rgb*.5,sunCol.rgb,mix(.35,1.,cloud(a0.xy)));
 gl_Position=vec4((at+q*vec2(s,s*(k==2?.78:.96))-cam.xy)*cam.w*res.zw*2.-1.,0.,1.);}`;
 const PUFF_F=`uniform sampler2D tNoise,tG1;uniform float uK;in vec2 v;flat in vec4 pA,pB;flat in vec3 tint,lampL,sunL;out vec4 o;
float body(vec2 p,float e){vec4 n=texture(tNoise,p*.17+pA.y*vec2(3.7,9.1)),m=texture(tNoise,p*.43-pA.y*vec2(5.3,2.9)+n.r*.12);return 1.-dot(p,p)*1.08+(n.b*.55+m.r*.55+m.b*.35-.72)*1.55-e;}
void main(){float r=dot(v,v);if(r>1.)discard;float t=pA.x;int k=int(pA.z);
 float e=k==1?mix(.02,.95,t*t):mix(.05,1.02,pow(t,1.35)),d=body(v,e);float a=smoothstep(0.,.62,d)*(1.-r*r)*smoothstep(0.,.07,t);if(a<.004)discard;
 vec4 g=texelFetch(tG1,min(ivec2(gl_FragCoord.xy*uK),ivec2(res.xy)-1),0);float z=g.r*255.;vec2 iso=gl_FragCoord.xy*uK*cam.z+cam.xy;a*=smoothstep(-pB.x*.42,pB.x*.3,pA.w-(1.3333*(iso.y+z)+.75*z));if(a<.004)discard;
 // Light comes from the upper left: thicker smoke on that side means shade here. v is rotated, so the light is too.
 vec2 l=vec2(-.8,-.6);l=vec2(cos(pB.w)*l.x-sin(pB.w)*l.y,sin(pB.w)*l.x+cos(pB.w)*l.y);float s=clamp(.62+(d-body(v+l*.26,e))*.95,.10,1.25);
 vec3 lit=sunL*s*.95+sky.rgb*.34+lampL*(.30+.32*s);
 if(k==1){float heat=clamp(d*.95+.42-t*1.25,0.,1.)*pB.y,h2=heat*heat;vec3 glow=tint*(h2*2.3+heat*.12)+vec3(1.,.80,.50)*h2*h2*heat*2.2;float soot=smoothstep(.62,.18,heat);a*=mix(.92,.72,t);
  vec3 c=vec3(.020,.017,.015)*lit+glow;o=vec4(c*a,a*mix(.72,1.,soot))*pB.z;}
 else if(k==5){a*=pB.y*(1.-t);o=vec4(tint*(lit*.55+.35)*a,a*.55)*pB.z;}
 else{a*=pB.y*(1.-t*t);o=vec4(tint*lit*a,a)*pB.z;}}`;
 const SPARK_V=ATTR+`uniform sampler2D tSee;out vec2 v;flat out vec3 c;flat out float kind;flat out float deep;
void main(){gl_Position=vec4(2.,2.,2.,1.);int k=int(a2.w+.5);float t=a0.w/a1.w;if(a0.w<=0.||t>=1.||!(k==3||k==4||k>=6))return;
 float see=1.-smoothstep(.08,.34,textureLod(tSee,(a0.xy+.5)/map.x,0.).r);if(see<=0.)return;v=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;kind=float(k);
 vec2 at=vec2((a0.x-a0.y)*30.,(a0.x+a0.y)*15.-a0.z);deep=1.3333*(at.y+a0.z)+.75*a0.z+(k>=6?30.:7.);vec2 o;float s=mix(a2.x,a2.y,t);
 if(k==3){vec2 d=vec2((a1.x-a1.y)*30.,(a1.x+a1.y)*15.-a1.z)*.021;float l=length(d)+.001;d/=l;l=max(min(l,17.),s*1.2);vec2 n=vec2(-d.y,d.x);o=d*(v.x*l*.5-l*.5)+n*v.y*max(s,cam.z*.9);c=a3.rgb*a3.w*pow(1.-t,1.4)*mix(vec3(1.),vec3(1.,.55,.3),t);}
 else if(k==4){float f=.65+.35*sin(a0.w*21.+a2.z*50.);o=v*max(s*1.6,cam.z*1.4);c=a3.rgb*a3.w*(1.-t)*f;}
 else if(k==6){o=v*s*vec2(1.,.92);c=a3.rgb*a3.w*pow(1.-t,2.2);}
 else{o=v*s*vec2(1.,.62);c=a3.rgb*a3.w*(1.-t)*smoothstep(0.,.12,t);}
 c*=see;gl_Position=vec4((at+o-cam.xy)*cam.w*res.zw*2.-1.,0.,1.);}`;
 const SPARK_F=`uniform sampler2D tG1;in vec2 v;flat in vec3 c;flat in float kind;flat in float deep;out vec4 o;
void main(){float z=texelFetch(tG1,ivec2(gl_FragCoord.xy),0).r*255.;vec2 iso=gl_FragCoord.xy*cam.z+cam.xy;float k=smoothstep(-6.,3.,deep-(1.3333*(iso.y+z)+.75*z));if(k<=0.)discard;float r=dot(v,v),a;
 if(kind<3.5)a=(1.-v.y*v.y)*smoothstep(-1.,.7,v.x)*step(abs(v.x),1.);else if(kind<4.5)a=max(0.,1.-r);else if(kind<6.5){a=exp(-r*5.2)-.0055;a+=exp(-abs(v.y)*26.)*exp(-abs(v.x)*4.)*.5+exp(-abs(v.x)*34.)*exp(-abs(v.y)*6.)*.25;a*=smoothstep(1.,.55,r);}else a=exp(-r*3.6)-.027;
 o=vec4(c*max(a,0.)*k,0.);}`;
 // Floating ash and dust: no memory at all, every mote is a function of time, brighter inside a shaft of light.
 const MOTE_V=CLOUD+`flat out vec3 c;out vec2 v;uniform vec4 uAsh;void main(){vec4 h=hash4(vec2(float(gl_InstanceID),17.));float depth=.55+h.w*.9;vec2 area=res.xy*cam.z+80.,p=vec2(h.x,h.y)*area*3.+wind.xy*vec2(30.,30.)*depth*1.7+vec2(sin(map.w*.7+h.z*40.),cos(map.w*.5+h.w*40.))*7.;p.y-=map.w*uAsh.w*depth;p=mod(p-cam.xy*depth,area)-40.;
 v=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float s=max((.45+h.z*.75),cam.z*.7);vec2 at=cam.xy+p;c=uAsh.rgb*(.25+1.1*cloud(cell(at)+vec2(1.)))*(.35+.65*h.z)*smoothstep(0.,40.,min(p.x+40.,area.x-p.x-40.));gl_Position=vec4((p+v*s)*cam.w*res.zw*2.-1.,0.,1.);}`;
 const MOTE_F='flat in vec3 c;in vec2 v;out vec4 o;void main(){o=vec4(c*max(0.,1.-dot(v,v)),0.);}';
 function build(){
  gl=Gpu.gl;P={move:Gpu.program(MOVE,NONE,['b0','b1']),puff:Gpu.program(PUFF_V,PUFF_F),spark:Gpu.program(SPARK_V,SPARK_F),mote:Gpu.program(MOTE_V,MOTE_F)};
  moving=[0,1].map(()=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,MAX*32,gl.DYNAMIC_COPY);return b});fixed=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,fixed);gl.bufferData(gl.ARRAY_BUFFER,MAX*32,gl.DYNAMIC_DRAW);
  const vao=(b,step)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);for(const [buf,at]of [[b,0],[fixed,2]]){gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let i=0;i<2;i++){gl.enableVertexAttribArray(at+i);gl.vertexAttribPointer(at+i,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(at+i,step)}}return v};
  sim=moving.map(b=>vao(b,0));look=moving.map(b=>vao(b,1));gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);sim.feedback=gl.createTransformFeedback();Geometry.build()
 }
 function reset(){head=high=staged=0;endAt=0;seen=new WeakSet();trail=new WeakMap()}
 // ---- Emission --------------------------------------------------------------
 // Place in map cells, height in pixels above sea level. Older particles give way to newer ones.
 function put(kind,x,y,z,vx,vy,vz,life,s0,s1,color,power,delay=0){
  if(staged>=2048||budget<=0)return;budget--;if(kind===KIND.flash&&Access.calm){power=Math.min(1.2,power*.3);s0*=.7;s1*=.7}const i=staged++*8;stageA[i]=x;stageA[i+1]=y;stageA[i+2]=z;stageA[i+3]=-delay;stageA[i+4]=vx;stageA[i+5]=vy;stageA[i+6]=vz;stageA[i+7]=life;
  stageB[i]=s0;stageB[i+1]=s1;stageB[i+2]=rand();stageB[i+3]=kind;stageB[i+4]=color[0];stageB[i+5]=color[1];stageB[i+6]=color[2];stageB[i+7]=power;endAt=Math.max(endAt,now+delay+life)
 }
 function flush(){
  if(!staged)return;let done=0;while(done<staged){const n=Math.min(staged-done,cap-head);for(const [b,src]of [[moving[front],stageA],[fixed,stageB]]){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferSubData(gl.ARRAY_BUFFER,head*32,src.subarray(done*8,(done+n)*8))}done+=n;head+=n;high=Math.max(high,head);if(head>=cap)head=0}staged=0
 }
 const many=n=>{n*=share;const k=Math.floor(n);return k+(rand()<n-k?1:0)};
 const COL={fire:[1,.33,.055],blue:[.10,.86,1],red:[1,.20,.05],coal:[.040,.037,.035],soot:[.075,.068,.062],steam:[.62,.64,.66],spark:[1,.62,.22],white:[1,.86,.62],cyan:[.35,1,1]};
 const SOIL={foundry:[.40,.31,.205],badlands:[.52,.315,.175],floodplain:[.255,.225,.155],dust:[.45,.345,.215],ash:[.33,.31,.285]};let soil=SOIL.dust,wet=false;
 // A blast in one breath: flash, fireball, soot that keeps climbing, thrown soil, sparks.
 function blast(e){
  const m=e.size||1,x=e.x,y=e.y,g=H(x,y),z=g+(e.height||0)+3,blue=e.blue,tiny=e.tiny,big=e.big||e.loss,c=blue?COL.blue:COL.fire,hot=e.hot||e.kind==='explosion';
  put(KIND.flash,x,y,z,0,0,0,tiny?.10:.17+m*.05,(tiny?15:42)*m,(tiny?9:58)*m,blue?[.35,.95,1]:[1,.60,.24],tiny?1.6:4.2);
  if(tiny){if(fine<1&&rand()>fine+.15)return;for(let i=few(e.steel?6:2);i--;)spark(x,y,z,1.5,60,.2,blue);for(let i=few(e.steel?1:3);i--;)put(KIND.dust,x,y,g+2,(rand()-.5)*.7,(rand()-.5)*.7,16+rand()*20,.5+rand()*.4,2.5,7+rand()*4,e.steel?COL.steam:soil,.5);return}
  if(hot){
   for(let i=many((e.loss?20:big?14:9)*(.6+m*.4));i--;){const a=rand()*TAU,r=Math.sqrt(rand())*.30*m,v=(.5+rand()*1.5)*m;put(KIND.fire,x+Math.cos(a)*r,y+Math.sin(a)*r,z+rand()*8*m,Math.cos(a)*v,Math.sin(a)*v,(18+rand()*56)*m,(.42+rand()*.5)*(e.loss?1.35:1),(5+rand()*5)*m,(15+rand()*13)*m,c,.95+rand()*.25,rand()*.07)}
   for(let i=many((e.loss?13:big?8:4)*m);i--;){const a=rand()*TAU,v=.25+rand()*.8;put(KIND.smoke,x+Math.cos(a)*.18*m,y+Math.sin(a)*.18*m,z+6*m+rand()*12*m,Math.cos(a)*v,Math.sin(a)*v,30+rand()*46*m,(1.5+rand()*1.6)*(e.loss?1.6:1),(6+rand()*6)*m,(21+rand()*18)*m,blue?COL.soot:COL.coal,.86,.10+rand()*.22)}
  }else for(let i=many(4*m);i--;)put(KIND.smoke,x,y,z,(rand()-.5)*.8,(rand()-.5)*.8,24+rand()*26,.8+rand()*.7,4*m,15*m,COL.soot,.6,rand()*.08);
  if(!e.air){
   const paved=e.soil==='paved',col=e.soil==='wet'?COL.steam:paved?[.33,.32,.30]:soil,n=many((big?22:12)*m*(paved?.6:1));
   // A skirt that runs along the ground and a crown that goes up.
   for(let i=0;i<n;i++){const a=TAU*(i+rand())/n,v=(2.0+rand()*2.4)*(.55+m*.55);put(KIND.dust,x+Math.cos(a)*.12,y+Math.sin(a)*.12,g+2,Math.cos(a)*v,Math.sin(a)*v,8+rand()*22,.8+rand()*.9,(4+rand()*4)*m,(15+rand()*12)*m,col,.62)}
   for(let i=many((big?9:5)*m);i--;){const a=rand()*TAU,v=rand()*.7;put(KIND.dust,x,y,g+3,Math.cos(a)*v,Math.sin(a)*v,(60+rand()*95)*(.6+m*.4),.8+rand()*.8,(3+rand()*3)*m,(9+rand()*10)*m,col.map(q=>q*.72),.8)}
  }
  for(let i=many((e.loss?46:big?30:16)*m*(e.steel?1.25:.8));i--;)spark(x,y,z,3.4*(.6+m*.5),120*(.6+m*.4),.45+rand()*.7,blue);
  if(hot)for(let i=many((e.loss?20:7)*m);i--;)put(KIND.ember,x+(rand()-.5)*.6*m,y+(rand()-.5)*.6*m,z+rand()*10,(rand()-.5)*3,(rand()-.5)*3,30+rand()*70,1.1+rand()*2.1,.55+rand()*.5,.3,blue?COL.cyan:[1,.42,.10],3.5+rand()*4,rand()*.2)
 }
 function spark(x,y,z,v,up,life,blue,a=rand()*TAU,wide=TAU){const b=a+(rand()-.5)*wide,s=v*(.25+rand()*.9);put(KIND.spark,x,y,z,Math.cos(b)*s,Math.sin(b)*s,up*(rand()*1.1-.1),life*(.6+rand()*.7),.5+rand()*.45,.25,blue?COL.cyan:rand()<.3?COL.white:COL.spark,5+rand()*9)}
 function muzzle(e){
  const style=ScorchPacks.get(e.weapon),m=style.radius,glow=style.glow,g=H(e.x,e.y),z=g+e.height,army=e.army,blue=army==='spectre',a=e.angle,X=Math.cos(a),Y=Math.sin(a)/.6,dx=(X/30+Y/15)*.5*14,dy=(Y/15-X/30)*.5*14,l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l,c=blue?COL.blue:army==='legion'?COL.red:COL.fire;
  // e.angle is a screen angle; ux, uy is the same direction on the map.
  put(KIND.flash,e.x+ux*.12,e.y+uy*.12,z,0,0,0,.09+m*.03,17*m,26*m,blue?[.35,.95,1]:[1,.58,.22],3.4+glow*2.4);
  for(let i=many(3+m*4);i--;){const v=3+rand()*7*m;put(KIND.fire,e.x+ux*.05*i,e.y+uy*.05*i,z,ux*v+(rand()-.5)*1.1,uy*v+(rand()-.5)*1.1,(rand()-.4)*16,.10+rand()*.13,2.2*m,(5+rand()*5)*m,c,1.05)}
  if(m>.7)for(let i=few(m*4);i--;){const v=1.2+rand()*3.2;put(KIND.smoke,e.x+ux*.2,e.y+uy*.2,z,ux*v+(rand()-.5)*.6,uy*v+(rand()-.5)*.6,6+rand()*12,.7+rand()*1.1*m,3*m,(9+rand()*9)*m,[.30,.285,.265],.42,.03)}
  for(let i=few(1+m*4);i--;)spark(e.x+ux*.1,e.y+uy*.1,z,5*m,42,.16+rand()*.2,blue,Math.atan2(uy,ux),.7)
 }
 // Returns true when the GPU has taken the effect over and the canvas may skip its version.
 function effect(e,age){
  if(!on)return false;const first=!seen.has(e);if(first)seen.add(e);const k=e.kind;
  if(k==='burst'||k==='explosion'){if(first&&age<.4)blast(e);return true}
  if(k==='muzzle'){if(first&&age<.14)muzzle(e);return true}
  if(k==='strike'){if(first&&age<.6)strike(e);return true}
  if(k==='soot'){if(first){const s=e.size||1,d=Math.max(0,(e.delay||0)-age),z=H(e.x,e.y)+7*s;for(let i=many(1.6);i--;)put(KIND.smoke,e.x+(rand()-.5)*.12,e.y+(rand()-.5)*.12,z,(rand()-.5)*.3,(rand()-.5)*.3,(e.rise||38)*.8,Math.max(.6,(e.life-d)*(.7+rand()*.4)),(4+rand()*3)*s,(17+rand()*10)*s,e.dark?COL.coal:COL.soot,.62+.25*(e.dark||0),d+rand()*.15)}return true}
  if(k==='dust'||k==='groundpuff'||k==='blastdust'){if(first&&age<.3){const big=k==='blastdust',g=H(e.x,e.y)+2,a=e.angle||0,d=e.back?-1:1,n=few(big?(e.big?15:9):k==='dust'?2:6);for(let i=0;i<n;i++){const b=big?a+(i%2?1:-1)*(1.2+rand()*.7):a+(rand()-.5)*1.4,v=(big?1.4+rand()*2.2:.5+rand()*.9)*d;put(KIND.dust,e.x+Math.cos(b)*.3*d,e.y+Math.sin(b)*.3*d,g,Math.cos(b)*v,Math.sin(b)*v,7+rand()*14,.7+rand()*.8,4,(big?17:12)+rand()*7,e.wet?COL.steam:soil,(e.amount??.5)*(big?1:.9))}}return true}
  if(k==='dustwave'||k==='shockwave'){if(first&&age<.4){const s=e.size||1,g=H(e.x,e.y)+3,n=many(26*s);for(let i=0;i<n;i++){const a=TAU*(i+rand())/n,v=(3.2+rand()*2.6)*(.6+s*.4);put(KIND.dust,e.x+Math.cos(a)*.7*s,e.y+Math.sin(a)*.7*s,g,Math.cos(a)*v,Math.sin(a)*v,8+rand()*26,1.3+rand()*1.3,9*s,(24+rand()*18)*Math.sqrt(s),soil,.62)}}return true}
  if(k==='settle'||k==='pall'){if(e.life>.4){e.flow=(e.flow||0)+dt*(k==='pall'?1.6:3.4)*share;while(e.flow>=1){e.flow--;const s=e.size||1,r=k==='pall'?.9:1.3;put(k==='pall'?KIND.smoke:KIND.dust,e.x+(rand()-.5)*r*s,e.y+(rand()-.5)*r*s,H(e.x,e.y)+(k==='pall'?14:4),0,0,k==='pall'?16:5,2.6+rand()*2,11*s,(30+rand()*18)*s,k==='pall'?COL.coal:soil,(k==='pall'?.34:.30)*Math.min(1,e.life/e.max*2))}}return true}
  if(k==='ember'){if(first&&age<.3)put(KIND.ember,e.x,e.y,H(e.x,e.y)+(e.lift||8),e.vx,e.vy,e.up||60,e.life*1.4,.75,.4,[1,.42,.10],7);return true}
  if(k==='metalspark'||k==='tinkspark'){if(first&&age<.15)for(let i=few(k==='tinkspark'?4:9);i--;)spark(e.x,e.y,H(e.x,e.y)+14,2.2,58,.3,false);return true}
  if(k==='spurt'){if(first)put(KIND.dust,e.x,e.y,H(e.x,e.y)+1,0,0,44,.5,1.6,5.5,soil,.7,e.delay||0);return true}
  return false
 }
 function strike(e){
  const g=H(e.x,e.y),foe=e.foe,c=foe?COL.fire:[.42,1,.36],x=e.x,y=e.y;put(KIND.flash,x,y,g+20,0,0,0,.6,260,320,foe?[1,.55,.25]:[.7,1,.6],16);put(KIND.glow,x,y,g+10,0,0,0,2.6,190,250,foe?[1,.3,.07]:[.4,1,.35],1.6);
  for(let i=many(110);i--;){const a=rand()*TAU,r=Math.sqrt(rand())*1.7,v=rand()*2.8;put(i%3?KIND.fire:KIND.smoke,x+Math.cos(a)*r,y+Math.sin(a)*r,g+8+rand()*30,Math.cos(a)*v,Math.sin(a)*v,60+rand()*130,(i%3?.9:2.6)+rand()*1.6,14+rand()*12,40+rand()*34,i%3?c:COL.coal,1,rand()*.4)}
  for(let n=many(90),i=0;i<n;i++){const a=TAU*(i+rand())/n,v=5+rand()*5;put(KIND.dust,x+Math.cos(a),y+Math.sin(a),g+4,Math.cos(a)*v,Math.sin(a)*v,14+rand()*40,1.8+rand()*1.6,16,46+rand()*28,soil,.75,rand()*.12)}
  for(let i=many(160);i--;)spark(x,y,g+16,8,260,.9+rand()*.9,!foe&&rand()<.5)
 }
 // ---- Things that go on -----------------------------------------------------
 const flow=(rate)=>many(rate*dt);
 // Projectile smoke is laid along the path flown since the last frame, so speed never opens gaps.
 function tracer(p,x,y,z,style){
  if(!on)return;const o=trail.get(p);trail.set(p,[x,y,z]);if(!o)return;const dx=x-o[0],dy=y-o[1],dz=z-o[2],l=Math.hypot(dx,dy,dz/30);if(l<.001||l>4)return;const rocket=p.type==='rocket',shell=p.type==='shell',blue=p.army==='spectre';
  if(rocket)for(let i=few(l*13);i--;){const k=rand();put(KIND.smoke,o[0]+dx*k,o[1]+dy*k,o[2]+dz*k,(rand()-.5)*.35,(rand()-.5)*.35,4,.7+rand()*.8,1.5,6.5+rand()*5,blue?[.26,.40,.42]:[.46,.44,.41],.62)}
  if(rocket)for(let i=many(l*9);i--;){const k=rand();put(KIND.fire,o[0]+dx*k,o[1]+dy*k,o[2]+dz*k,-dx*2,-dy*2,0,.10+rand()*.10,1.6,3.2,blue?COL.blue:COL.fire,1.1)}
  if(shell)for(let i=many(l*4);i--;){const k=rand();put(KIND.smoke,o[0]+dx*k,o[1]+dy*k,o[2]+dz*k,0,0,3,.45+rand()*.3,1.2,4.5,COL.soot,.35)}
  if(rocket&&rand()<dt*30)spark(x,y,z,1.2,10,.25,blue)
 }
 // Burning point: size in pixels, power 0..1.
 function flame(x,y,h,size,power=1,smoke=1){
  if(!on||!dt)return;const z=H(x,y)+h,r=size/42;
  for(let i=flow(15*power);i--;)put(KIND.fire,x+(rand()-.5)*r,y+(rand()-.5)*r,z,(rand()-.5)*.25,(rand()-.5)*.25,size*(1.1+rand()*1.2),.36+rand()*.34,size*.26,size*(.42+rand()*.26),COL.fire,.86+power*.2);
  for(let i=flow(5.5*power*smoke);i--;)put(KIND.smoke,x+(rand()-.5)*r,y+(rand()-.5)*r,z+size*.8,(rand()-.5)*.2,(rand()-.5)*.2,30+rand()*22,1.8+rand()*1.7,size*.34,size*(1.0+rand()*.7),COL.coal,.74);
  for(let i=flow(4*power);i--;)put(KIND.ember,x+(rand()-.5)*r,y+(rand()-.5)*r,z+size*.4,(rand()-.5)*.8,(rand()-.5)*.8,40+rand()*40,.9+rand()*1.2,.6,.3,[1,.42,.10],4+rand()*4);
  if(rand()<dt*2.4)put(KIND.glow,x,y,z+size*.3,0,0,0,.8,size*2.4,size*2.8,COL.fire,.34*power)
 }
 function column(x,y,h,color,size,rate,alpha=.7){if(!on||!dt)return;for(let i=flow(rate);i--;)put(KIND.smoke,x+(rand()-.5)*.14,y+(rand()-.5)*.14,H(x,y)+h,(rand()-.5)*.16,(rand()-.5)*.16,26+rand()*16,2+rand()*1.6,size*.45,size*(1.25+rand()*.6),color,alpha)}
 function shorts(x,y,h,blue){if(!on||!dt)return;put(KIND.flash,x,y,H(x,y)+h,0,0,0,.09,16,10,blue?[.6,.9,1]:[1,.7,.3],4);for(let i=many(12);i--;)spark(x,y,H(x,y)+h,1.7,46,.5,blue)}
 // Drawing code thinks in pixels around the subject it stands on: spot() names the subject, the rest follows.
 let sx=0,sy=0;const spot=(x,y)=>{sx=x;sy=y},burn=(x,y,size,power,smoke)=>flame(sx+x/60,sy-x/60,-y,size,power,smoke),vent=(x,y,color,size,rate,alpha)=>column(sx+x/60,sy-x/60,-y,color,size,rate,alpha),short=(x,y,blue)=>shorts(sx+x/60,sy-x/60,-y,blue);
 function roll(x,y,vx,vy,size,alpha,life,color){if(!on||fine<1&&rand()>fine)return;put(KIND.dust,x,y,H(x,y)+2,vx*1.5,vy*1.5,6+rand()*7,life*(.9+rand()*.7),size*.36,size*(.95+rand()*.5),color||soil,Math.min(.62,alpha*.62))}
 function fume(x,y,h,size,alpha,life,color,ember){if(!on||fine<1&&rand()>fine)return;put(KIND.smoke,x,y,H(x,y)+h,(rand()-.5)*.2,(rand()-.5)*.2,20+rand()*14,life*(.8+rand()*.5),size*.4,size*(1.25+rand()*.6),color,Math.min(.7,alpha));if(ember)for(let i=many(3);i--;)spark(x,y,H(x,y)+h,.9,60,.35,false)}
 // ---- Frame -----------------------------------------------------------------
 // A crowded view keeps its blasts and loses the small change: tread dust, muzzle smoke, ricochets.
 let fine=1;const few=n=>many(n*fine);
 function begin(o,q){
  on=true;dt=o.paused?0:Math.min(.05,o.dt||0);now+=dt;budget=o.reduced?0:900;share=q.swarm>12000?1:q.swarm>5000?.6:.34;const crowd=sat(((o.crowd||0)-70)/60);fine=1-.62*crowd;share*=1-.30*crowd;if(o.crowd>80)budget=Math.round(budget*(1-.35*crowd));if(cap!==q.swarm){cap=Math.min(MAX,q.swarm);head=high=0}
  soil=SOIL[o.air]||SOIL.dust;if(now>endAt&&!staged){head=high=0}
 }
 function frame(T,G,o,step,q,B){
  flush();
  if(high&&dt>0){
   gl.useProgram(P.move.p);Gpu.bind(P.move,{tHeight:T.height,tNoise:G.tNoise},{uDt:dt,uWind:o.wind?[o.wind.x,o.wind.y]:[.34,-.14]});gl.bindVertexArray(sim[front]);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,sim.feedback);gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,moving[1-front]);
   gl.enable(gl.RASTERIZER_DISCARD);gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,high);gl.endTransformFeedback();gl.disable(gl.RASTERIZER_DISCARD);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);front=1-front
  }
  if(high){
   Gpu.pass(P.puff,T.mist,{...G},{uK:q.mist});gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);B.over();gl.bindVertexArray(look[front]);
   // Two spans keep the order of birth when the ring has wrapped: old smoke first, fresh fire on top.
   const spans=high>=cap&&head?[[head,cap-head],[0,head]]:[[0,high]];for(const [a,n]of spans){point(a);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n)}point(0);
   Gpu.pass(B.copy,T.scene,{t:T.mist.tex},{k:1});Gpu.full()
  }
  B.add();if(high){Gpu.pass(P.spark,T.scene,G,{});gl.bindVertexArray(look[front]);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,high)}
  if(!o.reduced){const n=q.swarm>12000?170:q.swarm>5000?90:40,ash=o.air==='furnace'||o.air==='amber';Gpu.pass(P.mote,T.scene,{tNoise:G.tNoise},{uAsh:ash?[1.6,.55,.16,16]:[.30,.28,.22,3]});gl.bindVertexArray(null);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,Math.round(n*(o.storm?1.8:1)))}
  B.solid();gl.bindVertexArray(null)
 }
 function point(first){gl.bindVertexArray(look[front]);for(const [buf,at]of [[moving[front],0],[fixed,2]]){gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let i=0;i<2;i++)gl.vertexAttribPointer(at+i,4,gl.FLOAT,false,32,first*32+i*16)}}
 return {build,reset,begin,frame,effect,tracer,flame,column,shorts,spot,burn,vent,short,roll,fume,spark:(...a)=>on&&spark(...a),put:(k,...a)=>on&&put(KIND[k],...a),stop(){on=false},get live(){return on},get dt(){return dt},get count(){return high},get fine(){return fine},COL}
})();
