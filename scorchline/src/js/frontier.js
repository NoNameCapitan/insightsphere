
/* Optional theatre expansion and action-driven story; no changes to original mission win conditions. */
(()=>{'use strict';const T=(key,params)=>window.AshI18n.t('frontier.'+key,params);
const events={
 deployment:{speaker:'volkova',tone:'command'},delivery:{speaker:'mir',tone:'intel'},factory:{speaker:'volkova',tone:'command'},
 eastSeen:{speaker:'orlov',tone:'warning'},relay1:{speaker:'mir',tone:'intel'},relay2:{speaker:'orlov',tone:'intel'},forward:{speaker:'volkova',tone:'command'},lab:{speaker:'mir',tone:'warning'}
};
function line(id){const def=events[id];if(!def)return null;return {speaker:window.AshCampaign?.characters.find(c=>c.id===def.speaker)?.name||T('speaker'),text:T('story.'+id),tone:def.tone,eventId:id};}
function fresh(){return {version:1,seen:[],pending:[],archive:[],claimed:[],nextRadio:0};}
function hydrate(value){if(!value||value.version!==1)return null;const f=fresh();for(const k of ['seen','pending','archive'])f[k]=[...new Set((Array.isArray(value[k])?value[k]:[]).filter(id=>id in events))];f.claimed=Array.isArray(value.claimed)?[...new Set(value.claimed.filter(id=>['relay1','relay2'].includes(id)))]:[];f.nextRadio=Number.isFinite(value.nextRadio)?value.nextRadio:0;return f;}
function mark(f,id){if(!events[id]||f.seen.includes(id))return;f.seen.push(id);f.pending.push(id);}
function evaluate(s,has){const f=s.frontier;if(!f)return;
 if(s.time>5&&has('hq')&&s.field?.first?.deploy!==undefined)mark(f,'deployment');
 if(s.mission&&s.field?.deliveries>0)mark(f,'delivery');
 if(s.mission&&has('factory')&&s.field?.first?.factory!==undefined)mark(f,'factory');
 if(s.units.some(u=>u.team===0&&u.hp>0&&u.x>44))mark(f,'eastSeen');
 for(const n of s.nodes)if(n.frontier&&n.owner===0)mark(f,n.frontier);
 if(s.buildings.some(b=>b.team===0&&b.hp>0&&(b.x>42||b.y>43)&&b.type!=='wall'))mark(f,'forward');
 if(s.mission&&has('lab'))mark(f,'lab');
}
function optional(s){if(!s.frontier)return '';const n=s.nodes.find(n=>n.frontier&&n.owner!==0);return n?T('objective',{name:n.name}):T('secured');}
function terrain(c){
 const iso=(x,y)=>[(x-y)*30,(x+y)*15],road=points=>{c.save();c.transform(30,15,-30,15,0,0);c.lineJoin='round';for(const [color,width]of [['#8d8c7166',1.7],['#3c4440',1.4]]){c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.strokeStyle=color;c.lineWidth=width;c.stroke();}c.setLineDash([.35,.5]);c.strokeStyle='#bbae7766';c.lineWidth=.055;c.stroke();c.restore();};
 road([[20,38],[26,43],[33,43],[41,41],[48,39],[51,31],[49,23],[39,18]]);road([[48,39],[49,45],[54,49]]);
 // Ruined substation footprints and rail sleepers give the new sectors purpose and scale.
 for(const [x,y]of [[33,43],[48,39],[51,49]]){const p=iso(x,y);c.save();c.translate(...p);c.fillStyle='#303b3688';c.beginPath();c.moveTo(0,-47);c.lineTo(95,0);c.lineTo(0,47);c.lineTo(-95,0);c.closePath();c.fill();c.strokeStyle='#8b92705c';c.lineWidth=1;c.stroke();for(let j=0;j<9;j++){c.strokeStyle=j%2?'#857c5966':'#232f2d88';c.beginPath();c.moveTo(-62+j*9,13+j*2);c.lineTo(-42+j*9,3+j*2);c.stroke();}c.restore();}
}
window.AshFrontier={routes:[[[20,38],[26,43],[33,43],[41,41],[48,39],[51,31],[49,23],[39,18]],[[48,39],[49,45],[54,49]]],pads:[[33,43],[48,39],[51,49]],fresh,hydrate,mark,evaluate,line,optional,terrain,events};
})();

