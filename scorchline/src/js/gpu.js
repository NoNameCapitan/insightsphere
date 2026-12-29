/* SCORCHLINE / GPU kit. One WebGL2 context, its shaders, targets, shared noise and the frame constants.
   Everything here is optional: without WebGL2 the game keeps drawing on the plain canvas. */
window.Gpu=(()=>{
 'use strict';
 const LIGHTS=16,RINGS=3;
 const HEAD=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp sampler3D;
layout(std140) uniform Frame{vec4 res,cam,map,sun,sunCol,sky,air,wind,ring[${RINGS}],lightP[${LIGHTS}],lightC[${LIGHTS}];};
`;
 /* res: target width, height, 1/w, 1/h.  cam: iso offset x y, iso units per pixel, pixels per iso unit.
    map: cells, terrain origin x y, time.  sun: direction to the sun in view space, strength.  sunCol: colour, cloud cover.
    sky: ambient colour, wetness.  air: haze density, haze height, shaft strength, storm.  wind: drift x y in cells, gust, zoom.
    ring: iso x y, radius, push.  lightP: iso x, ground line, height, reach.  lightC: linear colour times power.
    View space: x right, y up, z toward the camera, in iso units. A point lifted by z sits z higher on screen. */
 const LIB=`
vec3 place(vec2 iso,float z){return vec3(iso.x,-iso.y,1.3333*(iso.y+z)+.75*z);}
vec2 cell(vec2 flatIso){return vec2(flatIso.x/60.+flatIso.y/30.,flatIso.y/30.-flatIso.x/60.);}
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 hash4(vec2 p){vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099));q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
`;
 const CLOUD=`
uniform sampler2D tNoise;
// The same broken overcast shades the ground, the smoke and the haze, so a shaft always lands on a bright patch.
float cloud(vec2 m){vec2 w=wind.xy;float a=textureLod(tNoise,(m+w)/46.,0.).r*.62+textureLod(tNoise,(m+w*1.35).yx/17.,0.).b*.38;return smoothstep(sunCol.w-.10,sunCol.w+.10,a);}
`;
 const BEAM=`
// Gaps in the overcast, laid out across the direction the light travels on the screen: every gap becomes one beam.
// The pattern belongs to the world, so beams stand still when the camera moves and drift with the clouds.
float beam(vec2 iso){vec2 q=vec2(dot(iso,vec2(-.60,.80)),dot(iso,vec2(.80,.60)))+wind.xy*vec2(19.,7.);
 float a=textureLod(tNoise,vec2(q.x/1150.,q.y/9000.),0.).b,b=textureLod(tNoise,vec2(q.x/430.+.37,q.y/5200.),0.).r,c=textureLod(tNoise,vec2(q.x/700.+.71,q.y/1500.),0.).r;
 return smoothstep(.44,.66,a*.6+b*.4)*smoothstep(.30,.62,c);}
`;
 // Light of nearby lamps, fires and blasts at one point, for things drawn after the surface pass.
 const LAMPS=`
vec3 lampsAt(vec3 P){vec3 s=vec3(0.);for(int i=0;i<${LIGHTS};i++){vec4 l=lightP[i];if(l.w<=0.)break;vec3 d=place(vec2(l.x,l.y-l.z),l.z)-P;float q=dot(d,d)/(l.w*l.w);if(q<1.){float w=1.-q;s+=lightC[i].rgb*w*w/(1.+q*22.);}}return s;}
`;
 let gl=null,canvas=null,ubo=null,quad=null,noise=null,black=null,dead=false;
 const block=new Float32Array((8+RINGS+LIGHTS*2)*4),AT={res:0,cam:4,map:8,sun:12,sunCol:16,sky:20,air:24,wind:28,ring:32,lightP:32+RINGS*4,lightC:32+RINGS*4+LIGHTS*4};
 function start(force){
  if(gl||dead)return !!gl;
  canvas=document.createElement('canvas');canvas.id='glass';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;
  try{
   gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,failIfMajorPerformanceCaveat:!force,powerPreference:'high-performance'});
   // Some browsers hand out WebGL2 drawn by the processor and do not call it a caveat. That is slower than the plain canvas.
   if(gl&&!force){const x=gl.getExtension('WEBGL_debug_renderer_info'),card=String(gl.getParameter(x?x.UNMASKED_RENDERER_WEBGL:gl.RENDERER));if(/swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)){gl.getExtension('WEBGL_lose_context')?.loseContext();gl=null}}
   if(!gl)throw new Error('no gpu');
   if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))throw new Error('no float targets');
   quad=gl.createVertexArray();ubo=gl.createBuffer();gl.bindBuffer(gl.UNIFORM_BUFFER,ubo);gl.bufferData(gl.UNIFORM_BUFFER,block.byteLength,gl.DYNAMIC_DRAW);gl.bindBufferBase(gl.UNIFORM_BUFFER,0,ubo);
   gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.disable(gl.DITHER);
   black=texture({w:1,h:1,data:new Uint8Array([0,0,0,0])});noise=grain();
  }catch(e){dead=true;gl=null;canvas=null;api.error=String(e.message||e)}
  return !!gl
 }
 function shader(kind,src){const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);return s}
 const FULL=HEAD+'void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}';
 // vs may be null for a full-screen pass. Names in `feedback` are captured by transform feedback.
 function program(vs,fs,feedback){
  const p=gl.createProgram(),a=shader(gl.VERTEX_SHADER,vs?HEAD+LIB+vs:FULL),b=shader(gl.FRAGMENT_SHADER,HEAD+LIB+fs);
  gl.attachShader(p,a);gl.attachShader(p,b);if(feedback)gl.transformFeedbackVaryings(p,feedback,gl.INTERLEAVED_ATTRIBS);gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error([gl.getShaderInfoLog(a),gl.getShaderInfoLog(b),gl.getProgramInfoLog(p)].filter(Boolean).join('\n')||'link');
  gl.deleteShader(a);gl.deleteShader(b);const i=gl.getUniformBlockIndex(p,'Frame');if(i!==gl.INVALID_INDEX)gl.uniformBlockBinding(p,i,0);
  const u={};return {p,u:n=>u[n]===undefined?u[n]=gl.getUniformLocation(p,n):u[n]}
 }
 function texture({w=0,h=0,format=gl.RGBA8,data=null,source=null,filter=gl.LINEAR,mips=0,wrap=gl.CLAMP_TO_EDGE,kind=gl.TEXTURE_2D,layers=1}={}){
  const t=gl.createTexture();gl.bindTexture(kind,t);
  gl.texParameteri(kind,gl.TEXTURE_MAG_FILTER,filter);gl.texParameteri(kind,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:filter);gl.texParameteri(kind,gl.TEXTURE_WRAP_S,wrap);gl.texParameteri(kind,gl.TEXTURE_WRAP_T,wrap);
  if(mips)gl.texParameteri(kind,gl.TEXTURE_MAX_LEVEL,mips);
  if(source)gl.texImage2D(kind,0,format,gl.RGBA,gl.UNSIGNED_BYTE,source);
  else if(w){const [f,type]=layout(format);if(kind===gl.TEXTURE_2D)gl.texImage2D(kind,0,format,w,h,0,f,type,data);else gl.texImage3D(kind,0,format,w,h,layers,0,f,type,data)}
  return t
 }
 const layout=f=>f===gl.RGBA16F?[gl.RGBA,gl.HALF_FLOAT]:f===gl.R16F?[gl.RED,gl.FLOAT]:f===gl.R8?[gl.RED,gl.UNSIGNED_BYTE]:f===gl.RG8?[gl.RG,gl.UNSIGNED_BYTE]:[gl.RGBA,gl.UNSIGNED_BYTE];
 function target(w,h,formats){
  const t=formats.map(format=>texture({w,h,format})),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);
  t.forEach((x,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,x,0));gl.drawBuffers(t.map((x,i)=>gl.COLOR_ATTACHMENT0+i));
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('target');
  return {t,f,w,h,tex:t[0]}
 }
 function drop(t){if(!t)return;for(const x of t.t)gl.deleteTexture(x);gl.deleteFramebuffer(t.f)}
 // Bind an output (null is the visible canvas), a program and its textures in one line.
 function pass(prog,out,textures,uniforms){
  gl.bindFramebuffer(gl.FRAMEBUFFER,out?out.f:null);gl.viewport(0,0,out?out.w:canvas.width,out?out.h:canvas.height);gl.useProgram(prog.p);bind(prog,textures,uniforms)
 }
 function bind(prog,textures,uniforms){
  let i=0;for(const n in textures){const t=textures[n],where=prog.u(n);if(where===null)continue;gl.activeTexture(gl.TEXTURE0+i);const kind=t?.kind||gl.TEXTURE_2D;gl.bindTexture(kind,t?.kind?t.t:t||black);gl.uniform1i(where,i++)}
  for(const n in uniforms){const where=prog.u(n),v=uniforms[n];if(where===null)continue;if(typeof v==='number')gl.uniform1f(where,v);else if(v.length===2)gl.uniform2fv(where,v);else if(v.length===3)gl.uniform3fv(where,v);else gl.uniform4fv(where,v)}
 }
 function full(){gl.bindVertexArray(quad);gl.drawArrays(gl.TRIANGLES,0,3)}
 function empty(count,instances){gl.bindVertexArray(quad);gl.drawArraysInstanced(gl.TRIANGLES,0,count,instances)}
 function set(name,values,i=0){block.set(values,AT[name]+i*4)}
 function clear(name,count){block.fill(0,AT[name],AT[name]+count*4)}
 function upload(){gl.bindBuffer(gl.UNIFORM_BUFFER,ubo);gl.bufferSubData(gl.UNIFORM_BUFFER,0,block)}
 // Tiling noise: r broad clouds, g cells, b billows, a fine grain.
 function grain(){
  const p=program(null,`out vec4 o;
float h2(vec2 p,float n){p=mod(p,n);return hash(p+n*7.31);}
float vn(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i,n),h2(i+vec2(1,0),n),f.x),mix(h2(i+vec2(0,1),n),h2(i+vec2(1,1),n),f.x),f.y);}
float cells(vec2 p,float n){vec2 i=floor(p),f=fract(p);float d=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=mod(i+g,n);vec2 r=g+vec2(hash(q+n*3.),hash(q.yx+n*5.+9.))-f;d=min(d,dot(r,r));}return sqrt(d);}
void main(){vec2 u=gl_FragCoord.xy/256.;float a=0.,b=0.,s=.5;for(int i=0;i<6;i++){float n=float(4<<i);a+=s*vn(u*n,n);b+=s*abs(vn(u.yx*n+.37*n,n)*2.-1.);s*=.5;}
 float c=cells(u*8.,8.)*.62+cells(u*19.,19.)*.27+cells(u*41.,41.)*.11;o=vec4((a-.5)*1.7+.5,1.-c,1.-b*1.25,h2(gl_FragCoord.xy,256.));}`);
  const t=target(256,256,[gl.RGBA8]);pass(p,t,{},{});full();gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
  gl.deleteFramebuffer(t.f);gl.deleteProgram(p.p);return t.tex
 }
 const api={start,program,texture,target,drop,pass,bind,full,empty,set,clear,upload,CLOUD,BEAM,LAMPS,LIGHTS,RINGS,error:'',get gl(){return gl},get canvas(){return canvas},get noise(){return noise},get black(){return black},get dead(){return dead},lost(){dead=true;gl=null},revive(){if(!gl){dead=false;api.error=''}}};
 return api
})();
