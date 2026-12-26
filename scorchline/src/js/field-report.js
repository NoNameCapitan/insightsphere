
// An optional module can observe the simulation without changing it.
(() => {
 let hits=0, casualties=0;
 ScorchPacks.add({id:'field-report',api:1,revision:1,on:{
   start(){hits=casualties=0},restore(){hits=casualties=0},
   impact(e){if(e.target!==null)hits++},loss(){casualties++}
 }});
 window.ScorchReport=()=>({hits,casualties})
})();

