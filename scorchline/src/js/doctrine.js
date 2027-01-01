
/* Two contrasting armies on shared prewar hardware. Spectre identifiers remain save-compatible. */
(()=>{'use strict';
const light=Roster.set(['rifle','rocket','engineer','scout','hover']);
const ARMIES=['dawn','legion','spectre'];
// A skirmish may name its opponent. Without a name the old pairing stands, and the campaign never names one.
let rival=null;
const foe=player=>rival&&rival!==player?rival:player==='legion'?'dawn':'legion';
function side(team,player='dawn'){return team===0?player:foe(player);}
function stats(type,team,player){const army=side(team,player);return army==='spectre'?{army,hp:1,speed:1.16,range:1.06}:army==='legion'?{army,hp:.96,speed:light.has(type)?1.08:1.04,range:1}:{army:'dawn',hp:1.08,speed:1,range:1};}
// 1 is the Legion, 0 the look that goes with the player's side; any other look is called by its name.
function artTeam(team,player){const army=side(team,player);return army==='legion'?1:team===0||army===(player==='spectre'?'spectre':'dawn')?0:army;}
function accent(army){return army==='legion'?'#df805e':army==='spectre'?'#a3d5c5':'#d9c17c';}
const MASS=Roster.table({rifle:1,rocket:1,engineer:1,scout:2.2,tank:5,artillery:6,harvester:8,mcv:12,mech:9,hover:3,gunship:2},{bastion:8.5,sapphire:4,cinder:2.4,squall:5,longshot:5.5,surge:3.4});
function mass(type){return MASS[type]||1;}
function salvo(type,army){return type==='rocket'&&army==='legion';}
window.AshDoctrine={get rival(){return rival},set rival(v){rival=ARMIES.includes(v)?v:null},foe,side,stats,artTeam,accent,mass,salvo};
})();

