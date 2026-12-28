
/* Original generated terrain atlas, sliced at load for crisp isometric game props. */
(()=>{'use strict';const tiles=[];let promise;const api={ready:false,load(){return promise??=new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>{for(let i=0;i<12;i++){const row=Math.floor(i/4),bounds=[0,350,650,1086],x=i%4*362,y=bounds[row],w=362,h=bounds[row+1]-y,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(im,x,y,w,h,0,0,w,h);const pixels=g.getImageData(0,0,w,h).data;let left=w,right=0,top=h,bottom=0;for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)if(pixels[(yy*w+xx)*4+3]>50){left=Math.min(left,xx);right=Math.max(right,xx);top=Math.min(top,yy);bottom=Math.max(bottom,yy);}tiles.push({image:c,x:left,y:top,w:right-left+1,h:bottom-top+1});}api.ready=true;resolve(api);};im.onerror=reject;im.src=window.__ashfrontAsset('assets/classic/terrain-props-v3.webp');});},draw(c,index,w,bottom=7){const t=tiles[index];if(!t)return false;const h=t.h/t.w*w;c.drawImage(t.image,t.x,t.y,t.w,t.h,-w/2,bottom-h,w,h);return true;},rock(c,k){return api.draw(c,Math.min(3,Math.floor(k*4)),42+k*17,8);},tree(c,k){return api.draw(c,8+Math.min(3,Math.floor(k*4)),48+k*19,8);},crystal(c,k,amount){if(!api.ready||amount<=0)return false;const s=Math.max(.4,Math.min(1.1,amount/1200));return api.draw(c,4+Math.min(3,Math.floor(k*4)),(36+k*8)*s,6*s);}};
 // Scenery rendered in Blender (tools/art/props.py), packed in one atlas; PROP_FRAMES gives x, y, w, h, origin x, origin y.
 let sheet=null,sheetJob=null;
 api.loadScenery=()=>sheetJob??=new Promise(resolve=>{const im=new Image();im.onload=()=>{sheet=im;resolve(true)};im.onerror=()=>resolve(false);im.src=window.__ashfrontAsset('assets/props/scenery.webp')});
 api.has=name=>!!(sheet&&window.PROP_FRAMES[name]);
 api.scenery=(c,name,scale=1)=>{const f=sheet&&window.PROP_FRAMES[name];if(!f)return false;const k=scale/f[6];c.drawImage(sheet,f[0],f[1],f[2],f[3],-f[4]*k,-f[5]*k,f[2]*k,f[3]*k);return true};
 api.reach=name=>{const f=window.PROP_FRAMES[name];return f?{w:f[2]/f[6],up:f[5]/f[6],down:(f[3]-f[5])/f[6]}:null};
 window.AshProps=api;})();

