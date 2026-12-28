/* SCORCHLINE / Optics. The finished 2D frame passes through one small WebGL stage:
   bloom, relief light around blasts, a pressure ring, crisper detail and a film grade.
   High quality only. A machine without a real GPU never starts it; a slow one switches it off by itself. */
window.Optics=(()=>{
 'use strict';
 const KEY='scorchline-optics-v1',MAXL=8,MAXS=3;
 let on=true;try{on=localStorage.getItem(KEY)!=='off'}catch{}
 let glass=null,gl=null,dead=false,force=false,programs=null,frameTex=null,small=[],size='',slow=0,rest=0,trips=0,shocks=[];
 const VS='attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
 const HEAD='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 v;uniform sampler2D t;uniform vec2 px;';
 // Canvas rows run top-down, GL rows bottom-up: the first pass flips once, the last pass reads the source flipped.
 const BRIGHT=HEAD+`void main(){vec2 u=vec2(v.x,1.-v.y);vec3 c=(texture2D(t,u+px*vec2(-1.,-1.)).rgb+texture2D(t,u+px*vec2(1.,-1.)).rgb+texture2D(t,u+px*vec2(-1.,1.)).rgb+texture2D(t,u+px).rgb)*.25;
  float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b));float k=smoothstep(.70,1.,hi)*(.35+.9*(hi-lo)+.55*smoothstep(.86,1.,lo));gl_FragColor=vec4(c*k,1.);}`;
 const BLUR=HEAD+`void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+px*1.385).rgb+texture2D(t,v-px*1.385).rgb)*.316;c+=(texture2D(t,v+px*3.231).rgb+texture2D(t,v-px*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`;
 const FINAL=HEAD+`uniform sampler2D b1,b2;uniform vec2 R;uniform vec4 L[${MAXL}];uniform vec3 T[${MAXL}];uniform vec4 S[${MAXS}];uniform float time;
 float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
 void main(){vec2 u=vec2(v.x,1.-v.y),P=u*R,off=vec2(0.);
  for(int i=0;i<${MAXS};i++){vec4 s=S[i];if(s.w==0.)continue;vec2 d=(P-s.xy)*vec2(1.,1.8);float l=length(d),w=s.z*.22+9.,k=1.-abs(l-s.z)/w;if(k>0.)off-=d/(l+.01)*k*k*s.w;}
  u+=off*px;vec3 c=texture2D(t,u).rgb,n=texture2D(t,u-vec2(0.,px.y)).rgb,s=texture2D(t,u+vec2(0.,px.y)).rgb,e=texture2D(t,u+vec2(px.x,0.)).rgb,w=texture2D(t,u-vec2(px.x,0.)).rgb;
  vec2 g=vec2(lum(w)-lum(e),lum(n)-lum(s));vec3 crisp=c+(c*4.-n-s-e-w)*.13;c=clamp(crisp,min(c,min(min(n,s),min(e,w)))*.92,max(c,max(max(n,s),max(e,w)))*1.08);
  vec3 add=vec3(0.);
  for(int i=0;i<${MAXL};i++){vec4 l=L[i];if(l.w==0.)continue;vec2 d=(l.xy-P)*vec2(1.,1.55);float q=1.-dot(d,d)/(l.z*l.z);if(q<=0.)continue;add+=T[i]*q*q*l.w*max(0.,.42+3.6*dot(g,normalize(d+.01)));}
  add=add/(1.+.8*lum(add));
  c=c*1.07+add*(c*.95+.02);
  vec2 m=vec2(u.x,1.-u.y);c+=(texture2D(b1,m).rgb*.5+texture2D(b2,m).rgb*.62)*(1.-.45*lum(c));
  float l=lum(c);c=mix(vec3(l),c,1.05);c=mix(c,c/(1.+max(0.,l-.72)*1.1),1.);c=mix(c,c*c*(3.-2.*c),.30*step(l,1.));
  c+=vec3(-.008,.001,.010)*(1.-smoothstep(0.,.45,l))+vec3(.022,.009,-.014)*smoothstep(.35,.95,l);
  vec2 q=(v-.5)*vec2(1.06,1.);c*=1.-.34*smoothstep(.12,.52,dot(q,q));
  c+=(fract(sin(dot(P+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;
  gl_FragColor=vec4(c,1.);}`;
 function program(fs){
  const p=gl.createProgram();for(const [kind,src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)||'shader');gl.attachShader(p,s)}
  gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('link');
  const u={};return {p,u:n=>u[n]===undefined?u[n]=gl.getUniformLocation(p,n):u[n]}
 }
 function texture(w,h){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const [k,x] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,x);
  if(w)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);return t}
 function start(world){
  if(gl||dead)return !!gl;
  glass=document.createElement('canvas');glass.id='glass';glass.setAttribute('aria-hidden','true');glass.hidden=true;world.after(glass);
  try{
   gl=glass.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,failIfMajorPerformanceCaveat:!force,powerPreference:'high-performance'});
   if(!gl)throw new Error('no gpu');
   programs={bright:program(BRIGHT),blur:program(BLUR),final:program(FINAL)};
   const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
   frameTex=texture();glass.addEventListener('webglcontextlost',e=>{e.preventDefault();dead=true;hide()});
  }catch(err){dead=true;gl=null;glass.remove();glass=null}
  return !!gl
 }
 function fit(w,h){
  if(size===w+'x'+h)return;size=w+'x'+h;glass.width=w;glass.height=h;
  for(const s of small){gl.deleteTexture(s.t);gl.deleteFramebuffer(s.f)}
  small=[4,4,10,10].map(k=>{const sw=Math.max(8,Math.round(w/k)),sh=Math.max(8,Math.round(h/k)),t=texture(sw,sh),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return {t,f,w:sw,h:sh}})
 }
 function pass(p,out,tex,x,y){
  gl.bindFramebuffer(gl.FRAMEBUFFER,out?out.f:null);gl.viewport(0,0,out?out.w:glass.width,out?out.h:glass.height);gl.useProgram(p.p);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(p.u('t'),0);gl.uniform2f(p.u('px'),x,y)
 }
 const tri=()=>gl.drawArrays(gl.TRIANGLES,0,3);
 const hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
 function hide(){if(glass&&!glass.hidden)glass.hidden=true}
 function render(world,o){
  const w=world.width,h=world.height,k=o.dpr;fit(w,h);
  gl.bindTexture(gl.TEXTURE_2D,frameTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,world);
  const {bright,blur,final}=programs,[a,b,c,d]=small;
  pass(bright,a,frameTex,1/w,1/h);tri();pass(blur,b,a.t,1/a.w,0);tri();pass(blur,a,b.t,0,1/a.h);tri();
  pass(blur,c,a.t,1.6/c.w,0);tri();pass(blur,d,c.t,0,1.6/c.h);tri();pass(blur,c,d.t,1.6/c.w,0);tri();pass(blur,d,c.t,0,1.6/c.h);tri();
  pass(final,null,frameTex,1/w,1/h);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,a.t);gl.uniform1i(final.u('b1'),1);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,d.t);gl.uniform1i(final.u('b2'),2);
  gl.uniform2f(final.u('R'),w,h);gl.uniform1f(final.u('time'),(o.time*60%97));
  const lights=new Float32Array(MAXL*4),tints=new Float32Array(MAXL*3),rings=new Float32Array(MAXS*4);
  [...o.lights].sort((x,y)=>y.r*y.strength-x.r*x.strength).slice(0,MAXL).forEach((l,i)=>{lights.set([l.x*k,l.y*k,Math.max(4,l.r*1.25*k),Math.min(1.4,l.strength*1.7)],i*4);tints.set(hex(l.color),i*3)});
  const now=o.time;for(const s of shocks)if(s.t<0)s.t=now;shocks=shocks.filter(s=>now-s.t<s.life&&now>=s.t);
  if(!o.reduced)shocks.slice(-MAXS).forEach((s,i)=>{const q=(now-s.t)/s.life,p=o.screen(s.x,s.y);rings.set([p.x*k,p.y*k,(14+s.r*(1-(1-q)*(1-q)))*o.zoom*k,s.k*(1-q)*(1-q)*o.zoom*k],i*4)});
  gl.uniform4fv(final.u('L[0]'),lights);gl.uniform3fv(final.u('T[0]'),tints);gl.uniform4fv(final.u('S[0]'),rings);tri();
 }
 function frame(world,o,dt){
  const want=on&&!dead&&(o.quality==='high'||force);
  if(!want||(rest>0&&!force)){rest=Math.max(0,rest-dt);hide();return}
  if(!start(world))return;
  try{render(world,o)}catch{dead=true;hide();return}
  glass.hidden=false;
  // The stage gives way before the picture loses resolution. Three strikes and it stays off for the session.
  slow=dt>.034?slow+dt:Math.max(0,slow-dt*2);if(slow>.8&&!force){slow=0;trips++;rest=trips>2?1e9:40;hide()}
 }
 function shock(x,y,size){if(!on||dead||size<.9)return;if(shocks.length>5)shocks.shift();shocks.push({x,y,t:-1,r:46+size*46,k:4.2+size*3.4,life:.34+size*.13})}
 function snapshot(world,o){if(!gl||!glass||glass.hidden)return world;render(world,o);const c=document.createElement('canvas');c.width=world.width;c.height=world.height;c.getContext('2d').drawImage(glass,0,0);return c}
 return {frame,shock,snapshot,get active(){return !!glass&&!glass.hidden},get on(){return on},set(v){on=!!v;slow=rest=trips=0;try{localStorage.setItem(KEY,on?'on':'off')}catch{}if(!on)hide()},set force(v){force=v;if(!gl)dead=false},reset(){shocks=[]}}
})();
