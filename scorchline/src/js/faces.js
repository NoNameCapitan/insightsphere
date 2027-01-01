/* SCORCHLINE / Faces. The three people of the campaign, drawn as flat posters in the light of the same low sun.
   One picture, no files: used in the radio panel, in the lessons and after a battle. */
window.Faces=(()=>{
 'use strict';
 const P=(d,f,x='')=>`<path d="${d}" fill="${f}"${x}/>`,S=(d,c,w,x='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${x}/>`;
 const E=(x,y,a,b,f,r=0)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"${r?` transform="rotate(${r} ${x} ${y})"`:''}/>`;
 const sky=(a,b,sun)=>`<rect width="96" height="112" fill="${a}"/>`+P('M0 62 Q24 54 48 60 T96 56 V112 H0Z',b)+E(76,30,17,17,sun);
 const eyes=(y,l,r,c,brow)=>E(l,y,3.6,2,'#efe3d0')+E(r,y,3.6,2,'#d8c7b0')+E(l+.5,y+.1,1.7,1.9,c)+E(r+.5,y+.1,1.7,1.9,c)+S(`M${l-4.4} ${y-.9} Q${l} ${y-3.6} ${l+4.4} ${y-.5}`,'#2a1a14',1.3)+S(`M${r-4.4} ${y-.5} Q${r} ${y-3.6} ${r+4.4} ${y-.9}`,'#2a1a14',1.3)+S(`M${l-5.4} ${y-5.6} Q${l-1} ${y-8} ${l+4.6} ${y-5.4}`,brow,2)+S(`M${r-4.6} ${y-5.4} Q${r+1} ${y-8} ${r+5.4} ${y-5.6}`,brow,2);
 const FACE={
  // Volkova: convoy commander. Headset over short dark hair, a grey streak, a turned-up collar.
  volkova:()=>sky('#4b2f22','#2a1d18','#e99a3f')
   +P('M6 112 Q10 88 34 82 L62 82 Q86 88 90 112Z','#3d4a34')+P('M62 82 Q86 88 90 112 H70 Q72 94 58 84Z','#6b7646')
   +P('M37 70 H59 V88 Q48 96 37 88Z','#a8714f')+P('M37 74 Q48 84 59 74 V80 Q48 90 37 80Z','#7c4d36')
   +P('M22 112 Q24 90 38 80 L48 97 L42 112Z','#2c3727')+P('M74 112 Q72 90 58 80 L48 97 L54 112Z','#4d5a38')+P('M58 80 Q71 89 73 108 L68 112 Q68 94 55 86Z','#a59a55')
   +P('M25 42 Q24 12 49 12 Q74 13 72 44 Q73 58 67 64 L29 64 Q24 56 25 42Z','#231a1a')
   +P('M31 42 Q31 26 48 26 Q65 26 65 42 Q65 62 56 71 Q48 77 40 71 Q31 62 31 42Z','#c98d66')+P('M52 26 Q65 27 65 42 Q65 62 56 71 Q53 73 50 74 Q60 58 57 44 Q56 34 52 26Z','#e8b07e')+P('M31 42 Q31 62 40 71 Q36 56 37 42 Q36 34 39 28 Q31 32 31 42Z','#9d6549')
   +P('M29 46 Q27 24 46 21 Q64 20 68 40 Q58 36 53 28 Q44 38 33 38 Q31 42 29 46Z','#2b2020')+P('M53 27 Q56 22 61 24 Q68 30 68 42 Q60 38 53 27Z','#8b7f78')
   +eyes(46,41,56,'#3b4a3a','#2a1c18')+S('M49.5 48 Q51.5 54 49 57.5 L46.6 57.8','#9d6549',1.5)+S('M42.5 64.5 Q48.5 66.6 55 63.8','#7a3d31',2)+S('M45 68 Q48.5 69.2 52 67.8','#a8714f',1.2)+S('M59 52 L62 58','#b56f53',1.1)
   +S('M27 42 Q25 9 49 9 Q73 9 70 42','#14171a',4.4)+S('M66 24 Q71 32 70 42','#d99a4a',1.4)+`<rect x="22" y="38" width="9" height="17" rx="4" fill="#1b2024"/><rect x="66" y="38" width="9" height="17" rx="4" fill="#2d3338"/><rect x="72" y="40" width="2.4" height="13" rx="1.2" fill="#e0a252"/>`+S('M26 54 Q28 68 39 69','#14171a',2.2)+E(40,69,3,2,'#14171a'),
  // Myr: field engineer. Goggles pushed up on a knitted cap, glasses, beard, a wire over the shoulder.
  mir:()=>sky('#26363b','#182427','#8fb9ad')
   +P('M4 112 Q8 89 33 83 L63 83 Q88 89 92 112Z','#7b5a2f')+P('M63 83 Q88 89 92 112 H74 Q74 95 58 85Z','#b98a46')
   +P('M37 70 H60 V88 Q48 95 37 88Z','#b07c59')+P('M30 84 Q48 99 67 84 L70 95 Q48 110 27 95Z','#33474c')+P('M50 93 Q60 91 67 84 L70 95 Q62 102 52 103Z','#4f6b70')
   +P('M30 42 Q30 27 48 27 Q66 27 66 42 Q66 62 57 72 Q48 78 39 72 Q30 62 30 42Z','#d09b72')+P('M54 28 Q66 29 66 42 Q66 62 57 72 Q54 74 51 75 Q61 58 58 44Z','#efc093')+P('M30 42 Q30 62 39 72 Q35 56 36 42 L37 31 Q30 34 30 42Z','#a16f50')
   +P('M30 50 Q31 66 39 74 Q48 81 57 74 Q65 66 66 50 Q63 58 58 60 Q48 56 38 60 Q33 58 30 50Z','#5a4334')+P('M58 60 Q63 58 66 50 Q65 66 57 74 Q54 76 51 77 Q58 68 58 60Z','#8a6747')+P('M41 62 Q48 59.4 55 62 Q48 67 41 62Z','#8f4e3d')
   +eyes(46,40.5,56,'#50645e','#4a3527')+S('M49 48 Q51 53 48.6 56.4 L46.4 56.6','#a16f50',1.5)
   +`<circle cx="40.5" cy="46.4" r="6.6" fill="#cfe6e022" stroke="#20282b" stroke-width="1.7"/><circle cx="56" cy="46.4" r="6.6" fill="#cfe6e033" stroke="#20282b" stroke-width="1.7"/>`+S('M47 45.6 Q48.3 44.6 49.5 45.6 M34 45 L30.5 43.6 M62.6 45 L66 43.6','#20282b',1.6)+S('M52.5 43.5 L55 41.4','#ffffffb0',1.2)
   +P('M27 38 Q25 9 48 9 Q71 9 69 38 Q48 29 27 38Z','#4b5d3e')+P('M52 9 Q71 11 69 38 Q64 35.6 58 34 Q61 20 52 9Z','#74895a')+P('M26 33 Q48 23 70 33 L70 40 Q48 30 26 40Z','#39482f')+S('M33 31 V37 M40 28.6 V34.6 M48 27.6 V33.6 M56 28.6 V34.6 M63 31 V37','#2b3724',1)
   +`<rect x="31" y="15" width="15" height="11" rx="5" fill="#20282b"/><rect x="50" y="15" width="15" height="11" rx="5" fill="#20282b"/><rect x="33" y="17" width="11" height="7" rx="3.4" fill="#7fb7b2"/><rect x="52" y="17" width="11" height="7" rx="3.4" fill="#a8dcd2"/>`+S('M46 20.4 H50 M31 20 L26.6 23 M65 20 L69.4 23','#20282b',2.4)+S('M74 112 Q66 100 72 90 Q78 82 70 78','#d8623d',2),
  // Orlov: signals officer of the Legion. Peaked cap, high collar, one side of the face in the dark.
  orlov:()=>sky('#3a1c1a','#1f1011','#c4452f')
   +P('M5 112 Q9 88 33 82 L63 82 Q87 88 91 112Z','#33292c')+P('M63 82 Q87 88 91 112 H74 Q74 94 58 84Z','#5e4647')
   +P('M37 68 H59 V86 Q48 94 37 86Z','#9c7055')+P('M29 80 L41 74 L48 90 L55 74 L67 80 L62 98 L48 104 L34 98Z','#271e21')+P('M55 74 L67 80 L62 98 L48 104 L48 90Z','#4a3539')+P('M58 79 L64 82 L61 90 L56 87Z','#c4452f')+P('M38 79 L32 82 L35 90 L40 87Z','#8c2f24')
   +P('M31 42 Q31 28 48 28 Q65 28 65 42 Q66 60 57 71 Q48 78 39 71 Q30 60 31 42Z','#c59a7b')+P('M53 28 Q65 30 65 42 Q66 60 57 71 Q54 74 51 75 Q60 58 57 44Z','#e3b894')+P('M31 42 Q30 60 39 71 Q44 75 48 75.4 Q40 62 41 44 L40 30 Q31 33 31 42Z','#8d6450')
   +eyes(47,41,56,'#47525c','#6b6560')+S('M49.6 48 Q52.4 55 49.4 58.6 L46.6 58.8','#8d6450',1.6)+S('M42.6 66 Q48.6 65 55 66.4','#74443a',1.9)+S('M36 56 Q38 62 41 65 M61 56 Q60 62 57 65','#a47a61',1.2)+S('M59.5 35 L62.5 44','#a8604c',1.4)
   +P('M31 44 Q29 36 31 32 L36 33 Q34 40 35 48Z','#77716c')+P('M65 44 Q67 36 65 32 L60 33 Q62 40 61 48Z','#aaa39b')
   +P('M22 27 Q22 10 48 8 Q76 9 76 26 Q62 20 48 20 Q34 20 22 27Z','#3b2d31')+P('M50 8 Q76 9 76 26 Q68 22 58 21 Q60 13 50 8Z','#67494b')+P('M27 26 Q48 17 69 26 L68 35 Q48 27 28 35Z','#1d1618')+P('M28 34 Q48 26 68 34 Q66 41 60 40 Q48 34 36 40 Q30 41 28 34Z','#120e10')+S('M33 37 Q48 30.4 63 37','#d9694a',1)+`<path d="M48 15 L52.4 23 H43.6Z" fill="#e2a24e"/>`+S('M70 41 Q76 47 73 58 Q69 66 58 67','#171214',2)+`<rect x="66" y="40" width="7" height="12" rx="3" fill="#171214"/>`
 };
 const svg=id=>FACE[id]?`<svg class="face" viewBox="0 0 96 112" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">${FACE[id]()}</svg>`:'';
 return {svg,ids:Object.keys(FACE)};
})();
