
window.Sky=(()=>{
 const {cos,sin,random}=Math;
 function convoy(c,a,t){
  a=a||0;const pt=([x,y,z])=>[x*cos(a)-y*sin(a),(x*sin(a)+y*cos(a))*.6-z];
  const poly=(fill,...pts)=>{c.beginPath();for(let p of pts)c.lineTo(...pt(p));c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle='#282b26';c.lineWidth=.75;c.stroke()};
  c.save();let b=cos(a)<0?-14:14,x=sin(a)<0?-31:1;
  poly('#806441',[x,-14,30],[x,14,30],[x,14,14],[x,-14,14]);
  poly('#b59d70',[-31,b,30],[1,b,30],[1,b,14],[-31,b,14]);for(let i=-29;i<-3;i+=7)poly('#192c30',[i,b,28],[i+5,b,28],[i+5,b,22],[i,b,22]);
  poly('#ff8d21',[-31,b,21],[1,b,21],[1,b,18],[-31,b,18]);poly('#dfc99c',[-31,-14,30],[1,-14,30],[1,14,30],[-31,14,30]);
  poly('#ff8d21',[-18,-14,30],[-11,-14,30],[-11,14,30],[-18,14,30]);let [u,v]=pt([-2,0,34]);c.beginPath();c.arc(u,v,2.8,0,Math.PI*2);c.fillStyle=sin(t*10)>.2?'#fffbb3':'#ff8d21';c.fill();c.restore()
 }
 function atmosphere(c,s,view,t,low){let i=s.mission?.watch?(s.mission.watch.wave>=3?2:0):s.mission?.echo?.i;if(!Optics.live)FieldCache.air(c,view,i);if(i==null)return;
  let {w,h}=view;c.save();
  if(!low){c.beginPath();let wet=i===1;c.lineWidth=wet?.85:1.5;c.strokeStyle=wet?'#bfdff34a':i===0?'#fff5c455':'#ffb865b8';
   for(let j=0;j<(wet?260:60);j++){const k=.5+(j%11)/10,x=((j*7831.26+t*k*(wet?-252:32))%(w+30)+w+30)%(w+30)-15,y=((j*327.34+t*k*(wet?610:-20))%(h+50)+h+50)%(h+50)-25;c.moveTo(x,y);c.lineTo(x+(wet?-7:1.8)*k,y+(wet?17:-1)*k)}c.stroke()}
  c.restore()
 }
 return {convoy,atmosphere};
})();

