
/* Cached procedural textures and camera-only particles. Independent of the simulation random stream. */
window.Burst=(()=>{
 'use strict';
 const {min,max,sin,cos,sqrt,exp,abs}=Math,TAU=Math.PI*2,H=Ridge.height;
 const sat=x=>max(0,min(1,x)),ease=x=>1-(1-sat(x))**3;
 function noise(i){let v=Math.imul(i^0x9e3779b9,0x45d9f3b);v=Math.imul(v^(v>>>16),0x45d9f3b);return ((v^(v>>>16))>>>0)/4294967296}
 const random=(i,j)=>noise(Math.imul(i,223)+j*977);
 function value(x,y,k){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);
  return ((1-a)*random(i+k,j)+a*random(i+k+1,j))*(1-b)+((1-a)*random(i+k,j+1)+a*random(i+k+1,j+1))*b
 }
 function texture(w){const im=document.createElement('canvas');im.height=im.width=w;return im}
 const atlas={},N=92,skins=['fire','coal','mist','dust','glint'];
 for(const name of skins)atlas[name]=[];
 function bake(k){
  const pics=skins.map(()=>texture(N)),images=pics.map(q=>q.getContext('2d').createImageData(N,N));
  for(let y=0,i=0;y<N;y++)for(let x=0;x<N;x++,i+=4){
   const px=(x+.5)*2/N-1,py=(y+.5)*2/N-1,R=sqrt(px*px+py*py);if(R>=1)continue;
   let f=0;for(let j=0;j<5;j++){let d=3.7*2**j;f+=value(px*d+k,py*d,j*33+k*137)*.52*.52**j}
   const edge=sat((1-R)*8),z=1-R+(f-.52)*.95,density=sat(z*4-.44)*edge,light=sat(.54-py*.37-px*.16+(f-.51)*1.8);
   const heat=sat(z*.92+(f-.42)*.91),dust=images[3].data,coal=images[1].data,mist=images[2].data,fire=images[0].data,glint=images[4].data;
   fire[i]=max(46,heat*510);fire[i+1]=18+heat**1.66*230;fire[i+2]=6+heat**4.1*154;fire[i+3]=sat(z*5-1.1)*edge*255;
   coal[i]=21+light*66;coal[i+1]=20+light*61;coal[i+2]=21+light*54;coal[i+3]=density*(.56+.42*sat(z))*240;
   mist[i]=115+light*105;mist[i+1]=118+light*90;mist[i+2]=119+light*72;mist[i+3]=density*sat(z*1.6)*210;
   dust[i]=91+light*118;dust[i+1]=69+light*109;dust[i+2]=43+light*101;dust[i+3]=density*sat(z*1.6)*223;
   glint[i]=239;glint[i+1]=250;glint[i+2]=255;glint[i+3]=sat(z*3-1)*edge*255
  }
  pics.forEach((pic,i)=>{pic.getContext('2d').putImageData(images[i],0,0);atlas[skins[i]].push(pic)})
 }
 for(let k=0;k<5;k++)bake(k);
 const haze=(rgb)=>{
  let a=texture(96),c=a.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
  g.addColorStop(0,'rgba('+rgb+',1)');g.addColorStop(.21,'rgba('+rgb+',.63)');g.addColorStop(.57,'rgba('+rgb+',.17)');g.addColorStop(1,'rgba('+rgb+',0)');
  c.fillStyle=g;c.fillRect(0,0,96,96);return a
 };
 const ember=haze('255,103,16'),flash=haze('255,226,137'),ice=haze('67,232,240'),shade=haze('22,18,16');
 function stamp(c,im,x,y,w,h,alpha){if(alpha<=.01||w<.05||h<.05)return;c.globalAlpha=sat(im===flash&&window.Access?.calm?alpha*.35:alpha);c.drawImage(im,x-w,y-h,2*w,2*h)}
 function puff(c,kind,k,x,y,w,h,alpha){stamp(c,atlas[kind][abs(k|0)%5],x,y,w,h,alpha)}
 function streak(c,x,y,u,v,color,w,alpha){c.globalAlpha=sat(alpha);c.lineWidth=w;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
 const projected=(p,t)=>{let q=Motion.position(p,t);return {x:(q.x-q.y)*30,y:(q.x+q.y)*15-q.z,z:q.z-H(q.x,q.y)}};
 function tracer(c,p,iso,renderer,alpha){
  const simplified=renderer?.reducedMotion||renderer?.resolvedQuality==='low',gpu=Swarm.live;
  const preset=ScorchPacks.get(p.weapon),t=sat((p.life-(1-alpha)/30)/p.total),tail=max(0,t-preset.trail/p.total);
  if(gpu){const q=Motion.position(p,t);Swarm.tracer(p,q.x,q.y,q.z)}
  const head=projected(p,t),a=projected(p,tail),u=head.x-a.x,v=head.y-a.y;
  const L=p.army==='legion',blue=p.army==='spectre',rocket=p.type==='rocket',shell=p.type==='shell',w=p.short?.78:rocket?1.84:shell?1.9:1.44;
  c.save();c.lineCap='round';
  if(!simplified&&!p.short){
   stamp(c,shade,head.x+head.z*.12,head.y+head.z,5*w,1.6*w,.52/(1+head.z*.012));
   if(!gpu&&(rocket||shell))for(let j=0;j<8;j++){let k=t-(.015+j*.027)/p.total;if(k<0)break;let q=projected(p,k);
    puff(c,rocket?'mist':'dust',j+p.source,q.x+j*.57,q.y-j*.29,2.2+j*.72,2+j*.48,(8-j)*(rocket?.057:.023))}
  }
  if(!simplified){c.globalCompositeOperation='lighter';streak(c,a.x,a.y,head.x,head.y,blue?'#32e0ef':L?'#ff4514':'#ff9715',w*3.5,.18);stamp(c,blue?ice:ember,head.x,head.y,7*w,6*w,.54)}
  streak(c,a.x,a.y,head.x,head.y,blue?'#a4f9ec':L?'#ff9655':'#ffce7b',w,.82);
  streak(c,head.x-u*.38,head.y-v*.38,head.x,head.y,'#fffde6',w*.74,.97);
  if(rocket||shell){c.translate(head.x,head.y);c.rotate(Math.atan2(v,u));c.globalCompositeOperation='source-over';streak(c,-2,0,2.5,0,'#302823',2.7,.94);streak(c,-1,-.85,2.5,-.85,'#ddd6b9',1,.94)}
  c.restore()
 }
 function surface(s,x,y){const i=Math.round(y)*s.mapSize+Math.round(x);
  return s.surfaces?.[i]===2?'paved':s.theatre==='floodplain'?'wet':'soil'}
 function scatter(s,e,n,r,aim=0){
  if(r?.reducedMotion)return;
  const store=s.shards??=[],low=r?.resolvedQuality==='low',high=r?.resolvedQuality==='high';
  const cap=low?56:high?330:175,amount=min(cap-store.length,Math.ceil(n*(low?.31:high?1:.64)));
  const z0=H(e.x,e.y)+e.height;
  for(let j=0;j<amount;j++){
   const k=e.seed+j*277,fan=e.steel&&j%3!==0,a=fan?aim+Math.PI+(noise(k)*2-1)*1.12:noise(k)*TAU;
   const speed=(.57+noise(k+1)*3.56)*min(1.7,.58+e.size*.61),solid=j%4===1&&e.size>.5;
   const life=(solid?1.38:.29+noise(k+2)*.43)*(e.tiny?.68:1);
   store.push({x:e.x,y:e.y,z:z0+1,vx:cos(a)*speed,vy:sin(a)*speed,vz:(24+noise(k+5)*114)*min(1.5,e.size+.24),life,age:0,rot:a,spin:noise(k+4)*24-12,solid,k,blue:e.blue,fire:!solid&&(e.steel||e.hot||e.blue),size:(.7+noise(k+7)*1.55)*min(1.4,.64+e.size*.45),bounces:0})
  }
 }
 function tick(s,dt){
  const bits=s.shards;if(!bits?.length)return;
  let j=0;
  for(const b of bits){
   b.age+=dt;if(b.age>=b.life)continue;
   const d=1/(1+(b.solid?.44:1.22)*dt);
   b.x+=dt*b.vx;b.y+=dt*b.vy;b.z+=dt*(b.vz-147*dt);b.vz-=294*dt;b.vx*=d;b.vy*=d;b.rot+=dt*b.spin;
   const h=H(b.x,b.y);
   if(b.z<=h){
    const ground=surface(s,b.x,b.y);
    if(ground==='wet'||++b.bounces>2||abs(b.vz)<18)continue;
    const k=ground==='paved'?.44:.25;
    b.vz=abs(b.vz)*k;b.z=h+.38;b.vx=b.vx*.63-(H(b.x+.25,b.y)-H(b.x-.25,b.y))*.045;
    b.vy=b.vy*.63-(H(b.x,b.y+.25)-H(b.x,b.y-.25))*.045;b.spin*=-.48;b.fire=false
   }bits[j++]=b
  }bits.length=j
 }
 function particles(c,s,iso,visible,r){
  if(!s.shards?.length||r?.reducedMotion)return;c.save();c.lineCap='round';
  const gpu=Swarm.live;
  for(const b of s.shards){
   if(!visible(b))continue;
   if(gpu){if(b.solid)Geometry.plate(b.x,b.y,b.z,b.size*1.5,b.rot,b.rot*1.7+b.k%7,b.rot*.6,.22+noise(b.k+3)*.3,noise(b.k+11)>.5?[.16,.15,.135]:[.085,.078,.07],sat(.85-b.age*1.1));continue}
   let x=30*(b.x-b.y),y=15*(b.x+b.y)-b.z,z=b.z-H(b.x,b.y),alpha=sat((b.life-b.age)*5);
   if(b.fire){
    const k=.022+noise(b.k+9)*.034,dx=(b.vx-b.vy)*30*k,dy=((b.vx+b.vy)*15-b.vz)*k;
    streak(c,x-dx*1.7,y-dy*1.7,x,y,b.blue?'#38f8ef':'#ff6823',b.size*1.7,alpha*.42);
    streak(c,x-dx,y-dy,x,y,b.blue?'#c5fffc':'#fff5ae',b.size*.72,alpha)
   }else{
    if(b.solid&&z<26)stamp(c,shade,x+z*.11,y+z,b.size*2.3,b.size,alpha*.67);
    const w=b.size*(b.solid?1.15:1.2),u=cos(b.rot)*w,v=sin(b.rot)*w;
    if(!b.solid){streak(c,x-u*.7,y-v*.7,x+u*.7,y+v*.7,'#493d2f',b.size*1.2,alpha);continue}
    // Torn plate: an uneven four-cornered scrap that turns edge-on and catches the light as it tumbles.
    const face=cos(b.rot*1.7+b.k),n=(.2+abs(face)*.55)*(.6+noise(b.k+3)*.6),p=-v*n,q=u*n,j=.45+noise(b.k+11)*.7;
    c.globalAlpha=alpha;c.fillStyle=face>.45?'#8d877a':face>-.2?'#4f4a42':'#25221e';c.beginPath();
    c.moveTo(x-u,y-v);c.lineTo(x-u*.2+p,y-v*.2+q);c.lineTo(x+u+p*j,y+v+q*j);c.lineTo(x+u*.5-p,y+v*.5-q);c.closePath();c.fill()
   }
  }c.restore()
 }
 function blast(s,x,y,size,height,props={}){
  const seed=((s.time*1131+x*149+y*73)|0),duration=props.tiny?.36:props.loss?2.04:props.hot?1.14:.76;
  const e={kind:'burst',x,y,size,height,life:duration,max:duration,seed,soil:surface(s,x,y),...props};
  if(props.big||props.loss)window.Optics?.shock(x,y,size*(props.loss?1.15:1));
  s.effects.push(e);return e
 }
 function hit(s,p,q,r){
  const steel=['armor','building','air'].includes(q.where),big=p.type==='shell',tiny=p.short,hot=!tiny;
  const e=blast(s,p.x,p.y,p.scale??.72,q.above,{hot,tiny,steel,air:p.toAir,big});
  scatter(s,e,tiny?4:big?27:steel?17:12,r,Math.atan2(q.dy,q.dx));
  if(Number.isFinite(q.skip)&&!r?.reducedMotion&&r?.resolvedQuality!=='low'&&s.shards.length<170){
   const v=tiny?8:11;
   s.shards.push({x:p.x,y:p.y,z:H(p.x,p.y)+q.above+1,vx:cos(q.skip)*v,vy:sin(q.skip)*v,vz:30,life:.19,age:0,rot:0,spin:0,solid:false,k:e.seed,fire:true,size:tiny?1.1:1.82,bounces:0})
  }
 }
 function energy(s,u,from,pulse){blast(s,u.x,u.y,pulse?1.2:.66,u.type==='gunship'?48:17,{hot:true,blue:true,steel:true,air:u.type==='gunship'})}
 function loss(s,u,size,r){
  const building=u.kind==='building',air=u.type==='gunship',scale=building?1.16+.47*size:u.type==='mech'?1.59:1.28;
  const e=blast(s,u.x,u.y,scale,air?45:building?25:13,{hot:true,steel:true,air,loss:true,big:true});
  scatter(s,e,building?54:31,r);
  if(building&&!r?.reducedMotion)s.effects.push({kind:'collapse',x:u.x,y:u.y,team:u.team,type:u.type,size,seed:u.id,life:1.84,max:1.84})
 }
 function cloud(c,e,age,t,low,reduced,r){
  const k=e.seed|0,m=e.size||1,h=e.height||0,tiny=e.tiny,fire=e.hot||e.kind==='explosion',blue=e.blue;
  if(reduced){puff(c,'mist',k,0,-h,17*m,13*m,(1-t)*.65);stamp(c,blue?ice:ember,0,-h,23*m,16*m,(1-t)*.46);return}
  const f=exp(-age*(tiny?22:9)),radius=(tiny?13:26)*m,spread=ease(age*3.1);
  if(!e.air&&!tiny){
   stamp(c,shade,1,2,radius*(.7+spread),radius*(.38+spread*.54),.69*(1-t));
   if(age<.72){
    const wet=e.soil==='wet',dust=wet?'mist':'dust',count=low?4:e.big?13:7;
    const R=(1-exp(-5*age))*m*1.75,opacity=(1-age/.72)*(e.soil==='paved'?.39:.68);
    const center=H(e.x,e.y);
    for(let i=0;i<count;i++){
     const a=TAU*(i+noise(k+i)*.6)/count,z=R*(.62+.41*noise(k+i*9)),x=cos(a)*z,y=sin(a)*z;
     const up=center-H(e.x+x,e.y+y),size=(8+age*21)*m;
     puff(c,dust,k+i,(x-y)*30,(x+y)*15+up-3-age*(wet?13:7),size*1.34,size*(wet?.87:.52),opacity)
    }
   }
  }
  const n=tiny?1:low?3:e.loss?10:6;
  for(let i=0;i<n;i++){
   const seed=k+i*73,t0=(age-(i===0?0:noise(seed)*.095));if(t0<0)continue;
   const a=noise(seed+2)*TAU,rr=noise(seed+7),q=sat(t0/e.max),radius0=(tiny?9:fire?23:17)*m;
   const w=radius0*(.58+.61*rr)*(.33+.76*ease(t0*3.5)+.57*q);
   const x=cos(a)*m*rr*20*spread+Blaze.gust.x*(.5+noise(seed))*t0,y=-h-sin(a)*rr*m*10*spread-t0*(tiny?15:18+rr*25)+Blaze.gust.y*(.5+noise(seed))*t0;
   const smoke=tiny?(e.steel?'mist':'dust'):e.blue?'mist':fire?'coal':'dust';
   puff(c,smoke,seed,x,y,w,w*(.81+.32*rr),(1-q)**1.48*(tiny?.7:.81));
   if(fire&&!tiny){
    let fade=sat(1-t0/((e.loss?.67:.39)*(.8+rr*.54)));
    const size=w*(.44+.61*fade);
    puff(c,blue?'glint':'fire',seed,x*.86,y+2,size,size*.96,fade**1.2);
   }
  }
  if(f>.015){
   c.globalCompositeOperation='lighter';
   stamp(c,blue?ice:ember,0,-h,radius*2.73,radius*2.52,f*.98);
   stamp(c,blue?ice:flash,0,-h,radius*1.21,radius,f*1.45);
   if(tiny||e.steel){stamp(c,flash,0,-h,radius*2.32,1.5,f*1.42);stamp(c,flash,0,-h,2,radius*.63,f)}
   c.globalCompositeOperation='source-over';r?.addLight(e.x,e.y,h,88*m,blue?'#92ffff':'#ff9034',f*.81)
  }
 }
 function muzzle(c,e,age,t,low,reduced,r){
  const style=ScorchPacks.get(e.weapon),m=style.radius,h=e.height,k=(e.x*716+e.y*69)|0;
  c.translate(0,-h);c.rotate(e.angle);
  if(reduced){stamp(c,flash,0,0,9*m,4*m,.51*(1-t));return}
  const f=exp(-age*19),s=m*(.62+.5*noise(k)),size=(7+t*14)*s;
  if(!low)for(let i=0;i<3;i++)puff(c,'mist',k+i,2+t*15*s, (i-1)*size*.57,size,size*.69,t*(1-t)*1.42);
  if(f<.015)return;
  c.globalCompositeOperation='lighter';stamp(c,ember,3,0,40*s,30*s,f*1.26);
  for(let i=0;i<4;i++){
    const l=(16+noise(k+i)*14)*s;
    c.save();c.rotate(i===0?0:(i%2===0?1:-1)*(.24+noise(k+i)*.67));
    puff(c,'fire',i+k,l*.42,0,l*.77,3.8*s,f*1.92);c.restore()
  }
  puff(c,'glint',k,7*s,0,18*s,6*s,f*2.4);stamp(c,flash,2,0,9*s,10*s,f*2);
  r?.addLight(e.x,e.y,h,50*s,'#ffae48',.75*f*style.glow)
 }
 function remains(c,d,time,r){
  if(d.kind!=='building'||!d.span)return false;
  const key=(d.wreckSeed||1)%6,age=120-d.life,w=33+d.span*20;c.globalAlpha=min(.99,d.life/14,r?.reducedMotion?1:sat(age*2.7));stamp(c,shade,0,2,w*1.05,w*.55,c.globalAlpha*.8);c.globalAlpha=min(.99,d.life/14,r?.reducedMotion?1:sat(age*2.7));Geometry.rubble(c,key,max(1,min(3,d.span)));
  if(Swarm.live){if(age<18)for(let j=0;j<3;j++)Swarm.burn((noise(key+j)-.5)*w,sin(j*13)*w*.16-5,15,(.42+.56*noise(key+j))*(1-age/18));return true}
  if(age<18&&!r?.reducedMotion)for(let j=0;j<4;j++){
   const amp=(.42+.56*noise(key+j))*(1-age/18),x=(noise(key+j)-.5)*w,y=sin(j*13)*w*.19,h=amp*(13+4*sin(j*5+time*15));
   stamp(c,ember,x,y,17,12,amp*.69);puff(c,'fire',j+(time*11|0),x+sin(time*8+j)*2,y-h*.67,h*.7,h,.91*amp)
  }
  return true
 }
 // Living fire for hulks and burning roofs: overlapping puffs climb, cool from white-yellow to soot.
 function flame(c,x,y,h,seed,time,power,low){
  if(Swarm.live){Swarm.burn(x,y,h*.9,power);return}
  const n=low?2:4;c.save();c.globalCompositeOperation='lighter';stamp(c,ember,x,y,h*1.35,h*.62,power*.5*(.8+.2*sin(time*13+seed)));c.globalCompositeOperation='source-over';
  for(let i=0;i<n;i++){
   const q=((time*(1.15+noise(seed+i)*.5)+i/n)%1+1)%1,w=h*(.42-.2*q)*(.8+noise(seed+i*3)*.4);
   puff(c,'fire',seed+i+(time*9|0),x+sin(time*5+seed+i*2)*h*.1*q,y-h*q*.95,w,w*1.35,power*sin(Math.PI*min(1,q*1.25+.12))*.95)
  }
  if(!low){const q=(time*.42+noise(seed))%1;puff(c,'coal',seed,x+q*h*.5,y-h*(.9+q*1.5),h*(.24+q*.5),h*(.22+q*.46),power*.5*(1-q)*sat(q*6))}
  c.restore()
 }
 // The orbital weapon: a column of light, a wall of dust, then a fire cloud that climbs on its own heat.
 function orbital(s,x,y,foe,r){
  s.effects.push({kind:'strike',x,y,foe:!!foe,life:4.2,max:4.2,seed:(x*37+y*91)|0});
  for(let i=0;i<6;i++){const a=TAU*i/6+noise(i+x)*.8,d=1.6+noise(i*5+y)*2.4;const e=blast(s,x+cos(a)*d,y+sin(a)*d,1.1+noise(i)*.7,8,{hot:true,big:true,loss:i<3});if(i<4)scatter(s,e,20,r)}
 }
 function strike(c,e,age,low,calm,r,gpu=false){
  const glow=e.foe?'255,96,52':'150,255,176',core=e.foe?'255,226,190':'236,255,224',k=e.seed|0;
  r?.addLight(e.x,e.y,30,340,e.foe?'#ff6a38':'#c9ffb4',exp(-age*1.5)*.95);
  // Shock front across the ground.
  if(age<1.2&&!calm){const q=ease(age/1.2),R=36+q*250;c.save();c.scale(1,.5);c.lineWidth=16*(1-q)+1;c.strokeStyle='rgba('+core+','+(.7*(1-q))+')';c.beginPath();c.arc(0,0,R,0,TAU);c.stroke();c.restore();
   for(let i=0,n=low?10:26;i<n;i++){const a=TAU*i/n+noise(k+i)*.2,d=R*(.86+.2*noise(k+i*3)),w=(18+30*q)*(.8+.5*noise(k+i*7));puff(c,'dust',k+i,cos(a)*d,sin(a)*d*.5-6*q,w*1.3,w*.62,(1-q)*.72)}}
  stamp(c,shade,0,2,150,74,.75*(1-age/e.max));
  // Fire cloud: many cells start together and rise at their own pace.
  const n=gpu?0:calm?5:low?9:20;
  for(let i=0;i<n;i++){
   const t0=age-noise(k+i)*.28;if(t0<0)continue;const a=noise(k+i*11)*TAU,rr=noise(k+i*13),lift=(26+rr*44)*ease(t0/2.2)*1.9,q=sat(t0/(e.max-.35));
   const x=cos(a)*(18+66*rr)*ease(t0*1.9)*(1-.3*q),y=sin(a)*(9+30*rr)*ease(t0*1.9)-lift,w=(26+30*rr)*(.4+.8*ease(t0*2.2)+.5*q);
   puff(c,'coal',k+i,x+t0*7,y,w*1.12,w,(1-q)**1.2*.86);const hot=sat(1-t0/(.75+rr*.7));if(hot>0)puff(c,'fire',k+i*3,x,y+3,w*.86,w*.84,hot**.9)
  }
  // Column of light, widest at the instant of impact.
  if(age<1.15){const q=age/1.15,w=(1-q)**1.6*46+2,a=(1-q)**1.2;c.save();c.globalCompositeOperation='lighter';
   for(const [m,col,op]of [[3.4,glow,.2],[1.7,glow,.42],[.62,core,1]]){const g=c.createLinearGradient(-w*m,0,w*m,0);g.addColorStop(0,'rgba('+col+',0)');g.addColorStop(.5,'rgba('+col+','+op*a+')');g.addColorStop(1,'rgba('+col+',0)');c.fillStyle=g;c.fillRect(-w*m,-1600,w*m*2,1606)}
   stamp(c,flash,0,-6,190*(1-q*.5),104*(1-q*.5),a);stamp(c,ember,0,-10,280,170,a*.8);c.restore()}
 }
 function collapse(c,e,sprite){
  const pic=sprite(e.type,e.team),t=e.max-e.life,w=240,h=190,n=10,band=w/n,q2=pic.width/w;
  for(let j=0;j<n;j++){
   const k=e.seed+j*19,delay=.08+noise(k)*.38,q=sat((t-delay)/(.52+.5*noise(k+1))),drop=q*q;
   if(q>=1)continue;
   const x=(j+.5)*band-120,dir=noise(k+3)-.5;
   c.save();c.globalAlpha=1-q**4;
   c.translate(x+(x*.12+dir*11)*drop,drop*18);c.rotate(dir*.48*drop);c.scale(1,1-drop*.9);
   c.drawImage(pic,j*band*q2,0,band*q2,h*q2,-band*.5,-135,band+.38,h);c.restore()
  }
  if(!Swarm.live)for(let i=0;i<7;i++){
   const k=e.seed+i,z=sat((t-.28-noise(k)*.4)/1.1),x=(i-3)*11*e.size*.52;
   puff(c,'dust',k,x+z*18,sin(k)*10-z*23,14+z*31,8+z*25,sin(z*Math.PI)*.86)
  }
 }
 const kinds=new Set(['burst','explosion','muzzle','dust','soot','groundpuff','blastdust','dustwave','shockwave','settle','clod','debris','strike']);
 // What the canvas still owes a blast whose fire and smoke live on the GPU: a scorched shadow and its light.
 function residue(c,e,iso,r,age,t){
  const m=e.size||1,h=e.height||0;
  if(e.kind==='muzzle'){const s=ScorchPacks.get(e.weapon),f=exp(-age*19);if(f>.015)r?.addLight(e.x,e.y,h,58*s.radius,e.army==='spectre'?'#7ff4ff':'#ffae48',.8*f*s.glow);return}
  if(e.kind!=='burst'&&e.kind!=='explosion'&&e.kind!=='strike')return;const q=iso(e.x,e.y);c.save();c.translate(q.x,q.y);
  if(e.kind==='strike')strike(c,e,age,false,true,r,true);
  else{const radius=(e.tiny?13:26)*m;if(!e.air&&!e.tiny)stamp(c,shade,1,2,radius*(.7+ease(age*3.1)),radius*(.38+ease(age*3.1)*.54),.6*(1-t));const f=exp(-age*(e.tiny?22:e.hot?5.2:9));if(f>.015)r?.addLight(e.x,e.y,h+6,(e.tiny?46:104)*m,e.blue?'#7cf2ff':'#ff8a30',f*(e.tiny?.4:.95))}
  c.restore()
 }
 function draw(c,e,iso,r,now){
  if(Swarm.live){const age=max(0,e.max-e.life);if(Swarm.effect(e,age)){residue(c,e,iso,r,age,sat(age/e.max));return true}}
  if(!kinds.has(e.kind))return false;
  if(['dustwave','shockwave','settle','clod','debris'].includes(e.kind))return true;
  const q=iso(e.x,e.y),age=max(0,e.max-e.life),t=sat(age/e.max),low=r?.resolvedQuality==='low',calm=r?.reducedMotion;
  c.save();c.translate(q.x,q.y);
  if(e.kind==='strike')strike(c,e,age,low,calm,r);
  else if(e.kind==='burst'||e.kind==='explosion')cloud(c,e,age,t,low,calm,r);
  else if(e.kind==='muzzle')muzzle(c,e,age,t,low,calm,r);
  else if(e.kind==='soot'){
   const f=sat((age-(e.delay||0))/max(.1,e.max-(e.delay||0))),w=(6+f*17)*(e.size||1);
   puff(c,e.dark?'coal':'mist',e.seed,f*(16+cos(now*1.4+e.x)*6),-6-f*(e.rise||38),w,w*1.1,(1-f)*.67*sat(f*8))
  }else if(!calm){
   const big=e.kind==='blastdust',w=(big?12:6)+t*(big?24:10),k=(e.seed||e.x*7)|0;
   if(!low||big)puff(c,e.wet?'mist':'dust',k,t*7,-1-t*9,w*1.55,w*.73,(1-t)*(e.amount??.43));
   if(big&&!low)for(const sign of [-1,1]){const a=e.angle+sign*1.57,d=9+ease(t)*24;puff(c,'dust',k+sign,cos(a)*d,sin(a)*d*.6-t*6,w,w*.58,(1-t)*.31)}
  }
  c.restore();return true
 }
 return {flame,orbital,tick,loss,hit,tracer,draw,particles,remains,collapse,energy}
})();

