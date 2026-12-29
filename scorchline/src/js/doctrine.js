
/* Two contrasting armies on shared prewar hardware. Spectre identifiers remain save-compatible. */
(()=>{'use strict';
const light=new Set(['rifle','rocket','engineer','scout','hover']);
function side(team,player='dawn'){return team===0?player:player==='legion'?'dawn':'legion';}
function stats(type,team,player){const army=side(team,player);return army==='spectre'?{army,hp:1,speed:1.16,range:1.06}:army==='legion'?{army,hp:.96,speed:light.has(type)?1.08:1.04,range:1}:{army:'dawn',hp:1.08,speed:1,range:1};}
function artTeam(team,player){return side(team,player)==='legion'?1:0;}
function accent(army){return army==='legion'?'#df805e':army==='spectre'?'#a3d5c5':'#d9c17c';}
const MASS={rifle:1,rocket:1,engineer:1,scout:2.2,tank:5,artillery:6,harvester:8,mcv:12,mech:9,hover:3,gunship:2};
function mass(type){return MASS[type]||1;}
function salvo(type,army){return type==='rocket'&&army==='legion';}
window.AshDoctrine={side,stats,artTeam,accent,mass,salvo};
})();

