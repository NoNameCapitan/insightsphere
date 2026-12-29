
/* Scorchline original generated prerendered architecture. Runtime atlas slicing and team remap. */
(()=>{'use strict';let promise;const frames=new Map();const names=['hq','power','refinery','barracks','factory','radar','lab','airfield','turret','coil','wall','silo'];
const rows=[[0,375,[0,407,754,1110,1448]],[375,720,[0,443,750,1095,1448]],[720,1086,[0,404,754,1115,1448]]];
const sizes={wall:[65,15],hq:[190,44],power:[128,29],refinery:[184,43],barracks:[130,29],factory:[192,44],radar:[128,29],lab:[135,29],airfield:[192,44],turret:[78,15],coil:[87,16]};
// 0 Dawn keeps the yellow plates on warm concrete, 1 Legion is gunmetal and crimson with furnace light, 2 Spectre is cold grey and cyan.
function paint(cut,livery){
 const tile=document.createElement('canvas');tile.width=cut.width;tile.height=cut.height;const g=tile.getContext('2d',{willReadFrequently:true});g.drawImage(cut,0,0);const image=g.getImageData(0,0,tile.width,tile.height),p=image.data;
 for(let j=0;j<p.length;j+=4){
  if(!p[j+3])continue;let r=p[j],v=p[j+1],b=p[j+2];const l=.3*r+.59*v+.11*b,hi=Math.max(r,v,b),lo=Math.min(r,v,b),sat=hi-lo;
  const plate=r>62&&v>38&&r>v*.94&&v>b*1.32&&r<v*1.9,fire=r>150&&r>v*1.55&&v>b,acid=v>r*1.35&&v>b*1.35&&sat>45;
  // The stronger the original yellow, the more of the army colour; weathered concrete stays concrete.
  const paintOf=Math.max(0,Math.min(1,((r-b)/(l+1)-.42)/.42));
  if(plate&&paintOf>0){const k=livery===1?[1.34,.30,.25]:livery===2?[.34,1.02,1.0]:[1.24,1.02,.42],base=livery===1?[.82,.80,.84]:livery===2?[.9,1,1.04]:[1.06,1.0,.86],m=i=>l*(k[i]*paintOf+base[i]*(1-paintOf))*1.08;r=m(0);v=m(1);b=m(2)}
  else if(acid&&livery===1){r=v*1.05;b=v*.10;v=v*.42}
  else if(acid&&livery===2){b=v*.95;r*=.6}
  else if(!fire&&sat<60){const k=livery===1?[.80,.83,.92]:livery===2?[.90,1.02,1.06]:[1.10,1.07,.98],c=livery===1?1.0:1.06;r=(r-90)*c+90;v=(v-90)*c+90;b=(b-90)*c+90;r*=k[0];v*=k[1];b*=k[2]}
  p[j]=r<0?0:r;p[j+1]=v<0?0:v;p[j+2]=b<0?0:b;
 }
 g.putImageData(image,0,0);return tile;
}
const api={ready:false,load(){return promise??=(new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>{for(let i=0;i<12;i++){const [y,end,xs]=rows[Math.floor(i/4)],x=xs[i%4],w=xs[i%4+1]-x,h=end-y;const raw=document.createElement('canvas');raw.width=w;raw.height=h;const c=raw.getContext('2d');c.drawImage(im,x,y,w,h,0,0,w,h);const pixels=c.getImageData(0,0,w,h);let left=w,right=0,top=h,bottom=0;for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)if(pixels.data[(yy*w+xx)*4+3]>50){left=Math.min(left,xx);right=Math.max(right,xx);top=Math.min(top,yy);bottom=Math.max(bottom,yy);}const cut=document.createElement('canvas');cut.width=right-left+1;cut.height=bottom-top+1;cut.getContext('2d').drawImage(raw,left,top,cut.width,cut.height,0,0,cut.width,cut.height);
 for(let livery=0;livery<3;livery++)frames.set(names[i]+livery,paint(cut,livery));}api.ready=true;resolve(api);};im.onerror=reject;im.src=window.__ashfrontAsset('assets/classic/buildings-v3.webp');}));},draw(c,type,team){const sprite=frames.get(type+team);if(!sprite||!sizes[type])return false;const [w,bottom]=sizes[type],h=sprite.height/sprite.width*w;c.drawImage(sprite,-w/2,bottom-h,w,h);Optics.sprite(c,sprite,0,0,sprite.width,sprite.height,-w/2,bottom-h,w,h,'built');return true;}};window.AshBuildings=api;})();

