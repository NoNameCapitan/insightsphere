
/* Weathered shoulders, embedded rail crossings and power service lines.
   The drawing pass is cached into the terrain before height projection. */
window.Yard=(()=>{
 const {sin,cos,atan2,hypot,PI}=Math;
 let seed=7,grain=null;
 const next=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 function asphalt(c){
  if(!grain){
   grain=document.createElement('canvas');grain.width=grain.height=256;
   const ctx=grain.getContext('2d'),im=ctx.createImageData(256,256);
   for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const i=(x+256*y)*4,v=next(),w=sin(x*.0736+sin(y*.123))*5+cos(y*.098+x*.0245)*3;
    const tone=v<.58?11:148;im.data[i]=tone+11;im.data[i+1]=tone+4;im.data[i+2]=tone;
    im.data[i+3]=Math.max(0,(v<.58?73:36)*next()+w)
   }
   ctx.putImageData(im,0,0);
   for(let i=0;i<260;i++){
    ctx.fillStyle=i%3?'#1415184b':'#ddc29438';
    ctx.fillRect(next()*256,next()*256,next()*6+.8,next()*1.7+.45)
   }
  }
  const p=c.createPattern(grain,'repeat');p.setTransform(new DOMMatrix().scale(.03125));return p
 }
 function line(c,color,w,x,y,xx,yy){
  c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 function scar(c,length){
  const x=.5+next()*(length-1),y=next()*1.35-.65;
  c.save();c.translate(x,y);c.rotate(next()*2);
  for(let i=0;i<3;i++){
   c.rotate(2.08);let x=0,y=0;
   for(let p=0;p<3;p++){let a=x+next()*.21+.05,b=y+(next()-.5)*.24;
    line(c,'#191816a9',.034,x,y,a,b);line(c,'#baac842e',.021,x,y+.03,a,b+.03);x=a;y=b}
  }
  c.restore()
 }
 function paint(c,routes,depot=false){
  seed=3191;c.save();c.transform(30,15,-30,15,0,0);c.lineJoin='round';
  const grain=asphalt(c);
  for(const r of routes){
   c.beginPath();for(const [x,y] of r)c.lineTo(x,y);
   c.strokeStyle=grain;c.lineWidth=depot?2.34:2.6;c.stroke();
   for(let n=1;n<r.length;n++){
    const [x,y]=r[n-1],[u,v]=r[n],span=hypot(u-x,v-y);
    c.save();c.translate(x,y);c.rotate(atan2(v-y,u-x));
    for(let side of [-1,1]){
     const shoulder=side*(depot?1.1:1.25);
     // Footing, tar repairs, tyre wash and graded stone.
     for(let j=1.2;j<span-.8;j+=.67){
      const y=shoulder+(next()-.5)*.05;
      line(c,'#211d19a1',.094,j,y,j+.61,y);line(c,'#b9946280',.042,j,y+.046,j+.62,y+.046);
      for(let k=0;k<9;k++){
       const sx=j+next()*.7,sy=y+side*next()*.39,w=next()*.096+.023;
       c.fillStyle='#231e1b77';c.fillRect(sx,sy,w,.063);c.fillStyle=next()<.53?'#ae9b7899':'#544d3dac';c.fillRect(sx,sy-.03,w,.05)
      }
     }
     for(let j=1.75;j<span-.7;j+=2+next()*2){
      const end=Math.min(span-.34,j+next()*2+.55),drift=(next()-.5)*.32;
      for(let k of [.34,.75]){
       const y=side*k;
       line(c,'#17141240',.104,j,y,end,y+drift);
       line(c,'#bdb59922',.025,j,y+.06,end,y+drift+.06)
      }
     }
     for(let j=2.1;j<span-2;j+=6.25){
      const a=shoulder*.86;
      c.fillStyle='#151915';c.fillRect(j,a-.09,.38,.18);
      for(let i=0;i<5;i++)line(c,'#777366',.028,j+.043+i*.07,a-.08,j+.043+i*.07,a+.075);
      c.fillStyle='#ecd190bc';c.fillRect(j+.48,shoulder-.035,.084,.074)
     }
    }
    for(let i=0;i<span/3;i++)scar(c,span);
    c.restore()
   }
  }
  if(depot){
   for(const y of [16,36.5]){
    // Grooved rails at grade. Keep the evacuation lanes visible.
    for(const x of y===16?[15,29]:[]){
     c.fillStyle='#655d4e';c.fillRect(x-1.39,y-.76,2.78,1.52);
     for(let j=0;j<12;j++){const pos=x-1.36+j*.23;line(c,'#342e25',.033,pos,y-.76,pos,y+.76)}
     for(let k of [-1,1])for(let i=0;i<6;i++)line(c,'#dab368b0',.129,x-1+i*.36,y+1.06*k,x-.81+i*.36,y+1.06*k)
    }
    for(let k of [-1,1]){
     const q=y+k*.37;
     line(c,'#1d1a19',.147,3,q,42,q);line(c,'#695443',.09,3,q,42,q);line(c,'#d3c39d',.032,3,q-.03,42,q-.03)
    }
   }
   for(const [x,y]of [[23,32],[32,32],[6,32],[15,7],[34,11]]){
    for(let side of [-1,1])for(let i=-4;i<5;i++)line(c,'#fed87b82',.082,x+i*.19,y+.89*side,x+i*.19+.18,y+.69*side);
   }
  }
  c.restore()
 }
 function service(c){
  // Project vertical assets from the already displaced ground.
  for(let route of [[[8,17.63],[13,17.63],[18.6,17.63],[23.6,17.63]],[[24,34.8],[29,34.8],[34,34.8],[39,34.8]],[[26,13.6],[31.6,13.6],[37,13.6]]]){
   let prev;
   for(let [x,y] of route){
    const a=(x-y)*30,b=(x+y)*15-Ridge.height(x,y),h=43;
    c.save();c.translate(a,b);
    line(c,'#15161272',3,0,0,-32,11);
    line(c,'#211c15',3.4,0,0,0,-h);line(c,'#a38b66',1,1,0,1,-h);
    line(c,'#30332f',3,-10,-h+1,10,-h+4);line(c,'#baac82',1,-10,-h,10,-h+3);
    for(let m of [-8,0,8]){
     let d=-h+m*.16;line(c,'#1f2021',2.5,m,d+2,m,d-2);
     c.fillStyle='#c6bf98';c.fillRect(m-1.5,d-2.3,3,1.3);
     if(prev){
      const X=prev[0]-a,Y=prev[1]-b;
      c.beginPath();c.moveTo(m,d-2);c.quadraticCurveTo(X*.5+m,d+Y*.5+14,X+m,d-2+Y);
      c.strokeStyle='#191917c0';c.lineWidth=.83;c.stroke()
     }
    }
    c.fillStyle='#231e18';c.fillRect(-4,-8,8,9);c.fillStyle='#71644e';c.fillRect(-2.5,-8,6,2);c.fillStyle='#f1bd55';c.fillRect(-1,-14,3,4);
    c.restore();prev=[a,b]
   }
  }
 }
 return {paint,service}
})();

