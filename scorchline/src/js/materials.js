
/* Continuous original military terrain. No repeating photograph or per-tile color slabs. */
(()=>{'use strict';const prebuilt={};let metal=null,promise=null,ground=null,groundKey='',materialPixels=null,materialSize=0;
const clamp=v=>Math.max(0,Math.min(1,v));
function h(x,y,s=0){let n=Math.imul((x|0)+741,374761393)^Math.imul((y|0)+193,668265263)^Math.imul(s+11,1274126177);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296;}
function noise(x,y,s=0){const a=Math.floor(x),b=Math.floor(y);let u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);return(h(a,b,s)*(1-u)+h(a+1,b,s)*u)*(1-v)+(h(a,b+1,s)*(1-u)+h(a+1,b+1,s)*u)*v;}
function surface(n){
 const scale=18,size=Math.ceil(n*scale),map=document.createElement('canvas');map.width=map.height=size;const g=map.getContext('2d'),pixels=g.createImageData(size,size),d=pixels.data;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const wx=x/scale,wy=y/scale;
  const macro=noise(wx/11,wy/11,3),meso=noise(wx/3.4,wy/3.4,7),moss=noise(wx/5.2+9,wy/5.2+7,17),grain=noise(wx*1.9,wy*1.9,29),micro=(h(x,y,37)-.5);
  const vegetation=clamp((moss-.43)*4.1)*(1-clamp((meso-.68)*3)),gravel=clamp((noise(wx/2.3,wy/2.3,43)-.62)*4.7);
  const light=(macro-.5)*25+(meso-.5)*11+(grain-.5)*6+micro*3.3;
  let r=94-vegetation*24+gravel*9+light,gg=85-vegetation*6+gravel*9+light,b=60-vegetation*13+gravel*8+light*.8;
  // A generated four-material atlas adds local stone, grass and clay detail to the continuous surface.
  if(materialPixels){
   const half=materialSize/2,tx=Math.floor(wx*38)%half,ty=Math.floor(wy*38)%half;
   const sample=(col,row,k)=>materialPixels[((ty+row*half)*materialSize+tx+col*half)*4+k];
   const rock=gravel*.5,grass=vegetation*.78,soil=1-rock-grass;
   r=r*.42+(sample(0,0,0)*soil+sample(1,0,0)*rock+sample(0,1,0)*grass)*.58;
   gg=gg*.42+(sample(0,0,1)*soil+sample(1,0,1)*rock+sample(0,1,1)*grass)*.58;
   b=b*.42+(sample(0,0,2)*soil+sample(1,0,2)*rock+sample(0,1,2)*grass)*.58;
  }
  // Dust-softened concrete service pads feather into the earth instead of tile edges.
  for(const pad of [[9,34,4.4,4],[36,9,4,4.6]]){const edge=Math.max(Math.abs(wx-pad[0])/pad[2],Math.abs(wy-pad[1])/pad[3]),breakup=(noise(wx*1.3,wy*1.3,61)-.5)*.18,amount=clamp((1-edge+breakup)*3.7)*.48;const half=materialSize/2,tx=materialPixels?Math.floor(wx*38)%half:0,ty=materialPixels?Math.floor(wy*38)%half:0,ci=((ty+half)*materialSize+tx+half)*4;r=r*(1-amount)+(materialPixels?materialPixels[ci]*.8:102+light*.5)*amount;gg=gg*(1-amount)+(materialPixels?materialPixels[ci+1]*.8:103+light*.5)*amount;b=b*(1-amount)+(materialPixels?materialPixels[ci+2]*.74:86+light*.4)*amount;}
  // Occasional mineral grains have local highlights, with no noisy speckle carpet.
  if(h(x,y,53)>.994){r+=12;gg+=11;b+=8;}
  const i=(y*size+x)*4;d[i]=r;d[i+1]=gg;d[i+2]=b;d[i+3]=255;
 }
 g.putImageData(pixels,0,0);
 // Curving traces of old tire wear, muddy drainage, and dried weeds.
 g.save();g.scale(scale,scale);g.lineCap='round';
 for(let j=0;j<13;j++){
  const x=h(j,82)*n,y=h(j,83)*n,length=1.5+h(j,84)*3;g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+.7,y+length*.3,x+.6,y+length*.6,x+1.1,y+length);g.strokeStyle=j%2?'#3e3e2720':'#baa57613';g.lineWidth=.09;g.stroke();
  g.beginPath();g.moveTo(x+.17,y);g.bezierCurveTo(x+.87,y+length*.3,x+.77,y+length*.6,x+1.27,y+length);g.stroke();
 }
 for(let j=0;j<100;j++){const x=h(j,91)*n,y=h(j,92)*n;if(noise(x/5.2+9,y/5.2+7,17)<.51)continue;g.strokeStyle=j%3?'#a1a37438':'#333e253c';g.lineWidth=.025;for(let k=0;k<3;k++){const xx=x+k*.08;g.beginPath();g.moveTo(xx,y);g.lineTo(xx-.03,y-.09-h(j,k)*.08);g.stroke();}}
 // Hairline fractures and patched seams are sparse, confined to deployment hardstands.
 for(const [px,py]of [[9,34],[36,9]])for(let j=0;j<7;j++){const x=px+(h(j,102)-.5)*6,y=py+(h(j,103)-.5)*6;g.strokeStyle='#333c302f';g.lineWidth=.027;g.beginPath();g.moveTo(x,y);g.lineTo(x+.25,y+.12);g.lineTo(x+.44,y+.04);g.lineTo(x+.62,y+.26);g.stroke();}
 g.restore();return map;
}
function imageFile(path){return new Promise(resolve=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>resolve(null);image.src=window.__ashfrontAsset(path);});}
const api={ready:true,get textured(){return !!materialPixels},load(){if(promise)return promise;promise=Promise.all([imageFile('assets/materials/metal.jpg'),imageFile('assets/materials/battlefield.webp'),imageFile('assets/materials/surface46.webp'),imageFile('assets/materials/surface104.webp')]).then(([m,atlas,small,large])=>{prebuilt[46]=small;prebuilt[104]=large;metal=m;if(atlas){const c=document.createElement('canvas');c.width=c.height=atlas.width;const g=c.getContext('2d');g.drawImage(atlas,0,0);materialPixels=g.getImageData(0,0,c.width,c.height).data;materialSize=c.width;ground=null;}});return promise;},terrain(c,n,tw,th){const key=[n,tw,th].join(':');if(!ground||groundKey!==key){ground=prebuilt[n]||surface(n);groundKey=key;}c.save();c.beginPath();c.moveTo(0,-th/2);c.lineTo(n*tw/2,n*th/2-th/2);c.lineTo(0,n*th-th/2);c.lineTo(-n*tw/2,n*th/2-th/2);c.closePath();c.clip();c.transform(1,.5,-1,.5,0,-th/2);c.imageSmoothingEnabled=true;c.drawImage(ground,0,0,n*tw/2,n*tw/2);c.restore();return true;},weather(canvas){if(!metal)return;const c=canvas.getContext('2d');c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-atop';c.globalAlpha=.075;c.fillStyle=c.createPattern(metal,'repeat');c.fillRect(0,0,canvas.width,canvas.height);c.restore();}};window.AshMaterials=api;
})();

