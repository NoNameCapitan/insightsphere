
/* Authored 80-cell theatres. Terrain and roads are generated once, never per frame. */
(()=>{'use strict';
const ids=['foundry','badlands','floodplain'],clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),hash=(x,y)=>{const v=Math.sin(x*137.3+y*211.1)*43758.5;return v-Math.floor(v);};
const routes=[[[43,23],[52,25],[61,36],[70,35],[73,11]],[[48,39],[52,49],[63,52],[73,42],[70,35]],[[53,25],[58,17],[68,17],[73,11]],[[32,30],[40,39],[48,39]]];
const yards=[[55,34],[65,47],[71,22],[39,59],[21,58]];
function road(s,points,width=2){const n=s.mapSize;for(let k=1;k<points.length;k++){const [ax,ay]=points[k-1],[bx,by]=points[k],steps=Math.ceil(Math.hypot(bx-ax,by-ay)*3);for(let j=0;j<=steps;j++){const x=ax+(bx-ax)*j/steps,y=ay+(by-ay)*j/steps;for(let yy=Math.floor(y-width);yy<=Math.ceil(y+width);yy++)for(let xx=Math.floor(x-width);xx<=Math.ceil(x+width);xx++){if(xx<2||yy<2||xx>=n-2||yy>=n-2||Math.hypot(x-xx,y-yy)>width)continue;const i=yy*n+xx;s.tiles[i]=0;s.surfaces[i]=2;}}}}
function apply(s){if(s.mapSize<80)return;s.theatre=ids.includes(s.theatre)?s.theatre:'foundry';const n=s.mapSize;s.surfaces=new Array(n*n).fill(0);
 for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){const i=y*n+x,v=hash(x,y),wet=s.theatre==='floodplain'&&Math.abs(y-(48+Math.sin(x*.12)*8))<5,slag=s.theatre==='badlands'&&((x-62)**2+(y-48)**2<100||(x-22)**2+(y-15)**2<70);if(wet||slag)s.surfaces[i]=1;
  if(x>=55){const cliff=s.theatre==='badlands'?Math.abs(x-63-Math.sin(y*.19)*3)<1.5:s.theatre==='floodplain'?wet&&v>.48:(x%13===5&&y%18>7&&y%18<15);if(cliff)s.tiles[i]=1;}
 }
 for(const r of routes)road(s,r);road(s,[[10,34],[22,29],[33,25],[43,23]],1.5);
 // Useful expansion resources and wide approaches, rather than empty extra acreage.
 for(const [cx,cy,r]of [[57,44,3.3],[67,26,3],[70,58,3.6],[27,66,4],[59,9,2.6]])for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++){const i=y*n+x;if(Math.hypot(x-cx,y-cy)>=r||hash(x+8,y)<.2||s.surfaces[i]===2)continue;s.tiles[i]=0;s.resource[i]=900+hash(x,y)*900;if(!s.crystals.some(c=>c.x===x&&c.y===y))s.crystals.push({x,y,k:hash(x,y)});}
}
function grip(s,u){if(u.type==='gunship'||u.type==='hover'||!s.surfaces)return 1;const i=clamp(Math.round(u.y),0,s.mapSize-1)*s.mapSize+clamp(Math.round(u.x),0,s.mapSize-1);return s.surfaces[i]===2?1.07:s.surfaces[i]===1?['rifle','rocket','engineer','mech'].includes(u.type)?.94:.82:1;}
// How far the enemy base stands from its place on the old small field.
const offset=s=>s.mapSize<80||s.mission?[0,0]:Lands.of(s)?[43,7]:[27,3];
function relocate(s,api){if(s.mapSize<80||s.mission)return;const far=!!Lands.of(s);for(const e of [...s.units,...s.buildings])if(e.team===1){e.x+=far?43:27;e.y+=far?7:3;api.clear(e.x,e.y,e.kind==='building'?3:1);}for(const [x,y]of far?[[70,35],[80,46]]:[[59,28],[65,42]]){const b=api.building('turret',1,x,y);b.theatreOutpost=true;}for(const [t,x,y]of far?[['scout',66,37],['rocket',71,37],['tank',79,49]]:[['scout',55,31],['rocket',60,30],['tank',64,39]]){const u=api.unit(t,1,x,y);u.hold=true;}for(let i=0;i<s.nodes.length;i++){s.nodes[i].x=(far?[26,52,76]:[26,46,63])[i]||s.nodes[i].x;s.nodes[i].y=(far?[30,30,40]:[30,35,27])[i]||s.nodes[i].y;api.clear(s.nodes[i].x,s.nodes[i].y,2);}road(s,far?[[59,9],[70,24],[80,20]]:[[59,9],[66,19],[68,27]],2);}
function paint(c,s){if(s.mapSize<80||Lands.of(s)&&!Lands.of(s).core)return;const n=s.mapSize;c.save();c.transform(30,15,-30,15,0,0);
   // Abandoned loading pads and tracks share the same map-space projection as units.
 for(const [x,y]of yards){c.strokeStyle='#d3b05c88';c.lineWidth=.18;c.beginPath();c.moveTo(x-2,y+2.5);c.lineTo(x+2.6,y+2.5);c.stroke();}
 if(s.theatre==='foundry'){
  // Freight spur: ballast, timber sleepers, two worn rails.
  const track=[[50,58],[70,38]],stroke=(w,col,o=0)=>{c.beginPath();c.moveTo(track[0][0]+o,track[0][1]+o);c.lineTo(track[1][0]+o,track[1][1]+o);c.lineWidth=w;c.strokeStyle=col;c.stroke()};
  stroke(1.5,'#4f483c66');stroke(1.2,'#5b534799');c.fillStyle='#352a1fd0';for(let j=0;j<76;j++){const x=50.1+j*.262,y=57.9-j*.262;c.save();c.translate(x,y);c.rotate(-Math.PI/4);c.fillRect(-.075,-.47,.15,.94);c.restore()}
  for(const o of [-.21,.21]){stroke(.13,'#1f1d1a',o);stroke(.05,'#b5a792',o-.02)}
 }
 c.restore();
}
window.ScorchTheatre={ids,routes,yards,apply,paint,grip,relocate,offset,road};
})();

