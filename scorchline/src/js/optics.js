/* SCORCHLINE / Optics 2. The canvas paints the world; this stage lights it.
   1 surface buffer   normals, roughness and metal of the ground and of every sprite, plus height above the map
   2 sun and lamps    GGX highlights, relief from real normals, moving cloud shade
   3 air              shafts of sunlight and glow of fires in the haze, marched through the height field
   4 particles        Swarm (swarm.js), blades of grass and rubble (geometry.js)
   5 picture          HDR bloom, filmic shoulder, colour table per theatre, pressure rings
   Needs WebGL2 on a real GPU. Without it, on low quality, or on a slow machine the plain canvas stays as it is. */
window.Optics=(()=>{
 'use strict';
 const KEY='scorchline-optics-v1',PICTURE='scorchline-picture-v1',{CLOUD,BEAM,LIGHTS,RINGS}=Gpu,sat=(v,a=0,b=1)=>v<a?a:v>b?b:v;
 let on=true;try{on=localStorage.getItem(KEY)!=='off'}catch{}
 // The level this machine held last time: the next launch starts there instead of stuttering down to it again.
 const STAGE='scorchline-stage-v1',hold=n=>{held=n;try{localStorage.setItem(STAGE,String(n))}catch{}};
 const picture={bloom:100,shafts:100,look:'theatre',light:0,contrast:0,colour:0};
 try{const p=JSON.parse(localStorage.getItem(PICTURE)||'{}');for(const k in picture)if(typeof p[k]===typeof picture[k])picture[k]=p[k]}catch{}
 //            volume divisor, march steps, bloom levels, lights, grass, particles, sharpen, supersample of particles
 const TIERS=[null,{air:5,steps:7,bloom:4,lights:8,grass:0,swarm:3000,mist:3,crisp:0,rim:.85},{air:4,steps:9,bloom:5,lights:12,grass:9000,swarm:7000,mist:2,crisp:1,rim:1},{air:3,steps:12,bloom:6,lights:LIGHTS,grass:26000,swarm:16000,mist:2,crisp:1,rim:1}];
 let gl=null,force=false,live=false,built=false,broken='',tier=3,cap=3,slow=0,rest=0,trips=0,calm=0,held=3,shocks=[],P=null,T={},size='',glass=null,marks=null,pen=null,world=null,F=null,stats={ms:0,sprites:0,tier:0};

 // ---- Programs --------------------------------------------------------------
 const GROUND=`
uniform sampler2D tHeight,tSplatA,tSplatB,tStatic,tDent,tNoise;uniform sampler2DArray tMat;uniform vec4 uLay;uniform vec2 uFlat;uniform float uWater;
layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;
float H(vec2 m){return textureLod(tHeight,(m+.5)/map.x,0.).r;}
void main(){
 vec2 iso=gl_FragCoord.xy*cam.z+cam.xy,m;float z=0.;
 for(int i=0;i<6;i++){m=cell(iso+vec2(0.,z));z=H(m);}m=cell(iso+vec2(0.,z));
 if(min(m.x,m.y)<-.7||max(m.x,m.y)>map.x-.3){g0=vec4(.5,.9,.42,1.);g1=vec4(0.);return;}
 vec2 fp=vec2(iso.x,iso.y+z)+map.yz;vec4 A=texture(tSplatA,(fp+vec2(4.,2.))/uLay.xy),B=texture(tSplatB,(fp+vec2(4.,2.))/uLay.xy);
 float grass=A.r*2.-.5,gravel=A.g*2.-.5,rock=A.b*2.-.5,road=A.a*3.-1.,wet=B.g*1.5-.25,pad=B.b*3.-1.;
 vec2 uv=(m+.5)*32./uLay.z,us=fp/uLay.z;vec4 s=texture(tMat,vec3(us,0.),.5),v=texture(tMat,vec3(us,1.),.5),g=texture(tMat,vec3(us,2.),.5),c=texture(tMat,vec3(uv,3.),.9);
 float hs=(s.z-.5)*5.,hv=(v.z-.5)*5.,hc=(c.z-.5)*5.;vec2 d=(s.xy-.5)*.35;float ao=mix(1.,s.w,.35),ro=.92,blade=0.,a;
 a=clamp((gravel+(hv-hs)*.10-.5)*3.2+.5,0.,1.);d=mix(d,(v.xy-.5)*.45,a);ao=mix(ao,mix(1.,v.w,.4),a);ro=mix(ro,.80,a);
 a=clamp((grass+((g.z-.5)*5.-hs*.5)*.11-.5)*4.2+.5,0.,1.);d=mix(d,(g.xy-.5)*.22,a);ao=mix(ao,mix(1.,g.w,.25),a);ro=mix(ro,.95,a);blade=a;
 a=clamp((rock+hv*.12-.5)*2.6+.5,0.,1.);if(a>0.){vec4 r=texture(tMat,vec3(us+vec2(.6,.41),1.));d=mix(d,(r.xy-.5)*.9,a);ao=mix(ao,r.w,a);ro=mix(ro,.66,a);blade*=1.-a;}
 a=clamp((B.r-.3)*1.6,0.,.75);d*=1.-a*.6;blade*=1.-a;
 float fine=clamp((cam.w-1.)*.9,0.,1.);if(fine>0.){vec4 f=texture(tMat,vec3(uv*3.63+.31,1.));d+=(f.xy-.5)*.34*fine*(1.-blade);}
 a=clamp((pad+hc*.05)*7.+.5,0.,1.);if(a>0.){vec2 j=fract((m+.5)*.5),e=min(j,1.-j);vec2 dir=sign(j-.5);vec2 lip=smoothstep(.034,.008,e)*dir;d=mix(d,(c.xy-.5)*.55+lip*.45,a);ao=mix(ao,mix(c.w,.55,max(lip.x*dir.x,lip.y*dir.y)),a);ro=mix(ro,.58,a);blade*=1.-a;}
 a=clamp((road+hc*.03+(gravel-.5)*.13-.03)*13.+.5,0.,1.);if(a>0.){float u=abs(abs(road-.62)-.24);d=mix(d,(c.xy-.5)*.34+vec2(textureLod(tNoise,m/7.,0.).r-textureLod(tNoise,m/7.+.02,0.).r)*.5,a);ao=mix(ao,mix(1.,c.w,.35),a);ro=mix(ro,mix(.36,.56,clamp(u*6.,0.,1.)),a);blade*=1.-a;}
 vec4 dent=texture(tDent,(m+.5)/map.x);vec2 pit=(dent.xy-.50196)*3.4;blade*=1.-dent.z;ao*=1.-dent.w*.45;
 float water=0.;if(wet>.05){float k=uWater*smoothstep(.40,.60,wet);vec2 q=m*.21,w=vec2(map.w*.021,-map.w*.013);
  vec2 n1=vec2(textureLod(tNoise,q+w,0.).r-textureLod(tNoise,q+w+vec2(.012,0.),0.).r,textureLod(tNoise,q+w,0.).r-textureLod(tNoise,q+w+vec2(0.,.012),0.).r);
  vec2 n2=vec2(textureLod(tNoise,q*2.7-w.yx*2.1,0.).r-textureLod(tNoise,q*2.7-w.yx*2.1+vec2(.02,0.),0.).r,textureLod(tNoise,q*2.7-w.yx*2.1,0.).r-textureLod(tNoise,q*2.7-w.yx*2.1+vec2(0.,.02),0.).r);
  d=mix(d,(n1*3.2+n2*1.5),k);ro=mix(ro,.10,k);ao=mix(ao,1.,k);blade*=1.-k;water=k;
  float damp=uWater*smoothstep(.02,.36,wet)*(1.-k);ro=mix(ro,.34,damp);}
 ro=mix(ro,ro*.42,sky.w*.8);
 vec2 dh=vec2(H(m+vec2(.7,0.))-H(m-vec2(.7,0.)),H(m+vec2(0.,.7))-H(m-vec2(0.,.7)))/47.5;
 vec3 n=vec3(-dh-d*1.45-pit,1.);float r=(n.x-n.y)*.7071,t=(n.x+n.y)*.7071;vec3 N=normalize(vec3(r,.8*n.z-.6*t,.6*n.z+.8*t));N.z=max(N.z,.02);
 float code=ro*.45;vec4 st=texture(tStatic,fp/uFlat);if(st.a>.5){N.xy=(st.xy/st.a)*2.-1.;code=st.z/st.a;ao=mix(ao,1.,.7);blade=0.;water=0.;}
 g0=vec4(N.xy*.5+.5,code,ao);g1=vec4(z/255.,0.,blade,water);}`;
 const SPRITE_V=`
layout(location=0) in vec4 aM;layout(location=1) in vec2 aO;layout(location=2) in vec4 aUV;layout(location=3) in vec4 aF;out vec2 v;flat out vec4 f;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);v=aUV.xy+aUV.zw*q;f=aF;vec2 p=aO+aM.xy*q.x+aM.zw*q.y;gl_Position=vec4(p*res.zw*2.-1.,0.,1.);}`;
 const SPRITE_F=`
uniform sampler2D tRelief;in vec2 v;flat in vec4 f;layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;
void main(){vec4 s=texture(tRelief,v);if(s.a<f.w)discard;float up=(f.x-gl_FragCoord.y)*cam.z,z=f.y+3.+max(up,0.)*f.z;g0=vec4(s.xy,s.z,1.);g1=vec4(clamp(z/255.,0.,1.),1.,clamp((f.w-.5)*100.,0.,1.),0.);}`;
 // Grey planes of a relief sheet become one filtered texture.
 const UNPACK=`uniform sampler2D t;out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(t,0)/2;o=vec4(texelFetch(t,p,0).r,texelFetch(t,p+ivec2(s.x,0),0).r,texelFetch(t,p+ivec2(0,s.y),0).r,texelFetch(t,p+s,0).r);}`;
 // Painted sprites have no model behind them: relief comes from their own light and outline.
 const DERIVE=`uniform sampler2D t;uniform vec4 uGloss;out vec4 o;
float h(vec2 p){vec4 c=textureLod(t,p,1.),b=textureLod(t,p,3.),a=textureLod(t,p,4.);return lum(c.rgb)*.55+lum(b.rgb)*.7+a.a*1.5+b.a*.5;}
void main(){vec2 s=1./vec2(textureSize(t,0)),p=gl_FragCoord.xy*s;vec4 c=textureLod(t,p,0.);if(c.a<.35){o=vec4(.5,.8,.3,0.);return;}
 vec2 e=s*1.5;vec2 g=vec2(h(p+vec2(e.x,0.))-h(p-vec2(e.x,0.)),h(p+vec2(0.,e.y))-h(p-vec2(0.,e.y)));vec3 n=normalize(vec3(-g.x*2.6,.42+g.y*2.6,.9));
 float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b));float lamp=uGloss.w*smoothstep(.80,.95,hi/c.a)*smoothstep(.34,.55,(hi-lo)/c.a);
 o=vec4(n.xy*.5+.5,mix(uGloss.x+uGloss.y*(lum(c.rgb)-.35),1.,lamp),smoothstep(.45,.62,c.a));}`;
 const SURFACE=`
struct Mat{vec3 n;float rough,metal,lamp;};
Mat read(vec4 a,float water){Mat m;m.n=vec3(a.xy*2.-1.,0.);m.n.z=sqrt(max(.0004,1.-dot(m.n.xy,m.n.xy)));m.n=normalize(m.n);m.lamp=smoothstep(.93,.98,a.z);m.metal=smoothstep(.46,.50,a.z)*(1.-water);m.rough=clamp(a.z<.475?a.z/.45:(.9-a.z)/.4,.09,1.);return m;}
float ggx(vec3 n,vec3 l,float rough){vec3 h=normalize(l+vec3(0.,0.,1.));float a=rough*rough,a2=a*a,nh=max(dot(n,h),0.),lh=max(dot(l,h),.1),d=nh*nh*(a2-1.)+1.00001;return min(a2/(d*d*max(.1,lh*lh)*(rough*4.+2.)),24.);}
`;
 const RESOLVE=SURFACE+CLOUD+`
uniform sampler2D tFrame,tG0,tG1,tSee;uniform float uSpec;out vec4 o;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec3 src=texelFetch(tFrame,p,0).rgb;vec4 a=texelFetch(tG0,p,0),b=texelFetch(tG1,p,0);Mat s=read(a,b.a);vec3 c=lin(src);
 vec2 iso=gl_FragCoord.xy*cam.z+cam.xy;float z=b.r*255.;vec2 m=cell(iso+vec2(0.,z));float lit=cloud(m),ground=1.-b.g,nl=dot(s.n,sun.xyz);
 // The canvas already carries flat sunlight. Only what the normals add or take away is applied here.
 float relief=(.34+.66*max(nl,0.)/.69)*mix(.74,1.,a.w)*1.0;c*=mix(1.,clamp(relief,.12,1.9),ground*.92);
 vec3 light=mix(sky.rgb,sunCol.rgb,lit);c*=light;
 float bright=smoothstep(.010,.16,lum(c));vec3 f0=mix(vec3(.04),min(c*1.5+.05,vec3(1.)),s.metal);
 // Broad water would turn a mirror highlight into white grit: there the glint is wide and weak.
 float shine=ggx(s.n,sun.xyz,mix(s.rough,.34,b.a))*max(nl,0.)*(.25+.75*lit)*bright;c+=f0*sunCol.rgb*shine*uSpec*sun.w*mix(1.,.55,b.a);
 // Sky seen in polished plate and wet ground.
 float rim=pow(1.-clamp(s.n.z,0.,1.),3.)*(1.-s.rough);c+=sky.rgb*rim*(.05+.20*s.metal)*bright;
 if(b.a>0.){float fr=.05+.9*pow(1.-clamp(s.n.z,0.,1.),4.);vec3 r=reflect(vec3(0.,0.,-1.),s.n);float cl=textureLod(tNoise,m/27.+r.xy*.035+wind.xy*.4,0.).r;c=mix(c,c*.9+sky.rgb*(.012+.055*smoothstep(.30,.95,cl))+sunCol.rgb*.006,b.a);c+=sunCol.rgb*fr*.12*lit*b.a;}
 // Lamps, fire and muzzle light painted by the canvas leave the 0..1 range here.
 float hi=max(src.r,max(src.g,src.b)),lo=min(src.r,min(src.g,src.b));float hot=smoothstep(.80,1.,hi)*smoothstep(.22,.6,hi-lo);
 c*=1.+s.lamp*(2.6+3.*hot)+hot*1.6*(1.-s.lamp);
 float see=1.-texture(tSee,(m+.5)/map.x).r;o=vec4(c*smoothstep(.02,.10,see),0.);}`;
 const LAMP_V=`flat out int id;out vec2 at;void main(){id=gl_InstanceID;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec4 l=lightP[id];at=vec2(l.x,l.y-l.z)+q*l.w;gl_Position=vec4((at-cam.xy)*cam.w*res.zw*2.-1.,0.,1.);}`;
 const LAMP_F=SURFACE+`uniform sampler2D tFrame,tG0,tG1;flat in int id;in vec2 at;out vec4 o;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 l=lightP[id],b=texelFetch(tG1,p,0);float z=b.r*255.;vec3 at3=place(at,z),to=place(vec2(l.x,l.y-l.z),l.z)-at3;float d2=dot(to,to),R=l.w*l.w;if(d2>R)discard;
 Mat s=read(texelFetch(tG0,p,0),b.a);vec3 dir=to/sqrt(d2+1.),c=lin(texelFetch(tFrame,p,0).rgb);float w=1.-d2/R,fall=w*w/(1.+d2/(R*.045)),nl=dot(s.n,dir),wrap=max(nl*.82+.18,0.);
 vec3 base=c*1.5+.012,f0=mix(vec3(.04),min(c*2.2+.05,vec3(1.)),s.metal);o=vec4(lightC[id].rgb*fall*(base*wrap*(1.-.6*s.metal)+f0*ggx(s.n,dir,max(s.rough,.2))*max(nl,0.)),0.);}`;
 // Height below which a map point lies in the shade of a hill or a building, seen along the low sun.
 const SHADE=`uniform sampler2D tSolid;uniform vec3 uSun;out vec4 o;void main(){vec2 m=gl_FragCoord.xy*res.zw;float top=0.;for(int i=1;i<26;i++){float t=float(i)*.42;top=max(top,textureLod(tSolid,m+uSun.xy*t/map.x,0.).r-t*uSun.z);}o=vec4(top/255.,0.,0.,1.);}`;
 const AIR=CLOUD+BEAM+`
uniform sampler2D tHeight,tG1,tShade,tSee;uniform vec3 uSun;uniform vec2 uK;uniform int uSteps;out vec4 o;
void main(){vec2 P=gl_FragCoord.xy*uK;vec4 g=texelFetch(tG1,ivec2(min(P,res.xy-1.)),0);float z0=g.r*255.;vec2 iso=P*cam.z+cam.xy;
 float span=air.y*7.,dz=span/float(uSteps),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),T=1.,gap=.10+1.75*beam(iso);vec3 S=vec3(0.);
 for(int i=0;i<uSteps;i++){float z=z0+span-(float(i)+j)*dz;vec2 m=cell(iso+vec2(0.,z)),q=(m+.5)/map.x;float h=textureLod(tHeight,q,0.).r,up=max(z-h,0.);
  float n=textureLod(tNoise,m/13.-wind.xy*.21+z*.0016,0.).r*.7+textureLod(tNoise,m.yx/5.1+wind.xy*.33-z*.004,0.).r*.45;
  // Two layers: a patchy mist in the hollows, and a thin tall one that only shows where a beam crosses it.
  float low=air.x*exp(-up/(air.y*.7))*max(0.,n*2.2-.72)*(1.25-min(h,60.)/75.)*.17,thin=air.x*exp(-up/(air.y*4.))*.088;
  float sunny=mix(.25,1.,cloud(m+uSun.xy*up/uSun.z))*smoothstep(-9.,7.,z-textureLod(tShade,q,0.).r*255.);
  S+=T*dz*(sunCol.rgb*sunny*air.z*(low*.7+thin*gap)+sky.rgb*(low*.30+thin*.05));T*=exp(-dz*(low*.8+thin*.25));}
 // Fires and blasts light the haze around them.
 for(int i=0;i<${LIGHTS};i++){vec4 l=lightP[i];if(l.w<=0.)break;float d=length((iso-vec2(l.x,l.y-l.z))*vec2(1.,1.15)),r=l.w*.62;if(d>r)continue;float k=1.-d/r,n=textureLod(tNoise,iso/420.+wind.xy*.05,0.).r;S+=lightC[i].rgb*k*k*(.007+.022*air.x*30.)*(.5+n)*8./(8.+d*.35);}
 float see=1.-textureLod(tSee,(cell(iso+vec2(0.,z0))+.5)/map.x,0.).r;vec2 e=cell(iso+vec2(0.,z0));e=min(e,map.x-1.-e);see=smoothstep(.02,.55,see)*smoothstep(-3.,1.5,min(e.x,e.y));o=vec4(S*see,(1.-T)*see);}`;
 const BLUR=`uniform sampler2D t;uniform vec2 uD;out vec4 o;void main(){vec2 s=1./vec2(textureSize(t,0)),p=gl_FragCoord.xy*s;o=texture(t,p)*.34+(texture(t,p+uD*s*1.4)+texture(t,p-uD*s*1.4))*.24+(texture(t,p+uD*s*3.3)+texture(t,p-uD*s*3.3))*.09;}`;
 const COPY=`uniform sampler2D t;uniform float k;out vec4 o;void main(){o=texture(t,gl_FragCoord.xy*res.zw)*k;}`;
 const DOWN=`uniform sampler2D t;uniform float uFirst;out vec4 o;
vec3 f(vec2 p){vec3 c=min(texture(t,p).rgb,vec3(40.));if(uFirst>0.){float m=max(c.r,max(c.g,c.b));c*=smoothstep(.62,1.75,m)/(1.+m*.10);}return c;}
void main(){vec2 s=1./vec2(textureSize(t,0)),p=gl_FragCoord.xy*2.*s;vec3 a=f(p+s*vec2(-1.,-1.)),b=f(p+s*vec2(1.,-1.)),c=f(p+s*vec2(-1.,1.)),d=f(p+s),e=f(p);
 vec3 g=f(p+s*vec2(-2.,0.))+f(p+s*vec2(2.,0.))+f(p+s*vec2(0.,-2.))+f(p+s*vec2(0.,2.));o=vec4((a+b+c+d)*.155+e*.14+g*.06,1.);}`;
 const UP=`uniform sampler2D t;uniform float k;out vec4 o;void main(){vec2 s=1./vec2(textureSize(t,0)),p=gl_FragCoord.xy*.5*s;vec3 c=texture(t,p).rgb*4.;c+=(texture(t,p+vec2(s.x,0.)).rgb+texture(t,p-vec2(s.x,0.)).rgb+texture(t,p+vec2(0.,s.y)).rgb+texture(t,p-vec2(0.,s.y)).rgb)*2.;c+=texture(t,p+s).rgb+texture(t,p-s).rgb+texture(t,p+vec2(s.x,-s.y)).rgb+texture(t,p+vec2(-s.x,s.y)).rgb;o=vec4(c*k/16.,1.);}`;
 const FINAL=`uniform sampler2D tScene,tBloom,tG1,tFrame;uniform sampler3D tLutA,tLutB;uniform float uMix,uBloom,uCrisp,uExp,uRim,uPan;out vec4 o;
// Blue means a unit on sprites and grass on bare ground.
float unit(ivec2 p){vec2 v=texelFetch(tG1,clamp(p,ivec2(0),ivec2(res.xy)-1),0).gb;return v.x>.5?v.y:0.;}
vec3 film(vec3 c){float m=max(c.r,max(c.g,c.b));if(m<.42)return c;float t=.42+.58*(1.-exp(-(m-.42)/.86));vec3 k=c*t/m;return mix(k,vec3(t),smoothstep(1.2,9.,m)*.82);}
vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(.0001)),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){vec2 P=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),iso=P*cam.z+cam.xy,off=vec2(0.);
 for(int i=0;i<${RINGS};i++){vec4 s=ring[i];if(s.w==0.)continue;vec2 d=(iso-s.xy)*vec2(1.,1.8);float l=length(d),w=s.z*.22+9.,k=1.-abs(l-s.z)/w;if(k>0.)off-=d/(l+.01)*k*k*s.w;}
 vec2 u=(P+off*cam.w)*res.zw;vec4 sc=texture(tScene,u);vec3 c=sc.rgb;vec4 me=texelFetch(tG1,ivec2(P),0);if(me.g<.5)me.b=0.;
 if(uCrisp>0.){float own=(.03+.09*me.g)*(1.-uPan*(1.-step(.2,me.b)));vec3 n=texture(tScene,u+vec2(0.,res.w)).rgb,s=texture(tScene,u-vec2(0.,res.w)).rgb,e=texture(tScene,u+vec2(res.z,0.)).rgb,w=texture(tScene,u-vec2(res.z,0.)).rgb;vec3 lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w)));c=clamp(c+(c*4.-n-s-e-w)*own,lo*.94,hi*1.05);}
 vec3 b=texture(tBloom,u).rgb;
 // Units first. Smoke and glare in front of a hull thin out and light its edge; in clear air the black outline of the model is enough. The ground around the edge is darker.
 if(uRim>0.){ivec2 q=ivec2(P);int r=cam.w>1.5?2:1;float a=unit(q+ivec2(r,0)),d=unit(q-ivec2(r,0)),e=unit(q+ivec2(0,r)),f=unit(q-ivec2(0,r)),near=max(max(a,d),max(e,f)),far=smoothstep(1.05,.5,wind.w),veil=smoothstep(.10,.70,sc.a);
  if(me.b>.2){vec3 own=lin(texelFetch(tFrame,q,0).rgb);float glare=max(0.,lum(c)-lum(own)*2.2-.30);c=mix(c,own*(1.05+.35*far),min(.62,(veil*.55+min(glare,1.)*.45)*uRim));b*=1.-.45*uRim;
   float rim=1.-step(.2,min(min(a,d),min(e,f)));vec3 tone=me.b>.75?vec3(1.,.50,.34):vec3(.62,1.,.86);c+=rim*uRim*(.06+.94*max(veil,.5*far))*(c*.35+mix(vec3(.035),tone*.22,max(veil,.35*far))+tone*.075*(1.-smoothstep(.01,.10,lum(own))));}
  else if(near>.2&&me.g<.5)c*=1.-uRim*(.22+.30*far+.22*veil);
  else if(uPan>0.&&me.g<.5){vec2 s=res.zw*1.3;vec3 m=(texture(tScene,u+vec2(s.x,s.y)).rgb+texture(tScene,u+vec2(-s.x,s.y)).rgb+texture(tScene,u+vec2(s.x,-s.y)).rgb+texture(tScene,u-s).rgb)*.25;c=mix(c,m,uPan*.8);}}
 c=c*uExp+b*uBloom;c=enc(film(c));
 vec3 q=clamp(c,0.,1.)*(31./32.)+.5/32.;c=mix(texture(tLutA,q).rgb,texture(tLutB,q).rgb,uMix);
 vec2 v=(gl_FragCoord.xy*res.zw-.5)*vec2(1.06,1.);c*=1.-.10*smoothstep(.16,.60,dot(v,v));
 c+=(hash(gl_FragCoord.xy+fract(map.w)*61.)-.5)*.013;o=vec4(c,1.);}`;
 // Height, normal and cavity of the four ground materials, taken from their own texture at three scales.
 const TILE_H=`uniform sampler2DArray t;uniform float uL;out vec4 o;void main(){vec2 p=gl_FragCoord.xy*res.zw;float a=0.;a+=(textureLod(t,vec3(p,uL),0.).r-textureLod(t,vec3(p,uL),2.).r)*1.1;a+=(textureLod(t,vec3(p,uL),2.).r-textureLod(t,vec3(p,uL),4.).r)*1.7;a+=(textureLod(t,vec3(p,uL),4.).r-textureLod(t,vec3(p,uL),6.).r)*1.4;o=vec4(a+.5,0.,0.,1.);}`;
 const TILE_N=`uniform sampler2D t;uniform sampler2DArray tLum;uniform float uL,uK;out vec4 o;float h(vec2 p){return texture(t,fract(p)).r;}
void main(){vec2 s=res.zw,p=gl_FragCoord.xy*s;vec2 g=vec2(h(p+vec2(s.x,0.))-h(p-vec2(s.x,0.)),h(p+vec2(0.,s.y))-h(p-vec2(0.,s.y)))*.7+vec2(h(p+vec2(s.x*3.,0.))-h(p-vec2(s.x*3.,0.)),h(p+vec2(0.,s.y*3.))-h(p-vec2(0.,s.y*3.)))*.5;
 float c=h(p),m=0.;for(int i=0;i<8;i++){float a=float(i)*.7854;m+=h(p+vec2(cos(a),sin(a))*s*5.);}float cav=clamp(1.-(m/8.-c)*2.6,.25,1.);
 o=vec4(clamp(g*uK+.5,0.,1.),textureLod(tLum,vec3(p,uL),0.).r,cav);}`;
 const DENT=`flat in vec4 f;in vec2 v;out vec4 o;void main(){float r=length(v),a=atan(v.y,v.x);r*=1.+.10*sin(a*3.+f.x)+.06*sin(a*7.+f.x*2.3);if(r>1.6)discard;
 // Bowl, thrown rim, skirt: slope along the radius.
 float s=r<.72?r*1.05:r<.95?mix(.76,0.,(r-.72)/.23):r<1.25?-.62*sin((r-.95)/.3*3.1416*.5+.0):-.62*(1.6-r)/.35*.6;vec2 d=(r>.001?v/length(v):vec2(0.))*s*f.y;o=vec4(d*.147+.50196,smoothstep(1.5,.9,r)*f.y,smoothstep(1.,.2,r)*f.y);}`;
 const DENT_V=`uniform vec4 uPit[64];flat out vec4 f;out vec2 v;void main(){vec4 p=uPit[gl_InstanceID];vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;v=q*1.6;f=vec4(p.w,min(1.,fract(p.w*100.)+.0),0.,0.);f.x=floor(p.w);f.y=fract(p.w)*1.02;gl_Position=vec4((p.xy+.5+v*p.z)/map.x*2.-1.,0.,1.);}`;

 function build(){
  const t0=performance.now();P={ground:Gpu.program(null,GROUND),sprite:Gpu.program(SPRITE_V,SPRITE_F),unpack:Gpu.program(null,UNPACK),derive:Gpu.program(null,DERIVE),resolve:Gpu.program(null,RESOLVE),lamp:Gpu.program(LAMP_V,LAMP_F),shade:Gpu.program(null,SHADE),air:Gpu.program(null,AIR),blur:Gpu.program(null,BLUR),copy:Gpu.program(null,COPY),down:Gpu.program(null,DOWN),up:Gpu.program(null,UP),final:Gpu.program(null,FINAL),dent:Gpu.program(DENT_V,DENT)};
  vao=gl.createVertexArray();vbo=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);[[4,0],[2,16],[4,24],[4,40]].forEach(([n,o],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,56,o);gl.vertexAttribDivisor(i,1)});gl.bindVertexArray(null);
  Swarm.build();stats.build=performance.now()-t0
 }

 // ---- Surfaces --------------------------------------------------------------
 // A sprite is recorded with the exact transform the canvas used, in the same back-to-front order.
 const STRIDE=14;let vao=null,vbo=null,room=0,rec=new Float32Array(STRIDE*512),count=0,batches=[],foot=0,base=0,lean=.62,who=0,ghost=false,ctx=null;
 const sheets=new Map(),drawn=new Map();let revision=0;
 function note(tex,m,x,y,w,h,u,v,du,dv,edge){
  if(count*STRIDE>=rec.length){const n=new Float32Array(rec.length*2);n.set(rec);rec=n}
  const last=batches[batches.length-1];if(last&&last.tex===tex)last.n++;else batches.push({tex,at:count,n:1});
  rec.set([m.a*w,m.b*w,m.c*h,m.d*h,m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f,u,v,du,dv,foot,base,lean,edge],count++*STRIDE)
 }
 // Called by the sprite bank for units: their relief sheets share the frame table of the colour sheets.
 function unit(c,name,sx,sy,sw,sh,dx,dy,dw,dh){
  if(c!==ctx)return;const s=sheets.get(name);if(!s){fetchRelief(name);return}if(!s.tex)return;
  note(s.tex,c.getTransform(),dx,dy,dw,dh,sx/s.w,sy/s.h,sw/s.w,sh/s.h,.5+who*.01)
 }
 // Any other picture: relief is derived on the GPU once and kept.
 function sprite(c,im,sx,sy,sw,sh,dx,dy,dw,dh,gloss='matt'){
  if(c===plot){statics.push([im,c.getTransform(),sx,sy,sw,sh,dx,dy,dw,dh,gloss]);return}
  if(c!==ctx||!live)return;const t=relief(im,gloss);if(t)note(t,c.getTransform(),dx,dy,dw,dh,sx/im.width,sy/im.height,sw/im.width,sh/im.height,.5)
 }
 // While the terrain is being painted its rocks and ruins are only listed; their surfaces are laid down once on the GPU.
 let plot=null,statics=[];const survey=c=>{plot=c;statics=[]};
 const GLOSS={matt:[.36,-.08,0,0],stone:[.31,-.10,0,0],plant:[.38,-.05,0,0],built:[.30,-.10,0,1],model:[.34,-.06,0,0],crystal:[.80,.10,0,0],scrap:[.60,.2,0,0]};let derived=0;
 function relief(im,gloss,all){
  let t=drawn.get(im);if(t){t.used=stats.frames;return t.tex}
  if(im.surface){t={tex:Gpu.texture({source:im.surface}),used:stats.frames};drawn.set(im,t);evict(t);return t.tex}
  if(derived>5&&!all||!im.width)return null;derived++;
  const src=Gpu.texture({source:im,mips:5});gl.generateMipmap(gl.TEXTURE_2D);const out=Gpu.target(im.width,im.height,[gl.RGBA8]);Gpu.pass(P.derive,out,{t:src},{uGloss:GLOSS[gloss]||GLOSS.matt});Gpu.full();gl.deleteTexture(src);gl.deleteFramebuffer(out.f);
  gl.bindTexture(gl.TEXTURE_2D,out.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,2);gl.generateMipmap(gl.TEXTURE_2D);
  t={tex:out.tex,used:stats.frames};drawn.set(im,t);evict(t);return t.tex
 }
 function evict(keep){if(drawn.size<=110)return;let old=null,k=null;for(const [i,x]of drawn)if(!old||x.used<old.used){old=x;k=i}if(old!==keep){gl.deleteTexture(old.tex);drawn.delete(k)}}
 async function fetchRelief(name){
  const s={tex:null,w:1,h:1};sheets.set(name,s);const path='assets/relief/'+name+'.webp';
  try{const im=new Image();im.src=window.__ashfrontAsset(path);await im.decode();let pic=im;try{pic=await createImageBitmap(im,{premultiplyAlpha:'none',colorSpaceConversion:'none'})}catch{}
   if(!gl||sheets.get(name)!==s)return;const src=Gpu.texture({source:pic,filter:gl.NEAREST}),out=Gpu.target(pic.width>>1,pic.height>>1,[gl.RGBA8]);Gpu.pass(P.unpack,out,{t:src},{});Gpu.full();gl.deleteTexture(src);gl.deleteFramebuffer(out.f);pic.close?.();
   gl.bindTexture(gl.TEXTURE_2D,out.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,1);gl.generateMipmap(gl.TEXTURE_2D);
   // Rectangles arrive in full-size sheet pixels.
   s.w=out.w*2;s.h=out.h*2;s.tex=out.tex;revision++}catch{}
 }
 function keep(names){const want=new Set(names);for(const [n,s]of sheets)if(!want.has(n)){if(s.tex)gl?.deleteTexture(s.tex);sheets.delete(n)}}

 // ---- Map data --------------------------------------------------------------
 let field=null;
 function materials(){
  const m=Ground.materials;if(T.mat||!m)return;const side=m.side,lum=new Uint8Array(side*side*4);
  m.list.forEach((x,l)=>{for(let i=0,o=l*side*side;i<side*side;i++)lum[o+i]=sat(128+x.lum[i]*51,0,255)});
  const src=Gpu.texture({w:side,h:side,layers:4,kind:gl.TEXTURE_2D_ARRAY,format:gl.R8,data:lum,mips:7,wrap:gl.REPEAT});gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  T.mat=Gpu.texture({w:side,h:side,layers:4,kind:gl.TEXTURE_2D_ARRAY,mips:6,wrap:gl.REPEAT});T.side=side;
  const h=Gpu.target(side,side,[gl.RGBA16F]),f=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,h.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
  Gpu.set('res',[side,side,1/side,1/side]);Gpu.upload();
  for(let l=0;l<4;l++){Gpu.pass(P.tileH,h,{t:{kind:gl.TEXTURE_2D_ARRAY,t:src}},{uL:l});Gpu.full();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T.mat,0,l);gl.useProgram(P.tileN.p);Gpu.bind(P.tileN,{t:h.tex,tLum:{kind:gl.TEXTURE_2D_ARRAY,t:src}},{uL:l,uK:[1.5,2.1,1.6,1.7][l]});Gpu.full()}
  gl.deleteFramebuffer(f);Gpu.drop(h);gl.deleteTexture(src);gl.bindTexture(gl.TEXTURE_2D_ARRAY,T.mat);gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
 }
 // New map or new campaign ground: heights, material weights, painted rocks.
 function terrain(o){field={n:o.n,ox:o.ox,oy:o.oy,w:o.w,h:o.h,splat:Ground.splat,theatre:o.theatre,fresh:true,statics:statics};plot=null;statics=[];if(o.started&&on&&(force||o.quality!=='low')&&wake(o.canvas)||built)charge()}
 function charge(){
  if(!field?.fresh||!gl||!P)return;const {n,splat}=field;field.fresh=false;for(const k of ['height','splatA','splatB','statics','dent','shade','solid','see'])if(T[k]){if(T[k].t)Gpu.drop(T[k]);else gl.deleteTexture(T[k]);T[k]=null}
  const h=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++)h[y*n+x]=Ridge.height(x,y);field.height=h;T.height=Gpu.texture({w:n,h:n,format:gl.R16F,data:h});
  T.splatA=splat?Gpu.texture({w:splat.w,h:splat.h,data:splat.a}):Gpu.texture({w:1,h:1,data:new Uint8Array([64,100,20,0])});T.splatB=splat?Gpu.texture({w:splat.w,h:splat.h,data:splat.b}):Gpu.texture({w:1,h:1,data:new Uint8Array([0,20,0,0])});
  field.lay=splat?[splat.w*8,splat.h*4]:[1e5,1e5];if(field.statics.length)stills();
  T.dent=Gpu.target(1024,1024,[gl.RGBA8]);T.shade=Gpu.target(Math.min(416,n*4),Math.min(416,n*4),[gl.RGBA8]);T.see=Gpu.texture({w:n,h:n,format:gl.R8,data:new Uint8Array(n*n)});field.pits='-';field.walls='-';field.veil=-1;materials();Swarm.reset()
 }
 function stills(){
  const w=Math.min(4096,field.w>>1),h=Math.min(4096,field.h>>1),kx=w/field.w,ky=h/field.h;Gpu.set('res',[w,h,1/w,1/h]);Gpu.set('cam',[0,0,1,1]);Gpu.upload();count=0;batches.length=0;foot=base=lean=0;
  for(const [im,m,sx,sy,sw,sh,dx,dy,dw,dh,gloss]of field.statics){const t=relief(im,gloss,true);if(t)note(t,{a:m.a*kx,b:m.b*ky,c:m.c*kx,d:m.d*ky,e:m.e*kx,f:m.f*ky},dx,dy,dw,dh,sx/im.width,sy/im.height,sw/im.width,sh/im.height,.5)}
  T.statics=Gpu.target(w,h,[gl.RGBA8]);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.viewport(0,0,w,h);solid();sprites();field.statics=[];count=0;batches.length=0
 }
 function sprites(){
  if(!count)return;gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);const need=count*STRIDE*4;if(room<need){room=need*2;gl.bufferData(gl.ARRAY_BUFFER,room,gl.DYNAMIC_DRAW)}gl.bufferSubData(gl.ARRAY_BUFFER,0,rec.subarray(0,count*STRIDE));
  gl.useProgram(P.sprite.p);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(P.sprite.u('tRelief'),0);for(const b of batches){gl.bindTexture(gl.TEXTURE_2D,b.tex);[[4,0],[2,16],[4,24],[4,40]].forEach(([n,x],i)=>gl.vertexAttribPointer(i,n,gl.FLOAT,false,56,x+b.at*56));strip(4,b.n)}
 }
 // Craters press into the ground, buildings stand in the light of the haze. Redrawn only when the list changes.
 function changes(s){
  const n=field.n,pits=(s.ruts||[]).filter(r=>r.s&&r.end>s.time),key=pits.map(r=>r.i+':'+Math.ceil(sat((r.end-s.time)/14)*6)).join();
  if(key!==field.pits){
   field.pits=key;gl.bindFramebuffer(gl.FRAMEBUFFER,T.dent.f);gl.clearColor(.50196,.50196,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
   const list=pits.slice(-64),a=new Float32Array(256);list.forEach((r,i)=>a.set([r.x,r.y,.92*r.s,(r.i%89)+Math.min(.97,sat((r.end-s.time)/14))],i*4));
   if(list.length){Gpu.pass(P.dent,T.dent,{},{uPit:a});gl.enable(gl.BLEND);gl.blendEquation(gl.MAX);gl.blendEquationSeparate(gl.FUNC_ADD,gl.MAX);gl.blendFuncSeparate(gl.ONE,gl.ZERO,gl.ONE,gl.ONE);Gpu.empty4(4,list.length);gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND)}
  }
  let walls='';for(const b of s.buildings)if(b.hp>0)walls+=b.id+',';
  if(walls!==field.walls){
   field.walls=walls;const h=field.height.slice();for(const b of s.buildings){if(b.hp<=0||b.type==='wall')continue;const k=b.size||F.span(b.type),r=k*.5;for(let y=Math.floor(b.y-r+.5);y<b.y+r;y++)for(let x=Math.floor(b.x-r+.5);x<b.x+r;x++)if(x>=0&&y>=0&&x<n&&y<n)h[y*n+x]=Math.max(h[y*n+x],Ridge.height(b.x,b.y)+30+k*16)}
   if(T.solid)gl.deleteTexture(T.solid);T.solid=Gpu.texture({w:n,h:n,format:gl.R16F,data:h});const r=T.shade.w;Gpu.set('res',[r,r,1/r,1/r]);Gpu.upload();Gpu.pass(P.shade,T.shade,{tSolid:T.solid},{uSun:LOW});Gpu.full()
  }
  const v=FieldCache.veiled;if(v&&v.data.length===n*n&&v.stamp!==field.veil){field.veil=v.stamp;gl.bindTexture(gl.TEXTURE_2D,T.see);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,n,n,gl.RED,gl.UNSIGNED_BYTE,v.data)}
 }

 // ---- Light and colour of the hour ------------------------------------------
 // Towards the sun: on screen (right, up, out of the picture), then over the map (cells, pixels of height per cell). Same lamp as tools/art/forge.py.
 const SUN=[-.655,.7375,.1655],LOW=[-.942,.336,30];
 // sun, sky, haze density, haze height, shaft strength, cloud cover, colour table
 const AIRS={
  foundry:{sun:[1.05,1.02,.95],sky:[.83,.88,.96],haze:.0015,tall:30,shaft:.9,cover:.34,grade:{warm:.02,sat:1.06,con:1.06,lift:[.002,.003,.006],gain:[1.01,1.0,.98],shadow:[-.006,.0,.010],high:[.010,.008,-.004]}},
  badlands:{sun:[1.09,1.01,.90],sky:[.84,.86,.93],haze:.0019,tall:28,shaft:1.05,cover:.31,grade:{warm:.05,sat:1.08,con:1.06,lift:[.003,.002,.005],gain:[1.02,1.0,.96],shadow:[-.003,-.001,.010],high:[.016,.008,-.010]}},
  floodplain:{sun:[1.03,1.03,.97],sky:[.82,.89,.95],haze:.0024,tall:24,shaft:.9,cover:.36,grade:{warm:-.01,sat:1.05,con:1.05,lift:[.001,.004,.006],gain:[1.0,1.01,1.0],shadow:[-.008,.002,.010],high:[.006,.008,.0]}},
  dust:{sun:[1.06,1.02,.94],sky:[.84,.88,.95],haze:.0016,tall:30,shaft:.95,cover:.33,grade:{warm:.03,sat:1.06,con:1.06,lift:[.002,.003,.005],gain:[1.01,1.0,.98],shadow:[-.005,.0,.010],high:[.012,.008,-.006]}},
  ash:{sun:[1.03,1.0,.95],sky:[.82,.85,.91],haze:.0030,tall:34,shaft:.85,cover:.40,grade:{warm:-.01,sat:.97,con:1.06,lift:[.003,.004,.007],gain:[1.0,1.0,.99],shadow:[-.006,.001,.010],high:[.010,.006,-.004]}},
  amber:{sun:[1.20,1.0,.74],sky:[.78,.77,.90],haze:.0036,tall:34,shaft:1.3,cover:.37,grade:{warm:.10,sat:1.08,con:1.06,lift:[.005,.003,.007],gain:[1.04,.99,.92],shadow:[-.002,-.002,.018],high:[.028,.010,-.020]}},
  rain:{sun:[.98,1.05,1.10],sky:[.90,1.00,1.10],haze:.0036,tall:32,shaft:.42,cover:.56,wet:1,grade:{warm:-.08,sat:.94,con:1.06,lift:[.002,.007,.014],gain:[.96,1.0,1.03],shadow:[-.010,.003,.018],high:[.004,.008,.008]}},
  furnace:{sun:[1.16,.95,.78],sky:[.82,.75,.80],haze:.0044,tall:34,shaft:1.05,cover:.43,grade:{warm:.10,sat:1.07,con:1.07,lift:[.008,.003,.004],gain:[1.05,.98,.92],shadow:[.003,-.004,.008],high:[.030,.006,-.018]}}
 };
 const LOOKS={theatre:null,neutral:{warm:0,sat:1.02,con:1.04,lift:[0,0,0],gain:[1,1,1],shadow:[0,0,0],high:[0,0,0]},steel:{warm:-.10,sat:.82,con:1.17,lift:[.002,.008,.016],gain:[.96,1.0,1.04],shadow:[-.014,.004,.026],high:[.006,.010,.004]},film:{warm:.05,sat:1.02,con:1.20,lift:[.016,.014,.020],gain:[1.03,1.0,.94],shadow:[-.018,.010,.026],high:[.042,.016,-.030]},vivid:{warm:.02,sat:1.30,con:1.16,lift:[0,0,.004],gain:[1.02,1.01,1.0],shadow:[-.006,.002,.010],high:[.012,.006,-.006]}};
 const LUT=32;let table=null,tables=[],cross=1;
 function colours(g){
  const out=new Uint8Array(LUT**3*4),con=g.con+picture.contrast/160,col=g.sat*(1+picture.colour/100),lift=picture.light/420;let o=0;
  for(let b=0;b<LUT;b++)for(let y=0;y<LUT;y++)for(let r=0;r<LUT;r++){
   const c=[r,y,b].map(v=>v/(LUT-1)),l0=c[0]*.3+c[1]*.59+c[2]*.11;c[0]*=1+g.warm*.55;c[2]*=1-g.warm*.55;
   for(let i=0;i<3;i++){let v=c[i]*g.gain[i]+g.lift[i]*(1-c[i])+lift*(1-Math.abs(2*c[i]-1)*.6);
    // Contrast pivots a little below mid grey, so night stays readable.
    v=.42+(v-.42)*con;const soft=v<.08?.08*Math.exp((v-.08)/.09):v;v=soft;c[i]=v+g.shadow[i]*(1-Math.min(1,l0*2.2))+g.high[i]*Math.max(0,l0*1.7-.55)}
   const l=c[0]*.3+c[1]*.59+c[2]*.11;for(let i=0;i<3;i++){const v=l+(c[i]-l)*col;out[o++]=sat(v)*255+.5}out[o++]=255
  }
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,t);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,k,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,LUT,LUT,LUT,0,gl.RGBA,gl.UNSIGNED_BYTE,out);return t
 }
 let hour=null;
 function climate(o,dt){
  const name=AIRS[o.air]?o.air:'dust',goal=AIRS[name],k=hour?Math.min(1,dt*.8):1,storm=o.storm?1:0;hour??={sun:[...goal.sun],sky:[...goal.sky],haze:goal.haze,tall:goal.tall,shaft:goal.shaft,cover:goal.cover,wet:0,storm:0,flash:0};
  for(const f of ['sun','sky'])for(let i=0;i<3;i++)hour[f][i]+=(goal[f][i]*(storm?.86:1)-hour[f][i])*k;for(const f of ['haze','tall','shaft','cover'])hour[f]+=(goal[f]*(f==='haze'&&storm?1.6:1)-hour[f])*k;hour.wet+=((goal.wet||0)-hour.wet)*k;hour.storm+=(storm-hour.storm)*k;
  const key=(picture.look==='theatre'?name:picture.look)+(storm?'+':'')+[picture.light,picture.contrast,picture.colour];
  if(key!==table){table=key;const g=LOOKS[picture.look]||goal.grade,t=colours(storm?{...g,sat:g.sat*.86,con:g.con*1.05,warm:g.warm-.03}:g);if(tables[1])gl.deleteTexture(tables[1]);tables=[t,tables[0]||null];cross=tables[1]?0:1}
  cross=Math.min(1,cross+dt*1.1)
 }

 // ---- Frame -----------------------------------------------------------------
 function fit(w,h){
  const q=TIERS[tier],key=w+'x'+h+':'+tier;if(size===key)return;size=key;glass.width=w;glass.height=h;if(marks){marks.width=w;marks.height=h}
  for(const k of ['g','scene','airA','airB','mist'])Gpu.drop(T[k]),T[k]=null;(T.bloom||[]).forEach(Gpu.drop);
  T.g=Gpu.target(w,h,[gl.RGBA8,gl.RGBA8]);T.scene=Gpu.target(w,h,[gl.RGBA16F]);const a=Math.ceil(w/q.air),b=Math.ceil(h/q.air);T.airA=Gpu.target(a,b,[gl.RGBA16F]);T.airB=Gpu.target(a,b,[gl.RGBA16F]);
  T.mist=Gpu.target(Math.ceil(w/q.mist),Math.ceil(h/q.mist),[gl.RGBA16F]);T.bloom=[];for(let i=0,x=w,y=h;i<q.bloom;i++){x=Math.max(4,Math.ceil(x/2));y=Math.max(4,Math.ceil(y/2));T.bloom.push(Gpu.target(x,y,[gl.RGBA16F]))}
  if(T.frame)gl.deleteTexture(T.frame);T.frame=Gpu.texture({w,h})
 }
 function wake(canvas){
  if(built||broken)return built;if(!Gpu.start(force)){stats.asked=true;return false}gl=Gpu.gl;glass=Gpu.canvas;world=canvas;canvas.after(glass);marks=document.createElement('canvas');marks.id='marks';marks.setAttribute('aria-hidden','true');marks.hidden=true;glass.after(marks);pen=marks.getContext('2d');
  glass.addEventListener('webglcontextlost',e=>{e.preventDefault();broken='lost';Gpu.lost();hide()});
  try{build();P.tileH=Gpu.program(null,TILE_H);P.tileN=Gpu.program(null,TILE_N);T.black=Gpu.black;built=true;charge()}catch(e){broken=String(e.message||e);built=false;hide()}
  return built
 }
 function hide(){live=false;ctx=null;Swarm.stop();if(glass&&!glass.hidden){glass.hidden=true;marks.hidden=true}}
 const state=q=>!on?'off':broken||!built&&stats.asked?'none':q==='low'&&!force?'low':rest>0?'slow':'on';
 // Decides before anything is drawn whether this frame goes through the GPU.
 function begin(canvas,c,o){
  derived=0;count=0;batches.length=0;ctx=null;const want=on&&!broken&&(force||o.quality!=='low');cap=o.quality==='high'?3:2;
  if(!want||(rest>0&&!force)){hide();return live=false}
  if(!wake(canvas)||!field){hide();return live=false}
  if(field.fresh)charge();F=o;tier=force?cap:Math.min(tier,cap);if(tier<cap&&calm>25&&trips<2){tier++;calm=0;hold(tier)}
  fit(canvas.width,canvas.height);live=true;ctx=c;stats.frames=(stats.frames||0)+1;stats.tier=tier;pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,marks.width,marks.height);
  const m=c.getTransform();o.a=m.a;o.e=m.e;o.f=m.f;o.w=canvas.width;o.h=canvas.height;o.scale=m.a;o.left=-m.e/m.a;o.top=-m.f/m.a;pen.setTransform(m);Swarm.begin(o,TIERS[tier]);return true
 }
 // Names the ground point of whatever is drawn next, so that every pixel of it gets a height.
 // who: 0 scenery, .5 our unit, 1 an enemy unit. The last pass keeps their outline readable.
 const at=(x,y,up=0,k=.62,mark=0)=>{who=mark;const h=Ridge.height(x,y);foot=((x+y)*15-h-up)*F.a+F.f;base=h+up;lean=k};
 // Clouds, mist and smoke ride on the same wind as the fight (`Blaze.wind`), so the sky never argues with the field.
 const drift={x:0,y:0,t:0};
 function constants(o,w,h){
  const s=1/o.a;Gpu.set('res',[w,h,1/w,1/h]);Gpu.set('cam',[-o.e*s,-o.f*s,s,o.a]);Gpu.set('map',[field.n,field.ox,field.oy,o.time%4096]);Gpu.set('sun',[...SUN,1]);Gpu.set('sunCol',[...hour.sun,hour.cover]);
  Gpu.set('sky',[...hour.sky,Math.max(hour.wet,0)]);Gpu.set('air',[picture.shafts?hour.haze*(picture.shafts/100)*(.45+.55*Math.min(1,Math.max(0,(o.zoom-.35)/.55))):0,hour.tall,hour.shaft,hour.storm]);const t=o.reduced?0:o.time,was=drift.t;drift.t=t;if(o.wind&&!o.reduced&&t>was&&t-was<1){drift.x+=o.wind.x*1.25*(t-was);drift.y+=o.wind.y*1.25*(t-was)}Gpu.set('wind',[drift.x,drift.y,.5+.5*Math.sin(t*.31),o.zoom]);
  Gpu.clear('lightP',LIGHTS);Gpu.clear('lightC',LIGHTS);Gpu.clear('ring',RINGS);
  const q=TIERS[tier],lamps=[...o.lights].sort((x,y)=>y.r*y.strength-x.r*x.strength).slice(0,q.lights);
  lamps.forEach((l,i)=>{const z=Ridge.height(l.mx,l.my)+l.mz+7,r=(l.r/o.zoom)*2.3+14,p=l.strength*4.2;Gpu.set('lightP',[(l.mx-l.my)*30,(l.mx+l.my)*15,z,r],i);const c=[1,3,5].map(k=>(parseInt(l.color.slice(k,k+2),16)/255)**2.2*p);Gpu.set('lightC',[...c,0],i)});
  const now=o.time;for(const x of shocks)if(x.t<0)x.t=now;shocks=shocks.filter(x=>now-x.t<x.life&&now>=x.t);
  if(!o.reduced)shocks.slice(-RINGS).forEach((x,i)=>{const k=(now-x.t)/x.life;Gpu.set('ring',[(x.x-x.y)*30,(x.x+x.y)*15-Ridge.height(x.x,x.y),14+x.r*(1-(1-k)*(1-k)),x.k*(1-k)*(1-k)],i)});
  Gpu.upload();return lamps.length
 }
 const over=()=>{gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)},add=()=>{gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)},solid=()=>gl.disable(gl.BLEND);
 function strip(n,instances){gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,n,instances)}
 function render(o,dt){
  const w=world.width,h=world.height,q=TIERS[tier];solid();climate(o,dt);changes(o.state);const lamps=constants(o,w,h);
  gl.bindTexture(gl.TEXTURE_2D,T.frame);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,world);
  const noise=Gpu.noise,G={tFrame:T.frame,tG0:T.g.t[0],tG1:T.g.t[1],tSee:T.see,tNoise:noise};
  // 1 surfaces
  Gpu.pass(P.ground,T.g,{tHeight:T.height,tSplatA:T.splatA,tSplatB:T.splatB,tStatic:T.statics?.tex||T.statics,tDent:T.dent.tex,tNoise:noise,tMat:{kind:gl.TEXTURE_2D_ARRAY,t:T.mat}},{uLay:[...field.lay,T.side||512,0],uFlat:[field.w,field.h],uWater:Ground.water?1:0});Gpu.full();
  sprites();
  stats.sprites=count;
  // 2 sun, lamps
  Gpu.pass(P.resolve,T.scene,G,{uSpec:.72});Gpu.full();
  Geometry.solids(T.scene,{...G,tHeight:T.height},o,q);
  if(lamps){add();Gpu.pass(P.lamp,T.scene,G,{});Gpu.empty4(4,lamps);solid()}
  // 3 air
  if(picture.shafts||lamps){Gpu.pass(P.air,T.airA,{tHeight:T.height,tG1:T.g.t[1],tShade:T.shade.tex,tSee:T.see,tNoise:noise},{uSun:LOW,uK:[w/T.airA.w,h/T.airA.h]});gl.uniform1i(P.air.u('uSteps'),picture.shafts?q.steps:1);Gpu.full();
   Gpu.pass(P.blur,T.airB,{t:T.airA.tex},{uD:[1,0]});Gpu.full();Gpu.pass(P.blur,T.airA,{t:T.airB.tex},{uD:[0,1]});Gpu.full();over();Gpu.pass(P.copy,T.scene,{t:T.airA.tex},{k:1});Gpu.full();solid()}
  // 4 particles
  Swarm.frame(T,G,o,dt,q,{over,add,solid,copy:P.copy});
  // 5 picture
  const B=T.bloom,glow=picture.bloom/100;if(glow){Gpu.pass(P.down,B[0],{t:T.scene.tex},{uFirst:1});Gpu.full();for(let i=1;i<B.length;i++){Gpu.pass(P.down,B[i],{t:B[i-1].tex},{uFirst:0});Gpu.full()}
   add();for(let i=B.length-1;i>0;i--){Gpu.pass(P.up,B[i-1],{t:B[i].tex},{k:.82});Gpu.full()}solid()}
  Gpu.pass(P.final,null,{tScene:T.scene.tex,tBloom:glow?B[0].tex:null,tG1:T.g.t[1],tFrame:T.frame,tLutA:{kind:gl.TEXTURE_3D,t:tables[1]||tables[0]},tLutB:{kind:gl.TEXTURE_3D,t:tables[0]}},{uMix:cross,uBloom:glow*.22,uCrisp:q.crisp,uExp:.92,uRim:q.rim*edge,uPan:pan(o,dt)});Gpu.full()
 }
 // How fast the view slides, 0..1. The ground gives up its finest grain while it moves, the hulls do not.
 let edge=1,panX=null,panY=0,panned=0;
 function pan(o,dt){const x=-o.e/o.a,y=-o.f/o.a;let v=0;if(panX!==null&&dt>0)v=Math.hypot(x-panX,y-panY)*o.a/Math.max(dt,.008)/Math.max(o.w,1);panX=x;panY=y;const to=v>6?0:sat((v-.25)/.8);panned+=(to-panned)*Math.min(1,dt*(to>panned?9:5));if(panned<.02)panned=0;stats.pan=panned;return panned}
 Gpu.empty4=(n,i)=>{gl.bindVertexArray(null);strip(n,i)};
 function frame(canvas,o,dt){
  if(!live){rest=Math.max(0,rest-dt);return}
  const t0=performance.now();ctx=null;Object.assign(F,o);
  try{render(F,dt)}catch(e){broken=String(e.message||e);hide();return}
  if(glass.hidden){glass.hidden=false;marks.hidden=false}stats.ms=stats.ms*.9+(performance.now()-t0)*.1;
  // A slow machine first loses detail of this stage, then the stage itself, and only then resolution.
  if(force)return;slow=dt>.034?slow+dt:Math.max(0,slow-dt*2);calm=dt<.021?calm+dt:Math.max(0,calm-dt*3);
  if(slow>.8){slow=0;calm=0;trips++;if(tier>1)hold(--tier);else{rest=trips>4?1e9:40;hold(trips>4?0:1);hide()}}
 }
 function shock(x,y,size){if(!live||size<.9)return;if(shocks.length>5)shocks.shift();shocks.push({x,y,t:-1,r:46+size*46,k:4.2+size*3.4,life:.34+size*.13})}
 function snapshot(canvas,o){if(!live||!glass||glass.hidden)return canvas;render(Object.assign(F,o),0);const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;c.getContext('2d').drawImage(glass,0,0);return c}
 function tune(k,v){if(k in picture&&typeof v===typeof picture[k]){picture[k]=typeof v==='number'?sat(v,k==='bloom'||k==='shafts'?0:-50,k==='bloom'?200:k==='shafts'?200:50):v;store()}}
 const store=()=>{try{localStorage.setItem(PICTURE,JSON.stringify(picture))}catch{}},defaults=()=>{Object.assign(picture,{bloom:100,shafts:100,look:'theatre',light:0,contrast:0,colour:0});store()};
 try{const n=localStorage.getItem(STAGE);if(n!==null&&/^[0-3]$/.test(n)){held=+n;tier=Math.max(1,held);if(!held)rest=1e9}}catch{}
 return {begin,frame,state,defaults,shock,snapshot,unit,sprite,survey,at,terrain,keep,tune,wake,picture,looks:Object.keys(LOOKS),stats,
  get live(){return live},get ghost(){return ghost},set ghost(v){ghost=v},get marks(){return live?pen:null},get active(){return live&&!!glass&&!glass.hidden},get on(){return on},get error(){return broken||Gpu.error},get tier(){return live?tier:0},get edge(){return edge},set edge(v){edge=sat(v)},
  set(v){on=!!v;slow=rest=trips=0;tier=3;hold(3);try{localStorage.setItem(KEY,on?'on':'off')}catch{}if(!on)hide()},set force(v){force=v;stats.asked=false;if(!built){broken='';Gpu.revive()}},reset(){shocks=[];hour=null;Swarm.reset()}}
})();
